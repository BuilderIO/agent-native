# Search index architecture

Status: accepted, revision 3. Revision 1 was the API sketch written before
implementation. Revision 2 incorporated an independent design review:
whole-resource matching, access checked inside the query, and change capture by
database triggers. Revision 3 records the first implementation. Change capture
became a general resource change feed that search consumes, search never wakes
a sleeping database, and core tokenizes text itself. Revision 4 adds the
meaning lane and hybrid search in Content (see [Meaning lane](#meaning-lane)).
Each section says what is built and what is planned. Update this document when the design changes.

## Decision

Search is a core capability that apps opt into, the same way they opt into
sharing. An app declares which table is searchable, how to turn rows into
searchable text, and the SQL condition that decides who may find a row. Core
maintains an index in that app's own database, keeps it fresh as rows and
permissions change, and provides a search library plus an action factory. The
resulting actions serve the app's UI, its agent, MCP clients, and other apps
over A2A.

Search does its work at write time instead of on every keystroke. Queries read
an index, not raw document text.

This does not conflict with [command-menu-architecture.md](./command-menu-architecture.md).
That document keeps the command menu from becoming a universal data index or
importing app routes. Here, each app indexes only its own data in its own
database, and the command menu consumes app search through async providers.
Core owns generic index SQL; apps own their resource rules. No app is required
to use it.

It builds on the existing `@agent-native/core/search` primitives (rank fusion,
per-dimension pgvector tables). Brain and Creative Context keep their current
namespaced tables; this layer adds its own fixed tables.

## Built so far

- **Core:** the resource change feed (`packages/core/src/resource-changes/`),
  the index tables, the indexer, the query SQL, and the query parser, exported
  from `@agent-native/core/search` and `@agent-native/core/search-query`.
- **Content:** registers `documents`, installs change capture as migration
  117, and `search-documents` answers from the index when it's ready. When it
  isn't, the request falls back to the scan Content used before the index.
  When a query finds nothing, `search-documents` runs a typo pass over the
  words in titles and descriptions the caller can see (see
  [Querying](#querying)).
- **Meaning lane:** page-chunk embeddings kept fresh by a second consumer of
  the change feed, and hybrid search in Content's `search-documents`, which
  fuses word and meaning matches. Organizations can turn it off (see
  [Meaning lane](#meaning-lane)).
- **Clips:** registers three kinds of item in
  `templates/clips/server/db/search.ts`, with change capture as migrations
  114 to 120: recordings (title and description), transcripts (filed under
  their recording's id, with no title, so renaming a recording doesn't embed
  its transcript again, and whole: `semanticChunkLimit` 160, about three hours
  of talk), and meetings (title, AI summary and the owner's notes).
  `search-recordings` and `search-meetings` read them as Content does, with
  hybrid search, and fall back to their old scans while the index builds. They
  keep their own access rules and check each meaning match against them; the
  index only proposes candidates. Comments, attendees and dictations are
  still scanned. A meaning match opens a recording at its start, since the
  index doesn't say where in a transcript it matched.
- **Not built yet:** the `searchResources` library call, `createSearchAction`,
  the per-app `search` action, cursors, chunks and passage snippets, audience
  tokens, `ts_rank_cd` ordering, the `search_vocabulary` table and typo
  correction of body words, and lifting the browser lane
  into core. Until the library call exists, an app
  composes the index into its own query (see [Querying](#querying)).

## Shape of the system

| Lane     | Where   | What it matches                                                  | When                        |
| -------- | ------- | ---------------------------------------------------------------- | --------------------------- |
| Title    | Browser | Titles the app already loaded, including fuzzy matches           | Every keystroke, no network |
| Lexical  | Server  | Substrings of titles and summaries; words and prefixes in bodies | After a short debounce      |
| Semantic | Server  | Meaning, via chunk embeddings (Postgres with pgvector)           | Beside the lexical lane     |

One ordering function defines results for every caller. Latency modes change
only the latency budget, never the result set or its order. The last query
term is always a prefix, for people and agents alike. The semantic lane is
fused the same way for every caller; a search that asks for words only (see
[Hybrid search in Content](#hybrid-search-in-content)) leaves it out, which
changes its results. The UI may show lexical results first, but its final
state equals what an agent gets for the same inputs.

## Registration

Built:

```ts
import {
  registerSearchableResource,
  searchIndexMigration,
} from "@agent-native/core/search";

export const documentSearchIndex = registerSearchableResource({
  app: "content",
  type: "document", // matches the shareable resource type
  table: schema.documents,
  idColumn: schema.documents.id,
  version: 1, // bump when load() changes; the index rebuilds

  // Batched: IDs -> title, summary, body, modifiedAt. An ID left out of the
  // result is removed from the index.
  async load(ids) {
    return projectDocuments(ids);
  },
});

// In the app's runMigrations list: installs the change triggers.
searchIndexMigration(documentSearchIndex, {
  version: 117,
  name: "search-index-documents",
});
```

Planned for the library call and the action factory:

- `sharesTable`, once the index holds audience tokens;
- `authorizeWhere(caller, filters)`, the app's access and eligibility
  condition as SQL over the source table;
- `callerOrgIds(caller)`, the validated orgs the caller searches across; it
  defaults to the active org, and Content opts into its multi-org search;
- `deepLink(hit)`, built with `buildDeepLink`.

Rules:

- **Project only the resource's own text.** A child never indexes its parent's
  title. Breadcrumbs are resolved at query time from ancestors the caller can
  see.
- **The index never decides access.** Filters stored in the index can be stale;
  for example, a cross-space move doesn't touch every descendant's
  `updatedAt`. The source rows decide access and filters, live, in the same
  statement that reads the index.
- **The access condition matches what the app already trusts for listing.**
  For Content that is `documentDiscoveryWhere` plus the `hideFromSearch`
  clause that `search-documents` adds for query searches.

## Tables

Created at release through `FRAMEWORK_SCHEMA_ENSURES`, additive only, fixed
names, scoped by `app` and `resource_type`. That keeps them safe in self-built
workspaces where several apps share one database.

Built:

- **`search_resources`**: one row per resource.
  - `title`, plus `title_norm` and `summary_norm` (NFKC, lowercased) for
    substring matches and title tiers.
  - `doc_vector` (GIN): title at weight A, summary B, body C.
  - `positions_complete`: false when Postgres's limits made the vector drop
    word positions (see [Querying](#querying)).
  - `modified_at`, and bookkeeping: `content_hash`, `index_version`,
    `indexed_seq`, `indexed_at`.
- **`search_index_state`**: per `app` and `resource_type`: `target_version`,
  `index_version`, `rebuild_high_seq`, `rebuild_started_at`,
  `rebuild_completed_at`.
- **`app_resource_changes`** and **`app_resource_change_consumers`**: the
  change feed (see [Keeping the index fresh](#keeping-the-index-fresh)).

Planned:

- `audience text[]` (GIN) and prefilter columns (`scope`, `parent`, `kind`,
  `extra jsonb`), with an `acl_hash`.
- **`search_chunks`**: body chunks, used only to rank passages and build
  snippets for final candidates. Each stores the chunk vector, raw-source start
  and end offsets, and a chunk hash. Chunks overlap by at least the longest
  supported phrase. Chunks also make phrase matching exact in documents whose
  vector lost positions.
- A trigram index on `title_norm`, if title substring matching needs it at
  scale.
- `search_vocabulary` (typo correction), `resource_views` (recently opened),
  `search_misses` (failed searches), and per-dimension pgvector tables
  (semantic search).

### Tokens

Core tokenizes text in JavaScript, never with Postgres's text parser. That
parser depends on the database's locale: on some locales it drops Japanese
entirely, and PGlite and Neon don't agree. Core builds `tsvector` and `tsquery`
literals itself, and Postgres only stores, indexes, and matches them. The same
code tokenizes documents and queries, so they always agree.

- Text is NFKC-normalized and lowercased. There is no stemming and there are
  no stopwords. A stemmed vector can be added later if the relevance eval
  shows it helps.
- A word is a run of letters, numbers, and combining marks. Everything else
  separates words, so `snake_case`, kebab-case, URLs, and paths become their
  parts at consecutive positions, and a query for the same text matches them
  as a phrase.
- A camelCase word is indexed whole and as its parts, so `searchIndexState`,
  `index`, and `index state` all find it. In a phrase, a camelCase query word
  matches the whole word or its parts, so `"use searchIndexState now"` finds
  that text.
- Postgres rejects a word over 2,046 bytes, so a longer word keeps its longest
  prefix that fits, in documents and queries alike.
- Chinese, Japanese, and Korean runs become overlapping character pairs,
  because they have no spaces to split on. A query becomes the same pairs as a
  phrase, which matches exactly that substring. A run's last character is
  also indexed alone, so a one-character query finds any character.

Mid-word matches in bodies ("port" inside "report") are deliberately not
matched. Titles and summaries match anywhere, including mid-word.

## Access

The access condition runs inside the candidate query. Because unauthorized rows
never become candidates:

- `OFFSET` counts only visible rows;
- totals are exact, and `limit + 1` gives an exact `hasMore`;
- no post-filter loop can leak or stall.

Built: the app's own statement applies its access condition next to the index
join. Content uses the same condition as its listing. The index holds no access
data, so sharing changes need no reindexing.

Planned: audience tokens as a GIN prefilter that keeps the live check cheap on
broad queries. They arrive with `sharesTable`, whose triggers keep them fresh.

| Grant            | Row token                           | Notes                                                                                     |
| ---------------- | ----------------------------------- | ----------------------------------------------------------------------------------------- |
| Owner            | `u:<email>` or `u:<email>@<org\|->` | Org-qualified unless `ownerAccessIgnoresOrg`; a no-org form for user-only contexts        |
| Org visibility   | `o:<orgId>`                         | Caller org IDs must be validated memberships                                              |
| Share to a user  | `su:<email>`                        | Org-qualified under `requireOrgMemberForUserShares`                                       |
| Share to an org  | `o:<orgId>`                         | Only when the principal org equals the resource org under `requireOrgMemberForUserShares` |
| Share to a group | `g:<orgId>:<groupId>`               | Caller holds it when a live member of that group in that org                              |

Emails are lowercased. Caller tokens are computed after `resolveAccessContext`
from live, validated memberships, so joining or leaving orgs and groups needs
no reindexing. A registration whose access comes from outside `accessFilter`
(for example `canManageAccess`) sets `prefilter: false` and relies on the live
condition alone.

## Keeping the index fresh

`updatedAt` can't drive freshness. Sharing changes don't touch it, cascades
update rows without bumping it, it's stored as text in mixed formats, and a
`CURRENT_TIMESTAMP` default is the transaction's start, not its commit.
Instead:

1. **A general resource change feed.** `app_resource_changes` is a coalescing
   queue of changed resources for each consumer, keyed by consumer, app,
   resource type, and resource ID. Triggers write it in the writer's own
   transaction through one SQL function,
   `agent_native_app_resource_changed(app, type, id, reason)`:
   - after every insert and delete, and after an update only when the row
     actually changed. Rows are compared by their stored bytes, so a table
     with a `json` column, which has no equality operator, still works;
   - a changed primary key is recorded as a delete of the old ID;
   - a `TRUNCATE` records a delete for every row it removes, before it
     removes them.

   Every writer is caught, including sync jobs, raw SQL, cascades, and
   deletes, and a rolled-back write records nothing. Each entry carries a
   `seq` from one sequence, taken after the row lock, so a later change to the
   same resource always has a higher `seq`. Generated trigger and function
   names end in a 64-bit hash of the app, table, and resource type, so two
   sources never share them.

   Search is the first consumer. A later one (webhooks, realtime, audit)
   subscribes in `app_resource_change_consumers` and gets its own queue from
   the same triggers. If core ever routes every write through one data layer,
   that layer calls the same function and the triggers retire.

2. **Capture is installed by a migration.** `searchIndexMigration()` installs
   the triggers and subscribes search. It replaces existing triggers in place,
   and waits at most 3 seconds for each table lock. On a table too busy for
   that, the migration stays pending and runs again at the next migration run
   rather than block writes. A Node server migrates at boot; a serverless
   host migrates only at release, so there it waits for the next release.

   The migration is recorded under its name plus a hash of the trigger SQL. A
   release that changes that SQL, including the trigger names, installs it
   again; under the bare name, a database that recorded an earlier build's
   capture would keep it, and search would stay on the fallback. Before
   installing anything, it raises the index's target to the registration's
   version. A release migrates before its code deploys, so the build still
   serving would otherwise find capture in place and finish a rebuild at its
   own, lower version. If a newer version already holds the index, the
   migration installs nothing, since its older SQL would replace the newer
   build's. Two builds at the same version aren't ordered: whichever migrates
   last installs its SQL. If the migration finds capture missing, it discards
   the index, finished or still rebuilding, because writes made in the
   meantime were never recorded. A release that renames the triggers
   therefore rebuilds the index once.

   Search checks at most once a minute that the triggers exist and are
   enabled. If they're missing or disabled, search reports
   `capture-missing`, logs an error once, and the app's previous search
   answers. Changes made meanwhile were never recorded, so search also marks
   the index stale. Once capture is back, the index rebuilds at the same
   version.

3. **Search never wakes a sleeping database.** Neon suspends an idle database
   after five minutes, and a self-hoster pays for every minute it's awake. So
   search never polls. It processes changes only when something else already
   has the database awake:
   - before a search, within a 100 ms budget
     (`AGENT_NATIVE_SEARCH_DRAIN_BUDGET_MS`). That covers a backlog, a
     rebuild, and failed changes due for a retry. The search stops waiting
     when the budget runs out, even if it joined a longer drain, such as the
     sweep's. A search that joined a drain checks the index again when that
     drain ends, and drains what's left within its budget. A drain the search
     started finishes its current batch through `waitUntil`, so the changes it
     holds don't wait out their lease. A budget of zero processes nothing
     before a search;
   - after an action writes, within 250 ms, through `waitUntil` where the
     platform provides it, so the response doesn't wait;
   - in the `search-index` recurring sweep handler, for up to 20 seconds of
     the tick core already runs.

   An app without recurring jobs catches up at its next write or search.

4. **Read-your-writes.** Search answers from the index only when all of these
   are true:
   - the index targets this registration's version;
   - its rebuild is complete;
   - no change is pending or failing.

   One statement reads all of that, in the same round trip as the pending
   check it replaced. Otherwise `prepareSearchIndex()` says why (`backlog`,
   `rebuilding`, `failed-changes`, `capture-missing`,
   `outdated-registration`, or `unavailable`), and the app's previous search
   answers that request. An indexed search reflects every change committed
   before the search started. A write that commits while it runs may or may
   not appear, as with the scan.

   The previous search is kept as it was, so it's a proven safety net. It
   matches text literally: mid-word in bodies, without NFKC (full-width
   "Ｑ３" doesn't find "Q3"), and with punctuation as written
   (`docs-example` doesn't find "docs.example"). The index does those
   differently, so results can differ while the index catches up.

5. **Safe processing.**
   - A drain claims a batch with a 60-second lease using
     `FOR UPDATE SKIP LOCKED`, so concurrent drains never process the same
     change, and a crashed drain's lease simply expires.
   - After indexing, a change is deleted only if its `seq` is unchanged, so a
     change recorded during processing is kept.
   - An index row is replaced only by a later change at the same or a newer
     version.
   - One failing resource holds back only itself:
     - when a batch fails, each of its changes is retried alone, so only the
       ones that fail back off;
     - a change that has failed before is always retried alone;
     - the backoff doubles, up to five minutes.
   - After five attempts a change is marked failed and logged, and search
     uses the fallback (`failed-changes`) until it succeeds. It keeps being
     retried, so a temporary failure clears itself. So do a new write to the
     resource and a rebuild.
   - If nothing the index stores has changed, the content hash skips the
     rewrite and only the newer `seq` is recorded. If the index row is gone by
     then, for example removed for a delete just before a recreation, it's
     written in full.
   - Index writes are split into statements of at most about 1.5 MB, so a
     batch of long documents never builds one huge statement. A document
     larger than that is written alone. Between rows, a drain yields to other
     work every 20 ms.
6. **Rebuilds.** A higher registration `version` rebuilds the index:
   - The release migration raises the target version, and so does the first
     process to see it if no migration did.
   - The first drain at that version enqueues every row with one
     `INSERT … SELECT`. That replaces changes already queued, including leased
     and failing ones, and it records the highest `seq` it assigned. On a
     large table it is the rebuild's one long statement, about 1.4 s for
     51,000 documents on PGlite, and no budget cuts it short. Saves that queue
     a change for a row it holds wait for it, and so do queries sharing its
     connection.
   - The rebuild is complete when nothing at or below that `seq` is pending.
     Rows whose source is gone are then removed.
   - A rebuild at the same version, after capture was missing, is claimed by
     one process in one statement, so only that process enqueues.
   - A rebuild records its highest `seq` only if no other transaction has
     written its index state since it claimed the rebuild, and completes
     only if that `seq` is still recorded. Discarding the index or claiming
     the rebuild again voids both, so a rebuild that was enqueueing or
     finishing when capture went missing starts over, rather than completing
     without the writes made while capture was gone. The claim is the row's
     `xmin`, not its timestamp, which a later claim can share. Writes in the
     claim's own transaction keep its `xmin`, so they aren't detected.

   Every claim, index write, and completion carries a fence: it takes effect
   only while the target version is still the drain's own. A process on the
   older version can't consume or overwrite the rebuild, even if it was
   mid-batch when the version rose. It reports `outdated-registration` and
   uses its previous search.

   Versions only go up. Rolling back a deploy leaves search on the fallback
   until code at the index's version or higher runs again. To roll back a
   `load` change for good, ship the old `load` under a new, higher version.

7. **Reconciliation** (planned). A slow batched job compares `content_hash`
   with the source and requeues differences. Queue depth, queue age, and index
   lag are reported as metrics.

## Querying

Built: `indexedSearchSql({ registration, query, fields })` returns Drizzle SQL
that the app composes into its own statement: a lookup in `search_resources` for
each row the app's query keeps, the match condition, and the ranking terms. The
app keeps its own access condition, filters, paging, and totals in that
statement, and reads snippets and parents for the returned page afterwards.

The match reads `doc_vector` only for rows the access condition and filters
keep, not through its GIN index across the table. The table holds every user's
documents, and Postgres doesn't count what fetching a stored vector costs, so
given the choice it reads most of the table for a common word. On a fixture of
24,500 documents with 4,500 visible to the caller, that scan took 600–1,000 ms
per word and the lookup about 50 ms for the whole query. The cost now follows
the caller's library and filters, not the table; the trade is a rare word in a
very large library, which the GIN index would answer sooner.

Matching, for each term:

- **Titles and summaries** match by substring, including mid-word ("prio"
  finds "Task Priorities").
- **Bodies** match whole words, every word as a prefix. A multi-word term is a
  phrase whose last word is a prefix.
- **Fields.** A title, summary, and body share one position space, with a gap
  between them, so a phrase never spans two fields.
- **Positions.** Postgres keeps at most 255 positions per word and none past
  16,383. It also rejects a vector whose words alone take 1 MB. Core keeps a
  vector's estimated size under 900 KB: past that, it keeps one position per
  word in each field, and then only the words that come first. A document
  past any of these limits has `positions_complete` false, and a phrase
  matches it when every word is in one field. Chunks will make that exact.
  The words left out of a vector that ran past 900 KB (tens of thousands of
  distinct words) don't find that document until chunks cover them. Within
  those limits, a word keeps its first position in every field, and two
  fields never share a position, even past the last one, because Postgres
  would merge them and keep only the higher weight.
- **Long terms.** Postgres silently matches nothing for a phrase of about
  10,000 words. A term over 2,048 words makes `indexedSearchSql` throw
  `SearchTermTooLongError`, and the app answers that search with its
  fallback.

Ranking uses the tiers the browser lane uses: exact title 6, title completion
5, title prefix 4, title word prefixes 3, title substrings 2, and title or
summary 1. A completion is a title that is the query with its last word
finished and nothing after it, so "task prio" completes "Task Priorities" and
only starts "Task Priorities board". Ties go to how many query groups the title
and then the summary cover, and then to whether the body contains the whole
query as a phrase. The app adds `updatedAt` and ID.

Content's parser moved to core, at `@agent-native/core/search-query`; Content
re-exports it. Its operators keep their meaning: phrases, `-term`, uppercase
`OR`, `intitle:`, and implicit AND, evaluated against the whole resource. The
`tsquery` is built from parsed words, so operator characters in user input
can't break it.

Planned, for the library call, in at most three round trips:

1. **Caller context:** validated org and group memberships, often already
   loaded by the request.
2. **The ranked page.** One statement over `search_resources`, joined to the
   source table. It filters by `app`, `type`, prefilters,
   `audience && caller tokens`, the access condition, and the match. It orders
   by the title tiers, then `ts_rank_cd` on `doc_vector` (if the relevance
   eval shows it helps), then personal signals as of the cursor's snapshot
   time (once views are recorded), then `updatedAt`, then ID. It returns
   `limit + 1` rows at the cursor's offset. For broad queries, passage ranking
   over chunks applies only to a deterministic top slice (for example, the
   first 200 by document rank), so pagination stays stable.
3. **Snippets and breadcrumbs** for the returned rows only. Each snippet reads
   `substring(source, start, end)` for the best chunk and verifies the chunk
   hash, falling back to the summary on a mismatch. Breadcrumbs come from
   authorized ancestors.

Cursors will encode the engine (fallback or index), `index_version`, offset,
and signal snapshot time. A cursor from one engine is rejected by the other,
and the search restarts.

Typo correction draws only on words the caller may see, and "matched
nothing" is decided after authorization, so a correction can't reveal a word
from a document the caller can't open. Content does this today without a
vocabulary table: when an authorized search finds nothing, it reads the
distinct words of the titles and descriptions that same search could return,
and widens each query word that isn't among them to the closest words that
are, using the browser lane's typo rule (one edit, two for words of eight or
more characters, including the start of a longer word). A word inside
punctuation is replaced in place, so "q3-roadmpa" also searches for
"q3-roadmap". Each correction also searches for the word as stored, because
the fallback scan compares stored text as written. Phrases, excluded words,
and words under four characters are never corrected. The response's
`spellingCorrections` lists what each word was matched as. The pass reads at
most 50,000 distinct words; a library with more keeps its most-used ones, in
a fixed order, so every page of a search sees the same corrections. That read
scans the visible titles and descriptions on every search that finds nothing.
Correcting body words needs `search_vocabulary`, whose rows will carry
audience tokens.

## Meaning lane

Built in revision 4. Word search misses a question phrased in other words:
"how do customers get their money back?" shares no words with a page called
"Refund policy". The question-search bake-off
([#8943](https://github.com/BuilderIO/agent-native/pull/8943)) compared
embedding page chunks, HyDE, reranking and query enrichment on the relevance
eval's invented pages. Embedding chunks and fusing them with today's search won,
with 96% of question searches finding their page in the top three using
OpenAI's `text-embedding-3-small`.

- **Registration.** An app sets `semantic: true` and returns an `audience`
  (`{ orgId, ownerEmail }`) from `load`. The audience decides who may match a
  page by meaning: `org:<id>`, else `user:<email>`. A searcher matches their
  own audience and their organizations'.
- **A second consumer of the change feed.** `search-embeddings` receives the
  same `app_resource_changes` rows as the lexical index, with no new triggers.
  It takes a change only after it has settled for 60 seconds, so editing a
  page doesn't embed every save, and claims up to 16 at a time with a lease.
  It drains after writes and on the recurring tick, as the lexical index does.
  Each embedding call times out after 15 seconds or at the drain's deadline,
  whichever comes first, and none starts after the deadline. When a batch
  fails, the drain retries its pages one at a time only until its deadline.
  Each call carries whole pages, which are stored before the next call; a
  provider that sends each chunk in its own request (`inputsPerRequest: 1`,
  as Gemini does) gets one page a call. When the provider answers 429 (rate
  limited), the owner's pages it hasn't embedded yet go back at once with no
  attempt counted, for the provider's `Retry-After` (at least 60 seconds, at
  most 15 minutes), and the drain makes no more calls for that owner in that
  organization. Other owners' pages carry on, since members of one
  organization can use different credentials; owners sharing credentials
  each meet the limit with one refused call.
  Indexing treats a 401 or 403 as a refusal of the credentials themselves,
  which each of those pages would meet, so they wait an hour the same way
  instead of each being retried every few minutes. The pages in the refused
  call wait two hours with an attempt counted, so they are then retried one
  at a time, after the others: if a refusal were about one page's content,
  the others would still be indexed, and that page retried every two hours.
  With a `documentBudget`, the hour holds indexing with those credentials on
  every server, so each retry of such a page would also hold the others back
  for an hour.
  Pages embedded before time runs out are completed; changes left stay
  claimed until their lease expires, so an outage can't hold claims past
  their lease. An app adds the consumer with
  `semanticSearchMigration()`, which asks for a backfill: the next drain
  queues every page, so boot doesn't wait on a write for each one. Adding
  another later embeds every page again.
- **Room for searches.** A family can set `documentBudget`: how many indexing
  calls its credentials may make in a window, and the account the provider
  counts them against. Builder's text model allows 20 calls a minute per key,
  each up to 32 chunks, and its multimodal model two, out of the three a
  minute its gateway allowed a free space in testing. Each is keyed by a
  hash of the key rather than the key, and counted apart, since they reach
  different providers. Every drain on every server takes each call
  from that budget, through the shared provider budgets in
  `provider-api/provider-budget.ts`, so indexing stays below the provider's
  rate limit and searches have room. That's headroom, not a promise: the
  budget counts fixed windows, and the provider's own limit and window aren't
  known. When the budget is spent, the pages left wait for the next window
  with no attempt counted, and a drain out of time takes no call from it. A
  429 for indexing holds back indexing with those credentials on every server
  for its wait, instead of each drain meeting it. A search refused for its
  rate limit answers by words and holds back indexing for at least two
  minutes, so the next searches get the provider. Searches never wait on the
  budget themselves. If the budget can't be read, indexing goes on without
  it. The budget's capacity and window are part of its key, so a release that
  changes them starts counting afresh.
- **Chunks.** About 1,200 characters each, cut at sentence ends and led by the
  title and summary (cut to 400 characters), with at most 12 per page. A
  registration with long text, such as call transcripts, raises that with
  `semanticChunkLimit` (at most 200, about three hours of talk). A page with
  more chunks than one call carries is embedded in several calls, sent
  together and taken from the provider's budget together, so it gets them all
  or waits whole. A model is held to what it sends in eight calls and one
  window of its budget, never fewer than 12 chunks: one that takes a single
  input a call embeds 12 as before. Searches on such a registration read 200
  chunk matches instead of 100, so a few long pages can't fill them. A page
  scores as its best chunk. A resource whose `load` returns `semantic: false`,
  such as a trashed or hidden Content page, stays in the word index but isn't
  embedded, and its vectors are deleted; restoring it embeds it again.
- **Tables.** `search_embeddings` keeps one row per resource: its audience,
  embedding set, chunk count, a hash of its chunks, and the change it embedded.
  The embedding set names the model and its version, so a new version's
  searches never match an older version's vectors; its pages embed again as
  they change, or all at once after another `semanticSearchMigration()`.
  An unchanged hash skips the embedding call. Before storing vectors, the row
  is marked pending with a count covering old and new chunks; it gets the hash
  only after the vectors are stored and stale chunks removed. A failed store is
  embedded again, and deleting the page finds every vector. Every write to the
  row is skipped if a later change already recorded newer work, and a drain
  claims the row that way before deleting vectors: another model's, or a
  deleted or hidden page's. If two
  drains still store one page at once (one stalled past its lease), the one
  that finishes second marks the row `repair`, counting every chunk either
  wrote, and queues the page; no drain can record over `repair`, and the next
  embeds the page again and removes the extras. A drain's final write only
  updates the row its pending write made, so when a newer drain deleted the
  page meanwhile, it records nothing and removes what it stored. Vectors live
  in a
  `SearchVectorStore`, by default pgvector's per-dimension tables under the
  `search` namespace. A hosted request function refuses every schema
  statement, so an app lists `semanticVectorStoreMigration` after
  `semanticSearchMigration`: at release it installs `vector` and makes the
  table for the built-in families' 1,024 dimensions, and a database without
  `vector` defers it to a later release. A server that migrates as it boots
  also defers it when its database role may not install `vector` or make the
  table, where a release fails instead. A request only checks that table and
  its indexes exist before writing. Elsewhere, such as local development, when
  the database offers `vector` but hasn't installed it, the store creates the
  extension, and the first write makes its table. A database without
  `vector`, or one that refuses to install it, is checked again every 10
  minutes; a check that fails isn't remembered, so the next drain or search
  checks again.
- **Provider.** Pages embed with the organization's embedding family, Builder's
  gateway by default. The lane embeds text alone, so it asks for Builder's
  text model (`builder-text-embedding`, OpenAI's `text-embedding-3-small` at
  1,024 dimensions) rather than the multimodal one callers with images keep
  (`builder-multimodal-embedding`, voyage-multimodal-3.5); other providers'
  families are the same for both. A page with no organization, such as one in a personal
  space, embeds as its owner, whose credentials resolve to their active
  organization (else their first), so that organization's provider embeds it.
  With no provider, the row records `no-provider` and keeps any vectors it
  had, unless the page moved to another audience: its vectors name the old
  one, so they're deleted. Choosing a provider in the Embeddings setting
  queues the organization's pages again, and choosing the same one again
  finishes queuing that failed. Every embedding call records usage:
  `search-index-embeddings` for pages and `search-query-embeddings` for
  queries.
- **Off switch.** The organization setting `semantic-search` is on unless an
  admin turns it off, in Settings → Infrastructure or with
  `manage-service-providers` `{ semanticSearch: false }`. It governs the pages
  its provider would embed: the organization's own, and its members' pages
  with no organization whose owner's credentials resolve to it. The same rule
  decides whether a search with no organization in its request may embed the
  query. Turning it off deletes the organization's vectors and every member's
  private-page vectors, then queues the members' pages, so those another of
  the owner's organizations governs are embedded again. The drain checks the
  setting before embedding, before storing and after storing, reading past the
  request's settings snapshot, so a page in flight when another request turns
  it off leaves nothing behind. Rows marked pending or `repair` keep their
  chunk count when it turns off, so vectors stored after the deletion, even by
  a store that fails part way, are found and deleted when the drain retries.
  Turning it on queues the pages it governs again, along with any queued page
  never embedded. If deleting or queuing fails, the setting stays changed and
  calling again finishes the job; the settings page offers Retry. Turning it
  off checks the setting again when it's done, and if another admin turned it
  back on meanwhile, queues the pages again. Each change is audited, after
  that work, so a failed audit can't stop it, with status `error` when the
  work failed.
- **Querying.** `searchSemanticIndex()` embeds the query (cached for 10
  minutes per model version, with a 4-second timeout) and asks the store for
  the 100 nearest chunks in the searcher's audiences. Each audience answers to
  its own organization's switch, so another of the searcher's organizations
  that turned it off never matches, even while its vectors are being deleted. It drops chunks below the model's
  `minSimilarity`, so a question no page answers finds nothing rather than the
  nearest unrelated pages. It never throws. It returns `used` with resource
  ids in order, `off`, or `unavailable` with a reason: `no-provider`,
  `no-vector-store` or `error`.
- **The similarity floor.** Each model scores on its own scale, so each family
  sets its own floor, from an eval run over the question-search eval's 116
  invented pages, 56 judged searches and 12 off-topic questions. Builder's
  multimodal model and voyage-multimodal-3.5 use 0.30: every judged page
  scored 0.326 or more, and no off-topic question scored above 0.250.
  Builder's text model uses 0.22: every judged page scored 0.248 or more (the
  typo "roadmpa"; the next lowest was 0.302), and no off-topic question scored
  above 0.192. Gemini and Cohere have none yet and keep every match.

### Hybrid search in Content

`search-documents` takes `mode: "hybrid" | "words"`, hybrid by default. Hybrid
runs the meaning query beside the word query, then:

1. Checks each meaning match against the same access rules and filters as word
   matches, keeping at most 20.
2. Fuses the top 20 word matches with those meaning matches by reciprocal rank
   (k = 60), for at most 40 results. A word match titled exactly as searched
   (ignoring case and spacing) stays first, as it is in words alone.
3. Lists the remaining word matches after the fused ones, leaving out any
   already shown. Paging reaches every result exactly once, and `totalItems`
   stays exact.

Each document says how it matched (`matchedBy`: `words`, `meaning` or
`both`), and the response reports `semanticSearch`. Search matches words only
for `mode: "words"`, exact-title lookups, title-only searches, empty queries,
and queries with operators (quoted phrases, `-`, `OR`, `intitle:`). The
command menu asks for words, since it searches as you type.

### Not settled yet

- **Floors for Gemini and Cohere.** Without one, fusion keeps up to 20
  meaning matches even when none is close.
- **Pages shared from another audience** match by words only, since their
  vectors sit in their owner's audience.
- **Snippets.** A page found only by meaning shows its opening, not the chunk
  that matched.
- **A provider connected outside the Embeddings setting** embeds each page at
  its next edit.

## Library and actions

Planned. Core will export:

- **`searchResources(options)`**: the library call described above, returning
  a `SearchPage`.
- **`createSearchAction(options)`**: a factory for a read-only action (`http`
  GET, `readOnly`, `mcpTool`), in a new `search` framework tool group.
- A per-app **`search`** action that fans out across the app's registered types
  with a `types` filter. The app's agent card advertises it and its schema, so
  A2A callers use one well-known name.

Apps with an existing contract keep their own action. Content keeps
`search-documents`; today it calls `prepareSearchIndex()` and
`indexedSearchSql()` directly. Its inputs (`exactTitle`, `excludeSubtreeOf`,
`searchFields`, offset paging) and outputs stay. Core registration never
overrides an app-defined action of the same name.

```ts
interface SearchResult {
  app: string;
  type: string;
  id: string;
  title: string;
  snippet: string | null;
  path: string[]; // authorized ancestors only
  url: string; // buildDeepLink
  updatedAt: string;
  lane: "title" | "lexical" | "typo" | "semantic";
  score: number;
  reasons: string[]; // e.g. "title prefix", "body phrase", "recently opened"
  extras?: Record<string, unknown>;
}

interface SearchPage {
  results: SearchResult[];
  hasMore: boolean;
  nextCursor: string | null;
  indexComplete: boolean;
  semantic: "complete" | "unavailable" | "skipped";
}
```

## Browser lane

`@agent-native/core/client/search` will export a hook that takes the query, the
app's already-loaded items, the filters, and returns merged results:

- **On every keystroke**, it shows title matches for the current query, so the
  list never goes blank.
- **Server results from an earlier query are never shown** as results for the
  current one, per the command-menu rule on stale async results. The server
  lane shows a loading row until its results for the current query arrive.
- **When server page one arrives,** the list takes the server's order.
  Browser-only matches, such as fuzzy title matches, follow it, with no
  duplicates. For the tiers both lanes implement, the browser uses the
  server's exact tie-breaks, so this convergence rarely moves the top result.
- **Only the first page** gets browser-lane results.
- **It only ever shows titles the app already shows** (for Content, the sidebar
  list), so it exposes nothing new. The app refreshes that list when sharing
  changes.

Content builds this first, inside its command search. Core then lifts it, where it can
back a `CommandSearchProvider` when the shared command menu lands.

## Runtime notes

- **PGlite (local):** the lexical lane and triggers work. PGlite never gathers
  table statistics, so the feed's statements find rows by primary key rather
  than relying on the planner to pick a good join. A trigram-backed
  `search_vocabulary` will need `pg_trgm`, which core's PGlite client must
  pass at construction; Content's title typo pass compares words in
  JavaScript and needs no extension. Core's PGlite client loads no pgvector,
  so the meaning lane reports `unavailable` (`no-vector-store`) and search
  matches words. Tests plug in core's in-memory vector store from
  `@agent-native/core/testing`.
- **Neon:** the release installs `vector` and makes the meaning lane's table
  (`semanticVectorStoreMigration`); `pg_trgm` is
  created at release when that lane lands. Each search reads the index state and pending changes in its own
  round trip. That's short when the app runs in the database's region; from a
  distant client it was the whole latency difference from the previous
  engine. If it ever matters, the check can move into the search statement.
- **Serverless:** writes don't wait on indexing. A search processes what it
  can of a small backlog within its budget, and the sweep handler handles the
  rest.
- **Very long documents:** tokenizing runs in the process that drains. A
  5.8 MB body of a million words takes about 0.7 seconds and fits in a 64 MB
  heap. A drain yields only between documents, so one document that large
  still holds the event loop for that long.
- **Shared-database workspaces:** `app` and `resource_type` keep apps apart.
  The latency harness includes other tenants' rows.

## Testing

Built:

- **Core** (`packages/core/src/search/`), on real PGlite:
  - capture of inserts, updates, no-op updates, deletes, truncates, and
    rolled-back writes, including on a table with `json` and `point` columns;
  - distinct trigger names for every source, including two whose readable
    names collide;
  - disabled triggers keep search on the fallback, and re-enabling them
    rebuilds the index; so does a release that reinstalls capture, even while
    a rebuild is enqueueing or completing;
  - a change recorded while its batch is processing is kept;
  - a claim never takes more than its limit;
  - backlog and rebuild readiness;
  - an older process can't consume a newer version's rebuild, whether it was
    already warm or mid-batch when the version rose;
  - one failing document holds back only itself and keeps search on the
    fallback until it succeeds, and a search retries it once it's due; the
    backoff stays bounded after many attempts;
  - a document deleted and recreated while two drains run stays indexed;
  - a document with more distinct words than Postgres allows still indexes;
  - a search's budget bounds it, including when it joins a longer drain or
    meets a batch of very long documents, and a search that joined a drain
    drains what that drain left;
  - index write statements stay under their size limit;
  - ranking tiers, mid-word titles against word-start bodies, camelCase,
    camelCase in phrases, snake_case, URLs, Japanese, words over Postgres's
    length limit, phrases in repetitive documents, phrases across fields, and
    the query operators.
- **Content:**
  - the relevance eval (`evals/search-relevance/`) with a recorded baseline;
  - a parity test that runs the same queries through the index and the
    fallback, which must agree except where the index matches differently:
    mid-word body text, NFKC, and punctuation inside a term. It also checks
    that a phrase too long for the index is answered by the fallback;
  - the existing search suites, which run on the index path;
  - 10,000 documents on PGlite: the index builds in about 5 seconds, and warm
    search p95 is under 200 ms against a 400 ms budget.
  - 10,000 documents on Neon (PostgreSQL 17), in a table that also holds
    other tenants' rows, with the broad query words in every document. From a
    client outside the database's region, p95 over 180 searches per query class
    was 175–319 ms against the 400 ms budget, and 188–307 ms in a second
    180 after the review fixes. Server execution time matched the previous
    engine when every document matches (about 110 ms) and was 3 to 6 times
    lower for selective queries. The pending-changes check adds one round
    trip, so from that client broad queries took about 35–40 ms longer than
    before and selective ones about the same. Per batch of 30, though, the
    broadest query ("task prio") went over 400 ms in 3 of 12 batches, and the
    previous engine never did.
  - On the server, both engines' statements for that query occasionally
    stall: 2 to 3 of 200 executions ran over 200 ms, up to 475 ms for the
    previous engine and 715 ms for the index. The index's extra round trip
    leaves about 40 ms less headroom for a stall. Its statement looks up each
    match in `documents` by ID (60,000 buffer hits, against the previous
    engine's 11,000). A hash join that reads `documents` once took 81 ms,
    touched 3,700 buffers, and never ran over 200 ms in 200 executions, but
    Postgres doesn't choose it (open question 4).
  - Long bodies on Neon: 10,000 documents of 400 to 200,000 characters, with
    "task prio" three times in each body, from the same distant client. The
    index built in 57 seconds. Over 90 searches per query class, p50 / p95 was
    151–265 / 182–318 ms for the index and 212–310 / 237–374 ms for the
    previous engine, which scans every body. Per batch of 30, "task prio" went
    over 400 ms in 2 of 3 batches on the previous engine and in none on the
    index. Server time for the main statement fell from 57–133 ms to 4–79 ms.
    The index matched 6,667 bodies, not 10,000: in a third of them the phrase
    is spliced into a word ("wiltask prio"), and bodies match from word starts.

Planned:

- lifecycle tests for share, unshare, visibility, cross-space moves,
  hide-from-search on a subtree, and inline database deletion, once audience
  tokens land;
- AND and negation across chunks, and phrases across chunk boundaries;
- cursor stability and engine switches;
- runs on the Postgres service container;
- latency from a function in the database's region.

## Decisions made in revision 2

- **Trigger installation:** core exports the trigger SQL for a registration.
  Apps add it as a named migration: Content through `runMigrations` in
  `server/plugins/db.ts`. The startup check catches a missing trigger.
- **Caller orgs:** `callerOrgIds` defaults to the active org only. Content opts
  into its existing multi-org search.

## Decisions made in revision 3

- **Change capture is a general feed, not a search queue.** Other core
  features record changes in separate ways today. One coalescing feed with a
  consumer per feature lets later consumers reuse the same triggers. Whether
  every write should go through one core data layer is a separate decision.
- **Search never wakes a sleeping database.** There is no in-process interval;
  processing piggybacks on searches, writes, and the existing recurring tick.
- **Strict read-your-writes with a fallback,** instead of answering from an
  index that's partly behind. A change that keeps failing also holds search
  on the fallback, rather than letting the index answer without it.
- **The version is fenced in the database,** in each statement a drain runs,
  rather than trusted from what each process last saw.
- **Core tokenizes in JavaScript,** with no Postgres text-search configuration,
  so results don't depend on the database's locale.
- **Titles and summaries match by substring; bodies by word prefix.**
- **The first slice leaves out** audience tokens, chunks, `ts_rank_cd`, and
  cursors. The app's own statement enforces access, and Content keeps exact
  totals and offset paging.

## Decisions made in revision 4

- **Hybrid over HyDE, reranking and enrichment,** from the bake-off. It adds
  one embedding call per new query and no model call per result.
- **On by default through Builder's gateway, with an organization off switch.**
  Off deletes the organization's vectors, and its members' private-page
  vectors, rather than hiding them.
- **Embeddings are another consumer of the change feed,** not a separate queue,
  so they reuse the triggers, leases and backoff the lexical index has.
- **Vectors are grouped by audience** (organization or owner), not by a page's
  sharing list, so a sharing change needs no new vectors. Exact access is
  checked again by the app's own statement.
- **The vector store is pluggable,** so PGlite and CI test the whole path with
  an in-memory store.

## Open questions

1. Is a 100 ms drain budget enough to keep p95 at or under 400 ms on Neon after
   an import leaves a large backlog? Correctness doesn't depend on it, since a
   backlog falls back to the previous search. Search with nothing pending is
   measured; a backlog isn't yet. Indexing 12,000 documents took 45 to 65
   seconds from a distant client, where each batch of 50 costs about six
   round trips.
2. Does the recurring-jobs tick keep Netlify-hosted databases from ever
   suspending? It runs every minute and touches the database. Measure first;
   search's sweep handler only adds work to ticks that already run.
3. Does `ts_rank_cd` improve the relevance eval over the title tiers alone?
4. Can a query that matches nearly every document read `documents` once
   without slowing selective ones? Postgres picks the join from how many
   matches it expects, and it can't estimate substring or prefix matches: it
   expected about 3,000 of 12,000 rows to match "task prio" when all did.
   Turning off nested loops per statement would need a transaction per search
   and would make selective queries scan every document the caller can see.
5. Should a change to core's tokenizing rebuild every app's index? A row's
   `content_hash` covers the app's version and the source text, not the
   tokenizer, so a row tokenized by an earlier core keeps its tokens, even
   through a rebuild, until its source changes or the app raises its version.
