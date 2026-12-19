#!/usr/bin/env node
/**
 * Checks that dist/_headers sends every built page the Content-Security-Policy of its <meta> tag,
 * that every response gets frame-ancestors 'none', that no directive but style-src-attr allows
 * 'unsafe-inline', and that the file stays within Cloudflare's limits. Exits 1 on any problem.
 *
 *   pnpm run build && pnpm run csp-headers
 */

import { readdir, readFile } from "node:fs/promises";
import process from "node:process";
import { MAX_LINE, MAX_RULES, metaPolicy, pagePath } from "../src/plugins/csp-inline-scripts.mjs";

const text = await readFile("dist/_headers", "utf8");
const rules = new Map();
let path;
for (const line of text.split("\n")) {
  if (line.startsWith("/")) {
    path = line.trim();
    rules.set(path, []);
  } else if (line.trim().startsWith("Content-Security-Policy:")) {
    rules.get(path).push(line.slice(line.indexOf(":") + 1).trim());
  }
}

const problems = [];
if (rules.size > MAX_RULES) problems.push(`${rules.size} rules, over ${MAX_RULES}`);
for (const line of text.split("\n")) {
  if (line.length > MAX_LINE)
    problems.push(`line of ${line.length} characters: ${line.slice(0, 60)}`);
}
if (!rules.get("/*")?.includes("frame-ancestors 'none'")) {
  problems.push("/* does not send frame-ancestors 'none'");
}
let pages = 0;
for (const file of await readdir("dist", { recursive: true })) {
  if (!file.endsWith(".html")) continue;
  const policy = metaPolicy(await readFile(`dist/${file}`, "utf8"));
  if (policy === undefined) continue;
  pages += 1;
  const sent = rules.get(pagePath(file));
  if (!sent?.includes(policy))
    problems.push(`${pagePath(file)}: header policy differs from the meta tag of ${file}`);
}
for (const [rule, policies] of rules) {
  for (const directive of policies.flatMap((policy) => policy.split(";"))) {
    if (directive.includes("'unsafe-inline'") && !directive.trim().startsWith("style-src-attr ")) {
      problems.push(`${rule}: 'unsafe-inline' in ${directive.trim().split(" ")[0]}`);
    }
  }
}
if (!pages) problems.push("no built page has a CSP meta tag");

for (const problem of problems) console.log(problem);
console.log(
  `${pages} pages, ${rules.size} rules, longest line ${Math.max(...text.split("\n").map((l) => l.length))} characters`,
);
process.exitCode = problems.length ? 1 : 0;
