// oracle-change(templates/design/app/pages/DesignEditor.selection.test.ts): split by module under test into selection-state, tool-state, editor-state, pending-edits, export-capture, history, overview-camera, code-layer-state and geometry-persistence helper test files; every test moved verbatim
// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";

import { buildCodeLayerProjection } from "../../../shared/code-layer";
import {
  buildActiveFileNodeIdSet,
  computeOverviewScreenPickSelectionIds,
  getOverviewEnterTarget,
  getOverviewScreenIdsFromLayerSelection,
  getSelectedScreenGeometryForInspector,
  getSelectedScreenIdsForEditorState,
  getSidebarCodeLayerSelectionState,
  isScreenRootElementInfo,
  resolveAvailableActiveFileId,
  resolveMarqueeAdditive,
  shouldClearBridgeSelectionOnEmptyMarquee,
  shouldEscapeToOverview,
  shouldIgnoreOverviewLayerCreationEcho,
  shouldLimitEditorChromeUntilContentReady,
  shouldMirrorSelectedElementToAgentChat,
} from "./selection-state";

describe("DesignEditor overview selection state", () => {
  it("uses the explicit overview screen selection while in overview", () => {
    expect(
      getSelectedScreenIdsForEditorState({
        activeFileId: "screen-active",
        overviewSelectedScreenIds: ["screen-a", "screen-b"],
        viewMode: "overview",
      }),
    ).toEqual(["screen-a", "screen-b"]);
  });

  it("falls back to the active screen in single-screen mode", () => {
    expect(
      getSelectedScreenIdsForEditorState({
        activeFileId: "screen-active",
        overviewSelectedScreenIds: ["screen-a", "screen-b"],
        viewMode: "single",
      }),
    ).toEqual(["screen-active"]);
  });

  it("replaces a deleted active file id with an available default", () => {
    expect(
      resolveAvailableActiveFileId({
        activeFileId: "screen-deleted",
        availableFileIds: ["screen-a", "screen-b"],
        defaultFileId: "screen-a",
      }),
    ).toBe("screen-a");
    expect(
      resolveAvailableActiveFileId({
        activeFileId: "screen-b",
        availableFileIds: ["screen-a", "screen-b"],
        defaultFileId: "screen-a",
      }),
    ).toBe("screen-b");
    expect(
      resolveAvailableActiveFileId({
        activeFileId: "screen-deleted",
        availableFileIds: [],
        defaultFileId: undefined,
      }),
    ).toBeNull();
  });
});

describe("DesignEditor selected screen inspector geometry", () => {
  const overviewScreens = [
    {
      id: "screen-a",
      filename: "index.html",
      title: "Home",
      width: 1280,
      height: 800,
    },
    {
      id: "screen-b",
      filename: "pricing.html",
      width: 390,
      height: 844,
    },
  ];

  it("uses persisted canvas frame geometry for the selected screen", () => {
    expect(
      getSelectedScreenGeometryForInspector({
        selectedInspectorElementCount: 0,
        selectedScreenIds: ["screen-a"],
        overviewScreens,
        canvasFrameGeometryById: {
          "screen-a": { x: 24, y: 48, width: 360, height: 225 },
        },
      }),
    ).toEqual({
      id: "screen-a",
      title: "Home",
      x: 24,
      y: 48,
      width: 360,
      height: 225,
      rotation: 0,
      heightMode: undefined,
      sizeConstraints: {
        width: { min: null, max: null },
        height: { min: null, max: null },
      },
    });
  });

  it("falls back to the rendered overview frame geometry when none is persisted", () => {
    expect(
      getSelectedScreenGeometryForInspector({
        selectedInspectorElementCount: 0,
        selectedScreenIds: ["screen-b"],
        overviewScreens,
        canvasFrameGeometryById: {},
      }),
    ).toMatchObject({
      id: "screen-b",
      title: "Pricing",
      x: 376,
      y: 0,
      width: 320,
      height: 693,
    });
  });

  it("does not replace DOM layer geometry while an element is selected", () => {
    expect(
      getSelectedScreenGeometryForInspector({
        selectedInspectorElementCount: 1,
        selectedScreenIds: ["screen-a"],
        overviewScreens,
        canvasFrameGeometryById: {
          "screen-a": { x: 24, y: 48, width: 360, height: 225 },
        },
      }),
    ).toBeNull();
  });
});

describe("DesignEditor agent chat selection context", () => {
  it("skips empty-state selections", () => {
    expect(
      shouldMirrorSelectedElementToAgentChat({
        tagName: "div",
        classes: [],
        computedStyles: {},
        boundingRect: { x: 0, y: 0, width: 320, height: 180 },
        textContent: "* Nothing here yet Add your first screen",
        isFlexChild: false,
        isFlexContainer: false,
      }),
    ).toBe(false);
  });

  it("keeps regular selected element context", () => {
    expect(
      shouldMirrorSelectedElementToAgentChat({
        tagName: "button",
        classes: ["primary"],
        computedStyles: {},
        boundingRect: { x: 0, y: 0, width: 120, height: 36 },
        textContent: "Start trial",
        isFlexChild: false,
        isFlexContainer: false,
      }),
    ).toBe(true);
  });
});

describe("DesignEditor overview layer selection", () => {
  it("ignores only the root echo after creating an overview layer", () => {
    const rootInfo = {
      tagName: "body",
      classes: [],
      computedStyles: {},
      boundingRect: { x: 0, y: 0, width: 320, height: 640 },
      isFlexChild: false,
      isFlexContainer: false,
    };
    const layerInfo = {
      ...rootInfo,
      tagName: "div",
    };

    expect(
      shouldIgnoreOverviewLayerCreationEcho({
        pendingLayerId: "new-rect",
        pendingScreenId: "board",
        screenId: "board",
        info: rootInfo,
        event: "select",
      }),
    ).toBe(true);
    expect(
      shouldIgnoreOverviewLayerCreationEcho({
        pendingLayerId: "new-rect",
        pendingScreenId: "board",
        screenId: "board",
        info: layerInfo,
        event: "select",
      }),
    ).toBe(false);

    expect(
      shouldIgnoreOverviewLayerCreationEcho({
        pendingLayerId: "selected-beta",
        pendingScreenId: "screen-a",
        screenId: "screen-a",
        info: {
          ...layerInfo,
          sourceId: "selected-beta",
        },
        event: "select",
      }),
    ).toBe(true);

    expect(
      shouldIgnoreOverviewLayerCreationEcho({
        pendingLayerId: "selected-beta",
        pendingScreenId: "screen-a",
        screenId: "screen-a",
        info: {
          ...layerInfo,
          sourceId: "real-canvas-click",
        },
        event: "select",
      }),
    ).toBe(false);

    expect(
      shouldIgnoreOverviewLayerCreationEcho({
        pendingLayerId: "projected-beta-id",
        pendingScreenId: "screen-a",
        screenId: "screen-a",
        info: {
          ...layerInfo,
          sourceId: "authored-beta-id",
        },
        resolvedLayerId: "projected-beta-id",
        event: "select",
      }),
    ).toBe(true);
  });

  it("allows normal element selection after the creation echo has cleared", () => {
    expect(
      shouldIgnoreOverviewLayerCreationEcho({
        pendingLayerId: null,
        pendingScreenId: null,
        screenId: "board",
        info: {
          tagName: "div",
          classes: [],
          computedStyles: {},
          boundingRect: { x: 0, y: 0, width: 100, height: 100 },
          isFlexChild: false,
          isFlexContainer: false,
        },
        event: "select",
      }),
    ).toBe(false);
  });

  it("extracts selected screen ids from file layer rows", () => {
    expect(
      getOverviewScreenIdsFromLayerSelection({
        fileIds: ["screen-a", "screen-b"],
        layerIds: ["screen-a", "screen-b"],
      }),
    ).toEqual(["screen-a", "screen-b"]);
  });

  it("supports code-prefixed screen row ids and keeps selection order", () => {
    expect(
      getOverviewScreenIdsFromLayerSelection({
        fileIds: ["screen-a", "screen-b"],
        layerIds: ["code:screen-b", "screen-a", "code:screen-b"],
      }),
    ).toEqual(["screen-b", "screen-a"]);
  });

  it("ignores nested element layer ids when syncing screen selection", () => {
    expect(
      getOverviewScreenIdsFromLayerSelection({
        fileIds: ["screen-a", "screen-b"],
        layerIds: ["hero-title", "element:runtime", "screen-b"],
      }),
    ).toEqual(["screen-b"]);
  });

  it("returns an empty overview selection when only nested layers remain selected", () => {
    expect(
      getOverviewScreenIdsFromLayerSelection({
        fileIds: ["screen-a", "screen-b"],
        layerIds: ["hero-title", "element:runtime"],
      }),
    ).toEqual([]);
  });
});

describe("DesignEditor overview enter target", () => {
  it("prefers the active file when it is part of the overview selection", () => {
    expect(
      getOverviewEnterTarget({
        activeFileId: "screen-b",
        overviewSelectedScreenIds: ["screen-a", "screen-b"],
      }),
    ).toBe("screen-b");
  });

  it("uses the most recently selected overview screen when active is outside the selection", () => {
    expect(
      getOverviewEnterTarget({
        activeFileId: "screen-active",
        overviewSelectedScreenIds: ["screen-a", "screen-b"],
      }),
    ).toBe("screen-b");
  });

  it("falls back to the active file when overview selection is empty", () => {
    expect(
      getOverviewEnterTarget({
        activeFileId: "screen-active",
        overviewSelectedScreenIds: [],
      }),
    ).toBe("screen-active");
  });
});

describe("DesignEditor sidebar code layer selection", () => {
  it("keeps the owning screen selected when selecting a nested layer in overview", () => {
    expect(
      getSidebarCodeLayerSelectionState({
        currentViewMode: "overview",
        ownerFileId: "screen-a",
        overviewSelectedScreenIds: ["previous-screen"],
        screenFileIds: ["screen-a", "screen-b"],
      }),
    ).toEqual({
      viewMode: "overview",
      overviewSelectedScreenIds: ["screen-a"],
    });
  });

  it("clears screen selection when selecting a board layer in overview", () => {
    expect(
      getSidebarCodeLayerSelectionState({
        currentViewMode: "overview",
        ownerFileId: "board-file",
        overviewSelectedScreenIds: ["screen-a"],
        screenFileIds: ["screen-a", "screen-b"],
      }),
    ).toEqual({
      viewMode: "overview",
      overviewSelectedScreenIds: [],
    });
  });

  it("returns sidebar code-layer selection to the editing canvas", () => {
    expect(
      getSidebarCodeLayerSelectionState({
        currentViewMode: "single",
        ownerFileId: "board-file",
        overviewSelectedScreenIds: ["screen-a"],
        screenFileIds: ["screen-a"],
      }),
    ).toEqual({
      viewMode: "overview",
      overviewSelectedScreenIds: [],
    });
  });
});

describe("DesignEditor screen root hover", () => {
  it("classifies document roots as screen hover instead of child-layer hover", () => {
    expect(
      isScreenRootElementInfo({
        tagName: "body",
        classes: [],
        computedStyles: {},
        boundingRect: { x: 0, y: 0, width: 320, height: 640 },
        isFlexChild: false,
        isFlexContainer: false,
      }),
    ).toBe(true);
    expect(
      isScreenRootElementInfo({
        tagName: "h1",
        classes: [],
        computedStyles: {},
        boundingRect: { x: 0, y: 0, width: 100, height: 40 },
        isFlexChild: false,
        isFlexContainer: false,
      }),
    ).toBe(false);
  });
});

describe("DesignEditor escape semantics", () => {
  it("returns to overview only from a plain single-screen move state", () => {
    expect(
      shouldEscapeToOverview({
        activeTool: "move",
        mode: "edit",
        pinMode: false,
        selectedElement: null,
        selectedLayerIds: [],
        viewMode: "single",
      }),
    ).toBe(true);
  });

  it("stays in direct edit when a nested element is selected", () => {
    expect(
      shouldEscapeToOverview({
        activeTool: "move",
        mode: "edit",
        pinMode: false,
        selectedElement: {
          tagName: "div",
          selector: "[data-agent-native-node-id='hero']",
          classes: [],
          computedStyles: {},
          boundingRect: { x: 0, y: 0, width: 10, height: 10 },
          isFlexChild: false,
          isFlexContainer: false,
        },
        selectedLayerIds: [],
        viewMode: "single",
      }),
    ).toBe(false);
  });

  it("stays in direct edit while another tool or mode is active", () => {
    expect(
      shouldEscapeToOverview({
        activeTool: "pen",
        mode: "edit",
        pinMode: false,
        selectedElement: null,
        selectedLayerIds: [],
        viewMode: "single",
      }),
    ).toBe(false);
    expect(
      shouldEscapeToOverview({
        activeTool: "move",
        mode: "comment",
        pinMode: false,
        selectedElement: null,
        selectedLayerIds: [],
        viewMode: "single",
      }),
    ).toBe(false);
  });
});

describe("DesignEditor initial generation chrome", () => {
  it("limits editor chrome until generated content is ready", () => {
    expect(
      shouldLimitEditorChromeUntilContentReady({
        fileCount: 0,
        hasActiveCanvasContent: false,
        generating: true,
        pendingGenerationActive: false,
      }),
    ).toBe(true);
    expect(
      shouldLimitEditorChromeUntilContentReady({
        fileCount: 0,
        hasActiveCanvasContent: false,
        generating: false,
        pendingGenerationActive: false,
      }),
    ).toBe(false);
    expect(
      shouldLimitEditorChromeUntilContentReady({
        fileCount: 0,
        hasActiveCanvasContent: false,
        generating: false,
        pendingGenerationActive: true,
      }),
    ).toBe(true);
    expect(
      shouldLimitEditorChromeUntilContentReady({
        fileCount: 1,
        hasActiveCanvasContent: false,
        generating: false,
        pendingGenerationActive: true,
      }),
    ).toBe(true);
    expect(
      shouldLimitEditorChromeUntilContentReady({
        fileCount: 1,
        hasActiveCanvasContent: true,
        generating: true,
        pendingGenerationActive: true,
      }),
    ).toBe(false);
  });
});

describe("buildActiveFileNodeIdSet (group/ungroup stale-id filter)", () => {
  it("includes both projection ids and data-agent-native-node-id attr values", () => {
    const html = `<!DOCTYPE html><html><body>
      <div data-agent-native-node-id="node-a">A</div>
      <div data-agent-native-node-id="node-b">B</div>
    </body></html>`;
    const projection = buildCodeLayerProjection(html);
    const idSet = buildActiveFileNodeIdSet(projection);

    for (const n of projection.nodes) {
      expect(idSet.has(n.id)).toBe(true);
    }
    expect(idSet.has("node-a")).toBe(true);
    expect(idSet.has("node-b")).toBe(true);
  });

  it("excludes ids that belong to nodes outside the active file", () => {
    const activeHtml = `<!DOCTYPE html><html><body>
      <div data-agent-native-node-id="active-node-1">A</div>
      <div data-agent-native-node-id="active-node-2">B</div>
    </body></html>`;
    const activeProjection = buildCodeLayerProjection(activeHtml);
    const activeNodeIdSet = buildActiveFileNodeIdSet(activeProjection);

    expect(activeNodeIdSet.has("other-file-node")).toBe(false);

    const files = [{ id: "file-a" }, { id: "file-b" }];
    const fileIds = new Set(files.map((f) => f.id));
    const allLayerIds = [
      "active-node-1",
      "active-node-2",
      "other-file-node", // stale id from non-active file
      "file-a", // file-row id — should be excluded by fileIds filter
    ];

    const filteredNodeIds = allLayerIds.filter(
      (id) =>
        !id.startsWith("__") && !fileIds.has(id) && activeNodeIdSet.has(id),
    );

    expect(filteredNodeIds).toEqual(["active-node-1", "active-node-2"]);
  });

  it("handles nodes without data-agent-native-node-id (only projection id exposed)", () => {
    const html = `<!DOCTYPE html><html><body>
      <div class="plain">No node id attr</div>
    </body></html>`;
    const projection = buildCodeLayerProjection(html);
    const idSet = buildActiveFileNodeIdSet(projection);

    expect(idSet.size).toBeGreaterThan(0);
    for (const n of projection.nodes) {
      expect(idSet.has(n.id)).toBe(true);
    }
  });
});

describe("shouldClearBridgeSelectionOnEmptyMarquee", () => {
  it("clears when an empty-space click resolves to zero elements", () => {
    expect(
      shouldClearBridgeSelectionOnEmptyMarquee({
        resolvedCount: 0,
        additive: false,
      }),
    ).toBe(true);
  });

  it("does not clear when the click hit an element", () => {
    expect(
      shouldClearBridgeSelectionOnEmptyMarquee({
        resolvedCount: 1,
        additive: false,
      }),
    ).toBe(false);
  });

  it("does not clear a multi-hit marquee resolution", () => {
    expect(
      shouldClearBridgeSelectionOnEmptyMarquee({
        resolvedCount: 3,
        additive: false,
      }),
    ).toBe(false);
  });

  it("does not clear an additive (shift-click) empty-space click", () => {
    expect(
      shouldClearBridgeSelectionOnEmptyMarquee({
        resolvedCount: 0,
        additive: true,
      }),
    ).toBe(false);
  });
});

describe("resolveMarqueeAdditive", () => {
  it("is additive on shift", () => {
    expect(resolveMarqueeAdditive({ shiftKey: true })).toBe(true);
  });

  it("is additive on an explicit additive/range intent", () => {
    expect(resolveMarqueeAdditive({ additive: true })).toBe(true);
    expect(resolveMarqueeAdditive({ range: true })).toBe(true);
  });

  it("is NOT additive on Cmd or Ctrl alone", () => {
    expect(resolveMarqueeAdditive({ metaKey: true })).toBe(false);
    expect(resolveMarqueeAdditive({ ctrlKey: true })).toBe(false);
  });

  it("is not additive with no intent at all", () => {
    expect(resolveMarqueeAdditive(undefined)).toBe(false);
  });
});

describe("computeOverviewScreenPickSelectionIds", () => {
  it("replaces the selection with the singleton pick when shift is not held", () => {
    expect(
      computeOverviewScreenPickSelectionIds({
        pickedId: "screen-b",
        shiftKeyHeld: false,
        currentSelectedLayerIds: ["screen-a"],
      }),
    ).toEqual(["screen-b"]);
  });

  it("does not clobber a multi-screen selection on a shift-click ADD", () => {
    expect(
      computeOverviewScreenPickSelectionIds({
        pickedId: "screen-b",
        shiftKeyHeld: true,
        currentSelectedLayerIds: ["screen-a"],
      }),
    ).toEqual(["screen-a"]);
  });

  it("does not clobber the remaining selection on a shift-click REMOVE", () => {
    expect(
      computeOverviewScreenPickSelectionIds({
        pickedId: "screen-c",
        shiftKeyHeld: true,
        currentSelectedLayerIds: ["screen-a", "screen-b", "screen-c"],
      }),
    ).toEqual(["screen-a", "screen-b", "screen-c"]);
  });
});
