const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core"),
  fs = require("fs"),
  path = require("path");
const [dir, file] = process.argv.slice(2);
(async () => {
  const data = fs.readFileSync(file, "base64"),
    b = await chromium.launch({ headless: true });
  try {
    const server = require("node:http").createServer((req, res) => {
      const src = path.resolve(
        dir,
        "." + new URL(req.url, "http://127.0.0.1").pathname,
      );
      if (
        !src.startsWith(path.resolve(dir) + path.sep) ||
        !fs.existsSync(src) ||
        !fs.statSync(src).isFile()
      ) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, {
        "Content-Type":
          {
            ".html": "text/html",
            ".wasm": "application/wasm",
            ".js": "text/javascript",
          }[path.extname(src)] || "application/octet-stream",
      });
      fs.createReadStream(src).pipe(res);
    });
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    server.unref();
    const origin = "http://127.0.0.1:" + server.address().port;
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
      const p = await b.newPage({
        viewport: { width: 1360, height: 900 },
      });
      await p.route("**/*", (r) =>
        new URL(r.request().url()).origin === origin ? r.continue() : r.abort(),
      );
      await p.goto(origin + "/index.html");
      await p.waitForFunction(
        () => !document.getElementById("photocraft_loading"),
        null,
        { timeout: 15000 },
      );
      await p.waitForTimeout(500);
      const picker = p.waitForEvent("filechooser", { timeout: 4000 });
      await p.keyboard.press("Control+o");
      const chooser = await picker;
      await p.evaluate(() => {
        let start;
        document.addEventListener(
          "change",
          () => {
            start = performance.now();
          },
          true,
        );
        const orig = window.agentNative.selected;
        window.agentNative.selected = function (raw) {
          const now = performance.now(),
            title = JSON.parse(raw).item?.title;
          if (title === "Spring / Title" && start && !window.firstLayer)
            window.firstLayer = { openMs: now - start, title };
          return orig.call(this, raw);
        };
      });
      await chooser.setFiles({
        name: "Riviera.psd",
        mimeType: "image/vnd.adobe.photoshop",
        buffer: Buffer.from(data, "base64"),
      });
      await p.waitForFunction(() => window.firstLayer, null, { timeout: 5000 });
      const result = await p.evaluate(() => window.firstLayer);
      results.trials.push(result);
      console.error(i, result);
      {
        await p.waitForTimeout(800);
        await p.screenshot({ path: "shot" + i + ".png" });
      }
      await p.close();
    }
    results.medianMs = results.trials
      .slice(1)
      .map((x) => x.openMs)
      .sort((a, b) => a - b)[3];
    console.log(JSON.stringify(results, null, 2));
  } finally {
    await b.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
