# Opening a five-layer PSD in PhotoCraft 0.24.6

Install playwright-core@1.63.0 and Chromium with npx playwright-core install chromium. Use node run.cjs /path/to/photocraft-web-dist /path/to/riviera.psd in a temporary project. Use a trusted PhotoCraft build with the Agent-Native selection bridge. The WASM used here had SHA-256 fd8b5a86b1ca37235be650357b970f9dbff939072c496065d1ed7b63a99b9fe7.

Each trial starts a fresh isolated browser context on loopback with external requests blocked. Drop the public 1100 × 1260 sample from memory after the editor loads. Measure until the app reports the first selection of its Spring / Title layer. This includes handling the file drop and opening the document, excluding browser and editor startup, disk read and final screen paint. Software rendering in headless Chromium. Discard one warm-up and take the median of the next seven trials. No Photoshop timings. The sample contains only raster layers.

[Seven runs after warm-up](results.json) · [Runner](run.cjs) · [Layered poster](../../../public/store-preview/samples/riviera.psd)

We used a separate browser context for every trial. Earlier trials that reused a browser context between page reloads gave a shorter median of about 176 ms, compared with 348 ms here. Do not compare these conditions as if they measured the same workflow.
