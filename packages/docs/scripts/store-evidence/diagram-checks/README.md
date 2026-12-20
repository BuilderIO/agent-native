# From Mermaid text to an editable drawing

December 2026 · [12 checks](results.json) · [Runner](run.mjs) · [Browser entry](entry.ts)

We changed the [returns policy](fixtures/returns-flow.mmd), rendered SVG and converted the source to Excalidraw shapes. Editing those shapes did not update the original Mermaid text. We also saved and restored an [editable scene](fixtures/bug-triage.excalidraw). The browser blocked external requests. These checks cover the libraries, not hosted collaboration, Miro, or the full Mermaid Live Editor interface.

Copy this folder to a temporary directory and run the following with Node 26.

```sh
npm install esbuild@0.28.2 playwright-core@1.63.0 mermaid@11.15.0 @excalidraw/excalidraw@0.18.1 @excalidraw/mermaid-to-excalidraw@2.2.2
npx playwright-core install chromium
npx esbuild entry.ts --bundle --define:process.env.NODE_ENV='"production"' --outfile=bundle.js
node run.mjs
```

The offline run could not fetch Excalifont. The assertions check diagram data and SVG labels, not exact font rendering.
