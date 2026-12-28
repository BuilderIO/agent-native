# Moving a rectangle in Figma and OpenPencil

On December 21, 2026 we compared Figma 126.13.7 for Mac and the local
Store build of OpenPencil 0.19.0-beta.1 in Chrome 159.0.8154.108 on an
M4 Max. We measured how soon the position inspector showed the correct
coordinates. These results do not cover canvas rendering, large designs,
collaboration or FigCraft.

## Reproduce the two actions

Set each editor window to 1,402 × 1,078 points at 100% canvas zoom.
Create a single 100 × 100 rectangle. Select it and focus the canvas.

1. Start with X = 100 and Y = 100. Press Shift-Right. Verify that X changes
   to 110 while Y stays at 100.
2. Prepare a separate move to X = 110 and Y = 100 before starting the clock.
   Press Command-Z. Verify that both coordinates return to 100.

We timed native key dispatch, including an 8 ms hold, through the second
consecutive frame matching the expected X and Y fields. We verified the
starting state and checked the result again at least 280 ms later.
Calibration excluded field corners where antialiasing varied. The 230 × 18
point crop retained both coordinates. We required focus, unchanged window
geometry, normal memory pressure, no new pageouts or swap activity, and a
correct response within 1.6 seconds. Screen capture latency is included.

## Results in milliseconds

After a warmup pair per task we reversed the order each round. OpenPencil
went first on the first move and Figma went first on the first undo.
All 12 pairs passed, including the 264.672 ms OpenPencil undo. Both
differences between medians were less than one 60 Hz refresh interval.

| Task                              | Editor     | Rounds 1–6 (ms)                                                  | Median (ms) |
| --------------------------------- | ---------- | ---------------------------------------------------------------- | ----------: |
| Move the rectangle 10 units right | Figma      | 50.982958, 43.296125, 55.510917, 60.303667, 63.232166, 52.237041 |      53.874 |
| Undo the move                     | Figma      | 49.179333, 45.149583, 52.534333, 69.14475, 62.133, 71.844917     |      57.334 |
| Move the rectangle 10 units right | OpenPencil | 51.669667, 46.265459, 41.293083, 58.768833, 85.378417, 76.85     |      55.219 |
| Undo the move                     | OpenPencil | 44.98, 52.590584, 264.672167, 47.818541, 61.783541, 36.796916    |      50.205 |

## Edition details

We used the [browser editor](https://openpencil.dev/getting-started) built
from [the pinned revision](https://github.com/open-pencil/open-pencil/tree/c67206c77864d0c4cf45d5852e217cc20943f676)
with the [Store base patch](https://github.com/BuilderIO/agent-native/blob/b9c412b8fc27a7732cca5314ac5f607281feb174/mods/openpencil/001-local.patch),
Node 22.23.4 and Bun 1.4.5. Cloud was off and no optional mods were applied.
All 231 files served to the browser matched their build hashes. The SHA-256 digest for
`index.html` was `933b9102f134703250164f8f7c6621c593d7d4f413fe2674e5c2ec2702f6c4fb`.
