# Meeting search eval

Two checks of Clips search over invented data, run by hand rather than in
CI, since one needs an embedding model and the other a large library.

## Relevance (`meeting-search.db.test.ts`)

Twenty questions about invented meetings at an invented company
(`corpus.ts`), each asked in other words than the meeting used (`cases.ts`),
with ten distractor meetings on nearby topics. Four meetings are long calls
whose answer comes 45 minutes in, past the 15 minutes meaning search embedded
before transcripts were embedded whole.

It seeds PGlite with Clips' real migrations and runs every question through
the real `search-recordings` and `search-meetings` actions, with OpenAI's
`text-embedding-3-small` at 1,024 dimensions and the 0.22 similarity floor,
as meaning search uses through Builder's gateway. It prints each question's
rank in both searches and fails unless the meeting that answers is in the top
three for at least 18 of the 20 in each. Only invented text reaches the
model.

```sh
CLIPS_SEARCH_EVAL=1 OPENAI_API_KEY=... pnpm exec vitest run evals/meeting-search/meeting-search.db.test.ts
```

`OPENROUTER_API_KEY` works in place of `OPENAI_API_KEY`. To run it on a
machine that has neither key, embed the texts elsewhere and pass the file as
`CLIPS_SEARCH_EVAL_VECTORS`: JSON of the form
`{ "model": "text-embedding-3-small", "dimensions": 1024, "vectors": { "<sha256 of text>": [...] } }`.
A text with no vector fails the run, and `CLIPS_SEARCH_EVAL_MISSING=<path>`
lists them. `CLIPS_SEARCH_EVAL_REPORT=<path>` saves the table.

## Speed (`search-speed.db.test.ts`)

Seeds 2,000 recordings with hour-long transcripts of made-up talk, builds the
index, and times recording search (words only) for a few queries by scanning
every transcript, as Clips searched before the index, and through the index.
It fails unless both find the same number of recordings, every search through
the index beats the slowest scan, and the index is faster for each query the
scan had to read the whole library for (one that found fewer than the 30
results it asks for). A phrase in nearly every recording is the exception:
the scan stops at the first 30 recordings it finds, unranked, while the index
ranks every match.

```sh
CLIPS_SEARCH_SPEED=1 pnpm exec vitest run evals/meeting-search/search-speed.db.test.ts
```

It uses `DATABASE_URL` when that names a PostgreSQL database, else PGlite.
`CLIPS_SEARCH_SPEED_RECORDINGS` changes the library's size, and
`CLIPS_SEARCH_SPEED_REPORT=<path>` saves the table.
