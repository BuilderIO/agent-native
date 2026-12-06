// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";

import { buildCodeLayerProjection } from "../../../shared/code-layer";
import { findMovedCodeLayerNodeInProjection } from "./code-layer-state";
import {
  applyRelativeDeltaToStyleValue,
  getDesignEditorShareUrl,
  getDesignEditorStateUrlSearch,
  getFreshActiveFileContent,
  getFreshScreenContent,
  getLayerMoveIterationOrder,
  getLayerMoveSourceContent,
  getLocalhostRouteSourceFile,
  shouldReplacePreviewAfterVisualStyleCommit,
  shouldSkipVisualStyleCommitForPreview,
} from "./editor-state";
import {
  getOverviewScreenRuntimeReplacementKey,
  shouldIncludeScreenRenameContentOverride,
  shouldUseOverviewRuntimeReplacement,
} from "./selection-state";

function must<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("expected a value");
  return value;
}

describe("DesignEditor visual style preview replacement", () => {
  it("skips runtime document replacement for iframe-origin style commits", () => {
    expect(
      shouldReplacePreviewAfterVisualStyleCommit({
        runtimeApplied: true,
        runtimeStyleApplied: false,
      }),
    ).toBe(false);
  });

  it("replaces the runtime document for inspector-origin style commits when no runtime bridge handled it", () => {
    expect(
      shouldReplacePreviewAfterVisualStyleCommit({
        runtimeApplied: false,
        runtimeStyleApplied: false,
      }),
    ).toBe(true);
  });

  it("skips runtime document replacement when a runtime bridge already applied inspector styles", () => {
    expect(
      shouldReplacePreviewAfterVisualStyleCommit({
        runtimeApplied: false,
        runtimeStyleApplied: true,
      }),
    ).toBe(false);
  });
});

describe("DesignEditor PF12 scrub/color-drag preview throttling", () => {
  it("skips the expensive source commit for a mid-gesture preview tick on a single selection", () => {
    expect(
      shouldSkipVisualStyleCommitForPreview({
        phase: "preview",
        selectedLayerCount: 1,
      }),
    ).toBe(true);
  });

  it("skips the expensive source commit for a preview tick with no selection (page-level edits)", () => {
    expect(
      shouldSkipVisualStyleCommitForPreview({
        phase: "preview",
        selectedLayerCount: 0,
      }),
    ).toBe(true);
  });

  it("runs the full commit for the gesture's authoritative commit phase", () => {
    expect(
      shouldSkipVisualStyleCommitForPreview({
        phase: "commit",
        selectedLayerCount: 1,
      }),
    ).toBe(false);
  });

  it("runs the full commit when no phase is provided (keyboard/agent edits keep prior behavior)", () => {
    expect(
      shouldSkipVisualStyleCommitForPreview({
        selectedLayerCount: 1,
      }),
    ).toBe(false);
  });

  it("never skips the commit for a multi-layer selection, even mid-gesture", () => {
    expect(
      shouldSkipVisualStyleCommitForPreview({
        phase: "preview",
        selectedLayerCount: 2,
      }),
    ).toBe(false);
  });
});

describe("DesignEditor share URLs", () => {
  it("keeps the app base path when building editor share links", () => {
    expect(
      getDesignEditorShareUrl(
        "design-123",
        "https://builder.example",
        "/workspace",
      ),
    ).toBe("https://builder.example/workspace/design/design-123");
  });

  it("builds root-mounted editor share links without a base path", () => {
    expect(
      getDesignEditorShareUrl("design-123", "https://builder.example"),
    ).toBe("https://builder.example/design/design-123");
  });
});

describe("DesignEditor URL state", () => {
  it("serializes focused screen and selection state while preserving unrelated params", () => {
    expect(
      getDesignEditorStateUrlSearch({
        currentSearch: "?design_host=builder&view=overview&fileId=old",
        viewMode: "single",
        screenId: "screen-123",
        selectionId: "node-456",
        zoom: 100,
        mode: "interact",
      }),
    ).toBe(
      "?design_host=builder&editorView=single&screen=screen-123&selection=node-456&zoom=100&mode=interact",
    );
  });

  it("drops a conflicting legacy view when serializing the canonical editor view", () => {
    expect(
      getDesignEditorStateUrlSearch({
        currentSearch: "?editorView=overview&view=single&screen=old",
        viewMode: "overview",
        screenId: "screen-123",
      }),
    ).toBe("?editorView=overview&screen=screen-123");
  });

  it("removes stale selection aliases when no element is selected", () => {
    expect(
      getDesignEditorStateUrlSearch({
        currentSearch:
          "?view=single&screen=screen-123&selection=node-456&filename=old.html&zoom=125.555",
        viewMode: "overview",
        screenId: "screen-123",
        selectionId: null,
        zoom: 33.3333,
      }),
    ).toBe("?editorView=overview&screen=screen-123&zoom=33.33");
  });

  it("drops stale Code panel state from the editor URL", () => {
    expect(
      getDesignEditorStateUrlSearch({
        currentSearch:
          "?view=single&panel=code&fileId=old-file&filename=old.tsx",
        viewMode: "single",
        screenId: "screen-123",
      }),
    ).toBe("?editorView=single&screen=screen-123&mode=interact");
  });

  it("tracks the live non-default tool and removes a stale tool after returning to move", () => {
    expect(
      getDesignEditorStateUrlSearch({
        currentSearch: "?view=single&screen=screen-123&tool=comment",
        viewMode: "single",
        screenId: "screen-123",
        tool: "pen",
      }),
    ).toBe("?editorView=single&screen=screen-123&tool=pen&mode=interact");

    expect(
      getDesignEditorStateUrlSearch({
        currentSearch: "?view=single&screen=screen-123&tool=pen",
        viewMode: "single",
        screenId: "screen-123",
        tool: "move",
      }),
    ).toBe("?editorView=single&screen=screen-123&mode=interact");
  });

  it("removes stale Interact mode after returning to the overview", () => {
    expect(
      getDesignEditorStateUrlSearch({
        currentSearch: "?view=single&screen=screen-123&mode=interact&zoom=100",
        viewMode: "overview",
        screenId: "screen-123",
        mode: "edit",
        zoom: 100,
      }),
    ).toBe("?editorView=overview&screen=screen-123&zoom=100");
  });
});

describe("DesignEditor localhost route source", () => {
  it("prefers explicit route metadata sourceFile for local handoff", () => {
    expect(
      getLocalhostRouteSourceFile({
        sourceFile: "app/routes/home.tsx",
        source: '{"file":"legacy.tsx"}',
      }),
    ).toBe("app/routes/home.tsx");
  });

  it("falls back to legacy source metadata shapes", () => {
    expect(
      getLocalhostRouteSourceFile({
        source: '{"file":"app/routes/settings.tsx"}',
      }),
    ).toBe("app/routes/settings.tsx");
    expect(
      getLocalhostRouteSourceFile({ source: "app/routes/plain.tsx" }),
    ).toBe("app/routes/plain.tsx");
  });
});

describe("DesignEditor layer move source snapshots", () => {
  it("prefers the latest local active content snapshot during rapid edits", () => {
    expect(
      getFreshActiveFileContent({
        activeContent: "stale react content",
        pendingContent: "fresh pending source publication",
        latestContent: "stale active-file ref",
        lastLocalContent: "older local content",
      }),
    ).toBe("fresh pending source publication");

    expect(
      getFreshActiveFileContent({
        activeContent: "stale react content",
        latestContent: null,
        lastLocalContent: "fresh local content",
      }),
    ).toBe("fresh local content");

    expect(
      getFreshActiveFileContent({
        activeContent: "stale react content",
        latestContent: "remote or local latest content",
        lastLocalContent: "older local content",
      }),
    ).toBe("remote or local latest content");

    expect(
      getFreshActiveFileContent({
        activeContent: "current react content",
        latestContent: null,
        lastLocalContent: null,
      }),
    ).toBe("current react content");
  });

  it("uses the progressive source snapshot before active file content", () => {
    expect(
      getLayerMoveSourceContent({
        sourceFileId: "active",
        activeFileId: "active",
        activeContent: "original active",
        sourceFileContent: "stale file",
        sourceContentMap: new Map([["active", "after first move"]]),
      }),
    ).toBe("after first move");
  });

  it("falls back to active content or source file content for first move", () => {
    expect(
      getLayerMoveSourceContent({
        sourceFileId: "active",
        activeFileId: "active",
        activeContent: "original active",
        sourceFileContent: "stale file",
        sourceContentMap: new Map(),
      }),
    ).toBe("original active");
    expect(
      getLayerMoveSourceContent({
        sourceFileId: "other",
        activeFileId: "active",
        activeContent: "original active",
        sourceFileContent: "other file",
        sourceContentMap: new Map(),
      }),
    ).toBe("other file");
  });

  // oracle-change: removed the tree-order sort and undo priority order tests with their exports, which no production code called
  it("iterates after-drops in reverse so same-anchor inserts keep tree order", () => {
    expect(getLayerMoveIterationOrder(["a", "b", "c"], "after")).toEqual([
      "c",
      "b",
      "a",
    ]);

    expect(getLayerMoveIterationOrder(["a", "b", "c"], "before")).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(getLayerMoveIterationOrder(["a", "b", "c"], "inside")).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("resolves cross-file moved nodes by remapped destination ids first", () => {
    const previousProjection = buildCodeLayerProjection(
      `<main><section data-agent-native-node-id="shared">Card</section></main>`,
    );
    const nextProjection = buildCodeLayerProjection(
      `<main><section data-agent-native-node-id="moved-shared">Card</section></main>`,
    );
    const previousNode = previousProjection.nodes.find(
      (node) => node.dataAttributes["data-agent-native-node-id"] === "shared",
    );

    expect(previousNode).toBeTruthy();
    expect(
      findMovedCodeLayerNodeInProjection(
        nextProjection,
        must(previousNode),
        "moved-shared",
      )?.dataAttributes["data-agent-native-node-id"],
    ).toBe("moved-shared");
  });

  it("uses the fresh active snapshot when resolving overview screen content", () => {
    const fileContentById = new Map([
      ["active", "stale persisted active"],
      ["other", "other screen content"],
    ]);

    expect(
      getFreshScreenContent({
        screenId: "active",
        activeFileId: "active",
        freshActiveContent: "fresh active content",
        fileContentById,
      }),
    ).toBe("fresh active content");

    expect(
      getFreshScreenContent({
        screenId: "other",
        activeFileId: "active",
        freshActiveContent: "fresh active content",
        fileContentById,
      }),
    ).toBe("other screen content");
  });

  it("changes the overview runtime replacement key when same-screen content changes", () => {
    const before = getOverviewScreenRuntimeReplacementKey({
      screenId: "active",
      updatedAt: "2026-07-01T23:00:00.000Z",
      content: "Desktop · QA smoke",
    });
    const after = getOverviewScreenRuntimeReplacementKey({
      screenId: "active",
      updatedAt: "2026-07-01T23:00:00.000Z",
      content: "Desktop · QA verified",
    });

    expect(after).not.toBe(before);
  });

  it("changes the overview runtime replacement key when the saved version changes", () => {
    const before = getOverviewScreenRuntimeReplacementKey({
      screenId: "active",
      updatedAt: "2026-07-01T23:00:00.000Z",
      content: "same content",
    });
    const after = getOverviewScreenRuntimeReplacementKey({
      screenId: "active",
      updatedAt: "2026-07-01T23:01:00.000Z",
      content: "same content",
    });

    expect(after).not.toBe(before);
  });

  it("uses overview runtime replacement only for inline screens without external snapshots", () => {
    expect(
      shouldUseOverviewRuntimeReplacement({
        sourceType: "inline",
        externalSnapshotHtml: null,
      }),
    ).toBe(true);
    expect(
      shouldUseOverviewRuntimeReplacement({
        sourceType: "inline",
        externalSnapshotHtml: "<html>snapshot</html>",
      }),
    ).toBe(false);
    expect(
      shouldUseOverviewRuntimeReplacement({
        sourceType: "localhost",
        externalSnapshotHtml: "<html>snapshot</html>",
      }),
    ).toBe(false);
    expect(
      shouldUseOverviewRuntimeReplacement({
        sourceType: "fusion",
        externalSnapshotHtml: "<html>snapshot</html>",
      }),
    ).toBe(false);
  });

  it("never sends localhost or fusion preview HTML as a screen-rename content override", () => {
    const shared = {
      fileType: "html",
      persistedContent: "http://127.0.0.1:4173/settings",
      freshContent: "<html><body>Rendered local app</body></html>",
    };
    expect(
      shouldIncludeScreenRenameContentOverride({
        ...shared,
        sourceType: "localhost",
      }),
    ).toBe(false);
    expect(
      shouldIncludeScreenRenameContentOverride({
        ...shared,
        sourceType: "fusion",
      }),
    ).toBe(false);
    expect(
      shouldIncludeScreenRenameContentOverride({
        ...shared,
        persistedContent: "<html><body>Saved</body></html>",
        sourceType: "inline",
      }),
    ).toBe(true);
  });

  it("does not use a stale active snapshot for a different active file", () => {
    const fileContentById = new Map([
      ["screen", "screen content"],
      ["board", "board content"],
    ]);

    expect(
      getFreshScreenContent({
        screenId: "screen",
        activeFileId: "screen",
        freshActiveContentFileId: "board",
        freshActiveContent: "stale board content",
        fileContentById,
      }),
    ).toBe("screen content");
  });
});

describe("applyRelativeDeltaToStyleValue", () => {
  it("applies a positive delta to a px value, preserving the unit", () => {
    expect(applyRelativeDeltaToStyleValue("12px", 4)).toBe("16px");
  });

  it("applies a negative delta to a deg value", () => {
    expect(applyRelativeDeltaToStyleValue("45deg", -10)).toBe("35deg");
  });

  it("applies a delta to a unitless value (e.g. opacity/line-height)", () => {
    expect(applyRelativeDeltaToStyleValue("0.5", 0.25)).toBe("0.75");
  });

  it("preserves each value's own unit rather than assuming a shared one", () => {
    expect(applyRelativeDeltaToStyleValue("100%", 10)).toBe("110%");
  });

  it("returns null for a non-numeric keyword value", () => {
    expect(applyRelativeDeltaToStyleValue("auto", 5)).toBeNull();
    expect(applyRelativeDeltaToStyleValue("none", 5)).toBeNull();
  });

  it("returns null for undefined input", () => {
    expect(applyRelativeDeltaToStyleValue(undefined, 5)).toBeNull();
  });

  it("collapses floating point noise from repeated addition", () => {
    const result = applyRelativeDeltaToStyleValue("0.1px", 0.2);
    expect(result).toBe("0.3px");
  });

  it("handles negative current values", () => {
    expect(applyRelativeDeltaToStyleValue("-10px", 5)).toBe("-5px");
  });
});
