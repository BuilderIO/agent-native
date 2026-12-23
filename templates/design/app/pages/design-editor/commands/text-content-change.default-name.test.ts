// @vitest-environment happy-dom
//
// canvas-primitive-insert.ts's appendCanvasPrimitiveToHtml (and the
// html-layer-positioning.ts attribute writer this pulls in) early-return
// null under `typeof window === "undefined"` (the default node test
// environment), so this needs a real DOM.
import { buildCodeLayerProjection } from "@shared/code-layer";
import { describe, expect, it, vi } from "vitest";

import type { ElementInfo } from "@/components/design/types";
import { elementInfoForOwnedCodeLayerNode } from "@/pages/design-editor/code-layer-state";
import { prepareCanonicalSourceContent } from "@/pages/design-editor/source-publication";
import type { DesignFile } from "@/pages/design-editor/types";

import {
  runTextContentChange,
  type TextContentChangeArgs,
} from "./text-content-change";

function buildArgs(
  content: string,
  isPendingCreation: boolean,
): {
  args: TextContentChangeArgs;
  nodeId: string;
  getContent: () => string;
} {
  let stored = content;
  const activeFile: DesignFile = {
    id: "index.html",
    filename: "index.html",
    fileType: "html",
    content,
    createdAt: "",
    updatedAt: "",
  };
  const nodeId = buildCodeLayerProjection(content, {
    source: { kind: "design-file", fileId: "index.html" },
  }).nodes.find(
    (node) => node.dataAttributes["data-agent-native-node-id"] === "t1",
  )!.id;

  const args: TextContentChangeArgs = {
    activeCanvasSourceType: "inline",
    activeFile,
    applyLocalContentUpdate: (nextContent) => {
      const publication = prepareCanonicalSourceContent(nextContent, {
        fileId: activeFile.id,
        fileType: activeFile.fileType,
      });
      stored = publication.content;
      return { status: "accepted", ...publication };
    },
    canEditDesign: true,
    prepareTextCreationFinalization: (_fileId, nodeIds) => ({
      isCreationCommit:
        isPendingCreation && nodeIds.some((id) => id === nodeId),
      historyHandled: false,
      confirm: () => {},
    }),
    getFreshActiveContent: () => stored,
    liveScreenSnapshotsById: {},
    recordPendingLiveTextEdit: () => {},
    setActiveTool: () => {},
    setMode: () => {},
    setSelectedElement: () => {},
    setSelectedLayerIdsState: () => {},
    t: (key) => key,
    updateLiveScreenSnapshotContent: () => false,
  };

  return { args, nodeId, getContent: () => stored };
}

describe("runTextContentChange default text-layer naming", () => {
  it("names a freshly created text layer after its typed content", () => {
    const content = `<body><div data-agent-native-node-id="t1" data-agent-native-layer-name="Text"></div></body>`;
    const { args, nodeId, getContent } = buildArgs(content, true);

    runTextContentChange(args, `[data-agent-native-node-id="t1"]`, "Button");

    const nextNode = buildCodeLayerProjection(getContent(), {
      source: { kind: "design-file", fileId: "index.html" },
    }).nodes.find((node) => node.id === nodeId)!;
    expect(nextNode.dataAttributes["data-agent-native-layer-name"]).toBe(
      "Button",
    );
  });

  it("bounds the generated layer name and saves the complete text", () => {
    const content = `<body><div data-agent-native-node-id="t1" data-agent-native-layer-name="Text"></div></body>`;
    const { args, getContent } = buildArgs(content, true);
    const start = "a".repeat(118);
    const text = start + "😀" + "\nSecond paragraph & more.".repeat(80);

    runTextContentChange(args, `[data-agent-native-node-id="t1"]`, text);

    const saved = new DOMParser().parseFromString(getContent(), "text/html");
    const layer = saved.querySelector(`[data-agent-native-node-id="t1"]`);
    expect(layer?.getAttribute("data-agent-native-layer-name")).toBe(
      start + "…",
    );
    expect(layer?.textContent).toBe(text);
  });

  it("does not rename an already-named text layer on a later edit", () => {
    const content = `<body><div data-agent-native-node-id="t1" data-agent-native-layer-name="Label">Button</div></body>`;
    const { args, nodeId, getContent } = buildArgs(content, false);

    runTextContentChange(args, `[data-agent-native-node-id="t1"]`, "Sign up");

    const nextNode = buildCodeLayerProjection(getContent(), {
      source: { kind: "design-file", fileId: "index.html" },
    }).nodes.find((node) => node.id === nodeId)!;
    expect(nextNode.dataAttributes["data-agent-native-layer-name"]).toBe(
      "Label",
    );
    expect(nextNode.textSnippet?.trim()).toBe("Sign up");
  });
});

it.each(["td", "th"])(
  "clears a %s's text without shifting the other cells in its row",
  (tag) => {
    const content = `<body><table><tbody><tr><${tag} data-agent-native-node-id="t1">One</${tag}><${tag} data-agent-native-node-id="t2">Two</${tag}></tr></tbody></table></body>`;
    const { args, getContent } = buildArgs(content, false);

    expect(
      runTextContentChange(
        args,
        '[data-agent-native-node-id="t1"]',
        "",
        undefined,
        { html: "<br>" },
      ),
    ).toBe("accepted");

    const doc = new DOMParser().parseFromString(getContent(), "text/html");
    expect(
      Array.from(doc.querySelectorAll("tr > *"), (cell) => cell.textContent),
    ).toEqual(["", "Two"]);
  },
);

it("clears a button's text without removing its control or accessible name", () => {
  const content = `<body><button data-agent-native-node-id="t1" type="submit" aria-label="Save settings">Save label</button></body>`;
  const { args, getContent } = buildArgs(content, false);
  const selector = '[data-agent-native-node-id="t1"]';

  expect(
    runTextContentChange(args, selector, "", undefined, { html: "" }),
  ).toBe("accepted");

  const doc = new DOMParser().parseFromString(getContent(), "text/html");
  const button = doc.querySelector(selector);
  expect(button).toMatchObject({ tagName: "BUTTON", textContent: "" });
  expect(button?.getAttribute("type")).toBe("submit");
  expect(button?.getAttribute("aria-label")).toBe("Save settings");
});

describe("runTextContentChange selected live element", () => {
  it("uses the source-layer identity when the bridge selector no longer resolves", () => {
    const content = `<body><div data-agent-native-node-id="t1">Before</div><div data-agent-native-node-id="t2">Other</div></body>`;
    const { args, nodeId, getContent } = buildArgs(content, false);
    const selectedElement: { current: ElementInfo | null } = { current: null };
    const sourceIdentityInfo: ElementInfo = {
      tagName: "span",
      sourceId: "stale-runtime-id",
      selector: `[data-agent-native-node-id="missing"]`,
      sourceLayerIdentity: { screenId: "index.html", nodeId },
      classes: [],
      computedStyles: {},
      boundingRect: { x: 0, y: 0, width: 100, height: 24 },
      isFlexChild: false,
      isFlexContainer: false,
    };
    selectedElement.current = sourceIdentityInfo;

    expect(
      runTextContentChange(
        {
          ...args,
          setSelectedElement: (update) => {
            selectedElement.current =
              typeof update === "function"
                ? update(selectedElement.current)
                : update;
          },
        },
        sourceIdentityInfo.selector!,
        "After",
        sourceIdentityInfo,
      ),
    ).toBe("accepted");

    const projection = buildCodeLayerProjection(getContent(), {
      source: { kind: "design-file", fileId: "index.html" },
    });
    expect(
      projection.nodes.find((node) => node.id === nodeId)?.textSnippet,
    ).toContain("After");
    expect(
      projection.nodes.find(
        (node) => node.dataAttributes["data-agent-native-node-id"] === "t2",
      )?.textSnippet,
    ).toContain("Other");
    expect(selectedElement.current?.sourceLayerIdentity).toEqual({
      screenId: "index.html",
      nodeId,
    });
  });

  it("retains the host layer identity and mixed style snapshot after the source commit", () => {
    const content = `<body><div data-agent-native-node-id="t1">Before</div></body>`;
    const { args, getContent } = buildArgs(content, false);
    const selectedElement: { current: ElementInfo | null } = { current: null };
    const liveElementInfo: ElementInfo = {
      tagName: "div",
      sourceId: "t1",
      selector: '[data-agent-native-node-id="t1"]',
      classes: [],
      computedStyles: { fontSize: "Mixed" },
      boundingRect: { x: 0, y: 0, width: 100, height: 24 },
      isFlexChild: false,
      isFlexContainer: false,
      portableStyleSnapshot: {
        version: 1,
        rootSourceId: "t1",
        nodes: [{ path: [], styles: { fontSize: "Mixed" } }],
      },
    };
    selectedElement.current = liveElementInfo;
    const selectionArgs: TextContentChangeArgs = {
      ...args,
      setSelectedElement: (update) => {
        selectedElement.current =
          typeof update === "function"
            ? update(selectedElement.current)
            : update;
      },
    };

    expect(
      runTextContentChange(
        selectionArgs,
        liveElementInfo.selector!,
        "After",
        liveElementInfo,
      ),
    ).toBe("accepted");

    const node = buildCodeLayerProjection(getContent(), {
      source: { kind: "design-file", fileId: "index.html" },
    }).nodes.find(
      (candidate) =>
        candidate.dataAttributes["data-agent-native-node-id"] === "t1",
    )!;
    expect(selectedElement.current?.sourceLayerIdentity).toEqual({
      screenId: "index.html",
      nodeId: node.id,
    });
    expect(
      elementInfoForOwnedCodeLayerNode({
        info: selectedElement.current,
        node,
        ownerFileId: "index.html",
      }).computedStyles.fontSize,
    ).toBe("Mixed");
  });
});

describe("runTextContentChange rejected live-snapshot write", () => {
  it("keeps the creation record when the live snapshot write is rejected", () => {
    const content = `<body><div data-agent-native-node-id="t1" data-agent-native-layer-name="Text"></div></body>`;
    const { args } = buildArgs(content, true);
    const confirm = vi.fn();
    const rejected: TextContentChangeArgs = {
      ...args,
      liveScreenSnapshotsById: {
        "index.html": { html: content } as never,
      },
      updateLiveScreenSnapshotContent: () => false,
      prepareTextCreationFinalization: () => ({
        isCreationCommit: true,
        historyHandled: true,
        confirm,
      }),
    };

    runTextContentChange(
      rejected,
      `[data-agent-native-node-id="t1"]`,
      "Standalone",
    );

    expect(confirm).not.toHaveBeenCalled();
  });
});

describe("runTextContentChange after the selection moved on", () => {
  const content = `<body><div data-agent-native-node-id="t1">Before</div><div data-agent-native-node-id="t2">Other</div></body>`;
  const editedInfo: ElementInfo = {
    tagName: "div",
    sourceId: "t1",
    selector: '[data-agent-native-node-id="t1"]',
    classes: [],
    computedStyles: {},
    boundingRect: { x: 0, y: 0, width: 100, height: 24 },
    isFlexChild: false,
    isFlexContainer: false,
  };
  const otherInfo: ElementInfo = {
    ...editedInfo,
    sourceId: "t2",
    selector: '[data-agent-native-node-id="t2"]',
  };

  function commitWithSelection(
    selection: { element: ElementInfo | null; layerIds: string[] },
    isPendingCreation = false,
  ) {
    const { args, nodeId, getContent } = buildArgs(content, isPendingCreation);
    const state = { ...selection };
    const status = runTextContentChange(
      {
        ...args,
        setSelectedElement: (update) => {
          state.element =
            typeof update === "function" ? update(state.element) : update;
        },
        setSelectedLayerIdsState: (update) => {
          state.layerIds =
            typeof update === "function" ? update(state.layerIds) : update;
        },
      },
      editedInfo.selector!,
      "After",
      editedInfo,
    );
    const otherNodeId = buildCodeLayerProjection(getContent(), {
      source: { kind: "design-file", fileId: "index.html" },
    }).nodes.find(
      (node) => node.dataAttributes["data-agent-native-node-id"] === "t2",
    )!.id;
    return { status, state, nodeId, otherNodeId, getContent };
  }

  it("re-selects the edited layer while it is still selected", () => {
    const { nodeId } = buildArgs(content, false);
    const { status, state, getContent } = commitWithSelection({
      element: editedInfo,
      layerIds: [nodeId],
    });

    expect(status).toBe("accepted");
    expect(getContent()).toContain("After");
    expect(state.layerIds).toEqual([nodeId]);
    expect(state.element?.textContent).toBe("After");
  });

  it("stays deselected when an empty-canvas click cleared the selection", () => {
    const { status, state, getContent } = commitWithSelection({
      element: null,
      layerIds: [],
    });

    expect(status).toBe("accepted");
    expect(getContent()).toContain("After");
    expect(state.element).toBeNull();
    expect(state.layerIds).toEqual([]);
  });

  it("keeps the layer the user selected while the edit was open", () => {
    const otherId = buildCodeLayerProjection(content, {
      source: { kind: "design-file", fileId: "index.html" },
    }).nodes.find(
      (node) => node.dataAttributes["data-agent-native-node-id"] === "t2",
    )!.id;
    const { status, state, getContent } = commitWithSelection({
      element: otherInfo,
      layerIds: [otherId],
    });

    expect(status).toBe("accepted");
    expect(getContent()).toContain("After");
    expect(state.element).toBe(otherInfo);
    expect(state.layerIds).toEqual([otherId]);
  });
});

describe("runTextContentChange on text from data", () => {
  it("applies the edit instead of refusing it", () => {
    const content = `<body><div data-agent-native-node-id="t1" data-agent-native-text-from-data="ds.title">Old</div></body>`;
    const { args, getContent } = buildArgs(content, false);

    const result = runTextContentChange(
      args,
      `[data-agent-native-node-id="t1"]`,
      "New",
    );

    expect(result).toBe("accepted");
    expect(
      new DOMParser()
        .parseFromString(getContent(), "text/html")
        .querySelector(`[data-agent-native-node-id="t1"]`)?.textContent,
    ).toBe("New");
  });
});
