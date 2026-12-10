import { callAction } from "@agent-native/core/client/hooks";
import { stripBoardSurfaceOffsetFromCoord } from "@shared/board-file";
import { sourceContentHash } from "@shared/source-workspace";

import { getLivePreviewDocument } from "../live-layer-move-layout";
import type { CanMoveLayerArgs } from "./can-move-layer";

type PageMoveArgs = Pick<
  CanMoveLayerArgs,
  | "codeLayerOwnerByNodeId"
  | "effectiveCodeLayerState"
  | "liveScreenIds"
  | "lockedLayerIds"
  | "visualScreenFileIds"
> & {
  canEditDesign: boolean;
  designSourceType: string;
  boardFileId: string | undefined;
};

export function canMoveLayersToPage(args: PageMoveArgs, ids: string[]) {
  return (
    args.canEditDesign &&
    ids.length > 0 &&
    ids.every((id) => {
      if (args.lockedLayerIds.has(id)) return false;
      if (args.visualScreenFileIds.has(id)) return id !== args.boardFileId;
      const owner = args.codeLayerOwnerByNodeId.get(id);
      return (
        args.designSourceType === "inline" &&
        owner &&
        !owner.runtimeOnly &&
        !args.liveScreenIds?.has(owner.fileId) &&
        !args.lockedLayerIds.has(owner.fileId) &&
        !args.effectiveCodeLayerState.lockedIds.has(id) &&
        !["head", "html", "body"].includes(owner.node.tag)
      );
    })
  );
}

export async function moveLayersToPage(
  args: PageMoveArgs &
    Omit<Parameters<typeof getLivePreviewDocument>[0], "fileId"> & {
      designId: string;
      sourcePageId: string;
      pageId: string;
      getScreenContent: (id: string) => string;
      flush: () => Promise<void>;
    },
  ids: string[],
) {
  const frameIds = ids.filter((id) => args.visualScreenFileIds.has(id));
  const layers = ids
    .filter((id) => !args.visualScreenFileIds.has(id))
    .map((id) => {
      const owner = args.codeLayerOwnerByNodeId.get(id);
      if (!owner) throw new Error("The dragged layer is no longer available.");
      const { node, fileId } = owner;
      const nodeId = node.dataAttributes["data-agent-native-node-id"];
      const preview = getLivePreviewDocument({ ...args, fileId });
      const element =
        preview.status === "resolved"
          ? preview.document.querySelector(
              nodeId
                ? `[data-agent-native-node-id="${CSS.escape(nodeId)}"]`
                : node.path,
            )
          : null;
      const rect = element?.getBoundingClientRect();
      const board = fileId === args.boardFileId;
      const bounds =
        rect &&
        rect.width > 0 &&
        rect.height > 0 &&
        !(board && element?.parentElement?.localName === "body")
          ? {
              x: board ? stripBoardSurfaceOffsetFromCoord(rect.x) : rect.x,
              y: board ? stripBoardSurfaceOffsetFromCoord(rect.y) : rect.y,
              width: rect.width,
              height: rect.height,
            }
          : undefined;
      return {
        fileId,
        ...(nodeId
          ? { nodeId }
          : {
              path: node.path,
              versionHash: sourceContentHash(args.getScreenContent(fileId)),
            }),
        bounds,
      };
    });
  await args.flush();
  await callAction("move-layers-to-page", {
    designId: args.designId,
    sourcePageId: args.sourcePageId,
    pageId: args.pageId,
    frameIds,
    layers,
  });
}
