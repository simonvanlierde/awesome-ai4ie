# Architecture

Last reviewed: 2026-11-30

Astro and Starlight build the static site. Cloudflare Workers serves it at <https://ai4ie.org/>
and handles `/api/search`, `/mcp`, `/api/contribute` and `/api/poll`.
The site has no accounts or analytics. See the [privacy page](src/content/docs/privacy.md) for
request logs, browser storage, and public submissions.

## Build and runtime flow

```mermaid
flowchart TD
    Data["src/data/*.yaml + citations.json"] --> Schemas["Zod schemas (src/data/schemas.ts)"]
    Docs["src/content/docs/*.md(x)"] --> Astro["Astro + Starlight build"]
    Schemas --> Astro
    Plugins["Remark/Rehype + csp-inline-scripts"] --> Astro
    Astro --> Dist["Static HTML, CSS and JS (dist/)"]
    Dist -->|astro:build:done| Footprint["Footprint numbers (src/plugins/footprint.mjs)"]
    Footprint -->|fills the footprint page| Dist
    Dist --> Worker["Cloudflare Worker (ai4ie.org)"]
    Worker -->|static pages| Browser["Visitor browser"]
    Worker -->|/api/search, /mcp search_papers| AI["Workers AI (question embedding)"]
    Browser -->|3+ words without an exact title or identifier| Worker
    Client["MCP client"] -->|/mcp| Worker
    Browser -->|on click only| CDN["cdn.jsdelivr.net (@huggingface/transformers@4.2.0)"]
    Browser -->|on click only| HF["huggingface.co / hf.co (pinned CLIP commit)"]
```

## Code layout

- `src/data/`: curated YAML data (`literature.yaml`, `applications.yaml`, `resources.yaml`), citation cache (`citations.json`), `literature-meta.json` (OpenAlex id, primary topic and abstract hash; CC0, no abstract text stored; updated via `pnpm run literature-meta`), tag vocabulary (`vocabulary.yaml`, `vocabulary.gen.ts`, `tags.ts`) and Zod schemas (`schemas.ts`).
- `src/lib/`: `skos.ts` (SKOS export), `footprint.mjs` (footprint numbers), `litmap.ts` (build-time t-SNE and k-means layout from `pnpm run embed` vectors, using `@saehrimnir/druidjs` at build time only), and pure helpers for citations, RSS, URLs, resource lists, Sankey geometry and chapter checks.
- `src/components/`: static components (`AppList.tsx`, `TagChips.tsx`, `Resources.astro`), three React islands (`LiteratureBrowser.tsx`, `ApplicationsExplorer.tsx`, `ZeroShotDemo.tsx`), and the literature map components (`LiteratureMapPlot.tsx`, `LiteratureMapTable.astro`, `litMapNav.ts`).
- `src/plugins/`: Markdown and HTML build plugins, plus `csp-inline-scripts.mjs` and `footprint.mjs` (fills the footprint page at `astro:build:done`).
- `src/content/docs/`: guide pages in Markdown and MDX.
- `worker/`: the Cloudflare Worker: `/api/search`, `/api/contribute` (`contribute.ts`), `/api/poll` (`poll.ts`), the MCP server (`mcp.ts`) and the shared search and rate-limit code (`search.ts`).
- `vocabulary/`: `context.jsonld`, the JSON-LD context; the build serves the vocabulary at `/vocabulary.ttl` and `/vocabulary.jsonld` from it.
- `scripts/`: `vocabulary.mjs` (writes `src/data/vocabulary.gen.ts`), and build-time and CI checks (accessibility, licences, citations, figure and table numbers, page weight, which also feeds the footprint page, and social card).

## Security architecture and assurance case

The Worker reads JSON files from the build for search and `/mcp`. Contributions create public
GitHub issues. The poll's `POLL` Durable Object stores the option counts and voter count together
in one transaction.

1. **Repository and build pipeline (`PR -> main -> dist/`).**
   - *Threats:* malicious or malformed data entries, compromised dependencies, workflow injection and leaked secrets.
   - *Countermeasures:* Zod schemas and Vitest check every entry and module, while Biome, `astro check` and CodeQL check the code. `zizmor`, `actionlint`, `betterleaks` and GitHub secret scanning guard workflows and commits. `pnpm-lock.yaml` pins package hashes, workflows pin Actions by commit SHA, and jobs run with minimal permissions.
2. **Static site to visitor browser (`ai4ie.org -> browser`).**
   - *Threats:* cross-site scripting (XSS), script injection and man-in-the-middle tampering.
   - *Countermeasures:* Cloudflare Workers serves `ai4ie.org` over HTTPS and sets HSTS on static pages. Astro writes a Content Security Policy meta tag. `src/plugins/csp-inline-scripts.mjs` sets its SHA-256 hashes to the inline scripts and styles each page holds, and writes the same policy into `dist/_headers`, so Workers sends it as a response header; `public/_headers` adds `frame-ancestors 'none'` to every response. The meta tag stays for `astro preview` and the 404 page, which no per-path rule matches. `pnpm run csp-headers` checks in CI that every page but a redirect stub has a meta tag whose hashes match its final inline scripts and styles, and that `_headers` sends it exactly once. Zod runs jitless, so the islands need no `'unsafe-eval'`. None of the React islands render raw HTML.
3. **Optional in-browser CLIP demo (`ZeroShotDemo.tsx -> external hosts`).**
   - *Threats:* unexpected network traffic, leaking a visitor's photo and upstream model tampering.
   - *Countermeasures:* the demo loads external code and weights only after you pick a photo and click Classify. Your photo stays in browser memory (`URL.createObjectURL`) and never leaves the device. The code pins `@huggingface/transformers@4.2.0` in the CSP and pins `Xenova/clip-vit-base-patch32` to one commit SHA.

4. **Worker endpoints (`/api/search`, `/mcp`, `/api/contribute`, `/api/poll`).**
   - *Threats:* spending the Workers AI allowance, issue spam, poll flooding, cross-site calls from a browser page, and oversized input.
   - *Countermeasures:* Read endpoints (`/api/search` and `/mcp`) share per-IP (per /64 for IPv6) and location-wide rate limits and cap queries at 300 characters; `/mcp` also checks browser `Origin` and refuses JSON-RPC batches. Write endpoints (`POST /api/contribute` and `POST /api/poll`) share their own rate limits, validate payloads and require Cloudflare Turnstile; contributions also require `GITHUB_ISSUES_TOKEN` and reject email fields, and the poll requires the `POLL` Durable Object binding and stores only totals.

### Residual risks and non-goals

- Embedded Hugging Face Spaces on demo pages run in third-party iframes under Hugging Face's own origin.
