import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "vitest";
import { weighAll } from "../../scripts/page-weight.mjs";
import { footprint, pageFigure } from "../lib/footprint.mjs";
import { footprintNumbers } from "./footprint.mjs";

const PAGE = "footprint/index.html";

test("the footprint page shows its own weight with its figures filled in", async () => {
  const root = mkdtempSync(join(tmpdir(), "dist-"));
  mkdirSync(join(root, "footprint"));
  const filler = Array.from({ length: 3000 }, (_, i) => i * 7919).join(" ");
  writeFileSync(join(root, PAGE), `<html><p>${filler}</p>%%fp:pageFigure%% %%fp:maxKb%%</html>`);
  writeFileSync(join(root, "index.html"), "<html>home</html>");
  const { hooks } = footprintNumbers();
  await hooks["astro:build:done"]({ dir: pathToFileURL(`${root}/`) });
  const out = readFileSync(join(root, PAGE), "utf8");
  expect(out).not.toContain("%%fp:");
  // The figure as the final files weigh: a single fill would show the page before its figure.
  expect(out).toContain(pageFigure(footprint(await weighAll(root)), PAGE));
});
