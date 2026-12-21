# Layer selection in Photoshop and Compositor for Mac

On December 21, 2026 we opened one local, opaque 512 × 512 RGB PNG in
Photoshop 28.1.0 and [Compositor 1.9.5](https://github.com/robbietilton/Compositor/releases/tag/v1.9.5)
(build 91) on an M4 Max. Both windows measured 1,402 × 1,078 points with
the picture at 100%. Photoshop opened a locked Background and Compositor
opened a named layer. Both showed the entire raster.

## What changed on screen

- **Duplicate the layer.** Start with the single layer selected. Press
  Command-J. Look for a selected copy above the original with two identical
  thumbnails and both layers visible.
- **Undo the duplication.** Set up a fresh duplicate before starting the
  clock. Press Command-Z. Verify the original layer is selected and the
  panel is back to the single-layer reference.

We measured from native key dispatch through the second consecutive match
to a calibrated 242 × 144 point crop of the Layers panel. We checked the
starting pixels, focus, and the final pixels again after 280 ms. Both apps
had to finish within 1.6 seconds under normal memory pressure with unchanged
pageout and swap counters. The times include screen capture and display delay.

We excluded a warmup per task, then alternated the starting app for six
rounds. Compositor went first in the first duplicate round and Photoshop
went first in the first undo round. All 12 measured pairs passed. We left
zoom out before timing because the shortcuts used different increments.

| Task                 | Mac app    | Rounds 1–6 (ms)                                                      | Median (ms) |
| -------------------- | ---------- | -------------------------------------------------------------------- | ----------: |
| Duplicate the layer  | Photoshop  | 53.765709, 50.522, 52.078084, 41.145916, 38.164625, 44.615833        |      47.569 |
| Undo the duplication | Photoshop  | 49.881417, 47.545417, 52.701292, 53.168708, 44.938666, 57.79325      |      51.291 |
| Duplicate the layer  | Compositor | 133.89375, 146.941291, 133.373416, 136.673125, 133.65075, 129.669375 |     133.772 |
| Undo the duplication | Compositor | 117.8255, 141.305375, 131.762042, 127.832041, 117.022959, 123.500416 |     125.666 |

These results describe two layer commands on one small file. They do not
measure PSD fidelity, large documents, export or PhotoCraft performance.

## Recreate the image

Use zero-based coordinates. Set every pixel where x or y is divisible by
32 to white. For all other pixels let i = floor(x / 32) and j = floor(y / 32).
Use RGB values (20 + 14i, 25 + 14j, (31i + 73j) modulo 250). Write an
8-bit PNG without alpha. The encoded file we used had SHA-256
`fe9ee55df7eda941d4d67153b7749f82463173d35e8d085db81fa735fa8a2176`. Encoders may produce
different file bytes for the same pixels.
