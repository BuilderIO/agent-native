# Exporting and reloading a board with 96 rectangles

On December 20, 2026, we ran tldraw 5.7.0 and Excalidraw 6917251 on an Apple M2 Pro. Both editors exported all 96 rectangles in each of six paired trials. The [paired measurements](paired.csv) exclude a warm-up per editor.

| Median, milliseconds                              | tldraw | Excalidraw |
| ------------------------------------------------- | -----: | ---------: |
| Open the menu through decoding the saved PNG      |  352.4 |      545.3 |
| First menu click to final button becoming visible |  256.2 |      483.5 |
| Final button visible through decoding             |   95.2 |       61.7 |
| Export control                                    |   91.4 |      118.1 |
| Warm reload                                       |  260.7 |      148.1 |

tldraw finished the whole export first in six of six pairs. The median paired lead was 192.6 ms. Excalidraw took less time after the final button appeared in every pair. Its export dialog already showed a preview. Starting the timer when the final button became visible would have reversed the result.

Excalidraw finished first in all six [warm reload pairs](reload.csv), with a median paired lead of 113.0 ms. After reloading offline, each editor restored all 96 rectangles with the IDs and positions recorded in that editor before the reload. The CSV includes two static controls per editor per pair. The median difference between the editors’ control averages was 1.35 ms in Excalidraw’s favor.

The CSVs preserve the timings and output dimensions. They omit the exported images and individual shape records, so the timing data alone can’t reproduce the visual and identity checks.

## Repeat the comparison

1. Load the web apps locally in signed-out, isolated Chromium Headless 156.0.8078.4 contexts with network access blocked. We used a warm cache, light theme, 1280 × 800 CSS pixels, device scale 1 and 100% zoom. The executable bundles matched the earlier tldraw kjZdSszi and Excalidraw 9_ZP4zcW builds. The tldraw HTML shell changed font rule order. The original web bundles are no longer archived.
2. Alternate which editor goes first, starting with tldraw. Draw 12 columns and eight rows of black rectangles spaced 66 CSS pixels apart, varying the positions slightly and using widths of 30 to 43 and heights of 23 to 37 pixels. Reuse the same layout within each pair. Use small strokes in tldraw and the default in Excalidraw. Deselect and verify all 96 positions.
3. Start the timer before clicking the main menu. In tldraw hover over Export and choose PNG with transparency off. In Excalidraw choose Export image, select 2× and download PNG with the background enabled and dark mode and embedded drawing data off. Wait for each control to be visible, stable across two frames, enabled and clickable. Include menu transitions, preview and automation time. Use no fixed delays during export.
4. Save the download, read it back and stop after decoding all pixels to RGBA. Verify geometry and opacity separately. We checked every position at 2× scale. Moving one expected rectangle by 13 pixels caused every validation to fail.
5. Repeat each menu sequence in static HTML using the same automation and a prebuilt copy of that PNG. Run the same save and decode steps and check byte equality. This control measures some of the cost of driving the menus and handling the file. It always followed the real task.

The PNGs differed in padding and stroke style. Excalidraw rendered about 5.5% more pixels but produced smaller files in all six pairs. This comparison covers the complete export workflow on one computer. It cannot isolate encoder speed.

## Why drawing has no speed grade

We also timed drawing from the first rectangle shortcut through verifying all 96 positions in a captured frame. Replaying the inputs on a static screenshot took about 99% as long. The driver accounted for too much time to distinguish drawing speed. The [export CSV](paired.csv) retains those measurements and controls.

The screenshots come from the [December 19 five-object check](../db/README.md) on an Apple M4 Max in Chromium 159. Both editors restored three labels and two arrows after a refresh. That check timed drawing and verified the reload afterward. Its timings are excluded here.

## Diagram navigation

We excluded this study from the [performance grade](../../README.md#reading-the-alternatives-scorecards). Miro showed a public template preview, and the fitted diagrams differed in size. We could verify the movement in each view but could not establish that all three editors rendered the same workload.

On December 20, 2026, a shared M5 Pro ran [Miro’s public flowchart](https://miro.com/templates/simple-flowchart/) (118c4bfb8e9e63cb), [Excalidraw](https://excalidraw.com/) (6917251) and [Mermaid Live Editor](https://mermaid.live/edit) (13.0.0) in Chromium 156.0.8078.4. The [individual measurements](navigation.json) use milliseconds for times and pixels for widths.

We moved the fitted diagram down 120 pixels and restored the view with Alt+1, Shift+1 or Reset view respectively. Six rounds covered every editor order after six excluded warmup actions. All 36 actions reached their final bounds exactly. The timer allowed a one-pixel tolerance for settling. Requiring exact edges changes Miro’s animated restore median from 107.11 to 123.8 ms. The other medians were unchanged.

Separately, we timed a single zoom step in each direction from pointer press to stable rendered bounds, alternating forward and reverse editor order across six rounds. Miro increased width from 406 to 671 pixels, Excalidraw from 417 to 474 and Mermaid from 393 to 431. Zooming out restored the original sizes. Different scale changes and animations prevent a like-for-like comparison.
