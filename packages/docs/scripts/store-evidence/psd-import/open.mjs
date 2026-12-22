import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { parseArgs } from "node:util";

// Boot official PhotoCraft 0.24.6 web build (extracted launcher package) in headless Chromium.
// Serve the extracted official build on 127.0.0.1 and reject external requests.
import { chromium } from "playwright-core";

const { values } = parseArgs({
  options: {
    handoff: { type: "boolean" },
    photocraft: { type: "string" },
    chromium: { type: "string" },
    debug: { type: "boolean" },
  },
  allowPositionals: false,
});
if (!values.photocraft)
  throw new Error("Supply --photocraft /path/to/web-release");
const DIR = path.resolve(values.photocraft);
if (!fs.existsSync(path.join(DIR, "index.html")))
  throw new Error("Missing PhotoCraft index.html");

const handoff = values.handoff;
const output = handoff ? "handoff/out" : "web";
const shots = handoff ? "handoff/shots" : "shots";
for (const dir of handoff
  ? [output, shots, "handoff/adobe"]
  : [output, shots]) {
  fs.mkdirSync(dir, { recursive: true });
  if (fs.readdirSync(dir).length)
    throw new Error("Expected an empty directory: " + dir);
}
const names = JSON.parse(fs.readFileSync("sources.json", "utf8")).map(
  (row) => row.id,
);
if (!names.length) throw new Error("No test files");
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

let browser;
try {
  browser = await chromium.launch({
    executablePath: EXE,
    headless: true,
    args: [],
  });

  async function run(id) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 980 },
      acceptDownloads: true,
    });
    try {
      await page.route("**/*", (r) =>
        new URL(r.request().url()).origin === origin ? r.continue() : r.abort(),
      );
      page.on("pageerror", (e) =>
        console.log(id, "error", String(e).slice(0, 90)),
      );
      await page.goto(origin + "/index.html");
      await page.waitForFunction(
        () => !document.getElementById("photocraft_loading"),
        null,
        { timeout: 45000 },
      );
      await page.waitForTimeout(550);
      const picker = page.waitForEvent("filechooser", { timeout: 8000 });
      await page.keyboard.press("Control+o");
      await (await picker).setFiles(path.resolve("input/" + id + ".psd"));
      await page.waitForTimeout(1250);
      if (handoff) {
        await page.keyboard.press("Control+Shift+n");
        await page.waitForTimeout(320);
        if (values.debug)
          await page.screenshot({ path: "handoff/shots/" + id + "-new.png" });
        await page.keyboard.press("Control+a");
        await page.keyboard.type("Handoff");
        await page.keyboard.press("Enter");
        await page.waitForTimeout(450);
        if (values.debug)
          await page.screenshot({ path: "handoff/shots/" + id + "-after.png" });
      } else {
        await page.screenshot({ path: "shots/" + id + ".png" });
        await page.keyboard.press("Control+f");
        await page.waitForTimeout(150);
        await page.keyboard.type("Quick Export as PNG");
        await page.waitForTimeout(200);
        if (values.debug) await page.screenshot({ path: id + "-palette.png" });
      }
      const download = page
        .waitForEvent("download", { timeout: 4500 })
        .catch(() => null);
      await page.keyboard.press(handoff ? "Control+s" : "Enter");
      const dl = await download;
      if (!dl) {
        await page.screenshot({ path: shots + "/" + id + "-end.png" });
        throw new Error("No download for " + id);
      }
      const file = path.join(
        output,
        handoff ? "check-" + id + ".psd" : id + ".png",
      );
      await dl.saveAs(file);
      if (!fs.statSync(file).size) throw new Error("Empty download for " + id);
      console.log(id, "download", dl.suggestedFilename());
    } finally {
      await page.close();
    }
  }
  for (let i = 0; i < names.length; i += 3)
    await Promise.all(names.slice(i, i + 3).map(run));
} finally {
  server.close();
  await browser?.close();
}
