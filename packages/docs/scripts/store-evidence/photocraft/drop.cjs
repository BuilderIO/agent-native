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
      const result = await p.evaluate(async (data) => {
        const dt = new DataTransfer();
        dt.items.add(
          new File([Uint8Array.fromBase64(data)], "Riviera.psd", {
            type: "image/vnd.adobe.photoshop",
          }),
        );
        const canvas = document.getElementById("photocraft_canvas");
        const opts = {
          dataTransfer: dt,
          bubbles: true,
          cancelable: true,
          clientX: 660,
          clientY: 12,
        };
        const orig = window.agentNative.selected;
        return new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(Error("no layer")), 5000);
          window.agentNative.selected = function (raw) {
            const now = performance.now();
            const title = JSON.parse(raw).item?.title;
            if (title === "Spring / Title") {
              clearTimeout(timer);
              resolve({ openMs: now - start, title });
            }
            return orig.call(this, raw);
          };
          const start = performance.now();
          for (const ev of ["dragenter", "dragover", "drop"])
            canvas.dispatchEvent(new DragEvent(ev, opts));
        });
      }, data);
      results.trials.push(result);
      console.error(i, result);
      if (i === 7) {
        await p.waitForTimeout(800);
        await p.screenshot({ path: "shot.png" });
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
