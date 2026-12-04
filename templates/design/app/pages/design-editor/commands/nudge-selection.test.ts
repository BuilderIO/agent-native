import { applyVisualEdit, buildCodeLayerProjection } from "@shared/code-layer";
import { describe, expect, it, vi } from "vitest";

import type { ElementInfo } from "@/components/design/types";

import { elementInfoFromCodeLayerNode } from "../code-layer-state";
import {
  resolveNudgeTarget,
  runNudgeSelection,
  type NudgeSelectionArgs,
} from "./nudge-selection";

const element = (left: string): ElementInfo =>
  ({
    selector: "[data-agent-native-node-id=box]",
    computedStyles: { left },
  }) as unknown as ElementInfo;

describe("resolveNudgeTarget", () => {
  it("prefers the post-drag rendered measurement over stale selection", () => {
    const stale = element("30px");
    const rendered = element("230px");
    const target = {
      fileId: "screen-a",
      layerId: "box",
      elementInfo: stale,
      node: { id: "box" },
    } as any;

    expect(
      resolveNudgeTarget(
        stale,
        [target],
        new Map([["screen-a:box", rendered]]),
      ),
    ).toBe(rendered);
  });

  it("uses the focused layer when multiple layers are selected", () => {
    const focused = element("30px");
    focused.sourceLayerIdentity = { screenId: "screen-a", nodeId: "focused" };
    const first = {
      fileId: "screen-a",
      layerId: "first",
      elementInfo: element("10px"),
      node: { id: "first" },
    } as any;
    const second = {
      fileId: "screen-a",
      layerId: "focused",
      elementInfo: focused,
      node: { id: "different-node-id" },
    } as any;
    const rendered = element("230px");

    expect(
      resolveNudgeTarget(
        focused,
        [first, second],
        new Map([["screen-a:focused", rendered]]),
      ),
    ).toBe(rendered);
  });
});

describe("runNudgeSelection — consecutive nudges", () => {
  const setup = ({ top = "50px", stretched = false } = {}) => {
    let content = `<div data-agent-native-node-id="box" style="position:absolute;left:100px;top:${top};${stretched ? "right:200px" : "width:80px"}"></div>`;
    const source = { kind: "design-file" as const, fileId: "screen-a" };
    const authoredStyle = () => {
      const box = buildCodeLayerProjection(content, { source }).nodes.find(
        (node) => node.dataAttributes["data-agent-native-node-id"] === "box",
      );
      if (!box) throw new Error("Missing nudge fixture layer");
      return box.style;
    };
    const commits: Array<Record<string, string>> = [];
    const stale = {
      selector: "[data-agent-native-node-id=box]",
      sourceId: "box",
      tagName: "div",
      classes: [],
      computedStyles: { position: "absolute", left: "100px", top: "50px" },
    } as unknown as ElementInfo;
    const args = {
      activeFile: { id: "screen-a", content },
      applyLocalContentUpdate: () => {},
      boardFileId: undefined,
      boardFrameGeometry: undefined,
      canEditDesign: true,
      isRunningAppSource: false,
      commitVisualStyles: (
        _selector: string,
        styles: Record<string, string>,
      ) => {
        commits.push(styles);
        for (const [property, value] of Object.entries(styles)) {
          const edit = applyVisualEdit(
            content,
            { kind: "style", target: { nodeId: "box" }, property, value },
            { source },
          );
          expect(edit.result.status).toBe("applied");
          content = edit.content;
        }
      },
      designDataJsonRef: { current: {} },
      editorPreferences: { nudge: { small: 1, big: 10 } },
      files: [],
      getFreshActiveContent: () => content,
      measureAlignSelection: (nodes: Array<{ id: string }>) => ({
        status: "measured",
        nodes: nodes.map(({ id }) => ({
          id,
          offsetToShared: { a: 1, b: 0, c: 0, d: 1 },
          layout: {
            kind: "offset",
            position: "absolute",
            left: 100,
            top: 50,
            x: {
              start: "set",
              end: stretched ? "set" : "auto",
              size: stretched ? "auto" : "set",
              sizePx: stretched ? 900 : 80,
            },
            y: { start: "set", end: "auto", size: "set", sizePx: 80 },
          },
        })),
      }),
      handleGeometryCommit: () => {},
      hideSelectionChromeForNudge: () => {},
      overviewScreens: [],
      overviewSelectedScreenIds: [],
      selectedElement: stale,
      selectedLayerIdsState: [],
      selectedLayerTargetsRef: { current: [] },
      renderedElementInfoByLayerKeyRef: { current: new Map() },
      setSelectedElement: () => {},
      setSelectedLayerIdsState: () => {},
      viewModeRef: { current: "single" },
    } as unknown as NudgeSelectionArgs;
    return {
      args,
      authoredStyle,
      commits,
      setContent: (next: string) => {
        content = next;
      },
    };
  };

  it("adds every tap while the rendered position still shows the first one", () => {
    const { args, authoredStyle, commits } = setup();
    runNudgeSelection(args, "right", true);
    runNudgeSelection(args, "right", true);
    runNudgeSelection(args, "right", true);
    expect(commits.map((styles) => styles.left)).toEqual([
      "110px",
      "120px",
      "130px",
    ]);
    expect(authoredStyle().top).toBe("50px");
  });

  it("preserves the untouched inset across rapid moves and direction changes", () => {
    const { args, authoredStyle } = setup({ top: "25%" });
    runNudgeSelection(args, "right", false);
    runNudgeSelection(args, "right", false);

    expect(authoredStyle()).toMatchObject({ left: "102px", top: "25%" });

    runNudgeSelection(args, "left", false);
    expect(authoredStyle()).toMatchObject({ left: "101px", top: "25%" });

    runNudgeSelection(args, "down", false);
    runNudgeSelection(args, "left", false);
    expect(authoredStyle()).toMatchObject({ left: "100px", top: "51px" });
  });

  it("keeps the width when a horizontal inset defines the layer size", () => {
    const { args, authoredStyle } = setup({ stretched: true });
    runNudgeSelection(args, "right", false);

    expect(authoredStyle()).toMatchObject({
      left: "101px",
      right: "auto",
      width: "900px",
    });
  });

  it("starts from the rendered position again after another edit changes the source", () => {
    const { args, commits, setContent } = setup();
    runNudgeSelection(args, "right", true);
    runNudgeSelection(args, "right", true);
    setContent(
      '<div data-agent-native-node-id="box" style="position: absolute;left: 100px;top: 50px"></div>',
    );
    runNudgeSelection(args, "right", true);
    expect(commits.map((styles) => styles.left)).toEqual([
      "110px",
      "120px",
      "110px",
    ]);
  });

  it("keeps using the rendered flex axis after reordering a layer", () => {
    const { args, setContent } = setup();
    setContent(`
      <style>.stack { flex-direction: column; }</style>
      <main class="stack" style="display:flex">
        <div data-agent-native-node-id="alpha">Alpha</div>
        <div data-agent-native-node-id="beta">Beta</div>
        <div data-agent-native-node-id="gamma">Gamma</div>
      </main>`);
    args.selectedElement = {
      ...element(""),
      selector: '[data-agent-native-node-id="alpha"]',
      sourceId: "alpha",
      parentDisplay: "flex",
      parentLayout: { display: "flex", flexDirection: "column" },
    };
    args.applyLocalContentUpdate = setContent;
    args.setSelectedElement = (next) => {
      args.selectedElement =
        typeof next === "function" ? next(args.selectedElement) : next;
    };
    const order = () =>
      buildCodeLayerProjection(args.getFreshActiveContent()).nodes.flatMap(
        (node) => node.dataAttributes["data-agent-native-node-id"] ?? [],
      );

    runNudgeSelection(args, "down", false);
    expect(order()).toEqual(["beta", "alpha", "gamma"]);
    const activeLayer = buildCodeLayerProjection(
      args.getFreshActiveContent(),
    ).nodes.find(
      (node) => node.dataAttributes["data-agent-native-node-id"] === "alpha",
    );
    if (!activeLayer) throw new Error("Active layer is missing from fixture");
    args.selectedLayerTargetsRef.current = [
      {
        fileId: args.activeFile.id,
        layerId: activeLayer.id,
        node: activeLayer,
        tree: [],
        elementInfo: args.selectedElement,
      },
    ];
    args.renderedElementInfoByLayerKeyRef.current.set(
      `${args.activeFile.id}:${activeLayer.id}`,
      elementInfoFromCodeLayerNode(activeLayer),
    );
    runNudgeSelection(args, "right", false);
    expect(order()).toEqual(["beta", "alpha", "gamma"]);
    runNudgeSelection(args, "down", false);
    expect(order()).toEqual(["beta", "gamma", "alpha"]);
  });
});

describe("runNudgeSelection — shapes inside an SVG", () => {
  function svgNudge(
    initial: string,
    svgShapeOffset: { x: number; y: number } | null,
  ) {
    let content = initial;
    const commits: Array<Record<string, string>> = [];
    const refusals: string[] = [];
    const rendered = {
      selector: "[data-agent-native-node-id=dot]",
      sourceId: "dot",
      tagName: "rect",
      classes: [],
      computedStyles: {},
      positionContainingBlockTransform: { a: 2, b: 0, c: 0, d: 2 },
      svgShapeOffset,
    } as unknown as ElementInfo;
    const args = {
      activeFile: { id: "screen-a", content },
      applyLocalContentUpdate: () => {},
      boardFileId: undefined,
      boardFrameGeometry: undefined,
      canEditDesign: true,
      isRunningAppSource: false,
      commitVisualStyles: (
        _selector: string,
        styles: Record<string, string>,
      ) => {
        commits.push(styles);
        content = content.replace(
          /<rect data-agent-native-node-id="dot"( style="[^"]*")?/,
          `<rect data-agent-native-node-id="dot" style="translate: ${styles.translate}"`,
        );
      },
      designDataJsonRef: { current: {} },
      editorPreferences: { nudge: { small: 1, big: 10 } },
      files: [],
      getFreshActiveContent: () => content,
      handleGeometryCommit: () => {},
      hideSelectionChromeForNudge: () => {},
      refuseMove: (refusal: string) => refusals.push(refusal),
      overviewScreens: [],
      overviewSelectedScreenIds: [],
      selectedElement: rendered,
      selectedLayerIdsState: [],
      selectedLayerTargetsRef: { current: [] },
      renderedElementInfoByLayerKeyRef: { current: new Map() },
      setSelectedElement: () => {},
      setSelectedLayerIdsState: () => {},
      viewModeRef: { current: "single" },
    } as unknown as NudgeSelectionArgs;
    return { args, commits, refusals };
  }

  it("moves by translate in the SVG's units, continuing from the source", () => {
    const { args, commits, refusals } = svgNudge(
      '<svg data-an-primitive="pasted-svg" viewBox="0 0 100 50" width="200" height="100"><rect data-agent-native-node-id="dot" width="10" height="10"/></svg>',
      { x: 0, y: 0 },
    );

    runNudgeSelection(args, "right", true);
    runNudgeSelection(args, "left", false);
    runNudgeSelection(args, "down", false);

    expect(commits).toEqual([
      { translate: "5px 0px" },
      { translate: "4.5px 0px" },
      { translate: "4.5px 0.5px" },
    ]);
    expect(commits.some((styles) => "left" in styles)).toBe(false);
    expect(refusals).toEqual([]);
  });

  it("says why it can't move a shape offset by a percentage", () => {
    const { args, commits, refusals } = svgNudge(
      '<svg data-an-primitive="pasted-svg" viewBox="0 0 100 50" width="200" height="100"><rect data-agent-native-node-id="dot" width="10" height="10" style="translate: 10% 0px"/></svg>',
      null,
    );

    runNudgeSelection(args, "right", false);

    expect(commits).toEqual([]);
    expect(refusals).toEqual(["unsupported-position"]);
  });
});

describe("runNudgeSelection — mixed multi-selection", () => {
  it("refuses the whole nudge when a selected block-flow layer would reorder", () => {
    const content = `<div data-agent-native-node-id="parent"><div data-agent-native-node-id="free" style="position:absolute;left:10px;top:10px"></div><div data-agent-native-node-id="flow"></div><div data-agent-native-node-id="sibling"></div></div>`;
    const source = { kind: "design-file" as const, fileId: "screen-a" };
    const projection = buildCodeLayerProjection(content, { source });
    const nodes = ["free", "flow"].map((id) => {
      const node = projection.nodes.find(
        (candidate) =>
          candidate.dataAttributes["data-agent-native-node-id"] === id,
      );
      if (!node) throw new Error(`Missing fixture node: ${id}`);
      return node;
    });
    const infos = nodes.map(
      (node, index) =>
        ({
          selector: node.selector,
          sourceId: node.id,
          tagName: "div",
          classes: [],
          parentDisplay: "block",
          computedStyles: {
            position: index ? "static" : "absolute",
            left: "10px",
            top: "10px",
          },
        }) as unknown as ElementInfo,
    );
    const axis = {
      start: "auto",
      end: "auto",
      size: "set",
      sizePx: 10,
    } as const;
    const measured = nodes.map((node, index) => ({
      id: node.id,
      rect: { x: 0, y: 0, width: 10, height: 10 },
      parentBox: null,
      parentStableId: null,
      offsetToShared: { a: 1, b: 0, c: 0, d: 1 },
      layout: {
        kind: "offset" as const,
        position: index ? ("static" as const) : ("absolute" as const),
        left: 10,
        top: 10,
        x: axis,
        y: axis,
      },
      selectedAncestorId: null,
      movesNestedLayers: false,
    }));
    const commit = vi.fn(() => ({ applied: true as const }));
    const refuse = vi.fn();
    const args = {
      activeFile: { id: "screen-a" },
      selectedElement: infos[0],
      commitVisualStyles: vi.fn(),
      applyLocalContentUpdate: vi.fn(),
      setSelectedElement: vi.fn(),
      setSelectedLayerIdsState: vi.fn(),
      canEditDesign: true,
      isRunningAppSource: false,
      files: [],
      selectedLayerIdsState: nodes.map((node) => node.id),
      selectedLayerTargetsRef: {
        current: nodes.map((node, i) => ({
          node,
          fileId: "screen-a",
          layerId: node.id,
          elementInfo: infos[i],
        })),
      },
      renderedElementInfoByLayerKeyRef: { current: new Map() },
      editorPreferences: { nudge: { small: 1, big: 8 } },
      viewModeRef: { current: "single" },
      getFreshActiveContent: () => content,
      getActiveFileSelectedNodeIds: () => nodes.map((node) => node.id),
      measureAlignSelection: () => ({ status: "measured", nodes: measured }),
      commitNodePositions: commit,
      refuseMove: refuse,
      hideSelectionChromeForNudge: () => {},
    } as unknown as NudgeSelectionArgs;
    runNudgeSelection(args, "down", false);
    expect(commit).not.toHaveBeenCalled();
    expect(refuse).toHaveBeenCalledWith("auto-layout-children");
  });
});
