import { buildCodeLayerProjection } from "@shared/code-layer";
import { describe, expect, it, vi } from "vitest";

import type { CanvasLayerMarqueeSelection } from "@/components/design/multi-screen/types";
import type { ElementInfo } from "@/components/design/types";

import {
  runLayerMarqueeSelectionChange,
  type LayerMarqueeSelectionChangeArgs,
} from "./layer-marquee-selection-change";

function elementInfo(sourceId: string, tagName: string): ElementInfo {
  return {
    tagName,
    sourceId,
    selector: `[data-agent-native-node-id="${sourceId}"]`,
    classes: [],
    computedStyles: {},
    boundingRect: { x: 0, y: 0, width: 40, height: 30 },
    isFlexChild: false,
    isFlexContainer: false,
  };
}

function runMarqueeSelection(
  selection: CanvasLayerMarqueeSelection[],
  metaKey: boolean,
  html = '<main data-agent-native-node-id="card"><section data-agent-native-node-id="kid-a">Kid A</section><section data-agent-native-node-id="kid-b">Kid B</section></main>',
) {
  const marquee = marqueeHarness([], html);
  runLayerMarqueeSelectionChange(marquee.args, selection, {
    source: "marquee",
    final: true,
    metaKey,
    ctrlKey: false,
    shiftKey: false,
    additive: false,
  });

  const calls = vi.mocked(marquee.args.setSelectedElement).mock.calls;
  return {
    projection: marquee.projection,
    selectedLayerIds: marquee.selectedLayerIds(),
    selectedElement: calls[calls.length - 1]?.[0],
  };
}

function marqueeHarness(
  initialIds: string[] = [],
  html = '<main data-agent-native-node-id="card"><section data-agent-native-node-id="kid-a">Kid A</section><section data-agent-native-node-id="kid-b">Kid B</section></main><aside data-agent-native-node-id="aside">Aside</aside>',
) {
  const projection = buildCodeLayerProjection(html, {
    source: {
      kind: "design-file",
      fileId: "screen-a",
      filename: "screen-a.html",
    },
  });
  const idFor = (sourceId: string) => {
    const node = projection.nodes.find(
      (node) => node.dataAttributes["data-agent-native-node-id"] === sourceId,
    );
    if (!node) throw new Error(`Missing fixture layer ${sourceId}`);
    return node.id;
  };
  let selectedLayerIds = initialIds.map(idFor);
  const setSelectedLayerIdsState = vi.fn<
    LayerMarqueeSelectionChangeArgs["setSelectedLayerIdsState"]
  >((update) => {
    selectedLayerIds =
      typeof update === "function" ? update(selectedLayerIds) : update;
  });
  const args: LayerMarqueeSelectionChangeArgs = {
    clearPendingOverviewLayerSelectionTimer: vi.fn(),
    getCodeLayerProjectionForScreen: vi.fn(() => projection),
    hasActiveSelectionRef: { current: false },
    lastMarqueeSelectionSignatureRef: { current: null },
    pendingOverviewLayerSelectionRef: { current: null },
    pendingOverviewScreenSelectionRef: { current: null },
    setActiveFileId: vi.fn(),
    setActiveTool: vi.fn(),
    setCreatedOverviewLayerSelection: vi.fn(),
    setMode: vi.fn(),
    setOverviewClearSelectionRequest: vi.fn(),
    setOverviewSelectedScreenIds: vi.fn(),
    setSelectedElement: vi.fn(),
    setSelectedLayerIdsState,
    viewModeRef: { current: "overview" },
  };

  return { args, idFor, projection, selectedLayerIds: () => selectedLayerIds };
}

describe("runLayerMarqueeSelectionChange", () => {
  it("resolves geometry-only hits with source styles and requests live measurement", () => {
    const info = {
      tagName: "section",
      sourceId: "kid-a",
      boundingRect: { x: 12, y: 18, width: 90, height: 30 },
    } as ElementInfo;
    const result = runMarqueeSelection(
      [{ screenId: "screen-a", info }],
      false,
      '<main><section data-agent-native-node-id="kid-a" style="width: 50%; color: red">Kid A</section></main>',
    );

    expect(result.selectedElement).toMatchObject({
      sourceId: "kid-a",
      boundingRect: { x: 12, y: 18, width: 90, height: 30 },
      computedStyles: { width: "50%", color: "red" },
      needsLiveMeasurement: true,
    });
  });

  it("uses source styles for an explicitly lightweight marquee hit", () => {
    const info = {
      ...elementInfo("kid-a", "section"),
      needsLiveMeasurement: true,
    };
    const result = runMarqueeSelection(
      [{ screenId: "screen-a", info }],
      false,
      '<main><section data-agent-native-node-id="kid-a" style="width: 50%">Kid A</section></main>',
    );
    expect(result.selectedElement).toMatchObject({
      computedStyles: { width: "50%" },
      needsLiveMeasurement: true,
    });
  });

  it("uses source styles instead of accepting malformed live styles on a hit", () => {
    const info = {
      ...elementInfo("kid-a", "section"),
      computedStyles: { width: 42 },
    } as unknown as ElementInfo;
    const result = runMarqueeSelection(
      [{ screenId: "screen-a", info }],
      false,
      '<main><section data-agent-native-node-id="kid-a" style="width: 50%">Kid A</section></main>',
    );
    expect(result.selectedElement).toMatchObject({
      computedStyles: { width: "50%" },
      needsLiveMeasurement: true,
    });
  });

  it("preserves live computed styles for a full marquee hit", () => {
    const info = elementInfo("kid-a", "section");
    info.computedStyles = { width: "90px", color: "blue" };
    const result = runMarqueeSelection(
      [{ screenId: "screen-a", info }],
      false,
      '<main><section data-agent-native-node-id="kid-a" style="width: 50%; color: red">Kid A</section></main>',
    );
    expect(result.selectedElement).toMatchObject({
      computedStyles: { width: "90px", color: "blue" },
    });
  });
  it("keeps only the starting selection and current hits as a Shift marquee shrinks", () => {
    const { args, idFor, selectedLayerIds } = marqueeHarness(["aside"]);
    const startingElement = elementInfo("aside", "aside");
    const startingSelection = {
      activeFileId: "screen-a",
      selectedElement: startingElement,
      selectedLayerIds: selectedLayerIds(),
    };
    const select = (hitIds: string[], final = false) =>
      runLayerMarqueeSelectionChange(
        args,
        hitIds.map((id) => ({
          screenId: "screen-a",
          info: elementInfo(id, "section"),
        })),
        { source: "marquee", shiftKey: true, additive: true, final },
        startingSelection,
      );

    select(["kid-a", "kid-b"]);
    expect(selectedLayerIds()).toEqual(["aside", "kid-a", "kid-b"].map(idFor));
    select(["kid-a"]);
    expect(selectedLayerIds()).toEqual(["aside", "kid-a"].map(idFor));
    select([], true);
    expect(selectedLayerIds()).toEqual([idFor("aside")]);
    expect(args.setSelectedElement).toHaveBeenLastCalledWith(startingElement);
  });

  it("replaces an intermediate ancestor hit during a Cmd deep marquee", () => {
    const projection = buildCodeLayerProjection(
      '<main data-agent-native-node-id="card"><section data-agent-native-node-id="kid-a">Kid A</section><section data-agent-native-node-id="kid-b">Kid B</section></main>',
      {
        source: {
          kind: "design-file",
          fileId: "screen-a",
          filename: "screen-a.html",
        },
      },
    );
    let selectedLayerIds: string[] = [];
    const args: LayerMarqueeSelectionChangeArgs = {
      clearPendingOverviewLayerSelectionTimer: vi.fn(),
      getCodeLayerProjectionForScreen: vi.fn(() => projection),
      hasActiveSelectionRef: { current: false },
      lastMarqueeSelectionSignatureRef: { current: null },
      pendingOverviewLayerSelectionRef: { current: null },
      pendingOverviewScreenSelectionRef: { current: null },
      setActiveFileId: vi.fn(),
      setActiveTool: vi.fn(),
      setCreatedOverviewLayerSelection: vi.fn(),
      setMode: vi.fn(),
      setOverviewClearSelectionRequest: vi.fn(),
      setOverviewSelectedScreenIds: vi.fn(),
      setSelectedElement: vi.fn(),
      setSelectedLayerIdsState: (update) => {
        selectedLayerIds =
          typeof update === "function" ? update(selectedLayerIds) : update;
      },
      viewModeRef: { current: "overview" },
    };
    const card = elementInfo("card", "main");
    const kidA = elementInfo("kid-a", "section");
    const kidB = elementInfo("kid-b", "section");
    const bridgeIntent = {
      source: "marquee" as const,
      additive: true,
      metaKey: true,
      ctrlKey: false,
      shiftKey: false,
      final: false,
    };

    runLayerMarqueeSelectionChange(
      args,
      [{ screenId: "screen-a", info: card }],
      bridgeIntent,
    );
    expect(args.setSelectedElement).not.toHaveBeenCalled();
    runLayerMarqueeSelectionChange(
      args,
      [
        { screenId: "screen-a", info: card },
        { screenId: "screen-a", info: kidA },
        { screenId: "screen-a", info: kidB },
      ],
      { ...bridgeIntent, final: true },
    );

    const expectedIds = projection.nodes
      .filter((node) =>
        ["kid-a", "kid-b"].includes(
          node.dataAttributes["data-agent-native-node-id"],
        ),
      )
      .map((node) => node.id);
    expect(new Set(selectedLayerIds)).toEqual(new Set(expectedIds));
  });

  it("deep-selects intersected descendants without also selecting their hit ancestor", () => {
    const result = runMarqueeSelection(
      [
        { screenId: "screen-a", info: elementInfo("card", "main") },
        { screenId: "screen-a", info: elementInfo("kid-a", "section") },
        { screenId: "screen-a", info: elementInfo("kid-b", "section") },
      ],
      true,
    );

    const expectedIds = result.projection.nodes
      .filter((node) =>
        ["kid-a", "kid-b"].includes(
          node.dataAttributes["data-agent-native-node-id"],
        ),
      )
      .map((node) => node.id);
    expect(result.selectedLayerIds).toEqual(expectedIds);
  });

  it("retains a hit container when no hit descendant is selected", () => {
    const result = runMarqueeSelection(
      [{ screenId: "screen-a", info: elementInfo("card", "main") }],
      true,
    );
    const expectedCardId = result.projection.nodes.find(
      (node) => node.dataAttributes["data-agent-native-node-id"] === "card",
    )?.id;

    expect(expectedCardId).toBeDefined();
    expect(result.selectedLayerIds).toEqual([expectedCardId]);
  });

  it("retains overlapping sibling hits in a deep marquee", () => {
    const result = runMarqueeSelection(
      [
        { screenId: "screen-a", info: elementInfo("kid-a", "section") },
        { screenId: "screen-a", info: elementInfo("kid-b", "section") },
      ],
      true,
    );
    const expectedIds = result.projection.nodes
      .filter((node) =>
        ["kid-a", "kid-b"].includes(
          node.dataAttributes["data-agent-native-node-id"],
        ),
      )
      .map((node) => node.id);

    expect(result.selectedLayerIds).toEqual(expectedIds);
  });

  it("does not change ordinary marquee hits", () => {
    const result = runMarqueeSelection(
      [
        { screenId: "screen-a", info: elementInfo("card", "main") },
        { screenId: "screen-a", info: elementInfo("kid-a", "section") },
      ],
      false,
    );
    const expectedIds = result.projection.nodes
      .filter((node) =>
        ["card", "kid-a"].includes(
          node.dataAttributes["data-agent-native-node-id"],
        ),
      )
      .map((node) => node.id);

    expect(result.selectedLayerIds).toEqual(expectedIds);
  });
});
