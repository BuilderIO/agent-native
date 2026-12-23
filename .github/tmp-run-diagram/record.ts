import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const tmp = process.env.RUNNER_TEMP!;
const require = createRequire(join(tmp, "tools/package.json"));
const { chromium } = require("playwright-core");
const evidence = join(tmp, "evidence");
const drawing = JSON.parse(
  readFileSync(new URL("request.excalidraw", import.meta.url), "utf8"),
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({
  viewport: { width: 1280, height: 760 },
  deviceScaleFactor: 2,
});
const errors: string[] = [];
page.on("pageerror", (error: Error) => errors.push(error.name));
const encoder = spawn(
  "ffmpeg",
  [
    "-loglevel",
    "error",
    "-y",
    "-f",
    "image2pipe",
    "-framerate",
    "60",
    "-vcodec",
    "png",
    "-i",
    "pipe:0",
    "-an",
    "-vf",
    "fps=30,scale=1280:760:flags=lanczos,setsar=1",
    "-c:v",
    "libx264",
    "-threads",
    "2",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "17",
    "-maxrate",
    "1800k",
    "-bufsize",
    "900k",
    "-movflags",
    "+faststart",
    join(evidence, "demo.mp4"),
  ],
  { stdio: ["pipe", "ignore", "inherit"] },
);
const done = once(encoder, "close");
try {
  await page.clock.install({ time: new Date() });
  await page.addInitScript((elements: unknown[]) => {
    localStorage.setItem("excalidraw", JSON.stringify(elements));
    localStorage.setItem(
      "excalidraw-state",
      JSON.stringify({
        zoom: { value: 1 },
        scrollX: 0,
        scrollY: 0,
        zenModeEnabled: true,
      }),
    );
  }, drawing.elements);
  await page.goto("http://127.0.0.1:4927/");
  const overlay = page.locator("canvas.run-diagram");
  await overlay.waitFor();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.clock.pauseAt(
    new Date(await page.evaluate(() => Date.now() + 1500)),
  );
  await page.clock.runFor(600);
  // Reflect the mouse events in screenshots, which omit the OS pointer.
  await page.evaluate(() => {
    const cursor = document.createElement("div");
    cursor.id = "capture-cursor";
    cursor.style.cssText =
      "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transform-origin:2px 2px;filter:drop-shadow(0 2px 2px #0005)";
    cursor.innerHTML =
      '<svg width="30" height="36"><path d="M2 2L3 28L10 21L16 33L22 30L16 18L26 18Z" stroke="white" stroke-width="2" stroke-linejoin="round" fill="#161625"/></svg>';
    document.body.append(cursor);
  });
  type Point = { x: number; y: number };
  const screen = (x: number, y: number) => ({ x, y });
  const originals = screen(328, 444);
  let pos = originals,
    down = false,
    count = 0;
  async function capture(name?: string) {
    await page.evaluate(
      ({ x, y, pressed }: { x: number; y: number; pressed: boolean }) => {
        document.getElementById("capture-cursor")!.style.transform =
          "translate(" +
          (x - 2) +
          "px," +
          (y - 2) +
          "px) scale(" +
          (pressed ? 0.78 : 1) +
          ")";
      },
      { ...pos, pressed: down },
    );
    const frame = await page.screenshot({ type: "png", scale: "device" });
    if (name) writeFileSync(join(evidence, name + ".png"), frame);
    if (!encoder.stdin.write(frame)) await once(encoder.stdin, "drain");
    count++;
    await page.clock.runFor(
      Math.round((count * 1000) / 60) - Math.round(((count - 1) * 1000) / 60),
    );
  }
  async function hold(n: number) {
    for (let i = 0; i < n; i++) await capture();
  }
  async function move(next: Point, n: number) {
    const start = pos;
    for (let i = 1; i <= n; i++) {
      const t = (1 - Math.cos((Math.PI * i) / n)) / 2;
      pos = {
        x: start.x + (next.x - start.x) * t,
        y: start.y + (next.y - start.y) * t,
      };
      await page.mouse.move(pos.x, pos.y);
      await capture();
    }
  }
  async function click() {
    down = true;
    await page.mouse.down();
    await hold(4);
    down = false;
    await page.mouse.up();
    await hold(4);
  }
  const play = page.getByTitle("Run diagram", { exact: true });
  async function start() {
    await move(originals, 21);
    await click();
    const rect = await play.boundingBox({ timeout: 2500 });
    assert.ok(rect);
    await move({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }, 15);
    await click();
  }
  // Inspect the overlay itself, away from the arrow, at each destination.
  async function hit(y: number) {
    return overlay.evaluate(
      (cv: HTMLCanvasElement, p: Point) => {
        const d = cv.width / innerWidth;
        const pixels = cv
          .getContext("2d")!
          .getImageData((p.x - 16) * d, (p.y - 10) * d, 32 * d, 20 * d).data;
        return pixels.some((v, i) => i % 4 === 3 && v > 20);
      },
      screen(1201, y),
    );
  }
  await page.mouse.click(originals.x, originals.y);
  await page.clock.runFor(100);
  const button = await play.boundingBox({ timeout: 2500 });
  assert.ok(button);
  pos = { x: button.x + button.width / 2, y: button.y + button.height / 2 };
  await page.mouse.click(pos.x, pos.y);
  await page.clock.runFor(900);
  await capture("preview-1");
  await hold(57);
  assert.ok(await hit(309));
  assert.ok(!(await hit(447)));
  assert.ok(await hit(585));
  await hold(16);
  await move(screen(985, 309), 25);
  await click();
  await move(screen(1020, 309), 13);
  down = true;
  await page.mouse.down();
  await hold(4);
  await move(screen(1020, 447), 35);
  await hold(5);
  down = false;
  await page.mouse.up();
  await hold(10);
  await start();
  await hold(50);
  await capture("rerouted");
  await hold(57);
  assert.ok(await hit(447));
  assert.ok(!(await hit(309)));
  assert.ok(await hit(585));
  await capture("preview-2");
  await hold(20);
  // Restore the first binding with the editor's own undo and replay to the
  // opening instant so the Store loop has a matching start and end.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+z");
  await hold(12);
  await start();
  await hold(50);
  await capture("end");
  assert.ok(count >= 240 && count <= 480);
  encoder.stdin.end();
  assert.equal((await done)[0], 0);
  assert.deepEqual(errors, []);
  console.log(count, "frames captured at 60 Hz");
} finally {
  if (encoder.exitCode === null) encoder.kill();
  await browser.close();
}
