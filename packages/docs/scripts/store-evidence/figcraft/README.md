# FigCraft opening and PDF export

Install playwright-core@1.63.0 with Chromium (npx playwright-core install chromium). Run node run.cjs /path/to/figcraft-web-dist /path/to/fieldwork.figcraft in a temporary project. The first argument must be a trusted release directory with index.html, JS and WASM files, and the FigCraft control API. The second is the six-frame public sample.

The tested FigCraft build used checkout f06c27840905765f90093251a72b0d800afb3be3 with Agent-Native integration, without the optional page-order mod. WASM SHA-256 66896b73fdce67a1b9f9080322019ac49cb2c14925e7b81f42c0ed2a71e8767e. Offline Chromium used a software graphics backend on the Apple M4 Max.

For each trial, reload the editor and wait for the command API. Measure file.open from in-memory Base64 to command completion, then file.exportFramesPdf through receipt of Base64 data in memory. These timings include JavaScript bridge overhead. They exclude application startup, screen paint, the file picker and disk access. Check the PDF header, six-page count and EOF marker. This checks structure only. Discard the first warm-up trial and report the median of the next seven. No Figma comparison was measured.

[Recorded runs](results.json) · [Runner](run.cjs) · [Six-frame design](../../../public/store-preview/samples/fieldwork.figcraft)
