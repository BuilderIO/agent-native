import { defineAction, fail } from "@agent-native/core/action";
import {
  getRequestUserEmail,
  getRequestOrgId,
} from "@agent-native/core/server/request-context";
import { resolveAccess } from "@agent-native/core/sharing";
import { nanoid } from "nanoid";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { designDataForAccessRole } from "../server/lib/design-data-access.js";
import { readDesignFilesInEditorOrder } from "../server/lib/design-file-order.js";
import { readDesignPages } from "../server/lib/design-pages.js";
import { boardFilenameForPage } from "../shared/board-file.js";
import { designOutputWriteReceipt } from "../shared/generation-output-receipt.js";
import { annotateScreenHtmlForPersist } from "../shared/screen-annotation.js";
import { trackDesignCreated } from "./_design-tracking.js";

export default defineAction({
  description:
    "Duplicate an existing design project, creating a deep copy with new IDs " +
    "for the design and all its files. Returns the new design's ID and title.",
  schema: z.object({
    id: z.string().describe("Source design ID to duplicate"),
    title: z
      .string()
      .optional()
      .describe("Title for the copy (defaults to 'Copy of ...')"),
  }),
  mcpTool: "search",
  run: async ({ id, title }, ctx) => {
    const access = await resolveAccess("design", id);
    if (!access) {
      fail(`Design not found: ${id}`, {
        errorCode: "design_not_found",
        statusCode: 404,
      });
    }

    const source = access.resource;
    const db = getDb();
    const newId = nanoid();
    const now = new Date();
    const timestamp = now.toISOString();
    const newTitle = title || `Copy of ${source.title}`;

    const files = await readDesignFilesInEditorOrder(db, id);

    const idMap = new Map<string, string>(
      files.map((file) => [file.id, nanoid()]),
    );

    const sourcePages = await readDesignPages(id);
    const pageIdMap = new Map<string, string>(
      sourcePages.map((page) => [page.id, nanoid()]),
    );

    // The copy never inherits the source's localhost bridge or preview tokens.
    const sourceData = designDataForAccessRole(source.data, "viewer");
    if (typeof sourceData !== "string") {
      fail(
        "This design's data could not be read, so it cannot be duplicated.",
        {
          errorCode: "design_data_unreadable",
          statusCode: 500,
        },
      );
    }

    let newData = sourceData;
    const parsed = JSON.parse(sourceData);
    if (parsed && typeof parsed === "object" && parsed.canvasFrames) {
      const remapped: Record<string, unknown> = {};
      for (const [oldId, geometry] of Object.entries(parsed.canvasFrames)) {
        const newFileId = idMap.get(oldId);
        remapped[newFileId ?? oldId] = geometry;
      }
      newData = JSON.stringify({ ...parsed, canvasFrames: remapped });
    }
    const parsedBoardId = parsed?.boardFileId;
    if (typeof parsedBoardId === "string" && idMap.has(parsedBoardId)) {
      newData = JSON.stringify({
        ...JSON.parse(newData),
        boardFileId: idMap.get(parsedBoardId),
      });
    }

    const orgId = getRequestOrgId() || null;
    const ownerEmail = (() => {
      const e = getRequestUserEmail();
      if (!e) {
        fail("Sign in to duplicate a design.", {
          errorCode: "unauthenticated",
          statusCode: 401,
        });
      }
      return e;
    })();

    await db.transaction(async (tx) => {
      await tx.insert(schema.designs).values({
        id: newId,
        title: newTitle,
        description: source.description,
        projectType: source.projectType,
        data: newData,
        ownerEmail,
        orgId,
        visibility: orgId ? "org" : "private",
        createdAt: timestamp,
        updatedAt: timestamp,
      });

      if (sourcePages.length > 0) {
        await tx.insert(schema.designPages).values(
          sourcePages.map((page) => ({
            id: pageIdMap.get(page.id) ?? nanoid(),
            designId: newId,
            name: page.name,
            position: page.position,
            createdAt: timestamp,
            updatedAt: timestamp,
          })),
        );
      }

      if (files.length > 0) {
        const firstFileCreatedAt = now.getTime() - files.length + 1;
        await tx.insert(schema.designFiles).values(
          files.map((file, index) => {
            const copiedPageId = file.pageId
              ? pageIdMap.get(file.pageId)
              : undefined;
            const isPageBoard =
              file.pageId !== null &&
              file.pageId !== undefined &&
              file.filename === boardFilenameForPage(file.pageId);
            return {
              id: idMap.get(file.id) ?? nanoid(),
              designId: newId,
              filename:
                isPageBoard && copiedPageId
                  ? boardFilenameForPage(copiedPageId)
                  : file.filename,
              fileType: file.fileType,
              pageId: copiedPageId ?? null,
              content: annotateScreenHtmlForPersist(
                file.content,
                file.fileType,
              ),
              createdAt: new Date(firstFileCreatedAt + index).toISOString(),
              updatedAt: timestamp,
            };
          }),
        );
      }
    });

    await trackDesignCreated(
      newId,
      {
        creationMethod: "duplicate",
        projectType: source.projectType,
        sourceDesignId: id,
      },
      ctx,
    );

    return {
      id: newId,
      title: newTitle,
      fileCount: files.length,
      _receipt: designOutputWriteReceipt(newId, files.length),
    };
  },
});
