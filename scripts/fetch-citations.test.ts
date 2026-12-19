import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { get, sourceOf, updateCache } from "./fetch-citations.mjs";

const good = { id: "good", doi: "10.1234/good", year: 2024 };
const moved = { id: "moved", doi: "10.1234/new", year: 2024 };
const added = { id: "added", arxiv: "2401.00001", year: 2024 };
const record = (source: string) => ({ source, bibtex: "@article{x,}", ris: "TY  - JOUR\nER  - " });
const fresh = { bibtex: "@article{fresh,}", ris: "TY  - JOUR\nER  - " };

describe("updateCache", () => {
  afterEach(() => vi.restoreAllMocks());

  it("keeps the previous record when a refresh fails, and drops only removed entries", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const cache = {
      good: record(sourceOf(good)),
      moved: record("doi:10.1234/old"),
      gone: record("doi:10.1234/gone"),
    };
    const failing = () => Promise.reject(new Error("HTTP 429"));
    const out = await updateCache([good, moved, added], cache, failing, {
      refresh: true,
      pause: () => Promise.resolve(),
    });
    // A record fetched for another DOI is the wrong paper, so it goes.
    expect(out.cache).toEqual({ good: cache.good });
    expect(out.failed).toEqual(["good", "moved", "added"]);
    expect(out.stale).toEqual(["good"]);
  });

  it("refetches every entry on refresh and only changed ones otherwise", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const cache = { good: record(sourceOf(good)), moved: record("doi:10.1234/old") };
    const fetchOne = vi.fn((_e: { id: string }) => Promise.resolve(fresh));
    const pause = () => Promise.resolve();
    const partial = await updateCache([good, moved], cache, fetchOne, { pause });
    expect(fetchOne.mock.calls.map(([e]) => e.id)).toEqual(["moved"]);
    expect(partial.cache.good).toBe(cache.good);
    fetchOne.mockClear();
    const full = await updateCache([good, moved], cache, fetchOne, { refresh: true, pause });
    expect(fetchOne.mock.calls.map(([e]) => e.id)).toEqual(["good", "moved"]);
    expect(full.cache.good).toEqual({ source: sourceOf(good), ...fresh });
    expect(full.failed).toEqual([]);
  });
});

describe("get", () => {
  let close: () => void = () => undefined;
  afterEach(() => close());

  it("times out a response whose body stalls, naming the URL", async () => {
    const server = createServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.write("partial");
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    close = () => {
      server.closeAllConnections();
      server.close();
    };
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/stall`;
    await expect(get(url, "text/plain", 200)).rejects.toThrow(url);
  });
});
