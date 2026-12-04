---
record_type: "capability"
spec_version: 2
id: "content.view.scale"
name: "Large Collection performance"
user_promise: "Collections stay responsive and incrementally queryable well beyond a few hundred rows"
primary_user_job: "Find, change, and navigate a large authorized collection without waiting for every row to arrive or trusting an incomplete result as final."
kind: "surface"
state: "failing"
publicness: "public"
availability: "universal"
dependencies: ["content.view.query"]
related_features: ["content.feature.see-your-information-your-way"]
roadmap_boundary: "feature"
acceptance_summary: "Views use server-side typed queries, bounded windows and aggregates, indexes, explicit partial states, and measured interaction budgets for large authorized collections."
proof_requirements:
  [
    "Server-side filter, sort, pagination/window, index, cursor, and bounded-aggregate coverage",
    "Partial-result, mutation, refresh, access-change, and unavailable-source correctness tests",
    "Real-interface performance traces for representative large collections and renderer interactions",
  ]
evidence:
  [
    "../../../actions/content-database-lifecycle.db.test.ts",
    "../../../actions/content-database-list-read.db.test.ts",
    "../../../actions/get-page-open-read.db.test.ts",
    "../../../shared/database-query.test.ts",
    "../../../app/components/editor/database/DatabaseView.error-toasts.test.tsx",
    "../../../scripts/seed-perf-database.test.ts",
    "../../../scripts/bench-collections.test.ts",
  ]
superseded_by: null
last_reviewed: "2026-12-02"
---

# Large Collection performance

## Why this exists

A View that feels quick only while its collection is small has not yet earned the word
View. Scale must preserve both responsiveness and truthful result boundaries.

## Example workflow

An editor filters a large Collection, scrolls to another window, edits a visible record,
and refreshes after another editor changes the result. The interface identifies partial
loading and does not count unseen rows as if it had completed the query.

## Product contract

- Filtering, sorting, access evaluation, pagination, and aggregates execute against bounded typed results.
- Windows, cursors, counts, totals, and loading state state whether results are complete, partial, stale, or unavailable.
- Mutations reconcile with canonical results and do not silently retain a record that no longer matches.
- Performance work preserves renderer conformance, accessible navigation, and Action parity.

## Boundaries and non-goals

Query execution owns collection semantics. This Capability is not a client-side cache
excuse, a permission shortcut, or a promise of unbounded instant export.

## Acceptance stories

### Navigate a partial result honestly

Given a large authorized result, when a viewer opens and scrolls it, then they can
navigate incremental windows and distinguish loaded rows and totals from incomplete work.

### Reconcile a changing collection

Given a visible record changed to no longer match a filter, when the Action succeeds,
then the View removes or repositions it truthfully without stale duplicate rows.

## Current evidence

Large tables have improved a lot since the last review, but the promise still fails
outside the plain table path, so this Capability remains `failing`.

What the repository proves today:

- Tables read 100 rows at a time behind a "Load more rows" control that shows the
  loaded count against the total, so a partly loaded table says it is partial.
- Table search, filters, and sorts run on the server and return one 100-row page,
  except on fields from a secondary Source. The rows already on screen stay visible
  while a new sort or filter loads.
- Collection reads share property, source-field, and rollup reads, send each property
  definition once instead of with every row, and leave page bodies out of list rows.
- Opening a Collection's page reads its first 100 rows with the page itself.
- Table rows are memoized, so a live agent write or a filter change redraws only the
  rows whose data changed.
- A seeding script builds large test Collections, and a startup trace measures page
  loads on large workspaces.
- A benchmark script times six things people do with a Collection through the real
  interface: opening its table, opening a saved filtered and sorted view, sorting and
  filtering from a column header, clicking "Load more rows" five times, and editing a
  cell. It checks the results against budgets in `scripts/bench-collections.budgets.json`,
  and its compare mode runs main and a change side by side on one machine to say
  whether the change made any of them slower.

Measured in December 2026 with that benchmark, against a production build on 8-CPU
cloud machines, on seeded 1,000-, 4,000-, and 10,000-row Collections. Its open time
counts from the start of a fresh page load to the first drawn row, so unlike the
August runs below it includes loading the app. Across four readings:

- A 1,000-row table took 1.4 to 6 seconds to draw its first row, depending on the
  machine, against a 1-second budget. A saved filtered and sorted view opened no
  slower than the plain table, so most of that time is the page load, not the query.
- At 1,000 rows, a sort from the column header took 0.8 to 2.2 seconds to show its
  result and a filter 0.5 to 1.8 seconds, against 500 ms. The first paint after the
  click often came over a second later, against 100 ms.
- "Load more rows" froze the page. On one machine a 1,000-row click took 3 to 117
  seconds and a 4,000-row run never recovered. On another, every run at every size
  stayed frozen past the benchmark's 25-second limit. In the fourth reading, after a
  fix on main, 1,000-row clicks finished (median 1.1 seconds, 90th percentile 5.5),
  but every 4,000-row run froze, and at 10,000 rows four froze and one crashed the page.
- Editing a cell showed the new value in about 80 to 300 ms, against 100 ms. The fourth
  reading met the budget at 1,000 and 4,000 rows and missed it narrowly at 10,000.
- Adding a row costs more as a Collection grows: seeding slowed from 31 rows a second
  to 14.5 by the 10,000th row.

Earlier, one-off local runs in August 2026 on seeded Collections: a 5,000-row
table showed its first 100 rows in under 200 ms warm and re-sorted in under 300 ms
with its rows kept on screen; 584- and 1,000-row tables opened in about 210 ms. Those
runs used working budgets of first useful rows within 1 second warm or 2 seconds
cold, a sort within 500 ms warm or 1 second cold, and gesture feedback within 100 ms.
They are not a repeatable check, and hosted acceptance of that workload was not
completed.

What still fails:

- Table search, filters, and sorts read at most 5,000 rows and evaluate them in
  application code, not through indexed queries. On a larger Collection, the server
  rejects a filtered or sorted table read with an error naming the 5,000-row limit.
  The table briefly shows rows, then replaces them with a generic "Something went
  wrong" and a Retry button, which doesn't say why or what would help.
- Calendar and timeline Views, and any filtered or grouped View that is not a table,
  load up to 5,000 rows into the browser.
- No View windows its rendering: every loaded row is drawn, so each "Load more rows"
  adds to the drawn rows.
- Column calculations run in the browser over the rows loaded so far. On a partly
  loaded Collection they describe those rows, not the whole result.
- Every step the benchmark times misses its budget except the cell edit, which met it
  at 1,000 and 4,000 rows in the latest reading. The
  benchmark runs on demand on a cloud machine, not in CI, and the correctness tests
  in the proof plan don't run as a repeatable suite.

## Proof plan

1. Benchmark indexed filters, sorts, cursors, windows, and bounded aggregates at representative sizes.
2. Test partial, stale, access-changing, unavailable, and mutation-reconciliation states.
3. Capture real UI traces for initial load, navigation, edit, refresh, and accessible keyboard use.

## Open questions

The working budgets above came from one large-table workload. The benchmark uses them
for now: a first row within 1 second, a sort, filter, or load within 500 ms, an edit
within 100 ms, and the first paint after a click within 100 ms. Whether they become
this Capability's acceptance budgets, and which Collection sizes beyond 5,000 rows the
promise covers, still need agreement before a verified claim.
