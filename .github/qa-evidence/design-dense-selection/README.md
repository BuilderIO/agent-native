# Dense canvas selection presentation

The matched production builds ran locally on the same 4-vCPU shared Linux runner, disposable PostgreSQL database, signed-in browser account, and synthetic 50,000-element source. Chromium 156.0.8078.79 ran headless at 1280 × 720 CSS pixels, DPR 2. Each build had 21 trials, seven on each of screens 1, 5, and 10. Each target was the 25th paragraph in section one, with its source ID and all 5,000 mounted screen elements verified.

The baseline was `9c5a6730a18fb05847a032fd13aa79b0092a5379`. The #10081 candidate was `8a3024126ad5d20e310682be4252e7ebba531536`. The builds ran consecutively with the same flags. Their difference primarily concerns clearing hover. Host contention and capture overhead limit causal comparisons.

| Metric in milliseconds | Baseline median | Baseline P95 | Candidate median | Candidate P95 |
|---|---:|---:|---:|---:|
| Idle rAF interval | 16.7 | 16.8 | 16.7 | 16.8 |
| Injected press to injected release | 8.7 | 57.6 | 8.3 | 8.9 |
| Injected press to trusted pointerdown capture | 4.7 | 191.1 | 3.0 | 7.0 |
| Injected release to trusted pointerup capture | 10.0 | 127.2 | 11.7 | 117.4 |
| Injected press to first captured outline swap | 70.8 | 334.1 | 80.1 | 190.4 |
| Injected release to first captured outline swap | 59.4 | 276.6 | 72.1 | 182.4 |
| Trusted pointerup capture to first captured outline swap | 46.5 | 87.5 | 41.5 | 176.6 |
| Injected press to matching host selection message | 73.2 | 350.6 | 101.9 | 196.2 |

P95 uses the higher indexed observed value. Each input was a trusted Chromium Ctrl+left mouse press and release. The cursor started away from the target, the previous selection was cleared, and the iframe selection overlay was hidden. The planned 8 ms hold occasionally stretched under runner contention. The release-relative measurements remove the hold.

The image signal is the first PNG in the every-frame CDP screencast that matches the eventual colored selection handles at two or more distinct corners. Areas had to differ from the last pre-input image. The independent two-edge pixel classifier and 20%, 50%, and 80% corner thresholds picked the same frame in all 42 trials. The swap time comes from `Page.screencastFrame.metadata.timestamp`, independently of receipt or decoding on the driver. Full swaps, negative images, input event origins, and both sources of positive evidence are retained.

Screencast can coalesce frames, so first captured visibility is an upper bound on the first visible virtual frame. A trusted release is a lower bound for this selection path, which commits on pointerup. It took more than two local refresh intervals just to deliver the release in 5 baseline and 8 candidate trials. No display, OS mouse device, or physical scanout was instrumented. These results do not establish physical input-to-photon latency or performance on 120 Hz hardware.

The [visible-selection.png](visible-selection.png) comparison shows the before and first positive compositor crops for the median trial of each build. The [baseline](baseline.json) and [candidate](candidate.json) records include per-frame scores, relative swap times, separate delivery and visibility durations, and idle rAF intervals.


## Reproduction

1. Build each commit in production mode, seed the same signed-in 10-screen dense design, and open a fresh browser context for each build. Use a page viewport of 1280 by 720, DPR 2, and Chromium headless. The original [source-selection journey](../../../templates/design/scripts/dense-sweep/selection.ts) describes the screen and paragraph locators.
2. For each of screens 1, 5, and 10, focus the layer-tree row, blur the input and press Shift+2 to center the screen. Verify that the editable iframe contains 100 sections and 4,900 paragraphs. Sample 61 consecutive idle rAF gaps. Before each of seven clicks press Escape, move to (5, 8), wait for the selection overlay to become hidden, then allow 300 ms for settling.
3. Start `Page.startScreencast` using PNG, everyNthFrame 1, maxWidth 1280 and maxHeight 720. Acknowledge each frame immediately. Wait for its first image and another 80 ms. Send `Input.dispatchMouseEvent` to the center of the 25th paragraph using Control, primary button, clickCount 1 and an explicit Unix epoch timestamp in seconds. Send the matching release after a nominal 8 ms. Store actual injection times and trusted capture-phase pointerdown, pointerup and click timestamps in the iframe using performance.timeOrigin + performance.now().
4. Confirm the matching selected paragraph source ID in the host message and a visible iframe selection overlay. Obtain bounding boxes of its four named handles. Retain 350 ms of settled output. Map each handle box to the screencast image, expanding it one pixel. For each corner retain pixels whose maximum channel differs from the last pre-input image by more than 35 and whose final RGB maximum minus minimum is more than 50. A frame matches a pixel when every channel is within 25 of the final color. Pick the first post-input frame with at least 50% matching pixels overall and at two or more distinct corners. Independently test thresholds 20% and 80%, and the two horizontal edge strips away from the handles. Measure from input to frame-swap metadata rather than driver receipt.
5. Keep source confirmation and pixel scoring separate. Preserve a negative pre-input image, after image and timestamped swap sequence for every trial. Report the planned and actual press durations, release delivery, virtual refresh cadence and bounds.

## Release-handler trace

Two additional diagnostic clicks on candidate screen 1 captured Chromium event dispatch and sampled JavaScript stacks. A bounded probe timed access to the first and last elements in each full-body visual-layer walk. Both confirmed `selectTarget → postElementSelect → effectCandidatesForElement → visualLayersOverlapping → scanElements` before rendering. The walks visited 5,016 and 5,015 elements and took 24.7 and 15.8 ms, respectively. Pointerup dispatch lasted 74.2 and 21.1 ms. The walk gathers overlapping effects for the agent selection context. These two heavily instrumented trials were excluded from the matched latency percentiles. The walk explains a measurable portion of release-side work. Input delivery, other callbacks and compositor scheduling also contributed. [Diagnostic counts and stacks](candidate-diagnostic.json)

## Scanner controls

The measured release-side owner prompted four interleaved geometry-walk controls. They used the mounted screen's actual DOM and kept the same bounding-box overlap predicate and SVG exclusion. Each block rotated the order of the original loop, parent-cached SVG ancestry, a DOM TreeWalker, and ranges over runs of sibling leaves. The first two blocks were warm-ups. In the mounted screen, the 14 measured scans per implementation each found two overlapping boxes. Their medians were 11.90, 9.35, 9.90, and 6.50 ms respectively. These are isolated walk costs, not click-to-presentation times.

The range option grouped up to 64 consecutive sibling leaves, probing their union if there were at least 12. It skipped individual boxes only when their union was disjoint from the target. Twenty-one Chromium layout cases covered inline, transformed, fixed, hidden, contained, SVG, and replaced elements. The union enclosed the control boxes. However, on a separate 4,900-leaf overlapping fixture, the range option increased median time from 6.40 to 10.15 ms. A nested scene changed from 9.10 to 9.85 ms. This tradeoff rules out that shortcut as a general repair. No scanner changes were included in the measured candidate. [Per-variant controls](scanner-controls.json)

## Immediate agent commands

The editor sends the effect candidates in the initial selection message. The host copies that selection into the tab-scoped and shared SQL application-state keys as soon as its stable context changes. The read-only `view-screen` agent command reads the tab-scoped selection from SQL independently of the browser.

A disposable, signed-in agent client called the actual `view-screen` tool over MCP against the candidate while the browser clicked two paragraphs with distinct, known `pointer-events: none` canvas effects. A capture-phase gate in the parent tested two proposed delivery orders while keeping the real iframe computation, host persistence and agent command intact. This controlled the interleaving deterministically; waiting for an animation frame instead would change the duration of the exposed interval.

| Delivery sequence | Selection returned by the agent |
|---|---|
| A delivered atomically | A with canvas A |
| User selects B, full B message withheld, agent reads immediately | A with canvas A |
| Full B message released | B with canvas B |
| User selects A, identity delivered without the deferred effects, agent reads the first persisted A state | A with missing effects |
| User rapidly reselects B, full B delivered, stale A enrichment suppressed by generation | B with canvas B, before and after the generation check |

A generation check protects later events from stale enrichment. It cannot fix a partial or previous selection that an independent agent command already returned. The existing React source-map remap also carries the original effect data when reposting. A simple two-phase delivery candidate was therefore excluded. [Agent RPC observations](agent-delivery-controls.json)
