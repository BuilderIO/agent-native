const fs = require("fs"),
  path = require("path"),
  { chromium } = require("playwright-core");
const root = path.resolve(process.argv[2]);
require("esbuild").buildSync({
  entryPoints: ["entry.js"],
  bundle: true,
  outfile: "engine.js",
  format: "esm",
  alias: {
    "node:path": "path-browserify",
    "node:url": "./url.js",
    "node:process": "process/browser",
  },
  external: ["node:*", "module"],
});
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({
      offline: true,
      viewport: { width: 1360, height: 900 },
    });
    p.on("console", (m) => console.error(m.text().slice(0, 200)));
    p.on("requestfailed", (r) =>
      console.error(r.url().slice(0, 150), r.failure()),
    );
    p.on("pageerror", (e) => console.error(e.message.slice(0, 220)));
    await p.route("**/*", (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== "https://fixture.invalid") return r.abort();
      let f = path.join(root, u.pathname);
      if (u.pathname === "/engine.js") f = "engine.js";
      if (u.pathname === "/harfbuzz.wasm")
        f = "node_modules/harfbuzzjs/dist/harfbuzz.wasm";
      if (!fs.existsSync(f)) {
        console.error(u.pathname);
        return r.abort();
      }
      return r.fulfill({
        path: path.resolve(f),
        ...(u.pathname === "/engine.js"
          ? { contentType: "text/javascript" }
          : {}),
      });
    });
    await p.goto("https://fixture.invalid/index.html?control");
    await p.waitForFunction(() => window.figcraft?.request);
    await p.evaluate(() => import("/engine.js").then(() => true));
    const report = {
      utc: new Date().toISOString(),
      browser: b.version(),
      cpu: require("os").cpus()[0].model,
      trials: [],
    };
    for (const [id, markup] of Object.entries(require("./cases.json"))) {
      const size = 8;
      const source =
        '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">' +
        markup +
        "</svg>";
      fs.writeFileSync(id + ".svg", source);
      for (let trial = 0; trial < 2; trial++) {
        for (const name of trial % 2
          ? ["FigCraft", "OpenPencil"]
          : ["OpenPencil", "FigCraft"]) {
          const row = await p.evaluate(
            async ({ source, name, size, id }) => {
              const cmd = (command, params = {}) =>
                window.figcraft.request("engine.execute", { command, params });
              const { SceneGraph, createSVGNodes, renderNodesToSVG } =
                window.pencil;
              const graph = new SceneGraph(),
                page = graph.getPages()[0].id;
              if (name === "FigCraft") await cmd("file.new");

              let output;
              if (name === "FigCraft") {
                const frame = await cmd("file.import", {
                  name: "tiles.svg",
                  data: btoa(source),
                  x: 0,
                  y: 0,
                });
                const bytes = await cmd("file.exportSvg", { ids: [frame.id] });
                output = atob(bytes.data);
              } else {
                const frame = createSVGNodes(graph, page, source, {
                  transparentFrame: true,
                });
                output = renderNodesToSVG(graph, page, [frame.id]);
              }

              const raster = async (svg) => {
                const img = new Image();
                img.src = "data:image/svg+xml;base64," + btoa(svg);
                await img.decode();
                const c = document.createElement("canvas");
                c.width = c.height = size * 12;
                const ctx = c.getContext("2d");
                ctx.drawImage(img, 0, 0, c.width, c.height);
                return ctx.getImageData(0, 0, c.width, c.height).data;
              };
              const a = await raster(source),
                b = await raster(output);
              let diff = 0;
              for (let j = 0; j < a.length; j += 4)
                if (
                  a[j] !== b[j] ||
                  a[j + 1] !== b[j + 1] ||
                  a[j + 2] !== b[j + 2] ||
                  a[j + 3] !== b[j + 3]
                )
                  diff++;
              return { diff, output };
            },
            { source, name, size, id },
          );
          if (!trial) fs.writeFileSync(name + "-" + id + ".svg", row.output);
          delete row.output;
          report.trials.push({ name, id, trial, ...row });
          console.error(name, id, trial, row);
        }
      }
    }
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await b.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
