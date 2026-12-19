import { execFile } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import process from "node:process";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { literatureQueries, metadataFromSnapshot, projectSnapshot } from "./literature-meta.mjs";

const SHA256 = /^[a-f0-9]{64}$/;

describe("OpenAlex literature snapshots", () => {
  const queries = literatureQueries([
    { id: "zeta", doi: "10.1234/EXISTING" },
    { id: "alpha", arxiv: "2301.00001" },
    { id: "missing", doi: "10.1234/missing" },
    { id: "no-identifier" },
  ]);

  it("replays a projection with the previous rows a partial response did not replace", () => {
    const works = new Map([
      [
        "10.48550/arxiv.2301.00001",
        {
          id: "https://openalex.org/W123",
          primary_topic: null,
          abstract_inverted_index: { private_word: [0] },
        },
      ],
    ]);
    const previous = {
      zeta: { doi: "10.1234/existing", openalex: "W999", topic: null, abstract: null },
    };
    const snapshot = projectSnapshot(queries, works, previous);
    expect(JSON.stringify(snapshot)).not.toContain("private_word");
    const result = metadataFromSnapshot(queries, JSON.parse(JSON.stringify(snapshot)));
    expect(Object.keys(result)).toEqual(["alpha", "zeta"]);
    expect(result.alpha.abstract).toMatch(SHA256);
    expect(result.zeta).toEqual(previous.zeta);
  });

  it("does not carry a previous row fetched for another DOI", () => {
    const previous = {
      zeta: { doi: "10.1234/old", openalex: "W999", topic: null, abstract: null },
      missing: { openalex: "W998", topic: null, abstract: null },
    };
    expect(projectSnapshot(queries, new Map(), previous).carried).toEqual({});
  });

  it("keeps the DOI each committed row was fetched for, so a refresh can carry it", async () => {
    const read = (path: string) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
    const dois = new Map(
      literatureQueries(parse(await read("src/data/literature.yaml"))).map(
        (q: { id: string; doi: string }) => [q.id, q.doi],
      ),
    );
    const meta: Record<string, { doi?: string }> = JSON.parse(
      await read("src/data/literature-meta.json"),
    );
    const drift = Object.entries(meta).filter(([id, row]) => row.doi !== dois.get(id));
    expect(drift.map(([id]) => id)).toEqual([]);
  });

  it("rejects a replay after the literature identifiers change", () => {
    const snapshot = projectSnapshot(queries, new Map(), {});
    expect(() => metadataFromSnapshot(queries.slice(1), snapshot)).toThrow(
      "differs from literature.yaml",
    );
  });
});

describe("literature metadata command", () => {
  let root: string;
  const meta = () => join(root, "src/data/literature-meta.json");
  const lock = () => join(root, ".literature-provenance/refresh.lock");

  function run(...args: string[]) {
    return promisify(execFile)(process.execPath, ["scripts/literature-meta.mjs", ...args], {
      cwd: root,
      env: { ...process.env, PATH: join(root, "bin") + delimiter + process.env.PATH },
      timeout: 5000,
    });
  }

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "literature-meta-"));
    await mkdir(join(root, "scripts/lib"), { recursive: true });
    await mkdir(join(root, "src/data"), { recursive: true });
    await mkdir(join(root, "bin"));
    for (const file of [
      "scripts/literature-meta.mjs",
      "scripts/lib/cli.mjs",
      "scripts/lib/openalex.mjs",
    ]) {
      await copyFile(new URL(`../${file}`, import.meta.url), join(root, file));
    }
    await symlink(new URL("../node_modules", import.meta.url), join(root, "node_modules"), "dir");
    await writeFile(join(root, "src/data/literature.yaml"), "[]\n");
    await writeFile(join(root, "bin/uvx"), "#!/usr/bin/env node\n", { mode: 0o755 });
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it.each([
    ["refresh", []],
    ["replay", ["--replay"]],
  ] as const)("refuses %s while another run holds the lock", async (_mode, args) => {
    await mkdir(lock(), { recursive: true });
    const raw = join(root, ".literature-provenance/data/raw");
    await mkdir(raw, { recursive: true });
    await writeFile(
      join(raw, "openalex-literature-projection"),
      JSON.stringify({ queries: [], fetched: {}, carried: {} }),
    );
    await writeFile(meta(), '{"unchanged":true}\n');
    await expect(run(...args)).rejects.toThrow("A literature metadata command is already running");
    expect(await readFile(meta(), "utf8")).toBe('{"unchanged":true}\n');
  });

  it("asks for a refresh when replaying without a local snapshot", async () => {
    await writeFile(meta(), '{"unchanged":true}\n');
    const error = await run("--replay").catch((e) => e);
    expect(error.code).toBe(1);
    expect(error.stderr).toBe("No local snapshot: run `pnpm run literature-meta` first.\n");
    expect(await readFile(meta(), "utf8")).toBe('{"unchanged":true}\n');
    await run();
  });

  it("names the lock and how to clear it", async () => {
    await mkdir(lock(), { recursive: true });
    const error = await run().catch((e) => e);
    expect(error.code).toBe(1);
    expect(error.stderr).toContain("rmdir .literature-provenance/refresh.lock");
  });

  it("recreates missing metadata and releases the lock after a success", async () => {
    await run();
    expect(await readFile(meta(), "utf8")).toBe("{}\n");
    await run();
  });

  it("preserves malformed metadata and releases the lock after an error", async () => {
    await writeFile(meta(), "not JSON");
    await expect(run()).rejects.toThrow("SyntaxError");
    expect(await readFile(meta(), "utf8")).toBe("not JSON");
    await rm(meta());
    await run();
  });
});
