# Will a flowchart look the same offline?

Both PNGs kept their original appearance. The tldraw SVG included its handwriting font. The Excalidraw SVG needed a separate font file to match the original. If someone needs to move the boxes, share the editable board too.

## Board reload

On December 20, 2026, we opened cached copies of the two web editors while signed out and offline. In each editor we made three 180 × 110 rectangles with blue, red and green outlines, labeled them Plan, Review and Ship using the default text style, and connected them with two right-facing arrows. We attached both ends of each arrow to the boxes.

We reloaded the same tab before exporting. In both editors, all four arrow endpoints still referenced the correct shape IDs. All nine tldraw records survived unchanged. Excalidraw restored all eight records and changed five empty `boundElements` values from `null` to `[]`. This check concerns the saved board. Seeing an arrow in an exported image alone cannot establish that it will follow a box when moved.

## Standalone images

We used each editor’s export menu to download a PNG and an SVG, then opened each file in a fresh offline Chromium session at 1760 × 800. All four images displayed all three labels, both arrows and the three outline colors. Each PNG reproduced its own pixels exactly on reopening.

- **tldraw** embedded 153,500 bytes of Shantell Sans in WOFF2 format. Its labels used `tldraw_draw` inside SVG `foreignObject` elements. Chromium showed the handwritten labels offline.
- **Excalidraw** referenced an [external Excalifont file](https://esm.sh/@excalidraw/excalidraw/dist/prod/fonts/Excalifont/Excalifont-Regular-a88b72a24fb54c9f94e3b5fdaa7481c9.woff2) through `@font-face`. Offline, the labels remained readable in a sans-serif fallback. We served the cached 24,956-byte WOFF2 file at that exact URL and reopened the unchanged SVG. The handwriting returned. Only the labels changed.

We tested standalone files in one browser. Pasting into another app, opening in other SVG viewers, reimporting a drawing and editing exported connectors were outside this check. The [96-rectangle speed comparison](README.md) used a separate board.

## Builds and export checksums

Apple M2 Pro, macOS 26.5.2, Chromium Headless Shell 156.0.8078.4, Playwright 1.62.1, Node 24.24.0 and Sharp 0.35.6. The cached [tldraw](https://github.com/tldraw/tldraw) bundle was `index-kjZdSszi.js` (SHA-256 `3db6d640d3a9c84702c9ab23210a9beb27abf400c3f05895a919d4cbb6899765`). The [Excalidraw revision](https://github.com/excalidraw/excalidraw/tree/69172518099dde53f96febec45971759576f4c3a) used `index-9_ZP4zcW.js`.

| File           | Width × height |   Bytes | SHA-256                                                            |
| -------------- | -------------- | ------: | ------------------------------------------------------------------ |
| tldraw.svg     | 815 × 116      | 229,293 | `893a49c7865b996e2aad7d05fb8ab49e2e03b3f51c496d90a5607935e6eebf26` |
| tldraw.png     | 1,629 × 231    |  48,403 | `bb5563b4e6a6e58a9b7861a17a5e0400d7fa5fdbc0cb9fef28de8a220e266e9f` |
| Excalidraw.svg | 1,660 × 260    |   6,090 | `0edfd43c74c347ac305e2788acb54786c13fb93df48a95ba1af3fa1035b7cea8` |
| Excalidraw.png | 1,660 × 260    |  61,258 | `25a2167de6f4a7f6169e678435343284d79ada1c1279b0b583b8e1f5affc0ed9` |
