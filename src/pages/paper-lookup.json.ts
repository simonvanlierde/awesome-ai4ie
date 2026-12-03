import { getCollection } from "astro:content";
import type { PaperLookup } from "../lib/search-dialog";

export async function GET() {
  const papers: PaperLookup[] = (await getCollection("literature")).map(({ id, data }) => [
    id,
    data.title,
    data.doi ?? null,
    data.arxiv ?? null,
  ]);
  return Response.json(papers);
}
