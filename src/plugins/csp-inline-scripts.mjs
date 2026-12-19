/**
 * Hash each page's own inline scripts and styles into its Content-Security-Policy, and send that
 * policy as a response header on Cloudflare Workers.
 *
 * Astro's `security.csp` hashes the scripts it renders, but not the `is:inline` ones that
 * Starlight writes (the theme provider and the search button), and it lists every hash of the
 * whole site on every page. This reads the built pages and sets each page's script-src and
 * style-src hashes to the inline scripts and styles that page holds, so a Starlight update that
 * changes one needs no manual hash.
 *
 * It then writes one `_headers` rule per page with the same policy. The <meta> tag stays: GitHub
 * Pages and `astro preview` ignore `_headers`, and the Worker's 404 page is served on any path,
 * which no per-path rule matches.
 */
import { createHash } from "node:crypto";
import { appendFile, readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const META = /(<meta http-equiv="content-security-policy" content=")([^"]*)(")/;
export const INLINE_SCRIPT = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g;
export const INLINE_STYLE = /<style[^>]*>([\s\S]*?)<\/style>/g;
const HASH = / 'sha256-[^']*'/g;
const INDEX_HTML = /(^|\/)index\.html$/;
const HTML = /\.html$/;
// `_headers` reads `:name` as a placeholder, `*` as a splat and `%` as an escape.
const PATTERN_SYNTAX = /[:*%\s]/;
// Cloudflare's documented limits for Workers static assets `_headers`.
export const MAX_LINE = 2000;
export const MAX_RULES = 100;

/** The CSP sources of the bodies `pattern` matches in `html`, one per distinct body. */
export const hashes = (html, pattern) => [
  ...new Set(
    [...html.matchAll(pattern)].map(
      ([, body]) => `'sha256-${createHash("sha256").update(body).digest("base64")}'`,
    ),
  ),
];

/** `policy` with the hashes of `directive` replaced by `list`. */
function setHashes(policy, directive, list) {
  return policy.replace(new RegExp(`(${directive} )([^;]*)`), (_, name, sources) =>
    [name + sources.replace(HASH, ""), ...list].join(" "),
  );
}

/** The CSP of a built page's meta tag, or undefined for a page without one. */
export function metaPolicy(html) {
  return META.exec(html)?.[2];
}

/** `html` with the script-src and style-src hashes of its CSP meta tag set to its inline scripts and styles. */
export function addInlineScriptHashes(html) {
  const policy = metaPolicy(html);
  if (policy === undefined) return html;
  const fixed = setHashes(
    setHashes(policy, "script-src", hashes(html, INLINE_SCRIPT)),
    "style-src",
    hashes(html, INLINE_STYLE),
  );
  return html.replace(META, (_, open, __, close) => open + fixed + close);
}

/** The URL path Workers static assets serve a built HTML file at (`tools/index.html` is `/tools/`). */
export function pagePath(file) {
  const path = `/${file.replace(INDEX_HTML, "$1").replace(HTML, "")}`;
  if (PATTERN_SYNTAX.test(path))
    throw new Error(`page path ${JSON.stringify(path)} is not a literal _headers path`);
  return path;
}

/** `_headers` rules that send each page's policy, `pages` mapping a URL path to its policy. */
export function headerRules(pages) {
  const rules = [...pages].map(
    ([path, policy]) => `${path}\n  Content-Security-Policy: ${policy}\n`,
  );
  const long = rules.flatMap((rule) => rule.split("\n")).find((line) => line.length > MAX_LINE);
  if (long) throw new Error(`_headers line over ${MAX_LINE} characters: ${long.slice(0, 80)}...`);
  return rules.join("\n");
}

export function cspInlineScripts() {
  return {
    name: "csp-inline-scripts",
    hooks: {
      "astro:build:done": async ({ dir }) => {
        const root = fileURLToPath(dir);
        const pages = new Map();
        const files = (await readdir(root, { recursive: true })).sort();
        for (const file of files) {
          if (!file.endsWith(".html")) continue;
          const html = await readFile(`${root}/${file}`, "utf8");
          const fixed = addInlineScriptHashes(html);
          if (fixed !== html) await writeFile(`${root}/${file}`, fixed);
          const policy = metaPolicy(fixed);
          if (policy !== undefined) pages.set(pagePath(file), policy);
        }
        if (!pages.size) return;
        const headers = `${root}/_headers`;
        const existing = await readFile(headers, "utf8").catch(() => "");
        const count = existing.split("\n").filter((line) => line.startsWith("/")).length;
        if (count + pages.size > MAX_RULES) {
          throw new Error(`_headers would hold ${count + pages.size} rules, over ${MAX_RULES}`);
        }
        await appendFile(
          headers,
          `\n# Each page's Content-Security-Policy, as in its <meta> tag.\n${headerRules(pages)}`,
        );
      },
    },
  };
}
