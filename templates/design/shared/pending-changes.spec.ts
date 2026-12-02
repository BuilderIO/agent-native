import { describe, expect, it } from "vitest";

import {
  changeLanded,
  diffFrameAgainstCapture,
  dismissPendingChange,
  reapplyChange,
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

  it("is empty for an untouched frame, including elements the capture left unmarked", () => {
    const stamped = baseline.html.replace(
      "<i>",
      '<i data-agent-native-node-id="an-new">',
    );
    expect(diff(stamped)).toEqual([]);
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
    expect(
      reapplyChange(
        baseline.html,
        { anchor: at(1), property: "add", after: "<b>x</b>" },
        baseline.elements,
      ),
    ).toBeNull();
  });
});
