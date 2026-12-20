const fs = require("fs"),
  path = require("path"),
  { chromium } = require("playwright-core");
const { values, positionals } = require("node:util").parseArgs({
  options: { trials: { type: "string", default: "9" } },
  allowPositionals: true,
});
const trials = Number(values.trials);
if (!Number.isSafeInteger(trials) || trials < 1 || positionals.length < 2) {
  throw new Error(
    "Usage: node run.cjs [--trials N] stock-directory file.fig ...",
  );
}
const root = path.resolve(positionals[0]);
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
    const report = {
      utc: new Date().toISOString(),
      browser: b.version(),
      cpu: require("os").cpus()[0].model,
      files: [],
    };
    for (const file of positionals.slice(1)) {
      const bytes = fs.readFileSync(file);
      const row = {
        name: path.basename(file),
        bytes: bytes.length,
        sha256: require("crypto")
          .createHash("sha256")
          .update(bytes)
          .digest("hex"),
        trials: [],
      };
      report.files.push(row);
      for (let i = 0; i < trials; i++) {
        await p.goto("https://fixture.invalid/index.html?control");
        await p.waitForFunction(() => window.figcraft?.request);
        await p.evaluate(() => {
          Object.defineProperty(window, "Worker", { value: undefined });
          return import("/engine.js").then(() => true);
        });
        await p.route("https://fixture.invalid/data.txt", (r) =>
          r.fulfill({ body: bytes.toString("base64") }),
        );
        const trial = await p.evaluate(
          async ({ name, i }) => {
            const data = await (await fetch("/data.txt")).text();
            const row = { i };
            for (const app of i % 2
              ? ["FigCraft", "OpenPencil"]
              : ["OpenPencil", "FigCraft"]) {
              try {
                const t = performance.now();
                if (app === "FigCraft") {
                  const res = await window.figcraft.request("engine.execute", {
                    command: "file.open",
                    params: { name, data },
                  });
                  row[app] = { ms: performance.now() - t, res };
                } else {
                  const graph = await window.parseFigFile(
                    Uint8Array.fromBase64(data).buffer,
                    { populate: "all" },
                  );
                  row[app] = {
                    ms: performance.now() - t,
                    pages: graph.getPages().map((x) => x.name),
                    nodes: Array.from(graph.getAllNodes()).length,
                  };
                }
              } catch (e) {
                row[app] = { error: String(e).slice(0, 180) };
              }
            }
            return row;
          },
          { name: row.name, i },
        );
        await p.unroute("https://fixture.invalid/data.txt");
        row.trials.push(trial);
        console.error(row.name, JSON.stringify(trial).slice(0, 700));
        if (!trial.OpenPencil.ms || !trial.FigCraft.ms) break;
      }
      fs.writeFileSync("results.json", JSON.stringify(report, null, 2));
    }
  } finally {
    await b.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
