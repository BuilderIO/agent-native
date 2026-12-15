/**
 * migrate-board-objects-to-file
 *
 * Lazy, idempotent migration that converts the legacy designs.data.boardObjects
 * JSON blob into the new board file architecture.
 *
 * ## What it does
 *
 * 1. Guards on boardFileId already set — returns early if the migration has
 *    already run (idempotent).
 * 2. Reads designs.data.boardObjects and converts each entry into an HTML
 *    fragment via boardObjectEntryToHtmlFragment, preserving negative left/top
 *    coordinates exactly (no clamping).
 * 3. Inserts the fragments as direct <body> children of a new __board__.html
 *    design file (or merges into an existing one if somehow already present).
 * 4. Reserves one stable file id in designs.data, then upserts the board file.
 * 5. Finalizes boardFileId and nulls boardObjects through a retryable mutation.
 *
 * ## Contract
 *
 * - Requires editor access on the design.
 * - SCHEMA ADDITIVE ONLY — no columns are dropped or renamed; only designs.data
 *   JSON keys change.
 * - Safe to call on designs with no board objects: creates the board file with
 *   an empty body and sets boardFileId.
 *
 * ## Trigger
 *
 * Called by DesignEditor on design open when designs.data.boardFileId is absent.
 */

import { defineAction, fail } from "@agent-native/core/action";
import { seedFromText } from "@agent-native/core/collab";
import { injectDocumentMarkup } from "@agent-native/core/shared";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { mutateDesignData } from "../server/lib/design-data-mutation.js";
import { ensureDesignPages } from "../server/lib/design-pages.js";
import { snapshotDesignBeforeAgentEdit } from "../server/lib/design-versions.js";
import {
  assertVisualEditBoardFileCount,
  assertVisualEditBoardFileSize,
} from "../server/lib/visual-edit-capability.js";
import {
  readLiveSourceFile,
  withDesignSourceMutationTransaction,
  writeInlineSourceFile,
} from "../server/source-workspace.js";
import {
  BOARD_FILENAME,
  backfillBoardPrimitiveMarkers,
  boardFilenameForPage,
  boardObjectEntryToHtmlFragment,
  emptyBoardHtml,
} from "../shared/board-file.js";
import { parseBoardObjects } from "../shared/board-objects.js";
import { ensureCodeLayerNodeIdsInHtml } from "../shared/code-layer.js";
import { designOutputWriteReceipt } from "../shared/generation-output-receipt.js";

const sourceFileColumns = {
  id: schema.designFiles.id,
  designId: schema.designFiles.designId,
  filename: schema.designFiles.filename,
  fileType: schema.designFiles.fileType,
  content: schema.designFiles.content,
  createdAt: schema.designFiles.createdAt,
  updatedAt: schema.designFiles.updatedAt,
};

function prepareBoardSeed(html: string, fileId: string) {
  return ensureCodeLayerNodeIdsInHtml(html, {
    source: { kind: "design-file", fileId },
  }).content;
}

async function ensurePageBoardFile(designId: string, pageId: string) {
  const db = getDb();
  const filename = boardFilenameForPage(pageId);
  const existingRows = await db
    .select({ id: schema.designFiles.id })
    .from(schema.designFiles)
    .where(
      and(
        eq(schema.designFiles.designId, designId),
        eq(schema.designFiles.filename, filename),
      ),
    )
    .limit(1);
  for (const row of existingRows) {
    return {
      designId,
      migrated: false,
      boardFileId: row.id,
      reason: "The page already has its board file.",
      _receipt: designOutputWriteReceipt(designId, 0),
    };
  }
  const boardFileId = nanoid();
  const boardHtml = prepareBoardSeed(emptyBoardHtml(), boardFileId);
  const now = new Date().toISOString();
  await withDesignSourceMutationTransaction(designId, async (tx) => {
    await assertVisualEditBoardFileCount(designId, tx);
    await tx.insert(schema.designFiles).values({
      id: boardFileId,
      designId,
      filename,
      fileType: "html",
      content: boardHtml,
      pageId,
      createdAt: now,
      updatedAt: now,
    });
  });
  await seedFromText(boardFileId, boardHtml);
  return {
    designId,
    migrated: true,
    boardFileId,
    message: `Created empty board file ${boardFileId} for page ${pageId}.`,
    _receipt: designOutputWriteReceipt(designId, 1),
  };
}

export default defineAction({
  description:
    "Migrate the legacy boardObjects blob (designs.data.boardObjects) into the " +
    "new board file architecture. Creates a __board__.html design file, writes " +
    "each board object as an absolute-positioned HTML element (preserving " +
    "negative coordinates), stores boardFileId in designs.data, and nulls " +
    "boardObjects. Idempotent — returns immediately if boardFileId is already " +
    "set. Requires editor access on the design.",
  automatic: true,
  schema: z.object({
    designId: z
      .string()
      .describe("Design project ID to migrate board objects for."),
    pageId: z
      .string()
      .optional()
      .describe(
        "A page other than the first. Gives that page its own empty board file and returns its id; the design's boardFileId stays the first page's board.",
      ),
  }),
  capabilityScopes: ["visual-edit"],
  mcpTool: "search",
  run: async ({ designId, pageId }, context) => {
    await assertAccess("design", designId, "editor");
    await snapshotDesignBeforeAgentEdit(designId, context);

    const db = getDb();

    if (pageId) {
      const pages = await ensureDesignPages(designId);
      if (!pages.some((page) => page.id === pageId)) {
        fail("Page not found", { errorCode: "not_found", statusCode: 404 });
      }
      if (pages[0]?.id !== pageId) {
        return ensurePageBoardFile(designId, pageId);
      }
    }

    const existingBoards = await db
      .select({
        id: schema.designFiles.id,
        pageId: schema.designFiles.pageId,
      })
      .from(schema.designFiles)
      .where(
        and(
          eq(schema.designFiles.designId, designId),
          eq(schema.designFiles.filename, BOARD_FILENAME),
        ),
      )
      .limit(1);
    const preexistingBoardFile = existingBoards.length
      ? existingBoards[0]
      : undefined;
    if (
      pageId &&
      preexistingBoardFile?.pageId &&
      preexistingBoardFile.pageId !== pageId
    ) {
      return ensurePageBoardFile(designId, pageId);
    }
    const proposedBoardFileId = preexistingBoardFile?.id ?? nanoid();
    const reservation = await mutateDesignData({
      designId,
      mutate: (current) => {
        if (
          (typeof current.boardFileId === "string" && current.boardFileId) ||
          (typeof current.boardFileMigrationId === "string" &&
            current.boardFileMigrationId)
        ) {
          return current;
        }
        return { ...current, boardFileMigrationId: proposedBoardFileId };
      },
      isApplied: (current) =>
        Boolean(
          (typeof current.boardFileId === "string" && current.boardFileId) ||
          (typeof current.boardFileMigrationId === "string" &&
            current.boardFileMigrationId),
        ),
    });
    const parsed = reservation.data;

    if (
      typeof parsed["boardFileId"] === "string" &&
      parsed["boardFileId"].length > 0
    ) {
      const existingBoardFileId = parsed["boardFileId"] as string;

      const [boardFileRow] = await db
        .select(sourceFileColumns)
        .from(schema.designFiles)
        .where(eq(schema.designFiles.id, existingBoardFileId))
        .limit(1);

      if (boardFileRow) {
        const live = await readLiveSourceFile(boardFileRow);
        const originalContent = live.content;
        const needsBackfill =
          originalContent.includes("data-agent-native-node-id=") &&
          !originalContent.includes("data-an-primitive=");

        if (needsBackfill) {
          const backfilledContent =
            backfillBoardPrimitiveMarkers(originalContent);
          const write = await writeInlineSourceFile({
            designId,
            file: boardFileRow,
            content: backfilledContent,
            expectedVersionHash: live.versionHash,
          });

          return {
            designId,
            migrated: false,
            boardFileId: existingBoardFileId,
            reason:
              "boardFileId already set — backfilled missing data-an-primitive markers.",
            _receipt: designOutputWriteReceipt(designId, write.changed ? 1 : 0),
          };
        }
      }

      return {
        designId,
        migrated: false,
        boardFileId: existingBoardFileId,
        reason: "boardFileId already set — migration already complete.",
        _receipt: designOutputWriteReceipt(designId, 0),
      };
    }

    const boardObjects = parseBoardObjects(parsed["boardObjects"]);
    const entries = Object.values(boardObjects);

    let boardHtml = emptyBoardHtml();
    if (entries.length > 0) {
      const fragments = entries
        .sort((a, b) => {
          const az = a.geometry.z ?? 0;
          const bz = b.geometry.z ?? 0;
          if (az !== bz) return az - bz;
          return a.createdAt < b.createdAt ? -1 : 1;
        })
        .map((entry) => boardObjectEntryToHtmlFragment(entry))
        .join("\n");

      boardHtml = injectDocumentMarkup(boardHtml, `${fragments}\n`);
    }

    const now = new Date().toISOString();

    const reservationId =
      typeof parsed.boardFileMigrationId === "string" &&
      parsed.boardFileMigrationId
        ? parsed.boardFileMigrationId
        : proposedBoardFileId;
    const boardFiles = await db
      .select(sourceFileColumns)
      .from(schema.designFiles)
      .where(
        and(
          eq(schema.designFiles.designId, designId),
          eq(schema.designFiles.filename, BOARD_FILENAME),
        ),
      )
      .limit(1);
    const existingBoardFile = boardFiles.length ? boardFiles[0] : undefined;
    const boardFileId = existingBoardFile?.id ?? reservationId;
    let outputFileCount = 0;
    if (!existingBoardFile && entries.length === 0) {
      boardHtml = prepareBoardSeed(boardHtml, boardFileId);
    }
    assertVisualEditBoardFileSize(boardHtml);

    if (existingBoardFile) {
      const live = await readLiveSourceFile(existingBoardFile);
      const write = await writeInlineSourceFile({
        designId,
        file: existingBoardFile,
        content: boardHtml,
        expectedVersionHash: live.versionHash,
      });
      outputFileCount = write.changed ? 1 : 0;
    } else {
      try {
        await withDesignSourceMutationTransaction(designId, async (tx) => {
          await assertVisualEditBoardFileCount(designId, tx);
          await tx.insert(schema.designFiles).values({
            id: boardFileId,
            designId,
            filename: BOARD_FILENAME,
            fileType: "html",
            content: boardHtml,
            createdAt: now,
            updatedAt: now,
          });
        });
        outputFileCount = 1;
      } catch (error) {
        const [concurrentBoardFile] = await db
          .select({ id: schema.designFiles.id })
          .from(schema.designFiles)
          .where(eq(schema.designFiles.id, boardFileId))
          .limit(1);
        if (!concurrentBoardFile) throw error;
      }

      await seedFromText(boardFileId, boardHtml);
    }

    await mutateDesignData({
      designId,
      mutate: (current) => {
        if (typeof current.boardFileId === "string" && current.boardFileId) {
          return current;
        }
        const next: Record<string, unknown> = {
          ...current,
          boardFileId,
          boardObjects: null,
        };
        delete next.boardFileMigrationId;
        return next;
      },
      isApplied: (current) => current.boardFileId === boardFileId,
    });

    return {
      designId,
      migrated: true,
      boardFileId,
      migratedObjectCount: entries.length,
      message:
        entries.length > 0
          ? `Migrated ${entries.length} board object(s) to board file ${boardFileId}.`
          : `Created empty board file ${boardFileId} (no legacy board objects).`,
      _receipt: designOutputWriteReceipt(designId, outputFileCount),
    };
  },
});
