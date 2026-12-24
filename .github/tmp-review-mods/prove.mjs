import assert from "node:assert/strict";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { allowance, out, sleep as wait, start, tmp } from "./lib.mjs";
const log = (phase) => appendFileSync(join(out, "steps.txt"), phase + "\n");
export async function tileOf(cwd, page, patch, path) {
  const load = (name) =>
    import(
      pathToFileURL(
        join(cwd, "out/vs/workbench/contrib/reviewMap/common", name + ".js"),
      ).href
    );
  const { readPatch } = await load("review");
  const { layout } = await load("layout");
  const canvas = page.locator(".review-map canvas:visible");
  const box = await canvas.evaluate(async (el) => {
    const measure = () => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return { x, y, width, height, w: el.clientWidth, h: el.clientHeight };
    };
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    for (let n = 0; n < 60; n++) {
      const a = measure();
      await frame();
      await frame();
      if (a.w && a.h && JSON.stringify(a) === JSON.stringify(measure()))
        return a;
    }
    throw Error("unstable layout");
  });
  const tile = layout(readPatch(patch), box.w, box.h)
    .flatMap((area) => area.tiles)
    .find((t) => t.file.path === path);
  assert(tile, "No tile for " + path);
  return {
    x: box.x + ((tile.x + tile.width / 2) * box.width) / box.w,
    y: box.y + ((tile.y + tile.height / 2) * box.height) / box.h,
  };
}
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

export async function prove(mod, app) {
  slow = 1;
  const [pull, title] = pulls[mod];
  await allowance(mod === "vscode-peel-stack" ? 30 : 10);
  assert(!existsSync(join(tmp, "profiles", "film-" + mod)));
  log(mod + " empty profile");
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
  const { page } = s;
  const stop = () => {
    void s.close().finally(() => process.exit(1));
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
    if (mod === "vscode-peel-stack") {
      const trace = join(out, "fetch.txt");
      const cache = join(
        s.profile,
        "User",
        "globalStorage",
        "vscode.git",
        "peel",
        "pytorch%2Fpytorch",
        "stack-210511.json",
      );
      assert(!existsSync(cache));
      const list = page.locator(".peel-host.peel-list:visible");
      const openStack = async () => {
        await s.ask("Git: Peel the Stack", pull);
        await page.waitForFunction(
          () =>
            document.querySelector(".peel-host.peel-list") ||
            globalThis.seenMessages?.some((t) =>
              /timed out|couldn.t download|rate limit|couldn.t reach|whole stack|GitHub returned/i.test(
                t,
              ),
            ),
          undefined,
          { timeout: 180000 },
        );
        if (!(await list.count())) {
          const timedOut = await page.evaluate(() =>
            globalThis.seenMessages.some(
              (t) =>
                t.includes("The GitHub download timed out.") &&
                t.includes("run Peel the Stack again"),
            ),
          );
          log(timedOut ? "timeout guidance shown" : "stack did not open");
          log(existsSync(cache) ? "cache exists" : "no stack cached");
          assert.fail("stack unavailable");
        }
        const ids = await list.locator(".peel-number").allInnerTexts();
        assert.equal(ids.length, 21);
        assert(ids.includes("#210511"));
        await page.locator(".peel-rail:visible").focus();
        await page.keyboard.press("Enter");
        await page
          .locator(
            ".peel-host:not(.peel-list):not(.peel-isolated) .peel-change:visible",
          )
          .first()
          .waitFor({ timeout: 60000 });
        assert.match(
          await page.locator(".peel-detail:visible").innerText(),
          /267 files/,
        );
      };
      await openStack();
      assert(existsSync(cache));
      const initial = readFileSync(trace, "utf8");
      assert(
        initial.includes("metadata 200") &&
          initial.includes("commits complete") &&
          initial.includes("blobs complete"),
      );
      log("fresh 21 pulls 267 files");
      await page.keyboard.press("Meta+w");
      await page.locator(".peel-host:visible").waitFor({ state: "hidden" });
      await openStack();
      assert.equal(readFileSync(trace, "utf8"), initial);
      log("saved 21 pulls 267 files no additional fetch");
      return;
    }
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
    const file = "src/vs/base/parts/request/common/fetch.ts";
    const active = page
      .locator(".tab.active:visible")
      .filter({ hasText: "fetch.ts" });
    const code = page
      .locator(".has-review-bar .monaco-diff-editor:visible .view-line")
      .filter({ hasText: "throwIfCanceled" })
      .first();
    const checkDiff = async () => {
      try {
        await map.waitFor({ state: "hidden", timeout: 60000 });
      } catch (error) {
        log("click failed map still visible");
        throw error;
      }
      await active.waitFor();
      await code.waitFor();
      assert.equal(await map.count(), 0);
    };
    const toggle = async (first = false) => {
      if (!first) await checkDiff();
      assert.equal(await map.count(), 0);
      log(
        "Toggle Map Control+Meta+m before " +
          (first ? "comparison" : "fetch.ts diff") +
          " canvas 0",
      );
      await page.keyboard.press("Control+Meta+m");
      await map.waitFor();
      assert.equal(await map.count(), 1);
      log("Toggle Map after map canvas 1");
    };
    await toggle(true);
    let at = { x: 700, y: 660 };
    const put = async (x, y) => {
      at = { x, y };
      await page.mouse.move(x, y);
    };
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

    const exercise = async () => {
      await move(...(await center(symbol)), 750);
      await press();
      await bar
        .locator(".review-count")
        .filter({ hasText: /^58 files$/ })
        .waitFor();
      await sleep(550);
      log("symbol selected");
      const tile = await tileOf(app.cwd, page, patch, file);
      await move(tile.x, tile.y, 850);
      await sleep(350);
      const tip = page.locator(".review-tip:visible");
      assert((await tip.textContent({ timeout: 3000 })).startsWith(file + " "));
      assert(
        await map.evaluate(
          (c, p) => document.elementFromPoint(p.x, p.y) === c,
          tile,
        ),
      );
      log("hit fetch.ts");
      await map.evaluate((c) => {
        globalThis.tileEvents = [];
        for (const event of ["pointerdown", "pointerup", "click"])
          c.addEventListener(event, () => globalThis.tileEvents.push(event), {
            once: true,
            capture: true,
          });
      });
      await press();
      assert.deepEqual(await page.evaluate(() => globalThis.tileEvents), [
        "pointerdown",
        "pointerup",
        "click",
      ]);
      log("click delivered");
      await checkDiff();
      log("map hidden fetch.ts diff active");
      await move(900, 560, 700);
      await sleep(1100);
      await toggle();
      await sleep(850);
      await symbol.click();
      await bar
        .locator(".review-count")
        .filter({ hasText: /^192 files$/ })
        .waitFor();
    };
    await exercise();
    log("normal speed complete");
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

    await exercise();
    log("slow motion complete");
  } finally {
    await s.close();
    process.off("SIGTERM", stop);
  }
}
