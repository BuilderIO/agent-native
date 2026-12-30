# Editing an unsent message in ChatGPT and Open WebUI

On December 21, 2026, we compared two open, empty chat composers on one Apple M2 Pro with macOS 26.5.2 (25F84). We used the signed native Mac release of ChatGPT 26.1212.42035 (42895) in Temporary Chat and a local Store installation of Open WebUI 0.14.0 (upstream f8e9e6cef585b4bb83029d717ac4bef47ddb2a28) in Chrome Canary 156.0.8061.0. Open WebUI had no model selected.

We set both windows to 1,282 × 800 points on the same display. For typing we dispatched ten consecutive key presses for `harbor map` with no extra delay. For Undo we started with those words as one edit and pressed Command-Z. A monotonic clock ran from the first key dispatch to the first decoded matching frame in the text field. We compared the green channel with a mask for the blinking caret, pausing 3 ms between checks. After at least 350 ms we verified the visible result and exact accessibility value again outside the timer.

After two calibrations per app and one warmup pair per task, ChatGPT went first for typing and Open WebUI went first for Undo. We switched order after each accepted pair. We rejected both readings for any pageout or swap activity, 1,000 or more pageins, at least 20 MB/s of disk activity or at least 1,000 transfers/s. Typing pairs 5, 6 and 8 failed those checks. Three disk checks failed before timing began. We excluded no readings for being slow.

| Action            | Pair | ChatGPT (ms) | Open WebUI (ms) |
| ----------------- | ---: | -----------: | --------------: |
| Type “harbor map” |    1 |    53.748959 |       22.735625 |
| Type “harbor map” |    2 |    59.375125 |       33.947542 |
| Type “harbor map” |    3 |    39.759083 |       33.104834 |
| Type “harbor map” |    4 |    43.358958 |       37.457125 |
| Type “harbor map” |    7 |    55.217708 |       32.583917 |
| Type “harbor map” |    9 |    56.291792 |       33.181166 |
| Undo the draft    |    1 |    36.285166 |       19.803542 |
| Undo the draft    |    2 |    29.753334 |       39.852208 |
| Undo the draft    |    3 |    29.819083 |       17.727666 |
| Undo the draft    |    4 |    38.632125 |       19.162042 |
| Undo the draft    |    5 |    31.918541 |       35.047458 |
| Undo the draft    |    6 |    38.219042 |       14.082542 |

The words appeared in a median of 54 ms in ChatGPT and 33 ms in Open WebUI. Undo took 34 ms and 19 ms respectively. The times include input dispatch and screen capture. We measured only how soon the text changed on screen. We sent no messages and timed no model replies. These two tasks do not establish a product-wide speed grade. The [earlier scripted restore check](README.md) used a different version and contributes no timing data here.
