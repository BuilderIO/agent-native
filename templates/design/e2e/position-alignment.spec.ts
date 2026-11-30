import { mkdir } from "node:fs/promises";
import path from "node:path";

import { type APIRequestContext, type Page } from "@playwright/test";

import {
  designFrame,
  enterDirectMode,
  expandAllLayers,
  gotoEditor,
} from "./helpers";
import { expect, expectOnlyChanged, styleOf, test, type App } from "./rails";

const MOD = process.platform === "darwin" ? "Meta" : "Control";

/** Cmd/Ctrl+click selects the leaf under the pointer; a plain click selects the screen's top-level layer. */
async function deepClick(page: Page, x: number, y: number) {
  await page.keyboard.down(MOD);
  await page.mouse.click(x, y);
  await page.keyboard.up(MOD);
}

const ALIGN_HTML = `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Alignment fixture</title></head>
  <body style="margin:0;font-family:Arial,sans-serif">
    <div
      data-agent-native-node-id="align-canvas"
      data-agent-native-layer-name="Canvas"
      style="width:800px;height:600px"
    >
      <div
        data-agent-native-node-id="align-frame"
        data-agent-native-layer-name="Board"
        style="position:relative;box-sizing:border-box;width:100%;height:100%;border:10px solid #999999;padding:20px;background:#eeeeee"
      >
        <div
          data-agent-native-node-id="align-chip"
          data-agent-native-layer-name="Chip"
          style="position:absolute;left:300px;top:250px;width:120px;height:60px;background:#fca5a5"
        >Chip</div>
        <div
          data-agent-native-node-id="align-percent-chip"
          data-agent-native-layer-name="Percent"
          style="position:absolute;left:50%;top:100px;width:120px;height:60px;background:#93c5fd"
        >Percent</div>
      </div>
    </div>
  </body>
</html>`;

const AUTO_LAYOUT_ALIGNMENT_HTML = `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Auto Layout alignment fixture</title></head>
  <body style="margin:0">
    <div data-agent-native-node-id="layout-frame" data-agent-native-layer-name="Layout frame"
         style="position:absolute;left:100px;top:100px;width:400px;height:300px;display:flex;flex-direction:row;justify-content:flex-start;align-items:flex-start;background:#eeeeee">
      <div data-agent-native-node-id="layout-child" data-agent-native-layer-name="Layout child"
           style="width:80px;height:40px;background:#fca5a5"></div>
    </div>
  </body>
</html>`;

const SCROLLED_POSITION_HTML = `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Scrolled position fixture</title></head>
  <body style="margin:0;width:3000px;height:1600px">
    <main style="position:relative;width:3000px;height:1600px">
      <div data-agent-native-node-id="position-frame" data-agent-native-layer-name="Position frame" data-an-primitive="frame"
           style="position:absolute;left:2285px;top:528px;width:240px;height:220px;padding:24px;box-sizing:border-box;background:#eeeeee">
        <div data-agent-native-node-id="position-vector" data-agent-native-layer-name="Vector" data-an-primitive="rectangle"
             style="width:80px;height:40px;background:#fca5a5"></div>
      </div>
    </main>
  </body>
</html>`;

const GROUP_POSITION_HTML = `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Group position fixture</title></head>
  <body style="margin:0;width:800px;height:1600px">
      <div data-agent-native-node-id="outer-frame" data-agent-native-layer-name="Outer frame" data-an-primitive="frame"
           style="position:absolute;left:200px;top:800px;width:400px;height:400px;background:#eeeeee">
      <div data-agent-native-node-id="position-group" data-agent-native-layer-name="Position group" data-agent-native-group="true"
           style="position:absolute;left:20px;top:20px;width:160px;height:160px;background:#d1d5db">
        <div data-agent-native-node-id="group-child" data-agent-native-layer-name="Group child" data-an-primitive="rectangle"
             style="position:absolute;left:80px;top:80px;width:80px;height:80px;background:#fca5a5"></div>
      </div>
      <div data-agent-native-node-id="nested-frame" data-agent-native-layer-name="Nested frame" data-an-primitive="frame"
           style="position:absolute;left:220px;top:60px;width:140px;height:140px;background:#c7d2fe">
        <div data-agent-native-node-id="nested-child" data-agent-native-layer-name="Nested child" data-an-primitive="rectangle"
             style="position:absolute;left:10px;top:10px;width:80px;height:80px;background:#93c5fd"></div>
      </div>
</div>
  </body>
</html>`;

const PLAIN_POSITION_WRAPPER_HTML = `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Plain wrapper position fixture</title></head>
  <body style="margin:0;width:800px;height:600px">
    <div data-agent-native-node-id="position-frame" data-agent-native-layer-name="Position frame" data-an-primitive="frame"
         style="position:absolute;left:200px;top:100px;width:400px;height:300px;background:#eeeeee">
      <div data-agent-native-node-id="plain-wrapper" data-agent-native-layer-name="Plain wrapper"
           style="position:relative;left:20px;top:30px;width:240px;height:200px;background:#dddddd">
        <div data-agent-native-node-id="plain-wrapper-child" data-agent-native-layer-name="Plain wrapper child" data-an-primitive="rectangle"
             style="position:absolute;left:80px;top:90px;width:80px;height:40px;background:#fca5a5"></div>
      </div>
    </div>
  </body>
</html>`;

const CONTAINING_BLOCK_POSITION_HTML = `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Containing block position fixture</title></head>
  <body style="margin:0;width:800px;height:600px">
    <div data-agent-native-node-id="position-frame" data-agent-native-layer-name="Position frame" data-an-primitive="frame"
         style="position:absolute;left:200px;top:100px;box-sizing:border-box;width:400px;height:300px;border:8px solid #999;padding:20px;background:#eeeeee">
      <div data-agent-native-node-id="static-wrapper" data-agent-native-layer-name="Static wrapper" style="margin:30px 0 0 40px">
        <div data-agent-native-node-id="position-child" data-agent-native-layer-name="Position child" data-an-primitive="rectangle"
             style="position:absolute;left:100px;top:80px;width:80px;height:40px;background:#fca5a5"></div>
      </div>
    </div>
  </body>
</html>`;

const UNFRAMED_POSITION_HTML = `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Unframed position fixture</title></head>
  <body style="margin:30px 40px;width:800px;height:600px">
    <div data-agent-native-node-id="static-wrapper" data-agent-native-layer-name="Static wrapper" style="margin:30px 0 0 40px">
      <div data-agent-native-node-id="position-child" data-agent-native-layer-name="Position child" data-an-primitive="rectangle"
           style="position:absolute;left:100px;top:80px;width:80px;height:40px;background:#fca5a5"></div>
    </div>
  </body>
</html>`;

const FIXED_POSITION_HTML = `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Fixed position fixture</title></head>
  <body style="margin:0;width:3000px;height:1600px">
    <main style="width:3000px;height:1600px">
      <div data-agent-native-node-id="fixed-child" data-agent-native-layer-name="Fixed child" data-an-primitive="rectangle"
           style="position:fixed;left:35px;top:24px;width:80px;height:40px;background:#fca5a5">Fixed child</div>
    </main>
  </body>
</html>`;

const TRANSFORMED_POSITION_HTML = `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Transformed position fixture</title></head>
  <body style="margin:0;width:800px;height:600px">
    <div data-agent-native-node-id="position-frame" data-agent-native-layer-name="Position frame" data-an-primitive="frame"
         style="position:absolute;left:100px;top:100px;width:400px;height:300px;background:#eeeeee">
      <div data-agent-native-node-id="static-transformed-wrapper" data-agent-native-layer-name="Static transformed wrapper"
           style="width:200px;height:200px;margin:20px 0 0 30px;transform:scale(2,.5);transform-origin:top left;background:#dddddd">
        <div data-agent-native-node-id="transformed-child" data-agent-native-layer-name="Transformed child" data-an-primitive="rectangle"
             style="position:absolute;left:50px;top:40px;width:80px;height:40px;transform:translateX(10px);background:#fca5a5"></div>
      </div>
    </div>
  </body>
</html>`;

const BOARD_ORIGIN_POSITION_HTML = `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Board origin position</title></head>
  <body style="margin:0;position:relative;width:8192px;height:8192px;overflow:visible">
    <div data-agent-native-node-id="board-origin-probe" data-agent-native-layer-name="Origin probe" data-an-primitive="rectangle"
         style="position:absolute;left:0;top:0;width:120px;height:90px;background:#fca5a5"></div>
  </body>
</html>`;

const BOUNDS_WIDTH = 780;
const BOUNDS_HEIGHT = 580;
const CHIP_WIDTH = 120;
const CHIP_HEIGHT = 60;

type PositionHydrationProbeWindow = Window & {
  __positionHydrationRequests?: string[];
  __positionHydrationResponses?: {
    sourceId?: string;
    boundingRect?: { x: number; y: number; width: number; height: number };
    positionReferenceRect?: {
      x: number;
      y: number;
      width: number;
      height: number;
    };
    positionContainingBlockOrigin?: { x: number; y: number };
    positionContainingBlockTransform?: {
      a: number;
      b: number;
      c: number;
      d: number;
    };
  }[];
};

async function postAction(
  request: APIRequestContext,
  baseURL: string,
  name: string,
  input: Record<string, unknown>,
) {
  const response = await request.post(
    `${baseURL.replace(/\/$/, "")}/_agent-native/actions/${name}`,
    { data: input },
  );
  if (!response.ok()) {
    throw new Error(
      `${name} failed: ${response.status()} ${await response.text()}`,
    );
  }
  return response.json();
}

async function openEditPanel(page: Page, designId: string) {
  await gotoEditor(page, designId);
  await leaveResponsivePreview(page);
  await enterDirectMode(page);
  await leaveResponsivePreview(page);
}

async function leaveResponsivePreview(page: Page) {
  const previewControls = page.locator(
    "[data-design-interact-floating-bar] [data-design-interact-route]",
  );
  if ((await previewControls.count()) > 0) {
    await page
      .locator('[data-design-bottom-toolbar] button[aria-label="Design"]')
      .click();
    await expect(previewControls).toHaveCount(0);
  }
}

function requireBaseURL(baseURL: string | undefined): string {
  if (!baseURL) throw new Error("playwright baseURL is not configured");
  return baseURL;
}

function alignButton(page: Page, label: string) {
  return page.getByRole("button", { name: label, exact: true }).first();
}

async function selectLayer(page: Page, layerName: string) {
  const tree = page.getByRole("tree", { name: "Layers" });
  const row = tree
    .getByRole("button", { name: layerName, exact: true })
    .first();
  for (let attempt = 0; attempt < 6; attempt += 1) {
    if (await row.isVisible().catch(() => false)) break;
    const expander = tree.getByRole("button", { name: "Expand layer" }).first();
    if (!(await expander.isVisible().catch(() => false))) break;
    await expander.click();
    await page.waitForTimeout(250);
  }
  await expect(row).toBeVisible();
  await row.click();
  await expect(
    tree.locator('[role="treeitem"][aria-selected="true"]'),
  ).toContainText(layerName);
}

async function layerOffset(page: Page, layerName: string) {
  return designFrame(page)
    .locator(`[data-agent-native-layer-name="${layerName}"]`)
    .evaluate((element) => {
      const parent = element.parentElement!;
      const child = element.getBoundingClientRect();
      const parentRect = parent.getBoundingClientRect();
      return {
        left: Math.round(child.left - parentRect.left - parent.clientLeft),
        top: Math.round(child.top - parentRect.top - parent.clientTop),
      };
    });
}

async function positionReferenceOffset(page: Page, layerName: string) {
  return designFrame(page)
    .locator(`[data-agent-native-layer-name="${layerName}"]`)
    .evaluate((element) => {
      const reference =
        element.parentElement?.closest('[data-an-primitive="frame"]') ??
        element.ownerDocument.documentElement;
      const childRect = element.getBoundingClientRect();
      const referenceRect = reference.getBoundingClientRect();
      return {
        x: Math.round(childRect.x - referenceRect.x),
        y: Math.round(childRect.y - referenceRect.y),
      };
    });
}

async function expectOffset(
  page: Page,
  layerName: string,
  expected: { left: number; top: number },
) {
  await expect
    .poll(() => layerOffset(page, layerName), { timeout: 10_000 })
    .toEqual(expected);
}

/** Waits for saves, then checks the node's saved offset and that no other saved node changed. */
async function expectSavedOffset(
  app: App,
  designId: string,
  before: Awaited<ReturnType<App["savedNodes"]>>,
  nodeId: string,
  expected: { left: string; top: string },
) {
  await app.settled();
  const after = await app.savedNodes(designId);
  const { left, top } = styleOf(after.get(nodeId));
  expect({ left, top }, `saved offset of ${nodeId}`).toEqual(expected);
  expectOnlyChanged(before, after, [nodeId]);
}

function boardPreviewFrame(page: Page) {
  return page
    .locator(
      "[data-board-surface-layer] iframe[data-design-preview-iframe]:not([data-screen-iframe-id])",
    )
    .first();
}

async function persistedBoardAuthoredOffset(
  page: Page,
  request: APIRequestContext,
  baseURL: string,
  designId: string,
  nodeId: string,
) {
  const response = await request.get(
    `${baseURL.replace(/\/$/, "")}/_agent-native/actions/get-design?id=${encodeURIComponent(designId)}`,
  );
  if (!response.ok()) {
    throw new Error(
      `get-design failed: ${response.status()} ${await response.text()}`,
    );
  }
  const design = await response.json();
  const html = (design.files ?? []).find(
    (file: { filename?: string }) => file.filename === "__board__.html",
  )?.content;
  if (typeof html !== "string") {
    throw new Error("get-design did not return persisted __board__.html");
  }
  return page.evaluate(
    ({ source, id }) => {
      const parsed = new DOMParser().parseFromString(source, "text/html");
      const element = parsed.querySelector<HTMLElement>(
        `[data-agent-native-node-id="${CSS.escape(id)}"]`,
      );
      if (!element) throw new Error(`persisted board is missing ${id}`);
      return {
        left: element.style.left,
        top: element.style.top,
        contentOffsetMetadataCount: parsed.querySelectorAll(
          "[data-agent-native-content-offset], [data-agent-native-content-offset-x], [data-agent-native-content-offset-y]",
        ).length,
      };
    },
    { source: html, id: nodeId },
  );
}

async function boardPositionState(page: Page) {
  return boardPreviewFrame(page)
    .contentFrame()
    .locator('[data-agent-native-node-id="board-origin-probe"]')
    .evaluate((element) => {
      const html = element as HTMLElement;
      const hostDocument = html.ownerDocument.defaultView?.parent.document;
      const offsetStyle = html.ownerDocument.querySelector(
        "style[data-agent-native-content-offset]",
      );
      const inputValue = (label: string) =>
        hostDocument?.querySelector<HTMLInputElement>(
          `input[aria-label="${label}"]`,
        )?.value ?? null;
      const offsetValue = (axis: "x" | "y") => {
        const raw = offsetStyle?.getAttribute(
          `data-agent-native-content-offset-${axis}`,
        );
        return raw === null || raw === undefined ? null : Number(raw);
      };
      return {
        authored: { left: html.style.left, top: html.style.top },
        translate: getComputedStyle(html).getPropertyValue("translate"),
        contentOffset: { x: offsetValue("x"), y: offsetValue("y") },
        inspector: {
          x: inputValue("X-position"),
          y: inputValue("Y-position"),
        },
      };
    });
}

function expectNonzeroBoardOffset(
  offset: Awaited<ReturnType<typeof boardPositionState>>["contentOffset"],
) {
  expect(Number.isFinite(offset.x) && offset.x !== 0).toBe(true);
  expect(Number.isFinite(offset.y) && offset.y !== 0).toBe(true);
}

async function seedDesign(
  request: APIRequestContext,
  baseURL: string,
  html: string = ALIGN_HTML,
) {
  const created = await postAction(request, baseURL, "create-design", {
    title: `Alignment ${Date.now()}`,
    projectType: "prototype",
  });
  const designId: string | undefined =
    created?.id ?? created?.data?.id ?? created?.design?.id;
  if (!designId) throw new Error("create-design returned no id");
  await postAction(request, baseURL, "create-file", {
    designId,
    filename: "index.html",
    content: html,
    fileType: "html",
  });
  return designId;
}

test("board Position reads authored origin and persists edits after reload", async ({
  page,
  request,
  baseURL,
}) => {
  const actionBaseURL = requireBaseURL(baseURL);
  const created = await postAction(request, actionBaseURL, "create-design", {
    title: `Board origin position ${Date.now()}`,
    projectType: "prototype",
  });
  const designId: string | undefined =
    created?.id ?? created?.data?.id ?? created?.design?.id;
  if (!designId) throw new Error("create-design returned no id");
  const board = await postAction(request, actionBaseURL, "create-file", {
    designId,
    filename: "__board__.html",
    content: BOARD_ORIGIN_POSITION_HTML,
    fileType: "html",
  });
  const boardFileId: string | undefined = board?.id ?? board?.data?.id;
  if (!boardFileId) throw new Error("create-file returned no board id");
  await postAction(request, actionBaseURL, "update-design", {
    id: designId,
    dataOperations: [{ op: "set", path: ["boardFileId"], value: boardFileId }],
  });

  await gotoEditor(page, designId);
  await expect(page.locator("[data-design-bottom-toolbar]")).toBeVisible();
  await expect(boardPreviewFrame(page)).toBeVisible();
  await expandAllLayers(page);

  const node = boardPreviewFrame(page)
    .contentFrame()
    .locator('[data-agent-native-node-id="board-origin-probe"]');
  await expect(node).toBeAttached();
  await selectLayer(page, "Origin probe");

  const x = page.getByRole("textbox", { name: "X-position" });
  const y = page.getByRole("textbox", { name: "Y-position" });
  const selectedRows = page.locator('[role="treeitem"][aria-selected="true"]');
  await expect(selectedRows).toHaveCount(1);
  await expect(selectedRows).toContainText("Origin probe");
  await expect(x).toHaveValue("0");
  await expect(y).toHaveValue("0");
  const layersState = await boardPositionState(page);
  expect(layersState.authored).toEqual({ left: "0px", top: "0px" });
  expectNonzeroBoardOffset(layersState.contentOffset);
  expect(layersState.translate).toBe(
    `${layersState.contentOffset.x}px ${layersState.contentOffset.y}px`,
  );
  expect(layersState.inspector).toEqual({ x: "0", y: "0" });

  await page.keyboard.press("Shift+2");
  await page.keyboard.press("Escape");
  await expect(selectedRows).toHaveCount(0);
  const box = await node.boundingBox();
  if (!box) throw new Error("board origin object has no rendered bounds");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(selectedRows).toHaveCount(1);
  await expect(selectedRows).toContainText("Origin probe");
  await expect(x).toHaveValue("0");
  await expect(y).toHaveValue("0");
  const canvasState = await boardPositionState(page);
  expect(canvasState.authored).toEqual({ left: "0px", top: "0px" });
  expectNonzeroBoardOffset(canvasState.contentOffset);
  expect(canvasState.translate).toBe(
    `${canvasState.contentOffset.x}px ${canvasState.contentOffset.y}px`,
  );
  expect(canvasState.inspector).toEqual({ x: "0", y: "0" });

  await x.fill("24");
  await x.press("Enter");
  await y.fill("24");
  await y.press("Enter");
  await expect
    .poll(() =>
      persistedBoardAuthoredOffset(
        page,
        request,
        actionBaseURL,
        designId,
        "board-origin-probe",
      ),
    )
    .toEqual({
      left: "24px",
      top: "24px",
      contentOffsetMetadataCount: 0,
    });

  await page.reload();
  await gotoEditor(page, designId);
  await expandAllLayers(page);
  await selectLayer(page, "Origin probe");
  await expect(x).toHaveValue("24");
  await expect(y).toHaveValue("24");
});

test("layer hydration requests a complete measurement when board offset metadata is unreadable", async ({
  page,
  request,
  baseURL,
}) => {
  const actionBaseURL = requireBaseURL(baseURL);
  const created = await postAction(request, actionBaseURL, "create-design", {
    title: `Board offset hydration ${Date.now()}`,
    projectType: "prototype",
  });
  const designId: string | undefined =
    created?.id ?? created?.data?.id ?? created?.design?.id;
  if (!designId) throw new Error("create-design returned no id");
  const board = await postAction(request, actionBaseURL, "create-file", {
    designId,
    filename: "__board__.html",
    content: BOARD_ORIGIN_POSITION_HTML,
    fileType: "html",
  });
  const boardFileId: string | undefined = board?.id ?? board?.data?.id;
  if (!boardFileId) throw new Error("create-file returned no board id");
  await postAction(request, actionBaseURL, "update-design", {
    id: designId,
    dataOperations: [{ op: "set", path: ["boardFileId"], value: boardFileId }],
  });

  await gotoEditor(page, designId);
  await expect(boardPreviewFrame(page)).toBeVisible();
  await expandAllLayers(page);
  const boardFrame = boardPreviewFrame(page).contentFrame();
  const offsetStyle = boardFrame.locator(
    "style[data-agent-native-content-offset]",
  );
  await expect(offsetStyle).toBeAttached();
  await offsetStyle.evaluate((style) => {
    style.setAttribute("data-agent-native-content-offset-x", "unreadable");
    style.textContent =
      "body > [data-agent-native-node-id]{translate:calc(20px + 13px) 17px;}";
  });

  await page.evaluate(() => {
    const iframe = document.querySelector<HTMLIFrameElement>(
      "[data-board-surface-layer] iframe[data-design-preview-iframe]:not([data-screen-iframe-id])",
    );
    const childWindow = iframe?.contentWindow;
    if (!iframe || !childWindow) {
      throw new Error("Board preview frame is unavailable");
    }
    const originalPostMessage = childWindow.postMessage.bind(childWindow);
    const probeWindow = window as PositionHydrationProbeWindow;
    probeWindow.__positionHydrationRequests = [];
    probeWindow.__positionHydrationResponses = [];
    window.addEventListener("message", (event) => {
      if (
        event.source === childWindow &&
        event.data?.type === "agent-native:selection-measured" &&
        event.data.payload?.sourceId === "board-origin-probe"
      ) {
        probeWindow.__positionHydrationResponses?.push(event.data.payload);
      }
    });
    Object.defineProperty(childWindow, "postMessage", {
      configurable: true,
      value: (
        message: unknown,
        targetOrigin: string | WindowPostMessageOptions = "*",
        transfer?: Transferable[],
      ) => {
        const data =
          message && typeof message === "object"
            ? (message as { type?: unknown; selector?: unknown })
            : {};
        if (
          data.type === "agent-native:measure-selection" &&
          typeof data.selector === "string" &&
          data.selector.includes("board-origin-probe")
        ) {
          probeWindow.__positionHydrationRequests?.push(data.selector);
          const marker = iframe.contentDocument?.querySelector(
            "style[data-agent-native-content-offset]",
          );
          if (!marker) throw new Error("Board offset marker is unavailable");
          marker.setAttribute("data-agent-native-content-offset-x", "33");
          marker.setAttribute("data-agent-native-content-offset-y", "17");
          marker.textContent =
            "body > [data-agent-native-node-id]{translate:33px 17px;}";
        }
        if (typeof targetOrigin === "string") {
          originalPostMessage(message, targetOrigin, transfer);
        } else {
          originalPostMessage(message, targetOrigin);
        }
      },
    });
  });

  await selectLayer(page, "Origin probe");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as PositionHydrationProbeWindow).__positionHydrationRequests
            ?.length ?? 0,
      ),
    )
    .toBeGreaterThan(0);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const responses = (window as PositionHydrationProbeWindow)
          .__positionHydrationResponses;
        const measured = responses?.[responses.length - 1];
        return (
          measured?.boundingRect?.x === 33 &&
          measured.boundingRect.y === 17 &&
          measured.positionReferenceRect?.x === 33 &&
          measured.positionReferenceRect.y === 17 &&
          measured.positionContainingBlockOrigin?.x === 33 &&
          measured.positionContainingBlockOrigin.y === 17 &&
          measured.positionContainingBlockTransform?.a === 1 &&
          measured.positionContainingBlockTransform.b === 0 &&
          measured.positionContainingBlockTransform.c === 0 &&
          measured.positionContainingBlockTransform.d === 1
        );
      }),
    )
    .toBe(true);

  await expect(page.getByRole("textbox", { name: "X-position" })).toHaveValue(
    "0",
  );
  await expect(page.getByRole("textbox", { name: "Y-position" })).toHaveValue(
    "0",
  );
});

test("Left and Right alignment controls move to their named edges", async ({
  app,
  page,
}) => {
  const designId = await app.seed(ALIGN_HTML);
  await openEditPanel(page, designId);
  await selectLayer(page, "Chip");
  await expectOffset(page, "Chip", { left: 300, top: 250 });
  await app.settled();
  const before = await app.savedNodes(designId);

  await alignButton(page, "Align right").click();
  await expectOffset(page, "Chip", {
    left: BOUNDS_WIDTH - CHIP_WIDTH,
    top: 250,
  });

  await alignButton(page, "Align left").click();
  await expectOffset(page, "Chip", { left: 0, top: 250 });
  await expectSavedOffset(app, designId, before, "align-chip", {
    left: "0px",
    top: "250px",
  });
});

test("Top and Bottom alignment controls move to their named edges", async ({
  app,
  page,
}) => {
  const designId = await app.seed(ALIGN_HTML);
  await openEditPanel(page, designId);
  await selectLayer(page, "Chip");
  await expectOffset(page, "Chip", { left: 300, top: 250 });
  await app.settled();
  const before = await app.savedNodes(designId);

  await alignButton(page, "Align bottom").click();
  await expectOffset(page, "Chip", {
    left: 300,
    top: BOUNDS_HEIGHT - CHIP_HEIGHT,
  });

  await alignButton(page, "Align top").click();
  await expectOffset(page, "Chip", { left: 300, top: 0 });
  await expectSavedOffset(app, designId, before, "align-chip", {
    left: "300px",
    top: "0px",
  });
});

test("aligning one axis leaves a percentage offset on the other axis put", async ({
  app,
  page,
}) => {
  const designId = await app.seed(ALIGN_HTML);
  await openEditPanel(page, designId);
  await selectLayer(page, "Percent");
  const half = BOUNDS_WIDTH / 2;
  await expectOffset(page, "Percent", { left: half, top: 100 });
  await app.settled();
  const before = await app.savedNodes(designId);

  await alignButton(page, "Align top").click();
  await expectOffset(page, "Percent", { left: half, top: 0 });
  await expectSavedOffset(app, designId, before, "align-percent-chip", {
    left: "50%",
    top: "0px",
  });
});

// A lone top-level layer aligns to its screen.
test("a lone top-level frame aligns to the screen", async ({ app, page }) => {
  const designId = await app.seed(ALIGN_HTML);
  await openEditPanel(page, designId);
  await selectLayer(page, "Canvas");
  await app.settled();
  const before = await app.savedNodes(designId);
  const canvas = designFrame(page).locator(
    '[data-agent-native-layer-name="Canvas"]',
  );
  const screenGap = () =>
    canvas.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return Math.round(
        element.ownerDocument.documentElement.clientWidth - rect.right,
      );
    });
  expect(await screenGap()).toBeGreaterThan(0);

  await alignButton(page, "Align right").click();
  await expect.poll(screenGap, { timeout: 10_000 }).toBe(0);
  await app.settled();
  const after = await app.savedNodes(designId);
  expect(styleOf(after.get("align-canvas")).position).toBe("relative");
  expectOnlyChanged(before, after, ["align-canvas"]);
});

test("Auto Layout matrix centers both axes and persists after reload", async ({
  page,
  request,
  baseURL,
}) => {
  const designId = await seedDesign(
    request,
    requireBaseURL(baseURL),
    AUTO_LAYOUT_ALIGNMENT_HTML,
  );
  await openEditPanel(page, designId);
  await selectLayer(page, "Layout frame");

  const center = page.getByRole("button", {
    name: "middle center",
    exact: true,
  });
  await expect(center).toBeVisible();
  await center.click();

  const centeredOnBothAxes = async () =>
    designFrame(page)
      .locator('[data-agent-native-node-id="layout-frame"]')
      .evaluate((frame) => {
        const child = frame.querySelector<HTMLElement>(
          '[data-agent-native-node-id="layout-child"]',
        );
        if (!child) return false;
        const frameRect = frame.getBoundingClientRect();
        const childRect = child.getBoundingClientRect();
        return (
          Math.abs(
            childRect.left +
              childRect.width / 2 -
              (frameRect.left + frameRect.width / 2),
          ) < 1 &&
          Math.abs(
            childRect.top +
              childRect.height / 2 -
              (frameRect.top + frameRect.height / 2),
          ) < 1
        );
      });
  await expect.poll(centeredOnBothAxes).toBe(true);

  const savedAlignment = async () => {
    const html = await page.request
      .get(
        `${requireBaseURL(baseURL).replace(/\/$/, "")}/_agent-native/actions/get-design?id=${designId}`,
      )
      .then((response) => response.json());
    const source = (html.files ?? []).find(
      (file: { filename: string }) => file.filename === "index.html",
    )?.content;
    return page.evaluate((content: string) => {
      const parsed = new DOMParser().parseFromString(content, "text/html");
      const frame = parsed.querySelector<HTMLElement>(
        '[data-agent-native-node-id="layout-frame"]',
      );
      return [frame?.style.justifyContent, frame?.style.alignItems];
    }, source ?? "");
  };
  await expect.poll(savedAlignment).toEqual(["center", "center"]);

  await openEditPanel(page, designId);
  await selectLayer(page, "Layout frame");
  await expect.poll(centeredOnBothAxes).toBe(true);
  await expect.poll(savedAlignment).toEqual(["center", "center"]);
});

test("canvas and Layers selection show parent-relative position after iframe scroll", async ({
  page,
  request,
  baseURL,
}) => {
  const designId = await seedDesign(
    request,
    requireBaseURL(baseURL),
    SCROLLED_POSITION_HTML,
  );
  await openEditPanel(page, designId);
  const frame = designFrame(page);
  await frame.locator("body").evaluate(() => window.scrollTo(2200, 400));
  const vector = frame.locator('[data-agent-native-node-id="position-vector"]');
  await expect(vector).toBeVisible();
  const geometry = await vector.evaluate((element) => {
    const child = element.getBoundingClientRect();
    const parent = element.parentElement!.getBoundingClientRect();
    return {
      childX: child.x + window.scrollX,
      childY: child.y + window.scrollY,
      parentX: parent.x + window.scrollX,
      parentY: parent.y + window.scrollY,
      scrollX: window.scrollX,
      scrollY: window.scrollY,
    };
  });
  expect(geometry).toMatchObject({
    childX: 2309,
    childY: 552,
    parentX: 2285,
    parentY: 528,
  });
  expect(geometry.scrollX).toBeGreaterThan(0);

  const x = page.getByRole("textbox", { name: "X-position" });
  const y = page.getByRole("textbox", { name: "Y-position" });
  const vectorBox = (await vector.boundingBox())!;
  await deepClick(
    page,
    vectorBox.x + vectorBox.width / 2,
    vectorBox.y + vectorBox.height / 2,
  );
  await expect(x).toHaveValue("24");
  await expect(y).toHaveValue("24");
  await test.info().attach("position-inspector-canvas-selection.png", {
    body: await page.screenshot({ animations: "disabled" }),
    contentType: "image/png",
  });
  const screenshotDir = process.env.DESIGN_REGRESSION_SCREENSHOT_DIR;
  if (screenshotDir) {
    await mkdir(screenshotDir, { recursive: true });
    await page.screenshot({
      path: path.join(screenshotDir, "position-inspector-canvas-selection.png"),
      animations: "disabled",
    });
  }

  await selectLayer(page, "Vector");
  await expect(x).toHaveValue("24");
  await expect(y).toHaveValue("24");

  await x.fill("25");
  await x.press("Enter");
  await expectOffset(page, "Vector", { left: 25, top: 24 });

  await page.reload();
  await openEditPanel(page, designId);
  await expectOffset(page, "Vector", { left: 25, top: 24 });
  await selectLayer(page, "Vector");
  await expect(page.getByRole("textbox", { name: "X-position" })).toHaveValue(
    "25",
  );
  await expect(page.getByRole("textbox", { name: "Y-position" })).toHaveValue(
    "24",
  );
});

test("fixed Position stays viewport-relative after iframe scroll and reload", async ({
  page,
  request,
  baseURL,
}) => {
  const designId = await seedDesign(
    request,
    requireBaseURL(baseURL),
    FIXED_POSITION_HTML,
  );
  await openEditPanel(page, designId);
  const frame = designFrame(page);
  await frame.locator("body").evaluate(() => window.scrollTo(50, 0));
  await expect
    .poll(() =>
      frame
        .locator("body")
        .evaluate(() => ({ x: window.scrollX, y: window.scrollY })),
    )
    .toEqual({ x: 50, y: 0 });

  const fixed = frame.locator('[data-agent-native-node-id="fixed-child"]');
  const box = (await fixed.boundingBox())!;
  await deepClick(page, box.x + box.width / 2, box.y + box.height / 2);
  const x = page.getByRole("textbox", { name: "X-position" });
  const y = page.getByRole("textbox", { name: "Y-position" });
  await expect(x).toHaveValue("35");
  await expect(y).toHaveValue("24");

  await selectLayer(page, "Fixed child");
  await expect(x).toHaveValue("35");
  await expect(y).toHaveValue("24");
  await x.fill("40");
  await x.press("Enter");
  await expect
    .poll(() =>
      fixed.evaluate((element) => element.getBoundingClientRect().left),
    )
    .toBe(40);

  await page.reload();
  await openEditPanel(page, designId);
  await frame.locator("body").evaluate(() => window.scrollTo(50, 0));
  await expect
    .poll(() =>
      frame
        .locator("body")
        .evaluate(() => ({ x: window.scrollX, y: window.scrollY })),
    )
    .toEqual({ x: 50, y: 0 });
  await selectLayer(page, "Fixed child");
  await expect(page.getByRole("textbox", { name: "X-position" })).toHaveValue(
    "40",
  );
  await expect(page.getByRole("textbox", { name: "Y-position" })).toHaveValue(
    "24",
  );
});

// Position skips Groups and resets at the nearest Frame.
test("Position stays Frame-relative through Groups and resets at nested Frames", async ({
  page,
  request,
  baseURL,
}) => {
  const designId = await seedDesign(
    request,
    requireBaseURL(baseURL),
    GROUP_POSITION_HTML,
  );
  await openEditPanel(page, designId);

  const frame = designFrame(page);
  const groupChild = frame.locator('[data-agent-native-node-id="group-child"]');
  await expect(groupChild).toBeVisible();
  const childBox = (await groupChild.boundingBox())!;
  await deepClick(
    page,
    childBox.x + childBox.width / 2,
    childBox.y + childBox.height / 2,
  );
  const x = page.getByRole("textbox", { name: "X-position" });
  const y = page.getByRole("textbox", { name: "Y-position" });
  await expect(x).toHaveValue("100");
  await expect(y).toHaveValue("100");

  await selectLayer(page, "Group child");
  await expect(x).toHaveValue("100");
  await expect(y).toHaveValue("100");
  await x.fill("110");
  await x.press("Enter");
  await expectOffset(page, "Group child", { left: 90, top: 80 });
  await expect(x).toHaveValue("110");

  await page.reload();
  await openEditPanel(page, designId);
  await selectLayer(page, "Group child");
  await expect(x).toHaveValue("110");
  await expect(y).toHaveValue("100");
  await expectOffset(page, "Group child", { left: 90, top: 80 });

  await selectLayer(page, "Nested child");
  await expect(x).toHaveValue("10");
  await expect(y).toHaveValue("10");
});

test("Position edits use the CSS containing block through static wrappers and borders", async ({
  page,
  request,
  baseURL,
}) => {
  const designId = await seedDesign(
    request,
    requireBaseURL(baseURL),
    CONTAINING_BLOCK_POSITION_HTML,
  );
  await openEditPanel(page, designId);

  const frame = designFrame(page);
  const child = frame.locator('[data-agent-native-node-id="position-child"]');
  const childBox = (await child.boundingBox())!;
  await deepClick(
    page,
    childBox.x + childBox.width / 2,
    childBox.y + childBox.height / 2,
  );
  const x = page.getByRole("textbox", { name: "X-position" });
  const y = page.getByRole("textbox", { name: "Y-position" });
  await expect(x).toHaveValue("108");
  await expect(y).toHaveValue("88");

  await selectLayer(page, "Position child");
  await expect(x).toHaveValue("108");
  await expect(y).toHaveValue("88");
  await x.fill("120");
  await x.press("Enter");
  await y.fill("140");
  await y.press("Enter");
  await expect
    .poll(() => positionReferenceOffset(page, "Position child"))
    .toEqual({ x: 120, y: 140 });

  await page.reload();
  await openEditPanel(page, designId);
  await selectLayer(page, "Position child");
  await expect(x).toHaveValue("120");
  await expect(y).toHaveValue("140");
  await expect
    .poll(() => positionReferenceOffset(page, "Position child"))
    .toEqual({ x: 120, y: 140 });
});

test("Position stays Frame-relative through a positioned plain wrapper", async ({
  page,
  request,
  baseURL,
}) => {
  const designId = await seedDesign(
    request,
    requireBaseURL(baseURL),
    PLAIN_POSITION_WRAPPER_HTML,
  );
  await openEditPanel(page, designId);

  const child = designFrame(page).locator(
    '[data-agent-native-node-id="plain-wrapper-child"]',
  );
  const childBox = (await child.boundingBox())!;
  await deepClick(
    page,
    childBox.x + childBox.width / 2,
    childBox.y + childBox.height / 2,
  );
  const x = page.getByRole("textbox", { name: "X-position" });
  const y = page.getByRole("textbox", { name: "Y-position" });
  await expect(x).toHaveValue("100");
  await expect(y).toHaveValue("120");

  await selectLayer(page, "Plain wrapper child");
  await expect(x).toHaveValue("100");
  await expect(y).toHaveValue("120");
  await x.fill("110");
  await x.press("Enter");
  await expect
    .poll(() => authoredOffset(page, "Plain wrapper child"))
    .toMatchObject({ left: "90px" });
  await expect
    .poll(() => positionReferenceOffset(page, "Plain wrapper child"))
    .toEqual({ x: 110, y: 120 });

  await page.reload();
  await openEditPanel(page, designId);
  await selectLayer(page, "Plain wrapper child");
  await expect(x).toHaveValue("110");
  await expect(y).toHaveValue("120");
  await expect
    .poll(() => authoredOffset(page, "Plain wrapper child"))
    .toMatchObject({ left: "90px" });
});

test("unframed absolute positions use the initial containing block through static wrappers", async ({
  page,
  request,
  baseURL,
}) => {
  const designId = await seedDesign(
    request,
    requireBaseURL(baseURL),
    UNFRAMED_POSITION_HTML,
  );
  await openEditPanel(page, designId);
  await selectLayer(page, "Position child");

  const x = page.getByRole("textbox", { name: "X-position" });
  const y = page.getByRole("textbox", { name: "Y-position" });
  await expect(x).toHaveValue("100");
  await expect(y).toHaveValue("80");
  await x.fill("120");
  await x.press("Enter");
  await y.fill("140");
  await y.press("Enter");
  await expect
    .poll(() => positionReferenceOffset(page, "Position child"))
    .toEqual({ x: 120, y: 140 });

  await page.reload();
  await openEditPanel(page, designId);
  await selectLayer(page, "Position child");
  await expect(x).toHaveValue("120");
  await expect(y).toHaveValue("140");
});

test("Position edits invert own and static-containing-block transforms and persist", async ({
  page,
  request,
  baseURL,
}) => {
  const designId = await seedDesign(
    request,
    requireBaseURL(baseURL),
    TRANSFORMED_POSITION_HTML,
  );
  await openEditPanel(page, designId);
  await selectLayer(page, "Transformed child");

  const x = page.getByRole("textbox", { name: "X-position" });
  const y = page.getByRole("textbox", { name: "Y-position" });
  await expect(x).toHaveValue("150");
  await expect(y).toHaveValue("40");
  await x.fill("170");
  await x.press("Enter");
  await y.fill("50");
  await y.press("Enter");
  await expect
    .poll(() => authoredOffset(page, "Transformed child"))
    .toEqual({ left: "60px", top: "60px" });
  await expect
    .poll(() => positionReferenceOffset(page, "Transformed child"))
    .toEqual({ x: 170, y: 50 });

  await page.reload();
  await openEditPanel(page, designId);
  await selectLayer(page, "Transformed child");
  await expect(x).toHaveValue("170");
  await expect(y).toHaveValue("50");
  await expect
    .poll(() => positionReferenceOffset(page, "Transformed child"))
    .toEqual({ x: 170, y: 50 });
});

// Alignment uses Group bounds; Position remains Frame-relative.
test("Align uses a Group's bounds while Position stays Frame-relative", async ({
  app,
  page,
}) => {
  const designId = await app.seed(GROUP_POSITION_HTML);
  await openEditPanel(page, designId);
  await selectLayer(page, "Group child");

  const x = page.getByRole("textbox", { name: "X-position" });
  const y = page.getByRole("textbox", { name: "Y-position" });
  await expect(x).toHaveValue("100");
  await expect(y).toHaveValue("100");
  await app.settled();
  const before = await app.savedNodes(designId);

  await alignButton(page, "Align left").click();
  await expectOffset(page, "Group child", { left: 0, top: 80 });
  await expect(x).toHaveValue("20");
  await expect(y).toHaveValue("100");

  await x.fill("100");
  await x.press("Enter");
  await expectOffset(page, "Group child", { left: 80, top: 80 });
  await alignButton(page, "Align horizontal centers").click();
  await expectOffset(page, "Group child", { left: 40, top: 80 });
  await expect(x).toHaveValue("60");
  await expect(y).toHaveValue("100");
  await expectSavedOffset(app, designId, before, "group-child", {
    left: "40px",
    top: "80px",
  });
});

const TRANSFORM_HTML = `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Transform fixture</title></head>
  <body style="margin:0;font-family:Arial,sans-serif">
    <div
      data-agent-native-node-id="scaler"
      data-agent-native-layer-name="Scaler"
      style="width:800px;height:600px"
    >
      <div
        data-agent-native-node-id="scaled"
        data-agent-native-layer-name="Scaled"
        style="position:relative;box-sizing:border-box;width:100%;height:100%;transform:scale(2,0.5);transform-origin:top left;background:#eeeeee"
      >
        <div
          data-agent-native-node-id="inner"
          data-agent-native-layer-name="Inner"
          style="position:absolute;left:100px;top:100px;width:120px;height:60px;background:#fca5a5"
        >Inner</div>
        <div
          data-agent-native-node-id="shifted"
          data-agent-native-layer-name="Shifted"
          style="position:absolute;left:100px;top:300px;width:120px;height:60px;transform:translateX(20px);background:#93c5fd"
        >Shifted</div>
      </div>
    </div>
    <div
      data-agent-native-node-id="static-parent"
      data-agent-native-layer-name="StaticParent"
      style="width:400px;height:300px;background:#dddddd"
    >
      <div
        data-agent-native-node-id="flow-child"
        data-agent-native-layer-name="Flow"
        style="width:100px;height:50px;background:#bbf7d0"
      >Flow</div>
    </div>
  </body>
</html>`;

async function authoredOffset(page: Page, layerName: string) {
  return designFrame(page)
    .locator(`[data-agent-native-layer-name="${layerName}"]`)
    .evaluate((element) => ({
      left: (element as HTMLElement).style.left,
      top: (element as HTMLElement).style.top,
    }));
}

test("a scaled parent does not scale the offsets that get committed", async ({
  app,
  page,
}) => {
  const designId = await app.seed(TRANSFORM_HTML);
  await openEditPanel(page, designId);
  await selectLayer(page, "Inner");
  await app.settled();
  const before = await app.savedNodes(designId);

  await alignButton(page, "Align right").click();
  await expect
    .poll(() => authoredOffset(page, "Inner"), { timeout: 10_000 })
    .toEqual({ left: "680px", top: "100px" });

  await alignButton(page, "Align bottom").click();
  await expect
    .poll(() => authoredOffset(page, "Inner"), { timeout: 10_000 })
    .toEqual({ left: "680px", top: "540px" });
  await expectSavedOffset(app, designId, before, "inner", {
    left: "680px",
    top: "540px",
  });
});

// Alignment uses what you see: translateX(20px) inside scale(2, 0.5) paints the
// box 40px right of its layout box, so its painted right edge lands on the
// parent's at left: 660px, not at the layout box's 680px.
test("a transformed node aligns by its painted box", async ({ app, page }) => {
  const designId = await app.seed(TRANSFORM_HTML);
  await openEditPanel(page, designId);
  await selectLayer(page, "Shifted");
  await app.settled();
  const before = await app.savedNodes(designId);

  await alignButton(page, "Align right").click();
  await expect
    .poll(() => authoredOffset(page, "Shifted"), { timeout: 10_000 })
    .toEqual({ left: "660px", top: "300px" });
  await expectSavedOffset(app, designId, before, "shifted", {
    left: "660px",
    top: "300px",
  });
});

// The in-flow child keeps its slot in the flow: a relative offset moves it
// without resizing the static parent or moving anything else.
test("a layer in a static parent aligns inside it without leaving the flow", async ({
  app,
  page,
}) => {
  const designId = await app.seed(TRANSFORM_HTML);
  await openEditPanel(page, designId);
  await selectLayer(page, "Flow");
  await app.settled();
  const before = await app.savedNodes(designId);
  const parentSize = () =>
    designFrame(page)
      .locator('[data-agent-native-layer-name="StaticParent"]')
      .evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      });
  expect(await parentSize()).toEqual({ width: 400, height: 300 });

  await alignButton(page, "Align right").click();
  await expectOffset(page, "Flow", { left: 300, top: 0 });
  await alignButton(page, "Align bottom").click();
  await expectOffset(page, "Flow", { left: 300, top: 250 });
  expect(await parentSize()).toEqual({ width: 400, height: 300 });
  await expectSavedOffset(app, designId, before, "flow-child", {
    left: "300px",
    top: "250px",
  });
  const after = await app.savedNodes(designId);
  expect(styleOf(after.get("flow-child")).position).toBe("relative");
});
