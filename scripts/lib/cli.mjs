// Strict argument parsing for the scripts, so a typo or --help never starts a network run.
import { readFileSync } from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const SHEBANG = /^#!.*\n/;
const BLOCK = /^\/\*\*?([\s\S]*?)\*\//;
const BLOCK_LINE = /^\s*\* ?/;
const LINES = /^(?:\/\/.*\n)+/;
const LINE = /^\/\/ ?/;

/** The script's leading comment (`//` lines or a block comment) as plain text. */
export function usage(source) {
  const head = source.replace(SHEBANG, "");
  const block = head.match(BLOCK)?.[1];
  const lines = block
    ? block.split("\n").map((line) => line.replace(BLOCK_LINE, ""))
    : (head.match(LINES)?.[0] ?? "").split("\n").map((line) => line.replace(LINE, ""));
  return lines.join("\n").trim();
}

/**
 * parseArgs with strict: true and a --help that prints the script's header and exits 0.
 * An unknown flag or a stray positional exits 2. A leading `--` (from `pnpm run x -- …`)
 * is dropped.
 * @param {string} scriptUrl the calling script's import.meta.url
 * @param {import("node:util").ParseArgsConfig["options"]} options
 */
export function cliArgs(scriptUrl, options = {}) {
  const args = process.argv.slice(2);
  if (args[0] === "--") args.shift();
  let parsed;
  try {
    parsed = parseArgs({ args, options: { help: { type: "boolean", short: "h" }, ...options } });
  } catch (error) {
    console.error(`${error.message}\nRun with --help for usage.`);
    process.exit(2);
  }
  if (parsed.values.help) {
    console.log(usage(readFileSync(fileURLToPath(scriptUrl), "utf8")));
    process.exit(0);
  }
  return parsed.values;
}
