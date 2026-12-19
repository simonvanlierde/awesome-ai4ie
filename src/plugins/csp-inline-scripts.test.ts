import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import {
  addInlineScriptHashes,
  cspInlineScripts,
  headerRules,
  MAX_LINE,
  pagePath,
} from "./csp-inline-scripts.mjs";

const hash = (body: string) => `'sha256-${createHash("sha256").update(body).digest("base64")}'`;
const page = (policy: string, scripts: string) =>
  `<head><meta http-equiv="content-security-policy" content="${policy}">${scripts}</head>`;

describe("addInlineScriptHashes", () => {
  it("adds the hash of an inline script to script-src and leaves other directives alone", () => {
    const out = addInlineScriptHashes(
      page("img-src 'self'; script-src 'self'; style-src 'self'", "<script>a()</script>"),
    );
    expect(out).toContain(`script-src 'self' ${hash("a()")}; style-src 'self'`);
  });

  it("skips external scripts and hashes already listed", () => {
    const listed = page(
      `script-src 'self' ${hash("a()")}`,
      '<script src="/x.js"></script><script>a()</script>',
    );
    expect(addInlineScriptHashes(listed)).toBe(listed);
  });

  it("hashes an identical script once", () => {
    const out = addInlineScriptHashes(
      page("script-src 'self'", "<script>a()</script><script>a()</script>"),
    );
    expect(out.split(hash("a()")).length).toBe(2);
  });

  it("drops hashes of scripts and styles the page does not hold", () => {
    const out = addInlineScriptHashes(
      page(
        `script-src 'self' ${hash("gone()")}; style-src 'self' ${hash("p{}")}; style-src-attr 'unsafe-inline'`,
        "<style>a{}</style><script>a()</script>",
      ),
    );
    expect(out).toContain(
      `script-src 'self' ${hash("a()")}; style-src 'self' ${hash("a{}")}; style-src-attr 'unsafe-inline'`,
    );
  });

  it("returns a page without a policy unchanged", () => {
    expect(addInlineScriptHashes("<script>a()</script>")).toBe("<script>a()</script>");
  });
});

describe("pagePath", () => {
  it.each([
    ["index.html", "/"],
    ["tools/index.html", "/tools/"],
    ["404.html", "/404"],
  ])("serves %s at %s", (file, path) => {
    expect(pagePath(file)).toBe(path);
  });

  it.each(["a:b/index.html", "*.html", "100%.html", "a b/index.html"])(
    "rejects %s, which _headers would read as a pattern",
    (file) => {
      expect(() => pagePath(file)).toThrow("not a literal _headers path");
    },
  );
});

describe("headerRules", () => {
  it("writes one rule per page", () => {
    expect(headerRules(new Map([["/", "default-src 'self'"]]))).toBe(
      "/\n  Content-Security-Policy: default-src 'self'\n",
    );
  });

  it("fails on a line over Cloudflare's limit", () => {
    expect(() => headerRules(new Map([["/", "x".repeat(MAX_LINE)]]))).toThrow(`over ${MAX_LINE}`);
  });
});

describe("cspInlineScripts", () => {
  it("rewrites root and nested HTML files that need hashes and leaves other files untouched", async () => {
    const dir = await mkdtemp(join(tmpdir(), "csp-inline-"));
    try {
      const subDir = join(dir, "sub");
      await mkdir(subDir);
      const htmlPath = join(dir, "index.html");
      const nestedPath = join(subDir, "nested.html");
      const cleanPath = join(dir, "clean.html");
      const txtPath = join(dir, "note.txt");
      const alreadyHashed = page(`script-src 'self' ${hash("c()")}`, "<script>c()</script>");
      await writeFile(htmlPath, page("script-src 'self'", "<script>b()</script>"));
      await writeFile(nestedPath, page("script-src 'self'", "<script>d()</script>"));
      await writeFile(cleanPath, alreadyHashed);
      await writeFile(txtPath, "<script>b()</script>");
      const hook = cspInlineScripts().hooks["astro:build:done"];
      await hook({ dir: pathToFileURL(dir) });
      expect(await readFile(htmlPath, "utf8")).toContain(hash("b()"));
      expect(await readFile(nestedPath, "utf8")).toContain(hash("d()"));
      expect(await readFile(cleanPath, "utf8")).toBe(alreadyHashed);
      expect(await readFile(txtPath, "utf8")).toBe("<script>b()</script>");
      const headers = await readFile(join(dir, "_headers"), "utf8");
      expect(headers).toContain(
        `/sub/nested\n  Content-Security-Policy: script-src 'self' ${hash("d()")}\n`,
      );
      expect(headers).toContain(`/\n  Content-Security-Policy: script-src 'self' ${hash("b()")}\n`);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
