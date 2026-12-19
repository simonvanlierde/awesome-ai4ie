import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { CONTRIBUTION_TYPES } from "../../worker/contribute";
import { CHAPTERS } from "../lib/chapters";
import { RESOURCE_KINDS } from "./schemas";
import { TAGS } from "./tags";

// The issue forms copy the tag labels and page names by hand, because GitHub
// reads them as static YAML. This keeps them in step with the site.
const root = join(import.meta.dirname, "..", "..");
const formsDir = join(root, ".github", "ISSUE_TEMPLATE");
const ISSUE_FORMS = readdirSync(formsDir)
  .filter((f) => f.endsWith(".yml") && f !== "config.yml")
  .map((f) => f.slice(0, -4));

type Field = {
  type: string;
  id?: string;
  attributes: { label?: string; options?: unknown[] };
};
const fields = (form: string): Field[] =>
  parse(readFileSync(join(formsDir, `${form}.yml`), "utf8")).body;
const options = (form: string, id: string) =>
  fields(form).find((f) => f.id === id)?.attributes.options;

// The parts of GitHub's issue form schema a hand edit is likely to break. GitHub
// drops an invalid form from the chooser without an error.
describe.each(ISSUE_FORMS)("%s.yml", (form) => {
  const yml = parse(readFileSync(join(formsDir, `${form}.yml`), "utf8"));
  it("has a name, a description and a body", () => {
    expect(yml.name).toBeTruthy();
    expect(yml.description).toBeTruthy();
    expect(yml.body.length).toBeGreaterThan(0);
  });
  it("has unique ids, labelled fields and unique options", () => {
    const ids = yml.body.flatMap((f: Field) => (f.id ? [f.id] : []));
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of yml.body.filter((field: Field) => field.type !== "markdown")) {
      expect(f.attributes.label, f.id).toBeTruthy();
      const opts = f.attributes.options ?? [];
      const names = opts.map((o: string | { label: string }) =>
        typeof o === "string" ? o : o.label,
      );
      expect(new Set(names).size, f.id).toBe(opts.length);
    }
  });
});

describe("issue forms", () => {
  it.each(["paper", "application", "resource"])(
    "%s lists every IE field and AI technique",
    (form) => {
      expect(options(form, "ie")).toEqual(Object.values(TAGS.ie));
      expect(options(form, "ml")).toEqual(Object.values(TAGS.ml));
    },
  );

  it.each(["paper", "resource"])("%s lists every topic", (form) => {
    expect(options(form, "topic")).toEqual(Object.values(TAGS.topic));
  });

  it("paper lists every kind of entry", () => {
    expect(options("paper", "type")).toEqual(Object.values(TAGS.type));
  });

  // SuggestPaper and any `?gap=` link prefill this text field.
  it.each(["paper", "application"])("%s has the gap field that links prefill", (form) => {
    expect(fields(form).find((f) => f.id === "gap")?.type).toBe("input");
  });

  it("resource offers only kinds from the schema", () => {
    const kinds: string[] = Object.values(RESOURCE_KINDS);
    for (const o of options("resource", "kind") as string[]) expect(kinds).toContain(o);
  });

  it("other lists every chapter", () => {
    expect(options("other", "page")?.slice(0, -1)).toEqual(CHAPTERS.map((c) => c.title));
  });

  it("tool lists the pages of the tools chapter", () => {
    const titles = ["index.mdx", "local-ai.mdx", "data-and-models.mdx"].map(
      (f) =>
        readFileSync(join(root, "src", "content", "docs", "tools", f), "utf8").match(
          /^title: (.+)$/m,
        )?.[1],
    );
    expect(options("tool", "page")).toEqual(titles);
  });
});

describe("/contribute/?type= links", () => {
  const docs = join(root, "src", "content", "docs");
  const links = readdirSync(docs, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.mdx?$/.test(f))
    .flatMap((f) =>
      [...readFileSync(join(docs, f), "utf8").matchAll(/\/contribute\/\?type=([\w-]+)/g)].map(
        (m) => ({ file: f, type: m[1] }),
      ),
    );

  it("finds the links", () => {
    expect(links.length).toBeGreaterThan(0);
  });
  // The form ignores an unknown type and falls back to the first option.
  it.each(links)("$file picks an existing form type, $type", ({ type }) => {
    expect(Object.hasOwn(CONTRIBUTION_TYPES, type)).toBe(true);
  });
});
