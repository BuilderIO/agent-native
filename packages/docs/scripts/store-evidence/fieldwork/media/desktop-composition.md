# Checking a composition frame by frame

December 21, 2026 · M4 Max · After Effects 2027 (27.0.1.10) and EffectCraft 0.26.0 for Mac. Both viewers were at 100% and full resolution. All six pairs passed for each shortcut. We alternated which app went first after warmup and timed input through the second matching screen capture.

Build a composition from the same silent 1,280 × 720 H.264 file with 144 keyframes at 24 fps. Use 1,728 × 1,084 point windows and no selected layer. Reset with Home to 000 for each shortcut. Check a 348 × 231 point area containing the counter, timecode and progress marks. The last frame reads 00:00:05:23. We kept the 540 ms After Effects step in round 5. After Effects warned about available disk cache space during startup. No settings changed and no page-outs occurred during the trials.

These results apply only to the signed Mac releases. Both apps used the same input (SHA-256 `5a47deb46af719737bb9c29db0bd046cf7f1a39f0cdb6259a10b4ae7381930d7`). Each action had one excluded warmup pair and six alternating measured pairs. We dropped both results if memory pressure left normal, paging or swap counters changed, or CPU idle averaged below 50%. Each app had its own reference images. We required a matching start, two consecutive matching target captures and a further match at least 280 ms later. Times include input, drawing and capture. These narrow checks carry no speed grade.

## Accepted observations in milliseconds

| Mac app             | Task                    | Paired rounds in order                          |
| ------------------- | ----------------------- | ----------------------------------------------- |
| Adobe After Effects | Step forward one frame  | 90.352, 52.994, 67.424, 62.057, 539.933, 86.061 |
| Adobe After Effects | Jump to the final frame | 70.560, 62.623, 71.115, 62.773, 64.184, 69.440  |
| EffectCraft         | Step forward one frame  | 38.558, 45.380, 59.747, 35.217, 37.556, 41.304  |
| EffectCraft         | Jump to the final frame | 47.788, 60.433, 57.104, 38.773, 67.537, 54.805  |

EffectCraft reached the next frame sooner in six of six pairs and the last frame sooner in five. This simple composition had one video layer and no effects. Complex previews and exports may behave differently.
