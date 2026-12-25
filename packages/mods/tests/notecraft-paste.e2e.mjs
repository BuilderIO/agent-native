// Run against a local Trunk dist with NOTECRAFT_URL and NOTECRAFT_GUEST
// (Desktop's NoteFilesGuest.ts) using node --test notecraft-paste.e2e.mjs.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { after, before, test } from "node:test";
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
const file = "browser:/NoteCraft/quick-notes/opened-files/ink/index.md";
let browser;

before(async () => {
  browser = await chromium.launch({
    headless: true,
    args: ["--enable-unsafe-swiftshader", "--use-mock-keychain"],
  });
});
after(async () => browser?.close());

function installHook() {
  window.playgroundFiles.onOpen = (open) => {
    window.openNote = open;
  };
}

async function settle(frame, passes = 6) {
  await frame.evaluate(async (n) => {
    for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame);
  }, passes);
}

async function lines(page, canvas, count = 1) {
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
      let minX = width,
        maxX = -1,
        minY = height,
        maxY = -1,
        hits = 0;
      for (let y = Math.round(height * 0.25); y < height * 0.85; y++) {
        for (let x = Math.round(width * 0.3); x < width * 0.85; x++) {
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
        x: canvas.x + (minX + maxX) / 2,
        y: canvas.y + (minY + maxY) / 2,
        hits,
      };
    },
    { image: png.toString("base64"), canvas },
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

function isOptionalAsset(assetUrl) {
  const path = new URL(assetUrl).pathname;
  return path === "/welcome-notebook.zip" || path.startsWith("/models/ocr/");
}

function pasteTest(name, fn) {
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
      if (optional404s > 0 && m.text().includes("status of 404 (Not Found)"))
        return;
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
      const setup = guest + `<script>(${installHook})();</script>`;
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
    }, plain);
    await expect.poll(async () => (await pages(frame))[file]).toBe(plain);
    await settle(frame);
    const before = await pages(frame);
    const canvas = await frame.locator("#notecraft_canvas").boundingBox();
    const [row] = await lines(page, canvas, 1);
    assert.ok(row, "found initial paragraph line");
    const clickEnd = async (targetFrame = frame) => {
      await page.mouse.click(row.end, row.y);
      await settle(targetFrame);
    };
    const save = async (expectedBody, targetFrame = frame) => {
      await page.keyboard.press("ControlOrMeta+s");
      await settle(targetFrame);
      await expect
        .poll(() => pages(targetFrame))
        .toEqual({ ...before, [file]: expectedBody });
    };
    await fn({
      page,
      frame,
      load,
      before,
      canvas,
      row,
      clickEnd,
      save,
      errors,
    });
    assert.deepEqual(errors, []);
  });
}

pasteTest(
  "Cmd+V with text",
  async ({ page, frame, load, before, clickEnd, save }) => {
    await page.evaluate((w) => navigator.clipboard.writeText(w), word);
    await clickEnd();
    await page.keyboard.press("ControlOrMeta+v");
    await page.waitForTimeout(250);
    await save(plain + word);
    await page.keyboard.press("ControlOrMeta+z");
    await settle(frame);
    await save(plain);
    await clickEnd();
    await page.keyboard.press("ControlOrMeta+v");
    await page.waitForTimeout(250);
    await save(plain + word);
    await page.keyboard.type("!");
    await save(plain + word + "!");
    const reopened = await load();
    await settle(reopened);
    assert.deepEqual(await pages(reopened), {
      ...before,
      [file]: plain + word + "!",
    });
  },
);

pasteTest("Cmd+V with picture", async ({ page, frame, load, clickEnd }) => {
  await writeGreenPngToClipboard(page);
  await clickEnd();
  await page.keyboard.press("ControlOrMeta+v");
  await page.waitForTimeout(500);
  await settle(frame);
  await page.keyboard.press("ControlOrMeta+s");
  await settle(frame);
  await expect
    .poll(async () => {
      const body = (await pages(frame))[file];
      const imgs = body.match(/!\[[^\]]*\]\([^)]+\)/g) || [];
      return body.includes(plain) && imgs.length === 1;
    })
    .toBe(true);
  const pngs = (await inkDirFiles(frame)).filter((p) => p.endsWith(".png"));
  assert.equal(pngs.length, 1);
  // App still answers, Undo works cleanly, and a pasted picture survives reload.
  await clickEnd();
  await page.keyboard.type("!");
  await settle(frame);
  await page.keyboard.press("ControlOrMeta+s");
  await settle(frame);
  await expect
    .poll(async () => (await pages(frame))[file].includes("red blue!"))
    .toBe(true);
  await page.keyboard.press("ControlOrMeta+z");
  await settle(frame);
  await page.keyboard.press("ControlOrMeta+s");
  await settle(frame);
  await expect.poll(async () => (await pages(frame))[file]).toBe(plain);
  await clickEnd();
  await page.keyboard.press("ControlOrMeta+v");
  await page.waitForTimeout(500);
  await settle(frame);
  await page.keyboard.press("ControlOrMeta+s");
  await settle(frame);
  await expect
    .poll(async () => {
      const body = (await pages(frame))[file];
      const imgs = body.match(/!\[[^\]]*\]\([^)]+\)/g) || [];
      return body.includes(plain) && imgs.length === 1;
    })
    .toBe(true);
  const finalBody = (await pages(frame))[file];
  const reopened = await load();
  await settle(reopened);
  assert.equal((await pages(reopened))[file], finalBody);
});

pasteTest(
  "Cmd+V with empty clipboard",
  async ({ page, frame, load, before, clickEnd, save }) => {
    await page.evaluate(() => navigator.clipboard.writeText(""));
    await clickEnd();
    await page.keyboard.press("ControlOrMeta+v");
    await page.waitForTimeout(250);
    await settle(frame);
    await save(plain);
    await page.keyboard.type(" ok");
    await save(plain + " ok");
    await page.keyboard.press("ControlOrMeta+z");
    await settle(frame);
    await save(plain);
    await clickEnd();
    await page.keyboard.type(" ok");
    await save(plain + " ok");
    const reopened = await load();
    await settle(reopened);
    assert.deepEqual(await pages(reopened), {
      ...before,
      [file]: plain + " ok",
    });
  },
);

pasteTest(
  "Cmd+V with clipboard read refused",
  async ({ page, frame, load, before, clickEnd, save }) => {
    await page.evaluate(() => navigator.clipboard.writeText(""));
    await frame.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: {
          read: () =>
            Promise.reject(new DOMException("Denied", "NotAllowedError")),
          readText: () =>
            Promise.reject(new DOMException("Denied", "NotAllowedError")),
          write: () =>
            Promise.reject(new DOMException("Denied", "NotAllowedError")),
          writeText: () =>
            Promise.reject(new DOMException("Denied", "NotAllowedError")),
        },
        configurable: true,
      });
    });
    await clickEnd();
    await page.keyboard.press("ControlOrMeta+v");
    await page.waitForTimeout(250);
    await settle(frame);
    await save(plain);
    await page.keyboard.type(" ok");
    await save(plain + " ok");
    const reopened = await load();
    await settle(reopened);
    assert.deepEqual(await pages(reopened), {
      ...before,
      [file]: plain + " ok",
    });
  },
);

pasteTest(
  "Cmd+Shift+V",
  async ({ page, frame, load, before, clickEnd, save }) => {
    await page.evaluate((w) => navigator.clipboard.writeText(w), word);
    await clickEnd();
    await page.keyboard.press("ControlOrMeta+Shift+v");
    await page.waitForTimeout(250);
    await settle(frame);
    const afterPlain = (await pages(frame))[file];
    assert.ok(afterPlain === plain || afterPlain === plain + word);
    await page.keyboard.type(" ok");
    await save(afterPlain + " ok");
    await page.keyboard.press("ControlOrMeta+z");
    await settle(frame);
    await save(afterPlain);
    await clickEnd();
    await page.keyboard.type(" ok");
    await save(afterPlain + " ok");
    const reopened = await load();
    await settle(reopened);
    assert.deepEqual(await pages(reopened), {
      ...before,
      [file]: afterPlain + " ok",
    });
  },
);

pasteTest(
  "Ribbon Paste with text",
  async ({ page, frame, load, before, clickEnd, save }) => {
    await page.evaluate((w) => navigator.clipboard.writeText(w), word);
    await clickEnd();
    await page.mouse.click(26, 75);
    await page.waitForTimeout(400);
    await save(plain + word);
    await page.keyboard.press("ControlOrMeta+z");
    await settle(frame);
    await save(plain);
    await clickEnd();
    await page.mouse.click(26, 75);
    await page.waitForTimeout(400);
    await save(plain + word);
    await page.keyboard.type("!");
    await save(plain + word + "!");
    const reopened = await load();
    await settle(reopened);
    assert.deepEqual(await pages(reopened), {
      ...before,
      [file]: plain + word + "!",
    });
  },
);

pasteTest(
  "right-click menu on page",
  async ({ page, frame, load, before, row, clickEnd, save }) => {
    await clickEnd();
    await page.mouse.click(row.x + 20, row.y, { button: "right" });
    await page.waitForTimeout(250);
    await settle(frame);
    await page.keyboard.press("Escape");
    await settle(frame);
    await page.mouse.click(row.x + 20, row.y + 80, { button: "right" });
    await page.waitForTimeout(250);
    await settle(frame);
    await page.keyboard.press("Escape");
    await settle(frame);
    await clickEnd();
    await page.keyboard.type(" ok");
    await save(plain + " ok");
    await page.keyboard.press("ControlOrMeta+z");
    await settle(frame);
    await save(plain);
    await clickEnd();
    await page.keyboard.type(" ok");
    await save(plain + " ok");
    const reopened = await load();
    await settle(reopened);
    assert.deepEqual(await pages(reopened), {
      ...before,
      [file]: plain + " ok",
    });
  },
);

pasteTest(
  "right-click menu on picture",
  async ({ page, frame, load, canvas, clickEnd }) => {
    await writeGreenPngToClipboard(page);
    await clickEnd();
    await page.keyboard.press("ControlOrMeta+v");
    await page.waitForTimeout(500);
    await settle(frame);
    await page.keyboard.press("ControlOrMeta+s");
    await settle(frame);
    await expect
      .poll(
        async () =>
          ((await pages(frame))[file].match(/!\[[^\]]*\]\([^)]+\)/g) || [])
            .length,
      )
      .toBe(1);
    const pic = await findGreenPicture(page, canvas);
    assert.ok(pic, "found rendered green picture on canvas");
    await page.mouse.click(pic.x, pic.y, { button: "right" });
    await page.waitForTimeout(250);
    await settle(frame);
    await page.keyboard.press("Escape");
    await settle(frame);
    await clickEnd();
    await page.keyboard.type(" ok");
    await settle(frame);
    await page.keyboard.press("ControlOrMeta+s");
    await settle(frame);
    await expect
      .poll(async () => (await pages(frame))[file].includes("red blue ok"))
      .toBe(true);
    const saved = (await pages(frame))[file];
    const reopened = await load();
    await settle(reopened);
    assert.equal((await pages(reopened))[file], saved);
  },
);

pasteTest(
  "paste event only without V key (Desktop Edit menu)",
  async ({ page, frame, load, before, clickEnd, save }) => {
    await page.evaluate((w) => navigator.clipboard.writeText(w), word);
    await frame.evaluate(() => {
      window.__vKeys = 0;
      window.__pasteEvents = 0;
      window.addEventListener(
        "keydown",
        (e) => {
          if (e.key && e.key.toLowerCase() === "v") window.__vKeys++;
        },
        true,
      );
      window.addEventListener(
        "paste",
        () => {
          window.__pasteEvents++;
        },
        true,
      );
    });
    const cdp = await page.context().newCDPSession(page);
    const pasteViaMenu = async () => {
      await cdp.send("Input.dispatchKeyEvent", {
        type: "rawKeyDown",
        commands: ["paste"],
      });
    };
    await clickEnd();
    await pasteViaMenu();
    await page.waitForTimeout(250);
    await save(plain + word);
    assert.equal(await frame.evaluate(() => window.__vKeys), 0);
    assert.equal(await frame.evaluate(() => window.__pasteEvents), 1);
    await page.keyboard.press("ControlOrMeta+z");
    await settle(frame);
    await save(plain);
    await clickEnd();
    await pasteViaMenu();
    await page.waitForTimeout(250);
    await save(plain + word);
    await page.keyboard.type("!");
    await save(plain + word + "!");
    const reopened = await load();
    await settle(reopened);
    assert.deepEqual(await pages(reopened), {
      ...before,
      [file]: plain + word + "!",
    });
  },
);
