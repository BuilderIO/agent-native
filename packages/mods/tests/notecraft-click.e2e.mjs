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
const plain = "red blue";
const word = " silverfox";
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

async function settle(frame) {
  await frame.evaluate(async () => {
    window.holdPaint = false;
    for (let pass = 0; pass < 4; pass++)
      await new Promise(requestAnimationFrame);
  });
}

async function lines(page, canvas, count) {
  const png = await page.screenshot({ clip: canvas });
  return page.evaluate(
    async ({ image, canvas, count }) => {
      const bytes = Uint8Array.from(atob(image), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(
        new Blob([bytes], { type: "image/png" }),
      );
      const { width, height } = bitmap;
      const ctx = new OffscreenCanvas(width, height).getContext("2d");
      ctx.drawImage(bitmap, 0, 0);
      const pixels = ctx.getImageData(0, 0, width, height).data;
      const rows = [];
      for (let y = Math.round(height * 0.28); y < height * 0.68; y++) {
        const xs = [];
        for (let x = Math.round(width * 0.31); x < width * 0.78; x++) {
          const at = (y * width + x) * 4;
          if (pixels[at] < 145 && pixels[at + 1] < 145 && pixels[at + 2] < 145)
            xs.push(x);
        }
        if (xs.length < 4 || xs.length > width * 0.21) continue;
        if (!rows.length || rows.at(-1).bottom < y - 2)
          rows.push({ top: y, left: width, right: 0 });
        const row = rows.at(-1);
        row.bottom = y;
        row.left = Math.min(row.left, xs[0]);
        row.right = Math.max(row.right, xs.at(-1));
      }
      return rows
        .filter((row) => row.bottom - row.top >= 5)
        .slice(-count)
        .map((row) => ({
          x: canvas.x + row.left,
          end: canvas.x + row.right,
          y: canvas.y + (row.top + row.bottom) / 2,
        }));
    },
    { image: png.toString("base64"), canvas, count },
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

function check(
  name,
  initial,
  expected,
  act,
  { hold = true, search = false, undo = false } = {},
) {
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
    const welcome = new URL("/welcome-notebook.zip", url).href;
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (
        m.type() === "error" &&
        !(m.location().url === welcome && m.text().includes("404"))
      )
        errors.push(m.text());
    });
    page.on("response", (r) => {
      if (r.status() >= 400 && !(r.url() === welcome && r.status() === 404))
        errors.push(r.url());
    });
    page.on("requestfailed", (r) => {
      if (r.url() !== welcome) errors.push(r.url());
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
    const file = "browser:/NoteCraft/quick-notes/opened-files/ink/index.md";
    await expect.poll(async () => (await pages(frame))[file]).toBe(initial);
    await settle(frame);
    const before = await pages(frame);
    const canvas = await frame.locator("#notecraft_canvas").boundingBox();
    if (search) {
      await page.mouse.click(
        canvas.x + canvas.width * 0.73,
        canvas.y + canvas.height * 0.018,
      );
      await settle(frame);
      assert.equal(
        await frame.evaluate(() => document.activeElement.tagName),
        "INPUT",
      );
      await page.keyboard.press("Escape");
      await settle(frame);
    }
    const count = initial.split("\n\n").length;
    const rows = await lines(page, canvas, count);
    assert.equal(rows.length, count);
    const click = (row, x = row.end, clickCount = 1) =>
      page.mouse.click(x, row.y, { clickCount });
    await frame.evaluate((hold) => {
      window.holdPaint = hold;
    }, hold);
    await act({ page, frame, click, keys: page.keyboard, rows, canvas });
    await settle(frame);
    const matchesBody = (actual, want) =>
      want instanceof RegExp ? want.test(actual) : actual === want;
    const save = async (body) => {
      await page.keyboard.press("ControlOrMeta+s");
      await settle(frame);
      if (body instanceof RegExp) {
        await expect
          .poll(async () => {
            const all = await pages(frame);
            return (
              matchesBody(all[file] ?? "", body) &&
              Object.keys(all).every((k) => k === file || all[k] === before[k])
            );
          })
          .toBe(true);
      } else {
        await expect
          .poll(() => pages(frame))
          .toEqual({ ...before, [file]: body });
      }
    };
    await save(expected);
    if (undo) {
      await page.keyboard.press("ControlOrMeta+z");
      await settle(frame);
      await save(initial);
    }
    const reopened = await load();
    await settle(reopened);
    const finalWant = undo ? initial : expected;
    if (finalWant instanceof RegExp) {
      const all = await pages(reopened);
      assert.match(all[file] ?? "", finalWant);
      for (const k of Object.keys(before)) {
        if (k !== file) assert.equal(all[k], before[k]);
      }
    } else {
      assert.deepEqual(await pages(reopened), { ...before, [file]: finalWant });
    }
    assert.deepEqual(errors, []);
  });
}

check(
  "settled click at end of paragraph",
  plain,
  plain + word,
  async ({ click, rows, keys, frame }) => {
    await click(rows[0]);
    await settle(frame);
    assert.equal(
      await frame.evaluate(() => document.activeElement.tagName),
      "INPUT",
    );
    await keys.type(word);
  },
  { hold: false, search: true },
);

for (const hold of [false, true]) {
  for (const ms of [0, 30, 100, 300]) {
    check(
      `Search, Escape, end, ${ms}ms, frames ${hold ? "held" : "running"}`,
      plain,
      plain + word,
      async ({ click, rows, keys }) => {
        await click(rows[0]);
        if (ms) {
          // fixed-sleep-ok: exercise clicking then typing after the explicit 30/100/300ms delay under test
          await delay(ms);
        }
        await keys.type(word);
      },
      { hold, search: true },
    );
  }
}

check(
  "start of paragraph",
  plain,
  "foxred blue",
  async ({ click, rows, keys }) => {
    await click(rows[0], rows[0].x);
    await keys.type("fox");
  },
);
check(
  "Undo a single first letter",
  plain,
  plain + "z",
  async ({ click, rows, keys }) => {
    await click(rows[0]);
    await keys.type("z");
  },
  { undo: true },
);
for (const [name, prefix] of [
  ["list", "- "],
  ["heading", "## "],
]) {
  check(
    name,
    prefix + plain,
    prefix + plain + word,
    async ({ click, rows, keys }) => {
      await click(rows[0]);
      await keys.type(word);
    },
  );
}
check(
  "table cell",
  "| sky |\n| --- |\n| blue |",
  "| sky |\n| --- |\n| bluefox |",
  async ({ click, rows, keys }) => {
    await click(rows[0]);
    await keys.type("fox");
  },
);
check(
  "new text box",
  plain,
  /^<div class="nc-box"[^>]*>\n\nred blue\n\n<\/div>\n\n<div class="nc-box"[^>]*>\n\nfox\n\n<\/div>$/,
  async ({ page, rows, keys, canvas }) => {
    await page.mouse.click(rows[0].x, rows[0].y + canvas.height * 0.14);
    await keys.type("fox");
  },
);
check(
  "double click replaces one word",
  plain,
  "fox blue",
  async ({ click, rows, keys }) => {
    await click(rows[0], rows[0].x + (rows[0].end - rows[0].x) * 0.2, 2);
    await keys.type("fox");
  },
);
check(
  "triple click replaces the line",
  plain,
  "fox",
  async ({ click, rows, keys }) => {
    await click(rows[0], rows[0].x + (rows[0].end - rows[0].x) * 0.2, 3);
    await keys.type("fox");
  },
);
check(
  "two paragraphs without an intervening paint",
  "red\n\nblue",
  "redA\n\nblueB",
  async ({ click, rows, keys }) => {
    await click(rows[0]);
    await keys.type("A");
    await click(rows[1]);
    await keys.type("B");
  },
);
check(
  "paste first",
  plain,
  plain + word,
  async ({ page, click, rows, keys }) => {
    await page.evaluate((word) => navigator.clipboard.writeText(word), word);
    await click(rows[0]);
    await keys.press("ControlOrMeta+v");
  },
);
for (const commit of [true, false]) {
  check(
    commit ? "commit Japanese once" : "cancel Japanese then type",
    plain,
    plain + (commit ? "日本" : "z"),
    async ({ page, frame, click, rows, keys }) => {
      const session = await page.context().newCDPSession(page);
      await click(rows[0]);
      assert.equal(
        await frame.evaluate(() => document.activeElement.tagName),
        "INPUT",
      );
      const compose = (text) =>
        session.send("Input.imeSetComposition", {
          text,
          selectionStart: text.length,
          selectionEnd: text.length,
        });
      await compose("にほん");
      if (commit) await session.send("Input.insertText", { text: "日本" });
      else {
        await compose("");
        await keys.type("z");
      }
    },
  );
}
check(
  "second click moves the cursor left in a populated cell",
  "| sky |\n| --- |\n| blue |",
  "| sky |\n| --- |\n| foxblue |",
  async ({ click, rows, keys, frame }) => {
    await click(rows[0]);
    await settle(frame);
    // fixed-sleep-ok: wait past egui 300ms double-click threshold so second click is separate
    await delay(350);
    await click(rows[0], rows[0].x);
    await keys.type("fox");
  },
  { hold: false },
);
