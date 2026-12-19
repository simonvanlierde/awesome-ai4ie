import { execFileSync } from "node:child_process";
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
    const files = execFileSync("git", ["grep", "--untracked", "-l", "discord\\.gg/"], {
      cwd: join(import.meta.dirname, ".."),
      encoding: "utf8",
    })
      .trim()
      .split("\n");
    expect(files.sort()).toEqual(LITERAL_COPIES);
  });
});
