import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync, readdirSync, existsSync } from "node:fs";

import type { Page, Request } from "@playwright/test";

import { profileRoute } from "./workload-allocation.ts";
import { benchmarkBrowser } from "./workload-browser.ts";
import {
  digest,
  escapeText,
  image,
  novel,
  tiger,
} from "./workload-fixtures.ts";
import { pasteWorkout } from "./workload-text-paste.ts";
import { nativeTiger } from "./workload-tiger.ts";

const [workload, destination] = process.argv.slice(2);
const base = process.env.APP_URL;
if (
  !base ||
  !destination ||
  ![
    "empty",
    "chrome-blank",
    "dashboard",
    "circles",
    "editable-circles",
    "editable-path",
    "path",
    "tiger",
    "editable-tiger",
    "images",
    "novel",
    "small-text",
    "paste-novel",
    "paste-small",
  ].includes(workload)
)
  throw Error(
    "Expected a local Design URL, supported workload and results file",
  );
const objectCount = 2048;
const sample =
  'id="bench-sample" data-agent-native-node-id="bench-sample" data-agent-native-layer-name="Workload sample"';
const illustration =
  workload === "tiger"
    ? (await tiger())
        .replace(/^[\s\S]*?(?=<svg)/, "")
        .replace("<svg ", "<svg data-benchmark-shapes ")
        .replace("<path ", "<path " + sample + " ")
    : "";
const rebuiltTiger =
  workload === "editable-tiger" ? await nativeTiger(await tiger()) : null;
const rawText = ["novel", "small-text", "paste-novel", "paste-small"].includes(
  workload,
)
  ? await novel()
  : "";
const text = (
  ["small-text", "paste-small"].includes(workload)
    ? Buffer.from(rawText).subarray(0, 200000).toString("utf8")
    : rawText
)
  .replaceAll("\r\n", "\n")
  .replaceAll("\r", "\n");
const textHash = digest(text);
const assets: string[] = [],
  assetHashes = new Set<string>();
let expected = 0;
function geometry(count: number) {
  if (
    workload === "empty" ||
    workload === "dashboard" ||
    workload === "chrome-blank"
  )
    return "";
  if (workload === "tiger") return illustration;
  if (rebuiltTiger) return rebuiltTiger.markup;
  if (workload === "images")
    return assets
      .slice(0, count)
      .map(
        (src, i) =>
          "<img " +
          (i === 0 ? sample : "") +
          ' data-benchmark-image="' +
          i +
          '" width="32" height="32" src="' +
          src +
          '" />',
      )
      .join("");
  if (rawText)
    return Array.from(
      { length: count },
      (_, i) =>
        "<pre " +
        (i === 0 ? sample : "") +
        ' data-benchmark-text="yes" style="width:480px;white-space:pre-wrap">' +
        escapeText(text) +
        "</pre>",
    ).join("");
  if (workload === "editable-circles")
    return Array.from({ length: objectCount }, (_, i) => {
      const attributes =
        i === 0
          ? sample
          : 'data-agent-native-node-id="bench-circle-' +
            i +
            '" data-agent-native-layer-name="Circle ' +
            i +
            '"';
      return (
        "<div " +
        attributes +
        ' data-an-primitive="ellipse" style="position:absolute;left:' +
        (1 + (i % 64) * 8) +
        "px;top:" +
        (5 + Math.floor(i / 64) * 16) +
        'px;width:6px;height:6px;border-radius:50%;background:black"></div>'
      );
    }).join("");
  const shape =
    workload === "circles"
      ? Array.from(
          { length: objectCount },
          (_, i) =>
            "<circle " +
            (i === 0 ? sample : "") +
            ' cx="' +
            (4 + (i % 64) * 8) +
            '" cy="' +
            (8 + Math.floor(i / 64) * 16) +
            '" r="3"/>',
        ).join("")
      : "<path " +
        (workload === "editable-path" ? "" : sample) +
        ' d="M256 256 ' +
        Array.from({ length: objectCount }, (_, i) => {
          const a = (2 * Math.PI * i) / objectCount,
            b = (2 * Math.PI * (i + 0.5)) / objectCount;
          return (
            "C" +
            [
              256 + 230 * Math.cos(a),
              256 + 230 * Math.sin(a),
              256 + 230 * Math.cos(b),
              256 + 230 * Math.sin(b),
              256,
              256,
            ]
              .map((n) => n.toFixed(3))
              .join(" ")
          );
        }).join(" ") +
        ' Z"/>';
  return (
    "<svg " +
    (workload === "editable-path"
      ? sample +
        ' data-an-primitive="path" style="position:absolute;left:0;top:0;width:512px;height:512px" '
      : "") +
    'data-benchmark-shapes xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">' +
    shape +
    "</svg>"
  );
}
const html = (count: number) =>
  '<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:512px;height:512px;background:white}</style></head><body data-benchmark-canvas="yes">' +
  geometry(count) +
  "</body></html>";
const fileIds: string[] = [];
async function uploadImages(to: number) {
  while (assets.length < to) {
    const i = assets.length,
      data = image(i),
      hash = digest(data);
    assert.ok(!assetHashes.has(hash));
    assetHashes.add(hash);
    const receipt = await action("upload-image", {
      filename: "raster-" + i + ".png",
      data: "data:image/png;base64," + data.toString("base64"),
    });
    assert.equal(typeof receipt.url, "string");
    assert.ok(!assets.includes(receipt.url));
    assets.push(receipt.url);
  }
}
const ids: string[] = [];
const emit = (phase: string, data: object) => {
  const row = JSON.stringify({ phase, workload, ...data });
  appendFileSync(destination, row + "\n");
  console.log(row);
};
async function action(name: string, input: unknown) {
  const res = await fetch(base + "/_agent-native/actions/" + name, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Agent-Native-CSRF": "1" },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok)
    throw Error(
      name + " " + res.status + " " + (await res.text()).slice(0, 300),
    );
  return await res.json();
}
async function create(content = html(0)) {
  const { id } = await action("create-design", {
    title: "Workload footprint " + workload + " " + (ids.length + 1),
    projectType: "prototype",
  });
  assert.ok(id);
  ids.push(id);
  const file = await action("create-file", {
    designId: id,
    filename: "canvas.html",
    content,
    fileType: "html",
  });
  fileIds.push(file.id);
  await action("update-design", {
    id,
    dataOperations: [
      ...["canvasFrames", "screenMetadata"].flatMap((group) =>
        ["width", "height"].map((k) => ({
          op: "set",
          path: [group, file.id, k],
          value: 512,
        })),
      ),
      {
        op: "set",
        path: ["screenMetadata", file.id, "heightPinned"],
        value: true,
      },
      {
        op: "set",
        path: ["screenMetadata", file.id, "heightMode"],
        value: "fixed",
      },
    ],
  });
  if (workload === "editable-circles" && ids.length === 1) {
    const url = new URL("/_agent-native/actions/read-source-file", base);
    url.searchParams.set("designId", id);
    url.searchParams.set("fileId", file.id);
    const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    assert.ok(res.ok);
    const saved = await res.json();
    const count = (saved.content.match(/data-an-primitive="ellipse"/g) ?? [])
      .length;
    emit("persisted-initial-shapes", {
      count,
      bytes: Buffer.byteLength(saved.content),
    });
    assert.equal(count, 2048);
  }
  return id;
}
function footprint(root: number, roles: Map<number, string>) {
  const rolesPss: Record<string, number> = {};
  const parent = new Map<number, number>();
  for (const ent of readdirSync("/proc"))
    if (/^\d+$/.test(ent)) {
      try {
        const st = readFileSync("/proc/" + ent + "/stat", "utf8");
        parent.set(
          +ent,
          Number(st.slice(st.lastIndexOf(")") + 2).split(" ")[1]),
        );
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
  function owned(pid: number) {
    while (pid > 1 && pid !== root) pid = parent.get(pid) ?? 0;
    return pid === root;
  }
  const pids = Array.from(parent.keys()).filter(owned);
  let pssKiB = 0,
    rssKiB = 0,
    privateKiB = 0,
    count = 0;
  for (const pid of pids) {
    let text: string;
    try {
      text = readFileSync("/proc/" + pid + "/smaps_rollup", "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
      try {
        text = execFileSync(
          "sudo",
          ["-n", "cat", "/proc/" + pid + "/smaps_rollup"],
          { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
        );
      } catch (fallbackError) {
        if (!existsSync("/proc/" + pid + "/smaps_rollup")) continue;
        throw fallbackError;
      }
    }
    const number = (k: string) => {
      const m = text.match(new RegExp("^" + k + ":\\s+(\\d+) kB", "m"));
      if (!m) throw Error("Missing " + k);
      return +m[1];
    };
    const role = roles.get(pid) ?? "unclassified";
    rolesPss[role] = (rolesPss[role] ?? 0) + number("Pss");
    pssKiB += number("Pss");
    rssKiB += number("Rss");
    privateKiB += number("Private_Clean") + number("Private_Dirty");
    count++;
  }
  if (!count) throw Error("Browser process tree unavailable");
  return { pssKiB, rssKiB, privateKiB, processes: count, rolesPss };
}
const desktopScheduling = process.env.DESIGN_FOOTPRINT_DESKTOP === "1";
const session = await benchmarkBrowser(
  desktopScheduling,
  process.env.DESIGN_FOOTPRINT_HEADED === "1",
);
const { browser, context: ctx } = session;
await ctx.addInitScript("globalThis.__name = (fn) => fn");
const desktopHome = process.env.DESIGN_FOOTPRINT_HOME_READY === "1";
const desktopEditorExit = process.env.DESIGN_FOOTPRINT_EDITOR_EXIT === "1";
const pending = new Set<Request>();
if (desktopHome) {
  ctx.on("request", (r) => pending.add(r));
  ctx.on("requestfinished", (r) => pending.delete(r));
  ctx.on("requestfailed", (r) => pending.delete(r));
}
function pendingRequests() {
  const counts: Record<string, number> = {};
  for (const r of pending) {
    const u = new URL(r.url());
    const key =
      r.resourceType() +
      " " +
      u.pathname.replace(/\/assets\/[^/]+$/, "/assets/…");
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}
async function openHome(page: Page) {
  if (!desktopHome && !desktopEditorExit) {
    await page.goto(base + "/home", { waitUntil: "networkidle" });
    return;
  }
  await page.bringToFront();
  await page.goto(base + "/home", { waitUntil: "commit", timeout: 45000 });
  await page
    .locator('[data-design-home-library-tab="templates"]')
    .waitFor({ timeout: 45000 });
  emit("home-ready", { tabs: ctx.pages().length, pending: pendingRequests() });
}
const pages: Page[] = [];
const timeOrigins = new Map<Page, number>();
async function measure(stage: string) {
  await new Promise((r) => setTimeout(r, 2000));
  const samples = [];
  for (let i = 0; i < 3; i++) {
    const root = await browser.newBrowserCDPSession();
    const { processInfo } = await root.send("SystemInfo.getProcessInfo");
    await root.detach();
    samples.push(
      footprint(session.pid, new Map(processInfo.map((v) => [v.id, v.type]))),
    );
    await new Promise((r) => setTimeout(r, 400));
  }
  const isolates = new Map<string, number>();
  for (const page of ctx.pages()) {
    const session = await ctx.newCDPSession(page);
    const { id } = await session.send("Runtime.getIsolateId");
    const { usedSize } = await session.send("Runtime.getHeapUsage");
    isolates.set(id, usedSize);
    await session.detach();
  }
  const visibility = await Promise.all(
    ctx.pages().map((p) =>
      p.evaluate(() => ({
        state: document.visibilityState,
        discarded: "wasDiscarded" in document && document.wasDiscarded === true,
      })),
    ),
  );
  emit("measurement", {
    stage,
    visibility,
    documents: pages.length,
    footprint: samples,
    pageIsolateCount: isolates.size,
    pageIsolateUsedBytes: [...isolates.values()].reduce((a, b) => a + b, 0),
  });
}
async function inspect(page: Page, verifyEveryPixel = true) {
  const end = Date.now() + 45000;
  let latestGeometry: unknown = null;
  while (Date.now() < end) {
    for (const frame of page.frames().slice(1)) {
      try {
        const data = await frame.evaluate(
          async ({ kind, count, verifyEveryPixel }) => {
            const body = document.querySelector("body[data-benchmark-canvas]");
            if (!body || document.readyState !== "complete") return null;
            const imgs = Array.from(
              body.querySelectorAll<HTMLImageElement>(
                "img[data-benchmark-image]",
              ),
            );
            const boxes = Array.from(
              body.querySelectorAll("pre[data-benchmark-text]"),
            );
            if (
              (kind === "images" && imgs.length !== count) ||
              (["novel", "small-text"].includes(kind) && boxes.length !== count)
            )
              return null;
            const pixelKeys = new Set<string>(),
              textDigests = new Set<string>();
            const isVisible = (img: HTMLImageElement) => {
              const r = img.getBoundingClientRect();
              return (
                r.right > 0 &&
                r.bottom > 0 &&
                r.top < innerHeight &&
                r.left < innerWidth
              );
            };
            const initiallyVisible = imgs.filter(isVisible).length;
            if (imgs.length) {
              const c = document.createElement("canvas");
              c.width = c.height = 1;
              const ctx = c.getContext("2d", { willReadFrequently: true })!;
              const visit = verifyEveryPixel ? imgs : imgs.filter(isVisible);
              for (const img of visit) {
                if (verifyEveryPixel && !isVisible(img))
                  img.scrollIntoView({ block: "nearest" });
                await img.decode();
                if (img.naturalWidth !== 1024 || img.naturalHeight !== 1024)
                  throw Error("Image dimensions changed");
                ctx.drawImage(img, 0, 0, 1, 1, 0, 0, 1, 1);
                pixelKeys.add(
                  Array.from(ctx.getImageData(0, 0, 1, 1).data).join(","),
                );
              }
            }
            for (const box of boxes) {
              const hash = await crypto.subtle.digest(
                "SHA-256",
                new TextEncoder().encode(box.textContent ?? ""),
              );
              textDigests.add(
                Array.from(new Uint8Array(hash), (b) =>
                  b.toString(16).padStart(2, "0"),
                ).join(""),
              );
            }
            const rect = body.getBoundingClientRect();
            return {
              images: imgs.length,
              initiallyVisible,
              pixelKeys: pixelKeys.size,
              boxes: boxes.length,
              textDigests: [...textDigests],
              editableGroups: body.querySelectorAll(
                '[data-an-primitive="group"]',
              ).length,
              ellipseCount: body.querySelectorAll(
                '[data-an-primitive="ellipse"]',
              ).length,
              nativeEllipseIds: new Set(
                Array.from(
                  body.querySelectorAll('[data-an-primitive="ellipse"]'),
                  (n) => n.getAttribute("data-agent-native-node-id"),
                ),
              ).size,
              nativeRound: Array.from(
                body.querySelectorAll('[data-an-primitive="ellipse"]'),
              ).every((n) => {
                const css = getComputedStyle(n);
                return (
                  css.width === "6px" &&
                  css.height === "6px" &&
                  css.borderRadius === "50%"
                );
              }),
              nativePaths: body.querySelectorAll(
                'svg[data-an-primitive="path"]',
              ).length,
              groups: body.querySelectorAll("svg[data-benchmark-shapes] g")
                .length,
              width: rect.width,
              height: rect.height,
              circles: body.querySelectorAll(
                "svg[data-benchmark-shapes] circle",
              ).length,
              paths: body.querySelectorAll("svg[data-benchmark-shapes] path")
                .length,
              cubics: (
                body
                  .querySelector("svg[data-benchmark-shapes] path")
                  ?.getAttribute("d")
                  ?.match(/C/g) ?? []
              ).length,
            };
          },
          { kind: workload, count: expected, verifyEveryPixel },
        );
        if (data) {
          assert.equal(data.width, 512, "rendered canvas width " + data.width);
          assert.equal(
            data.height,
            512,
            "rendered canvas height " + data.height,
          );
          assert.equal(data.circles, workload === "circles" ? 2048 : 0);
          if (workload === "path" || workload === "editable-path")
            assert.equal(data.cubics, 2048);
          if (workload === "editable-circles") {
            latestGeometry = {
              nativeEllipseIds: data.nativeEllipseIds,
              ellipseCount: data.ellipseCount,
              round: data.nativeRound,
            };
            if (data.nativeEllipseIds !== 2048) continue;
            assert.equal(data.ellipseCount, 2048);
            assert.equal(data.nativeRound, true);
          }
          if (workload === "editable-path") assert.equal(data.nativePaths, 1);
          if (workload === "editable-tiger") {
            latestGeometry = {
              paths: data.paths,
              nativePaths: data.nativePaths,
              groups: data.editableGroups,
            };
            if (
              data.paths !== 240 ||
              data.nativePaths !== 240 ||
              data.editableGroups !== 241
            )
              continue;
          }
          assert.equal(
            data.paths,
            ["tiger", "editable-tiger"].includes(workload)
              ? 240
              : workload === "path" || workload === "editable-path"
                ? 1
                : 0,
          );
          if (workload === "tiger") assert.equal(data.groups, 241);
          if (workload === "editable-tiger") {
            assert.equal(data.editableGroups, 241);
            assert.equal(data.nativePaths, 240);
          }
          if (workload === "images")
            assert.equal(
              data.pixelKeys,
              verifyEveryPixel ? expected : data.initiallyVisible,
            );
          if (rawText && expected)
            assert.deepEqual(data.textDigests, [textHash]);
          return data;
        }
      } catch (error) {
        if (
          !/Execution context was destroyed|Frame was detached/.test(
            String(error),
          )
        )
          throw error;
      }
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw Error(
    "Rendered benchmark canvas missing; frames=" +
      page.frames().length +
      " latestGeometry=" +
      JSON.stringify(latestGeometry),
  );
}
async function open(page: Page, id: string, verifyEveryPixel = true) {
  const start = performance.now();
  await page.goto(base + "/design/" + id, { waitUntil: "domcontentloaded" });
  await page
    .getByRole("button", { name: "Move", exact: true })
    .waitFor({ timeout: 60000 });
  const toolsMs = performance.now() - start;
  timeOrigins.set(page, await page.evaluate(() => performance.timeOrigin));
  await page.locator("[data-screen-card]").first().waitFor();
  const data = await inspect(page, verifyEveryPixel);
  const frameBounds = await page
    .locator("[data-screen-card]")
    .first()
    .evaluate((node) => ({
      width: parseFloat(getComputedStyle(node).width),
      height: parseFloat(getComputedStyle(node).height),
    }));
  assert.equal(frameBounds.width, 512, "screen-card width");
  assert.equal(frameBounds.height, 512, "screen-card height");
  emit("ready", {
    ordinal: pages.length,
    frameBounds,
    toolsMs,
    readyMs: performance.now() - start,
    ...data,
  });
}
async function camera(page: Page) {
  const world = page.locator("[data-multi-screen-canvas-world]").first();
  const trans = () => world.evaluate((el) => getComputedStyle(el).transform);
  const button = page.getByRole("button", { name: /^\d+%$/ }).first();
  const original = await button.innerText(),
    target = original === "80%" ? "100%" : "80%";
  const zoomStart = performance.now(),
    before = await trans();
  await button.click();
  const input = page.getByRole("textbox", { name: "Zoom percentage" });
  await input.fill(target);
  await input.press("Enter");
  await page
    .getByRole("button", { name: target, exact: true })
    .first()
    .waitFor();
  await page.waitForFunction(
    (prev) =>
      getComputedStyle(
        document.querySelector("[data-multi-screen-canvas-world]")!,
      ).transform !== prev,
    before,
    { timeout: 6000 },
  );
  const zoomMs = performance.now() - zoomStart;
  const surface = await page
    .locator("[data-multi-screen-canvas-surface]")
    .first()
    .boundingBox();
  if (!surface) throw Error("Canvas has no bounds");
  const x = surface.x + surface.width / 2,
    y = surface.y + surface.height / 2;
  const beforePan = await trans(),
    panStart = performance.now();
  await page.mouse.move(x, y);
  await page.mouse.wheel(60, 45);
  await page.waitForFunction(
    (prev) =>
      getComputedStyle(
        document.querySelector("[data-multi-screen-canvas-world]")!,
      ).transform !== prev,
    beforePan,
    { timeout: 6000 },
  );
  emit("camera", { zoomMs, panMs: performance.now() - panStart });
}
async function dragPath(page: Page) {
  const frame = page
    .locator(
      'iframe[data-design-preview-iframe][data-screen-iframe-id]:not([data-screen-iframe-id*="::bp-"])',
    )
    .first();
  const layer = frame.contentFrame().locator("#bench-sample");
  const rect = () =>
    layer.evaluate((n) => {
      const r = n.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    });
  const savedTag = async () => {
    const url = new URL("/_agent-native/actions/read-source-file", base);
    url.searchParams.set("designId", ids[0]);
    url.searchParams.set("fileId", fileIds[0]);
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    assert.ok(response.ok);
    const tag = String((await response.json()).content).match(
      /<svg[^>]*id="bench-sample"[^>]*>/,
    )?.[0];
    assert.ok(tag);
    return tag;
  };
  const initial = await rect(),
    before = await savedTag(),
    bounds = await frame.boundingBox();
  assert.ok(bounds);
  const scale = bounds.width / 512;
  const cx = bounds.x + 256 * scale,
    cy = bounds.y + 256 * scale;
  await page.mouse.click(cx, cy);
  await page.mouse.move(cx, cy);
  const start = performance.now();
  await page.mouse.down();
  try {
    await page.mouse.move(cx + 32 * scale, cy + 24 * scale, { steps: 8 });
  } finally {
    await page.mouse.up();
  }
  const moved = (r: typeof initial) =>
    Math.abs(r.x - initial.x) > 10 && Math.abs(r.y - initial.y) > 10;
  let liveMs: number | undefined;
  for (let i = 0; i < 50; i++) {
    if (liveMs === undefined && moved(await rect()))
      liveMs = performance.now() - start;
    if (liveMs !== undefined && before !== (await savedTag())) break;
    await page.waitForTimeout(200);
  }
  assert.ok(
    liveMs !== undefined,
    "The requested path did not move in the live frame",
  );
  assert.notEqual(before, await savedTag(), "Saved path tag did not change");
  const persistedMs = performance.now() - start,
    final = await rect();
  await page.reload({ waitUntil: "domcontentloaded" });
  await inspect(page);
  const reopened = await rect();
  assert.ok(
    moved(reopened) &&
      Math.abs(final.x - reopened.x) < 1 &&
      Math.abs(final.y - reopened.y) < 1,
  );
  emit("native-drag", { liveMs, persistedMs, initial, final, reopened });
}
async function nativeEdit(page: Page) {
  const tree = page.getByRole("tree", { name: "Layers" });
  const target = tree.getByRole("button", {
    name: "Workload sample",
    exact: true,
  });
  if (workload === "editable-tiger") {
    await page
      .getByRole("button", { name: "Search layers", exact: true })
      .click();
    await page
      .getByPlaceholder("Search layers", { exact: true })
      .fill("Workload sample");
  }
  for (let i = 0; i < 6 && !(await target.isVisible()); i++) {
    const next = tree
      .getByRole("button", { name: "Expand layer", exact: true })
      .first();
    if (!(await next.isVisible())) break;
    await next.click();
  }
  const selectStart = performance.now();
  await target.click({ timeout: 6000 });
  const opacity = page
    .getByRole("heading", { name: "Appearance", exact: true })
    .locator("xpath=ancestor::section")
    .locator('input[aria-label="Opacity" i]')
    .first();
  await opacity.waitFor({ timeout: 6000 });
  const selectMs = performance.now() - selectStart,
    editStart = performance.now();
  await opacity.fill("67");
  await opacity.press("Enter");
  let verified = false;
  const url = new URL("/_agent-native/actions/read-source-file", base);
  url.searchParams.set("designId", ids[0]);
  url.searchParams.set("fileId", fileIds[0]);
  for (let i = 0; i < 30; i++) {
    const response = await fetch(url);
    if (!response.ok) throw Error("Cannot verify source: " + response.status);
    const saved = await response.json();
    const match = String(saved.content).match(/<[^>]*id="bench-sample"[^>]*>/);
    if (match && /opacity\s*:\s*(?:0?\.67|67%)/i.test(match[0])) {
      verified = true;
      break;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  assert.ok(verified, "No persisted opacity edit on the requested layer");
  emit("native-object-edit", {
    selectMs,
    persistedMs: performance.now() - editStart,
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await inspect(page);
  for (const frame of page.frames().slice(1)) {
    const sample = frame.locator("#bench-sample").first();
    if (
      (await sample.count()) &&
      (await sample.evaluate((n) => getComputedStyle(n).opacity)) === "0.67"
    ) {
      emit("reopened-edit", { verified: true });
      return;
    }
  }
  throw Error("Edited layer did not reopen with 67% opacity");
}
try {
  emit("environment", {
    browser: browser.version(),
    desktopScheduling,
    headed: process.env.DESIGN_FOOTPRINT_HEADED === "1",
    sourceBytes: Buffer.byteLength(html(0)),
    ...(rebuiltTiger
      ? {
          tigerPixelComparison: rebuiltTiger.quality,
          tigerGroupDepth: rebuiltTiger.maxDepth,
        }
      : {}),
    rawNovelBytes: Buffer.byteLength(rawText),
    normalizedTextBytes: Buffer.byteLength(text),
    normalizedTextHash: textHash,
    accounting:
      "Linux Chromium process-tree PSS, RSS, private clean+dirty; natural settle. JS only page isolates.",
  });
  const home = await session.newPage();
  const allocationProfile = process.env.DESIGN_FOOTPRINT_PROFILE === "1";
  if (!allocationProfile && workload !== "chrome-blank") await openHome(home);
  await measure("zero");
  if (allocationProfile) {
    const id = workload === "empty" ? await create() : null;
    const profile = await profileRoute(home, async () => {
      if (id) await open(home, id);
      else await openHome(home);
    });
    emit("cold-retained-allocation", profile);
  } else if (process.env.DESIGN_FOOTPRINT_DRAG === "1") {
    assert.equal(workload, "editable-path");
    const id = await create();
    pages.push(home);
    await open(home, id);
    const frame = home.locator("iframe[data-design-preview-iframe]").first();
    const screenshot = await frame.screenshot({ animations: "disabled" });
    emit("path-visual-reference", {
      sha256: digest(screenshot),
      pngBytes: screenshot.length,
    });
    await nativeEdit(home);
    await dragPath(home);
  } else if (workload === "chrome-blank" || workload === "dashboard") {
    const url = workload === "chrome-blank" ? "about:blank" : base + "/home";
    for (let i = 1; i <= 15; i++) {
      const p = i === 1 ? home : await session.newPage();
      pages.push(p);
      if (desktopHome) await openHome(p);
      else await p.goto(url, { waitUntil: "networkidle" });
      await p.bringToFront();
      if ([5, 10, 15].includes(i)) await measure("open-" + i);
    }
    for (const p of pages.slice(1)) await p.close();
    pages.length = 0;
    await measure("closed");
    if (desktopHome) {
      for (const seconds of [15, 45]) {
        await new Promise((r) => setTimeout(r, seconds * 1000));
        await measure(seconds === 15 ? "closed-plus-15s" : "closed-plus-60s");
      }
      const id = await create();
      await open(home, id);
      const origin = await home.evaluate(() => performance.timeOrigin);
      await openHome(home);
      await home.goBack({ waitUntil: "commit", timeout: 30000 });
      await inspect(home);
      emit("single-editor-history-restore", {
        sameDocument:
          origin === (await home.evaluate(() => performance.timeOrigin)),
        pending: pendingRequests(),
      });
    }
  } else if (workload.startsWith("paste-")) {
    const id = await create();
    pages.push(home);
    await open(home, id);
    await measure("native-boxes-0");
    const url = new URL("/_agent-native/actions/read-source-file", base);
    url.searchParams.set("designId", id);
    url.searchParams.set("fileId", fileIds[0]);
    await pasteWorkout(
      home,
      text,
      async () => {
        for (const freshConnection of [false, true]) {
          const started = performance.now();
          let status: number | null = null;
          try {
            const res = await fetch(url, {
              signal: AbortSignal.timeout(20000),
              ...(freshConnection ? { headers: { connection: "close" } } : {}),
            });
            status = res.status;
            if (!res.ok) throw Error("Source read " + res.status);
            const body = await res.json();
            assert.equal(typeof body.content, "string");
            emit("source-read", {
              freshConnection,
              status,
              bytes: Buffer.byteLength(body.content),
              ms: performance.now() - started,
            });
            return body.content;
          } catch (error) {
            const cause = error instanceof Error ? error.cause : undefined;
            const code =
              typeof cause === "object" && cause && "code" in cause
                ? cause.code
                : undefined;
            emit("source-read-error", {
              freshConnection,
              status,
              code,
              name: error instanceof Error ? error.name : typeof error,
              ms: performance.now() - started,
            });
            if (freshConnection || code !== "ECONNRESET") throw error;
          }
        }
        throw Error("Source read did not produce a result");
      },
      measure,
      emit,
    );
  } else if (rawText || workload === "images") {
    const id = await create();
    pages.push(home);
    await open(home, id);
    for (const count of workload === "images"
      ? [0, 100, 200, 300]
      : [0, 1, 5, 10, 15]) {
      if (count) {
        const started = performance.now();
        if (workload === "images") await uploadImages(count);
        const created = await action("update-file", {
          id: fileIds[0],
          content: html(count),
          syncCollab: true,
        });
        assert.ok(created);
        emit("source-write", {
          objects: count,
          writeMs: performance.now() - started,
          sourceBytes: Buffer.byteLength(html(count)),
        });
        expected = count;
        const visibleFirst =
          workload === "images" &&
          process.env.DESIGN_FOOTPRINT_VISIBLE_FIRST === "1";
        await open(home, id, !visibleFirst);
        if (visibleFirst) {
          await measure("visible-" + count);
          const visited = await inspect(home);
          emit("all-images-visited", {
            count,
            initiallyVisible: visited.initiallyVisible,
            decoded: visited.pixelKeys,
          });
        }
      }
      await measure("objects-" + count);
    }
  } else {
    for (let i = 0; i < 15; i++) {
      const id = await create(),
        page = i === 0 ? home : await session.newPage();
      pages.push(page);
      await open(page, id);
      if ([5, 10, 15].includes(pages.length)) {
        await measure("open-" + pages.length);
        const reactivationMs = [];
        let reloads = 0;
        for (const [j, p] of pages.entries()) {
          const start = performance.now();
          await p.bringToFront();
          assert.equal(new URL(p.url()).pathname, "/design/" + ids[j]);
          await inspect(p);
          if (
            (await p.evaluate(() => performance.timeOrigin)) !==
            timeOrigins.get(p)
          )
            reloads++;
          reactivationMs.push(performance.now() - start);
        }
        emit("reactivation", {
          verified: pages.length,
          reloads,
          reactivationMs,
        });
      }
    }
  }
  if (
    !allocationProfile &&
    process.env.DESIGN_FOOTPRINT_DRAG !== "1" &&
    workload !== "chrome-blank" &&
    workload !== "dashboard"
  ) {
    for (const p of pages.slice(1)) await p.close();
    pages.length = 1;
    await openHome(home);
    pages.length = 0;
    await measure("closed");
    if (desktopEditorExit) {
      const closedAt = performance.now();
      for (const seconds of [15, 60]) {
        await new Promise((r) =>
          setTimeout(
            r,
            Math.max(0, seconds * 1000 - (performance.now() - closedAt)),
          ),
        );
        await measure("closed-plus-" + seconds + "s");
      }
    }
    pages.push(home);
    await open(home, ids[0]);
    await measure("reopened");
    try {
      await camera(home);
    } catch (error) {
      emit("camera-failed", { error: String(error).slice(0, 450) });
    }
    if (workload !== "empty" && !workload.startsWith("paste-")) {
      try {
        await nativeEdit(home);
      } catch (error) {
        emit("native-edit-failed", { error: String(error).slice(0, 650) });
        process.exitCode = 1;
      }
    }
  }
} catch (error) {
  emit("failed", {
    documents: pages.length,
    error: String(error),
    ...(desktopHome ? { pending: pendingRequests() } : {}),
  });
  throw error;
} finally {
  await session.close();
  for (const id of ids) await action("delete-design", { id });
}
