# Developing awesome-ai4ie

How to set up the project, run its checks and look after it. [The README](README.md) is for the people who use the site.

## Set up

You need Node 26 or newer (see `.nvmrc`) and pnpm.

```bash
pnpm install
```

## Check

To build the site and run the checks:

```bash
pnpm run check
pnpm run lint
pnpm test
pnpm run build
```

Preview it with `pnpm run dev`, at <http://localhost:4321/>. The pages are in [`src/content/docs/`](src/content/docs/) and their data is in [`src/data/`](src/data/). To ask a question, join the [AI4IE Discord](https://discord.gg/zhHAZakXHX). Found a bug or a broken link? [Open an issue](../../issues/new/choose). To report a vulnerability privately, see [SECURITY.md](.github/SECURITY.md).

[`cold-install.yml`](.github/workflows/cold-install.yml) runs the `bash` blocks under "Set up" and "Check" in a fresh container, so keep long-running commands (the dev server, the browser tests) out of them.

## Maintainer tasks

Maintainer: Simon van Lierde ([@simonvanlierde](https://github.com/simonvanlierde)). A second
maintainer from the AI4IE working group is wanted. [`.github/CODEOWNERS`](.github/CODEOWNERS)
asks the maintainers to review every pull request. Until there are two of us, that request is
advisory.

### Turning a form into an entry

Find suggestions under the `entry` label and other on-site submissions under
`community-submission`.

1. Check the claim against its source. For papers, read the full text. Apply the
   [ground rules](CONTRIBUTING.md#ground-rules).
2. Put an accepted suggestion in the corresponding [data file](src/data/). Follow the
   [entry requirements](CONTRIBUTING.md#adding-a-paper-an-application-or-a-resource) and
   [tag vocabulary](CONTRIBUTING.md#the-tag-vocabulary). For papers, use the Better BibTeX
   citation key, such as `donatiFutureArtificialIntelligence2022`.
3. For a new paper, run `pnpm run citations` and include the updated cache if the record
   is available. Run `pnpm test` before opening the pull request.
4. Add `Closes #<issue>` to the pull request and thank the person who suggested the entry.
   If you decline a suggestion, explain why on the issue before closing it.

### Routine

- **Dependencies.** Renovate opens one pull request a month for minor and patch updates and
  merges it once CI passes. Majors wait for a maintainer. Everything it plans is on the
  Dependency Dashboard issue.
- **CI energy.** Each `build` job ends with an Eco CI estimate of its energy and CO2e, in the
  job's step summary and the `eco-ci` artifact (`lap-data.json`). It is a model, good to an
  order of magnitude, not a measurement.
- **Links.** The weekly link check ([`links.yml`](.github/workflows/links.yml)) opens one issue,
  or updates the open one, when a link on the site or a DOI in `literature.yaml` breaks. It
  doesn't check README.md or this file. Publishers that block crawlers answer 403 or 429, and
  the check counts those as fine.
- **Map topics.** After adding entries, run `pnpm run literature-meta` and commit
  `src/data/literature-meta.json` (used for the map's OpenAlex topic colouring; see `ARCHITECTURE.md` for details).
  The refresh needs [uv](https://docs.astral.sh/uv/) to run SourceLedger. It records
  the queried DOIs, returned IDs and topics, abstract hashes, and any previous
  rows carried forward in `.literature-provenance/`. The cache is local and does
  not contain abstract text or credentials. Run `pnpm run literature-meta --replay`
  to verify and replay the latest snapshot without querying OpenAlex. Keep the
  snapshot with its log if you need to replay it after another refresh.
  Run only one refresh or replay per checkout at a time. If an interrupted run
  leaves a lock behind, make sure no refresh or replay is still running, then
  remove the empty lock directory with `rmdir .literature-provenance/refresh.lock`
  and retry.
- **Cited figures.** Run `pnpm run cited-figures -- --notes <dir>` against a folder of `@<citekey>.md` reading notes to list numbers not yet checked in notes (only text between `%% begin obsidian notes %%` and `%% end obsidian notes %%` counts).
- **Meaning search quality.** After changing `src/data/search-eval.yaml`, the embedding model or
  `MIN_SCORE`, run `pnpm run embed && pnpm run search-eval` with `CLOUDFLARE_ACCOUNT_ID` and
  `CLOUDFLARE_API_TOKEN` (a token with Workers AI: Read) set. Tune `MIN_SCORE` on the tuning
  half only, and set `HIT1_MIN` and `MRR_MIN` in `scripts/lib/eval-metrics.mjs` just below the
  held-out scores it prints.
- **Search dialog.** With the built site running at `http://localhost:4321/`, use
  `pnpm test:search` for the real Pagefind UI with local Worker responses. The tests cover exact
  titles and identifiers, keyboard navigation, deduplication, and failed or stale requests.
  `pnpm search-dialog-eval` reports the first and first-three paper matches for a separate
  [20-query set](src/data/search-dialog-eval.json). Pagefind searches pages; the evaluator
  counts an individual paper link, not the literature page on its own. To compare the three
  lanes with a pinned local model, run:

  ```sh
  uv run --script scripts/search-dialog-embeddings.py > "$TMPDIR/ai4ie-hits.json"
  pnpm search-dialog-eval --hits "$TMPDIR/ai4ie-hits.json"
  ```

  [BGE-small](https://huggingface.co/BAAI/bge-small-en-v1.5) is a local stand-in, not the
  production Qwen model. Its raw top five have no cutoff.
  Keep the live meaning-search evaluation above for model and threshold changes.
  In the December 2026 run over 150 reading-list entries, none of the eight known-title or
  DOI queries put a direct paper link first in Pagefind. The combined dialog put all eight
  first. The raw local model found six of six topic papers first, and the visible dialog
  presented five first. It also suggested papers for five of six out-of-scope queries.
  That last count describes the unthresholded fixture, not the live Worker.
- **Citation records.** After a publisher corrects a record at Crossref, run
  `pnpm run citations -- --refresh` and review the diff of `src/data/citations.json` before
  you commit it.
- **Every October.** Move `Expires` in [`public/.well-known/security.txt`](public/.well-known/security.txt)
  a year on (an expired file is invalid), and review the
  [accessibility statement](src/content/docs/accessibility.md) and its date.
- **Stale entries.** Recheck tool entries older than a year. Find the dates with
  `rg -n 'checked:' src/data/resources.yaml`.
- **Page weight.** CI fails a page that goes over its budget in
  [`scripts/page-weight.mjs`](scripts/page-weight.mjs). Raise `DEFAULT_BUDGET_KB` or a page's
  `OVERRIDES` entry only for a reason you can name in the pull request. A local build without
  the map vectors weighs /literature/ about 16 kB less than CI, so check that page's budget
  against the CI run.
- **Demo download sizes.** `DEMO_DOWNLOAD` in [`src/lib/footprint.mjs`](src/lib/footprint.mjs) holds
  hand-copied file sizes. Refresh them when the demo model or the transformers.js or
  onnxruntime-web version changes.
- **Fonts.** The site serves subsets in `src/assets/fonts/`, not the `@fontsource-variable`
  packages, so a Renovate bump of those (left open, not automerged) changes nothing until you run
  `uv run scripts/subset-fonts.py` and commit the new `.woff2` files. Run it too after you add a
  character to `UNICODES` in that script, which is what `src/assets/fonts.test.ts` asks for
  when a page uses one outside the subset.
- **Citation files.** `CITATION.cff` is the source for `codemeta.json` and `.zenodo.json`. After
  a change of author, edit it and run `pnpm exec prek run citesync-write --stage manual --all-files`.
- **Social card.** `public/og.png` is a picture of the logo, the title, the site description and Fig. 1, so it goes stale when
  any of them changes. Rebuild it with `pnpm run build`, `pnpm exec astro preview`
  and then `pnpm run og-card`, and commit the PNG. The `?v=` hash in the og:image URL is computed from the PNG at build time, so there is nothing to bump.

#### Weekly paper candidates

Every Monday [`candidates.yml`](.github/workflows/candidates.yml) queries OpenAlex and adds up to 25 leads to `src/data/candidates.yaml` on the `openalex-candidates` branch (see [`scripts/openalex-candidates.mjs`](scripts/openalex-candidates.mjs) for scoring and filtering).

1. Read each open lead against the [scope rules](CONTRIBUTING.md#adding-a-paper-an-application-or-a-resource).
2. Add accepted papers to `src/data/literature.yaml` and set `status: listed`; otherwise set `status: rejected` with the rule it fails as `why`. Keep rejected leads so the job doesn't propose them again.
3. Close and reopen the workflow's pull request so CI runs, then merge.

The `OPENALEX_API_KEY` secret is optional (raises the daily budget), and *Allow GitHub Actions to create and approve pull requests* must be enabled in repo settings. To catch up locally, run `node scripts/openalex-candidates.mjs --since <date> --limit <n>`.

### What's tied to the owner's account

GitHub moves the issues, pull requests, history and secrets with the repo and redirects the
old repository URLs
([GitHub's transfer guide](https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository)).
Check the rest after a move.

| What | Where | After a move |
| --- | --- | --- |
| Cloudflare Worker | Cloudflare dashboard, Worker bindings, secrets, and custom domain | Check the deploy credentials and domain. Keep the poll's Durable Object storage. |
| Branch rules (`protect-main`) | Settings → Rules | Check they came across. They require the `check` and `build` jobs and block force pushes and deletion. Admins can bypass them. |
| Code scanning (CodeQL) | Settings → Code security | Check it's still on. |
| Renovate | The Renovate GitHub app, installed per account | Install the app on the new owner and give it this repo. Keep Dependabot alerts on: Renovate reads them. |
| Coverage (Codecov) | codecov.io, uploads without a token | Add the repo under the new owner, then fix the badge in README.md. |
| Discord invite | `astro.config.mjs`, the home page, README.md, CONTRIBUTING.md, [`config.yml`](.github/ISSUE_TEMPLATE/config.yml) | The invite can expire. A Discord admin can make a permanent one. |

For a move, set `owner` in [`src/site.ts`](src/site.ts), and fix the badges in README.md and
the repo's "Website" field.

### Setting up a custom domain

Cloudflare Workers serves `ai4ie.org`, including `/api/*` and `/mcp`.

For a domain change, update the Worker custom domain under **Settings → Domains & Routes** and
set `domain` in [`src/site.ts`](src/site.ts). Use the
[Cloudflare custom-domain guide](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).
After deploy, check the home page, `/mcp`, and `/api/poll` on the new host.

#### Contributions and poll setup

Keep these values in sync when rotating credentials or moving the Worker.

| Setting | Where |
| --- | --- |
| `PUBLIC_TURNSTILE_SITE_KEY` | GitHub repository variable. CI puts it in the browser build. |
| `TURNSTILE_SECRET_KEY` | Worker secret. Use the secret for the same widget and allow the public hostname in its settings. |
| `GITHUB_ISSUES_TOKEN` | Worker secret. Use a fine-grained token with **Issues: Read and write** on this repository. |

Set Worker secrets with `pnpm exec wrangler secret put <NAME>`. Use Cloudflare's
[Turnstile test keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/)
for local builds. The deploy provisions poll storage. Each preview has its own poll.

After a change, open `/contribute/` and check that the poll shows counts and the form starts
verification. With JavaScript disabled, check that both sections offer GitHub Issues and Discord
links. If submitted issues lose their labels, check `entry`, `community-submission`,
`golden-question`, `ai-mistake`, and `community-comment` in GitHub.
