import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { join } from "node:path";

import { compare as foldCompare, foldRepo } from "./fold.mjs";
import {
  out,
  run,
  sleep as wait,
  start,
  tmp,
  toTop,
  wheel,
  windowTool,
} from "./lib.mjs";
import { compare as moveCompare, moveRepo } from "./move.mjs";

// The runner draws too few pictures a second. The takes are played and filmed eight times
// slower, animations included, and put back to normal speed afterwards.
let slow = 1;
const sleep = (ms) => wait(ms * slow);

export async function film(mod, app) {
  slow = 1;
  const isFold = mod === "vscode-fold-repeats";
  const folder = isFold ? foldRepo() : moveRepo();
  const s = await start({
    ...app,
    name: "film-" + mod,
    folder,
    settings: {
      "security.workspace.trust.enabled": false,
      "window.title": isFold
        ? "VS Code: new SDK name"
        : "VS Code: session list",
      "window.zoomLevel": isFold ? 1 : 0,
      "workbench.hover.delay": 60000,
      "workbench.activityBar.location": "hidden",
      "workbench.statusBar.visible": false,
      "workbench.layoutControl.enabled": false,
      "breadcrumbs.enabled": false,
      "editor.fontSize": 14,
      "editor.minimap.enabled": false,
      "editor.hover.enabled": "off",
      "editor.lightbulb.enabled": "off",
      "editor.cursorBlinking": "solid",
      "diffEditor.renderSideBySide": false,
    },
  });
  const { page, bounds } = s;
  for (const [part, key] of [
    ["sidebar", "Meta+b"],
    ["auxiliarybar", "Meta+Alt+b"],
    ["panel", "Meta+j"],
  ]) {
    if (await page.locator(`.part.${part}:visible`).count()) {
      await page.keyboard.press(key);
      await sleep(400);
    }
  }
  const pid = s.app.process().pid;
  const id = run(tmp, windowTool, "window", String(pid));
  const still = (name) =>
    run(
      tmp,
      "screencapture",
      "-x",
      "-o",
      "-l",
      id,
      join(out, mod + "-" + name + ".png"),
    );

  // The drawn pointer follows the pointer that the page gets, at the same places.
  const inner = await page.evaluate(() => [
    innerWidth,
    innerHeight,
    devicePixelRatio,
  ]);
  const factor = bounds.width / inner[0];
  const top = bounds.y + bounds.height - inner[1] * factor;
  const pointer = spawn(windowTool, ["cursor"], {
    stdio: ["pipe", "ignore", "inherit"],
  });
  let at = { x: 700, y: 660 };
  const put = async (x, y) => {
    at = { x, y };
    pointer.stdin.write(`${bounds.x + x * factor} ${top + y * factor}\n`);
    await page.mouse.move(x, y);
  };
  /** Speeds up and slows down on a slightly bent path, like a hand. */
  async function move(x, y, ms) {
    const from = at;
    const begin = performance.now();
    const bend = Math.min(24, Math.hypot(x - from.x, y - from.y) * 0.08);
    for (;;) {
      const t = Math.min(1, (performance.now() - begin) / (ms * slow));
      const e = t * t * t * (t * (6 * t - 15) + 10);
      await put(
        from.x + (x - from.x) * e,
        from.y + (y - from.y) * e - Math.sin(Math.PI * e) * bend,
      );
      if (t === 1) return;
      await wait(8);
    }
  }
  const press = async () => {
    await page.mouse.down();
    await sleep(70);
    await page.mouse.up();
  };
  const center = async (locator) => {
    const b = await locator.boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  console.log(
    "window",
    JSON.stringify(bounds),
    "page",
    inner.join(" "),
    "factor",
    factor,
  );

  const rest = [640, 540];
  const play = isFold ? await foldScene() : await moveScene();
  await put(...rest);
  await sleep(1200);
  still("preview-1");
  // One take for practice, so that everything it loads is ready, then the takes to choose from.
  await play();
  slow = 8;
  const session = await page.context().newCDPSession(page);
  await session.send("Animation.enable");
  await session.send("Animation.setPlaybackRate", { playbackRate: 1 / slow });
  await page.evaluate((slow) => {
    const now = performance.now.bind(performance);
    const frame = requestAnimationFrame.bind(window);
    const start = now();
    const slower = (t) => start + (t - start) / slow;
    performance.now = () => slower(now());
    window.requestAnimationFrame = (work) => frame((t) => work(slower(t)));
  }, slow);
  page.setDefaultTimeout(60000);
  for (const take of [1, 2]) {
    const ready = join(tmp, `ready-${mod}-${take}`);
    const child = spawn(
      join(tmp, "record"),
      [id, join(out, `${mod}-take-${take}.mp4`), ready, "85", String(pid)],
      { stdio: "inherit" },
    );
    const done = once(child, "close");
    for (
      let i = 0;
      i < 400 && !existsSync(ready) && child.exitCode === null;
      i++
    )
      await wait(50);
    assert(existsSync(ready), "The recorder did not start");
    await wait(1500);
    const begin = performance.now();
    await play();
    console.log(
      "take",
      take,
      ((performance.now() - begin) / 1000).toFixed(2),
      "s",
    );
    assert.equal((await done)[0], 0);
  }
  pointer.stdin.end();
  await s.close();

  /** Turns the wheel in small steps, like two fingers on a trackpad. */
  async function scroll(distance, ms) {
    const begin = performance.now();
    let done = 0;
    for (;;) {
      const t = Math.min(1, (performance.now() - begin) / (ms * slow));
      const next = Math.round(distance * t * t * t * (t * (6 * t - 15) + 10));
      if (next !== done) await wheel(page, at.x, at.y, next - done);
      done = next;
      if (t === 1) return;
      await wait(8);
    }
  }
  /** Where a line of code is now. Takes the match closest to the wanted height. */
  async function find(text, y) {
    return page.evaluate(
      ([text, wanted]) => {
        let best;
        for (const line of document.querySelectorAll(
          ".multiDiffEntry .view-line",
        ))
          if (line.textContent.replaceAll("\u00a0", " ").includes(text)) {
            // Editors that wait for reuse are kept far outside the window.
            const { y, height } = line.getBoundingClientRect();
            if (!height || y < -400 || y > innerHeight + 400) continue;
            if (
              best === undefined ||
              Math.abs(y - wanted) < Math.abs(best - wanted)
            )
              best = y;
          }
        return best;
      },
      [text, y],
    );
  }
  /** The same, once the last scroll is drawn. */
  async function settled(text, y) {
    let before = await find(text, y);
    for (let i = 0; i < 20; i++) {
      await wait(60);
      const now = await find(text, y);
      if (now === before) return now;
      before = now;
    }
    return before;
  }
  /** Brings a line of code to a height in the window. Returns how far the wheel turned. */
  async function bring(text, y, fromTop = true) {
    // The wheel only reaches the code when the pointer is over it.
    await put(...rest);
    if (fromTop && (await settled(text, y)) === undefined) await toTop(page);
    let turned = 0;
    let gain = 1;
    const path = [];
    for (let i = 0; i < 300; i++) {
      const now = await settled(text, y);
      if (now !== undefined && Math.abs(now - y) < 2) return turned;
      const step =
        now === undefined
          ? 320
          : Math.round((now - y) / gain) || Math.sign(now - y);
      await wheel(page, at.x, at.y, step);
      turned += step;
      await wait(60);
      const after = await settled(text, y);
      path.push([now, step, after].map((n) => Math.round(n ?? -1)).join(" "));
      if (now !== undefined && after !== undefined && after !== now)
        gain = Math.min(3, Math.max(0.2, (now - after) / step));
    }
    throw Error(`Not reached: ${text}. ${path.slice(-12).join(", ")}`);
  }

  async function foldScene() {
    await s.compare(foldCompare, "before", "after");
    const button = page
      .locator(
        '.editor-actions [aria-label*="Fold the Boring Changes"]:visible',
      )
      .first();
    await button.waitFor({ timeout: 90000 });
    // Around this line, a dozen files in a row change nothing but the new name.
    const line = "export function isLastAssistantMessageChunk";
    await bring(line, 300);
    await sleep(800);
    still("open");
    const row = page.locator(
      ".multi-diff-editor-with-file-list-editor > .repeated-edits .repeated-row",
    );
    // The list for the second picture.
    await button.click();
    await row.waitFor();
    await sleep(900);
    still("folded");
    await row.locator(".repeated-edit").click();
    await s.quick.waitFor();
    await page.keyboard.type("agent", { delay: 60 });
    await sleep(900);
    still("preview-2");
    await page.keyboard.press("Escape");
    await row.locator(".repeat-unfold").click();
    await row.waitFor({ state: "detached" });
    await sleep(900);
    await bring(line, 300);
    return async () => {
      await sleep(300);
      await move(...(await center(button)), 800);
      await press();
      await row.waitFor();
      await sleep(500);
      await move(...rest, 750);
      await sleep(900);
      await move(...(await center(row.locator(".repeat-unfold"))), 800);
      await sleep(150);
      await press();
      await row.waitFor({ state: "detached" });
      await move(...rest, 800);
      await sleep(900);
    };
  }

  async function moveScene() {
    await s.compare(moveCompare, "before", "after");
    const button = page
      .locator('.editor-actions [aria-label*="Watch Code Move"]:visible')
      .first();
    await button.waitFor({ timeout: 90000 });
    // More room for the code that moves.
    await s.command("Toggle Files");
    await sleep(700);
    const line = "export class SessionsFlatList";
    const landed = page.locator(".code-move-row.destination:visible").first();
    const gone = async () => {
      await page
        .locator(".code-move-row")
        .first()
        .waitFor({ state: "detached" });
      await sleep(700);
    };
    await s.command("Show Moved Code Side by Side");
    await page.locator(".code-move-motion").waitFor();
    await sleep(900);
    still("pair");
    await page.keyboard.press("Escape");
    await gone();
    await bring(line, 300);
    still("diff");
    await button.click();
    await page.locator(".code-move-motion").waitFor();
    await page.locator(".code-move-motion").waitFor({ state: "detached" });
    await landed.waitFor();
    await sleep(700);
    still("folded");
    await button.click();
    await gone();
    still("back");
    const down = await bring(line, 300, false);
    return async () => {
      await sleep(200);
      await move(...(await center(button)), 650);
      await press();
      await move(...rest, 900);
      await page.locator(".code-move-motion").waitFor({ state: "detached" });
      await sleep(900);
      await move(...(await center(button)), 650);
      await press();
      await move(...rest, 650);
      await scroll(down, 800);
      const off = await settled(line, 300);
      if (off !== undefined && Math.abs(off - 300) > 2)
        await scroll(off - 300, 200);
      await bring(line, 300, false);
      await sleep(400);
    };
  }
}
