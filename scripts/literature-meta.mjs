#!/usr/bin/env node
// Keep only the OpenAlex fields the map reads. Never store publisher abstracts.
//
//   pnpm run literature-meta             query OpenAlex and record the snapshot
//   pnpm run literature-meta --replay    rebuild literature-meta.json from the last snapshot
//
// A row OpenAlex no longer returns is carried from the previous file while its DOI matches.
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, rmdir, writeFile } from "node:fs/promises";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { parse } from "yaml";
import { cliArgs } from "./lib/cli.mjs";
import { entryDoi, metaRow, worksByDoi } from "./lib/openalex.mjs";

const exec = promisify(execFile);
const SELECT = "id,doi,primary_topic,abstract_inverted_index";
const SOURCE = "openalex-literature-projection";
const manifest = fileURLToPath(new URL("./literature-sources.toml", import.meta.url));
const root = new URL("../", import.meta.url);
const cache = new URL(".literature-provenance/", root);
const lock = new URL("refresh.lock", cache);
const metaPath = new URL("src/data/literature-meta.json", root);
const raw = new URL(`data/raw/${SOURCE}`, cache);

export function literatureQueries(entries) {
  return entries
    .flatMap((entry) => {
      const doi = entryDoi(entry);
      return doi ? [{ id: entry.id, doi }] : [];
    })
    .toSorted((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function projectSnapshot(queries, works, previous) {
  const fetched = Object.create(null);
  const carried = Object.create(null);
  for (const { id, doi } of queries) {
    const work = works.get(doi);
    if (work) fetched[doi] = metaRow(work);
    else if (Object.hasOwn(previous, id) && previous[id].doi === doi) carried[id] = previous[id];
  }
  return { queries, fetched, carried };
}

export function metadataFromSnapshot(queries, snapshot) {
  if (JSON.stringify(queries) !== JSON.stringify(snapshot.queries)) {
    throw new Error(
      "The recorded query list differs from literature.yaml. Refresh the metadata first.",
    );
  }
  return Object.fromEntries(
    queries.flatMap(({ id, doi }) => {
      const row =
        snapshot.fetched[doi] ??
        (Object.hasOwn(snapshot.carried, id) ? snapshot.carried[id] : undefined);
      return row ? [[id, row]] : [];
    }),
  );
}

function ledger(args) {
  return exec("uvx", ["sourceledger@0.9.0", ...args, "--manifest", manifest], {
    cwd: fileURLToPath(cache),
    timeout: 60_000,
  });
}

async function writeMetadata(replay) {
  const entries = parse(await readFile(new URL("src/data/literature.yaml", root), "utf8"));
  const queries = literatureQueries(entries);
  let snapshot;
  if (replay) {
    if (!existsSync(raw)) {
      console.error("No local snapshot: run `pnpm run literature-meta` first.");
      process.exitCode = 1;
      return;
    }
    await ledger(["build", "--dry-run"]);
    snapshot = JSON.parse(await readFile(raw, "utf8"));
  } else {
    const previous = JSON.parse(
      await readFile(metaPath, "utf8").catch((error) => {
        if (error.code === "ENOENT") return "{}";
        throw error;
      }),
    );
    const dois = [...new Set(queries.map(({ doi }) => doi))].sort();
    const works = await worksByDoi(dois, SELECT);
    const retrievedAt = new Date().toISOString();
    snapshot = projectSnapshot(queries, works, previous);
    const input = new URL("projection.json", cache);
    await writeFile(input, `${JSON.stringify(snapshot, null, 2)}\n`);
    await ledger([
      "record",
      SOURCE,
      fileURLToPath(input),
      "--retrieved-at",
      retrievedAt,
      "--parameter",
      `select=${SELECT}`,
    ]);
  }
  const metadata = metadataFromSnapshot(queries, snapshot);
  await writeFile(metaPath, `${JSON.stringify(metadata, null, 2)}\n`);
  console.log(
    `${Object.keys(snapshot.fetched).length} OpenAlex records, ${Object.keys(snapshot.carried).length} previous rows retained.`,
  );
  const missing = queries.filter(({ id }) => !Object.hasOwn(metadata, id)).map(({ id }) => id);
  if (missing.length) console.log(`No row for ${missing.length}: ${missing.join(", ")}`);
}

async function main() {
  const { replay } = cliArgs(import.meta.url, { replay: { type: "boolean" } });
  await mkdir(cache, { recursive: true });
  try {
    await mkdir(lock);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    console.error(
      "A literature metadata command is already running. If none is, remove the stale lock with `rmdir .literature-provenance/refresh.lock` and retry.",
    );
    process.exitCode = 1;
    return;
  }
  try {
    await writeMetadata(replay);
  } finally {
    await rmdir(lock);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
