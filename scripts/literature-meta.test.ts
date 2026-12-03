import { describe, expect, it } from "vitest";
import { literatureQueries, metadataFromSnapshot, projectSnapshot } from "./literature-meta.mjs";

const SHA256 = /^[a-f0-9]{64}$/;

describe("OpenAlex literature snapshots", () => {
  const queries = literatureQueries([
    { id: "zeta", doi: "10.1234/EXISTING" },
    { id: "alpha", arxiv: "2301.00001" },
    { id: "missing", doi: "10.1234/missing" },
    { id: "no-identifier" },
  ]);

  it("replays a projection with the previous rows a partial response did not replace", () => {
    const works = new Map([
      [
        "10.48550/arxiv.2301.00001",
        {
          id: "https://openalex.org/W123",
          primary_topic: null,
          abstract_inverted_index: { private_word: [0] },
        },
      ],
    ]);
    const previous = { zeta: { openalex: "W999", topic: null, abstract: null } };
    const snapshot = projectSnapshot(queries, works, previous);
    expect(JSON.stringify(snapshot)).not.toContain("private_word");
    const result = metadataFromSnapshot(queries, JSON.parse(JSON.stringify(snapshot)));
    expect(Object.keys(result)).toEqual(["alpha", "zeta"]);
    expect(result.alpha.abstract).toMatch(SHA256);
    expect(result.zeta).toEqual(previous.zeta);
  });

  it("rejects a replay after the literature identifiers change", () => {
    const snapshot = projectSnapshot(queries, new Map(), {});
    expect(() => metadataFromSnapshot(queries.slice(1), snapshot)).toThrow(
      "differs from literature.yaml",
    );
  });
});
