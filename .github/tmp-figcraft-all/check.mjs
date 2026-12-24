// Opens a built FigCraft in a clean headless Chrome and uses the mods through real key presses and menu items.
// Usage: check.mjs <built site> <pictures folder> <"classic stress …">
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright-core";

const [, , site, shots, want] = process.argv;
await mkdir(shots, { recursive: true });
const types = { ".html": "text/html", ".js": "text/javascript", ".wasm": "application/wasm" };
const server = createServer(async (q, r) => {
  const path = normalize(new URL(q.url, "http://x").pathname);
  try {
    const body = await readFile(join(site, path === "/" ? "index.html" : path));
    r.writeHead(200, { "content-type": types[extname(path === "/" ? "a.html" : path)] ?? "application/octet-stream" }).end(body);
  } catch { r.writeHead(404).end(); }
}).listen(0, "127.0.0.1");
await new Promise((ok) => server.once("listening", ok));
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
try {
  await page.goto(`http://127.0.0.1:${server.address().port}/?control`);
  await page.waitForFunction(() => window.figcraft?.request && !document.getElementById("figcraft_loading"), null, { timeout: 120_000 });
  const ask = (method, params = {}) => page.evaluate(([m, p]) => window.figcraft.request(m, p), [method, params]);
  const run = (id, params = {}) => page.evaluate(([m, p]) => window.figcraft.execute(m, p), [id, params]);
  let n = 0;
  const picture = async (name) => { await page.waitForTimeout(1200); await writeFile(join(shots, `${++n}-${name}.png`), await page.screenshot()); };
  const rect = async () => (await ask("ui.inspect")).canvas.rect;
  console.log("started");
  await run("file.new").catch((e) => console.log("file.new:", e.message));
  const made = await run("node.create", { type: "frame", name: "Buttons", width: 260, height: 70, x: 0, y: 0, children: [{ type: "text", text: "Upgrade workspace", props: { fontSize: 20 } }] });
  console.log("made", JSON.stringify(made).slice(0, 200));
  await page.locator("#figcraft_canvas").focus();
  const before = await ask("document.inspect");
  await picture("start");
  console.log("canvas", JSON.stringify(await rect()));

  const stress = async (label) => {
    const off = await page.screenshot();
    await page.keyboard.press("Alt+Shift+T");
    await picture(label + "-stress-on");
    const on = await page.screenshot();
    assert.ok(!on.equals(off), "Alt+Shift+T shows nothing");
    await page.keyboard.press("Escape");
    await picture(label + "-stress-off");
    assert.deepEqual(await ask("document.inspect"), before, "The design changed");
    const again = await ask("ui.menu.invoke", { id: "text.stressTest" });
    await picture(label + "-stress-menu");
    assert.ok(!(await page.screenshot()).equals(off), "The menu item shows nothing " + JSON.stringify(again));
    assert.deepEqual(await run("text.stressTest", { on: false }), { on: false });
    console.log("PASS stress test text", label);
  };
  if (want.includes("stress")) await stress("normal");
  if (want.includes("classic")) {
    const plain = await rect();
    console.log("menu", JSON.stringify(await ask("ui.menu.invoke", { id: "view.classicTools" })));
    await picture("classic-on");
    const docked = await rect();
    console.log("canvas", JSON.stringify(plain), "->", JSON.stringify(docked));
    assert.notDeepEqual(docked, plain, "Classic UI doesn't move the canvas");
    if (want.includes("stress")) await stress("classic");
    await ask("ui.menu.invoke", { id: "view.classicTools" });
    await picture("classic-off");
    assert.deepEqual(await rect(), plain);
    console.log("PASS Classic UI");
  }
  assert.equal(await page.locator("#figcraft_stopped").count(), 0);
  console.log("page errors", JSON.stringify(errors));
} catch (e) {
  await writeFile(join(shots, "failed.png"), await page.screenshot()).catch(() => {});
  console.log("page errors", JSON.stringify(errors));
  throw e;
} finally { await browser.close(); server.close(); }
