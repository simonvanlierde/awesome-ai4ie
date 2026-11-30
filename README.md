<h1><img src="public/favicon.svg" width="36" height="36" alt=""> Awesome AI for Industrial Ecology</h1>

[ai4ie.org](https://ai4ie.org/) maps what AI already does in industrial ecology research (life cycle assessment, material flows, input-output, circular economy and industrial symbiosis), how far to trust each application, and the papers behind it. It also holds a filterable reading list, checks for AI-assisted work, tool guidance and in-browser demos.

This site is my proposal to the AI4IE working group, which hasn't adopted it yet ([governance](GOVERNANCE.md)). You can [suggest a paper](../../issues/new?template=paper.yml) or [contribute on GitHub](CONTRIBUTING.md): the smallest code change is one entry in a YAML file under `src/data/`.

[![CI](https://img.shields.io/github/actions/workflow/status/simonvanlierde/awesome-ai4ie/ci.yml?label=CI)](https://github.com/simonvanlierde/awesome-ai4ie/actions)
[![Coverage](https://img.shields.io/codecov/c/github/simonvanlierde/awesome-ai4ie)](https://codecov.io/gh/simonvanlierde/awesome-ai4ie)
[![OpenSSF Best Practices](https://www.bestpractices.dev/projects/16926/badge)](https://www.bestpractices.dev/projects/16926)

## Development

You need Node 26 or newer (see `.nvmrc`) and pnpm. To build the site and run the checks:

```bash
pnpm install
pnpm run check
pnpm run lint
pnpm test
pnpm run build
```

Preview it with `pnpm run dev`, at <http://localhost:4321/>. The pages are in [`src/content/docs/`](src/content/docs/) and their data is in [`src/data/`](src/data/). To ask a question, join the [AI4IE Discord](https://discord.gg/zhHAZakXHX). Found a bug or a broken link? [Open an issue](../../issues/new/choose). To report a vulnerability privately, see [SECURITY.md](.github/SECURITY.md). Maintainers: see [MAINTAINING.md](MAINTAINING.md).

## How it works

[Astro](https://astro.build) with the Starlight docs theme builds a static site from Markdown/MDX pages and YAML collections (`src/data/`). Zod schemas validate every entry, tag and cross-reference at build time and in `pnpm test`, and React islands power the filterable reading list, map explorer and in-browser CLIP demo.

CI checks every built page with axe before deploying to Cloudflare Workers (`ai4ie.org`) and a static GitHub Pages mirror. For the build diagram, directory layout and security model, see [ARCHITECTURE.md](ARCHITECTURE.md); visual rules live in [DESIGN.md](DESIGN.md).

## MCP server

A read-only [MCP](https://modelcontextprotocol.io) server runs at `https://ai4ie.org/mcp` over Streamable HTTP. It needs no account or session. It returns papers, applications, resources and skill files.

| Tool | Returns |
| --- | --- |
| `search_papers(question)` | Up to 5 papers close in meaning to a question (at most 300 characters) |
| `get_paper(id)` | One paper's authors, DOI or arXiv id, tags, link and BibTeX |
| `list_applications(id?, field?, technique?)` | Applications with a link to each on the map, filtered by id, IE field (`lca`, `sem`, `eeio`, `circular`, `symbiosis`) and ML technique |
| `list_resources(id?, kind?, field?, topic?)` | Tools, datasets, courses and other resources, filtered by id, kind, IE field and topic |
| `get_skill(name)` | The `SKILL.md` text of one Agent Skill |

- **Add it to a client.** In Claude Code: `claude mcp add --transport http ai4ie https://ai4ie.org/mcp`. Other clients take the same URL as a remote server (only Claude Code has been tested). Non-browser clients are always allowed; browser calls work only from `ai4ie.org` or `localhost`.
- **Limits and privacy.** `search_papers` uses the same Workers AI path as the site's search dialog and shares its rate limits: 30 questions a minute per IP (per /64 for IPv6) and 300 a minute per Cloudflare location. Questions are not stored ([privacy](src/content/docs/privacy.md)).
- **Errors and contract.** Tool errors return JSON with a stable `error` code (`not_found`, `rate_limited` or `unavailable`), and every tool except `get_skill` declares a JSON output schema. Retired tag ids still filter via their replacement in [`src/data/vocabulary.yaml`](src/data/vocabulary.yaml). See [`worker/mcp.ts`](worker/mcp.ts) for the implementation and contract version (bumped only in releases with a `CHANGELOG.md` entry).

## License

The code is under the [MIT License](LICENSE). The content is under
[CC BY 4.0](LICENSE-CONTENT): the pages in `src/content/`, the YAML data in `src/data/`,
the skills in `skills/`, and the images in `src/assets/` and `public/`.
