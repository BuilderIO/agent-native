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
    for (const file of process.argv.slice(3)) {
      await p.goto("https://fixture.invalid/index.html?control");
      await p.waitForFunction(() => window.figcraft?.request);
      const res = await p.evaluate(
        async ({ name, data }) => {
          await window.figcraft.request("engine.execute", {
            command: "file.open",
            params: { name, data },
          });
          return await window.figcraft.request("document.inspect", {
            depth: 4,
          });
        },
        { name: path.basename(file), data: fs.readFileSync(file, "base64") },
      );
      fs.writeFileSync(
        path.basename(file) + ".json",
        JSON.stringify(res, null, 2),
      );
      await p.waitForTimeout(1300);
      await p.screenshot({ path: path.basename(file) + ".png" });
    }
  } finally {
    await b.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
