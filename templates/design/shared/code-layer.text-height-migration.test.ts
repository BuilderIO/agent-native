import { describe, expect, it } from "vitest";

import { migrateOverflowingFixedTextHeightsInHtml } from "./code-layer";

const migrate = (html: string) =>
  migrateOverflowingFixedTextHeightsInHtml(html);
const flat = (html: string) => html.replace(/\s+/g, "");

const text = (style: string, body = "Hello", extra = "") =>
  `<div data-agent-native-node-id="t" data-an-primitive="text"${extra} style="${style}">${body}</div>`;

describe("migrateOverflowingFixedTextHeightsInHtml", () => {
  it("converts an overflowing fixed height to auto and keeps the width", () => {
    const out = migrate(text("position:absolute;width:180px;height:18px"));
    expect(flat(out)).toContain("height:auto");
    expect(flat(out)).toContain("width:180px");
  });

  it("treats a height rounded down to a whole pixel as fitting", () => {
    const html = text("width:32px;height:19px;font-size:16px;line-height:1.2");
    expect(migrate(html)).toBe(html);
    const two = text("width:80px;height:38px;font-size:16px", "a<br>b");
    expect(migrate(two)).toBe(two);
  });

  it("leaves a fixed box that fits its content untouched", () => {
    const html = text("width:180px;height:48px;font-size:16px");
    expect(migrate(html)).toBe(html);
  });

  it("is idempotent", () => {
    const once = migrate(text("width:180px;height:10px"));
    expect(migrate(once)).toBe(once);
  });

  it("ignores non-text elements and undrawn text", () => {
    const rect = `<div data-an-primitive="rectangle" style="width:10px;height:10px">x</div>`;
    const plain = `<p style="width:10px;height:10px">x</p>`;
    expect(migrate(rect + plain)).toBe(rect + plain);
  });

  it("counts explicit line breaks", () => {
    const html = text("width:100px;height:30px;font-size:16px", "a<br>b");
    expect(flat(migrate(html))).toContain("height:auto");
    const fits = text("width:100px;height:40px;font-size:16px", "a<br>b");
    expect(migrate(fits)).toBe(fits);
  });

  it("scales with font-size and line-height, independent of canvas zoom", () => {
    const big = text("width:200px;height:40px;font-size:48px;line-height:1.1");
    expect(flat(migrate(big))).toContain("height:auto");
    const fits = text("width:200px;height:40px;font-size:20px;line-height:2");
    expect(migrate(fits)).toBe(fits);
  });

  it("leaves clipped and locked text alone", () => {
    const clipped = text("width:80px;height:10px;overflow:hidden");
    expect(migrate(clipped)).toBe(clipped);
    const locked = `<section data-agent-native-locked="true">${text("height:10px")}</section>`;
    expect(migrate(locked)).toBe(locked);
  });

  it("skips empty text and handles several layers", () => {
    const empty = text("height:4px", "");
    expect(migrate(empty)).toBe(empty);
    const two = text("height:10px") + text("height:60px");
    const out = migrate(two);
    expect(flat(out).match(/[;"]height:auto/g)).toHaveLength(1);
    expect(flat(out)).toContain("height:60px");
  });
});
