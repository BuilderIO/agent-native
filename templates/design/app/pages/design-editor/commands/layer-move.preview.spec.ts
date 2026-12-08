// @vitest-environment happy-dom

import { ok } from "node:assert/strict";

import {
  buildCodeLayerProjection,
  buildCodeLayerTree,
} from "@shared/code-layer";
import { describe, expect, it } from "vitest";

import type { LayersPanelMoveIntent } from "@/components/design/LayersPanel";
import { prepareCanonicalSourceContent } from "@/pages/design-editor/source-publication";

import { runCanMoveLayer } from "./can-move-layer";
import { runLayerMove } from "./layer-move";

const fileId = "screen-1";
const content = `<!doctype html><html><body data-agent-native-node-id="root"><div data-agent-native-node-id="row"><div data-agent-native-node-id="card-a">A</div><div data-agent-native-node-id="card-b">B</div></div><div data-agent-native-node-id="loose-card">Loose</div></body></html>`;
const source = { kind: "design-file" as const, fileId };
const projection = buildCodeLayerProjection(content, { source });
const tree = buildCodeLayerTree(projection);
const nodeByAttributeId = new Map(
  projection.nodes.map((node) => [
    node.dataAttributes["data-agent-native-node-id"],
    node,
  ]),
);
const cardA = nodeByAttributeId.get("card-a")!;
const cardB = nodeByAttributeId.get("card-b")!;
const row = nodeByAttributeId.get("row");
const looseCard = nodeByAttributeId.get("loose-card");
ok(row);
ok(looseCard);

function run(intent: LayersPanelMoveIntent, lockedIds = new Set<string>()) {
  const writes: Array<{
    content: string;
    options?: { forcePreviewFullDocument?: boolean };
  }> = [];
  let selectedLayerIds: string[] = [];
  const owners = new Map(
    projection.nodes.map((node) => [
      node.id,
      { fileId, node, sourceProjection: projection, tree, runtimeOnly: false },
    ]),
  );
  const moveContext = {
    codeLayerOwnerByNodeId: owners,
    effectiveCodeLayerState: { lockedIds, hiddenIds: new Set<string>() },
    files: [{ id: fileId, content }] as never,
    visualScreenFileIds: new Set<string>(),
  };
  runLayerMove(
    {
      ...moveContext,
      activeFile: { id: fileId, content } as never,
      applyFileContentUpdate: (id, nextContent, options) => {
        const prepared = prepareCanonicalSourceContent(nextContent, {
          fileId: id,
          fileType: "html",
        });
        writes.push({ content: prepared.content, options });
        return {
          status: "accepted" as const,
          content: prepared.content,
          nodeIdMap: prepared.nodeIdMap,
        };
      },
      canEditDesign: true,
      canMoveLayer: (candidate) =>
        runCanMoveLayer(
          { ...moveContext, lockedLayerIds: lockedIds },
          candidate,
        ),
      getFreshActiveContent: () => content,
      getScreenContent: () => content,
      handleLayerMoveToScreen: () => {},
      handleScreenLayerMove: () => {},
      recordContentHistoryEntry: () => {},
      recordLocalContentHistoryEntry: () => {},
      runtimeStructureMoveRevisionRef: { current: 0 },
      sendRuntimeLayerMoveSemanticHandoff: () => false,
      setExpandedLayerIds: () => {},
      setRuntimeStructureMoveRequest: () => {},
      setSelectedElement: () => {},
      setSelectedLayerIdsState: (value) => {
        selectedLayerIds =
          typeof value === "function" ? value(selectedLayerIds) : value;
      },
      t: (key) => key,
      viewModeRef: { current: "overview" },
    },
    intent,
  );
  return { selectedLayerIds, writes };
}

describe("layer move preview scope", () => {
  const reorder: LayersPanelMoveIntent = {
    draggedIds: [cardA.id],
    targetId: cardB.id,
    placement: "after",
  };

  it("repaints the parent after reordering siblings", () => {
    const { writes } = run(reorder);
    expect(writes).toHaveLength(1);
    expect(writes[0]?.options).toMatchObject({
      forcePreviewFullDocument: true,
    });
  });

  it("repaints the parent after duplicate-at-drop inserts a sibling", () => {
    const { selectedLayerIds, writes } = run({ ...reorder, duplicate: true });
    expect(writes).toHaveLength(1);
    const [write] = writes;
    ok(write);
    expect(write.options).toMatchObject({
      forcePreviewFullDocument: true,
    });
    const ownedProjection = buildCodeLayerProjection(write.content, { source });
    expect(selectedLayerIds).toHaveLength(1);
    expect(
      ownedProjection.nodes.some((node) => node.id === selectedLayerIds[0]),
    ).toBe(true);
  });

  it("does not move part of a block dropped onto a descendant of the block", () => {
    const { writes } = run({
      draggedIds: [row.id, looseCard.id],
      targetId: cardA.id,
      placement: "after",
    });
    expect(writes).toEqual([]);
  });

  it("does not accept a layer inside a locked container", () => {
    const { writes } = run(
      {
        draggedIds: [looseCard.id],
        targetId: row.id,
        placement: "inside",
      },
      new Set([row.id, cardA.id, cardB.id]),
    );
    expect(writes).toEqual([]);
  });

  it("still reorders beside a locked sibling", () => {
    const { writes } = run(reorder, new Set([cardB.id]));
    expect(writes).toHaveLength(1);
    const [write] = writes;
    ok(write);
    const updated = buildCodeLayerProjection(write.content, { source });
    expect(updated.nodes.find((node) => node.id === row.id)?.children).toEqual([
      cardB.id,
      cardA.id,
    ]);
  });
});
