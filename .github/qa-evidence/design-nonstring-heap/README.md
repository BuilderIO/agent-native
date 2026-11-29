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
