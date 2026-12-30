// Use a new folder with Node 26. Run these commands beside this file.
// npm install --legacy-peer-deps playwright@1.63.0 esbuild@0.28.2 mermaid@11.15.0 @excalidraw/mermaid-to-excalidraw@2.2.2 @excalidraw/excalidraw@0.18.1 react@19.3.0 react-dom@19.3.0
// npx playwright install chromium
// node diagram-export.mjs > my-results.json

import os from "node:os";

import { build } from "esbuild";
import { chromium } from "playwright";
const { outputFiles } = await build({
  stdin: {
    contents: `import mermaid from "mermaid/dist/mermaid.esm.min.mjs"
import {parseMermaidToExcalidraw} from "@excalidraw/mermaid-to-excalidraw"
import {convertToExcalidrawElements,exportToSvg} from "./node_modules/@excalidraw/excalidraw/dist/prod/index.js"
Object.assign(window,{mermaid,parseMermaidToExcalidraw,convertToExcalidrawElements,exportToSvg})
mermaid.initialize({startOnLoad:false})`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  define: {
    "process.env.NODE_ENV": '"production"',
    "import.meta.url": '"https://offline.invalid/index.js"',
  },
  loader: { ".woff2": "dataurl", ".css": "empty" },
  logLimit: 3,
});
const b = await chromium.launch();
const data = {
  date: new Date().toISOString().slice(0, 10),
  machine: os.cpus()[0].model,
  platform: os.platform(),
  node: process.version,
  browser: b.version(),
  versions: { Mermaid: "11.15.0", Excalidraw: "0.18.1", converter: "2.2.2" },
  tests: [],
};
try {
  const p = await b.newPage({ offline: true });
  await p.route("**/*", (r) => r.abort());
  await p.addScriptTag({ content: outputFiles[0].text });
  for (const [count, edit, mode = "render"] of [
    [127, false, "first"],
    [127, false, "reopen"],
    [7, false],
    [31, false],
    [127, false],
    [255, false],
    [127, true],
  ]) {
    const source =
      "flowchart TD\n" +
      Array.from(
        { length: count - 1 },
        (_, i) =>
          "N" +
          Math.floor(i / 2) +
          "[Module " +
          String(Math.floor(i / 2)).padStart(3, "0") +
          "] --> N" +
          (i + 1) +
          "[Module " +
          String(i + 1).padStart(3, "0") +
          "]",
      ).join("\n");
    const test = { count, edit, mode, source, runs: [] };
    for (let i = 0; i < 13; i++)
      for (const tool of i % 2
        ? ["Excalidraw", "Mermaid"]
        : ["Mermaid", "Excalidraw"]) {
        const page = mode === "first" ? await b.newPage({ offline: true }) : p;
        if (page !== p) {
          await page.route("**/*", (r) => r.abort());
          await page.addScriptTag({ content: outputFiles[0].text });
        }
        const row = await page.evaluate(
          async ({ tool, source, count, edit, i, mode }) => {
            const convert = async () => {
              const { elements, files } =
                await parseMermaidToExcalidraw(source);
              return {
                elements: convertToExcalidrawElements(elements),
                files: files || {},
              };
            };
            const config =
              edit && tool === "Excalidraw" ? await convert() : null;
            // Reopen an existing drawing from in-memory bytes, including decoding.
            const saved =
              mode === "reopen"
                ? new TextEncoder().encode(
                    tool === "Mermaid"
                      ? source
                      : JSON.stringify(await convert()),
                  )
                : null;
            const start = performance.now();
            const decoded = saved ? new TextDecoder().decode(saved) : null;
            let svg;
            if (tool === "Mermaid")
              svg = (
                await mermaid.render(
                  "d" + i,
                  (decoded ?? source) +
                    (edit ? "\nclassDef default stroke:#d62728" : ""),
                )
              ).svg;
            else {
              const data = decoded
                ? JSON.parse(decoded)
                : config || (await convert());
              if (edit)
                data.elements = data.elements.map((e) =>
                  e.type === "rectangle" ? { ...e, strokeColor: "#d62728" } : e,
                );
              svg = (
                await exportToSvg({
                  ...data,
                  appState: { exportEmbedScene: false },
                  skipInliningFonts: true,
                })
              ).outerHTML;
            }
            const ms = performance.now() - start;
            const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
            let colored = 0;
            if (edit) {
              const host = document.createElement("div");
              host.innerHTML = svg;
              document.body.append(host);
              colored =
                tool === "Mermaid"
                  ? [...host.querySelectorAll(".node rect")].filter(
                      (e) => getComputedStyle(e).stroke === "rgb(214, 39, 40)",
                    ).length
                  : host.querySelectorAll('path[stroke="#d62728"]').length;
              host.remove();
            }
            return {
              tool,
              warmup: i === 0,
              ms: +ms.toFixed(2),
              labels: Array.from(
                { length: count },
                (_, i) => "Module " + String(i).padStart(3, "0"),
              ).filter((k) => doc.documentElement.textContent.includes(k))
                .length,
              valid: doc.documentElement.localName === "svg",
              ...(edit ? { colored } : {}),
            };
          },
          { tool, source, count, edit, i, mode },
        );
        if (page !== p) await page.close();
        test.runs.push(row);
        if (
          !row.valid ||
          row.labels !== count ||
          (edit && row.colored !== count)
        )
          throw new Error(JSON.stringify(row));
      }
    data.tests.push(test);
  }
  console.log(JSON.stringify(data, null, 2));
} finally {
  await b.close();
}
