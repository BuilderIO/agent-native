import { describe, it, expect } from "vitest";

import {
  ApplyEditConflictError,
  applyEdits,
  applyOneEdit,
} from "./apply-edits";

describe("applyEdits", () => {
  it("replaces a unique exact match", () => {
    const html = `<h1 class="text-4xl">Hello</h1>`;
    const { content, applied } = applyEdits(html, [
      { search: `text-4xl">Hello`, replace: `text-5xl">Hello there` },
    ]);
    expect(content).toBe(`<h1 class="text-5xl">Hello there</h1>`);
    expect(applied).toBe(1);
  });

  it("wraps an element by adding a wrapper in the replacement", () => {
    const html = `<button>Buy</button>`;
    const { content } = applyEdits(html, [
      {
        search: `<button>Buy</button>`,
        replace: `<div class="p-4"><button>Buy</button></div>`,
      },
    ]);
    expect(content).toBe(`<div class="p-4"><button>Buy</button></div>`);
  });

  it("throws on an ambiguous (multi-match) search", () => {
    const html = `<span>x</span><span>x</span>`;
    expect(() =>
      applyEdits(html, [{ search: `<span>x</span>`, replace: `y` }]),
    ).toThrow(/matched 2 places/);
  });

  it("names the lines of every ambiguous match so the next search can be unique", () => {
    const html = `<ul>\n<li>x</li>\n<li>y</li>\n<li>x</li>\n</ul>`;
    expect(() =>
      applyEdits(html, [{ search: `<li>x</li>`, replace: `z` }]),
    ).toThrow(/starting at line 2, 4/);
  });

  it("caps the listed ambiguous match lines", () => {
    const html = Array.from({ length: 12 }, () => `<i>a</i>`).join("\n");
    expect(() =>
      applyEdits(html, [{ search: `<i>a</i>`, replace: `z` }]),
    ).toThrow(/line 1, 2, 3, 4, 5, 6, 7, 8, \+4 more/);
  });

  it("throws with guidance when search is not found", () => {
    const edit = () =>
      applyEdits(`<p>hi</p>`, [{ search: `<p>nope</p>`, replace: `x` }]);
    expect(edit).toThrow(ApplyEditConflictError);
    expect(edit).toThrow(/not found/);
  });

  it("matches whitespace-flexibly when exact fails", () => {
    const html = `<div>\n    <span>label</span>\n</div>`;
    const { content } = applyEdits(html, [
      {
        search: `<div> <span>label</span> </div>`,
        replace: `<div><b>label</b></div>`,
      },
    ]);
    expect(content).toBe(`<div><b>label</b></div>`);
  });

  it("treats offsets in one leading whitespace run as one flexible match", () => {
    expect(
      applyEdits("start\n    color: red; end", [
        { search: "\n  color: red;", replace: " UPDATED" },
      ]).content,
    ).toBe("start UPDATED end");
  });

  it("prefers a unique exact match over whitespace variants", () => {
    expect(
      applyEdits("a b | a  b", [{ search: "a b", replace: "X" }]).content,
    ).toBe("X | a  b");
  });

  it("treats $ in the replacement literally (no regex group expansion)", () => {
    const html = `<p>price</p>`;
    const { content } = applyEdits(html, [
      { search: `price`, replace: `$1,000 & up` },
    ]);
    expect(content).toBe(`<p>$1,000 & up</p>`);
  });

  it("applies edits sequentially", () => {
    const html = `a b c`;
    const { content } = applyEdits(html, [
      { search: `a`, replace: `A` },
      { search: `c`, replace: `C` },
    ]);
    expect(content).toBe(`A b C`);
  });

  it("rejects an empty search", () => {
    expect(() => applyOneEdit(`x`, { search: ``, replace: `y` })).toThrow(
      /non-empty/,
    );
  });

  it.each([
    ["exact", "aaa", "aa"],
    ["whitespace-flexible", "a a a", "a  a"],
  ])("rejects overlapping %s matches", (_kind, content, search) => {
    expect(() => applyEdits(content, [{ search, replace: "b" }])).toThrow(
      /matched 2 places/,
    );
  });

  it("throws ambiguous when both strategies find multiple matches", () => {
    const html = `<span>x</span> <span>x</span>`;
    expect(() =>
      applyEdits(html, [{ search: `<span>x</span>`, replace: `y` }]),
    ).toThrow(/matched/);
  });
});
