import { type Page } from "@playwright/test";

import { appPath, designFrame, pickFrameMode } from "./helpers";
import { expect, test, type App } from "./rails";

const HOME_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><title>Home</title></head>
<body style="margin:0;min-height:900px;background:#fff"></body></html>`;

type DesignRecord = {
  data?: unknown;
  files?: Array<{ id: string; filename: string }>;
};

async function readDesign(app: App, designId: string) {
  const response = await app.page.request.get(
    appPath(`/_agent-native/actions/get-design?id=${designId}`),
  );
  const record = (await response.json()) as DesignRecord;
  const data = (
    typeof record.data === "string"
      ? JSON.parse(record.data || "{}")
      : (record.data ?? {})
  ) as {
    canvasFrames?: Record<string, { width: number; height: number }>;
    screenMetadata?: Record<string, { width: number; height: number }>;
  };
  return { files: record.files ?? [], data };
}

async function emptyBoardPoint(page: Page) {
  const point = await page.evaluate(() => {
    const world = document.querySelector("[data-multi-screen-canvas-world]");
    const surface = (world?.parentElement ?? world) as HTMLElement | null;
    if (!surface) return null;
    const rect = surface.getBoundingClientRect();
    const cards = Array.from(
      document.querySelectorAll("[data-screen-card]"),
    ).map((element) => element.getBoundingClientRect());
    for (let y = rect.top + 60; y < rect.bottom - 60; y += 40) {
      for (let x = rect.left + 60; x < rect.right - 60; x += 40) {
        if (
          cards.some(
            (c) =>
              x >= c.left - 24 &&
              x <= c.right + 24 &&
              y >= c.top - 24 &&
              y <= c.bottom + 24,
          )
        )
          continue;
        const hit = document.elementFromPoint(x, y);
        if (hit && surface.contains(hit)) return { x, y };
      }
    }
    return null;
  });
  if (!point) throw new Error("no empty canvas point found");
  return point;
}

/** Computed layout of a saved inline style, so shorthand and longhand writes compare equal. */
async function layoutOf(page: Page, style: string | undefined) {
  return page.evaluate((css) => {
    const probe = document.createElement("div");
    probe.setAttribute("style", css);
    const s = probe.style;
    return {
      display: s.display,
      flexDirection: s.flexDirection,
      gap: s.rowGap,
      padding: [
        s.paddingTop,
        s.paddingRight,
        s.paddingBottom,
        s.paddingLeft,
      ].join(" "),
      position: s.position,
      height: s.height,
      alignSelf: s.alignSelf,
    };
  }, style ?? "");
}

async function enter(input: ReturnType<Page["getByRole"]>, value: string) {
  await input.fill(value);
  await input.press("Enter");
  // oracle-change: the toolbar no longer draws Pages, so the Page-creation test that was here is removed.
}
