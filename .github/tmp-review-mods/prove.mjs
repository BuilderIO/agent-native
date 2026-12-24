import assert from "node:assert/strict";
import {
  appendFileSync,
  existsSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
  utimesSync,
  statSync,
} from "node:fs";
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
    "https://github.com/facebook/react/pull/38833",
    "React #38833",
  ],
};

export async function prove(mod, app) {
  slow = 1;
  const [pull, title] = pulls[mod];
  await allowance(10);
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
      const expected = [
        {
          base: "b8346a23d1f3d2d9343c87efcae3bd9421cd3047",
          head: "1a2dac21b9e60ef8689d6c85b00ee8fd1c58f957",
          id: "#38832",
        },
        {
          base: "1a2dac21b9e60ef8689d6c85b00ee8fd1c58f957",
          head: "274a4909228927d4a285da1b7cf27558b9d53ca5",
          id: "#38833",
        },
      ];
      const list = page.locator(".peel-host.peel-list:visible");
      const host = page.locator(".peel-host:visible");
      const combined = page.locator(
        ".peel-host:not(.peel-list):not(.peel-isolated):visible",
      );
      const cache = join(
        s.profile,
        "User",
        "globalStorage",
        "vscode.git",
        "peel",
        "facebook%2Freact",
        "stack-38833.json",
      );
      assert(!existsSync(cache));
      const logText = () =>
        existsSync(trace) ? readFileSync(trace, "utf8") : "";
      const openStack = async (phase) => {
        log(phase + " open");
        await s.ask("Git: Peel the Stack", pull);
        await page.waitForFunction(
          () =>
            document.querySelector(".peel-host.peel-list") ||
            globalThis.seenMessages?.some((t) =>
              /timed out|couldn.t download|rate limit|couldn.t reach|whole stack|GitHub returned|Request stopped/i.test(
                t,
              ),
            ),
          undefined,
          { timeout: 180000 },
        );
        if (!(await list.count())) {
          log("stack did not open");
          assert.fail("stack unavailable");
        }
        assert.deepEqual(
          await list.locator(".peel-number").allInnerTexts(),
          expected.map((x) => x.id),
        );
        assert(logText().trim().endsWith("both layer changes verified"));
        log(phase + " both file changes verified");
        await page.locator(".peel-rail:visible").focus();
        await page.keyboard.press("Enter");
        await combined.waitFor();
        await combined
          .locator(".peel-change:visible")
          .first()
          .waitFor({ timeout: 60000 });
        for (const [index, pin] of expected.entries()) {
          await host.locator(".peel-tab").nth(index).click();
          await page
            .locator(".peel-isolated .peel-heading")
            .filter({ hasText: pin.id })
            .waitFor();
          await page
            .locator(".peel-isolated .peel-change:visible")
            .first()
            .waitFor({ timeout: 30000 });
          log(phase + " opened " + pin.id);
          await page.keyboard.press("Escape");
          await combined.waitFor();
        }
        const saved = JSON.parse(readFileSync(cache, "utf8"));
        assert.deepEqual(
          saved.map(({ id, base, head }) => ({ id, base, head })),
          expected,
        );
        log(phase + " revision pins match");
      };
      const closeStack = async () => {
        await page.keyboard.press("Meta+w");
        await host.waitFor({ state: "hidden" });
      };
      await openStack("cold");
      const first = logText();
      assert(
        first.includes("metadata 200") &&
          first.includes("heads complete") &&
          first.includes("blobs complete"),
      );
      await closeStack();
      await openStack("saved");
      assert.equal(
        logText().slice(first.length).trim(),
        "both layer changes verified",
      );
      log("saved no network");
      await closeStack();
      const before = logText();
      const saved = readFileSync(cache, "utf8");
      const expired = new Date(Date.now() - 7200000);
      utimesSync(cache, expired, expired);
      const mtime = statSync(cache).mtimeMs;
      writeFileSync(join(out, "offline"), "");
      await openStack("expired");
      assert.equal(
        logText().slice(before.length).trim(),
        "simulated metadata outage\nboth layer changes verified",
      );
      assert.equal(readFileSync(cache, "utf8"), saved);
      assert.equal(statSync(cache).mtimeMs, mtime);
      await page.waitForFunction(() =>
        globalThis.seenMessages?.some(
          (t) => t.includes("last saved stack") && t.includes("out of date"),
        ),
      );
      log(
        "expired cache restored with warning, unchanged pins and timestamp, no transfer",
      );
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

    const events = join(out, "snapshots.txt");
    const reads = () =>
      existsSync(events)
        ? readFileSync(events, "utf8")
            .split("\n")
            .filter((l) => l === "snapshot").length
        : 0;
    const exercise = async (delay = false) => {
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
      if (delay) {
        await wait(900);
        assert(readFileSync(events, "utf8").includes("delayed"));
        unlinkSync(join(out, "hold"));
        await map.focus();
        await page.keyboard.press("Escape");
        await map.waitFor({ state: "hidden" });
        await toggle(true);
        await sleep(800);
        await symbol.click();
        await bar
          .locator(".review-count")
          .filter({ hasText: /^192 files$/ })
          .waitFor();
        log("closed and reopened with delayed read pending");
        return;
      }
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
    writeFileSync(join(out, "hold"), "");
    await exercise(true);
    await exercise();
    const loaded = reads();
    assert(loaded > 0);
    log("initial normal open complete");
    await exercise();
    assert.equal(reads(), loaded);
    log("normal speed reopen without new reads");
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
    assert.equal(reads(), loaded);
    assert(readFileSync(events, "utf8").includes("abandoned"));
    assert(
      !(await page.evaluate(() =>
        globalThis.seenMessages.some((t) =>
          t.includes("Simulated interrupted read"),
        ),
      )),
    );
    log("8x reopen without new reads or stale error");
  } finally {
    await s.close();
    process.off("SIGTERM", stop);
  }
}
