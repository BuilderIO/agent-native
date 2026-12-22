# Opening a five-layer PSD in PhotoCraft 0.24.6

Install playwright-core@1.63.0 and Chromium with npx playwright-core install chromium. Use node run.cjs /path/to/photocraft-web-dist /path/to/riviera.psd in a temporary project. Use a trusted PhotoCraft build with the Agent-Native selection bridge. The WASM used here had SHA-256 fd8b5a86b1ca37235be650357b970f9dbff939072c496065d1ed7b63a99b9fe7.

[Recorded results](results.json) · [Runner](run.cjs) · [Layered poster](../../../public/store-preview/samples/riviera.psd)

Each trial starts an isolated Chromium context with software rendering on an Apple M4 Max. Only the local editor can load. After the editor starts, use Ctrl+O and supply the PSD from memory. Start at the file input’s change event. Stop when the app reports the first selection of the Spring / Title layer. This excludes app startup, disk access, time spent choosing the file and final screen paint.

The sample contains five raster layers. All eight screenshots showed a single Riviera tab. Discard the warm-up and take the median of seven trials. The [Photoshop run](photoshop/README.md) used the same machine, poster and layer name. Photoshop read from disk while PhotoCraft received the file in memory. These timings cannot establish an overall speed ranking.

We excluded a [simulated drop](drop.cjs) from the reported result. Its [trials](drop.json) measured a different path and the final screenshot showed two tabs for one drop. We have not established whether that happens with a physical file drag.
