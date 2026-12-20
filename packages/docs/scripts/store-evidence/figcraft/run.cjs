const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core"),
  fs = require("fs"),
  path = require("path");
const [dir, file] = process.argv.slice(2);
(async () => {
  const data = fs.readFileSync(file, "base64"),
    b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage({
      offline: true,
      viewport: { width: 1360, height: 900 },
    });
    p.on("console", (e) => console.error(e.text().slice(0, 150)));
    p.on("pageerror", (e) => console.error(e.message.slice(0, 100)));
    await p.route("**/*", (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== "https://fixture.invalid") return r.abort();
      let f = path.join(dir, u.pathname);
      return fs.existsSync(f) && fs.statSync(f).isFile()
        ? r.fulfill({ path: f })
        : r.abort();
    });
    const results = {
      date: new Date().toISOString(),
      browser: b.version(),
      cpu: require("os").cpus()[0].model,
      sha256: require("crypto")
        .createHash("sha256")
        .update(Buffer.from(data, "base64"))
        .digest("hex"),
      trials: [],
    };
    for (let i = 0; i < 8; i++) {
      await p.goto("https://fixture.invalid/index.html?control");
      await p.waitForFunction(
        () => window.figcraft?.request !== undefined,
        null,
        { timeout: 8500 },
      );
      const row = await p.evaluate(async (data) => {
        const run = (command, params = {}) =>
          window.figcraft.request("engine.execute", { command, params });
        const start = performance.now();
        await run("file.open", { name: "Fieldwork.figcraft", data });
        const opened = performance.now();
        const e = await run("file.exportFramesPdf");
        const exported = performance.now();
        const pdf = atob(e.data);
        if (
          !pdf.startsWith("%PDF") ||
          !pdf.includes("/Count 6") ||
          !pdf.includes("%%EOF")
        )
          throw Error("unexpected PDF");
        return {
          openMs: opened - start,
          exportMs: exported - opened,
          bytes: pdf.length,
          pages: e.pages,
        };
      }, data);
      results.trials.push(row);
      console.error(i, JSON.stringify(row));
    }
    for (const k of ["openMs", "exportMs"])
      results["median_" + k] = results.trials
        .slice(1)
        .map((r) => r[k])
        .sort((a, b) => a - b)[3];
    console.log(JSON.stringify(results, null, 2));
  } finally {
    await b.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
