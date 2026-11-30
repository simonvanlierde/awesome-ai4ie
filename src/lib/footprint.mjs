/**
 * The site's carbon footprint, set out in LCA terms: one page view, data transfer and hosting.
 * Page weights come from scripts/page-weight.mjs on the built site; the conversion
 * is the Sustainable Web Design model, version 4, in CO2.js (@tgwf/co2).
 */
import { co2 } from "@tgwf/co2";

// Decimal units, as page-weight.mjs reports them: 1,000 views of 190 kB make 190 MB.
const KB = 1e3;
const MB = 1e6;

// What one CLIP demo run downloads (src/components/ZeroShotDemo.tsx). Bytes as served
// on 2026-11-28: the Hugging Face repo Xenova/clip-vit-base-patch32 at the pinned revision
// (the quantized ONNX file the browser's wasm backend loads, plus tokenizer.json and the
// config files), and from jsDelivr transformers.js 4.2.0 (the minified file a bare package
// URL serves) and the wasm runtime it loads from onnxruntime-web 1.26.0-dev.20260416-b7804b056c.
// NOTE: update by hand when MODEL, MODEL_REVISION or TRANSFORMERS_URL change.
export const DEMO_DOWNLOAD = {
  "model_quantized.onnx": 153_695_702,
  "tokenizer.json": 2_224_119,
  "config.json": 4_524,
  "tokenizer_config.json": 775,
  "preprocessor_config.json": 520,
  "transformers.min.js": 558_373,
  "ort-wasm-simd-threaded.asyncify.mjs": 47_389,
  "ort-wasm-simd-threaded.asyncify.wasm": 23_567_050,
};

// The median web page, July 2025 crawl, HTTP Archive, Web Almanac 2025, Page Weight chapter,
// https://almanac.httparchive.org/en/2025/page-weight (linked from footprint.md). Home page:
// "In total, desktop pages were 2,862 KB and mobile were 2,559 KB." Inner page (Fig. 14.2):
// "1,963 KB on desktop, 1,769 KB on mobile in July 2025". Read as decimal kB; if the chapter
// means KiB, these are 2.4% low.
export const WEB_MEDIAN_KB = { desktop: 2862, mobile: 2559, innerMobile: 1769 };

// Asset types in page-weight.mjs's `parts`, named as in a sentence.
const PART_NAMES = {
  html: "HTML",
  css: "CSS",
  js: "JavaScript",
  fonts: "fonts",
  images: "images",
  other: "other files",
};
const capital = (s) => s[0].toUpperCase() + s.slice(1);
// A page more than this much over the median weight is shown on its own in Fig. A.3.
const OUTLIER = 1.1;

// `results: "segment"` makes perByte return the split by data centre, network and device.
const swd = new co2({ model: "swd", version: 4, results: "segment" });
const GB = 1e9;
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
/** A {low, high} pair: the green-host case and the other one. */
const both = (f) => ({ low: f(true), high: f(false) });
const grams = (bytes) => both((green) => swd.perByte(bytes, green).total);
const perGb = (part) => both((green) => swd.perByte(GB, green)[part]);

/** The SWD v4 background per GB, split by segment. CO2.js applies the green-host factor
 * to the total only, so the data centre's green value is what the others leave. */
function background() {
  const [network, device, deviceEmbodied, total] = [
    "networkCO2e",
    "consumerDeviceCO2e",
    "consumerDeviceEmbodiedCO2e",
    "total",
  ].map(perGb);
  const dataCentre = {
    low: total.low - network.low - device.low,
    high: perGb("dataCenterCO2e").high,
  };
  return { dataCentre, network, device, deviceEmbodied, total };
}

/**
 * Numbers for the footprint page from page-weight rows ({page, kb, budget?, parts?} in kB,
 * gzipped first visit). Grams CO₂e are {low, high}: a green host or not. `parts` is the
 * mean page view split by asset type, largest first, when the rows carry parts.
 */
export function footprint(rows) {
  if (rows.length === 0) throw new Error("footprint: no page-weight rows");
  const sorted = rows.toSorted((a, b) => b.kb - a.kb);
  const bytes = sorted.map((r) => r.kb * KB);
  const viewBytes = mean(bytes);
  const demoBytes = Object.values(DEMO_DOWNLOAD).reduce((a, b) => a + b, 0);
  return {
    pages: rows.length,
    rows: sorted.map((r) => ({ ...r, co2: grams(r.kb * KB) })),
    viewKb: viewBytes / KB,
    minKb: Math.min(...bytes) / KB,
    maxKb: Math.max(...bytes) / KB,
    demoMb: demoBytes / MB,
    view: grams(viewBytes),
    thousandViews: grams(viewBytes * 1000),
    demo: grams(demoBytes),
    // Views whose transfer equals one demo run.
    viewsPerDemo: demoBytes / viewBytes,
    // The SWD v4 background per GB transferred.
    perGb: background(),
    gridIntensity: swd.perByteTrace(GB).variables.gridIntensity.network.value,
    parts: Object.keys(PART_NAMES)
      .map((k) => ({ kind: k, kb: mean(rows.map((r) => r.parts?.[k] ?? 0)) }))
      .filter((p) => p.kb > 0)
      .toSorted((a, b) => b.kb - a.kb),
    medianKb:
      (sorted[Math.floor((sorted.length - 1) / 2)].kb +
        sorted[Math.ceil((sorted.length - 1) / 2)].kb) /
      2,
    web: {
      desktop: grams(WEB_MEDIAN_KB.desktop * KB),
      mobile: grams(WEB_MEDIAN_KB.mobile * KB),
    },
  };
}

const mg = (x) => `${(x * 1000).toFixed(x * 1000 < 10 ? 1 : 0)} mg`;
const g = (x) => `${x.toFixed(0)} g`;
const range = (r, f) => `${f(r.low)} to ${f(r.high)}`;
const rounded = (n) => Math.round(n / 10) * 10;
const perGbText = (r) => {
  const [low, high] = [r.low, r.high].map((x) => x.toFixed(0));
  return low === high ? `${high} g/GB` : `${low} to ${high} g/GB`;
};

/** The page's `%%fp:name%%` tokens and their text; `self` is the footprint page's path. */
export function footprintTokens(f, self = "footprint/index.html") {
  return {
    pages: String(f.pages),
    viewKb: f.viewKb.toFixed(0),
    minKb: f.minKb.toFixed(0),
    maxKb: f.maxKb.toFixed(0),
    thousandMb: ((f.viewKb * KB * 1000) / MB).toFixed(0),
    demoMb: f.demoMb.toFixed(0),
    onnxMb: (DEMO_DOWNLOAD["model_quantized.onnx"] / MB).toFixed(0),
    view: range(f.view, mg),
    thousandViews: range(f.thousandViews, g),
    demo: range(f.demo, g),
    viewsPerDemo: rounded(f.viewsPerDemo).toLocaleString("en"),
    dataCentreGb: perGbText(f.perGb.dataCentre),
    networkGb: perGbText(f.perGb.network),
    deviceGb: perGbText(f.perGb.device),
    totalGb: perGbText(f.perGb.total),
    deviceShare: `${((f.perGb.device.high / f.perGb.total.high) * 100).toFixed(0)}%`,
    deviceEmbodiedShare: `${((f.perGb.deviceEmbodied.high / f.perGb.device.high) * 100).toFixed(0)}%`,
    gridIntensity: String(f.gridIntensity),
    shellKb: f.medianKb.toFixed(0),
    largestPart: PART_NAMES[f.parts[0]?.kind ?? "other"],
    largestShare: share(f.parts[0]?.kb ?? 0, f.viewKb),
    secondPart: PART_NAMES[f.parts[1]?.kind ?? "other"],
    secondShare: share(f.parts[1]?.kb ?? 0, f.viewKb),
    webDesktopKb: WEB_MEDIAN_KB.desktop.toLocaleString("en"),
    webMobileKb: WEB_MEDIAN_KB.mobile.toLocaleString("en"),
    webDesktop: range(f.web.desktop, mg),
    webMobile: range(f.web.mobile, mg),
    webTimes: (WEB_MEDIAN_KB.mobile / f.viewKb).toFixed(0),
    webInnerMobileKb: WEB_MEDIAN_KB.innerMobile.toLocaleString("en"),
    webInnerTimes: (WEB_MEDIAN_KB.innerMobile / f.viewKb).toFixed(0),
    pageFigure: pageFigure(f, self),
    pageTable: pageTable(f, self),
    partsFigure: partsFigure(f),
    compareFigure: compareFigure(f),
  };
}

const SPECIAL = /[&<>"]/g;
const INDEX_HTML = /index\.html$/;
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const esc = (s) => String(s).replace(SPECIAL, (c) => ESC[c]);
// Whole percents, one decimal under 2% so a small part does not read as 0%.
const share = (x, total) => {
  const p = (x / total) * 100;
  return `${p.toFixed(p > 0 && p < 2 ? 1 : 0)}%`;
};
const pct = (x, max) => `${((x / max) * 100).toFixed(2)}%`;
const urlOf = (page) => (page === "index.html" ? "/ (home)" : `/${page.replace(INDEX_HTML, "")}`);

/** One bar row: the name and value as text, the bar hidden from screen readers. */
const row = (name, value, track, cls = "") =>
  `<li${cls && ` class="${cls}"`}><span class="fp-name">${name}</span>` +
  `<span class="fp-val">${value}</span>` +
  `<span class="fp-track" aria-hidden="true">${track}</span></li>`;

const pageName = (r, self) => esc(urlOf(r.page)) + (r.page === self ? " (this page)" : "");

/** Fig. A.2's bar list: the mean page view by asset type, largest first, as shares of the whole. */
export function partsFigure(f) {
  return `<ol class="fp-bars fp-parts">${f.parts
    .map((p) =>
      row(
        capital(PART_NAMES[p.kind]),
        `${p.kb.toFixed(0)} kB, ${share(p.kb, f.viewKb)}`,
        `<span class="fp-bar" style="--w:${pct(p.kb, f.viewKb)}"></span>`,
      ),
    )
    .join("")}</ol>`;
}

/**
 * Fig. A.3's bar list: the pages more than 10% over the median weight, heaviest first, each
 * against its budget, then one row for all the others at their mean.
 */
export function pageFigure(f, self) {
  const heavy = f.rows.filter((r) => r.kb > f.medianKb * OUTLIER);
  const rest = f.rows.filter((r) => r.kb <= f.medianKb * OUTLIER);
  const max = Math.max(...f.rows.map((r) => Math.max(r.kb, r.budget ?? 0)));
  const restKb = rest.length ? mean(rest.map((r) => r.kb)) : 0;
  const restRow = rest.length
    ? row(
        `${rest.length} other ${rest.length === 1 ? "page" : "pages"}`,
        `${Math.min(...rest.map((r) => r.kb)).toFixed(0)} to ${Math.max(...rest.map((r) => r.kb)).toFixed(0)} kB`,
        `<span class="fp-bar" style="--w:${pct(restKb, max)}"></span>`,
      )
    : "";
  return `<ol class="fp-bars">${heavy
    .map((r) => {
      const budget = r.budget ? `<span class="sr-only">, budget ${r.budget} kB</span>` : "";
      const tick = r.budget
        ? `<span class="fp-limit" style="--x:${pct(r.budget, max)}"></span>`
        : "";
      return row(
        pageName(r, self),
        `${r.kb.toFixed(0)} kB${budget}, ${range(r.co2, mg)}`,
        `<span class="fp-bar" style="--w:${pct(r.kb, max)}"></span>${tick}`,
      );
    })
    .join("")}${restRow}</ol>`;
}

/** Table A.2: every page, heaviest first, the full list behind Fig. A.3. */
export function pageTable(f, self) {
  const body = f.rows
    .map(
      (r) =>
        `<tr><td>${pageName(r, self)}</td><td>${r.kb.toFixed(0)}</td>` +
        `<td>${r.budget ?? ""}</td><td>${(r.co2.low * 1000).toFixed(0)}–${(r.co2.high * 1000).toFixed(0)}</td></tr>`,
    )
    .join("");
  return (
    // Injected after the build, so rehypeFocusableTables never sees it: focusable for
    // keyboard scrolling at phone width, named after its Table A.2 title.
    '<table tabindex="0" aria-label="Every page by weight, heaviest first"><thead><tr><th>Page</th><th>Weight (kB)</th><th>Budget (kB)</th>' +
    `<th>CO₂e per view (mg)</th></tr></thead><tbody>${body}</tbody></table>`
  );
}

/** Fig. A.1's bar list: one view, 1,000 views and one demo run on one linear scale of grams. */
export function compareFigure(f) {
  const units = [
    ["One page view", f.view],
    ["1,000 page views", f.thousandViews],
    ["One demo run", f.demo],
  ];
  const max = Math.max(...units.map(([, r]) => r.high));
  const fixed = (x) => x.toFixed(x < 1 ? 3 : 0);
  return `<ol class="fp-bars fp-compare">${units
    .map(([name, r]) =>
      row(
        name,
        `${fixed(r.low)} to ${fixed(r.high)} g`,
        `<span class="fp-bar" style="--w:${pct(r.low, max)}"></span>` +
          `<span class="fp-bar fp-bar--high" style="--w:${pct(r.high - r.low, max)}"></span>`,
      ),
    )
    .join("")}</ol>`;
}

/** `html` with each `%%fp:name%%` replaced; throws on a token with no value. */
export function fillTokens(html, tokens) {
  return html.replace(/%%fp:(\w+)%%/g, (_, name) => {
    if (!(name in tokens)) throw new Error(`no value for %%fp:${name}%%`);
    return tokens[name];
  });
}
