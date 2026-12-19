import assert from "node:assert/strict";
import process from "node:process";
import { after, test } from "node:test";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";

const root = new URL(process.argv[2] ?? "http://localhost:4321/");
const browser = await chromium.launch();
const DOI = "10.2196/54345";
const TITLE = "Reference hallucination score for medical artificial intelligence chatbots";
const TOPIC = "which papers map building stocks from satellites?";
const PAPER = {
  title: "Estimation and mapping of the material stocks of buildings of Europe",
  href: "/literature/#example-building-stocks-paper",
  year: 2021,
  blurb: "An example response used to test how the search dialog presents a paper.",
};

async function open(t, { onSearch, onLookup, colorScheme = "light" } = {}) {
  const page = await (
    await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme })
  ).newPage();
  t.after(() => page.context().close());
  const sent = [];
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== root.origin) return route.abort();
    if (url.pathname.endsWith("/paper-lookup.json") && onLookup) {
      return onLookup(route);
    }
    if (!url.pathname.endsWith("/api/search")) return route.continue();
    sent.push(route.request().postDataJSON().q);
    return onSearch?.(route) ?? route.fulfill({ json: { hits: [PAPER, PAPER] } });
  });
  await page.goto(root.href);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Search" });
  const input = dialog.getByRole("textbox", { name: "Search", exact: true });
  return { page, dialog, input, sent };
}

test("a DOI opens its paper directly, without unrelated keyword hits or a Worker request", async (t) => {
  const { page, dialog, input, sent } = await open(t);
  await input.fill(`https://doi.org/${DOI}?source=clipboard#abstract`);
  const exact = dialog.getByRole("list", { name: "Exact paper matches" });
  const link = exact.getByRole("link", { name: TITLE, exact: true });
  await link.waitFor();
  assert.equal(await dialog.locator(".pagefind-ui__drawer").isVisible(), false);
  assert.deepEqual(sent, []);
  await input.fill("doi: 10.9999/ai4ie-missing-record-example");
  await dialog.locator(".ss-id-status").waitFor();
  assert.equal(await exact.isVisible(), false);
  assert.deepEqual(sent, []);
  await input.fill(TITLE);
  await link.waitFor();
  await dialog.getByRole("button", { name: "Clear", exact: true }).click();
  await exact.waitFor({ state: "hidden" });
  assert.equal(await input.inputValue(), "");
  assert.equal(await page.locator("dialog").isVisible(), true);
  assert.deepEqual(sent, []);
  await input.fill(`doi: ${DOI}`);
  await link.waitFor();
  const target = new URL(await link.getAttribute("href"), root);
  await input.press("Enter");
  await page.waitForURL(target.href);
});

test("keyword results come before deduplicated related papers, with a keyboard jump", async (t) => {
  const { page, dialog, input } = await open(t, { colorScheme: "dark" });
  await input.fill("material stock mapping");
  const heading = dialog.getByRole("heading", { name: "Related papers" });
  await heading.waitFor();
  const keyword = dialog.locator(".pagefind-ui__result-link").first();
  await keyword.waitFor();
  const jump = dialog.getByRole("button", { name: "Go to related papers" });
  await jump.focus();
  await jump.press("Enter");
  assert.equal(await heading.evaluate((el) => document.activeElement === el), true);
  assert.equal(await dialog.locator(".ss-results li").count(), 1);
  assert.equal(
    await keyword.evaluate((el) => {
      const related = document.getElementById("ss-related-title");
      return el.compareDocumentPosition(related) === Node.DOCUMENT_POSITION_FOLLOWING;
    }),
    true,
  );
  assert.equal(
    await page.evaluate(() => {
      const frame = document.querySelector("dialog .dialog-frame");
      return frame.scrollWidth - frame.clientWidth;
    }),
    0,
  );
  const accessibility = await new AxeBuilder({ page })
    .include("dialog")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  assert.deepEqual(
    accessibility.violations.map(({ id }) => id),
    [],
  );
});

test("typing a new query cancels the previous Worker result immediately", async (t) => {
  const delayed = Promise.withResolvers();
  const answered = Promise.withResolvers();
  const { page, dialog, input, sent } = await open(t, {
    onSearch: async (route) => {
      await delayed.promise;
      await route.fulfill({ json: { hits: [PAPER] } }).catch(() => {
        // Typing the next query cancels the request before the fixture can respond.
      });
      answered.resolve();
    },
  });
  await input.fill(TOPIC);
  await dialog.getByText("Looking for related papers…").waitFor({ state: "attached" });
  await input.fill(TITLE);
  const exact = dialog.getByRole("list", { name: "Exact paper matches" });
  await exact.waitFor();
  delayed.resolve();
  // Give the late answer the time it would need to render before asserting it did not.
  await Promise.race([
    answered.promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("the late /api/search request never ran")), 10_000),
    ),
  ]);
  await page.evaluate(() => new Promise(requestAnimationFrame));
  assert.deepEqual(sent, [TOPIC]);
  assert.equal(await dialog.getByRole("heading", { name: "Related papers" }).isVisible(), false);
});

test("a failed local lookup keeps Pagefind available and does not send an exact title", async (t) => {
  const { page, dialog, input, sent } = await open(t, {
    onLookup: (route) => route.fulfill({ status: 503 }),
  });
  const response = page.waitForResponse((res) => res.url().endsWith("/paper-lookup.json"));
  await input.fill(TITLE);
  assert.equal((await response).status(), 503);
  await dialog.locator(".pagefind-ui__result-link").first().waitFor();
  assert.deepEqual(sent, []);
});

test("a pending identifier lookup leaves Pagefind results visible", async (t) => {
  const { promise, resolve } = Promise.withResolvers();
  const { page, dialog, input, sent } = await open(t, {
    onLookup: async (route) => {
      await promise;
      return route.fulfill({ status: 503 });
    },
  });
  const lookup = page.waitForRequest((req) => req.url().endsWith("/paper-lookup.json"));
  const response = page.waitForResponse((res) => res.url().endsWith("/paper-lookup.json"));
  const keyword = dialog.locator(".pagefind-ui__result-link").first();
  await input.fill(DOI);
  try {
    await lookup;
    await keyword.waitFor({ state: "attached" });
    assert.equal(await keyword.isVisible(), true);
  } finally {
    resolve();
    await response;
  }
  assert.equal(await keyword.isVisible(), true);
  assert.deepEqual(sent, []);
});

test("an unfinished input-method composition never sends a query", async (t) => {
  const { page, dialog, input, sent } = await open(t);
  await page.clock.install();
  await input.fill("a question about another paper");
  await input.dispatchEvent("compositionstart");
  await input.fill(TOPIC);
  await page.clock.runFor(600);
  assert.deepEqual(sent, []);
  await input.dispatchEvent("compositionend");
  await page.clock.runFor(600);
  await dialog.getByRole("heading", { name: "Related papers" }).waitFor();
  assert.deepEqual(sent, [TOPIC]);
});

test("cancelling the dialog before debounce does not send its query", async (t) => {
  const { page, dialog, input, sent } = await open(t);
  await page.clock.install();
  await input.fill(TOPIC);
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await dialog.waitFor({ state: "hidden" });
  await page.clock.runFor(600);
  assert.deepEqual(sent, []);

  await page.getByRole("button", { name: "Search", exact: true }).click();
  const next = "material stock mapping";
  await input.fill(next);
  await page.clock.runFor(600);
  await dialog.getByRole("heading", { name: "Related papers" }).waitFor();
  assert.deepEqual(sent, [next]);
});

test("reopening an unchanged search keeps completed results without another request", async (t) => {
  const { page, dialog, input, sent } = await open(t);
  await page.clock.install();
  await input.fill(TOPIC);
  await page.clock.runFor(600);
  const paper = dialog.getByRole("link", { name: PAPER.title, exact: true });
  await paper.waitFor();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Search", exact: true }).click();
  assert.equal(await input.inputValue(), TOPIC);
  assert.equal(await paper.isVisible(), true);
  await page.clock.runFor(600);
  assert.deepEqual(sent, [TOPIC]);
});

after(() => browser.close());
