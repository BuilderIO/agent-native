import path from "node:path";

import { chromium, type Browser, type Page } from "@playwright/test";
import { buildSync } from "esbuild";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

function req<T>(value: T | null | undefined): T {
  if (value === null || value === undefined)
    throw new Error("fixture value missing");
  return value;
}

const moduleOutput = buildSync({
  entryPoints: [path.join(__dirname, "absolute-position.ts")],
  bundle: true,
  write: false,
  format: "iife",
  globalName: "AbsolutePosition",
}).outputFiles.find((file) => file.contents.length > 0);
if (!moduleOutput) throw new Error("absolute-position bundle missing");
const moduleSource = moduleOutput.text;

type Plan = {
  status: string;
  reason: string;
  patch: Array<[string, string]>;
};
interface AbsolutePositionApi {
  planAbsoluteEntry(element: HTMLElement): Plan;
  planAbsoluteExit(element: HTMLElement, transform: string | undefined): Plan;
}

let browser: Browser;
let page: Page;

beforeAll(async () => {
  browser = await chromium.launch({ headless: true });
  page = await browser.newPage({ viewport: { width: 900, height: 700 } });
});
afterAll(async () => {
  await browser.close();
});

interface Outcome {
  before: number[][];
  afterEnter: number[][];
  afterExit: number[][];
  enterPatch: Array<[string, string]>;
  exitPatch: Array<[string, string]>;
  styleRestored: boolean;
  enterStatus: string;
}

async function run(html: string): Promise<Outcome> {
  await page.setContent(`<!doctype html><body style="margin:0">${html}</body>`);
  await page.addScriptTag({ content: moduleSource });
  return page.evaluate(() => {
    const api = (window as unknown as { AbsolutePosition: AbsolutePositionApi })
      .AbsolutePosition;
    const target = document.getElementById("target") as HTMLElement;
    const rects = () =>
      Array.from(document.querySelectorAll("[data-r]")).map((node) => {
        const r = node.getBoundingClientRect();
        return [r.left, r.top, r.width, r.height];
      });
    const apply = (patch: Array<[string, string]>) =>
      patch.forEach(([p, v]) => target.style.setProperty(p, v));
    const before = rects();
    const styleBefore = target.getAttribute("style");
    const enter = api.planAbsoluteEntry(target);
    const styleRestored = target.getAttribute("style") === styleBefore;
    if (enter.status !== "planned") {
      return {
        before,
        afterEnter: [],
        afterExit: [],
        enterPatch: [],
        exitPatch: [],
        styleRestored,
        enterStatus: enter.reason,
      };
    }
    apply(enter.patch);
    const afterEnter = rects();
    const exit = api.planAbsoluteExit(target, undefined);
    apply(exit.patch);
    const afterExit = rects();
    return {
      before,
      afterEnter,
      afterExit,
      enterPatch: enter.patch,
      exitPatch: exit.patch,
      styleRestored,
      enterStatus: "planned",
    };
  });
}

const near = (actual: number[][], expected: number[][]) => {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((rect, index) =>
    rect.forEach((value, axis) =>
      expect(Math.abs(value - req(req(expected[index])[axis]))).toBeLessThan(
        0.51,
      ),
    ),
  );
};

const row = (extra = "", child = "") => `
  <div data-r style="position:absolute;left:37px;top:41px;display:flex;gap:11px;padding:13px 17px;border:5px solid #888;box-sizing:content-box;width:420px;height:160px;${extra}">
    <div data-r style="width:60px;height:40px;background:#ccc"></div>
    <div id="target" data-r style="width:80px;height:50px;margin:7px 3px;padding:4px;border:2px solid #000;box-sizing:content-box;${child}"></div>
    <div data-r style="flex:1;height:30px;background:#ddd"></div>
  </div>`;

describe("planAbsoluteEntry / planAbsoluteExit", () => {
  it("keeps a flex child pixel-identical through margin, padding and border", async () => {
    const outcome = await run(row());
    expect(outcome.enterStatus).toBe("planned");
    expect(outcome.styleRestored).toBe(true);
    near([req(outcome.afterEnter[2])], [req(outcome.before[2])]);
  });

  it("returns every layer to its original place after entering and leaving", async () => {
    const outcome = await run(row());
    near(outcome.afterExit, outcome.before);
  });

  it("keeps the layer in place inside a rotated, scaled parent with a rotated child", async () => {
    const outcome = await run(
      row("transform:rotate(23deg) scale(1.4);", "transform:rotate(-17deg);"),
    );
    expect(outcome.enterStatus).toBe("planned");
    expect(req(outcome.afterEnter[2])[0]).toBeCloseTo(
      req(req(outcome.before[2])[0]),
      0,
    );
    expect(req(outcome.afterEnter[2])[1]).toBeCloseTo(
      req(req(outcome.before[2])[1]),
      0,
    );
    expect(req(outcome.afterEnter[2])[2]).toBeCloseTo(
      req(req(outcome.before[2])[2]),
      0,
    );
    near(outcome.afterExit, outcome.before);
  });

  it("is exact with border-box sizing, a scrolled parent and fractional positions", async () => {
    const outcome = await run(
      row(
        "overflow:auto;box-sizing:border-box;width:200px;",
        "box-sizing:border-box;width:150px;margin-left:2.5px;",
      ),
    );
    expect(outcome.enterStatus).toBe("planned");
    near([req(outcome.afterEnter[2])], [req(outcome.before[2])]);
  });

  it("clears the insets and keeps stretched sizes when leaving", async () => {
    await page.setContent(
      `<body style="margin:0"><div style="display:flex;width:400px;height:200px"><div id="target" style="position:absolute;left:10px;right:20px;top:5px;bottom:5px"></div></div></body>`,
    );
    await page.addScriptTag({ content: moduleSource });
    const patch = await page.evaluate(() => {
      const api = (
        window as unknown as { AbsolutePosition: AbsolutePositionApi }
      ).AbsolutePosition;
      return api.planAbsoluteExit(
        document.getElementById("target") as HTMLElement,
        "translateX(-50%) rotate(10deg)",
      ).patch;
    });
    expect(Object.fromEntries(patch)).toMatchObject({
      position: "relative",
      left: "auto",
      right: "auto",
      top: "auto",
      bottom: "auto",
      transform: "rotate(10deg)",
    });
  });
});
