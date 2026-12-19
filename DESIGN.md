# Design

The site uses a statistical yearbook layout with one ink per chapter and ruled
tables and figures. On the home page, the chapter links come before Fig. 1, which
maps the literature by IE field and AI technique.

Exact values (colours, sizes, breakpoints) live in
[`src/styles/custom.css`](src/styles/custom.css). This file holds the rules behind them.

## Colour

The theme follows the reader's system setting in a blueprint / cyanotype palette: a deep
Prussian blueprint page in dark, a cool ice-slate page in light. Six printing inks carry all
colour; everything else is slate grey.

| Ink | Chapter | IE field |
| --- | --- | --- |
| 1 cobalt | Map | Life cycle assessment |
| 2 cadmium red | Literature | Circular economy |
| 3 verdigris teal | Best practices | Socio-economic metabolism |
| 4 brass | Tools | Input-output |
| 5 indigo | Demos | Industrial symbiosis |
| 6 moss | Community & contribute | free, for the next field |

Cobalt is also the accent: links, focus rings, the primary button.

- **One meaning per ink.** An ink marks its chapter and its field, nothing else, never
  decoration. All six chapter inks are in use; ink 6 is still free for a sixth IE field. Topics,
  techniques and paper types take no ink, so the inks stay few enough to tell apart.
- **Swatch, not fill.** Outside Fig. 1, an IE field shows its ink as a small square beside
  its label, never as a filled chip or coloured text.
- **One hue for counts.** The map grid shades counts in cobalt at three strengths (1, 2,
  3 or more). An empty cell is a dashed outline.
- **Contrast.** Every ink passes 4.5:1 as text on its own theme's page colour; check a new
  use in both themes.
- **Fields show their edges.** A text field or select takes the field-border token, which
  reaches 3:1 against the page and the panels it sits on in both themes, so its shape reads
  without a label. Buttons and dividers keep the quieter grays.

## Type

- **Archivo**, set narrow (`font-stretch` 72–90%), for anything that names, numbers or
  navigates: titles, tables, tabs, labels, buttons.
- **Source Serif 4** for anything read through: paragraphs, ledes, blurbs, at most 80
  characters a line. Docs prose fills its column and its type grows with the column, from
  17px to about 21px; home prose stops at 70ch. List blurbs keep a 68ch cap.
- **Martian Mono** for code only.

The fonts are self-hosted through Astro's font settings in `astro.config.mjs`, subset to
Basic Latin, Latin-1 and typographic punctuation by `scripts/subset-fonts.py` (Archivo's
width axis cut to 72–100%; a test fails on a character outside the subset), with `font-display: optional`, so a late font never shifts the layout.
Narrow widths shrink the space between words, so narrow text takes `word-spacing: 0.1em`.
Columns of numbers use tabular figures.

## Layout and form

- Starlight's shell, 48rem content width. The home page uses a chapter index in place of
  the sidebar. The chapter names carry the navigation.
- Square corners everywhere, Starlight's own controls included.
- Rules give tables structure: 2px over table heads and 1px between rows.
  Disclosures open in the page and push the following content down.
- A dashed outline means a gap (the "Wanted" mark, an empty map cell) or a content-type tag.
  Never use it as decoration.
- On touch screens, filter controls are at least 44px tall; Fig. 1's labels have a hit area of
  at least 24px.

## The mark

The mark is an Æ with a 4 drawn inside it ([`Glyph.astro`](src/components/Glyph.astro)). It
sits outside the six inks: on the page it is neutral ink, with the 4 at full strength and
the A's leg and the E's arms faded to grey. The stem is the I of AI4IE, so it takes a lighter
tint; the large mark (the 404 plate, the card) also cuts a hairline gap beside it. Cobalt is ink 1, so on the page the
mark takes cobalt only as the favicon's tile: the cobalt square with white strokes, the faded
strokes at 40% and a light-blue stem, the same in both themes.

- **Header, home cover, colophon, and 404.** The top bar shows the `AI4IE` wordmark and folds onto the Æ-4 tile on hover, focus or narrow screens. The home title opens on the tile as a lockup matching the social card; its strokes draw in once on load (A, I, 4, E; skipped with reduced motion). The 404 plate shows the Æ-4 mark in a dashed frame and expands to `AI4IE` on hover/focus. Every page ends on the tile in the colophon.
- **Never decoration.** No patterns, bullets, loaders or watermarks.
- **Always beside text** that conveys the meaning, so the SVG stays hidden from screen
  readers.

## Components

- **Sidebar.** Each chapter has a square number block in its ink; the current page gets a
  light tint of that ink.
- **Fig. 1.** Built from `literature.yaml` below the chapter index (`FlowFigure.astro`). Node
  numbers count papers and open that filtered list; band width counts field-technique pairings.
  Hovering, focusing or tapping highlights a node's bands and updates the readout below; on
  load the bands draw field by field (skipped with reduced motion).
- **Literature map (Fig. 2.1).** Built at build time from title/abstract embeddings
  (`src/lib/litmap.ts`, `LiteratureMapPlot.tsx`). Clusters use neutral slate hulls (dashed
  when thin) with over-represented tag labels placed clear of marks and other hulls. Marks
  take their first field's ink and shape (hollow grey dot when untagged). Switching "Colour
  by" to AI technique or OpenAlex topic assigns inks 1 to 6 to the six largest categories and
  draws every mark as a disc, the one place inks stand for non-field categories. The plate
  caps height at 42% of the viewport, reflects active list filters (excluded points at 16%
  opacity), supports 1× to 8× zoom/pan and arrow-key navigation, and stays usable as plain
  links without JavaScript.
- **Numbered tables.** A bold "Table N.N" title above, a source line below. Numbering and
  markup are in [CONTRIBUTING.md](CONTRIBUTING.md#figure-and-table-numbers).
- **Application entries.** Each field page opens with its synthesis paragraph and renders
  applications as open headings and paragraphs (`FieldPage.astro`); the map page's explorer
  (`AppList.tsx`) renders them as disclosures.
- **Literature filter.** One disclosure button per dimension; its chips open in the page
  under the bar. Pressed chips and active filters are solid ink.
- **Literature entry.** Closed, the card shows authors, title, blurb, tags and a Details
  disclosure. Open, it shows a two-column list (Read, Cite, More on, Cited by, Evidence,
  Similar, Share, Fix). A linked entry (`/literature/#<id>`) opens on load with a 2px cobalt
  rule on top.
- **Asides and cards.** Asides are a light tint of their ink with a 1px border and no side
  bar. Starlight cards lose their box and icon and get a 3px ink rule on top.
- **Buttons.** One filled (cobalt) action per page; the rest are text links or 1px outlines.
