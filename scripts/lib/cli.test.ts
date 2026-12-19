import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { usage } from "./cli.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
// Any fetch throws, so a script that ignored the flags could not reach the network.
const NO_NETWORK = `--import=data:text/javascript,${encodeURIComponent('globalThis.fetch = () => { throw new Error("network"); };')}`;

function run(script: string, ...args: string[]) {
  return promisify(execFile)(process.execPath, [script, ...args], {
    cwd: root,
    env: {
      ...process.env,
      NODE_OPTIONS: NO_NETWORK,
      CLOUDFLARE_API_TOKEN: "",
      OPENALEX_API_KEY: "",
    },
    timeout: 20_000,
  });
}

describe("usage", () => {
  it("reads a // header and a block header after a shebang", () => {
    expect(usage("// One.\n//\n//   run it\nimport x;\n")).toBe("One.\n\n  run it");
    expect(usage("#!/usr/bin/env node\n/**\n * One.\n *\n *   run it\n */\nimport x;")).toBe(
      "One.\n\n  run it",
    );
  });
});

describe.each([
  "scripts/cited-figures.mjs",
  "scripts/embed-literature.mjs",
  "scripts/fetch-citations.mjs",
  "scripts/figure-numbers.mjs",
  "scripts/literature-meta.mjs",
  "scripts/openalex-candidates.mjs",
  "scripts/search-dialog-eval.mjs",
  "scripts/search-eval.mjs",
])("%s", (script) => {
  it("prints its header for --help and exits 0", async () => {
    const { stdout } = await run(script, "--help");
    expect(stdout.trim()).toBe(usage(await readFile(`${root}/${script}`, "utf8")));
    expect(stdout.trim()).not.toBe("");
  });

  it("exits non-zero on an unknown flag before doing anything", async () => {
    await expect(run(script, "--no-such-flag")).rejects.toMatchObject({
      code: 2,
      stderr: expect.stringContaining("--no-such-flag"),
    });
  });
});
