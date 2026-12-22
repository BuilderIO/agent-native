import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { parseArgs } from "node:util";

// Boot official PhotoCraft 0.24.6 web build (extracted launcher package) in headless Chromium.
// Serve the extracted official build on 127.0.0.1 and reject external requests.
import { chromium } from "playwright-core";

const { values, positionals } = parseArgs({
  options: {
    photocraft: { type: "string" },
    chromium: { type: "string" },
  },
  allowPositionals: true,
});
if (!values.photocraft)
  throw new Error("Supply --photocraft /path/to/web-release");
const DIR = path.resolve(values.photocraft);
if (!fs.existsSync(path.join(DIR, "index.html")))
  throw new Error("Missing PhotoCraft index.html");
const EXE = values.chromium;
const MIME = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".wasm": "application/wasm",
  ".css": "text/css",
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  let pn = url.pathname;
  if (pn.startsWith("/app/snippets/")) pn = pn.slice(4);
  const src = path.resolve(DIR, "." + pn);
  if (
    !src.startsWith(path.resolve(DIR) + path.sep) &&
    path.resolve(DIR) !== src
  ) {
    res.writeHead(404).end();
    return;
  }
  if (!fs.existsSync(src) || !fs.statSync(src).isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, {
    "Content-Type": MIME[path.extname(src)] || "application/octet-stream",
  });
  fs.createReadStream(src).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = "http://127.0.0.1:" + server.address().port;
console.log("origin", origin);

const browser = await chromium.launch({
  executablePath: EXE,
  headless: true,
  args: [],
});
async function trial(i) {
  const page = await browser.newPage({
    viewport: { width: 1560, height: 1020 },
    acceptDownloads: true,
  });
  try {
    await page.route("**/*", (r) =>
      new URL(r.request().url()).origin === origin ? r.continue() : r.abort(),
    );
    page.on("pageerror", (e) => console.log("error", String(e).slice(0, 170)));
    await page.addInitScript(() => {
      const orig = Object.getOwnPropertyDescriptor(
        HTMLCanvasElement.prototype,
        "getContext",
      ).value;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        const ctx = orig.call(this, type, ...args);
        if (this.id === "photocraft_canvas" && ctx) window.ctx = ctx;
        return ctx;
      };
      window.probes = {};
      let phase, start;
      document.addEventListener(
        "change",
        (e) => {
          if (e.target.type === "file") {
            phase = "open";
            start = performance.now();
          }
        },
        true,
      );
      document.addEventListener(
        "keydown",
        (e) => {
          if (e.ctrlKey && e.key.toLowerCase() === "i") {
            phase = "invert";
            start = performance.now();
          }
        },
        true,
      );
      const el = document.createElement("canvas");
      el.width = el.height = 1;
      const probe = el.getContext("2d", { willReadFrequently: true });
      const original = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) =>
        original((ts) => {
          cb(ts);
          if (!phase || !window.ctx) return;
          probe.drawImage(ctx.canvas, 650, 270, 1, 1, 0, 0, 1, 1);
          const p = probe.getImageData(0, 0, 1, 1).data;
          const [r, , b, a] = p;
          window.recent = Array.from(p);
          if (
            a === 255 &&
            ((phase === "open" && b > 160 && b - r > 110) ||
              (phase === "invert" && r > 135 && r - b > 30))
          ) {
            window.probes[phase] = {
              ms: performance.now() - start,
              pixel: Array.from(p),
            };
            phase = null;
          }
        });
    });
    await page.goto(origin + "/index.html");
    await page.waitForFunction(
      () => !document.getElementById("photocraft_loading"),
      null,
      { timeout: 45000 },
    );
    await page.waitForTimeout(700);
    console.log(
      "context",
      await page.evaluate(() => window.ctx?.constructor.name),
    );
    const picker = page.waitForEvent("filechooser", { timeout: 8000 });
    await page.keyboard.press("Control+o");
    await (await picker).setFiles(path.resolve("Summit.psd"));
    await page
      .waitForFunction(() => window.probes.open, null, { timeout: 7000 })
      .catch(() => {});
    await page.waitForTimeout(450);
    console.log(
      "opened",
      await page.evaluate(() => [window.probes, window.recent]),
    );
    await page.keyboard.press("Control+i");
    await page
      .waitForFunction(() => window.probes.invert, null, { timeout: 3200 })
      .catch(() => {});
    await page.waitForTimeout(450);
    if (!i) await page.screenshot({ path: "shots/at-invert.png" });
    console.log(
      "edit",
      await page.evaluate(() => [window.probes, window.recent]),
    );
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(1500);
    const data = await page.evaluate(() => window.probes);
    if (!data.open || !data.invert) throw Error("No pixel confirmation");
    const exportFile = async (name, fn) => {
      const ready = page.waitForEvent("download", { timeout: 35000 });
      const t = performance.now();
      await fn();
      const dl = await ready;
      const file = "web/Summit" + i + "." + name;
      await dl.saveAs(file);
      data[name] = {
        ms: performance.now() - t,
        bytes: fs.statSync(file).size,
        name: dl.suggestedFilename(),
      };
    };
    await page.keyboard.press("Control+f");
    await page.waitForTimeout(150);
    await page.keyboard.type("Quick Export as PNG");
    await page.waitForTimeout(300);
    await exportFile("png", () => page.keyboard.press("Enter"));
    await page.waitForTimeout(500);
    await page.keyboard.press("Control+Alt+Shift+w");
    await page.waitForTimeout(2400);
    await page.mouse.click(690, 308);
    await page.waitForTimeout(250);
    await page.mouse.click(548, 362);
    await page.waitForTimeout(1700);
    if (!i) await page.screenshot({ path: "shots/jpg.png" });
    await exportFile("jpg", () => page.mouse.click(1068, 790));
    console.log("ok", i, JSON.stringify(data));
    fs.appendFileSync(
      "large-web.jsonl",
      JSON.stringify({ round: i, ...data }) + "\n",
    );
  } finally {
    await page.close();
  }
}
try {
  for (let i = 0; i < Number(positionals[0] || 1); i++) await trial(i);
} finally {
  await browser.close();
  server.close();
}
