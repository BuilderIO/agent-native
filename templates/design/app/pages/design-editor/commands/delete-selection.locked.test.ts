// @vitest-environment happy-dom
import {
  buildCodeLayerProjection,
  buildCodeLayerTree,
} from "@shared/code-layer";
import { describe, expect, it, vi } from "vitest";

import type { ElementInfo } from "@/components/design/types";
import type { SelectedCanvasLayerSnapshot } from "@/pages/design-editor/command-types";

import { runDeleteSelection } from "./delete-selection";

const content = `<!doctype html><html><body>
  <main data-agent-native-node-id="main">
    <div data-agent-native-node-id="free">Free layer</div>
    <div data-agent-native-node-id="pinned" data-agent-native-locked="true">Pinned layer</div>
    <section data-agent-native-node-id="group" data-agent-native-locked="true"><span data-agent-native-node-id="inside">Inside group</span></section>
  </main>
</body></html>`;

function deleteArgs(nodeIds: string[], publish: ReturnType<typeof vi.fn>) {
  const fileId = "file-1";
  const projection = buildCodeLayerProjection(content, {
    source: { kind: "design-file", fileId },
  });
  const tree = buildCodeLayerTree(projection);
  const snapshots = nodeIds.map((nodeId) => {
    const node = projection.nodes.find(
      (candidate) =>
        candidate.dataAttributes["data-agent-native-node-id"] === nodeId,
    );
    if (!node?.source) throw new Error(`Test layer ${nodeId} has no source`);
    return {
      html: content.slice(node.source.start, node.source.end),
      rootNodeId: nodeId,
      sourceFileId: fileId,
      node,
      sourceIndex: node.source.start,
      tree,
    } satisfies SelectedCanvasLayerSnapshot;
  });
  const selectedElement = {
    selector: "#free",
    sourceId: "free",
  } as unknown as ElementInfo;
  return {
    t: (key: string) => key,
    activeBreakpointUpperBoundPx: null,
    activeBreakpointWidthStateRef: { current: undefined },
    activeCanvasSourceType: "inline",
    activeFile: { id: fileId },
    applyFileContentUpdate: publish,
    applyLocalContentUpdate: vi.fn(),
    canEditDesign: true,
    codeLayerOwnerByNodeIdRef: { current: new Map() },
    deleteRuntimeElement: vi.fn(() => true),
    files: [{ id: fileId }],
    getFreshActiveContent: () => content,
    getScreenContent: () => content,
    getSelectedLayerSnapshots: () => snapshots,
    liveScreenSnapshotsById: {},
    recordPendingLiveStructureEdit: vi.fn(),
    responsiveEditScopeRef: { current: "all" },
    selectedElement,
    selectedLayerIdsState: snapshots.map(({ node }) => node.id),
    setOverviewSelectedScreenIds: vi.fn(),
    setSelectedElement: vi.fn(),
    setSelectedLayerIdsState: vi.fn(),
    syncLiveScreenSnapshotPreview: vi.fn(),
    undoManagerRef: { current: { stopCapturing: vi.fn(), undoStack: [] } },
    updateLiveScreenSnapshotContent: vi.fn(),
    viewModeRef: { current: "single" },
  } as unknown as Parameters<typeof runDeleteSelection>[0];
}

function acceptedContentUpdate() {
  return {
    status: "accepted" as const,
    content: "",
    nodeIdMap: new Map<string, string>(),
  };
}

describe("runDeleteSelection with locked layers", () => {
  it("does not delete a locked layer", () => {
    const publish = vi.fn((_fileId: string, _content: string) =>
      acceptedContentUpdate(),
    );
    runDeleteSelection(deleteArgs(["pinned"], publish));
    expect(
      publish.mock.calls.every(([, next]) => next.includes("Pinned layer")),
    ).toBe(true);
  });

  it("does not delete a layer inside a locked subtree", () => {
    const publish = vi.fn((_fileId: string, _content: string) =>
      acceptedContentUpdate(),
    );
    runDeleteSelection(deleteArgs(["inside"], publish));
    expect(
      publish.mock.calls.every(([, next]) => next.includes("Inside group")),
    ).toBe(true);
  });

  it("still deletes unlocked layers when a locked layer is in the same selection", () => {
    const publish = vi.fn((_fileId: string, _content: string) =>
      acceptedContentUpdate(),
    );
    runDeleteSelection(deleteArgs(["free", "pinned"], publish));
    expect(publish).toHaveBeenCalled();
    const next = publish.mock.calls[publish.mock.calls.length - 1]?.[1] ?? "";
    expect(next).not.toContain("Free layer");
    expect(next).toContain("Pinned layer");
  });
});
