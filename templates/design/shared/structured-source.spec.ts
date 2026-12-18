import { describe, expect, it } from "vitest";

import {
  compileStructuredEdit,
  readStructuredNode,
} from "./structured-source.js";

const document =
  '<!doctype html>\n<!-- a -->\n<main data-agent-native-node-id="root"><section data-agent-native-node-id="dest"></section><p data-agent-native-node-id="leaf" style="color: red">One</p></main><script>window.ok=1</script>';

describe("structured source editing", () => {
  it("splices, reads and moves an inserted paragraph without changing unrelated bytes", () => {
    const fragment =
      '<p data-agent-native-node-id="new">&lt;two&gt; &amp; 3</p>';
    const inserted = compileStructuredEdit(
      document,
      {
        kind: "insert-node",
        parentId: "root",
        beforeId: "leaf",
        tag: "p",
        text: "<two> & 3",
      },
      "new",
    );
    expect(inserted).toBe(document.replace("<p ", fragment + "<p "));
    expect(readStructuredNode(inserted, "new", 0).sourceText).toBe(
      "&lt;two&gt; &amp; 3",
    );
    const moved = compileStructuredEdit(
      inserted,
      {
        kind: "move-node",
        nodeId: "new",
        expectedParentId: "root",
        parentId: "dest",
      },
      "new",
    );
    expect(moved).toBe(document.replace("</section>", fragment + "</section>"));
    expect(readStructuredNode(moved, "dest", 1).children[0]?.id).toBe("new");
  });

  it("checks a property's old value and protects locked, dynamic and ambiguous targets", () => {
    const edit = {
      kind: "update-inline-style",
      nodeId: "leaf",
      property: "color",
      expectedValue: "red",
      value: "blue",
    } as const;
    const styled = compileStructuredEdit(document, edit, "leaf");
    expect(styled).toContain("color: blue");
    expect(() => compileStructuredEdit(styled, edit, "leaf")).toThrow();
    for (const altered of [
      document.replace("<main ", "<main x-if='open' "),
      document.replace("<main ", "<main data-agent-native-locked='true' "),
      document.replace('="dest"', '="leaf"'),
    ])
      expect(() => compileStructuredEdit(altered, edit, "leaf")).toThrow();
  });
});
