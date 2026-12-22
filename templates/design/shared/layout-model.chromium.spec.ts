import path from "node:path";

import { chromium, type Browser, type Page } from "@playwright/test";
import { buildSync } from "esbuild";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const bundle =
  buildSync({
    entryPoints: [path.join(__dirname, "layout-model.ts")],
    bundle: true,
    write: false,
    format: "iife",
    globalName: "LayoutModel",
  }).outputFiles[0]?.text ?? "";

let browser: Browser;
let page: Page;

beforeAll(async () => {
  browser = await chromium.launch({ headless: true });
  page = await browser.newPage({ viewport: { width: 900, height: 700 } });
});
afterAll(async () => {
  await browser.close();
});

interface WriteResult {
  status: string;
  frame: Record<string, string | null>;
  children: Map<string, Record<string, string | null>>;
}

interface LayoutApi {
  readLayoutModel(input: unknown): unknown;
  writeLayoutChange(model: unknown, change: unknown): WriteResult;
}

interface Result {
  before: number[][];
  after: number[][];
  again: number[][];
  frame: number[];
  statuses: string[];
}

async function run(html: string, change: "hug" | "disable"): Promise<Result> {
  await page.setContent(
    `<!doctype html><body style="margin:0;font:14px sans-serif">${html}</body>`,
  );
  await page.addScriptTag({ content: bundle });
  return page.evaluate((kind) => {
    const api = (window as unknown as { LayoutModel: LayoutApi }).LayoutModel;
    const frame = document.getElementById("frame") as HTMLElement;
    const rects = () =>
      Array.from(document.querySelectorAll("[data-r]")).map((node) => {
        const r = node.getBoundingClientRect();
        return [r.left, r.top, r.width, r.height];
      });
    const styleOf = (el: HTMLElement) => {
      const cs = getComputedStyle(el);
      return {
        display: cs.display,
        position: cs.position,
        flexDirection: cs.flexDirection,
        flexGrow: cs.flexGrow,
        alignSelf: el.style.alignSelf || "auto",
        alignItems: cs.alignItems,
        padding: undefined,
      } as Record<string, string | undefined>;
    };
    const nodeOf = (el: HTMLElement, origin: DOMRect | null) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return {
        id: el.id || null,
        tagName: el.tagName.toLowerCase(),
        styles: styleOf(el),
        declaredSize: {
          width: el.style.width || undefined,
          height: el.style.height || undefined,
        },
        resolvedSize: {
          horizontal: parseFloat(cs.width),
          vertical: parseFloat(cs.height),
        },
        rect: {
          x: r.left - (origin?.left ?? 0),
          y: r.top - (origin?.top ?? 0),
          width: r.width,
          height: r.height,
        },
      };
    };
    const build = () => {
      const box = frame.getBoundingClientRect();
      const origin = new DOMRect(
        box.left + frame.clientLeft,
        box.top + frame.clientTop,
      );
      const parentStyle = getComputedStyle(
        frame.parentElement ?? document.body,
      );
      return api.readLayoutModel({
        node: nodeOf(frame, null),
        parent: {
          display: parentStyle.display,
          flexDirection: parentStyle.flexDirection,
        },
        children: {
          status: "read",
          complete: true,
          looseText: false,
          children: Array.from(frame.children).map((child) =>
            nodeOf(child as HTMLElement, origin),
          ),
        },
      });
    };
    const apply = (write: WriteResult) => {
      for (const [property, value] of Object.entries(write.frame)) {
        frame.style.setProperty(
          property.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`),
          value as string,
        );
      }
      for (const [id, patch] of write.children as Map<
        string,
        Record<string, string | null>
      >) {
        const el = document.getElementById(id);
        if (!el) throw new Error(`missing ${id}`);
        for (const [property, value] of Object.entries(patch)) {
          const name = property.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
          if (value === null) el.style.removeProperty(name);
          else el.style.setProperty(name, value);
        }
      }
    };
    const change1 =
      kind === "hug"
        ? { kind: "sizing", sizing: { horizontal: "hug", vertical: "hug" } }
        : { kind: "disable-auto-layout" };
    const before = rects();
    const first = api.writeLayoutChange(build(), change1);
    const statuses = [first.status];
    if (first.status === "ok") apply(first);
    const after = rects();
    const second = api.writeLayoutChange(build(), change1);
    statuses.push(second.status);
    if (second.status === "ok") apply(second);
    const f = frame.getBoundingClientRect();
    return {
      before,
      after,
      again: rects(),
      frame: [f.left, f.top, f.width, f.height],
      statuses,
    };
  }, change);
}

const same = (a: number[][], b: number[][]) =>
  a.forEach((row, i) =>
    row.forEach((value, j) => expect(b[i]?.[j]).toBeCloseTo(value, 0)),
  );

describe("Hug in a real browser", () => {
  it("wraps padding, border, gap and children of a fixed row, then is a no-op", async () => {
    const out = await run(
      `<div id="frame" style="display:flex;gap:12px;padding:10px 14px;border:3px solid #000;width:600px;height:300px;box-sizing:border-box">
         <div id="a" data-r style="width:50px;height:30px"></div>
         <div id="b" data-r style="width:70px;height:40px"></div>
       </div>`,
      "hug",
    );
    expect(out.statuses).toEqual(["ok", "ok"]);
    expect(out.frame[2]).toBeCloseTo(166, 0);
    expect(out.frame[3]).toBeCloseTo(66, 0);
    same(out.after, out.again);
  });

  it("keeps a growing child at the width it rendered", async () => {
    const out = await run(
      `<div id="frame" style="display:flex;width:400px;height:60px">
         <div id="grow" data-r style="flex-grow:1;height:20px"></div>
         <div id="fixed" data-r style="width:40px;height:20px"></div>
       </div>`,
      "hug",
    );
    expect(out.statuses[0]).toBe("ok");
    expect(out.after[0]?.[2]).toBeCloseTo(out.before[0]?.[2] ?? 0, 0);
    same(out.after, out.again);
  });

  it("freezes a percentage child so the frame does not collapse around it", async () => {
    const out = await run(
      `<div id="frame" style="display:flex;width:400px;height:60px">
         <div id="half" data-r style="width:50%;height:20px"></div>
       </div>`,
      "hug",
    );
    expect(out.after[0]?.[2]).toBeCloseTo(out.before[0]?.[2] ?? 0, 0);
    expect(out.frame[2]).toBeCloseTo(out.before[0]?.[2] ?? 0, 0);
  });

  it("does not let a hidden growing child block or distort Hug", async () => {
    const out = await run(
      `<div id="frame" style="display:flex;gap:8px;width:400px;height:60px">
         <div id="ghost" style="display:none;flex-grow:1"></div>
         <div id="a" data-r style="width:50px;height:20px"></div>
       </div>`,
      "hug",
    );
    expect(out.statuses[0]).toBe("ok");
    expect(out.frame[2]).toBeCloseTo(50, 0);
  });

  it("wraps nested auto layouts inside a wrapping parent", async () => {
    const out = await run(
      `<div id="frame" style="display:flex;flex-wrap:wrap;gap:6px;width:500px;height:200px">
         <div id="inner" data-r style="display:flex;gap:4px;padding:5px"><div data-r style="width:20px;height:20px"></div><div data-r style="width:20px;height:20px"></div></div>
         <div id="b" data-r style="width:30px;height:30px"></div>
       </div>`,
      "hug",
    );
    expect(out.frame[2]).toBeCloseTo(54 + 6 + 30, 0);
    same(out.after, out.again);
  });
});

describe("Remove auto layout in a real browser", () => {
  it("leaves every child exactly where it was drawn", async () => {
    const out = await run(
      `<div id="frame" style="display:flex;flex-direction:column;align-items:center;gap:9px;padding:11px;width:300px;height:200px;box-sizing:border-box;border:2px solid #000">
         <div id="a" data-r style="width:50px;height:30px"></div>
         <div id="b" data-r style="width:70px;height:40px;margin-top:3px"></div>
       </div>`,
      "disable",
    );
    expect(out.statuses[0]).toBe("ok");
    same(out.before, out.after);
    same(out.after, out.again);
  });
});
