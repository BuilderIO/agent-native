# Stepping and returning to the first frame

December 21, 2026 · M4 Max · Premiere Pro 2027 (27.0.1.7) and FilmCraft 0.21.1 for Mac. Five verified pairs per shortcut. We measured the settled image in each program monitor. We alternated which app went first after warmup and timed input through the second matching screen capture.

Use the same six-second 1,280 × 720 H.264 clip with 144 keyframes at 24 fps, a burned-in frame counter and timecode. Make a single-clip sequence, set both 1,600 × 980 point windows to Fit with half playback resolution and focus the timeline. From frame 000 press Right to reach 001. Separately, from frame 143 press Home to reach 000. Verify the counter and timecode in a 272 × 174 point area. Page-outs excluded step round 6 and Home round 5. Step round 6 also missed the CPU threshold. We kept the 306 ms FilmCraft step. After timing, we matched earlier images against a separate reference showing the correct digits in softer detail. Only Home rounds 3, 4 and 6 had verifiable intermediate images for both apps. Their two-sample medians were 46.861 and 43.285 ms respectively. This secondary check is separate from the settled results.

These results apply only to the signed Mac releases. Both apps used the same input (SHA-256 `5a47deb46af719737bb9c29db0bd046cf7f1a39f0cdb6259a10b4ae7381930d7`). Each action had one excluded warmup pair and six alternating measured pairs. We dropped both results if memory pressure left normal, paging or swap counters changed, or CPU idle averaged below 50%. Each app had its own reference images. We required a matching start, two consecutive matching target captures and a further match at least 280 ms later. Times include input, drawing and capture. These narrow checks carry no speed grade.

## Accepted observations in milliseconds

| Mac app      | Task                                        | Paired rounds in order                           |
| ------------ | ------------------------------------------- | ------------------------------------------------ |
| Premiere Pro | Step forward one frame                      | 44.564, 39.504, 34.428, 59.869, 38.389           |
| Premiere Pro | Return to the first frame at full sharpness | 1079.933, 1059.191, 1095.208, 1075.689, 1073.112 |
| FilmCraft    | Step forward one frame                      | 43.324, 36.118, 59.969, 305.901, 40.285          |
| FilmCraft    | Return to the first frame at full sharpness | 44.029, 39.557, 43.285, 40.571, 53.652           |

Premiere Pro showed a softer first frame before it finished drawing. In three pairs where we could verify that earlier image, the correct frame was visible in about 47 ms in Premiere Pro and 43 ms in FilmCraft. The full second in the table measures the wait for final sharpness.

## A later attempt on December 26, 2026

This was Premiere Pro 27.0.1. Times are in PT.

- 18:22:00 Documents, 18:23:30 Desktop, 18:23:35 Downloads: each refused with “Don’t Allow”.
- 18:28:05: Premiere showed its own notice, answered with “Deny”: “Premiere Pro requires access to the following folder(s): Documents Desktop Downloads. Grant access to this application in Security & Privacy preferences, located in System Preferences”.
- Right after it: “Premiere Pro cannot run without required permissions”.

Premiere never got past its start picture, and nothing was timed in this attempt. We refused all three together, so we don’t know which single folder it needs.
