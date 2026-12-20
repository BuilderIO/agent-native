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
    debug: { type: "boolean" },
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
const names = positionals;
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
    const ready = page
      .waitForEvent("download", { timeout: 4500 })
      .catch(() => null);
    await page.keyboard.press("Control+s");
    const dl = await ready;
    if (dl) {
      await dl.saveAs("handoff/out/check-" + id + ".psd");
      console.log(id, "download", dl.suggestedFilename());
    } else {
      await page.screenshot({ path: "handoff/shots/" + id + "-end.png" });
      console.log(id, "no download");
    }
  } catch (e) {
    console.log(id, e.message.slice(0, 90));
  } finally {
    await page.close();
  }
}
for (let i = 0; i < names.length; i += 3)
  await Promise.all(names.slice(i, i + 3).map(run));
await browser.close();
server.close();
