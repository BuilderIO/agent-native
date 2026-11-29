# Selecting, resizing and rotating on the Design canvas

[Product PR #10133](https://github.com/BuilderIO/agent-native/pull/10133) · Baseline `d1b251145a` · Candidate `f15ccbfe81`

Chromium and Firefox drove the actual overview canvas component and the compiled editor bridge in a CSS-scaled iframe. Each browser ran the same coordinates with a 320 × 200 element at 100% and 32% zoom. Small-object checks used 24 × 24 document pixels (7.68 × 7.68 screen pixels at 32%). These are mounted interaction tests. The fixture supplied the screen data locally and did not exercise account login or SQL persistence.

## First-press outcomes

Each of the three surfaces (frame, ordinary inner element, rectangle with a radius knob) received seven resize aims and six rotation aims at both zooms. The fixture reset after each press. The pointer traveled 63.6 screen pixels in eight browser steps, then dragged 6 px left and 3 px up. Browser cursor and DOM hit attributes were recorded separately from the frame geometry commit or actual change in element geometry, CSS radius or transform. A miss with no observable edit is recorded as “none.” Inputs are fixed and evenly weighted, so these rates describe this set of probes.

| Browser | Intended | Baseline first press | Candidate first press | Baseline wrong results | Candidate wrong results | Median pointer travel, base → candidate |
|---|---|---:|---:|---|---|---:|
| Chromium | corner | 14/42 | 42/42 | 13 edge, 3 move, 8 none, 4 radius | 0 | 132 → 133 ms |
| Chromium | rotate | 18/36 | 36/36 | 2 move, 16 none | 0 | 131 → 133 ms |
| Firefox | corner | 11/42 | 42/42 | 13 edge, 3 move, 11 none, 4 radius | 0 | 129 → 129 ms |
| Firefox | rotate | 18/36 | 36/36 | 1 move, 17 none | 0 | 130 → 130 ms |

Timing in this table is elapsed wall time for scripted mouse travel, ending immediately before hit inspection and the press. Browser scheduling controls this number. It measures neither reaction time nor human speed.

## Time to first successful acquisition

Chromium replayed three predefined sequences on each surface at each zoom, six independent tasks per sequence. Each attempt started 45 px above and left of the vertex. The inside sequence aimed at (+8,+8), (+3,+3), then (0,0). Outside used (−8,−8), (−3,−3), then (0,0). Rotation used (−18,−5), (−14,−14), then (−20,−20). Each sequence stopped at the first correct gesture or after its third press. The fixture reset after each miss. Active time sums travel, press, drag and gesture inspection. Wall time additionally includes resetting the fixture and positioning the cursor between attempts. Both clocks start with the first launch. Times below are medians among successful tasks.

| Task | Baseline misses → candidate | Terminal failures out of 6, base → candidate | Active time to success, base → candidate | Wall time to success, base → candidate |
|---|---:|---:|---:|---:|
| inside | 8 → 0 | 0 → 0 | 465 → 199 ms | 787 → 199 ms |
| outside | 8 → 0 | 0 → 0 | 522 → 200 ms | 850 → 200 ms |
| rotation | 3 → 0 | 0 → 0 | 305 → 196 ms | 389 → 196 ms |

## Effective width by approach

The maps sample the winning DOM target at one-screen-pixel grid intervals near the northwest vertex. Black axes mark the selected object’s top and left sides. Negative coordinates lie outside those sides. The knob was separately hidden and revealed before each map. Scripted trials also moved the pointer normally, allowing visibility and priority to change during acquisition. Underlying editor shield cells can select, move or clear depending on what is underneath.

![Hit maps at normal zoom](hit-map-100.png)

![Hit maps at overview zoom](hit-map-32.png)

![Tiny object maps at both zooms](tiny-hit-map.png)

The following are Chromium estimates of the usable chord through the corner after overlays take priority. Each figure is the number of winning 1 px samples along the approach multiplied by sample spacing (1 px horizontal or vertical, √2 diagonally). Rasterization and boundary inclusion introduce roughly one sample of uncertainty. These are approach widths for a specified aim point, not a distribution of human endpoints.

| Zoom | Surface | Horizontal, base → candidate | Vertical | Outside NW → inside SE | SW → NE |
|---|---|---:|---:|---:|---:|
| 100% | frame | 10.0 → 22.0 | 10.0 → 22.0 | 14.1 → 31.1 | 12.7 → 29.7 |
| 100% | plain | 7.0 → 22.0 | 7.0 → 22.0 | 9.9 → 31.1 | 9.9 → 29.7 |
| 100% | rectangle hidden | 7.0 → 22.0 | 7.0 → 22.0 | 9.9 → 31.1 | 9.9 → 29.7 |
| 100% | rectangle revealed | 7.0 → 22.0 | 7.0 → 22.0 | 7.1 → 31.1 | 9.9 → 29.7 |
| 32% | frame | 11.0 → 23.0 | 11.0 → 22.0 | 15.6 → 31.1 | 12.7 → 31.1 |
| 32% | plain | 7.0 → 23.0 | 7.0 → 23.0 | 8.5 → 32.5 | 7.1 → 29.7 |
| 32% | rectangle hidden | 7.0 → 23.0 | 7.0 → 23.0 | 8.5 → 32.5 | 7.1 → 29.7 |
| 32% | rectangle revealed | 7.0 → 23.0 | 7.0 → 23.0 | 5.7 → 32.5 | 7.1 → 29.7 |

The baseline has a detached circular rotation target. The candidate puts an outer rotation region next to the resize target, retaining the rounded far tip. The maps and the near-axis probes show the junction. Raw outcomes include far diagonal probes at (−30,−30), which are sensitive to rasterization at the rounded boundary.

## Additional gesture checks

In Chromium the four inner corners at both zooms started the matching diagonal resize. Five pixels of outward travel from six pixels inside changed both dimensions by about five screen pixels before the pointer reached the old border. Each side midpoint changed only its own axis. The actual radius knob changed the CSS radius while retaining width and height. Neighbor picks selected the other object. The tiny frame center moved both axes and retained its dimensions. A 30° frame also yielded a neighboring pick whose center fell inside its axis-aligned bounding rectangle but outside the actual rotated frame.

![Original selected rectangle](before-selection.png) ![Candidate selected rectangle](after-selection.png)

## Human study protocol

No participants were tested. Human first-time awareness, time to discover rotation, movement speed, error rate and learning remain unmeasured.

1. Randomly assign each new participant to the baseline or candidate, stratified by input device and prior design-tool experience. Give each person one unprompted rotation task before showing any handles or allowing practice. Keep rotation attempts by participants who time out in the denominator. Do not give one person a second naïve trial.
2. Use the same on-screen object, size, zoom, corner and marked starting position in both groups. Ask them to rotate the object to a visible target angle. Start the clock when the task appears with the pointer at the marker. Record time to first press and time to first successful gesture, attempts, intended and actual gesture, screen coordinates, approach direction, and whether they found rotation within a predeclared timeout (e.g. 30 seconds). Describe hovering or wrong drags separately.
3. After that trial, demonstrate both gestures. Counterbalance builds and target directions for repeated resize/rotate tasks. Include frames, inner elements and tiny objects at both zooms, radius hidden/revealed, full-side resize and neighboring selection. Record starting distance, projected width along the approach after control priority, pointer path, all misses and retries, and completion time. Analyze repeated trials separately from the first-time cohort.
4. Report first-press success and terminal failures for each condition, median and interquartile range for successful times, and timeouts separately. Preserve per-participant counts and device type, so fast repeaters do not dominate.

## Data and reproduction

The [raw records](raw/) contain the maps, matched trials, retry trials and boundary checks. [Harness sources](harness/) are retained for inspection and replay. Copy them to the repository root’s ignored `.tmp/` on the candidate commit. Generate the production bridge and install the template dependencies and matching Playwright browsers. Write the baseline bridge with `git show d1b251145a:templates/design/.generated/bridge/editor-chrome.generated.ts > .tmp/base-bridge.ts`. Serve `.tmp/` on localhost port 19753, build each host fixture with `node .tmp/bundle.cjs before` and `after`, then run `templates/design/node_modules/.bin/tsx .tmp/maps.ts before` and `after`. Repeat with `retries.ts` or `firefox.ts` as appropriate. Only fixture data and reset logic are synthetic. The resize, rotation, move and selection handlers are production implementations.
