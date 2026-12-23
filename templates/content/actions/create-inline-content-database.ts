import { defineAction } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  announceContentRecordsCreated,
  contentRecordOrigin,
  type CreatedContentRecord,
} from "../server/lib/content-record-events.js";
import type { CreateInlineDatabaseResponse } from "../shared/api.js";
import { tableCollectionSeedSchema } from "../shared/table-collection-seed.js";
import { getContentDatabaseResponse } from "./_database-utils.js";
import { nanoid } from "./_property-utils.js";
import { seedCollectionFromTable } from "./_table-collection-seed.js";
import {
  createContentDatabaseRecord,
  databaseTitleForPage,
  resolveContentDatabaseSpace,
} from "./create-content-database.js";

function createInlineDatabaseBlockId(): string {
  return `inline-database-${nanoid(8)}`;
}

export default defineAction({
  description:
    "Create a content collection owned by an inline collection block in a host page.",
  schema: z.object({
    hostDocumentId: z.string().describe("Host page document ID"),
    title: z.string().optional().describe("Collection title"),
    description: z.string().optional().describe("Stable collection guidance"),
    newDocumentId: z.string().min(1).optional(),
    ownerBlockId: z.string().min(1).optional(),
    table: tableCollectionSeedSchema
      .optional()
      .describe(
        "A page table to fill the collection with, when one is turned into it: each row's first cell titles its row, and each later column becomes a text property",
      ),
  }),
  mcpTool: "search",
  run: async (
    {
      hostDocumentId,
      title,
      description,
      newDocumentId,
      ownerBlockId: requestedOwnerBlockId,
      table,
    },
    ctx,
  ): Promise<CreateInlineDatabaseResponse> => {
    const db = getDb();
    const ownerBlockId = requestedOwnerBlockId ?? createInlineDatabaseBlockId();
    let databaseId: string | null = null;
    let databaseDocumentId: string | null = null;
    let seeded: CreatedContentRecord[] = [];
    const spaceId = await resolveContentDatabaseSpace(
      { parentId: hostDocumentId },
      db,
    );

    await db.transaction(async (tx) => {
      databaseId = await createContentDatabaseRecord(
        {
          parentId: hostDocumentId,
          title: databaseTitleForPage(title),
          description,
          newDocumentId,
        },
        { db: tx, spaceId },
      );

      const [updated] = await tx
        .update(schema.contentDatabases)
        .set({
          ownerDocumentId: hostDocumentId,
          ownerBlockId,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(schema.contentDatabases.id, databaseId))
        .returning({
          documentId: schema.contentDatabases.documentId,
        });

      if (!updated?.documentId) {
        throw new Error("Inline database was not created.");
      }
      databaseDocumentId = updated.documentId;
      if (table) seeded = await seedCollectionFromTable(tx, databaseId, table);
    });
    await announceContentRecordsCreated(
      seeded,
      contentRecordOrigin(ctx, "import"),
    );

    if (!databaseId || !databaseDocumentId) {
      throw new Error("Inline database was not created.");
    }

    const { database } = await getContentDatabaseResponse(databaseId);
    await writeAppState("refresh-signal", { ts: Date.now() });

    return {
      database,
      block: {
        databaseId,
        databaseDocumentId,
        ownerBlockId,
      },
    };
  },
});
