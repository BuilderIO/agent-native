# Finding a field and fitting a diagram

On December 21, 2026, we used [Lucidchart’s public viewer](https://lucid.app/lucidchart/b096281d-5545-42a5-a358-e5264b61d156/view?fromMarketing=true)
and opened the [matching DOT diagram](fixtures/er-diagram.dot) in
[Graphviz Online](https://dreampuf.github.io/GraphvizOnline/). Both showed
User, Schedules and Schedule history, nine attributes and two relationships.
The layouts differed. We used separate Chromium 156.0.8078.4 contexts on an
M2 Pro running macOS 26.5.2, with Playwright 1.64.1, a 2880 × 1330 viewport
and a device pixel ratio of 1.

## What had to change

1. Pan until Schedules and its fields through Target date are visible.
   Verify that the drawing moved 835 pixels left and 240 pixels up in
   each app. The earlier [four-app study](README.md#canvas-navigation)
   matched pointer travel and produced unequal movement on screen.
2. Prepare a separate starting view by shifting the drawing 510 pixels
   to clip Schedule history. Use the viewer’s fit command or Graphviz
   RESET. Verify that all three entities, nine attributes and both
   relationships fit in the viewport.

Timing included dispatching the input, using the controls, capturing and
decoding screenshots and verifying stability. Each accepted action changed
the starting image and settled on the exact calibrated image for that app.
The anonymous viewer reported 17 errors during setup and none during timing.

## Accepted pairs in order

| Task | App             | Milliseconds                                         | Median (ms) |
| ---- | --------------- | ---------------------------------------------------- | ----------: |
| Pan  | Lucidchart      | 570.985, 606.575, 587.503, 582.784, 589.913, 604.669 |      588.71 |
| Pan  | Graphviz Online | 578.121, 563.738, 579.104, 586.993, 578.586, 578.307 |      578.45 |
| Fit  | Lucidchart      | 574.353, 569.178, 563.474, 582.176, 556.885          |      569.18 |
| Fit  | Graphviz Online | 191.830, 186.675, 176.498, 179.734, 186.549          |      186.55 |

We excluded one warmup per task. Pageouts disqualified four of ten pan
pairs and thirteen of eighteen fit pairs. Some also exceeded the disk
activity limit. Fit reached the preset attempt limit. We retained all
remaining pairs, including the slower results. The small pan difference
is inconclusive. The fit advantage applies only to this workflow and
does not establish rendering speed or performance across all four apps.

## Build identification

SHA-256 fingerprints matched the setup captured before the run.

| Item                            | SHA-256                                                            |
| ------------------------------- | ------------------------------------------------------------------ |
| Lucidchart script manifest      | `03efecf01b2fe8f859d69ac8688516f15c17bc3fc35a759926fbd6869952d124` |
| Lucidchart document response    | `7734007f7f5f7cc444835f815e78d66fda402fcfd9e4ab02203b4f6ae08db02e` |
| Graphviz Online script manifest | `519717d34e5b17464f28dc4cc9650ef34b9011bac3de628aa4c27ab56020152a` |
| DOT source                      | `15dbf134d45f94d30c6774bb30718d7f0a738773f221be6a0fcaa7a0d008e5ef` |
