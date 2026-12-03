# /// script
# requires-python = ">=3.12,<3.16"
# dependencies = ["sentence-transformers==6.3.0", "transformers==5.25.1", "torch==2.15.0+cpu"]
# [[tool.uv.index]]
# name = "pytorch-cpu"
# url = "https://download.pytorch.org/whl/cpu"
# explicit = true
# [tool.uv.sources]
# torch = { index = "pytorch-cpu" }
# ///
"""Produce optional local-model rankings for the browser search evaluation."""

import json
from pathlib import Path

from sentence_transformers import SentenceTransformer
from torch import set_num_threads

ROOT = Path(__file__).resolve().parents[1]
MODEL = "BAAI/bge-small-en-v1.5"
REVISION = "5c38ec7c405ec4b44b94cc5a9bb96e735b38267a"
PROMPT = "Represent this sentence for searching relevant passages: "


def _text(entry: dict) -> str:
    tags = ", ".join(entry.get("ie", []) + entry.get("ml", []) + entry.get("type", []))
    return f"{entry['title']}. {entry['blurb']} Tags: {tags}"


def _main() -> None:
    papers = json.loads((ROOT / "dist/literature-index.json").read_text())
    queries = json.loads((ROOT / "src/data/search-dialog-eval.json").read_text())
    set_num_threads(1)
    model = SentenceTransformer(MODEL, revision=REVISION, device="cpu")
    catalogue = model.encode([_text(p) for p in papers], normalize_embeddings=True)
    questions = [q["q"] for q in queries]
    vectors = model.encode(questions, prompt=PROMPT, normalize_embeddings=True)
    scores = vectors @ catalogue.T
    hits = {
        query: [papers[i]["id"] for i in sorted(range(len(papers)), key=lambda i: -row[i])[:5]]
        for query, row in zip(questions, scores, strict=True)
    }
    print(json.dumps({"model": MODEL, "revision": REVISION, "hits": hits}, indent=2))  # noqa: T201


if __name__ == "__main__":
    _main()
