# Governance

Awesome AI for Industrial Ecology is a proposal for the AI4IE working group. I'm the maintainer,
Simon van Lierde ([@simonvanlierde](https://github.com/simonvanlierde)), and I'm looking for a
second maintainer from the group. [Maintainer duties](MAINTAINING.md).

## Who decides

Anyone can propose a change in an issue or pull request. I decide what goes in using
[PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md) and the
[contribution rules](CONTRIBUTING.md#ground-rules). If I turn a proposal down, I say why in
the issue or pull request.

Planned work is in [ROADMAP.md](ROADMAP.md).

## Who has access

- **Repository:** only I have write and admin access, plus Renovate (monthly dependency updates; see [MAINTAINING.md](MAINTAINING.md#routine)). Other contributors send changes as pull requests.
- **Hosting and domain:** CI deploys `main` to Cloudflare Workers (which serves <https://ai4ie.org/>, `/api/search`, `/mcp`, `/api/contribute` and `/api/poll`) and to GitHub Pages as a static mirror. Only I have access to the Cloudflare account for the Worker and domain DNS. If the Cloudflare account lapses, the GitHub Pages mirror still serves the static pages, without meaning search, the MCP server, the poll or the on-site form.

## Adopting the site

If the AI4IE working group adopts the site, handover covers three steps: moving the repository into a working-group GitHub organisation, sharing Cloudflare Worker and domain access (details in [MAINTAINING.md](MAINTAINING.md#whats-tied-to-the-owners-account)), and naming at least one second maintainer with shared editorial review. Until then, this file records the current setup.

## If the maintainer is unavailable

A named person can take over the GitHub repository, and the recovery details for Cloudflare are in an emergency-access vault.

The code is MIT ([LICENSE](LICENSE)) and the content is CC BY 4.0 ([LICENSE-CONTENT](LICENSE-CONTENT)). Anyone can fork and keep publishing the guide. The site is a static build, so its pages keep loading without a maintainer. Dependencies and external links still break over time, and the [routine in MAINTAINING.md](MAINTAINING.md#routine) is what catches them.

## Changes to this file

I change this file through a pull request, like any other change. If another maintainer joins or the repository moves to a working-group organisation, this file names the new roles first.
