import { defineAction, fail } from "@agent-native/core/action";
import {
  agentEnterDocument,
  agentLeaveDocument,
} from "@agent-native/core/collab";
import { type DbExec, sql } from "@agent-native/core/db";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  effectivePageId,
  readDesignPages,
} from "../server/lib/design-pages.js";
import { snapshotDesignBeforeAgentEdit } from "../server/lib/design-versions.js";
import {
  getDesignSourceMutationExec,
  readLiveSourceFile,
  withDesignSourceMutationTransaction,
  writeInlineSourceFilesBatch,
} from "../server/source-workspace.js";
import {
  BOARD_FILENAME,
  boardFilenameForPage,
  isBoardFile,
} from "../shared/board-file.js";
import {
  buildCodeLayerProjection,
  ensureCodeLayerNodeIdInHtml,
  moveNodeBetweenDocuments,
  applyVisualEdit,
} from "../shared/code-layer.js";
import { designSourceTypeFromData } from "../shared/source-mode.js";
import migrateBoard from "./migrate-board-objects-to-file.js";

function conflict(): never {
  fail("The selected layers or pages changed. Refresh the design and retry.", {
    errorCode: "design_edit_conflict",
    statusCode: 409,
  });
}

export default defineAction({
  description:
    "Move selected frames and authored layers between pages of one design. Use file IDs for frames and source file plus node ID for nested layers, ordered back to front. For an unstamped layer supply its path and source versionHash. Nested layers become canvas objects on the destination page.",
  schema: z.object({
    designId: z.string().min(1),
    sourcePageId: z.string().min(1),
    pageId: z.string().min(1),
    frameIds: z.array(z.string().min(1)),
    layers: z.array(
      z.object({
        fileId: z.string().min(1),
        nodeId: z.string().min(1).optional(),
        versionHash: z.string().optional(),
        path: z.string().min(1).optional(),
        bounds: z
          .object({
            x: z.number(),
            y: z.number(),
            width: z.number().positive(),
            height: z.number().positive(),
          })
          .optional(),
      }),
    ),
  }),
  outputSchema: z.object({
    pageId: z.string(),
    frameIds: z.array(z.string()),
    nodeIds: z.array(z.string()),
  }),
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpTool: "search",
  http: { method: "POST" },
  run: async (
    { designId, sourcePageId, pageId, frameIds, layers },
    context,
  ) => {
    const access = await assertAccess("design", designId, "editor");
    const pages = await readDesignPages(designId);
    const sourceIds = [...new Set(layers.map((layer) => layer.fileId))];
    const ids = [...frameIds, ...sourceIds];
    if (
      !ids.length ||
      new Set(ids).size !== ids.length ||
      sourcePageId === pageId ||
      ![pageId, sourcePageId].every((id) =>
        pages.some((page) => page.id === id),
      )
    )
      conflict();
    const verifyAndMoveFrames = async (tx: DbExec) => {
      const targets = await tx.execute(
        sql`SELECT id FROM design_pages WHERE design_id = ${sql.value(designId)} AND id IN ${sql.in([sourcePageId, pageId])} FOR UPDATE`,
      );
      if (targets.rows.length !== 2) conflict();
      const sources = await tx.execute(
        sql`SELECT id, filename, file_type, page_id FROM design_files WHERE design_id = ${sql.value(designId)} AND id IN ${sql.in(ids)} FOR UPDATE`,
      );
      if (sources.rows.length !== ids.length) conflict();
      for (const row of sources.rows) {
        const file = row as {
          id: string;
          filename: string;
          file_type: string;
          page_id: string | null;
        };
        if (
          effectivePageId(file.page_id, pages) !== sourcePageId ||
          (frameIds.includes(file.id) &&
            (isBoardFile(file.filename) || file.file_type !== "html"))
        )
          conflict();
      }
      if (frameIds.length)
        await tx.execute(
          sql`UPDATE design_files SET page_id = ${sql.value(pageId)} WHERE design_id = ${sql.value(designId)} AND id IN ${sql.in(frameIds)}`,
        );
    };
    await snapshotDesignBeforeAgentEdit(designId, context);
    if (!layers.length) {
      await withDesignSourceMutationTransaction(designId, (tx) =>
        verifyAndMoveFrames(getDesignSourceMutationExec(tx)),
      );
      return { pageId, frameIds, nodeIds: [] };
    }
    if (designSourceTypeFromData(access.resource.data) !== "inline") conflict();
    const files = schema.designFiles;
    const db = getDb();
    const boards = await db
      .select({ id: files.id, pageId: files.pageId })
      .from(files)
      .where(
        and(
          eq(files.designId, designId),
          inArray(files.filename, [
            BOARD_FILENAME,
            boardFilenameForPage(pageId),
          ]),
        ),
      );
    const board = boards.find(
      (file) => effectivePageId(file.pageId, pages) === pageId,
    );
    const destId =
      board?.id ??
      (await migrateBoard.run({ designId, pageId }, context)).boardFileId;
    if (!destId || ids.includes(destId)) conflict();
    const rows = await db
      .select({
        id: files.id,
        designId: files.designId,
        filename: files.filename,
        fileType: files.fileType,
        content: files.content,
        createdAt: files.createdAt,
        updatedAt: files.updatedAt,
        pageId: files.pageId,
      })
      .from(files)
      .where(
        and(
          eq(files.designId, designId),
          eq(files.fileType, "html"),
          inArray(files.id, [...sourceIds, destId]),
        ),
      );
    const batch = await Promise.all(
      rows.map(async (row) => {
        const live = await readLiveSourceFile(row);
        return {
          file: { ...row, content: live.content },
          content: live.content,
          expectedVersionHash: live.versionHash,
        };
      }),
    );
    const byId = new Map(batch.map((item) => [item.file.id, item]));
    const dest = byId.get(destId);
    if (
      !dest ||
      !isBoardFile(dest.file.filename) ||
      effectivePageId(dest.file.pageId, pages) !== pageId
    )
      conflict();
    const moves = layers.map((layer) => {
      const source = byId.get(layer.fileId);
      if (
        !source ||
        (!layer.nodeId &&
          (!layer.path || layer.versionHash !== source.expectedVersionHash)) ||
        effectivePageId(source.file.pageId, pages) !== sourcePageId
      )
        conflict();
      const projection = buildCodeLayerProjection(source.content);
      const node = projection.nodes.find((n) =>
        layer.nodeId
          ? n.dataAttributes["data-agent-native-node-id"] === layer.nodeId
          : n.path === layer.path,
      );
      if (!node || ["html", "body", "head"].includes(node.tag)) conflict();
      const stamped = ensureCodeLayerNodeIdInHtml(source.content, node.id);
      if (!stamped.nodeId) conflict();
      source.content = stamped.content;
      return {
        source,
        nodeId: stamped.nodeId,
        bounds: layer.bounds,
        style: node.style,
      };
    });
    const nodeIds: string[] = [];
    for (const { source, nodeId, bounds, style } of moves) {
      const moved = moveNodeBetweenDocuments(source.content, dest.content, {
        nodeId,
      });
      if (moved.status !== "applied" || !moved.movedNodeId) conflict();
      source.content = moved.sourceHtml;
      dest.content = moved.destHtml;
      nodeIds.push(moved.movedNodeId);
      if (
        !bounds &&
        isBoardFile(source.file.filename) &&
        style.position === "absolute"
      )
        continue;
      const placement = {
        position: "absolute",
        left: bounds ? `${bounds.x}px` : (style.left ?? "0px"),
        top: bounds ? `${bounds.y}px` : (style.top ?? "0px"),
        ...(bounds
          ? { width: `${bounds.width}px`, height: `${bounds.height}px` }
          : {}),
      };
      for (const [property, value] of Object.entries(placement)) {
        const patch = applyVisualEdit(dest.content, {
          kind: "style",
          target: { nodeId: moved.movedNodeId },
          property,
          value,
        });
        if (patch.result.status !== "applied") conflict();
        dest.content = patch.content;
      }
    }
    for (const item of batch) agentEnterDocument(item.file.id);
    try {
      await writeInlineSourceFilesBatch({
        designId,
        files: batch,
        afterFilesPersist: verifyAndMoveFrames,
      });
    } finally {
      for (const item of batch) agentLeaveDocument(item.file.id);
    }
    return { pageId, frameIds, nodeIds };
  },
});
