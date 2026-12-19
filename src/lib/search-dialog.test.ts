import { describe, expect, it } from "vitest";
import { additionalPapers, exactPapers, identifier, type PaperLookup } from "./search-dialog";

const entries: PaperLookup[] = [
  ["first", "A Search for Heat", "10.9999/heat", "2612.01001"],
  ["second", "A Search for Heat, Part 2", "10.9999/heat-2"],
];

describe("exact paper lookup", () => {
  it.each([
    " a   SEARCH for HEAT ",
    "Ａ Search for Heat", // full-width A only matches after NFKC
    "10.9999/HEAT",
    "doi: 10.9999/heat",
    "https://doi.org/10.9999/heat",
    "https://doi.org/10.9999/heat?source=clipboard#abstract",
    "https://doi.org/10.9999%2fheat",
    "https://arxiv.org/abs/2612.01001v2?context=cs",
    "https://arxiv.org/html/2612.01001v2",
    "https://doi.org/10.48550/arXiv.2612.01001",
    "https://arxiv.org/pdf/2612.01001v3.pdf",
    "arXiv:2612.01001",
  ])("returns an exact paper for %s", (query) => {
    expect(exactPapers(entries, query)).toEqual([entries[0]]);
  });

  it("recognises unknown identifiers but not incomplete titles", () => {
    expect(identifier("https://dx.doi.org/10.9999/missing")).toBe("10.9999/missing");
    expect(exactPapers(entries, "https://dx.doi.org/10.9999/missing")).toEqual([]);
    expect(exactPapers(entries, "a search for")).toEqual([]);
    expect(exactPapers(entries, "")).toEqual([]);
    expect(identifier("https://doi.org/10.9999/%ZZ")).toBeUndefined();
    expect(identifier("https://example.com/10.9999/heat")).toBeUndefined();
    expect(identifier("10.9999/heat?a")).toBe("10.9999/heat?a");
  });
});

describe("related result deduplication", () => {
  it("preserves order and does not mistake a literature page for its anchored papers", () => {
    const first = { href: "/literature/#first" };
    const second = { href: "/literature/#second" };
    const third = { href: "/literature/#third" };
    expect(
      additionalPapers(
        [first, second, second, third],
        ["https://example.com/literature", "https://example.com/literature#first"],
        "https://example.com/",
      ),
    ).toEqual([second, third]);
  });
});
