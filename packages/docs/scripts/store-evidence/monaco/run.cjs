// npm install playwright-core@1.63.0 monaco-editor@0.52.2 && npx playwright-core install chromium
// node run.cjs [path/to/monaco-editor] > results.json
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { chromium } = require("playwright-core");
const base = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.dirname(require.resolve("monaco-editor/package.json"));
const sizes = [1, 10, 50];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "textbench-"));
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 800 },
      offline: true,
    });
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== "https://offline.invalid") return route.abort();
      if (url.pathname === "/")
        return route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><div id="editor" style="width:1100px;height:700px"></div><input type="file"><script src="/vs/loader.js"></script>',
        });
      if (url.pathname.startsWith("/vs/"))
        return route.fulfill({ path: path.join(base, "min", url.pathname) });
      return route.abort();
    });
    await page.goto("https://offline.invalid/");
    await page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          require.config({ paths: { vs: "/vs" } });
          require(["vs/editor/editor.main"], () => {
            window.editorInstance = monaco.editor.create(
              document.getElementById("editor"),
              { model: null, minimap: { enabled: false }, wordWrap: "off" },
            );
            resolve();
          }, reject);
        }),
    );
    for (const size of sizes) {
      const file = path.join(dir, size + ".txt");
      const lines = size * 8192;
      const data = Buffer.alloc(size * 1048576);
      for (let i = 1; i <= lines; i++)
        data.write(
          (
            "row-" +
            String(i).padStart(8, "0") +
            " " +
            (i === lines ? "needle_xyz" : "abcdefghij") +
            " "
          ).padEnd(127, "x") + "\n",
          (i - 1) * 128,
        );
      fs.writeFileSync(file, data);
    }
    const report = {
      cpu: os.cpus()[0].model,
      os: os.version(),
      node: process.version,
      playwright: require(pw + "/package.json").version,
      chromium: browser.version(),
      monaco: require(path.resolve(base, "package.json")).version,
      description:
        "Standalone Monaco, Chromium headless offline, plaintext ASCII LF 128 bytes per row. Warm editor. Open measures File.text through model creation, attach and synchronous render (excludes disk picker, paint, and app startup). Find measures mean time per call over 100 repeated case-sensitive model.findMatches over full document for one literal in last data row. Each size gets one discarded warm-up, then seven trials.",
      trials: [],
      medians: [],
    };
    for (let trial = 0; trial <= 7; trial++)
      for (const size of sizes.map((_, i) => sizes[(i + trial) % 3])) {
        await page
          .locator("input")
          .setInputFiles(path.join(dir, size + ".txt"));
        const row = await page.evaluate(async (size) => {
          const editor = window.editorInstance,
            file = document.querySelector("input").files[0];
          const t0 = performance.now();
          const content = await file.text();
          const model = monaco.editor.createModel(content, "plaintext");
          editor.setModel(model);
          editor.render(true);
          const openMs = performance.now() - t0;
          const lines = size * 8192;
          const rendered = document.querySelector(
            ".view-lines .view-line",
          )?.textContent;
          if (
            !rendered?.startsWith("row-00000001") ||
            model.getLineCount() !== lines + 1 ||
            model.getValueLength() !== size * 1048576
          )
            throw Error("open verification failed " + rendered);
          const t1 = performance.now();
          let hits,
            verified = 0;
          for (let i = 0; i < 100; i++) {
            hits = model.findMatches(
              "needle_xyz",
              false,
              false,
              true,
              null,
              false,
            );
            if (
              hits.length === 1 &&
              hits[0].range.startLineNumber === lines &&
              hits[0].range.startColumn === 14
            )
              verified++;
          }
          const findMs = (performance.now() - t1) / 100;
          if (verified !== 100) throw Error("incorrect hit count");
          if (
            hits.length !== 1 ||
            hits[0].range.startLineNumber !== lines ||
            hits[0].range.startColumn !== 14
          )
            throw Error("find verification failed");
          editor.setModel(null);
          model.dispose();
          return {
            MiB: size,
            openMs,
            findMs,
            verified,
            hitLine: hits[0].range.startLineNumber,
          };
        }, size);
        console.error(trial, JSON.stringify(row));
        report.trials.push({ trial, ...row });
      }
    for (const size of sizes) {
      const median = (k) =>
        Number(
          report.trials
            .filter((r) => r.trial && r.MiB === size)
            .map((r) => r[k])
            .sort((a, b) => a - b)[3]
            .toFixed(3),
        );
      report.medians.push({
        MiB: size,
        openMs: median("openMs"),
        findMs: median("findMs"),
      });
    }
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await browser.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
