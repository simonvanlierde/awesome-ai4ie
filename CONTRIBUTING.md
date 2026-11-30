# Contributing

## The short version

[Suggest a paper](../../issues/new?template=paper.yml),
[map an application](../../issues/new?template=application.yml),
[suggest a tool](../../issues/new?template=tool.yml),
[suggest a course, video or post](../../issues/new?template=resource.yml) or
[pick another suggestion form](../../issues/new?template=other.yml). A maintainer reviews
the suggestion. The forms need a GitHub account; without one, use the
[contribution form on the site](https://ai4ie.org/contribute/). You can also post in the
[AI4IE Discord](https://discord.gg/zhHAZakXHX).

To make the change yourself:

1. Copy a nearby entry in [`literature.yaml`](src/data/literature.yaml),
   [`applications.yaml`](src/data/applications.yaml) or [`resources.yaml`](src/data/resources.yaml).
   For page copy, edit the Markdown under `src/content/docs/`.
2. Open a pull request. Use a Conventional Commit title such as
   `feat(literature): add Smith 2025`. One entry per pull request is enough.

Edit the file on GitHub or follow **Edit page** on the site. To run the site locally, see
the [development section](README.md#development). Adding a demo, an Agent Skill or code? Jump
to [Adding an interactive demo](#adding-an-interactive-demo),
[Adding an Agent Skill](#adding-an-agent-skill), or [Changing code](#changing-code).

### Adding a paper, an application or a resource

An AI-in-IE paper belongs in the reading list when all four hold:

1. **An AI or ML method is central:** it is built, trained, compared or evaluated. Bayesian and probabilistic inference count, and so do knowledge graphs, NLP, remote sensing or image analysis that maps stocks, and datasets made to train or test such models. Descriptive statistics, fixed thresholds, deterministic balancing and a passing mention of "AI" don't.
2. **The question is industrial ecology,** framed as such by the paper itself: LCA, socio-economic metabolism (material flows and stocks), input-output analysis, the circular economy (waste, end of life, secondary resources), industrial symbiosis, or the materials, chemicals, food, water, energy and supply risk questions those methods answer.
3. **It is not about the footprint of AI itself.**
4. **It is worth an IE researcher's time:** a research article, review, dataset, framework, or a perspective written for IE researchers. Surveys of firms adopting "AI for the circular economy", and reviews of neighbouring fields that never use an IE method, don't qualify.

- Tags come from the [tag vocabulary](#the-tag-vocabulary) (IE field · topic · AI technique · entry type). Need a tag that doesn't exist? Add it in the same PR.
- Literature entries need an `id` (the citation key), `title`, `authors`, `year`, a one-line `blurb` saying why it's worth reading, tags, and `added: YYYY-MM`.
- Write `authors` as a list with one `"Surname, I."` per author. Add `etAl: true` when you stop before the last author.
- Give a `doi` (the bare `10.…` id), an `arxiv` id (the bare id, such as `2401.01234`), or both.
- An entry is marked "new" in the list for about two months from the start of its `added` month.
- Resource entries need an `id`, `title`, `url`, a `kind`, a one-line `blurb` saying why it's worth the time, and `checked: YYYY-MM`, the month you last opened the link. A tool also takes `good` and `notFor` (the "Good for" and "Not for" verdict), `cost`, `data` (whether data leaves your machine) and `group` (its list on the tools pages).
- Application entries need both tag dimensions (`ie:` and `ml:`), a `stage:` (`early`: reviews, one study or a prototype; `tested`: several studies or a benchmark, not operational data; `applied`: checked against real-world data at scale, with an independent reference), an honest one-line `maturity:` giving the evidence behind the stage, and `papers:` referencing literature ids.
- `pnpm test` checks every field, tag, and cross-reference. CI runs it on your PR.
- If you work locally, run `pnpm run citations` and include the citation cache with the paper.
  A maintainer can fetch the record for a GitHub-only edit. Until the cache has a record,
  the site exports a short citation from the YAML entry.
- A new paper joins the literature map when a maintainer runs `pnpm run embed` (contributors need no Cloudflare keys; local builds without keys skip the map).

### Listing resources on a page

To show resources in a page's prose, such as a video beside an explanation, drop in the
`Resources` component. It lists the entries of one kind, tool group or tag:

```mdx
import Resources from '../../components/Resources.astro';

<Resources kind="video" ml="llm" />
```

`ie="any"` lists entries with an IE tag and `ie="none"` those without one. A filter that
matches no entry fails the build.

### Citing a source in prose

If the source is in the reading list, or should be, use the `Cite` component, not a bare link. It looks up the entry by `id` at build time and links to the reading list filtered to that paper:

```mdx
---
title: Your page
---

import Cite from '../../components/Cite.astro';

Label readability collapses at the recycler <Cite id="sterkensProductLabelIdentification2023" />.
```

That renders `(Sterkens et al., 2023)`, with author and year from `literature.yaml`. A wrong or missing `id` **fails the build**.

When your sentence already names the thing, put the name between the tags:

```mdx
foundation segmenters (<Cite id="kirillovSegmentAnything2023">SAM</Cite>, …)
```

- **A claim with a number in it needs a citation.** If the paper behind it isn't in `literature.yaml` yet, add it in the same PR.
- **Check a number in the paper's body, not its abstract.** Name the metric and the test set behind it. "F1" can be BERTScore F1, which scores wording, not values. An abstract's dataset size can count augmented copies of a much smaller test set.
- **If you can't find the source, don't guess.** Leave the claim uncited and mark it `TODO`.
- `pnpm run cited-figures` lists every number the site attributes to a paper across pages, blurbs and applications.

## Ground rules

- **No fabricated entries.** Every tool, paper, or number must be real and checkable. If you're not sure, mark it `TODO` and say what needs confirming.
- **Date what goes stale.** Prices, specs, and model names change. Add the month you checked (`YYYY-MM`).
- **Sensitive data:** say whether a tool sends data off-device. It matters for confidential industry data and personal data.
- **Match the existing format** on the page you're editing. Don't restructure a page in a content PR.

## Extending the site

### Adding a page

Create `src/content/docs/your-section.md` with a `title:` in the front matter. Then add it to `sidebar:` in [`astro.config.mjs`](astro.config.mjs):

```js
{ label: 'Your section title', slug: 'your-section' },
```

A page inside an existing chapter needs nothing else. A new top-level entry is a new chapter, and it also needs an entry in [`src/lib/chapters.ts`](src/lib/chapters.ts) and a chapter ink in [`src/styles/custom.css`](src/styles/custom.css) (an `--ink-N` pair and the sidebar's `li:nth-child` rule). All six chapter inks are in use, so open an issue first. `pnpm test` checks that they agree.

### The tag vocabulary

Every tag is a concept in [`src/data/vocabulary.yaml`](src/data/vocabulary.yaml), and the
[vocabulary page](https://ai4ie.org/vocabulary/) lists them (also published as SKOS, the Simple Knowledge Organization System). A concept has these fields:

- `id`: the tag itself, in kebab-case. It is permanent: never reuse one, not even in another
  scheme. The page has an anchor for it, such as `/vocabulary/#lca`.
- `scheme`: `field`, `topic`, `technique` or `type`. In the data files these are the `ie`,
  `topic`, `ml` and `type` lists.
- `prefLabel`: the label that chips, forms and pages show. `short` is the start of it, for
  Fig. 1 on the home page. Every IE field and AI technique needs a `short`.
- `definition`: one line. An IE field gives its International Society for Industrial Ecology (ISIE) section as `source`.
- `broader` and `related`: ids of other concepts.
- `reserved: true`: set on a concept before any entry uses it; `pnpm test` fails once an entry uses it, so remove the flag in the same change.
- External SKOS match IRIs (put each IRI under one predicate only; open it first; `pnpm run vocabulary-links` checks every link weekly in CI):

| Field | Use when the external concept is |
| --- | --- |
| `exactMatch` | The same concept (e.g. Wikidata for LCA) |
| `closeMatch` | Close enough to swap in some uses |
| `broadMatch` | Wider (most OpenAlex topics) |
| `narrowMatch` | Part of this concept |
| `relatedMatch` | Associated, not equivalent or hierarchical |

To add a tag:

1. Add the concept to `vocabulary.yaml`, in display order within its scheme: topics go in
   alphabetical order of `prefLabel`, fields and techniques where they fit.
2. Run `pnpm run vocabulary`. It writes `src/data/vocabulary.gen.ts`, the labels the site's
   code imports.
3. Add the `prefLabel` to the matching dropdown in the issue forms in
   [`.github/ISSUE_TEMPLATE/`](.github/ISSUE_TEMPLATE/).
4. For a new topic, add a line to `TOPIC_WANTED` in [`src/data/tags.ts`](src/data/tags.ts)
   that says what work the topic still wants.

`pnpm test` checks the forms, the generated file, and every tag in the data files and pages
against the vocabulary.

To retire a tag, keep its concept and add `deprecated: true`. When one concept takes its
place, add `replacedBy: <id>` too. Then retag the entries. A literature link that still uses
the old tag shows its replacement. A retired tag with no `replacedBy` is dropped from old
links, so the filter it set goes away.

[`vocabulary/context.jsonld`](vocabulary/context.jsonld) maps the YAML fields to SKOS for `/vocabulary.ttl` and `/vocabulary.jsonld`. A new field in `vocabulary.yaml` needs a term there so it publishes under SKOS.

### Look and feel

Visual rules are in [`DESIGN.md`](DESIGN.md); who the site is for is in [`PRODUCT.md`](PRODUCT.md).

- Number every figure and table (see below). Give a figure or table drawn from data a source line
  that names its data file; a hand-written table, such as Table 5.1, needs none.
- In Markdown, set the title as `<p class="table-title"><b>Table 4.1</b> …</p>` and the source as `<p class="table-src">Source: …</p>`.
- For a figure that counts entries at build time, see [`FlowFigure.astro`](src/components/FlowFigure.astro).
- A new IE field needs four things beside its vocabulary concept: a short label, a `.field-<tag>` ink rule, a link on the map page, and `src/content/docs/applications-map/<tag>.mdx` (copy an existing field page). Only ink 6 is left for fields, so open an issue first (see "One meaning per ink" in `DESIGN.md`). Domains such as water or chemicals are topics, not fields, and take no ink.

### Figure and table numbers

Every label is unique across the site:

- Number by chapter in sidebar order (`CHAPTERS` in [`src/lib/chapters.ts`](src/lib/chapters.ts)): e.g. Table 4.1, Fig. 5.2. Figures and tables count separately within each chapter.
- The home page's one figure is Fig. 1. Pages outside the chapters (such as footer pages) take a letter (`Fig. A.1`, `Table A.1`), registered in `LETTERS` in [`scripts/figure-numbers.mjs`](scripts/figure-numbers.mjs).
- Refer to figures by label, not "above" or "below", and link references to another page: `[Fig. 2.1](/literature/)`.
- `pnpm run figure-numbers` checks the built site for duplicates, skipped numbers and unlinked cross-page references; CI runs it after the build.

### Checking accessibility

`pnpm install` installs git hooks via [prek](https://prek.j178.dev/) (formatting, spelling, links, commit messages on commit; type check and tests on push). To run the accessibility check locally:

1. Run `pnpm exec playwright install chromium` (once).
2. Run `pnpm run build`, then `pnpm exec astro preview` in one terminal.
3. Run `pnpm run test:a11y` in another.

It runs axe on every page (including 404) in light and dark mode at desktop and phone width, checks horizontal overflow at 320px with 200% text, and tests keyboard behaviour on the literature filter. See [`scripts/a11y.mjs`](scripts/a11y.mjs) for details.

### Adding an interactive demo

See [two ways to add a demo](https://ai4ie.org/demos/#two-ways-to-add-a-demo) on the demos page. Link new demos from the matching `demo:` field in `src/data/applications.yaml`.

### Adding an Agent Skill

One folder per skill under `skills/`, with a `SKILL.md` and any supporting files.

1. Copy [`skills/SKILL-template.md`](skills/SKILL-template.md) to `skills/<your-skill-name>/SKILL.md`, or use [`skills/ml-reproducibility/SKILL.md`](skills/ml-reproducibility/SKILL.md) as an example. The `name` field in the front matter must match the folder name: lowercase letters, numbers and single hyphens, at most 64 characters, not starting or ending with a hyphen ([specification](https://agentskills.io/specification)).
2. Write the `description` so the assistant knows when to load the skill: the task, the inputs, and what the skill checks. Until the task comes up, the assistant reads only the `name` and this line.
3. Write the steps. End each check with a result you can verify, such as a known answer or a balance that must close.
4. Try it on a real task in a fresh session. Keep it generic enough that someone else can use it without editing.

## Changing code

A change to code comes with tests. A fix adds a test that fails without it, and a feature adds
one for what it does. Run `pnpm run check`, `pnpm run lint` and `pnpm test` before you push; CI
runs them on every pull request.

CI checks page weight with `pnpm run page-weight` (see [`MAINTAINING.md`](MAINTAINING.md#routine) for budgets). If you edit `CITATION.cff`, sync `codemeta.json` and `.zenodo.json` with `pnpm exec prek run citesync-write --stage manual --all-files`.

Coding standards: [Biome](https://biomejs.dev) formats and lints everything, so run
`pnpm run lint:fix` instead of formatting by hand. Comments say why, not what. A new
dependency needs a licence that `pnpm run licenses` allows.

Name the pull request like a commit, `type(scope): summary`, such as `fix(literature): sort
by year`. The title becomes the squash commit.

## Questions

Open an issue, or ask in the [AI4IE Discord](https://discord.gg/zhHAZakXHX): a small server of IE researchers working with AI, open to anyone.
