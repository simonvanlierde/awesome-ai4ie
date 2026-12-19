/**
 * Compare real Pagefind and displayed paper order. All requests stay on the preview.
 *
 *   node scripts/search-dialog-eval.mjs [--url <preview>] [--hits <model-hits.json>]
 */
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { cliArgs } from "./lib/cli.mjs";

const values = cliArgs(import.meta.url, {
  url: { type: "string", default: "http://localhost:4321/" },
  hits: { type: "string" },
});
const root = new URL(values.url);
async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}
const questions = await readJson(new URL("../src/data/search-dialog-eval.json", import.meta.url));
const papers = await readJson(new URL("../dist/literature-index.json", import.meta.url));
const byId = new Map(papers.map((entry) => [entry.id, entry]));
const byUrl = new Map(papers.map((entry) => [new URL(entry.href, root).href, entry.id]));
const offline = values.hits ? await readJson(values.hits) : undefined;
const browser = await chromium.launch();
const page = await browser.newPage();
const sent = [];

try {
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== root.origin) return route.abort();
    if (!url.pathname.endsWith("/api/search")) return route.continue();
    const { q } = route.request().postDataJSON();
    sent.push(q);
    const hits = (offline?.hits[q] ?? []).flatMap((id) => {
      const match = byId.get(id);
      if (!match) throw new Error(`Unknown paper in model results: ${id}`);
      return [match];
    });
    return route.fulfill({ json: { hits } });
  });
  await page.goto(root.href);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const input = page.getByRole("dialog").getByRole("textbox", { name: "Search", exact: true });
  const rows = [];
  for (const { kind, q, expect } of questions) {
    for (const id of expect) {
      if (!byId.has(id)) throw new Error(`Unknown judged paper: ${id}`);
    }
    await input.fill(q);
    await page
      .waitForFunction((query) => {
        const message = document.querySelector(".pagefind-ui__message")?.textContent ?? "";
        const local = document.querySelector(
          ".ss-exact:not([hidden]), .ss-id-status:not([hidden])",
        );
        const related = document.querySelector(".ss-related:not([hidden])");
        return message.includes(query) && !message.startsWith("Searching") && (local || related);
      }, q)
      .catch((error) => {
        throw new Error(`${q}: ${error.message}`);
      });
    function links(selector, visible) {
      return page
        .locator(selector)
        .evaluateAll(
          (items, shown) =>
            items.filter((a) => !shown || a.getClientRects().length).map((a) => a.href),
          visible,
        );
    }
    const keywords = await links(".pagefind-ui__result-link", false);
    const displayed = await links(".ss-exact a, .pagefind-ui__result-link, .ss-results a", true);
    // Treat a literature page and its sections as pages, not individual paper matches.
    const semantic = offline
      ? (offline.hits[q] ?? []).map((id) => new URL(byId.get(id).href, root).href)
      : undefined;
    rows.push({ kind, q, expect, keyword: keywords, ...(semantic && { semantic }), displayed });
  }
  console.log(
    offline
      ? `Semantic lane: ${offline.model}; raw scores. Not the production Worker.`
      : "Worker returned no papers in this local run.",
  );
  for (const kind of [...new Set(rows.map((row) => row.kind))]) {
    const group = rows.filter((row) => row.kind === kind);
    for (const mode of ["keyword", ...(offline ? ["semantic"] : []), "displayed"]) {
      const summary = { first: 0, top3: 0, suggestedPapersForUnanswerable: 0 };
      for (const row of group) {
        const ids = row[mode].map((href) => byUrl.get(href));
        if (row.expect.includes(ids[0])) summary.first++;
        if (ids.slice(0, 3).some((id) => row.expect.includes(id))) summary.top3++;
        if (!row.expect.length && ids.some(Boolean)) summary.suggestedPapersForUnanswerable++;
      }
      console.log(JSON.stringify({ kind, mode, queries: group.length, ...summary }));
    }
  }
  console.log(`Simulated Worker requests: ${sent.length}/${questions.length}`);
} finally {
  await browser.close();
}
