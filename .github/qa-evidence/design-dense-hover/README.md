# Empty hover notifications on a 50,000-element Design board

An empty hover notification from the live preview reached DesignCanvas when the pointer left the preview shield. On main, the editor retrieved the screen’s source projection before it checked for a hovered element. Two cold, inactive screens per trial rebuilt their entire 5,000-element projections to clear the hover. The fix moves the projection lookup behind the existing presence check for a hover target. [Product PR #10081](https://github.com/BuilderIO/agent-native/pull/10081)

## Matched production trials

The QA workflows built Design for production, created a signed-in test user, and seeded a disposable PostgreSQL database with ten 1440 × 1000 HTML screens. Each contained 100 grid sections and 4,900 paragraphs. The generator and browser protocol match the earlier dense sweep. Each trial opened a fresh signed-in browser context in headed Chromium 153.0.8010.12 on GitHub-hosted Ubuntu with Xvfb. The viewport was 1280 × 720 at DPR 2. [Fixture and prior trace](https://github.com/BuilderIO/agent-native/blob/5ced8203a6761670152bf861e1aafe74d9d0e9a5/.github/qa-evidence/design-dense-sweep/README.md)

Both builds carried the same bounded in-page timers, message markers and CDP trace collector. The QA-only timer recorded elapsed time across sequential receiver, source-reading, projection, canonicalization and React enqueue stages. It retained at most 160 rows per action and did not change the preview protocol. Each trial received three null notifications. The first reused the active screen projection on main. The next two constructed new projections. After the fix all three skipped projection lookup. [Baseline run](https://github.com/BuilderIO/agent-native/actions/runs/46218778166) · [Candidate run](https://github.com/BuilderIO/agent-native/actions/runs/46219163238) · [Timings, frame counts and CDP overlap](matched.json)

| Trial | Main projection builds | Candidate maximum clear-handler time | Worst pan frame, main → candidate | Estimated missed refreshes, main → candidate |
| --- | --- | --- | --- | --- |
| 1 | 128.1 and 55.7 ms | 0.2 ms | 116.6 → 50.0 ms | 12/657 → 4/654 |
| 2 | 97.0 and 43.3 ms | 0.2 ms | 83.3 → 66.7 ms | 10/656 → 5/654 |
| 3 | 91.8 and 58.2 ms | 0.2 ms | 133.3 → 50.0 ms | 10/654 → 4/654 |

All nine baseline payloads had zero fields. Each remaining timed stage took at most 0.2 ms, including both React state enqueues. The main-thread CDP event attributed 114.94 ms of trial 1’s worst interval, all 83.30 ms in trial 2, and 133.25 ms in trial 3 to empty hover delivery. On the candidate, none of the nine in-handler timers exceeded 0.2 ms, no source projection was built, and no labeled message dispatch exceeded 3 ms. These are host receiver timings. Sender-side geometry and React work asynchronously scheduled after the receiver returns are outside those timers.

All six trials panned 12,000 CSS pixels, returned with zero measured error, and had every visible screen ready at the three checkpoints (4/4, 2/2, 4/4). Pan p95 stayed at 16.7–16.8 ms. Estimated missed refreshes fell from 32/1,967 (1.63%) to 13/1,962 (0.66%) using each run’s measured 16.7 ms idle median. A 66.7 ms candidate interval remains, and the prior untraced 333.3 ms outlier has no established cause. These runs measure animation frame intervals on a virtual display. Physical refresh delivery and 120 Hz remain unmeasured.

## Independent uninstrumented check

A separate build ran the original three-load, three-pan protocol with the product fix and no in-app timers or CDP tracing. All three pan runs had a 50.0 ms worst interval, reached 12,000 px with zero return error, and reported valid measurements. Estimated missed refreshes were 4/652, 4/652 and 5/652 (13/1,956 overall, 0.66%). The original equivalent uninstrumented baseline measured 52/1,988 (2.62%). The subsequent pointer-to-Tab check in the same workflow failed its iframe selection-overlay assertion on main and on this build. Both runs had already verified the hover outline, selected source ID and filename, and the host Typography inspector on screens 1, 5 and 10. [Candidate production run](https://github.com/BuilderIO/agent-native/actions/runs/46219473967) · [Main pointer and keyboard run](https://github.com/BuilderIO/agent-native/actions/runs/46218999811) · [Uninstrumented pan report](uninstrumented.json)

## Hover, clear and keyboard selection

The matched focus probes verified each actual live iframe contained 5,000 authored elements. On screens 1, 5 and 10, Ctrl-hover outlined the intended paragraph and reported its source ID and filename. Ctrl-click selected the same paragraph and the host showed its Typography inspector. From Layers, Tab selected paragraph 25. Ctrl-hover of paragraph 24 highlighted the exact original host row, and moving out of the preview removed the highlight. Shift+Tab returned to paragraph 24. All checks passed on both builds. [Main](https://github.com/BuilderIO/agent-native/actions/runs/46219865628) · [Hover fix](https://github.com/BuilderIO/agent-native/actions/runs/46219749611) · [Independent source IDs, row identities and focus](hit-and-focus.json)

The separate keyboard observation reproduced on all three screens on both builds. Immediately after a canvas click, Tab transferred native focus from the editor’s canvas scroll surface to the preview iframe, leaving paragraph 24 selected. The editor’s shortcut catalog lists Tab as Next sibling and Shift+Tab as Previous sibling. The scope of PR #10081 is clearing the hover; the canvas focus routing is tracked separately.
