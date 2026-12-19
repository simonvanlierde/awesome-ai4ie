#!/usr/bin/env node
/**
 * Checks dist/ against its _headers before deploy. Exits 1 on any problem:
 * - every HTML page but a redirect stub has a CSP <meta> tag, whose script-src and style-src
 *   hashes are exactly those of the page's final inline scripts and styles (a plugin that
 *   rewrites a page after the hashes would otherwise ship a blocked script);
 * - _headers sends each such page exactly one CSP, the same as its meta tag;
 * - every response gets frame-ancestors 'none', and no directive but style-src-attr allows
 *   'unsafe-inline';
 * - the file stays within Cloudflare's limits, counting every rule, repeated paths too.
 *
 *   pnpm run build && pnpm run csp-headers
 */

import { readdir, readFile } from "node:fs/promises";
import process from "node:process";
import {
  hashes,
  INLINE_SCRIPT,
  INLINE_STYLE,
  MAX_LINE,
  MAX_RULES,
  metaPolicy,
  pagePath,
} from "../src/plugins/csp-inline-scripts.mjs";

const WHITESPACE = /\s+/;
const REFRESH = /<meta http-equiv="refresh"/i;
const SCRIPT_OR_STYLE = /<script|<style/i;

const text = await readFile("dist/_headers", "utf8");
const lines = text.split("\n");
const policies = new Map(); // path -> every CSP value its rules send
let path;
let ruleCount = 0;
for (const line of lines) {
  if (line.startsWith("/")) {
    path = line.trim();
    ruleCount += 1;
    if (!policies.has(path)) policies.set(path, []);
  } else if (line.trim().startsWith("Content-Security-Policy:")) {
    policies.get(path).push(line.slice(line.indexOf(":") + 1).trim());
  }
}

/** The sorted 'sha256-...' sources of `directive` in `policy`. */
function directiveHashes(policy, directive) {
  const sources = policy
    .split(";")
    .map((d) => d.trim().split(WHITESPACE))
    .find(([name]) => name === directive);
  return (sources?.slice(1) ?? []).filter((s) => s.startsWith("'sha256-")).sort();
}

/** Astro's redirect pages: a meta refresh and nothing to run, so they need no policy. */
function isRedirectStub(html) {
  return REFRESH.test(html) && !SCRIPT_OR_STYLE.test(html);
}

const problems = [];
if (ruleCount > MAX_RULES) problems.push(`${ruleCount} rules, over ${MAX_RULES}`);
for (const line of lines) {
  if (line.length > MAX_LINE)
    problems.push(`line of ${line.length} characters: ${line.slice(0, 60)}`);
}
if (!policies.get("/*")?.includes("frame-ancestors 'none'")) {
  problems.push("/* does not send frame-ancestors 'none'");
}
let pages = 0;
for (const file of await readdir("dist", { recursive: true })) {
  if (!file.endsWith(".html")) continue;
  const html = await readFile(`dist/${file}`, "utf8");
  const policy = metaPolicy(html);
  if (policy === undefined) {
    if (!isRedirectStub(html)) problems.push(`${file}: no CSP meta tag`);
    continue;
  }
  pages += 1;
  for (const [directive, pattern] of [
    ["script-src", INLINE_SCRIPT],
    ["style-src", INLINE_STYLE],
  ]) {
    const expected = hashes(html, pattern).sort().join(" ");
    if (directiveHashes(policy, directive).join(" ") !== expected)
      problems.push(
        `${file}: ${directive} hashes differ from the page's inline ${directive.slice(0, -4)}s`,
      );
  }
  const sent = policies.get(pagePath(file)) ?? [];
  if (sent.length !== 1 || sent[0] !== policy)
    problems.push(
      `${pagePath(file)}: _headers sends ${sent.length} CSPs, not exactly the meta tag of ${file}`,
    );
}
for (const [rule, sent] of policies) {
  for (const directive of sent.flatMap((policy) => policy.split(";"))) {
    if (directive.includes("'unsafe-inline'") && !directive.trim().startsWith("style-src-attr ")) {
      problems.push(`${rule}: 'unsafe-inline' in ${directive.trim().split(" ")[0]}`);
    }
  }
}
if (!pages) problems.push("no built page has a CSP meta tag");

for (const problem of problems) console.log(problem);
console.log(
  `${pages} pages, ${ruleCount} rules, longest line ${Math.max(...lines.map((l) => l.length))} characters`,
);
process.exitCode = problems.length ? 1 : 0;
