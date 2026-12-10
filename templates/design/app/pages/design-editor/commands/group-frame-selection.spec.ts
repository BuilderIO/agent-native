import {
  buildCodeLayerProjection,
  buildCodeLayerTree,
} from "@shared/code-layer";
import type { Dispatch, SetStateAction } from "react";
import { describe, expect, it } from "vitest";

import type { ElementInfo } from "@/components/design/types";
import type {
  ContentHistoryChange,
  ContentHistorySelectionAfterMap,
} from "@/pages/design-editor/history";
import { prepareCanonicalSourceContent } from "@/pages/design-editor/source-publication";
import type { DesignFile } from "@/pages/design-editor/types";

import { runFrameSelection } from "./frame-selection";
import { runGroupSelection } from "./group-selection";
import { runUngroupSelection } from "./ungroup-selection";

const CONTENT = `<!doctype html><html><body>
  <div data-agent-native-node-id="one" data-agent-native-layer-name="One" style="position:absolute;left:10px;top:10px;width:80px;height:40px;background:#f97316"></div>
  <div data-agent-native-node-id="two" data-agent-native-layer-name="Two" style="position:absolute;left:110px;top:10px;width:80px;height:40px;background:#f97316"></div>
</body></html>`;

const GROUPED_CONTENT = CONTENT.replace(
  "<body>",
  '<body><div data-agent-native-node-id="group" data-agent-native-group="true">',
).replace("</body>", "</div></body>");

function makeSelectionArgs(
  selectedIds = ["one", "two"],
  initialContent = CONTENT,
) {
  let content = initialContent;
  let selectedElement: ElementInfo | null = null;
  let selectedLayerIds = selectedIds;
  const args = {
    activeBreakpointWidthState: undefined,
    activeFile: { id: "file" } as DesignFile,
    applyLocalContentUpdate: (nextContent: string) => {
      const publication = prepareCanonicalSourceContent(nextContent, {
        fileId: "file",
        fileType: "html",
      });
      content = publication.content;
      return { status: "accepted" as const, ...publication };
    },
    canEditDesign: true,
    boardFileId: undefined,
    contentHistorySelectionAfterRef: { current: new Map() },
    contentUndoStackRef: { current: [] },
    localContentUndoStackRef: { current: [] },
    files: [],
    getFreshActiveContent: () => content,
    overviewSelectedScreenIds: [],
    selectedLayerIdsState: selectedLayerIds,
    setSelectedElement: ((next) => {
      selectedElement =
        typeof next === "function" ? next(selectedElement) : next;
    }) as Dispatch<SetStateAction<ElementInfo | null>>,
    setSelectedLayerIdsState: ((next) => {
      selectedLayerIds =
        typeof next === "function" ? next(selectedLayerIds) : next;
    }) as Dispatch<SetStateAction<string[]>>,
    t: (key: string) => key,
    undoManagerRef: { current: null },
  };
  return {
    args,
    content: () => content,
    selectedElement: () => selectedElement,
    selectedLayerIds: () => selectedLayerIds,
  };
}

describe("group and frame selection markers", () => {
  it("marks Cmd+G wrappers as groups and carries that identity into selection", () => {
    const state = makeSelectionArgs();
    runGroupSelection({
      ...state.args,
      codeLayerOwnerByNodeIdRef: { current: new Map() },
      sendRuntimeLayerSemanticHandoff: () => false,
    });

    const projection = buildCodeLayerProjection(state.content());
    const wrapper = projection.nodes.find(
      (node) => node.dataAttributes["data-agent-native-group"] === "true",
    );
    expect(wrapper).toBeDefined();
    expect(state.selectedElement()?.isGroup).toBe(true);
    expect(buildCodeLayerTree(projection)[0]?.type).toBe("group");
  });

  it.each([
    { name: "group", run: runGroupSelection, id: "one", content: CONTENT },
    {
      name: "ungroup",
      run: runUngroupSelection,
      id: "group",
      content: GROUPED_CONTENT,
    },
  ])("$name preserves a selection spanning screens", ({ run, id, content }) => {
    const foreignFileId = "other-screen";
    const foreign = buildCodeLayerProjection(
      content.replace(`"${id}"`, '"other"'),
      {
        source: { kind: "design-file", fileId: foreignFileId },
      },
    ).nodes.find(
      (node) => node.dataAttributes["data-agent-native-node-id"] === "other",
    );
    if (!foreign) throw new Error("Missing layer in the second screen fixture");
    const state = makeSelectionArgs([id, foreign.id], content);

    run({
      ...state.args,
      selectedElement: state.selectedElement(),
      codeLayerOwnerByNodeIdRef: {
        current: new Map([
          [
            foreign.id,
            {
              fileId: foreignFileId,
              node: foreign,
              tree: [],
              runtimeOnly: false,
            },
          ],
        ]),
      },
      sendRuntimeLayerSemanticHandoff: () => false,
    });

    expect(state.content()).toBe(content);
    expect(state.selectedLayerIds()).toEqual([id, foreign.id]);
  });

  it("keeps Cmd+Option+G wrappers as frames", () => {
    const state = makeSelectionArgs();
    runFrameSelection(state.args);

    const projection = buildCodeLayerProjection(state.content());
    const wrapper = projection.nodes.find(
      (node) => node.dataAttributes["data-an-primitive"] === "frame",
    );
    expect(wrapper).toBeDefined();
    expect(wrapper?.dataAttributes["data-agent-native-group"]).toBeUndefined();
    expect(state.selectedElement()?.isGroup).toBe(false);
    expect(buildCodeLayerTree(projection)[0]?.type).toBe("frame");
  });

  it("keeps the document and selection when any selected layer cannot be ungrouped", () => {
    const state = makeSelectionArgs();
    const commands = {
      ...state.args,
      codeLayerOwnerByNodeIdRef: { current: new Map() },
      sendRuntimeLayerSemanticHandoff: () => false,
    };
    runGroupSelection({ ...commands, selectedLayerIdsState: ["one"] });
    const [groupId] = state.selectedLayerIds();
    expect(state.selectedElement()?.isGroup).toBe(true);
    if (!groupId) throw new Error("The new group was not selected");

    const beforeUngroup = state.content();
    const selection = [groupId, "two"];
    state.args.setSelectedLayerIdsState(selection);
    runUngroupSelection({
      ...commands,
      selectedElement: state.selectedElement(),
      selectedLayerIdsState: selection,
    });

    expect(state.content()).toBe(beforeUngroup);
    expect(state.selectedLayerIds()).toEqual(selection);
  });

  it("records the released children as the selection for Redo", () => {
    const state = makeSelectionArgs();
    const commands = {
      ...state.args,
      codeLayerOwnerByNodeIdRef: { current: new Map() },
      sendRuntimeLayerSemanticHandoff: () => false,
    };
    runGroupSelection(commands);
    const [groupId] = state.selectedLayerIds();
    expect(state.selectedElement()?.isGroup).toBe(true);
    if (!groupId) throw new Error("The new group was not selected");

    const before = state.content();
    const contentUndoStackRef = { current: [] as ContentHistoryChange[] };
    const contentHistorySelectionAfterRef = {
      current: new WeakMap() as ContentHistorySelectionAfterMap,
    };
    const ungroup = {
      ...commands,
      contentUndoStackRef,
      contentHistorySelectionAfterRef,
      selectedElement: state.selectedElement(),
      selectedLayerIdsState: [groupId],
      applyLocalContentUpdate: (nextContent: string) => {
        const publication = state.args.applyLocalContentUpdate(nextContent);
        contentUndoStackRef.current.push({
          fileId: "file",
          before,
          after: publication.content,
        });
        return publication;
      },
    };
    runUngroupSelection(ungroup);

    const releasedIds = buildCodeLayerProjection(state.content(), {
      source: { kind: "design-file", fileId: "file" },
    })
      .nodes.filter((node) => ["One", "Two"].includes(node.layerName))
      .map((node) => node.id);
    expect(releasedIds).toHaveLength(2);
    expect(state.selectedLayerIds()).toEqual(releasedIds);
    const historyEntry = contentUndoStackRef.current.find(
      (entry) => entry.fileId === "file",
    );
    if (!historyEntry)
      throw new Error("Ungroup did not record a history entry");
    expect(
      contentHistorySelectionAfterRef.current.get(historyEntry)
        ?.selectedLayerIds,
    ).toEqual(releasedIds);
  });
});
