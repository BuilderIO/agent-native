import { describe, expect, it } from "vitest";

import { stripEditorOnlyAttributes } from "./code-layer";
import { itemAt } from "./item-at";
import {
  changeLanded,
  copiesOf,
  diffFrameAgainstCapture,
  dismissPendingChange,
  filesOutsideSelection,
  reapplyChange,
  setJustThisOne,
  type PendingChange,
} from "./pending-changes";

const at = (line: number) => ({ file: "src/Card.tsx", line, column: 6 });
const baseline = {
  html: '<html><body><section data-agent-native-node-id="list"><h1 data-agent-native-node-id="a" style="color: red">Hi</h1><p data-agent-native-node-id="b">One</p><p data-agent-native-node-id="c">Two</p><i>unmarked</i></section></body></html>',
  elements: {
    list: { anchor: at(1) },
    a: { anchor: at(2) },
    b: { anchor: at(3) },
    c: { anchor: at(4) },
  },
};
const diff = (html: string) =>
  diffFrameAgainstCapture({ id: "f1", html }, baseline);
const summary = (changes: PendingChange[]) =>
  changes.map((c) => [c.nodeId, c.property, c.before, c.after]);

function dismissAll(html: string) {
  let current: string | null = html;
  for (const change of diff(html)) {
    current = dismissPendingChange(current ?? "", change, baseline);
    expect(current).not.toBeNull();
  }
  return current ?? "";
}

describe("diffFrameAgainstCapture", () => {
  it("lists edited text and styles, ignoring case and !important", () => {
    const html = baseline.html
      .replace('style="color: red"', 'style="color: BLUE; margin: 4px"')
      .replace(">Hi<", ">Hello<");
    expect(summary(diff(html))).toEqual([
      ["a", "text", "Hi", "Hello"],
      ["a", "color", "red", "BLUE"],
      ["a", "margin", "", "4px"],
    ]);
    expect(
      diff(baseline.html.replace("color: red", "color: RED !important")),
    ).toEqual([]);
  });

  it("marks a text change on data-backed text as fromData and leaves other text unmarked", () => {
    const dataBaseline = {
      html: '<html><body><p data-agent-native-node-id="d" data-agent-native-text-from-data="ds.title">One</p><p data-agent-native-node-id="b">Two</p></body></html>',
      elements: { d: { anchor: at(1) }, b: { anchor: at(2) } },
    };
    const changes = diffFrameAgainstCapture(
      {
        id: "f1",
        html: dataBaseline.html
          .replace(">One<", ">Uno<")
          .replace(">Two<", ">Dos<"),
      },
      dataBaseline,
    );
    expect(changes.map((c) => [c.nodeId, c.fromData])).toEqual([
      ["d", true],
      ["b", undefined],
    ]);
  });

  it("scopes a data-backed text edit to its own list item, not every copy", () => {
    const listBaseline = {
      html: '<html><body><p data-agent-native-node-id="x0" data-agent-native-text-from-data="ds.title">A</p><p data-agent-native-node-id="x1" data-agent-native-text-from-data="ds.title">B</p></body></html>',
      elements: { x0: { anchor: at(1) }, x1: { anchor: at(1) } },
    };
    const changes = diffFrameAgainstCapture(
      {
        id: "f1",
        html: listBaseline.html.replace(">B<", ">C<"),
      },
      listBaseline,
    );
    expect(changes.map((c) => [c.nodeId, c.scope])).toEqual([
      ["x1", { copyIndex: 1 }],
    ]);
  });

  it("is empty for an untouched frame, including elements the capture left unmarked", () => {
    const stamped = baseline.html.replace(
      "<i>",
      '<i data-agent-native-node-id="an-new">',
    );
    expect(diff(stamped)).toEqual([]);
  });

  it("keeps an edit on an element with no source anchor, located by its nearest anchored ancestor", () => {
    const { b: _b, ...withoutB } = baseline.elements;
    const changes = diffFrameAgainstCapture(
      { id: "f1", html: baseline.html.replace(">One<", ">Uno<") },
      { ...baseline, elements: withoutB },
    );
    expect(summary(changes)).toEqual([["b", "text", "One", "Uno"]]);
    for (const change of changes) {
      expect(change.anchor).toEqual(at(1));
      expect(change.inherited).toBe(true);
      expect(changeLanded(change, baseline.html, withoutB)).toBe(false);
      expect(reapplyChange(baseline.html, change, withoutB)).toBeNull();
    }
  });

  it("still lists an edit with no anchored ancestor, without an anchor", () => {
    const changes = diffFrameAgainstCapture(
      { id: "f1", html: baseline.html.replace(">One<", ">Uno<") },
      { ...baseline, elements: {} },
    );
    expect(summary(changes)).toEqual([["b", "text", "One", "Uno"]]);
    expect(changes[0]?.anchor).toBeUndefined();
  });

  it("lists a variant switch as one change and undoes it, and ignores an unchanged variant", () => {
    const withVariant = {
      ...baseline,
      html: baseline.html.replace(
        '<p data-agent-native-node-id="b">',
        '<p data-agent-native-node-id="b" data-variant="solid">',
      ),
    };
    const switched = withVariant.html.replace("solid", "ghost");
    const changes = diffFrameAgainstCapture(
      { id: "f1", html: switched },
      withVariant,
    );
    expect(summary(changes)).toEqual([["b", "variant", "solid", "ghost"]]);
    expect(
      changes.map((change) =>
        dismissPendingChange(switched, change, withVariant),
      )[0],
    ).toContain('data-variant="solid"');
    expect(
      diffFrameAgainstCapture(
        { id: "f1", html: withVariant.html },
        withVariant,
      ),
    ).toEqual([]);
    const added = withVariant.html.replace(' data-variant="solid"', "");
    const addedChanges = diffFrameAgainstCapture(
      { id: "f1", html: withVariant.html },
      { ...baseline, html: added },
    );
    expect(summary(addedChanges)).toEqual([["b", "variant", "", "solid"]]);
    expect(
      addedChanges.map((change) =>
        dismissPendingChange(withVariant.html, change, baseline),
      )[0],
    ).not.toContain("data-variant");
  });

  it("lists a deleted element and an added one", () => {
    const deleted = baseline.html.replace(
      '<p data-agent-native-node-id="b">One</p>',
      "",
    );
    expect(summary(diff(deleted))).toEqual([
      ["b", "remove", '<p data-agent-native-node-id="b">One</p>', ""],
    ]);
    const added = baseline.html.replace(
      "<i>",
      '<p data-agent-native-node-id="d">New</p><i>',
    );
    expect(summary(diff(added))).toEqual([
      ["d", "add", "", '<p data-agent-native-node-id="d">New</p>'],
    ]);
  });
});

describe("dismissPendingChange", () => {
  it("restores edits, a deleted element in its place, and removes an added one", () => {
    const edited = baseline.html
      .replace("color: red", "color: blue")
      .replace(">Hi<", ">Hello<");
    expect(diff(dismissAll(edited))).toEqual([]);

    const deleted = baseline.html.replace(
      '<p data-agent-native-node-id="b">One</p>',
      "",
    );
    expect(dismissAll(deleted)).toBe(baseline.html);

    const added = baseline.html.replace(
      "<i>",
      '<p data-agent-native-node-id="d">New</p><i>',
    );
    expect(diff(dismissAll(added))).toEqual([]);
  });

  it("returns null when it can't undo in place", () => {
    const withChild = baseline.html.replace(
      '<p data-agent-native-node-id="b">One</p>',
      '<p data-agent-native-node-id="b">Uno<b>!</b></p>',
    );
    const [change] = diffFrameAgainstCapture(
      { id: "f1", html: withChild },
      {
        ...baseline,
        html: baseline.html.replace(">One<", ">Uno<"),
      },
    );
    expect(change).toBeUndefined();
    expect(
      dismissPendingChange(
        withChild,
        { nodeId: "b", property: "text", before: "One" },
        baseline,
      ),
    ).toBeNull();
    expect(
      dismissPendingChange(
        "<p>x</p>",
        { nodeId: "gone", property: "remove", before: "<p></p>" },
        baseline,
      ),
    ).toBeNull();
  });
});

describe("copies", () => {
  const card = (id: string, color: string) =>
    `<div data-agent-native-node-id="${id}" style="color: ${color}">A</div>`;
  const cards = {
    html: `<main>${card("c1", "red")}${card("c2", "red")}</main>`,
    elements: { c1: { anchor: at(5) }, c2: { anchor: at(5) } },
  };
  const edited = `<main>${card("c1", "red")}${card("c2", "blue")}</main>`;
  const scopes = (html: string) =>
    diffFrameAgainstCapture({ id: "f1", html }, cards).map((c) => c.scope);

  it("applies an edit to every copy unless the element is marked just this one", () => {
    expect(scopes(edited)).toEqual(["all-copies"]);
    const marked = setJustThisOne(edited, "c2", true);
    expect(scopes(marked ?? "")).toEqual([{ copyIndex: 1 }]);
    expect(scopes(setJustThisOne(marked ?? "", "c2", false) ?? "")).toEqual([
      "all-copies",
    ]);
  });

  it("keeps all-copies for a unique anchor, an unknown node and a node with no anchor", () => {
    const unique = {
      html: cards.html,
      elements: { c1: { anchor: at(5) }, c2: { anchor: at(6) } },
    };
    const marked = setJustThisOne(edited, "c2", true) ?? "";
    const scopeOf = (capture: Parameters<typeof diffFrameAgainstCapture>[1]) =>
      diffFrameAgainstCapture({ id: "f1", html: marked }, capture).map(
        (c) => c.scope,
      );
    expect(scopeOf(unique)).toEqual(["all-copies"]);
    expect(scopeOf({ ...cards, elements: { c1: cards.elements.c1 } })).toEqual([
      "all-copies",
    ]);
    expect(copiesOf(unique.elements, marked, "c2")).toBeNull();
    expect(copiesOf(cards.elements, marked, "missing")).toBeNull();
    expect(copiesOf(cards.elements, marked, "c2")).toEqual({
      count: 2,
      justThisOne: true,
    });
  });

  it("drops the marker when the design is exported", () => {
    const marked = setJustThisOne(edited, "c2", true) ?? "";
    expect(marked).toContain("just-this-one");
    expect(stripEditorOnlyAttributes(marked)).not.toContain("just-this-one");
  });
});

describe("changeLanded and reapplyChange", () => {
  const edited = baseline.html
    .replace('style="color: red"', 'style="color: blue"')
    .replace(">One<", ">Uno<");
  const [color, text] = [
    { anchor: at(2), property: "color", after: "blue" },
    { anchor: at(3), property: "text", after: "Uno" },
  ];

  it("judges each change by what the refreshed frame now shows", () => {
    expect(changeLanded(color, edited, baseline.elements)).toBe(true);
    expect(changeLanded(text, edited, baseline.elements)).toBe(true);
    expect(changeLanded(color, baseline.html, baseline.elements)).toBe(false);
    expect(
      changeLanded(
        { anchor: at(4), property: "remove", after: "" },
        baseline.html.replace(/<p[^>]*>Two<\/p>/, ""),
        baseline.elements,
      ),
    ).toBe(true);
  });

  it("puts a missed change back on the refreshed frame so it stays pending", () => {
    const reapplied = reapplyChange(baseline.html, color, baseline.elements);
    expect(reapplied).not.toBeNull();
    expect(summary(diff(reapplied ?? ""))).toEqual([
      ["a", "color", "red", "blue"],
    ]);
    const added = baseline.html.replace(
      "<p ",
      '<p data-agent-native-node-id="d">New</p><p ',
    );
    const addition = itemAt(diff(added), 0);
    if (!addition) throw new Error("expected an added change");
    expect(addition.placedAfter).toEqual(at(2));
    const readded = reapplyChange(baseline.html, addition, baseline.elements);
    expect(readded).toBe(added);
    expect(diff(dismissAll(readded ?? ""))).toEqual([]);
    const lookalike = baseline.html.replace(
      "<p ",
      '<p data-agent-native-node-id="e">One</p><p ',
    );
    const duplicate = itemAt(diff(lookalike), 0);
    if (!duplicate) throw new Error("expected an added change");
    expect(changeLanded(duplicate, baseline.html, baseline.elements)).toBe(
      false,
    );
    expect(changeLanded(duplicate, lookalike, baseline.elements)).toBe(true);
    expect(reapplyChange(readded ?? "", addition, baseline.elements)).toBe(
      readded,
    );
    expect(
      reapplyChange(
        baseline.html,
        { ...addition, anchor: at(99) },
        baseline.elements,
      ),
    ).toBeNull();
  });
});

describe("filesOutsideSelection", () => {
  it("flags files other than the selection's, however the path is written", () => {
    expect(
      filesOutsideSelection(
        ["./src/Card.tsx", "app/src/Card.tsx", "src/Other.tsx", "styles.css"],
        "src/Card.tsx",
      ),
    ).toEqual(["src/Other.tsx", "styles.css"]);
    expect(filesOutsideSelection(["src/Card.tsx"], "src/Card.tsx")).toEqual([]);
  });
});

describe("style rule changes", () => {
  it("lists a changed style rule", () => {
    const withRule = (color: string) =>
      `<html><head><style>.a { color: ${color}; }</style></head><body><p data-agent-native-node-id="a" class="a">x</p></body></html>`;
    const changes = diffFrameAgainstCapture(
      { id: "f", html: withRule("blue") },
      { html: withRule("red"), elements: {} },
    );
    expect(changes.some((c) => c.rule && c.property === "color")).toBe(true);
  });
});
