# Design renderer heap ownership

The paired QA jobs run Chromium on isolated GitHub runners with the same 48-screen editing fixture and production build settings. Both four-round jobs completed all interactions. The control exceeded the zero visible-refresh budget once. The candidate passed the runtime gates.

| Four-round metric | Control | Obsolete-renderer cleanup |
| --- | ---: | ---: |
| Editor JS heap after forced GC, MB | 586.91 | 580.57 |
| Strongly reachable non-string shallow size, MB | 319.37 | 318.52 |
| Strongly reachable string shallow size, MB | 320.02 | 313.64 |
| Code Layer Projections / builds | 31 / 23 | 31 / 23 |
| Projected nodes / parsed elements | 109,156 / 133,000 | 109,156 / 133,000 |
| React fibers / Yjs documents | 17,738 / 22 | 17,736 / 22 |

The sampled high-retention projected node on the control had a shortest strong path through a canvas map entry and `renderScreenContent` at `use-editor-screen-rendering.tsx:1284`, then the selection callback’s closure. The product fix releases cached screen output whose renderer identity has been superseded. The lookup already required an exact renderer identity match. On the candidate, the sample re-rooted through live canvas and edit handlers. This fixes the obsolete closure’s lifetime. The four-round measurements leave the longer-session heap increase unexplained.

## How to interpret the reports

The V8 heap snapshot and binary tables remain on the runner. The offline script calculates immediate dominators on the reachable graph after removing weak references and synthetic ephemeron edges. For each non-string node it attributes its shallow bytes once to the nearest identified dominator in the source-projection, React, Yjs or DOM categories. Thus `exclusiveDominatorBytes` sums to `strongNonStringBytes`. The remaining unattributed strong bytes are labelled `shared or unclassified`. Conditional and unreachable nodes are tracked as a separate non-string total. Recognition uses fixed property signatures and runtime types. A shortest retaining path demonstrates reachability, not unique ownership.

Each `rows` entry also records shallow bytes, count, the largest single instance’s dominated non-string bytes, and a sanitized path to that instance. Those per-instance dominator peaks overlap and should not be added together. Site names come from the snapshot location table and generic local build source maps. The snapshot tracks native allocations as well as JavaScript objects, so its shallow-byte total and Chromium’s post-GC JS-heap counter measure different things.

The dominator algorithm was checked against brute-force node deletion on four cyclic synthetic graphs and against a V8 snapshot deliberately retaining 6,000 mock projection nodes.

- [Control and longer-session profiling jobs](https://github.com/BuilderIO/agent-native/actions/runs/46219945480)
- [Matched four-round candidate](https://github.com/BuilderIO/agent-native/actions/runs/46221478002)
- [Product fix and cache regression](https://github.com/BuilderIO/agent-native/pull/10085)

## Twelve-round active-editor allocation sample

The [twelve-round string capture](https://github.com/BuilderIO/agent-native/actions/runs/46217149144) finished the editing loop and wrote its allocation profile and script mapping. The heap snapshot did not finish within the 150-minute step limit. Its metadata could not be decoded. The available [allocation comparison](./active-allocation-comparison.json) covers 322.90 MB sampled at four rounds and 653.00 MB at twelve. Stacks containing a code-layer frame totaled 90.39 MB and 259.71 MB respectively among the top 100 stacks. Stacks containing the shared action fetch totaled 31.04 MB and 108.18 MB. These two comparisons describe allocation origin, not ownership. The JSON also gives a disjoint breakdown by the first recognized family within each top stack.

## Dashboard six minutes after editor teardown

Two isolated runners opened the same 48-screen fixture. One opened and immediately left the board. The other completed eight edit rounds before leaving. Both returned to the dashboard in the same JavaScript context and waited six minutes before forced GC and V8 heap capture. Both had zero visible Design screens or preview frames and six editor-renderer documents.

| Metric | Zero edits | Eight rounds | Difference |
| --- | ---: | ---: | ---: |
| Chromium editor heap, MB | 114.63 | 396.17 | +281.54 |
| Strongly reachable strings, MB | 48.03 | 202.09 | +154.06 |
| Strongly reachable non-strings, MB | 122.22 | 244.08 | +121.87 |
| Conditional/unreachable non-strings, MB | 2.11 | 29.46 | +27.35 |
| Parsed elements | 37,390 | 141,894 | +104,504 |
| Code Layer nodes | 5,143 | 64,854 | +59,711 |
| Projection objects / cached builds | 7 / 7 | 22 / 23 | +15 / +16 |
| Non-string bytes dominated by parsed elements, MB | 11.57 | 42.42 | +30.84 |
| Non-string bytes dominated by projected nodes, MB | 2.95 | 28.46 | +25.52 |
| Non-string bytes dominated by React fibers, MB | 1.06 | 1.07 | +0.02 |
| Non-string bytes dominated by browser documents, MB | 19.31 | 18.69 | −0.62 |
| Shared or unclassified non-strings, MB | 81.97 | 145.03 | +63.05 |

The two representative maximum-retention projection/parse paths run from the worker callback through module contexts and strong Maps. The largest individual Map dominates 9.70 MB in the zero-edit run and 43.08 MB in the edited run. Document counts and React-fiber ownership changed little. Neither dashboard snapshot contains a strongly reachable object matching the Yjs signatures. The snapshot also counts external string backing as native non-string data; its shallow growth was 27.90 MB. The reachability and renderer counters measure different memory domains.

[Zero-edit report](./dashboard-0/object-owners.json) · [Edited report](./dashboard-8/object-owners.json) · [Zero-edit run](https://github.com/BuilderIO/agent-native/actions/runs/46230525817) · [Eight-round run](https://github.com/BuilderIO/agent-native/actions/runs/46229109327)

The initial zero-edit report failed during source-map decoration. Its isolated repeat accounts for 3,757,456 directly mapped and 118,458,491 unmapped non-string bytes. The compressed intermediate and location map in dashboard-0 reproduce its report using the [offline decorator](https://github.com/BuilderIO/agent-native/blob/8d34a3eab1/templates/design/scripts/decorate-object-owners.ts) with the --replay flag after decompressing both files. The original eight-round report succeeded using the earlier analyzer. It traced safe source sites on representative paths and did not calculate direct-byte source coverage. The [real V8 regression](https://github.com/BuilderIO/agent-native/blob/8d34a3eab1/.github/qa-evidence/dashboard-ownership/check-v8-reporter.py) exercises valid, empty and malformed source maps and offline replay.

Both twelve-round, active-editor attempts reached the 150-minute runtime step limit. No usable full twelve-round graph was produced. Only the allocation profile and script map from the string capture provide twelve-round attribution.

## Last-editor cache release and reopen cost

A fresh pair of runners completed eight edit rounds and then left and reopened the 48-screen board four times in the same window. Each reopening found the Move tool, visible screen card, and an attached preview iframe. Each then selected the Dashboard 2 layer row and verified that the live heading had settled. Both arms completed every edit and reopen. The two active-session end-of-run gates remained above their 600 MB editor / 700 MB total thresholds in both arms.

| Post-GC editor heap, MB | Control | Release |
| --- | ---: | ---: |
| Edited board | 712.01 | 709.38 |
| Dashboard immediately after unmount | 596.83 | 515.26 |
| Dashboard after six idle minutes | 396.16 | 246.44 |
| Board after first reopen | 413.15 | 274.90 |
| Board after fourth reopen | 422.44 | 284.87 |

Last-editor release reduced the six-minute dashboard measurement by 149.71 MB. The median over four reopens was 1,379 / 1,280 ms for click to tool and visible card (control / release), 2,449 / 2,167 ms to attached preview iframe, and 6,937 / 6,750 ms for a separate focus command to reach a settled visible heading. First-cycle focus was 7,642 / 7,838 ms. One runner per arm and substantial per-cycle variation limit the latency comparison. Iframe attachment precedes painted pixels.

[Exact cache release comparison](./cache-release-comparison.json) · [Paired production builds and browser workload](https://github.com/BuilderIO/agent-native/actions/runs/46231357379) · [Resolved #10076 integration](https://github.com/BuilderIO/agent-native/commit/6c8903a192953fc5fc8cadd315eea34421b6e8a7)

Earlier allocation sampling began on the cold dashboard for zero edits and before the third round for eight edits. The matched dashboard heap snapshots above both use the six-minute post-unmount phase.

## Active-session workload controls

The matched twelve-round jobs used the same integrated product code and 48-screen fixture. The two controls varied which gestures the workload performed. All three arms completed all rounds with zero failed steps and zero visible preview refreshes.

| Twelve-round workload | Editor JS heap after GC, MB | All renderer JS heap after GC, MB | Editor heap growth per measured round, MB |
| --- | ---: | ---: | ---: |
| Navigation and selection | 457.09 | 493.67 | 4.28 |
| Navigation and selection, plus text and color edits with undo | 593.95 | 630.34 | 15.66 |
| All of the above, plus screen duplicate and undo | 763.12 | 804.18 | 29.05 |

[Full browser workload](https://github.com/BuilderIO/agent-native/actions/runs/46232600616) · [Reduced workload controls](https://github.com/BuilderIO/agent-native/actions/runs/46235169085)

A separate eight-round profiling pair isolated screen duplicate and undo. Final editor heap was 672.52 MB with duplicate and 543.26 MB without it. Of the 167.6 MB in sampled allocations still present at capture and attributed to the duplicate window, allocation stacks first reached mapped application code in `code-layer.ts` for 83.0 MB, `source-workspace.ts` for 28.6 MB, and `memoize-by-content.ts` for 13.7 MB. Navigation-window samples totaled 397.9 MB with duplicate and 395.9 MB without it. These samples locate allocation sites. A retainer graph would be needed to establish why they remain reachable. The pair isolates duplicate and undo as an additional source of growth, and the twelve-round controls show substantial growth from text and color editing even without duplication. [Eight-round profiles and source maps](https://github.com/BuilderIO/agent-native/actions/runs/46295696250)

## Source text in editor history and action caches

The same instrumented product build ran the 48-screen workload with and without screen duplicate and undo. Each arm completed eight rounds without a failed step or visible preview refresh. Editor heap after GC was 543.86 MB without duplication and 668.31 MB with it. Total renderer heap was 576.53 MB and 707.65 MB, respectively. Both heap figures for the full workload exceeded their budgets.

| End-of-round-eight payload | Without duplicate | With duplicate and undo |
| --- | ---: | ---: |
| Active query keys and data | 15,675 | 17,303 |
| Inactive query keys and data | 4,032,879 | 6,161,547 |
| Mutation variables | 150 | 763,598 |
| Mutation results | 294 | 763,874 |
| File history | 0 | 763,148 |
| Content history | 2,404,579 | 0 |

Payload counts sum the lengths of strings reachable through enumerable values in each category, in UTF-16 code units. Shared objects count once within a category. Results describe text volume and do not include object overhead, backing storage for slices, Maps, or DOM state. Across the run that duplicated screens, file history and mutation results both stayed at the round-one counts in the table. Inactive query data peaked at 8.97 million code units in round three, then fell to 6.16 million while editor heap continued to increase. These measurements limit how much of the growing editor heap can be explained by additional text in these directly measured containers. The retaining paths for the remaining growth are unresolved.

[Paired browser run and per-round artifacts](https://github.com/BuilderIO/agent-native/actions/runs/46372313311) · [Instrumentation](https://github.com/BuilderIO/agent-native/commit/c186339c872128f0951696482acc430728f04663)

## Releasing parse and projection entries while the editor stays open

A one-off release after eight rounds dropped the post-GC editor reading from 651.54 MB to 625.10 MB after releasing inactive projections, then to 593.81 MB after releasing inactive parses. It shows that the caches held reclaimable data at that checkpoint. [One-off release run](https://github.com/BuilderIO/agent-native/actions/runs/46303043354)

A paired experiment pruned old projection revisions and parse entries after every round. Both arms finished all eight rounds and revisited three screens, with zero failed steps and zero visible preview refreshes. Repeated pruning ended with 14 cached builds and 51,956 parsed elements, compared with 21 builds and 84,725 elements in the control. Despite the smaller caches, final editor heap moved from 624.93 MB to 621.34 MB, still above the 600 MB budget. After the revisit, it was 599.05 MB versus 597.37 MB. The immediate release and repeated-pruning results came from separate hosted sessions. Together they show that dropping these cache entries can reclaim memory at a checkpoint, with little sustained reduction in this tested workload. [Repeated-pruning run](https://github.com/BuilderIO/agent-native/actions/runs/46317238923)

## Releasing HTML-keyed caches after editing

The instrumented production build completed all eight rounds of the 48-screen duplicate-and-undo workload. No step failed and no visible preview refreshed during the workload. It ended above both renderer budgets. The diagnostic then sampled after forced GC during idle and after clearing ten HTML-keyed memo caches in the editor page.

| Checkpoint | Editor JS heap, MB | All renderer JS heap, MB |
| --- | ---: | ---: |
| Initial idle | 668.03 | 702.83 |
| Second idle | 668.12 | 702.91 |
| After cache clear | 595.18 | 629.97 |
| After settling | 595.24 | 630.03 |

At the second idle checkpoint the caches held 158 entries with 131.72 million UTF-16 code units across keys. That sum counts each cache separately, including any shared source keys. The settled checkpoint recorded zero entries. Editor heap fell by 72.94 MB after the clear. The rendered workload finished before the clear and no subsequent editing was performed. This is a one-session intervention that identifies reclaimable memory. It leaves performance and correctness after practical cache eviction to verify. [Browser run and raw checkpoints](https://github.com/BuilderIO/agent-native/actions/runs/46376453325) · [Diagnostic implementation](https://github.com/BuilderIO/agent-native/commit/52ad80a54a98d94ad207107dc8d39ac9f6ee050a)

## Lower HTML memo ceilings during active editing

Two hosted Chromium runners ran the same production build settings and eight-round, 48-screen workload. The candidate gave each HTML-keyed memo a 12 million code-unit limit, down from 24 million. It kept the existing exception for a single oversized entry and did not change the HTML-integrity cache's separate limit. Both runs completed all edits and selected all three revisited screens.

| Measurement | Control | Lower ceiling |
| --- | ---: | ---: |
| Editor heap after round eight and GC, MB | 671.02 | 623.30 |
| Total renderer heap after round eight and GC, MB | 704.94 | 658.92 |
| Memo entries after round eight | 161 | 102 |
| Sum of memo key lengths after round eight, M code units | 132.22 | 72.88 |
| Eight-round workload duration, s | 746.58 | 830.65 |
| Three-screen revisit and return to overview, s | 26.10 | 29.25 |
| Editor heap after revisit and GC, MB | 645.62 | 607.37 |
| Visible preview refreshes during the workload | 0 | 1 |

The candidate cut final editor heap by 47.72 MB and met the aggregate renderer budget. Its editor heap still exceeded the 600 MB budget, and Settings 3 briefly became a placeholder during a visit. The candidate took 84.07 seconds longer to complete the workload on its runner. With one session per build, absolute timings include runner variation. The lower ceiling is a QA experiment. It fails the editor heap and visible-refresh criteria. [Paired run and artifacts](https://github.com/BuilderIO/agent-native/actions/runs/46380130705) · [Candidate job](https://github.com/BuilderIO/agent-native/actions/runs/46380130705/job/141716986382)

## Selective cache limits with warm previews

This paired run kept the two preview-worker memo ceilings at 24 million code units and lowered the other memo ceilings to 8 million. The control kept the 24 million ceiling in each memo. Both builds completed all eight rounds of the 48-screen workload and all three revisits, with no failed steps and zero visible preview refreshes during the workload.

| Measurement | Control | Selective ceilings |
| --- | ---: | ---: |
| Editor heap after round eight and GC, MB | 669.98 | 613.44 |
| Total renderer heap after round eight and GC, MB | 705.82 | 648.47 |
| Memo entries after round eight | 158 | 115 |
| Sum of memo key lengths after round eight, M code units | 131.69 | 80.23 |
| Eight-round workload duration, s | 899.24 | 912.88 |
| Three-screen revisit and return to overview, s | 32.67 | 32.94 |
| Editor heap after revisit and GC, MB | 644.65 | 591.68 |

The candidate retained 65 entries in the two larger preview memos and 50 entries in the smaller memos. It reduced final editor heap by 56.55 MB and met the aggregate renderer budget. The editor finished 13.44 MB above its 600 MB limit. The timing comparison uses one session per build on separate hosted runners. The smaller global ceiling from the preceding experiment produced one visible refresh. This selective pair recorded zero in either build, with more repetitions needed to estimate refresh frequency. [Paired run and artifacts](https://github.com/BuilderIO/agent-native/actions/runs/46384512680)

### 8 million versus 4 million code units

Both production builds completed eight rounds on the same 48-screen fixture, including edits, screen duplication and undo, and three focused revisits. Each ran once on a separate hosted Chromium runner from base `31584d790d`. The two preview-worker memo limits stayed at 24 million code units in both builds.

| Measurement | 8 million | 4 million |
| --- | ---: | ---: |
| Editor heap after eight active rounds | 608.80 MB | 605.85 MB |
| Total heap after eight active rounds | 642.69 MB | 641.00 MB |
| Editor heap after revisits | 596.36 MB | 576.43 MB |
| Visible preview replacements with placeholders during the workload | 0 | 0 |
| Workload elapsed | 904.32 s | 888.56 s |
| Revisit elapsed | 33.42 s | 31.57 s |
| Worst frame in focused revisits | 722.5 ms | 930.6 ms |

Both builds exceeded the 600 MB active editor budget and stayed below the 700 MB aggregate budget. Halving the non-preview cache limit saved 2.95 MB of active editor heap in this run. The separate runners and single sample per build limit timing comparisons. Keep the 8-million limit in PR #10177 while investigating the remaining active heap.

[Workflow](https://github.com/BuilderIO/agent-native/actions/runs/46388772013) · [8-million artifact](https://github.com/BuilderIO/agent-native/actions/runs/46388772013/artifacts/15365546344) · [4-million artifact](https://github.com/BuilderIO/agent-native/actions/runs/46388772013/artifacts/15365146398)

#### Matched round-three and round-eight counters

The 8-million build gained 130.59 MB of editor heap from round three to round eight after forced collection. The 4-million build gained 132.74 MB over the same interval. In both builds the two checkpoints each had seven editor documents, 57,606 DOM nodes, and 8,607 cached style declarations. The projection cache held 90,168 versus 90,928 nodes and the HTML parse cache held 84,260 versus 84,725 elements. HTML-keyed memo keys totaled 80.20 versus 80.22 million UTF-16 code units at 8 million, and 69.26 versus 68.69 million at 4 million. These counts describe what the harness could enumerate. Equal counts allow different object sizes and retaining paths, and they do not account for every live object.

Two follow-up runs test whether parsed CSS and shared style records account for reclaimable heap in the open editor, and whether the preview revision change in PR #10146 brings the 8-million build under the 600 MB ceiling when both optimizations run together. [Style cache release](https://github.com/BuilderIO/agent-native/actions/runs/46393248830) · [Combined optimization](https://github.com/BuilderIO/agent-native/actions/runs/46394095900)

## Layer density at equal HTML size

A Node 24.22.3 diagnostic based on `e9152a9c0d` built eight different 300,000-character ASCII documents per fresh process. Sparse documents put the payload in one text node. Dense documents repeated simple sibling rectangles under the body. The sparse and dense builds each charged 2.42 million units to the projection cache and 2.40 million to the parse cache. The dense fixture held 60,000 projected nodes and 60,000 parsed elements. The sparse fixture held 24 of each. After forced GC, clearing both caches reclaimed 102.60–102.78 MB in the two dense processes and 2.15 MB in the two sparse processes.

A local candidate charged each cache the larger of source length or 256 units per parsed element. It retained six of eight dense documents, lowering measured heap growth after projection from 117.60–117.95 MB to 89.78–90.03 MB over two fresh processes per build. The latest three screens were still quick to revisit. Revisiting all eight in order now took 755–808 ms, compared with under 1 ms when all eight stayed cached. The node counts, projection IDs and final node IDs matched during both revisit sequences. The sparse fixture still kept all eight builds and about 2.8 MB of heap growth. Keep the current eviction behavior while looking for a way to reduce representation size without losing warm projections. The figures describe isolated Code Layer execution in Node.

A separate fix removes repeated sibling counting for HTML fragments with many top-level elements. In a fresh-process comparison on main revision `2a05357ac1`, two 12,000-root runs took 761–936 ms before the change and 253–318 ms after it. Two 2,048-root runs took 104–144 ms before and 71–102 ms after. The complete serialized projection matched by SHA-256 at both sizes, and 469 Code Layer and selector tests passed. [PR #10180](https://github.com/BuilderIO/agent-native/pull/10180)

## Releasing style caches in the open editor

The 8-million cache configuration finished eight editing rounds on the 48-screen fixture, with zero failed steps and no visible preview replacements. It ended at 609.10 MB editor heap and 647.27 MB across the measured renderer isolates. The editor and canvas stayed mounted.

| Checkpoint | Editor heap after GC | Parsed style entries | Shared style tokens | Inline token lists | Capability lists |
| --- | ---: | ---: | ---: | ---: | ---: |
| First idle | 609.07 MB | 8,607 | 10,890 | 8,607 | 3 |
| Second idle | 609.11 MB | 8,607 | 10,890 | 8,607 | 3 |
| After clearing parsed style declarations | 605.15 MB | 0 | 10,890 | 8,607 | 3 |
| After clearing the three shared pools | 604.25 MB | 0 | 0 | 0 | 0 |

The diagnostic reclaimed 4.86 MB in this session, with 7 editor documents and 29 renderer documents at each checkpoint. Subsequent visits to three screens succeeded, and editor heap after those visits was 591.20 MB. Clearing these caches left active heap above the 600 MB gate. The single sequential experiment measures what became reclaimable, with live projections still referenced. [Workflow](https://github.com/BuilderIO/agent-native/actions/runs/46393248830) · [Raw checkpoints and revisit](https://github.com/BuilderIO/agent-native/actions/runs/46393248830/artifacts/15365952406)

## Combining the cache limit and preview revision

Both builds use 8 million code units per non-preview memo and 24 million for each of the two preview worker memos. The candidate adds the product diff from PR #10146 at `68932333b6`, applied before workspace dependency setup. Both production builds completed eight rounds on the same 48-screen fixture and the three focused revisits. Each ran once on a separate hosted Chromium runner. Neither build recorded preview replacements with placeholders during the eight-round workload.

| Measurement | 8-million cache limit | With preview revision change |
| --- | ---: | ---: |
| Editor heap after load | 137.94 MB | 133.70 MB |
| Editor heap after eight active rounds | 611.74 MB | 606.50 MB |
| Aggregate renderer heap after eight active rounds | 645.30 MB | 646.01 MB |
| Editor heap after revisits | 599.12 MB | 593.88 MB |
| Workload elapsed | 754.25 s | 755.04 s |
| Revisit elapsed | 28.14 s | 26.88 s |
| Worst frame in focused revisits | 613.0 ms | 603.7 ms |

The candidate reduced active editor heap by 5.25 MB in this pair and remained 6.50 MB above the 600 MB editor gate. Both passed the 700 MB aggregate gate. The timing samples have one runner per build. The forced-GC style cache release above ran separately. Its savings cannot be added to this pair to claim a pass. [Workflow](https://github.com/BuilderIO/agent-native/actions/runs/46394095900) · [Control artifact](https://github.com/BuilderIO/agent-native/actions/runs/46394095900/artifacts/15367846834) · [Candidate artifact](https://github.com/BuilderIO/agent-native/actions/runs/46394095900/artifacts/15368650598)

## Sharing records within warm projections

The candidate shares empty child and class arrays and reuses projected inline-style records while their cached declarations are alive. It keeps the same projection and parse cache limits. Two synthetic Node 24.22.3 fixtures each used eight documents with 6,000 stable-ID sibling layers per document. One used the same inline style on each layer. The other used 1,200 different width declarations and a shared class. Each configuration ran in a fresh process in control, candidate, candidate, control order.

| Fixture | Control retained heap | Candidate retained heap | Control cold projection | Candidate cold projection |
| --- | ---: | ---: | ---: | ---: |
| Repeated style | 101.38–101.48 MB | 93.98–94.03 MB | 1.28–1.33 s | 0.83–1.16 s |
| 1,200 style declarations | 124.59–124.72 MB | 118.85–119.15 MB | 1.16–1.24 s | 1.26–1.32 s |

Each heap figure is the increase from before projection to after forced GC. Visiting all eight warm projections took under 1 ms in every process. Each build produced the same SHA-256 of all eight serialized projections for its fixture. The candidate also passed 469 existing Code Layer and selector tests, including mixed-edit and structural fuzz cases. These runs measure isolated projection. The full browser experiment uses the 8-million cache limit and the preview revision change in both builds. [Browser comparison](https://github.com/BuilderIO/agent-native/actions/runs/46398022379) · [Candidate patch](https://github.com/BuilderIO/agent-native/blob/81b8958d750d50640b6ff9a4ec1765fdb2d14fd6/.github/qa-evidence/design-memory/projection-records.patch)

## Parser PR browser checkpoint

The runtime gate on PR #10180 head `953b12dab7` completed four rounds in Chromium 153 with no failed step or preview replacement. Editor heap ended at 581.35 MB and aggregate renderer heap at 618.34 MB. The workload passed the configured 600 MB and 700 MB gates. This run verifies the parser PR on the standard four-round workload. The paired eight-round experiments above cover a longer workload and use different builds. [Browser job](https://github.com/BuilderIO/agent-native/actions/runs/46396168757/job/141770605867) · [Raw gate results](https://github.com/BuilderIO/agent-native/actions/runs/46396168757/artifacts/15368237575)

## Shared projection records in the 48-screen browser workload

Both production builds used the preview revision change and identical cache limits. They completed all eight rounds and three focused revisits, with no failed step or visible preview replacement during the workload.

| Measurement | Control | Shared projection records |
| --- | ---: | ---: |
| Editor heap after load | 133.76 MB | 133.16 MB |
| Editor heap after eight rounds | 612.51 MB | 597.85 MB |
| Aggregate renderer heap after eight rounds | 647.08 MB | 637.09 MB |
| Editor heap after revisits | 594.38 MB | 580.90 MB |
| Workload time | 740.04 s | 891.97 s |
| Revisit time | 27.04 s | 33.71 s |
| Worst frame in focused revisits | 596.6 ms | 918.7 ms |

The candidate reduced active editor heap by 14.66 MB and passed the 600 MB editor and 700 MB aggregate gates in its run. Each build ran once on a separate hosted Chromium runner. The longer times on the candidate runner require a controlled repeat. Each of two new runners will execute both builds, with the order reversed on the second runner. [Browser comparison](https://github.com/BuilderIO/agent-native/actions/runs/46398022379) · [Control artifact](https://github.com/BuilderIO/agent-native/actions/runs/46398022379/artifacts/15368974809) · [Candidate artifact](https://github.com/BuilderIO/agent-native/actions/runs/46398022379/artifacts/15370775350) · [Matched repeat](https://github.com/BuilderIO/agent-native/actions/runs/46401917053)

## Attributing slow frames on the dense board

A separate two-round Chromium trace with the 8-million cache limit and preview revision change recorded the long-animation-frame phases for visits and duplicate and undo. Both editing rounds and all three revisits finished. The trace did not run enough rounds to compute the standard post-warm-up heap growth gate.

| Step | Slowest long frame | Longest attributed handler | Rendering phase | Style and layout |
| --- | ---: | ---: | ---: | ---: |
| Screen visits | 2,492.4 ms | Window keydown, 2,464.3 ms | 3.2 ms | 0.4 ms |
| Screen duplicate and undo | 1,227.1 ms | Timeout callback, 1,201.3 ms | 7.6 ms | 2.6 ms |
| Zoom cycle | 630.4 ms | Body keydown, 588.7 ms | 6.1 ms | 0.3 ms |

These are Chromium main-thread frame and script timings in a hosted session. They show where the browser attributed the delay within each frame. The trace does not identify the underlying work inside a handler or measure presentation on a physical display. [Raw frame attribution](https://github.com/BuilderIO/agent-native/actions/runs/46399020121/artifacts/15369129319)

A build-only follow-up resolved two positions in a chunk whose hashed filename matched the trace. The body keyboard and document pointer/click callbacks share the React DOM event dispatch entry at line 15,263. The attributed MessagePort callback maps to React Scheduler at line 121. The rebuild did not produce matching chunks for the longest window keydown or the duplicate timeout and promise callbacks. That leaves three positions unresolved and the app work inside the React entries unattributed. The follow-up kept generated maps outside public build directories and uploaded only the location results. [Source mapping results](https://github.com/BuilderIO/agent-native/actions/runs/46402087348/artifacts/15370381458)

## Bounds for large selections

The frame-group calculation threw a JavaScript argument-limit error on a 150,000-rectangle fixture. A running minimum and maximum returned the exact expected bounds. Direct comparisons returned identical coordinates for 0, 48, 2,048 and 20,000 inputs. The new regression failed with `RangeError` on the original implementation. All 171 canvas-math and overview-camera tests passed with the fix. This isolates the bounds calculation. It does not explain the long navigation frame above. [PR #10182](https://github.com/BuilderIO/agent-native/pull/10182)

## Sampled work during Zoom to selection

The production Chromium workload completed three rounds with no failed step or preview replacement. Eight profiles started immediately before pressing Shift+2 on the selected screen and ran through the following 2.5-second settle interval. The run resolved 88 bundle source maps. Across the eight windows, the longest observed frames ranged from 645 to 2,294 ms.

In the longest window, for Absolute 1, the profiler assigned about 972 ms of samples to garbage collection and 276 ms to two parse5 tokenizer sites. One 102 ms tokenizer stack ran through native shader runtime inspection. In the first Dashboard 2 window, 183 ms of samples were attributed to parsing HTML to check canonical source node IDs in file preparation. React DOM insertion and native selector queries appeared in several other windows. Unattributed `(program)` samples ranged from 1.38 to 2.86 seconds per window. None of these totals assigns all work inside a single slow frame.

The samples identify full-document runtime inspection and source preparation as concrete paths to measure. They do not isolate the scheduling or native browser work behind the unexplained samples. The fixture and timings are from one hosted browser. Physical display pacing remains unmeasured. [Profile workflow](https://github.com/BuilderIO/agent-native/actions/runs/46403023934) · [Mapped stacks](https://github.com/BuilderIO/agent-native/actions/runs/46403023934/artifacts/15370154641)

## Shader runtime inspection

An isolated test counted calls to the real parse5 parser on a 2.47-million-character screen containing the generated native runtime. Two verifications of the original document made one full parse. Two more verifications after inserting only a preview revision meta tag made a second full parse. Repeated verification of either exact string hit the memo. This proves that adding the revision marker before verification changes the cache key even when the shader script is byte-identical. It does not measure how often both forms reach the same editor session.

A local candidate retained parse5 source locations on script, HTML and body elements. It used the existing parser and the same checks for script markers, versions and generated bodies. In four fresh Node processes run control, candidate, candidate, control, ten dense documents per process produced control medians of 228 and 349 ms and candidate medians of 188 and 204 ms for runtime verification. All four runs produced the same output hash. The candidate preserved ignored template contents and rejected an active script with an unrecognized body. A single-runner browser comparison measures whether this change helps Zoom to selection. [Matched browser profile](https://github.com/BuilderIO/agent-native/actions/runs/46406629411)

The same investigation found a stack overflow in the recursive runtime tree walk at 12,000 nested elements. An explicit traversal stack verifies and removes the same generated runtime in that fixture. The regression failed with `RangeError` on the original code. All 13 shader-fill tests passed, including the test that rejects a marked script with unrecognized content. [PR #10183](https://github.com/BuilderIO/agent-native/pull/10183)

## Matched memory and timing on two runners

Two hosted Chromium runners each built and ran the control and shared-record candidate. The first ran the control before the candidate. The second ran them in reverse. Builds used the same 48-screen fixture, preview revision change and cache limits. All four sessions completed eight rounds and three focused revisits. Each recorded zero failed steps and no visible preview replacements during the workload.

| Measurement | Runner 1 control | Runner 1 candidate | Runner 2 control | Runner 2 candidate |
| --- | ---: | ---: | ---: | ---: |
| Active editor heap | 611.09 MB | 603.37 MB | 609.31 MB | 598.26 MB |
| Aggregate renderer heap | 648.61 MB | 640.43 MB | 648.03 MB | 636.29 MB |
| Workload time | 749.65 s | 760.26 s | 893.57 s | 906.59 s |
| Time for the focused revisits | 27.97 s | 27.83 s | 32.23 s | 32.79 s |
| Worst long frame during screen visits | 2,195.8 ms | 2,149.1 ms | 2,683.2 ms | 2,613.6 ms |

The candidate reduced active heap by 7.73 and 11.05 MB within the matched pairs. It passed the 600 MB editor gate on one runner. The earlier separate-run result of 597.85 MB supplies a second pass in three candidate sessions. The candidate took 1.4–1.5% longer for the full workload in the two matched pairs. Focused revisits moved by −0.14 s and +0.56 s. Both builds passed the aggregate heap gate in both pairs. These are two runner pairs with one sample per build on each runner. [Workflow](https://github.com/BuilderIO/agent-native/actions/runs/46401917053) · [Control-first artifacts](https://github.com/BuilderIO/agent-native/actions/runs/46401917053/artifacts/15372477115) · [Candidate-first artifacts](https://github.com/BuilderIO/agent-native/actions/runs/46401917053/artifacts/15373197751)

## Runtime script location browser comparison

The source-location candidate and control ran consecutive production builds on one hosted Chromium runner. Each completed three rounds on the 48-screen board, followed by three focused revisits, with no failed steps or reported preview replacements. Eight Zoom to selection windows were CPU-profiled in each build.

| Measurement | Control | Reduced source locations |
| --- | ---: | ---: |
| Workload elapsed | 244.87 s | 243.93 s |
| Editor heap after three rounds | 462.00 MB | 478.88 MB |
| Aggregate renderer heap | 497.12 MB | 515.77 MB |
| Median of the longest frames in eight profiled shortcut windows | 772.5 ms | 787.3 ms |
| Focused revisit elapsed | 22.95 s | 22.42 s |

The local parser microbenchmark showed a speedup that did not carry over to the full editor. The candidate retained 16.88 MB more editor heap in this pair and did not improve the measured shortcut metric. Both passed the three-round gates. One sample per build and fixed order limit causal claims. The source-location change stays on the QA branch. [Workflow](https://github.com/BuilderIO/agent-native/actions/runs/46406629411) · [Raw results and sampled stacks](https://github.com/BuilderIO/agent-native/actions/runs/46406629411/artifacts/15372119010)

## Unicode offsets in shader runtime insertion

The native and legacy runtime insertion helpers used a closing-tag offset from a lowercased copy of the document. Unicode text can expand during that conversion. For example, the one-code-unit capital dotted I becomes two code units on lowercasing. The resulting offset went into the closing tag in the original document. Both new regressions reproduced the error. The fix searches the original document case-insensitively and shares the insertion path. It preserves the existing last-body preference, HTML fallback and fragment append behavior. All 41 shader and preview tests passed with regenerated runtime code. [PR #10187](https://github.com/BuilderIO/agent-native/pull/10187)

### Chromium HTML structure

Chromium 156 parsed generated HTML from the original code and each shader fix, with bridge and worker code regenerated for each tested source revision. In the Unicode fixture, the original native and legacy paths left a visible `/BODY>` text node after the generated script. On PR #10187 head `e4a8229dd5`, each output contained exactly one marked script as the last body element, the original text, and no stray closing-tag text.

On PR #10183 head `ac38cc524b`, checking the already generated runtime in a 12,000-level fixture succeeded and returned the input byte for byte. The original verifier threw a stack overflow on that input. Chromium found one runtime marker and the original leaf text, and the fixed removal path preserved the authored markup apart from the insertion newline. These are browser DOM-structure checks. The inert document parser does not execute the shader or verify GPU rendering.

## Scan tag names in the original HTML

The shared markup insertion helper now starts its tag-name match at the current index. This avoids building a suffix string for every tag while scanning for the insertion point. A deterministic local check compared byte-for-byte output for 2,000 head and body insertions, including mixed-case tags, malformed markup, Unicode, comments and raw-text elements. All three existing insertion tests passed. Two isolated samples of 100 body insertions into a dense 972 KB fixture took 0.78–1.02 seconds before and 0.70–1.00 seconds after. These timings cover the insertion helper. [PR #10188](https://github.com/BuilderIO/agent-native/pull/10188)

## Layer-record PR browser gate

On PR #10185 head `8082db537f`, Chromium 153 completed the standard four-round runtime workload with no failed step or visible preview replacement. It passed at 576.52 MB editor heap and 613.79 MB aggregate renderer heap. The slowest frame recorded during screen visits was 2,134.1 ms. This is a single exact-head check on the short CI workload. The earlier paired eight-round results remain the evidence for a longer session. [Browser job](https://github.com/BuilderIO/agent-native/actions/runs/46412644606/job/141827364464) · [Raw gate results](https://github.com/BuilderIO/agent-native/actions/runs/46412644606/artifacts/15376435433)

## Renderer trace during 48-screen navigation

A production-bundle Chromium trace recorded user timing marks and the main renderer's timeline events for the first three visits in the fixed 48-screen workload. The wider trace exceeded its 128 MiB collection limit before it could emit data. The follow-up restricted the categories to user timing, timeline and V8 events and collected 25.8 MB and 109,218 events. It completed three workload rounds, with zero failed steps and visible preview refreshes. The post-collection editor and aggregate heaps were 477.2 and 516.1 MB. The browser reported a worst visit animation frame of 2,865.8 ms.

| Screen visited | Layer-row click dispatch | Shift+2 keydown dispatch |
| --- | ---: | ---: |
| Nested 2 | 734.9 ms | 57.6 ms |
| Absolute 1 | 167.0 ms | 2,737.3 ms |
| Kanban 3 | 90.3 ms | 57.1 ms |

In the slowest keydown dispatch, the renderer showed a nested V8 callback lasting 2,736.6 ms. The longest recorded nested HTML parse was 86.9 ms and the longest minor collection was 68.2 ms. A 113.6 ms style update started after the dispatch. The selection phases showed independent stalls, including a separate 805.3 ms JavaScript callback after the click for Kanban 3. The intervals are bounded by tracing marks at the automation call sites. Durations of nested events overlap. The compact capture identifies which steps blocked the browser but it does not resolve the source stack of the longest callback or measure physical presentation. [Run](https://github.com/BuilderIO/agent-native/actions/runs/46417571922) · [Trace summary](https://github.com/BuilderIO/agent-native/actions/runs/46417571922/artifacts/15378800506)

### Fit handler and camera effect timing

A second hosted run added trace markers around the overview fit handler and the canvas camera effect. It completed all three workload rounds with zero failed steps and zero visible preview refreshes. The browser recorded a 1,793.6 ms worst visit frame.

| Screen | Shift+2 keydown dispatch | Fit handler | Handler return to camera effect | Camera effect |
| --- | ---: | ---: | ---: | ---: |
| Nested 2 | 31.71 ms | 0.19 ms | 27.77 ms | 0.30 ms |
| Absolute 1 | 1,739.54 ms | 0.23 ms | 1,644.39 ms | 0.25 ms |
| Kanban 3 | 695.90 ms | 0.14 ms | 620.07 ms | 0.25 ms |

The longest wait was between returning from the fit handler and entering the camera effect. The selected-frame calculation and imperative camera application each completed within 0.30 ms for these visits. Source attribution for the intervening main-thread work and physical presentation timing remain open. [Timing run](https://github.com/BuilderIO/agent-native/actions/runs/46420575176) · [Trace artifact](https://github.com/BuilderIO/agent-native/actions/runs/46420575176/artifacts/15380330605)

### Editor render timing during the camera update

The next trace marked individual editor hooks, view construction, and the canvas component. On Absolute 1, the Shift+2 keydown occupied the main renderer for 2,906 ms. The fit handler returned in 0.17 ms and the editor began rendering 0.14 ms later. The live-edits and presence hook interval took 410.49 ms, including a 49.49 ms minor collection. Files and saving took 54.77 ms, and layer models took 64.12 ms. The canvas component's own render took 7.16 ms.

The largest interval was **2,222.03 ms** between the canvas component returning its JSX and the camera effect starting. That interval included a 155.94 ms major collection. The marks bound the interval and leave descendant render and commit work unresolved. The camera effect itself took 0.24 ms. The other two traced visits had corresponding intervals of 15.31 and 12.97 ms. Across three rounds, all workflow steps passed and no previews visibly refreshed. The worst reported visit frame was 3,032.9 ms. [Timing run](https://github.com/BuilderIO/agent-native/actions/runs/46425143550) · [Trace artifact](https://github.com/BuilderIO/agent-native/actions/runs/46425143550/artifacts/15381362940)

### Direct camera command experiment

An isolated QA build delivered zoom-to-selection to the mounted canvas through a typed callback. It reused the existing camera calculation, DOM transform update, and scheduled view commit. The original queued command handled an unmeasurable canvas. The existing camera command test file passed.

On the three traced visits, the direct callback applied the DOM transform in 0.17–0.24 ms. On Absolute 1 it finished 0.44 ms after the fit handler started. In the preceding hosted trace on that screen, the camera effect started about 2.90 s after the handler began. These runs used separate hosted runners and timed DOM application. Physical display timing remains open.

| 48-screen workload | Preceding traced build | Direct callback |
| --- | ---: | ---: |
| Completed rounds | 3 | 3 |
| Failed interaction steps | 0 | 0 |
| Visible transitions from preview to nothing | 0 | 2 |
| Worst reported visit frame | 3,032.9 ms | 2,820.1 ms |

The aggregate visit still showed slow interactions. The trace captured an independent 805.5 ms click dispatch. The direct callback run failed the visible preview continuity gate after two blank transitions. The candidate stays on its QA branch. The next candidate needs to preserve preview coverage when applying the transform. [Direct callback run](https://github.com/BuilderIO/agent-native/actions/runs/46428282715) · [Trace and runtime metrics](https://github.com/BuilderIO/agent-native/actions/runs/46428282715/artifacts/15384713010)

### Source state during the preview blank

A follow-up added the source state, cull tier, iframe admission, and canvas intersection to the existing continuity check. Over three rounds per arm, the queued command recorded zero transitions and the direct command recorded one. The worst visit frame was 2,708.7 ms for the queued command and 2,227.6 ms for the direct command. Each arm ran on its own hosted runner.

The direct run's blank was dashboard-3.html. The frame still intersected the canvas and remained admitted, with paint suppression off, cull tier unchanged, and static preview selected. Its source state changed from ready to loading. The DOM then contained a loading surface and zero iframes. The checker counted that as a blank and labeled it “nothing” because it recognizes the unloaded placeholder and iframe, while source loading uses a separate element. The 50 ms observer was delayed during the stalled interaction, so the samples identify the transition without measuring blank duration. [Workflow](https://github.com/BuilderIO/agent-native/actions/runs/46431335669) · [Direct arm](https://github.com/BuilderIO/agent-native/actions/runs/46431335669/artifacts/15386546379) · [Queued arm](https://github.com/BuilderIO/agent-native/actions/runs/46431335669/artifacts/15386116713)
