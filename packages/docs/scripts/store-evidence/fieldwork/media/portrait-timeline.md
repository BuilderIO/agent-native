# Moving through a vertical video

December 21, 2026 · M4 Max · CapCut 10.0.0 (10.0.0.4893) and FilmCraft 0.21.1 for Mac. We started on frame 179 of the same six-second clip and pressed Left Arrow or Home. Four of ten pairs per shortcut passed the memory checks.

Use a silent 720 × 1,280 H.264 clip with 180 frames at 30 fps. Burn the frame number and timecode into every picture. The clip’s SHA-256 was `82bc31d79e2596da377bc6973e1427c5ed6d4d181d241aeb69ab84bd9f52674c`. Fit the preview in each 1,600 × 980 point window. Press End and then Left Arrow before timing to verify frame 179 at 00:00:05:29. The measured Left Arrow should show 178 at 00:00:05:28. Reset separately for Home, which should show 000 at 00:00:00:00. Compare the burned-in digits in a 190 × 112 point area.

We discarded an interrupted series with only one usable step pair and no usable Home pairs. In the fresh series, we kept step rounds 5, 6, 7 and 8 and Home rounds 5, 6, 8 and 10. The other pairs had swap activity. Step round 9 also had page-outs.

We alternated which editor went first, reversing the starting order for the other action. After one warmup per task, we ran six pairs and added four to replace pairs lost to memory activity. The clock started at input dispatch and stopped at the second consecutive exact match to the target image. We checked the image again 280 ms later. Each editor had its own reference images. We required a matching start, normal memory pressure, unchanged page-out and swap counters and at least 50% CPU idle. We excluded both observations when a pair failed. Durations include input, rendering, polling and screen capture.

## Accepted observations in milliseconds

| Editor    | Task                    | Paired rounds in order         |
| --------- | ----------------------- | ------------------------------ |
| CapCut    | Step back one frame     | 40.443, 41.523, 35.236, 56.851 |
| CapCut    | Jump to the first frame | 43.180, 42.869, 41.849, 49.524 |
| FilmCraft | Step back one frame     | 37.573, 40.036, 44.086, 35.413 |
| FilmCraft | Jump to the first frame | 38.546, 41.198, 36.074, 42.304 |

Both Mac editors showed the correct frame in about 40 ms. Their medians were within 4 ms on both shortcuts. We checked the frame number in the picture because CapCut’s timeline clock advanced before the picture during setup. These results cover two shortcuts in an open clip. They do not measure playback or export.
