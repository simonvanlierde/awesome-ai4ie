import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Plain Markdown and YAML cannot import src/site.ts, so they keep a copy of the invite.
const LITERAL_COPIES = [
  ".github/ISSUE_TEMPLATE/config.yml",
  "CONTRIBUTING.md",
  "README.md",
  "src/site.ts",
];

describe("Discord invite", () => {
  it("lives in src/site.ts and in files that cannot import it", () => {
    const grep = spawnSync(
      "git",
      ["grep", "--untracked", "-l", "-e", "discord\\.gg/", "-e", "discord\\.com/invite/"],
      { cwd: join(import.meta.dirname, ".."), encoding: "utf8" },
    );
    // git grep exits 1 when nothing matches; anything else is an error worth seeing.
    expect(grep.status, grep.stderr).toBeLessThan(2);
    const files = grep.stdout.trim().split("\n").filter(Boolean);
    expect(files.sort()).toEqual(LITERAL_COPIES);
  });
});
