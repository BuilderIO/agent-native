import {
  actionCallIntent,
  preparedCallArguments,
} from "@agent-native/core/action";
import { describe, expect, it } from "vitest";

import { buildCodeLayerProjection } from "../shared/code-layer.js";
import action from "./apply-visual-edit.js";

const styleIntent = {
  kind: "style" as const,
  target: { selector: "main" },
  property: "color",
  value: "red",
};

describe("apply-visual-edit schema", () => {
  it("requires a design or file id for persisted design-file edits", () => {
    expect(
      action.schema.safeParse({
        source: { kind: "design-file" },
        intent: styleIntent,
      }).success,
    ).toBe(false);

    expect(
      action.schema.safeParse({
        source: { kind: "design-file", designId: "design_123" },
        intent: styleIntent,
      }).success,
    ).toBe(true);

    expect(
      action.schema.safeParse({
        source: { kind: "design-file", fileId: "file_123" },
        intent: styleIntent,
      }).success,
    ).toBe(true);
  });
  // oracle-change: apply-visual-edit no longer takes activeBreakpoint, activeFrameWidthPx or maxWidthPx width scopes

  it("accepts the source-backed Boolean Subtract intent with at least two operands", () => {
    const source = { kind: "inline-html" as const, html };
    expect(
      action.schema.safeParse({
        source,
        intent: { kind: "booleanSubtract", targetIds: ["base", "cutter"] },
      }).success,
    ).toBe(true);
    expect(
      action.schema.safeParse({
        source,
        intent: { kind: "booleanSubtract", targetIds: ["base"] },
      }).success,
    ).toBe(false);
  });

  it("accepts bounded measured wrap hints with relative offsets", () => {
    const source = { kind: "inline-html" as const, html };
    expect(
      action.schema.safeParse({
        source,
        intent: {
          kind: "wrapNodes",
          targetIds: ["first", "second"],
          sizeHints: {
            first: { width: 120, height: 80, left: -16, top: 24 },
            second: { width: 100, height: 60 },
          },
        },
      }).success,
    ).toBe(true);
    expect(
      action.schema.safeParse({
        source,
        intent: {
          kind: "wrapNodes",
          targetIds: ["first"],
          sizeHints: {
            first: { width: Number.POSITIVE_INFINITY, height: 60 },
          },
        },
      }).success,
    ).toBe(false);
  });
});

describe("apply-visual-edit padded optional fields", () => {
  const sparse = {
    source: { kind: "design-file", designId: "d1" },
    intent: styleIntent,
  };

  it("runs a call whose unused optional fields are null", async () => {
    const padded = {
      source: {
        kind: null,
        designId: "d1",
        fileId: null,
        filename: null,
        path: null,
        url: null,
        connectionId: null,
        revision: null,
        html: null,
      },
      intent: {
        ...styleIntent,
        target: { nodeId: null, selector: "main", sourceAnchor: null },
        operation: null,
      },
      includeContent: null,
      persist: null,
    };
    const intent = await actionCallIntent(action, padded);
    const expected = await actionCallIntent(action, sparse);
    if (!intent.valid) throw intent.error;
    if (!expected.valid) throw expected.error;
    expect(preparedCallArguments(intent)).toEqual(
      preparedCallArguments(expected),
    );
  });
});

const html = `<div id="card" class="text-sm p-4">Hello</div>`;

describe("apply-visual-edit width-scoped overrides", () => {
  const withOverride = `<style data-agent-native-breakpoints>
@media (max-width: 809px) {
  [data-agent-native-node-id="card"] { top: 24px !important; }
}
</style><div id="card" data-agent-native-node-id="card" style="top: 8px">Hello</div>`;

  it("removes an existing override so the base value applies at every width", async () => {
    const result = await action.run({
      source: { kind: "inline-html", html: withOverride },
      intent: {
        kind: "breakpoint-style",
        target: { selector: "#card" },
        maxWidthPx: 809,
        property: "top",
        operation: "remove",
      },
      includeContent: true,
    });

    expect(result.result.status).toBe("applied");
    expect(result.patchedContent).not.toContain("top: 24px");
    expect(result.patchedContent).toContain('style="top: 8px"');
  });

  it("rejects writing a new override", () => {
    expect(
      action.schema.safeParse({
        source: { kind: "inline-html", html },
        intent: {
          kind: "breakpoint-style",
          target: { selector: "#card" },
          maxWidthPx: 809,
          property: "top",
          value: "24px",
          operation: "set",
        },
      }).success,
    ).toBe(false);
  });

  it("deletes a layer at every width", async () => {
    const result = await action.run({
      source: { kind: "inline-html", html },
      intent: { kind: "deleteNode", target: { selector: "#card" } },
      includeContent: true,
    });

    expect(result.result.status).toBe("applied");
    expect(result.patchedContent).not.toContain('id="card"');
  });
});

describe("apply-visual-edit batched intent failure", () => {
  it("rebinds the surviving paragraph and rolls back a batch targeting the deleted one", async () => {
    const original = "<main><p>First</p><p>Second</p></main>";
    const source = {
      kind: "inline-html" as const,
      filename: "index.html",
      html: original,
    };
    const paragraphs = buildCodeLayerProjection(original, {
      source,
    }).nodes.filter((node) => node.tag === "p");
    const first = paragraphs.find((node) => node.textSnippet === "First");
    const second = paragraphs.find((node) => node.textSnippet === "Second");
    if (!first || !second)
      throw new Error("Missing paragraph in batch fixture");
    for (const [target, expected] of [
      [first, original],
      [second, "<main><p>Edited</p></main>"],
    ] as const) {
      const result = await action.run({
        source,
        intent: [
          { kind: "deleteNode", target: { nodeId: first.id } },
          {
            kind: "textContent",
            target: { nodeId: target.id, selector: target.selector },
            value: "Edited",
          },
        ],
        includeContent: true,
      });
      expect(result.result.status).toBe(
        target === first ? "conflict" : "applied",
      );
      expect(result.patchedContent).toBe(expected);
    }
  });
  it("returns a projection consistent with the rolled-back content when a later intent fails", async () => {
    const result = await action.run({
      source: { kind: "inline-html", html },
      intent: [
        {
          kind: "class",
          target: { selector: "#card" },
          operation: "add",
          className: "added-class",
        },
        {
          kind: "style",
          target: { selector: "#missing" },
          property: "color",
          value: "red",
        },
      ],
      includeContent: true,
    });

    expect(result.result.status).not.toBe("applied");
    expect(result.patchedContent).toBe(html);
    const cardNode = result.projection.nodes.find((node) =>
      node.selectors.includes("#card"),
    );
    expect(cardNode).toBeDefined();
    expect(cardNode?.classes).not.toContain("added-class");
  });
});
