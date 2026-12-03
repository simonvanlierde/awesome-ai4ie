export type PaperLookup = readonly [
  id: string,
  title: string,
  doi?: string | null,
  arxiv?: string | null,
];

const DOI = /^(?:doi:\s*)?(10\.\d{4,9}\/\S+)$/i;
const ARXIV = /^(?:arxiv:\s*)?((?:\d{4}\.\d{4,5}|[a-z][a-z.-]+\/\d{7}))(?:v\d+)?(?:\.pdf)?$/i;
const ARXIV_PATH = /^\/(?:abs|pdf|html)\/(.+)$/;
const ARXIV_DOI = "10.48550/arxiv.";
const SPACE = /\s+/gu;
const END_SLASH = /\/$/;

function titleKey(text: string): string {
  return text.normalize("NFKC").trim().toLowerCase().replace(SPACE, " ");
}

export function identifier(text: string): string | undefined {
  let clean = text.trim().toLowerCase();
  const url = URL.parse(clean);
  if (url?.protocol === "https:" || url?.protocol === "http:") {
    try {
      const path = decodeURIComponent(url.pathname).toLowerCase();
      if (url.hostname === "doi.org" || url.hostname === "dx.doi.org") clean = path.slice(1);
      else if (url.hostname === "arxiv.org") clean = ARXIV_PATH.exec(path)?.[1] ?? "";
      else return undefined;
    } catch {
      return undefined;
    }
  }
  const doi = DOI.exec(clean)?.[1];
  if (doi?.startsWith(ARXIV_DOI)) return ARXIV.exec(doi.slice(ARXIV_DOI.length))?.[1] ?? doi;
  return doi ?? ARXIV.exec(clean)?.[1];
}

/** Exact matches take priority, but leave short or partial titles to keyword search. */
export function exactPapers(papers: readonly PaperLookup[], query: string): PaperLookup[] {
  const key = titleKey(query);
  if (!key) return [];
  const id = identifier(query);
  return papers.filter(([, title, doi, arxiv]) =>
    id ? id === identifier(doi ?? "") || id === identifier(arxiv ?? "") : key === titleKey(title),
  );
}

/** Only identical destinations are duplicates. A page or heading is not a paper. */
export function additionalPapers<T extends { href: string }>(
  hits: readonly T[],
  existing: readonly string[],
  base: string,
): T[] {
  const key = (href: string) => {
    const { origin, pathname, search, hash } = new URL(href, base);
    return origin + pathname.replace(END_SLASH, "") + search + hash;
  };
  const seen = new Set(existing.map(key));
  return hits.filter(({ href }) => {
    const id = key(href);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}
