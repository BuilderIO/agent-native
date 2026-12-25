import assert from "node:assert/strict";
import { resolve } from "node:path";
import { after, before, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

import { chromium, expect } from "@playwright/test";

const { noteFilesScript } = await import(
  pathToFileURL(resolve(process.env.NOTECRAFT_GUEST)).href
);
const url = new URL(process.env.NOTECRAFT_URL);
assert.ok(["127.0.0.1", "localhost"].includes(url.hostname));
const guest = noteFilesScript(url.origin);
const file = "browser:/NoteCraft/quick-notes/opened-files/ink/index.md";
const plain = "red blue";
const wrapped =
  "alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima mike november oscar papa quebec romeo sierra tango";
const wrappedBox = `<div class="nc-box" data-x="20" data-y="20" data-width="220">\n\n${wrapped}\n\n</div>`;
const twoBoxes =
  '<div class="nc-box" data-x="0" data-y="10" data-width="200">\n\nleft box\n\n</div>\n\n<div class="nc-box" data-x="218" data-y="10" data-width="200">\n\nright box\n\n</div>';
let browser;

before(async () => {
  browser = await chromium.launch({
    headless: true,
    args: ["--enable-unsafe-swiftshader", "--use-mock-keychain"],
  });
});
after(async () => browser?.close());

function installClock() {
  const request = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) =>
    request(function tick(time) {
      if (window.holdPaint) return request(tick);
      callback(time);
    });
  window.playgroundFiles.onOpen = (open) => {
    window.openNote = open;
  };
}

async function settle(frame, passes = 6) {
  await frame.evaluate(async (n) => {
    window.holdPaint = false;
    for (let pass = 0; pass < n; pass++)
      await new Promise(requestAnimationFrame);
  }, passes);
}

function isOptionalAsset(assetUrl) {
  const path = new URL(assetUrl).pathname;
  return path === "/welcome-notebook.zip" || path.startsWith("/models/ocr/");
}

async function allLines(
  page,
  canvas,
  { yStart = 0.28, yEnd = 0.85, xStart = 0.35, xEnd = 0.92 } = {},
) {
  const png = await page.screenshot({ clip: canvas });
  return page.evaluate(
    async ({ image, canvas, yStart, yEnd, xStart, xEnd }) => {
      const bytes = Uint8Array.from(atob(image), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(
        new Blob([bytes], { type: "image/png" }),
      );
      const { width, height } = bitmap;
      const ctx = new OffscreenCanvas(width, height).getContext("2d");
      ctx.drawImage(bitmap, 0, 0);
      const pixels = ctx.getImageData(0, 0, width, height).data;
      const rows = [];
      for (let y = Math.round(height * yStart); y < height * yEnd; y++) {
        const xs = [];
        for (let x = Math.round(width * xStart); x < width * xEnd; x++) {
          const at = (y * width + x) * 4;
          if (pixels[at] < 145 && pixels[at + 1] < 145 && pixels[at + 2] < 145)
            xs.push(x);
        }
        if (xs.length < 4) continue;
        const span = xs.at(-1) - xs[0] + 1;
        if (span > 40 && xs.length / span > 0.85) continue;
        if (!rows.length || rows.at(-1).bottom < y - 2)
          rows.push({ top: y, left: width, right: 0 });
        const row = rows.at(-1);
        row.bottom = y;
        row.left = Math.min(row.left, xs[0]);
        row.right = Math.max(row.right, xs.at(-1));
      }
      return rows
        .filter((row) => row.bottom - row.top >= 5)
        .map((row) => ({
          x: canvas.x + row.left,
          end: canvas.x + row.right,
          top: canvas.y + row.top,
          bottom: canvas.y + row.bottom,
          y: canvas.y + (row.top + row.bottom) / 2,
        }));
    },
    { image: png.toString("base64"), canvas, yStart, yEnd, xStart, xEnd },
  );
}

async function splitHorizontalSegments(
  page,
  canvas,
  y,
  { xStart = 0.35, xEnd = 0.92 } = {},
) {
  const png = await page.screenshot({ clip: canvas });
  return page.evaluate(
    async ({ image, canvas, y, xStart, xEnd }) => {
      const bytes = Uint8Array.from(atob(image), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(
        new Blob([bytes], { type: "image/png" }),
      );
      const { width, height } = bitmap;
      const ctx = new OffscreenCanvas(width, height).getContext("2d");
      ctx.drawImage(bitmap, 0, 0);
      const pixels = ctx.getImageData(0, 0, width, height).data;
      const y0 = Math.max(0, Math.round(y - canvas.y - 6));
      const y1 = Math.min(height - 1, Math.round(y - canvas.y + 6));
      const cols = [];
      for (let x = Math.round(width * xStart); x < width * xEnd; x++) {
        let dark = false;
        for (let yy = y0; yy <= y1; yy++) {
          const at = (yy * width + x) * 4;
          if (
            pixels[at] < 145 &&
            pixels[at + 1] < 145 &&
            pixels[at + 2] < 145
          ) {
            dark = true;
            break;
          }
        }
        if (dark) cols.push(x);
      }
      const segs = [];
      for (const x of cols) {
        if (!segs.length || segs.at(-1).right < x - 20)
          segs.push({ left: x, right: x });
        else segs.at(-1).right = x;
      }
      return segs.map((s) => ({
        x: canvas.x + s.left,
        end: canvas.x + s.right,
        y,
      }));
    },
    { image: png.toString("base64"), canvas, y, xStart, xEnd },
  );
}

async function findGreenPicture(page, canvas) {
  const png = await page.screenshot({ clip: canvas });
  return page.evaluate(
    async ({ image, canvas }) => {
      const bytes = Uint8Array.from(atob(image), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(
        new Blob([bytes], { type: "image/png" }),
      );
      const { width, height } = bitmap;
      const ctx = new OffscreenCanvas(width, height).getContext("2d");
      ctx.drawImage(bitmap, 0, 0);
      const pixels = ctx.getImageData(0, 0, width, height).data;
      let minX = width;
      let maxX = -1;
      let minY = height;
      let maxY = -1;
      let hits = 0;
      for (let y = Math.round(height * 0.28); y < height * 0.88; y++) {
        for (let x = Math.round(width * 0.35); x < width * 0.92; x++) {
          const at = (y * width + x) * 4;
          if (pixels[at] < 40 && pixels[at + 1] > 180 && pixels[at + 2] < 40) {
            hits++;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (hits < 100) return null;
      return {
        left: canvas.x + minX,
        right: canvas.x + maxX,
        top: canvas.y + minY,
        bottom: canvas.y + maxY,
        x: canvas.x + (minX + maxX) / 2,
        y: canvas.y + (minY + maxY) / 2,
        hits,
      };
    },
    { image: png.toString("base64"), canvas },
  );
}

async function findTableBottom(page, canvas, minY) {
  const png = await page.screenshot({ clip: canvas });
  return page.evaluate(
    async ({ image, canvas, minY }) => {
      const bytes = Uint8Array.from(atob(image), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(
        new Blob([bytes], { type: "image/png" }),
      );
      const { width, height } = bitmap;
      const ctx = new OffscreenCanvas(width, height).getContext("2d");
      ctx.drawImage(bitmap, 0, 0);
      const pixels = ctx.getImageData(0, 0, width, height).data;
      let maxY = -1;
      let minX = width;
      let maxX = -1;
      for (
        let y = Math.max(0, Math.round(minY - canvas.y));
        y < height * 0.85;
        y++
      ) {
        let count = 0;
        let rowMinX = width;
        let rowMaxX = -1;
        for (let x = Math.round(width * 0.35); x < width * 0.92; x++) {
          const at = (y * width + x) * 4;
          if (
            pixels[at] < 225 ||
            pixels[at + 1] < 225 ||
            pixels[at + 2] < 225
          ) {
            count++;
            if (x < rowMinX) rowMinX = x;
            if (x > rowMaxX) rowMaxX = x;
          }
        }
        if (count >= 10) {
          maxY = y;
          if (rowMinX < minX) minX = rowMinX;
          if (rowMaxX > maxX) maxX = rowMaxX;
        }
      }
      if (maxY < 0) return null;
      return {
        x: canvas.x + (minX + maxX) / 2,
        left: canvas.x + minX,
        bottom: canvas.y + maxY,
      };
    },
    { image: png.toString("base64"), canvas, minY },
  );
}

async function pages(frame) {
  return frame.evaluate(async () => {
    const files = window.playgroundFiles;
    const paths = (await files.files("browser:/NoteCraft")).filter((p) =>
      p.endsWith("/index.md"),
    );
    const result = {};
    for (const path of paths.sort()) {
      const raw = new TextDecoder().decode(await files.read(path));
      result[path] = raw
        .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n+/, "")
        .trimEnd();
    }
    return result;
  });
}

async function inkDirFiles(frame) {
  return frame.evaluate(async () =>
    (
      await window.playgroundFiles.files(
        "browser:/NoteCraft/quick-notes/opened-files/ink",
      )
    ).sort(),
  );
}

async function writeGreenPngToClipboard(page) {
  await page.evaluate(async () => {
    const c = new OffscreenCanvas(80, 60);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "rgb(0, 220, 0)";
    ctx.fillRect(0, 0, 80, 60);
    const blob = await c.convertToBlob({ type: "image/png" });
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
  });
}

function runCase(name, initial, fn, { hold = false } = {}) {
  test(name, { timeout: 60000 }, async (t) => {
    const context = await browser.newContext({
      viewport: { width: 1320, height: 830 },
      deviceScaleFactor: 1,
      colorScheme: "light",
      locale: "en-US",
      permissions: ["clipboard-read", "clipboard-write"],
    });
    t.after(() => context.close());
    const page = await context.newPage();
    const errors = [];
    let optional404s = 0;
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    page.on("response", (r) => {
      if (r.status() === 404 && isOptionalAsset(r.url())) {
        optional404s++;
      } else if (r.status() >= 400) {
        errors.push("http: " + r.url());
      }
    });
    page.on("console", (m) => {
      if (m.type() !== "error") return;
      const loc = m.location().url;
      if (loc && isOptionalAsset(loc) && m.text().includes("404")) return;
      if (optional404s > 0 && m.text().includes("status of 404 (")) return;
      errors.push("console: " + m.text());
    });
    page.on("requestfailed", (r) => {
      if (!isOptionalAsset(r.url())) errors.push("requestfailed: " + r.url());
    });
    const host = new URL("/test-host", url).href;
    await page.route(host, (route) =>
      route.fulfill({
        contentType: "text/html",
        body: '<body style="margin:0"><iframe style="width:100%;height:100%;border:0" src="/"></iframe></body>',
      }),
    );
    await page.route(url.href, async (route) => {
      const response = await route.fetch();
      const html = await response.text();
      const setup = guest + `<script>(${installClock})();</script>`;
      await route.fulfill({
        response,
        body: html.replace("<head>", () => "<head>" + setup),
      });
    });
    async function load() {
      await page.goto(host);
      const frame = page.frames()[1];
      await frame.locator("#notecraft_canvas").waitFor();
      await frame.locator("#notecraft_loading").waitFor({ state: "detached" });
      return frame;
    }
    const frame = await load();
    await frame.evaluate((text) => {
      window.openNote({
        name: "Ink.md",
        bytes: new TextEncoder().encode(text),
      });
    }, initial);
    await expect.poll(async () => (await pages(frame))[file]).toBe(initial);
    await settle(frame);
    const before = await pages(frame);
    const canvas = await frame.locator("#notecraft_canvas").boundingBox();
    const saveUntil = async (predicate, targetFrame = frame) => {
      await expect
        .poll(
          async () => {
            await page.keyboard.press("ControlOrMeta+s");
            await settle(targetFrame);
            const all = await pages(targetFrame);
            const othersOk = Object.keys(all).every(
              (k) => k === file || all[k] === before[k],
            );
            return othersOk && predicate(all[file] ?? "");
          },
          { timeout: 10000 },
        )
        .toBe(true);
      return (await pages(targetFrame))[file];
    };
    const saveExact = (expected, targetFrame = frame) =>
      saveUntil((body) => body === expected, targetFrame);
    const setHold = (v) =>
      frame.evaluate((h) => {
        window.holdPaint = h;
      }, v);
    if (hold) await setHold(true);
    await fn({
      page,
      frame,
      load,
      before,
      canvas,
      saveExact,
      saveUntil,
      setHold,
    });
    assert.deepEqual(errors, []);
  });
}

for (const hold of [false, true]) {
  runCase(
    `left edge line 1 of wrapped paragraph, frames ${hold ? "held" : "running"}`,
    wrappedBox,
    async ({ page, frame, load, canvas, saveUntil, setHold }) => {
      await setHold(false);
      const rows = await allLines(page, canvas);
      assert.ok(
        rows.length >= 3,
        `expected >= 3 wrapped lines, got ${rows.length}`,
      );
      if (hold) await setHold(true);
      await page.mouse.click(rows[0].x - 5, rows[0].y);
      await page.keyboard.type("FIRST ");
      await settle(frame);
      const saved = await saveUntil((b) => b.includes("FIRST alpha bravo"));
      assert.equal((saved.match(/class="nc-box"/g) || []).length, 1);
      const reopened = await load();
      await settle(reopened);
      assert.equal((await pages(reopened))[file], saved);
    },
    { hold },
  );

  runCase(
    `left edge line 3 of wrapped paragraph, frames ${hold ? "held" : "running"}`,
    wrappedBox,
    async ({ page, frame, load, canvas, saveUntil, setHold }) => {
      await setHold(false);
      const rows = await allLines(page, canvas);
      assert.ok(
        rows.length >= 3,
        `expected >= 3 wrapped lines, got ${rows.length}`,
      );
      if (hold) await setHold(true);
      await page.mouse.click(rows[2].x - 5, rows[2].y);
      await page.keyboard.type("THIRD ");
      await settle(frame);
      const saved = await saveUntil((b) => b.includes("THIRD "));
      assert.equal((saved.match(/class="nc-box"/g) || []).length, 1);
      const inner = saved
        .replace(/^<div[^>]*>\n\n/, "")
        .replace(/\n\n<\/div>$/, "");
      const idx = inner.indexOf("THIRD ");
      assert.ok(
        idx > 20 && idx < inner.length - 10,
        `expected THIRD inside line 3, got index ${idx} in "${inner}"`,
      );
      assert.equal(inner.replace("THIRD ", ""), wrapped);
      const reopened = await load();
      await settle(reopened);
      assert.equal((await pages(reopened))[file], saved);
    },
    { hold },
  );

  runCase(
    `left 3pt outer rim of default box, frames ${hold ? "held" : "running"}`,
    plain,
    async ({ page, frame, load, canvas, saveExact, setHold }) => {
      await setHold(false);
      const rows = await allLines(page, canvas);
      assert.equal(rows.length, 1);
      if (hold) await setHold(true);
      await page.mouse.click(rows[0].x - 8, rows[0].y);
      await page.keyboard.type("RIM ");
      await settle(frame);
      await saveExact("RIM red blue");
      const reopened = await load();
      await settle(reopened);
      assert.equal((await pages(reopened))[file], "RIM red blue");
    },
    { hold },
  );

  runCase(
    `left edge on list item, frames ${hold ? "held" : "running"}`,
    "top\n\n- red blue",
    async ({ page, frame, load, canvas, saveExact, setHold }) => {
      await setHold(false);
      const rows = await allLines(page, canvas);
      assert.ok(rows.length >= 2);
      const [topRow, listRow] = rows.slice(-2);
      if (hold) await setHold(true);
      await page.mouse.click(topRow.x - 4, listRow.y);
      await page.keyboard.type("FOX ");
      await settle(frame);
      await saveExact("top\n\n- FOX red blue");
      const reopened = await load();
      await settle(reopened);
      assert.equal((await pages(reopened))[file], "top\n\n- FOX red blue");
    },
    { hold },
  );

  runCase(
    `left edge on heading, frames ${hold ? "held" : "running"}`,
    "top\n\n## red blue",
    async ({ page, frame, load, canvas, saveExact, setHold }) => {
      await setHold(false);
      const rows = await allLines(page, canvas);
      assert.ok(rows.length >= 2);
      const [topRow, headRow] = rows.slice(-2);
      if (hold) await setHold(true);
      await page.mouse.click(topRow.x - 4, headRow.y);
      await page.keyboard.type("FOX ");
      await settle(frame);
      await saveExact("top\n\n## FOX red blue");
      const reopened = await load();
      await settle(reopened);
      assert.equal((await pages(reopened))[file], "top\n\n## FOX red blue");
    },
    { hold },
  );

  runCase(
    `below text in trailing area, frames ${hold ? "held" : "running"}`,
    plain,
    async ({ page, frame, load, canvas, saveExact, setHold }) => {
      await setHold(false);
      const rows = await allLines(page, canvas);
      assert.equal(rows.length, 1);
      if (hold) await setHold(true);
      await page.mouse.click(rows[0].x + 20, rows[0].bottom + 14);
      await page.keyboard.type(" tail");
      await settle(frame);
      await saveExact("red blue tail");
      const reopened = await load();
      await settle(reopened);
      assert.equal((await pages(reopened))[file], "red blue tail");
    },
    { hold },
  );

  runCase(
    `below text in 3pt bottom rim, frames ${hold ? "held" : "running"}`,
    plain,
    async ({ page, frame, load, canvas, saveExact, setHold }) => {
      await setHold(false);
      const rows = await allLines(page, canvas);
      assert.equal(rows.length, 1);
      if (hold) await setHold(true);
      await page.mouse.click(rows[0].x + 20, rows[0].bottom + 29);
      await page.keyboard.type(" rim");
      await settle(frame);
      await saveExact("red blue rim");
      const reopened = await load();
      await settle(reopened);
      assert.equal((await pages(reopened))[file], "red blue rim");
    },
    { hold },
  );

  runCase(
    `below table appends paragraph on type, frames ${hold ? "held" : "running"}`,
    "top\n\n| sky |\n| --- |\n| blue |",
    async ({ page, frame, load, canvas, saveUntil, setHold }) => {
      await setHold(false);
      const rows = await allLines(page, canvas);
      assert.ok(rows.length >= 2);
      const table = await findTableBottom(page, canvas, rows[0].bottom + 4);
      assert.ok(table);
      if (hold) await setHold(true);
      await page.mouse.click(table.x, table.bottom + 14);
      await page.keyboard.type("below table");
      await settle(frame);
      const saved = await saveUntil(
        (b) =>
          b.includes("| blue |") &&
          b.endsWith("\n\nbelow table") &&
          !b.includes("nc-box"),
      );
      const reopened = await load();
      await settle(reopened);
      assert.equal((await pages(reopened))[file], saved);
    },
    { hold },
  );

  runCase(
    `below picture appends paragraph on type, frames ${hold ? "held" : "running"}`,
    plain,
    async ({ page, frame, load, canvas, saveUntil, setHold }) => {
      await setHold(false);
      const rows = await allLines(page, canvas);
      await writeGreenPngToClipboard(page);
      await page.mouse.click(rows[0].end, rows[0].y);
      await settle(frame);
      await page.keyboard.press("ControlOrMeta+v");
      await saveUntil((b) => /!\[[^\]]*\]\([^)]+\)/.test(b));
      const pic = await findGreenPicture(page, canvas);
      assert.ok(pic);
      if (hold) await setHold(true);
      await page.mouse.click(pic.x, pic.bottom + 14);
      await page.keyboard.type("below pic");
      await settle(frame);
      const saved = await saveUntil(
        (b) => b.endsWith("\n\nbelow pic") && !b.includes("nc-box"),
      );
      const reopened = await load();
      await settle(reopened);
      assert.equal((await pages(reopened))[file], saved);
    },
    { hold },
  );
}

runCase(
  "left edge line 3 while paragraph is already active",
  wrappedBox,
  async ({ page, frame, canvas, saveUntil }) => {
    const rows = await allLines(page, canvas);
    assert.ok(rows.length >= 3);
    await page.mouse.click(rows[0].end, rows[0].y);
    await settle(frame);
    // fixed-sleep-ok: separate click outside egui double-click interval
    await delay(350);
    await page.mouse.click(rows[2].x - 5, rows[2].y);
    await page.keyboard.type("ACT3 ");
    await settle(frame);
    const saved = await saveUntil((b) => b.includes("ACT3 "));
    const inner = saved
      .replace(/^<div[^>]*>\n\n/, "")
      .replace(/\n\n<\/div>$/, "");
    const idx = inner.indexOf("ACT3 ");
    assert.ok(
      idx > 20 && idx < inner.length - 10,
      `expected ACT3 inside line 3, got index ${idx}`,
    );
    assert.equal(inner.replace("ACT3 ", ""), wrapped);
  },
);

runCase(
  "below picture without typing is neither saved nor an Undo step",
  plain,
  async ({ page, frame, load, canvas, saveExact, saveUntil }) => {
    const [row] = await allLines(page, canvas);
    await page.mouse.click(row.end, row.y);
    await settle(frame);
    await page.keyboard.type(" one");
    await saveExact("red blue one");
    await writeGreenPngToClipboard(page);
    await page.keyboard.press("ControlOrMeta+v");
    const withPic = await saveUntil(
      (b) => b.includes("red blue one") && /!\[[^\]]*\]\([^)]+\)/.test(b),
    );
    const pic = await findGreenPicture(page, canvas);
    assert.ok(pic);
    await page.mouse.click(pic.x, pic.bottom + 14);
    await settle(frame);
    await page.keyboard.press("ControlOrMeta+s");
    await settle(frame);
    // fixed-sleep-ok: verify untouched trailing blank paragraph does not write to disk
    await delay(200);
    assert.equal((await pages(frame))[file], withPic);
    await page.keyboard.press("ControlOrMeta+z");
    await settle(frame);
    await saveExact("red blue one");
    const reopened = await load();
    await settle(reopened);
    assert.equal((await pages(reopened))[file], "red blue one");
  },
);

runCase(
  "below table without typing is neither saved nor an Undo step",
  "top\n\n| sky |\n| --- |\n| blue |",
  async ({ page, frame, load, canvas, saveExact }) => {
    const rows = await allLines(page, canvas);
    const table = await findTableBottom(page, canvas, rows[0].bottom + 4);
    assert.ok(table);
    await page.mouse.click(rows[0].end, rows[0].y);
    await settle(frame);
    await page.keyboard.type("1");
    const edited = "top1\n\n| sky |\n| --- |\n| blue |";
    await saveExact(edited);
    await page.mouse.click(table.x, table.bottom + 14);
    await settle(frame);
    await page.keyboard.press("ControlOrMeta+s");
    await settle(frame);
    // fixed-sleep-ok: verify untouched trailing blank paragraph below table is not saved
    await delay(200);
    assert.equal((await pages(frame))[file], edited);
    await page.keyboard.press("ControlOrMeta+z");
    await settle(frame);
    await saveExact("top\n\n| sky |\n| --- |\n| blue |");
    const reopened = await load();
    await settle(reopened);
    assert.equal(
      (await pages(reopened))[file],
      "top\n\n| sky |\n| --- |\n| blue |",
    );
  },
);

runCase(
  "two boxes close together focus box 2 from its left margin",
  twoBoxes,
  async ({ page, frame, load, canvas, saveUntil }) => {
    const rows = await allLines(page, canvas);
    assert.ok(rows.length >= 1);
    const segs = await splitHorizontalSegments(page, canvas, rows[0].y);
    assert.equal(
      segs.length,
      2,
      `expected 2 side-by-side boxes, got ${segs.length}`,
    );
    await page.mouse.click(segs[1].x - 4, segs[1].y);
    await page.keyboard.type("TWO ");
    await settle(frame);
    const saved = await saveUntil((b) => b.includes("TWO right box"));
    assert.ok(saved.includes("left box") && !saved.includes("TWO left box"));
    const reopened = await load();
    await settle(reopened);
    assert.equal((await pages(reopened))[file], saved);
  },
);

runCase(
  "dragging and resizing a box stay unchanged",
  wrappedBox,
  async ({ page, frame, canvas, saveUntil }) => {
    const rows = await allLines(page, canvas);
    assert.ok(rows.length >= 3);
    const barX = rows[0].x + 60;
    const barY = rows[0].top - 9;
    await page.mouse.move(barX, barY);
    await page.mouse.down();
    await page.mouse.move(barX + 80, barY + 40, { steps: 6 });
    await page.mouse.up();
    await settle(frame);
    const moved = await saveUntil((b) => {
      const mx = b.match(/data-x="(\d+)"/);
      const my = b.match(/data-y="(\d+)"/);
      return Boolean(mx && my && Number(mx[1]) >= 70 && Number(my[1]) >= 40);
    });
    const afterMoveRows = await allLines(page, canvas);
    const edgeX = afterMoveRows[0].x + 220 + 1;
    const edgeY = afterMoveRows[0].y;
    await page.mouse.move(edgeX, edgeY);
    await page.mouse.down();
    await page.mouse.move(edgeX + 70, edgeY, { steps: 6 });
    await page.mouse.up();
    await settle(frame);
    const resized = await saveUntil((b) => {
      const mw = b.match(/data-width="(\d+)"/);
      return Boolean(mw && Number(mw[1]) >= 260);
    });
    assert.notEqual(resized, moved);
  },
);

runCase(
  "Shift+click in left margin does not trigger plain-click focus",
  plain,
  async ({ page, frame, canvas, saveExact }) => {
    const [row] = await allLines(page, canvas);
    await page.keyboard.down("Shift");
    await page.mouse.click(row.x - 4, row.y);
    await page.keyboard.up("Shift");
    await settle(frame);
    await page.keyboard.type("Z");
    await settle(frame);
    // fixed-sleep-ok: verify Shift+click in left margin did not focus text box
    await delay(200);
    await saveExact(plain);
  },
);

runCase(
  "clicking left margin while right-click menu is open only dismisses menu",
  plain,
  async ({ page, frame, canvas, saveExact }) => {
    const [row] = await allLines(page, canvas);
    await page.mouse.click(row.x + 80, row.y + 80, { button: "right" });
    await settle(frame);
    await page.mouse.click(row.x - 4, row.y);
    await settle(frame);
    await page.keyboard.type("X");
    await settle(frame);
    // fixed-sleep-ok: verify typing after menu-dismiss click did not focus box
    await delay(200);
    await saveExact(plain);
  },
);

runCase(
  "open paper outside 3pt rim still starts a new box",
  plain,
  async ({ page, frame, load, canvas, saveUntil }) => {
    const [row] = await allLines(page, canvas);
    await page.mouse.click(row.x, row.bottom + 90);
    await page.keyboard.type("newbox");
    await settle(frame);
    const saved = await saveUntil(
      (b) =>
        (b.match(/class="nc-box"/g) || []).length === 2 && b.includes("newbox"),
    );
    const reopened = await load();
    await settle(reopened);
    assert.equal((await pages(reopened))[file], saved);
  },
);

for (const hold of [false, true]) {
  runCase(
    `type, paste picture, type, Undo 3x, Redo 3x with reload and png kept, frames ${hold ? "held" : "running"}`,
    "start",
    async ({ page, frame, load, canvas, saveExact, saveUntil, setHold }) => {
      await setHold(false);
      const [row] = await allLines(page, canvas);
      await page.mouse.click(row.end, row.y);
      await settle(frame);
      await page.keyboard.type(" before");
      await saveExact("start before");
      await writeGreenPngToClipboard(page);
      await page.keyboard.press("ControlOrMeta+v");
      const afterPic = await saveUntil(
        (b) =>
          b.includes("start before") &&
          (b.match(/!\[[^\]]*\]\([^)]+\)/g) || []).length === 1,
      );
      const pngsAfterPaste = (await inkDirFiles(frame)).filter((p) =>
        p.endsWith(".png"),
      );
      assert.equal(pngsAfterPaste.length, 1);
      const pic = await findGreenPicture(page, canvas);
      assert.ok(pic);
      if (hold) await setHold(true);
      await page.mouse.click(pic.x, pic.bottom + 14);
      await page.keyboard.type("after");
      await settle(frame);
      const afterThird = await saveUntil(
        (b) =>
          b.includes("start before") &&
          (b.match(/!\[[^\]]*\]\([^)]+\)/g) || []).length === 1 &&
          b.endsWith("\n\nafter"),
      );
      await page.keyboard.press("ControlOrMeta+z");
      await settle(frame);
      await saveExact(afterPic);
      assert.deepEqual(
        (await inkDirFiles(frame)).filter((p) => p.endsWith(".png")),
        pngsAfterPaste,
      );
      await page.keyboard.press("ControlOrMeta+z");
      await settle(frame);
      await saveExact("start before");
      assert.deepEqual(
        (await inkDirFiles(frame)).filter((p) => p.endsWith(".png")),
        pngsAfterPaste,
      );
      await page.keyboard.press("ControlOrMeta+z");
      await settle(frame);
      await saveExact("start");
      assert.deepEqual(
        (await inkDirFiles(frame)).filter((p) => p.endsWith(".png")),
        pngsAfterPaste,
      );
      await page.keyboard.press("ControlOrMeta+Shift+z");
      await settle(frame);
      await saveExact("start before");
      await page.keyboard.press("ControlOrMeta+Shift+z");
      await settle(frame);
      await saveExact(afterPic);
      await page.keyboard.press("ControlOrMeta+Shift+z");
      await settle(frame);
      await saveExact(afterThird);
      assert.deepEqual(
        (await inkDirFiles(frame)).filter((p) => p.endsWith(".png")),
        pngsAfterPaste,
      );
      const reopened = await load();
      await settle(reopened);
      assert.equal((await pages(reopened))[file], afterThird);
      assert.deepEqual(
        (await inkDirFiles(reopened)).filter((p) => p.endsWith(".png")),
        pngsAfterPaste,
      );
    },
    { hold },
  );
}

runCase(
  "isolated picture Undo 3x and Redo 3x in same paragraph with reload",
  "start",
  async ({ page, frame, load, canvas, saveExact, saveUntil }) => {
    const [row] = await allLines(page, canvas);
    await page.mouse.click(row.end, row.y);
    await settle(frame);
    await page.keyboard.type(" before");
    await saveExact("start before");
    await writeGreenPngToClipboard(page);
    await page.keyboard.press("ControlOrMeta+v");
    const afterPic = await saveUntil(
      (b) =>
        b.includes("start before") &&
        (b.match(/!\[[^\]]*\]\([^)]+\)/g) || []).length === 1,
    );
    const pngs = (await inkDirFiles(frame)).filter((p) => p.endsWith(".png"));
    assert.equal(pngs.length, 1);
    await page.keyboard.type(" after");
    const afterThird = await saveUntil(
      (b) =>
        b.includes("start before after") &&
        (b.match(/!\[[^\]]*\]\([^)]+\)/g) || []).length === 1,
    );
    await page.keyboard.press("ControlOrMeta+z");
    await settle(frame);
    await saveExact(afterPic);
    assert.deepEqual(
      (await inkDirFiles(frame)).filter((p) => p.endsWith(".png")),
      pngs,
    );
    await page.keyboard.press("ControlOrMeta+z");
    await settle(frame);
    await saveExact("start before");
    assert.deepEqual(
      (await inkDirFiles(frame)).filter((p) => p.endsWith(".png")),
      pngs,
    );
    await page.keyboard.press("ControlOrMeta+z");
    await settle(frame);
    await saveExact("start");
    assert.deepEqual(
      (await inkDirFiles(frame)).filter((p) => p.endsWith(".png")),
      pngs,
    );
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await settle(frame);
    await saveExact("start before");
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await settle(frame);
    await saveExact(afterPic);
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await settle(frame);
    await saveExact(afterThird);
    assert.deepEqual(
      (await inkDirFiles(frame)).filter((p) => p.endsWith(".png")),
      pngs,
    );
    const reopened = await load();
    await settle(reopened);
    assert.equal((await pages(reopened))[file], afterThird);
    assert.deepEqual(
      (await inkDirFiles(reopened)).filter((p) => p.endsWith(".png")),
      pngs,
    );
  },
);

runCase(
  "Undo 3x end state survives save and reload with png kept",
  "start",
  async ({ page, frame, load, canvas, saveExact, saveUntil }) => {
    const [row] = await allLines(page, canvas);
    await page.mouse.click(row.end, row.y);
    await settle(frame);
    await page.keyboard.type(" before");
    await saveExact("start before");
    await writeGreenPngToClipboard(page);
    await page.keyboard.press("ControlOrMeta+v");
    await saveUntil(
      (b) => b.includes("start before") && /!\[[^\]]*\]\([^)]+\)/.test(b),
    );
    const pngs = (await inkDirFiles(frame)).filter((p) => p.endsWith(".png"));
    assert.equal(pngs.length, 1);
    const pic = await findGreenPicture(page, canvas);
    assert.ok(pic);
    await page.mouse.click(pic.x, pic.bottom + 14);
    await page.keyboard.type("after");
    await settle(frame);
    await saveUntil((b) => b.endsWith("\n\nafter"));
    await page.keyboard.press("ControlOrMeta+z");
    await settle(frame);
    await page.keyboard.press("ControlOrMeta+z");
    await settle(frame);
    await page.keyboard.press("ControlOrMeta+z");
    await settle(frame);
    await saveExact("start");
    const reopened = await load();
    await settle(reopened);
    assert.equal((await pages(reopened))[file], "start");
    assert.deepEqual(
      (await inkDirFiles(reopened)).filter((p) => p.endsWith(".png")),
      pngs,
    );
  },
);

runCase(
  "unreadable picture paste creates no Undo step",
  "start",
  async ({ page, frame, canvas, saveExact }) => {
    const [row] = await allLines(page, canvas);
    await page.mouse.click(row.end, row.y);
    await settle(frame);
    await page.keyboard.type(" kept");
    await saveExact("start kept");
    await frame.evaluate(() => {
      const bad = new Blob([new Uint8Array([1, 2, 3, 4, 5])], {
        type: "image/png",
      });
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          read: async () => [
            { types: ["image/png"], getType: async () => bad },
          ],
          readText: async () => "",
        },
      });
    });
    await page.keyboard.press("ControlOrMeta+v");
    await settle(frame);
    // fixed-sleep-ok: verify unreadable clipboard image creates no insert or Undo step
    await delay(250);
    await saveExact("start kept");
    assert.equal(
      (await inkDirFiles(frame)).filter((p) => p.endsWith(".png")).length,
      0,
    );
    await page.keyboard.press("ControlOrMeta+z");
    await settle(frame);
    await saveExact("start");
  },
);

runCase(
  "click below picture, paste second picture, Undo/Redo and type without clicking",
  "first",
  async ({ page, frame, load, canvas, saveExact, saveUntil }) => {
    const [row] = await allLines(page, canvas);
    await page.mouse.click(row.end, row.y);
    await settle(frame);
    await writeGreenPngToClipboard(page);
    await page.keyboard.press("ControlOrMeta+v");
    const onePic = await saveUntil(
      (b) =>
        b.includes("first") &&
        (b.match(/!\[[^\]]*\]\([^)]+\)/g) || []).length === 1,
    );
    const pic = await findGreenPicture(page, canvas);
    assert.ok(pic);
    await page.mouse.click(pic.x, pic.bottom + 14);
    await settle(frame);
    await page.keyboard.press("ControlOrMeta+v");
    const twoPics = await saveUntil(
      (b) =>
        b.includes("first") &&
        (b.match(/!\[[^\]]*\]\([^)]+\)/g) || []).length === 2,
    );
    await page.keyboard.type("after second");
    await settle(frame);
    const withTyped = await saveUntil(
      (b) =>
        b.includes("first") &&
        (b.match(/!\[[^\]]*\]\([^)]+\)/g) || []).length === 2 &&
        b.endsWith("\n\nafter second"),
    );
    await page.keyboard.press("ControlOrMeta+z");
    await settle(frame);
    await saveExact(twoPics);
    await page.keyboard.press("ControlOrMeta+z");
    await settle(frame);
    await saveExact(onePic);
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await settle(frame);
    await saveExact(twoPics);
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await settle(frame);
    await saveExact(withTyped);
    const reopened = await load();
    await settle(reopened);
    assert.equal((await pages(reopened))[file], withTyped);
  },
);

runCase(
  "fresh page ending in picture: click below, empty Undo/Redo, edit another line saves no blank line",
  "top",
  async ({ page, frame, load, canvas, saveUntil }) => {
    const [row] = await allLines(page, canvas);
    await page.mouse.click(row.end, row.y);
    await settle(frame);
    await writeGreenPngToClipboard(page);
    await page.keyboard.press("ControlOrMeta+v");
    const onePic = await saveUntil((b) => b.startsWith("top\n\n!["));
    const fresh = await load();
    await fresh.evaluate((p) => window.openNote({ path: p }), file);
    await settle(fresh, 12);
    const freshCanvas = await fresh.locator("#notecraft_canvas").boundingBox();
    let pic = null;
    await expect
      .poll(async () => {
        await settle(fresh, 4);
        pic = await findGreenPicture(page, freshCanvas);
        return Boolean(pic);
      })
      .toBe(true);
    const [freshRow] = await allLines(page, freshCanvas);
    assert.ok(freshRow && pic);
    await page.mouse.click(pic.x, pic.bottom + 14);
    await settle(fresh);
    await page.keyboard.press("ControlOrMeta+z");
    await settle(fresh);
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await settle(fresh);
    await page.mouse.click(freshRow.end + 10, freshRow.y);
    await settle(fresh);
    await page.keyboard.type(" edited");
    const want = onePic.replace(/^top/, "top edited");
    await saveUntil((b) => b === want, fresh);
    const rawBody = await fresh.evaluate(async (p) => {
      const raw = new TextDecoder().decode(
        await window.playgroundFiles.read(p),
      );
      return raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n+/, "");
    }, file);
    assert.equal(rawBody, `${want}\n`);
    const reopened = await load();
    await settle(reopened);
    const reopenedRaw = await reopened.evaluate(async (p) => {
      const raw = new TextDecoder().decode(
        await window.playgroundFiles.read(p),
      );
      return raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n+/, "");
    }, file);
    assert.equal(reopenedRaw, `${want}\n`);
  },
);
