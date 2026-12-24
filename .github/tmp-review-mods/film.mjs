import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";

import {
  allowance,
  out,
  run,
  sleep as wait,
  start,
  tmp,
  windowTool,
} from "./lib.mjs";
import { tileOf } from "./map.mjs";

// The runner draws too few pictures a second. The takes are played and filmed eight times
// slower, animations included, and put back to normal speed afterwards.
let slow = 1;
const sleep = (ms) => wait(ms * slow);

const pulls = {
  "vscode-pr-map": [
    "https://github.com/microsoft/vscode/pull/348496",
    "VS Code #348496",
  ],
  "vscode-peel-stack": [
    "https://github.com/pytorch/pytorch/pull/210511",
    "PyTorch #210511",
  ],
};

export async function film(mod, app) {
  slow = 1;
  const [pull, title] = pulls[mod];
  await allowance(5);
  const s = await start({
    ...app,
    name: "film-" + mod,
    settings: {
      "window.title": title,
      "window.zoomLevel": 1,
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
  let pointer, recording;
  const finalize = async () => {
    if (!recording) return;
    writeFileSync(recording.ready + ".stop", "");
    const [code] = await recording.done;
    recording = undefined;
    assert.equal(code, 0);
  };
  let closing;
  const cleanup = () =>
    (closing ??= (async () => {
      pointer?.stdin.end();
      try {
        await finalize();
      } finally {
        await s.close();
      }
    })());
  const stop = () => {
    void cleanup().finally(() => process.exit(1));
  };
  process.once("SIGTERM", stop);
  try {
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
    pointer = spawn(windowTool, ["cursor"], {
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

    const rest = [900, 560];
    const play =
      mod === "vscode-pr-map" ? await mapScene() : await stackScene();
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
    for (const take of [1]) {
      const ready = join(tmp, "ready-" + mod + take);
      const child = spawn(
        join(tmp, "record"),
        [id, join(out, `${mod}-take-${take}.mp4`), ready, "90", String(pid)],
        { stdio: "inherit" },
      );
      const done = once(child, "close");
      recording = { ready, done };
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
      await wait(1200);
      await finalize();
    }

    async function mapScene() {
      const range =
        "3808bcd7ee4acef05d4870d04ade43735f351ff5...216a687d09668bb3e2b8472240b3c198c1709657";
      const response = await fetch(
        "https://github.com/microsoft/vscode/compare/" + range + ".diff",
      );
      assert(response.ok, "GitHub returned " + response.status);
      const patch = await response.text();
      await s.ask("Pull Request Map: Open Comparison", pull);
      const bar = page.locator(".review-bar:visible");
      await bar.waitFor({ timeout: 90000 });
      const map = page.locator(".review-map canvas:visible");
      const symbol = bar.locator(".review-symbol");
      const state = async (phase) => {
        const count = await map.count();
        const editor = count
          ? "map"
          : (await page
                .locator(".has-review-bar .monaco-diff-editor:visible")
                .count())
            ? "diff"
            : "other";
        const text =
          "Toggle Map Control+Meta+m " +
          phase +
          " " +
          editor +
          " canvas " +
          count;
        console.log(text);
        appendFileSync(join(out, "map.txt"), text + "\n");
      };
      const toggle = async () => {
        await state("before");
        await page.keyboard.press("Control+Meta+m");
        try {
          await map.waitFor();
        } finally {
          await state("after");
        }
      };
      await toggle();
      await sleep(1200);
      const tile = await tileOf(
        app.cwd,
        page,
        patch,
        "src/vs/base/parts/request/common/fetch.ts",
      );
      const code = page
        .locator(".has-review-bar .monaco-diff-editor .view-line")
        .filter({ hasText: "throwIfCanceled" })
        .first();
      const back = async () => {
        await toggle();
      };
      still("overview");
      await symbol.click();
      await sleep(500);
      still("name");
      await page.mouse.click(tile.x, tile.y);
      await code.waitFor();
      await sleep(900);
      still("preview-2");
      await back();
      await symbol.click();
      return async () => {
        await move(...(await center(symbol)), 750);
        await press();
        await sleep(550);
        await move(tile.x, tile.y, 850);
        await sleep(350);
        await press();
        await code.waitFor();
        await move(...rest, 700);
        await sleep(1100);
        await back();
        await sleep(850);
        await move(...(await center(symbol)), 700);
        await press();
        await sleep(250);
        await move(...rest, 700);
        await sleep(500);
      };
    }

    async function stackScene() {
      await s.ask("Git: Peel the Stack", pull);
      const list = page.locator(".peel-host.peel-list");
      const combined = page.locator(
        ".peel-host:not(.peel-list):not(.peel-isolated)",
      );
      await Promise.race([
        list.waitFor({ timeout: 180000 }),
        page
          .waitForFunction(
            () =>
              globalThis.seenMessages?.some((t) =>
                /Couldn.t download|rate limit|Couldn.t reach/.test(t),
              ),
            undefined,
            { timeout: 180000 },
          )
          .then(() => {
            throw Error("fetch failed");
          }),
      ]);
      await s.clear();
      const heading = page.locator(".peel-heading");
      const tabs = page.locator(".peel-tab");
      const ids = await page.locator(".peel-number").allInnerTexts();
      await page.locator(".peel-rail").focus();
      await sleep(700);
      still("list");
      await page.keyboard.press("Enter");
      await combined.waitFor();
      await sleep(900);
      still("combined");
      // Pictures of every layer, to choose the ones that read well.
      for (let i = 0; i < 5; i++) {
        await tabs.nth(i).click();
        await page
          .locator(".peel-host .peel-change:visible")
          .first()
          .waitFor({ timeout: 30000 });
        await sleep(900);
        still("layer-" + String(i).padStart(2, "0"));
      }
      await page.keyboard.press("Escape");
      await combined.waitFor();
      await sleep(500);
      await s.clear();
      await page.locator(".peel-rail").focus();
      const box = await tabs.nth(0).boundingBox();
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await page.keyboard.press("Escape");
      await list.waitFor();
      return async () => {
        await sleep(300);
        await page.keyboard.press("Enter");
        await combined.waitFor();
        await sleep(700);
        await move(x, y, 750);
        await page.mouse.down();
        try {
          await move(x + 36, y, 260);
          await sleep(420);
          for (let i = 1; i < 5; i++) {
            await move(x + 36, y + i * box.height, 190 + 25 * (i % 3));
            await sleep(330 + 60 * (i % 2));
            assert.equal(await heading.innerText(), ids[i]);
          }
        } finally {
          await page.mouse.up();
        }
        await move(...rest, 750);
        await sleep(250);
        await page.keyboard.press("Escape");
        await combined.waitFor();
        await sleep(650);
        await page.keyboard.press("Escape");
        await list.waitFor();
        await sleep(700);
      };
    }
  } finally {
    await cleanup();
    process.off("SIGTERM", stop);
  }
}
