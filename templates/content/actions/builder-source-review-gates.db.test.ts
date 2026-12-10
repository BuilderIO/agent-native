import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  runRecurringSweepHandlers,
  runWithRequestContext,
} from "@agent-native/core/server";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { BUILDER_CMS_SAFE_WRITE_MODEL } from "../shared/api";
import {
  BUILDER_CMS_BODY_BLOCKS_HASH_KEY,
  BUILDER_CMS_BODY_CONTENT_KEY,
} from "./_builder-cms-source-adapter";
import {
  registerMemoryPrivateBlobProvider,
  storedExecutionPayload,
} from "./_builder-private-blob.test-fixture";

const TEST_DB_PATH = join(
  tmpdir(),
  `builder-source-review-gates-${process.pid}-${Date.now()}.pglite`,
);

const OWNER = "owner@example.com";
const privateBlobs = registerMemoryPrivateBlobProvider();

const heavySnapshotReads = vi.hoisted(() => ({
  review: 0,
  target: 0,
  allSources: 0,
  omitTargetRows: false,
  reviewDocumentScopes: [] as Array<string[] | null>,
  documentScopes: [] as Array<string[] | null>,
}));
vi.mock("./_database-source-utils.js", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("./_database-source-utils.js")>();
  return {
    ...original,
    getContentDatabaseSourceSnapshotForReview: async (
      ...args: Parameters<
        typeof original.getContentDatabaseSourceSnapshotForReview
      >
    ) => {
      heavySnapshotReads.review += 1;
      heavySnapshotReads.reviewDocumentScopes.push(
        args[2] ? [...args[2]] : null,
      );
      const snapshot = await original.getContentDatabaseSourceSnapshotForReview(
        ...args,
      );
      return snapshot && heavySnapshotReads.omitTargetRows
        ? { ...snapshot, rows: [] }
        : snapshot;
    },
    getContentDatabaseSourceSnapshotForWrite: async (
      ...args: Parameters<
        typeof original.getContentDatabaseSourceSnapshotForWrite
      >
    ) => {
      heavySnapshotReads.target += 1;
      heavySnapshotReads.documentScopes.push(args[2] ? [...args[2]] : null);
      const snapshot = await original.getContentDatabaseSourceSnapshotForWrite(
        ...args,
      );
      return snapshot && heavySnapshotReads.omitTargetRows
        ? { ...snapshot, rows: [] }
        : snapshot;
    },
    getAllContentDatabaseSourceSnapshots: async (
      ...args: Parameters<typeof original.getAllContentDatabaseSourceSnapshots>
    ) => {
      heavySnapshotReads.allSources += 1;
      return original.getAllContentDatabaseSourceSnapshots(...args);
    },
  };
});

let getDb: () => any;
let schema: typeof import("../server/db/schema.js");
let prepareReview: typeof import("./prepare-builder-source-review.js").default;
let previewReview: typeof import("./preview-builder-source-review.js").default;
let prepareExecution: typeof import("./prepare-builder-source-execution.js").default;
let validateExecution: typeof import("./validate-builder-source-execution.js").default;
let disconnectSource: typeof import("./disconnect-content-database-source.js").default;
let replaceSourceMetadata: typeof import("./_database-source-utils.js").replaceSourceMetadata;
let realExecutionDeps: typeof import("./execute-builder-source-execution.js").realExecutionDeps;
let executeExecution: typeof import("./execute-builder-source-execution.js").default;
let cleanupBuilderPrivatePayload: typeof import("./_builder-cms-blob-custody.js").cleanupBuilderPrivatePayload;
let unregisterBuilderPayloadCleanupSweep: () => void;
let getContentDatabaseSourceSnapshot: typeof import("./_database-source-utils.js").getContentDatabaseSourceSnapshot;
let getContentDatabaseSourceSnapshotForWrite: typeof import("./_database-source-utils.js").getContentDatabaseSourceSnapshotForWrite;
let builderReviewSourceValueTextProjection: typeof import("./_database-source-utils.js").builderReviewSourceValueTextProjection;
let builderBodyHydrationVersion: typeof import("./_database-source-utils.js").builderBodyHydrationVersion;

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  const dbModule = await import("../server/db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  const plugin = (await import("../server/plugins/db.js")).default;
  await plugin(undefined as any);
  prepareReview = (await import("./prepare-builder-source-review.js")).default;
  previewReview = (await import("./preview-builder-source-review.js")).default;
  prepareExecution = (await import("./prepare-builder-source-execution.js"))
    .default;
  validateExecution = (await import("./validate-builder-source-execution.js"))
    .default;
  disconnectSource = (await import("./disconnect-content-database-source.js"))
    .default;
  ({ replaceSourceMetadata } = await import("./_database-source-utils.js"));
  ({ realExecutionDeps, default: executeExecution } =
    await import("./execute-builder-source-execution.js"));
  cleanupBuilderPrivatePayload = (
    await import("./_builder-cms-blob-custody.js")
  ).cleanupBuilderPrivatePayload;
  unregisterBuilderPayloadCleanupSweep = (
    await import("../server/plugins/builder-private-payload-cleanup.js")
  ).registerBuilderPrivatePayloadCleanupSweep();
  ({
    builderBodyHydrationVersion,
    builderReviewSourceValueTextProjection,
    getContentDatabaseSourceSnapshot,
    getContentDatabaseSourceSnapshotForWrite,
  } = await import("./_database-source-utils.js"));
}, 60000);

afterAll(() => {
  unregisterBuilderPayloadCleanupSweep?.();
  privateBlobs.unregister();
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

let counter = 0;

async function asOwner<T>(fn: () => Promise<T>): Promise<T> {
  return runWithRequestContext({ userEmail: OWNER }, fn);
}

function capabilities(liveWritesEnabled: boolean) {
  return JSON.stringify({
    canRefresh: true,
    canCreateChangeSets: true,
    canWriteFields: true,
    canWriteBody: true,
    canPush: true,
    canPull: true,
    canPublish: true,
    canDelete: false,
    canStageLocalRevision: true,
    liveWritesEnabled,
    readOnlyRefresh: true,
  });
}

async function seedBuilderSource(args: {
  sourceTable: string;
  sourceId?: string;
  changeSetState?: "pending_push" | "approved";
  metadata?: Record<string, unknown>;
  unmatched?: boolean;
  lastSourceUpdatedAt?: string;
  bodyChange?: Record<string, unknown>;
}) {
  const db = getDb();
  const now = "2026-06-29T15:00:00.000Z";
  const suffix = `${++counter}_${Math.random().toString(36).slice(2, 7)}`;
  const databaseId = `db_${suffix}`;
  const databaseDocumentId = `doc_db_${suffix}`;
  const itemId = `item_${suffix}`;
  const rowDocumentId = `doc_row_${suffix}`;
  const sourceId = args.sourceId ?? `src_${suffix}`;
  const changeSetId = `change_${suffix}`;

  await db.insert(schema.documents).values([
    {
      id: databaseDocumentId,
      ownerEmail: OWNER,
      title: "Builder review DB",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: rowDocumentId,
      ownerEmail: OWNER,
      title: "Old title",
      createdAt: now,
      updatedAt: now,
    },
  ]);
  await db.insert(schema.contentDatabases).values({
    id: databaseId,
    ownerEmail: OWNER,
    documentId: databaseDocumentId,
    title: "Builder review DB",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseItems).values({
    id: itemId,
    ownerEmail: OWNER,
    databaseId,
    documentId: rowDocumentId,
    position: 0,
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseSources).values({
    id: sourceId,
    ownerEmail: OWNER,
    databaseId,
    sourceType: "builder-cms",
    sourceName: "Builder CMS",
    sourceTable: args.sourceTable,
    capabilitiesJson: capabilities(true),
    metadataJson: JSON.stringify({
      primaryKey: "id",
      titleField: "title",
      writeMode: "stage_only",
      pushMode: "autosave",
      ...args.metadata,
    }),
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseSourceRows).values({
    id: `row_${suffix}`,
    ownerEmail: OWNER,
    sourceId,
    databaseItemId: itemId,
    documentId: rowDocumentId,
    sourceRowId: args.unmatched
      ? `builder-${rowDocumentId}`
      : `entry_${suffix}`,
    sourceQualifiedId: args.unmatched
      ? `builder-cms://${args.sourceTable}/builder-${rowDocumentId}`
      : `builder://${args.sourceTable}/entry_${suffix}`,
    sourceDisplayKey: "Old title",
    provenance: args.unmatched ? "Builder CMS fixture adapter" : "source",
    sourceValuesJson: JSON.stringify({ "data.title": "Old title" }),
    lastSourceUpdatedAt: args.lastSourceUpdatedAt ?? null,
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseSourceChangeSets).values({
    id: changeSetId,
    ownerEmail: OWNER,
    sourceId,
    databaseItemId: itemId,
    documentId: rowDocumentId,
    kind: "field_update",
    direction: "outbound",
    state: args.changeSetState ?? "pending_push",
    pushMode:
      args.metadata?.writeMode === "publish_updates" ? "publish" : "autosave",
    localOnly: 1,
    summary: "Pending local Builder CMS title change.",
    fieldChangesJson: JSON.stringify([
      {
        propertyId: null,
        propertyName: "Title",
        localFieldKey: "title",
        sourceFieldKey: "data.title",
        currentValue: "Old title",
        proposedValue: "New title",
      },
    ]),
    bodyChangeJson: args.bodyChange ? JSON.stringify(args.bodyChange) : null,
    createdAt: now,
    updatedAt: now,
  });

  return {
    databaseId,
    databaseDocumentId,
    rowDocumentId,
    sourceId,
    changeSetId,
  };
}

async function addBuilderPage(
  seeded: { databaseId: string; sourceId: string },
  name: string,
  page: {
    position: number;
    createdAt: string;
    content: string;
    sourceContent: string;
    bodyHydrationVersion?: string;
  },
) {
  const db = getDb();
  const documentId = `${name}_${counter}`;
  const itemId = `${name}_item_${counter}`;
  await db.insert(schema.documents).values({
    id: documentId,
    ownerEmail: OWNER,
    title: name,
    content: page.content,
    createdAt: page.createdAt,
    updatedAt: page.createdAt,
  });
  await db.insert(schema.contentDatabaseItems).values({
    id: itemId,
    ownerEmail: OWNER,
    databaseId: seeded.databaseId,
    documentId,
    position: page.position,
    bodyHydrationStatus: "hydrated",
    bodyHydrationVersion: page.bodyHydrationVersion ?? null,
    createdAt: page.createdAt,
    updatedAt: page.createdAt,
  });
  await db.insert(schema.contentDatabaseSourceRows).values({
    id: `${name}_row_${counter}`,
    ownerEmail: OWNER,
    sourceId: seeded.sourceId,
    databaseItemId: itemId,
    documentId,
    sourceRowId: `${name}_entry_${counter}`,
    sourceQualifiedId: `builder-cms://${BUILDER_CMS_SAFE_WRITE_MODEL}/${name}_entry_${counter}`,
    sourceDisplayKey: name,
    provenance: "Builder CMS read adapter",
    sourceValuesJson: JSON.stringify({
      "data.title": name,
      [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: `${name}-hash`,
      [BUILDER_CMS_BODY_CONTENT_KEY]: page.sourceContent,
    }),
    createdAt: page.createdAt,
    updatedAt: page.createdAt,
  });
  return documentId;
}

describe("Builder source review execution gates", () => {
  it("reads dotted Builder body keys on PGlite", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
    });
    await getDb()
      .update(schema.contentDatabaseSourceRows)
      .set({
        sourceValuesJson: JSON.stringify({
          [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "stored-hash",
          [BUILDER_CMS_BODY_CONTENT_KEY]: "Stored readable body",
        }),
      })
      .where(eq(schema.contentDatabaseSourceRows.sourceId, seeded.sourceId));

    const [projected] = await getDb()
      .select({
        documentId: schema.contentDatabaseSourceRows.documentId,
        sourceRowId: schema.contentDatabaseSourceRows.sourceRowId,
        sourceQualifiedId: schema.contentDatabaseSourceRows.sourceQualifiedId,
        provenance: schema.contentDatabaseSourceRows.provenance,
        currentHash: builderReviewSourceValueTextProjection(
          BUILDER_CMS_BODY_BLOCKS_HASH_KEY,
        ),
        currentContent: builderReviewSourceValueTextProjection(
          BUILDER_CMS_BODY_CONTENT_KEY,
        ),
      })
      .from(schema.contentDatabaseSourceRows)
      .where(eq(schema.contentDatabaseSourceRows.sourceId, seeded.sourceId));

    expect(projected).toMatchObject({
      currentHash: "stored-hash",
      currentContent: "Stored readable body",
    });
  });

  it("discovers body-only review candidates without returning unchanged article bodies", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
    });
    const db = getDb();
    const now = "2026-07-25T12:00:00.000Z";
    const unchangedDocumentId = `unchanged_${counter}`;
    const unchangedItemId = `unchanged_item_${counter}`;

    await db
      .delete(schema.contentDatabaseSourceChangeSets)
      .where(
        eq(schema.contentDatabaseSourceChangeSets.sourceId, seeded.sourceId),
      );
    await db
      .update(schema.documents)
      .set({ content: "Locally changed body", updatedAt: now })
      .where(eq(schema.documents.id, seeded.rowDocumentId));
    await db
      .update(schema.contentDatabaseSourceRows)
      .set({
        sourceValuesJson: JSON.stringify({
          "data.title": "Old title",
          [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "changed-baseline-hash",
          [BUILDER_CMS_BODY_CONTENT_KEY]: "Remote baseline body",
        }),
      })
      .where(eq(schema.contentDatabaseSourceRows.sourceId, seeded.sourceId));
    await db.insert(schema.documents).values({
      id: unchangedDocumentId,
      ownerEmail: OWNER,
      title: "Unchanged article",
      content: "Same body",
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.contentDatabaseItems).values({
      id: unchangedItemId,
      ownerEmail: OWNER,
      databaseId: seeded.databaseId,
      documentId: unchangedDocumentId,
      position: 1,
      bodyHydrationStatus: "hydrated",
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.contentDatabaseSourceRows).values({
      id: `unchanged_row_${counter}`,
      ownerEmail: OWNER,
      sourceId: seeded.sourceId,
      databaseItemId: unchangedItemId,
      documentId: unchangedDocumentId,
      sourceRowId: `unchanged_entry_${counter}`,
      sourceQualifiedId: `builder-cms://${BUILDER_CMS_SAFE_WRITE_MODEL}/unchanged_entry_${counter}`,
      sourceDisplayKey: "Unchanged article",
      provenance: "Builder CMS read adapter",
      sourceValuesJson: JSON.stringify({
        "data.title": "Unchanged article",
        [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "unchanged-baseline-hash",
        [BUILDER_CMS_BODY_CONTENT_KEY]: "Same body",
      }),
      createdAt: now,
      updatedAt: now,
    });

    const response = await asOwner(() =>
      previewReview.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        scope: "all",
      }),
    );

    expect(response.review?.rows.map((row) => row.documentId)).toEqual([
      seeded.rowDocumentId,
    ]);
  });

  it("restores authoritative Builder targets in selected read-only previews", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
    });
    heavySnapshotReads.omitTargetRows = true;
    try {
      const response = await asOwner(() =>
        previewReview.run({
          documentId: seeded.databaseDocumentId,
          sourceId: seeded.sourceId,
          scope: "selected",
          documentIds: [seeded.rowDocumentId],
        }),
      );
      expect(response.review?.rows).toMatchObject([
        {
          changeSetId: seeded.changeSetId,
          targetEntryId: expect.stringMatching(/^entry_/),
          effect: "autosave",
        },
      ]);
    } finally {
      heavySnapshotReads.omitTargetRows = false;
    }
  });

  it("lists a whole-source review's pages without reviewing any for a batch of 0", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
    });

    const response = await asOwner(() =>
      previewReview.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        scope: "all",
        bodyComparison: "text",
        batchSize: 0,
      }),
    );

    expect(response).toMatchObject({
      sourceId: seeded.sourceId,
      review: null,
      changeSetIds: [],
      documentIds: [],
      remainingDocumentIds: [seeded.rowDocumentId],
    });
  });

  it("lists a page whose change was rejected after pages that can still show a row", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
    });
    const db = getDb();
    const now = "2026-07-25T12:00:00.000Z";
    const laterDocumentId = `later_${counter}`;
    const laterItemId = `later_item_${counter}`;
    const changedSourceValues = JSON.stringify({
      "data.title": "Old title",
      [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "changed-baseline-hash",
      [BUILDER_CMS_BODY_CONTENT_KEY]: "Remote baseline body",
    });

    const [seededChange] = await db
      .select()
      .from(schema.contentDatabaseSourceChangeSets)
      .where(eq(schema.contentDatabaseSourceChangeSets.id, seeded.changeSetId));
    await db.insert(schema.contentDatabaseSourceChangeSets).values({
      ...seededChange,
      id: `applied_${counter}`,
      state: "applied",
    });
    await db
      .update(schema.contentDatabaseSourceChangeSets)
      .set({ state: "rejected", updatedAt: now })
      .where(eq(schema.contentDatabaseSourceChangeSets.id, seeded.changeSetId));
    await db
      .update(schema.documents)
      .set({ content: "Locally changed body", updatedAt: now })
      .where(eq(schema.documents.id, seeded.rowDocumentId));
    await db
      .update(schema.contentDatabaseSourceRows)
      .set({ sourceValuesJson: changedSourceValues })
      .where(eq(schema.contentDatabaseSourceRows.sourceId, seeded.sourceId));
    await db.insert(schema.documents).values({
      id: laterDocumentId,
      ownerEmail: OWNER,
      title: "Later article",
      content: "Another locally changed body",
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.contentDatabaseItems).values({
      id: laterItemId,
      ownerEmail: OWNER,
      databaseId: seeded.databaseId,
      documentId: laterDocumentId,
      position: 1,
      bodyHydrationStatus: "hydrated",
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.contentDatabaseSourceRows).values({
      id: `later_row_${counter}`,
      ownerEmail: OWNER,
      sourceId: seeded.sourceId,
      databaseItemId: laterItemId,
      documentId: laterDocumentId,
      sourceRowId: `later_entry_${counter}`,
      sourceQualifiedId: `builder-cms://${BUILDER_CMS_SAFE_WRITE_MODEL}/later_entry_${counter}`,
      sourceDisplayKey: "Later article",
      provenance: "Builder CMS read adapter",
      sourceValuesJson: JSON.stringify({
        "data.title": "Later article",
        [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "changed-baseline-hash",
        [BUILDER_CMS_BODY_CONTENT_KEY]: "Remote baseline body",
      }),
      createdAt: now,
      updatedAt: now,
    });

    const response = await asOwner(() =>
      previewReview.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        scope: "all",
        bodyComparison: "text",
        batchSize: 0,
      }),
    );

    expect(response.remainingDocumentIds).toEqual([
      laterDocumentId,
      seeded.rowDocumentId,
    ]);
  });

  it("quick-starts a whole source on its first changed bodies, leaving a page with a rejected change last", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
    });
    const db = getDb();
    await db
      .update(schema.contentDatabaseSourceChangeSets)
      .set({ state: "rejected" })
      .where(eq(schema.contentDatabaseSourceChangeSets.id, seeded.changeSetId));
    await db
      .update(schema.documents)
      .set({ content: "Locally changed body" })
      .where(eq(schema.documents.id, seeded.rowDocumentId));
    await db
      .update(schema.contentDatabaseSourceRows)
      .set({
        sourceValuesJson: JSON.stringify({
          "data.title": "Old title",
          [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "changed-baseline-hash",
          [BUILDER_CMS_BODY_CONTENT_KEY]: "Remote baseline body",
        }),
      })
      .where(eq(schema.contentDatabaseSourceRows.sourceId, seeded.sourceId));
    await addBuilderPage(seeded, "unchanged", {
      position: 1,
      createdAt: "2026-07-25T12:00:00.000Z",
      content: "Same body",
      sourceContent: "Same body",
    });
    const laterDocumentId = await addBuilderPage(seeded, "later", {
      position: 2,
      createdAt: "2026-07-26T12:00:00.000Z",
      content: "Another locally changed body",
      sourceContent: "Remote baseline body",
    });
    const quickStart = (batchSize: number) =>
      asOwner(() =>
        previewReview.run({
          documentId: seeded.databaseDocumentId,
          sourceId: seeded.sourceId,
          scope: "all",
          bodyComparison: "text",
          batchSize,
          quickStart: true,
        }),
      );

    const first = await quickStart(1);
    expect(first.documentIds).toEqual([laterDocumentId]);
    expect(first.remainingDocumentIds).toBeUndefined();
    expect(first.review?.rows.map((row) => row.documentId)).toEqual([
      laterDocumentId,
    ]);
    expect(heavySnapshotReads.reviewDocumentScopes.at(-1)).toEqual([
      laterDocumentId,
    ]);

    const both = await quickStart(5);
    expect(both.documentIds).toEqual([laterDocumentId, seeded.rowDocumentId]);
  });

  it("leaves a whole source with a saved pending change to its listing instead of quick-starting it", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
    });
    await addBuilderPage(seeded, "later", {
      position: 1,
      createdAt: "2026-07-25T12:00:00.000Z",
      content: "Locally changed body",
      sourceContent: "Remote baseline body",
    });

    const response = await asOwner(() =>
      previewReview.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        scope: "all",
        bodyComparison: "text",
        batchSize: 5,
        quickStart: true,
      }),
    );

    expect(response).toMatchObject({
      sourceId: seeded.sourceId,
      review: null,
      changeSetIds: [],
      documentIds: [],
    });
    expect(response.remainingDocumentIds).toBeUndefined();
  });

  it("lists an unchanged body with images only when the current converter has not hydrated it", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
    });
    await getDb()
      .delete(schema.contentDatabaseSourceChangeSets)
      .where(
        eq(schema.contentDatabaseSourceChangeSets.sourceId, seeded.sourceId),
      );
    const body = "![Chart](https://example.com/chart.png)";
    await addBuilderPage(seeded, "current", {
      position: 1,
      createdAt: "2026-07-25T12:00:00.000Z",
      content: body,
      sourceContent: body,
      bodyHydrationVersion: builderBodyHydrationVersion({
        id: "current_entry",
        model: BUILDER_CMS_SAFE_WRITE_MODEL,
        title: "current",
        urlPath: "/current",
        updatedAt: "2026-07-25T12:00:00.000Z",
        sourceValues: {},
      }),
    });
    const olderDocumentId = await addBuilderPage(seeded, "older", {
      position: 2,
      createdAt: "2026-07-26T12:00:00.000Z",
      content: body,
      sourceContent: body,
      bodyHydrationVersion:
        "2026-01-01T00:00:00.000Z:readable-native-images-v5",
    });
    const neverDocumentId = await addBuilderPage(seeded, "never", {
      position: 3,
      createdAt: "2026-07-27T12:00:00.000Z",
      content: body,
      sourceContent: body,
    });

    const response = await asOwner(() =>
      previewReview.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        scope: "all",
        bodyComparison: "text",
        batchSize: 0,
      }),
    );

    expect(response.remainingDocumentIds).toEqual([
      olderDocumentId,
      neverDocumentId,
    ]);
  });

  it("leaves a checked row's prepared Builder request out of a later preview", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
    });
    await asOwner(() =>
      prepareReview.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        changeSetIds: [seeded.changeSetId],
        documentIds: [seeded.rowDocumentId],
        pushModeConfirmation: "autosave",
      }),
    );

    const response = await asOwner(() =>
      previewReview.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        scope: "selected",
        documentIds: [seeded.rowDocumentId],
      }),
    );

    const payloads = (response.review?.rows ?? []).map(
      (row) => row.execution?.payload,
    );
    expect(payloads).toEqual([
      expect.objectContaining({
        target: expect.objectContaining({
          entryId: expect.stringMatching(/^entry_/),
        }),
      }),
    ]);
    for (const payload of payloads) {
      expect(payload).not.toHaveProperty("request");
    }
  });

  it("restores a linked Builder target from authoritative row identity when the snapshot window omits it", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
    });
    heavySnapshotReads.documentScopes = [];
    heavySnapshotReads.reviewDocumentScopes = [];
    heavySnapshotReads.omitTargetRows = true;
    try {
      const response = await asOwner(() =>
        prepareReview.run({
          documentId: seeded.databaseDocumentId,
          sourceId: seeded.sourceId,
          changeSetIds: [seeded.changeSetId],
          documentIds: [seeded.rowDocumentId],
          pushModeConfirmation: "autosave",
        }),
      );
      expect(response.review.rows).toMatchObject([
        {
          changeSetId: seeded.changeSetId,
          targetEntryId: expect.stringMatching(/^entry_/),
          effect: "autosave",
        },
      ]);
      const [execution] = await getDb()
        .select()
        .from(schema.contentDatabaseSourceExecutions)
        .where(
          eq(
            schema.contentDatabaseSourceExecutions.changeSetId,
            seeded.changeSetId,
          ),
        );
      const payload = await storedExecutionPayload(execution);
      expect(payload.target).toMatchObject({
        entryId: expect.stringMatching(/^entry_/),
        documentId: expect.stringMatching(/^doc_row_/),
      });
      expect(payload.request.method).toBe("PATCH");
      expect(heavySnapshotReads.reviewDocumentScopes).toEqual([
        [seeded.rowDocumentId],
      ]);
      expect(heavySnapshotReads.documentScopes).toEqual([
        [seeded.rowDocumentId],
      ]);
    } finally {
      heavySnapshotReads.omitTargetRows = false;
    }
  });

  it("scopes live execution snapshots to the prepared change-set document", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
    });
    heavySnapshotReads.documentScopes = [];

    const deps = realExecutionDeps(seeded.sourceId, seeded.changeSetId);
    const database = await deps.resolveDatabase({
      documentId: seeded.databaseDocumentId,
    });
    expect(database).not.toBeNull();

    await deps.getSourceSnapshot(database!);

    expect(heavySnapshotReads.documentScopes).toEqual([[seeded.rowDocumentId]]);
  });

  it.each([
    ["names its page", false],
    ["names only its row's item", true],
  ])(
    "returns the executed change set past the first page when it %s",
    async (_, itemOnly) => {
      const seeded = await seedBuilderSource({
        sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
        changeSetState: "approved",
      });
      const db = getDb();
      const now = "2026-06-29T15:00:00.000Z";
      const fillerItemIds = Array.from(
        { length: 100 },
        (_, index) => `filler_${counter}_${index}`,
      );
      await db.insert(schema.documents).values(
        fillerItemIds.map((itemId) => ({
          id: `doc_${itemId}`,
          ownerEmail: OWNER,
          title: itemId,
          createdAt: now,
          updatedAt: now,
        })),
      );
      await db.insert(schema.contentDatabaseItems).values(
        fillerItemIds.map((itemId, position) => ({
          id: itemId,
          ownerEmail: OWNER,
          databaseId: seeded.databaseId,
          documentId: `doc_${itemId}`,
          position,
          createdAt: now,
          updatedAt: now,
        })),
      );
      await db
        .update(schema.contentDatabaseItems)
        .set({ position: fillerItemIds.length })
        .where(
          eq(schema.contentDatabaseItems.documentId, seeded.rowDocumentId),
        );
      const args = {
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        changeSetId: seeded.changeSetId,
        pushModeConfirmation: "autosave" as const,
      };
      await asOwner(() => prepareExecution.run(args));
      await db
        .update(schema.contentDatabaseSourceExecutions)
        .set({ state: "succeeded" })
        .where(
          eq(
            schema.contentDatabaseSourceExecutions.changeSetId,
            seeded.changeSetId,
          ),
        );
      await db
        .update(schema.contentDatabaseSourceChangeSets)
        .set({ state: "applied", ...(itemOnly ? { documentId: null } : {}) })
        .where(
          eq(schema.contentDatabaseSourceChangeSets.id, seeded.changeSetId),
        );

      const response = await asOwner(() => executeExecution.run(args));

      const executed = response.source?.changeSets.find(
        (changeSet) => changeSet.id === seeded.changeSetId,
      );
      expect(executed?.state).toBe("applied");
      expect(executed?.executions.map((execution) => execution.state)).toEqual([
        "succeeded",
      ]);
    },
  );

  it("claims only the execution row the gate validated and releases it intact", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
    });
    const db = getDb();
    const validatedAt = "2026-06-29T16:00:00.000Z";
    const executionId = `claim-gate-${counter}`;
    await db.insert(schema.contentDatabaseSourceExecutions).values({
      id: executionId,
      ownerEmail: OWNER,
      sourceId: seeded.sourceId,
      changeSetId: seeded.changeSetId,
      adapter: "builder-cms",
      pushMode: "autosave",
      state: "ready",
      idempotencyKey: `builder-cms:${seeded.sourceId}:${seeded.changeSetId}:autosave`,
      summary: "Ready.",
      payloadJson: JSON.stringify({ request: { method: "PATCH" } }),
      attemptToken: null,
      lastError: null,
      createdAt: validatedAt,
      updatedAt: validatedAt,
    });
    const deps = realExecutionDeps(seeded.sourceId, seeded.changeSetId);
    const claim = (expected: { state: string; updatedAt: string }) =>
      deps.claimExecution({
        executionId,
        changeSetId: seeded.changeSetId,
        expected: { ...expected, attemptToken: null },
        summary: "Running.",
        payload: { request: { method: "PATCH" } },
        now: "2026-06-29T16:01:00.000Z",
        staleBefore: "2026-06-29T15:51:00.000Z",
        attemptToken: "attempt-1",
      });

    await expect(
      claim({ state: "ready", updatedAt: "2026-06-29T15:59:00.000Z" }),
    ).resolves.toBe(false);
    await db
      .update(schema.contentDatabaseSourceChangeSets)
      .set({ state: "rejected" })
      .where(eq(schema.contentDatabaseSourceChangeSets.id, seeded.changeSetId));
    await expect(
      claim({ state: "ready", updatedAt: validatedAt }),
    ).resolves.toBe(false);
    await db
      .update(schema.contentDatabaseSourceChangeSets)
      .set({ state: "approved" })
      .where(eq(schema.contentDatabaseSourceChangeSets.id, seeded.changeSetId));
    await expect(
      claim({ state: "ready", updatedAt: validatedAt }),
    ).resolves.toBe(true);

    await expect(
      deps.renewExecutionClaim({
        executionId,
        attemptToken: "attempt-1",
        now: "2026-06-29T16:01:30.000Z",
      }),
    ).resolves.toBe(true);
    await expect(
      deps.renewExecutionClaim({
        executionId,
        attemptToken: "reclaimed-attempt",
        now: "2026-06-29T16:01:31.000Z",
      }),
    ).resolves.toBe(false);
    const [renewed] = await db
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, executionId));
    expect(renewed).toMatchObject({
      state: "running",
      attemptToken: "attempt-1",
      updatedAt: "2026-06-29T16:01:30.000Z",
    });

    await deps.releaseExecutionClaim({
      executionId,
      attemptToken: "attempt-1",
      restore: { state: "ready", attemptToken: null },
      summary: "Stopped before write.",
      payload: { request: { method: "PATCH" } },
      lastError: "Re-authorize Builder.io to continue.",
      now: "2026-06-29T16:02:00.000Z",
    });
    const [released] = await db
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, executionId));
    expect(released).toMatchObject({
      state: "ready",
      attemptToken: null,
      lastError: "Re-authorize Builder.io to continue.",
    });
    await expect(storedExecutionPayload(released)).resolves.toEqual({
      request: { method: "PATCH" },
    });
  });

  it("holds a Builder entry for one collection's push at a time", async () => {
    const model = `shared_model_${counter}`;
    const entryId = `shared_entry_${counter}`;
    const db = getDb();
    const validatedAt = "2026-06-29T16:00:00.000Z";
    const seedPush = async (name: string) => {
      const seeded = await seedBuilderSource({
        sourceTable: model,
        changeSetState: "approved",
      });
      await db
        .update(schema.contentDatabaseSourceRows)
        .set({ sourceRowId: entryId })
        .where(eq(schema.contentDatabaseSourceRows.sourceId, seeded.sourceId));
      const executionId = `shared-entry-${name}-${counter}`;
      await db.insert(schema.contentDatabaseSourceExecutions).values({
        id: executionId,
        ownerEmail: OWNER,
        sourceId: seeded.sourceId,
        changeSetId: seeded.changeSetId,
        adapter: "builder-cms",
        pushMode: "autosave",
        state: "ready",
        idempotencyKey: `builder-cms:${seeded.sourceId}:${seeded.changeSetId}:autosave`,
        summary: "Ready.",
        payloadJson: JSON.stringify({ request: { method: "PATCH" } }),
        attemptToken: null,
        lastError: null,
        createdAt: validatedAt,
        updatedAt: validatedAt,
      });
      const deps = realExecutionDeps(seeded.sourceId, seeded.changeSetId);
      return {
        executionId,
        deps,
        claim: () =>
          deps.claimExecution({
            executionId,
            changeSetId: seeded.changeSetId,
            expected: {
              state: "ready",
              updatedAt: validatedAt,
              attemptToken: null,
            },
            summary: "Running.",
            payload: { request: { method: "PATCH" } },
            now: "2026-06-29T16:01:00.000Z",
            staleBefore: "2026-06-29T15:51:00.000Z",
            attemptToken: `attempt-${name}`,
            builderEntry: { model, entryId },
          }),
      };
    };
    const first = await seedPush("first");
    const second = await seedPush("second");

    await expect(first.claim()).resolves.toBe(true);
    await expect(second.claim()).rejects.toMatchObject({
      errorCode: "builder_entry_write_in_progress",
      statusCode: 409,
    });
    const [waiting] = await db
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, second.executionId));
    expect(waiting).toMatchObject({ state: "ready", attemptToken: null });

    const setFirst = (state: string, updatedAt: string) =>
      db
        .update(schema.contentDatabaseSourceExecutions)
        .set({ state, updatedAt })
        .where(
          eq(schema.contentDatabaseSourceExecutions.id, first.executionId),
        );
    // A timed-out write may still land, so it keeps the entry until its lease
    // runs out.
    await setFirst("reconciliation_required", "2026-06-29T16:01:05.000Z");
    await expect(second.claim()).rejects.toMatchObject({
      errorCode: "builder_entry_write_in_progress",
    });
    await setFirst("reconciliation_required", "2026-06-29T15:40:00.000Z");
    await expect(second.claim()).resolves.toBe(true);
  });

  it("releases an unsent blocked claim as ready when blob storage is down", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
    });
    const db = getDb();
    const validatedAt = "2026-06-29T16:00:00.000Z";
    const executionId = `release-without-blob-${counter}`;
    await db.insert(schema.contentDatabaseSourceExecutions).values({
      id: executionId,
      ownerEmail: OWNER,
      sourceId: seeded.sourceId,
      changeSetId: seeded.changeSetId,
      adapter: "builder-cms",
      pushMode: "autosave",
      state: "ready",
      idempotencyKey: `builder-cms:${seeded.sourceId}:${seeded.changeSetId}:autosave`,
      summary: "Ready.",
      payloadJson: JSON.stringify({ request: { method: "PATCH" } }),
      attemptToken: null,
      lastError: null,
      createdAt: validatedAt,
      updatedAt: validatedAt,
    });
    const deps = realExecutionDeps(seeded.sourceId, seeded.changeSetId);
    await expect(
      deps.claimExecution({
        executionId,
        changeSetId: seeded.changeSetId,
        expected: {
          state: "ready",
          updatedAt: validatedAt,
          attemptToken: null,
        },
        summary: "Running.",
        payload: { request: { method: "PATCH" } },
        now: "2026-06-29T16:01:00.000Z",
        staleBefore: "2026-06-29T15:51:00.000Z",
        attemptToken: "attempt-1",
      }),
    ).resolves.toBe(true);
    const [claimed] = await db
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, executionId));

    privateBlobs.setPutsUnavailable(true);
    try {
      await deps.releaseExecutionClaim({
        executionId,
        attemptToken: "attempt-1",
        restore: { state: "blocked", attemptToken: null },
        summary: "Blocked before write.",
        payload: { request: { method: "PATCH" }, livePreflight: {} },
        lastError: "The Builder entry changed after review.",
        now: "2026-06-29T16:02:00.000Z",
      });
    } finally {
      privateBlobs.setPutsUnavailable(false);
    }
    const [released] = await db
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, executionId));
    expect(released).toMatchObject({
      state: "ready",
      attemptToken: null,
      lastError: "The Builder entry changed after review.",
      payloadJson: claimed!.payloadJson,
    });
    await expect(storedExecutionPayload(released)).resolves.toEqual({
      request: { method: "PATCH" },
    });
  });

  it("keeps a claimed Builder execution available for reconciliation during disconnect", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
    });
    const executionId = `active-disconnect-${counter}`;
    const idempotencyKey = `builder-cms:${seeded.sourceId}:${seeded.changeSetId}:autosave`;
    const now = new Date().toISOString();
    await getDb()
      .insert(schema.contentDatabaseSourceExecutions)
      .values({
        id: executionId,
        ownerEmail: OWNER,
        sourceId: seeded.sourceId,
        changeSetId: seeded.changeSetId,
        adapter: "builder-cms",
        pushMode: "autosave",
        state: "running",
        idempotencyKey,
        summary: "Running.",
        payloadJson: JSON.stringify({ request: { method: "PATCH" } }),
        attemptToken: "active-attempt",
        lastError: null,
        createdAt: now,
        updatedAt: now,
      });
    await getDb()
      .insert(schema.contentDatabaseSourceExecutionClaims)
      .values({
        id: `active-disconnect-claim-${counter}`,
        ownerEmail: OWNER,
        sourceId: seeded.sourceId,
        idempotencyKey,
        executionId,
        createdAt: now,
      });

    await expect(
      asOwner(() =>
        disconnectSource.run({
          databaseId: seeded.databaseId,
          sourceId: seeded.sourceId,
        } as any),
      ),
    ).rejects.toThrow(/while a Builder execution is running/);

    const [source] = await getDb()
      .select()
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.id, seeded.sourceId));
    const [execution] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, executionId));
    expect(source).toBeDefined();
    expect(execution).toMatchObject({
      state: "running",
      attemptToken: "active-attempt",
    });
  });

  it("allows disconnect after a running execution claim lease expires", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
    });
    const executionId = `stale-disconnect-${counter}`;
    const idempotencyKey = `builder-cms:${seeded.sourceId}:${seeded.changeSetId}:autosave`;
    const staleAt = new Date(Date.now() - 11 * 60 * 1000).toISOString();
    await getDb()
      .insert(schema.contentDatabaseSourceExecutions)
      .values({
        id: executionId,
        ownerEmail: OWNER,
        sourceId: seeded.sourceId,
        changeSetId: seeded.changeSetId,
        adapter: "builder-cms",
        pushMode: "autosave",
        state: "running",
        idempotencyKey,
        summary: "Stale running claim.",
        payloadJson: JSON.stringify({ request: { method: "PATCH" } }),
        attemptToken: "stale-attempt",
        lastError: null,
        createdAt: staleAt,
        updatedAt: staleAt,
      });
    await getDb()
      .insert(schema.contentDatabaseSourceExecutionClaims)
      .values({
        id: `stale-disconnect-claim-${counter}`,
        ownerEmail: OWNER,
        sourceId: seeded.sourceId,
        idempotencyKey,
        executionId,
        createdAt: staleAt,
      });

    await asOwner(() =>
      disconnectSource.run({
        databaseId: seeded.databaseId,
        sourceId: seeded.sourceId,
      } as any),
    );

    const [source] = await getDb()
      .select()
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.id, seeded.sourceId));
    const [execution] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, executionId));
    const claims = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutionClaims)
      .where(
        eq(
          schema.contentDatabaseSourceExecutionClaims.sourceId,
          seeded.sourceId,
        ),
      );
    expect(source).toBeUndefined();
    expect(execution).toBeUndefined();
    expect(claims).toHaveLength(0);
  });

  it("gives a refreshed body a new revision instead of rewriting an approved blocked gate", async () => {
    const staleBody = {
      summary: "Old blocked body",
      currentExcerpt: "",
      proposedExcerpt: "Old",
      currentHash: null,
      proposedHash: "old-hash",
      proposedContent: "<empty-block />",
      proposedBlocksJson: "[]",
      sidecarsJson: "{}",
      warnings: ["Unsupported Builder MDX component: <empty-block>"],
    };
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
      unmatched: true,
      bodyChange: staleBody,
    });
    const db = getDb();
    const now = "2026-07-13T20:00:00.000Z";
    const executionId = `blocked-refresh-${counter}`;
    const idempotencyKey = `builder-cms:${seeded.sourceId}:${seeded.changeSetId}:autosave`;
    const [changeSet] = await db
      .select()
      .from(schema.contentDatabaseSourceChangeSets)
      .where(eq(schema.contentDatabaseSourceChangeSets.id, seeded.changeSetId));
    await db
      .update(schema.documents)
      .set({ content: "Fresh body after the converter fix.", updatedAt: now })
      .where(eq(schema.documents.id, changeSet.documentId));
    await db.insert(schema.contentDatabaseSourceExecutions).values({
      id: executionId,
      ownerEmail: OWNER,
      sourceId: seeded.sourceId,
      changeSetId: seeded.changeSetId,
      adapter: "builder-cms",
      pushMode: "autosave",
      state: "blocked",
      idempotencyKey,
      summary: "Dry run validated blockers locally.",
      payloadJson: JSON.stringify({
        request: { method: "POST" },
        dryRun: { status: "blocked" },
      }),
      attemptToken: null,
      lastError: "Unsupported Builder MDX component: <empty-block>",
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.contentDatabaseSourceExecutionClaims).values({
      id: `claim-${executionId}`,
      ownerEmail: OWNER,
      sourceId: seeded.sourceId,
      idempotencyKey,
      executionId,
      createdAt: now,
    });

    const response = await asOwner(() =>
      prepareReview.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        changeSetIds: [seeded.changeSetId],
        pushModeConfirmation: "autosave",
      }),
    );

    const [original] = await db
      .select()
      .from(schema.contentDatabaseSourceChangeSets)
      .where(eq(schema.contentDatabaseSourceChangeSets.id, seeded.changeSetId));
    const [blockedExecution] = await db
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, executionId));
    expect(JSON.parse(original.bodyChangeJson)).toEqual(staleBody);
    expect(blockedExecution.state).toBe("blocked");
    expect(JSON.parse(blockedExecution.payloadJson)).toEqual({
      request: { method: "POST" },
      dryRun: { status: "blocked" },
    });

    const revisionId = response.review.rows[0]?.changeSetId;
    expect(revisionId).toBeTruthy();
    expect(revisionId).not.toBe(seeded.changeSetId);
    const [revision] = await db
      .select()
      .from(schema.contentDatabaseSourceChangeSets)
      .where(eq(schema.contentDatabaseSourceChangeSets.id, revisionId!));
    const [revisionExecution] = await db
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(
        eq(schema.contentDatabaseSourceExecutions.changeSetId, revisionId!),
      );
    const body = JSON.parse(revision.bodyChangeJson);
    const payload = await storedExecutionPayload(revisionExecution);

    expect(revision.state).toBe("approved");
    expect(body.proposedContent).toBe("Fresh body after the converter fix.");
    expect(body.warnings).toEqual([]);
    expect(payload.request.body.data.blocks).toEqual(
      JSON.parse(body.proposedBlocksJson),
    );
    expect(payload.dryRun.status).toBe("validated");
    expect(response.review.rows[0]?.bodyChange).toEqual(body);
  });

  it("gives a revision an unused id, and stops offering the original once a revision is sent", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
      unmatched: true,
      bodyChange: {
        summary: "Old approved body",
        currentExcerpt: "",
        proposedExcerpt: "Old",
        currentHash: null,
        proposedHash: "old-hash",
        proposedContent: "Old body.",
        proposedBlocksJson: "[]",
        sidecarsJson: "{}",
        warnings: [],
      },
    });
    const db = getDb();
    const [changeSet] = await db
      .select()
      .from(schema.contentDatabaseSourceChangeSets)
      .where(eq(schema.contentDatabaseSourceChangeSets.id, seeded.changeSetId));
    await db
      .update(schema.documents)
      .set({
        content: "Fresh body after the approval.",
        updatedAt: "2026-07-13T20:00:00.000Z",
      })
      .where(eq(schema.documents.id, changeSet.documentId));
    const prepare = async () =>
      (
        await asOwner(() =>
          prepareReview.run({
            documentId: seeded.databaseDocumentId,
            sourceId: seeded.sourceId,
            changeSetIds: [seeded.changeSetId],
            pushModeConfirmation: "autosave",
          }),
        )
      ).review.rows[0]?.changeSetId;

    const first = await prepare();
    if (!first) throw new Error("The first prepare returned no change set.");
    expect(first).not.toBe(seeded.changeSetId);
    await expect(prepare()).resolves.toBe(`${first}-2`);

    await db
      .update(schema.contentDatabaseSourceChangeSets)
      .set({ state: "applied" })
      .where(eq(schema.contentDatabaseSourceChangeSets.id, `${first}-2`));

    await expect(prepare()).rejects.toThrow(
      `Requested Builder change-set is not reviewable: ${seeded.changeSetId}.`,
    );
  });

  it("freezes an approved body after a failed dispatched attempt", async () => {
    const staleBody = {
      summary: "Approved body evidence",
      currentExcerpt: "",
      proposedExcerpt: "Approved",
      currentHash: null,
      proposedHash: "approved-hash",
      proposedContent: "Approved body evidence.",
      proposedBlocksJson: "[]",
      sidecarsJson: "{}",
      warnings: [],
    };
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
      unmatched: true,
      bodyChange: staleBody,
    });
    const db = getDb();
    const now = "2026-07-13T20:05:00.000Z";
    const executionId = `failed-freeze-${counter}`;
    const idempotencyKey = `builder-cms:${seeded.sourceId}:${seeded.changeSetId}:autosave`;
    const [changeSet] = await db
      .select()
      .from(schema.contentDatabaseSourceChangeSets)
      .where(eq(schema.contentDatabaseSourceChangeSets.id, seeded.changeSetId));
    await db
      .update(schema.documents)
      .set({
        content: "A newer local body must not replace evidence.",
        updatedAt: now,
      })
      .where(eq(schema.documents.id, changeSet.documentId));
    const failedPayload = {
      request: { method: "POST" },
      dryRun: { status: "validated" },
      dispatch: { startedAt: now },
    };
    await db.insert(schema.contentDatabaseSourceExecutions).values({
      id: executionId,
      ownerEmail: OWNER,
      sourceId: seeded.sourceId,
      changeSetId: seeded.changeSetId,
      adapter: "builder-cms",
      pushMode: "autosave",
      state: "failed",
      idempotencyKey,
      summary: "Builder request failed after dispatch.",
      payloadJson: JSON.stringify(failedPayload),
      attemptToken: "attempt-after-dispatch",
      lastError: "Remote outcome requires reconciliation.",
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.contentDatabaseSourceExecutionClaims).values({
      id: `claim-${executionId}`,
      ownerEmail: OWNER,
      sourceId: seeded.sourceId,
      idempotencyKey,
      executionId,
      createdAt: now,
    });

    const response = await asOwner(() =>
      prepareReview.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        changeSetIds: [seeded.changeSetId],
        pushModeConfirmation: "autosave",
      }),
    );

    const [persisted] = await db
      .select()
      .from(schema.contentDatabaseSourceChangeSets)
      .where(eq(schema.contentDatabaseSourceChangeSets.id, seeded.changeSetId));
    const [preservedExecution] = await db
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, executionId));

    expect(JSON.parse(persisted.bodyChangeJson)).toEqual(staleBody);
    expect(JSON.parse(preservedExecution.payloadJson)).toEqual(failedPayload);
    expect(preservedExecution.state).toBe("failed");
    expect(preservedExecution.attemptToken).toBe("attempt-after-dispatch");
    expect(response.review.rows[0]?.bodyChange).toEqual(staleBody);
  });

  it("builds the persisted gate from the exact approved selection with bounded review snapshots", async () => {
    const bodyChange = {
      summary: "Body changed",
      currentExcerpt: "Old",
      proposedExcerpt: "New",
      currentHash: "old-hash",
      proposedHash: "new-hash",
      proposedContent: "New",
      proposedBlocksJson: JSON.stringify([
        {
          "@type": "@builder.io/sdk:Element",
          component: { name: "Text", options: { text: "New" } },
        },
      ]),
      sidecarsJson: "{}",
      warnings: [],
    };
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      lastSourceUpdatedAt: "2026-06-29T14:00:00.000Z",
      bodyChange,
    });
    heavySnapshotReads.review = 0;
    heavySnapshotReads.target = 0;
    heavySnapshotReads.allSources = 0;

    const response = await asOwner(() =>
      prepareReview.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        changeSetIds: [seeded.changeSetId],
        pushModeConfirmation: "autosave",
      }),
    );

    const [persistedChangeSet] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceChangeSets)
      .where(eq(schema.contentDatabaseSourceChangeSets.id, seeded.changeSetId));
    const [execution] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(
        eq(
          schema.contentDatabaseSourceExecutions.changeSetId,
          seeded.changeSetId,
        ),
      );
    const persistedFields = JSON.parse(persistedChangeSet.fieldChangesJson);
    const persistedBody = JSON.parse(persistedChangeSet.bodyChangeJson);
    const executionPayload = await storedExecutionPayload(execution);

    expect(heavySnapshotReads).toMatchObject({
      review: 1,
      target: 1,
      allSources: 0,
    });
    expect(persistedChangeSet.state).toBe("approved");
    expect(response.review.rows[0]?.fieldChanges).toEqual(persistedFields);
    expect(response.review.rows[0]?.bodyChange).toEqual(persistedBody);
    expect(executionPayload.operations).toEqual(
      persistedFields.map((field: Record<string, unknown>) => ({
        sourceFieldKey: field.sourceFieldKey,
        localFieldKey: field.localFieldKey,
        value: field.proposedValue,
      })),
    );
    expect(executionPayload.request.body.data.blocks).toEqual(
      JSON.parse(bodyChange.proposedBlocksJson),
    );
    expect(executionPayload.request.body.__write).toBeUndefined();
    expect(executionPayload.target.reviewedLastUpdated).toBe(
      "2026-06-29T14:00:00.000Z",
    );
    expect(executionPayload.dryRun.status).toBe("validated");
  });

  it("keeps an exact synthetic create selection scoped among unrelated changes", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
    });
    const db = getDb();
    const now = "2026-07-13T19:00:00.000Z";
    const localItemId = `local-item-${counter}`;
    const localDocumentId = `local-document-${counter}`;
    const syntheticChangeSetId = `local-pending-create-${localItemId}`;

    await db.insert(schema.documents).values({
      id: localDocumentId,
      ownerEmail: OWNER,
      title: "Quiet Comet",
      content: "A rich local article.",
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.contentDatabaseItems).values({
      id: localItemId,
      ownerEmail: OWNER,
      databaseId: seeded.databaseId,
      documentId: localDocumentId,
      position: 1,
      createdAt: now,
      updatedAt: now,
    });

    const prepared = await asOwner(() =>
      prepareReview.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        changeSetIds: [syntheticChangeSetId],
        pushModeConfirmation: "autosave",
      }),
    );

    expect(prepared.review.rows).toHaveLength(1);
    expect(prepared.review.rows[0]).toMatchObject({
      changeSetId: syntheticChangeSetId,
      documentId: localDocumentId,
      effect: "create_draft",
    });
    expect(prepared.review.totalRowCount).toBe(1);
    expect(prepared.review.preparedRowLimit).toBe(1);

    const [persisted] = await db
      .select()
      .from(schema.contentDatabaseSourceChangeSets)
      .where(
        eq(schema.contentDatabaseSourceChangeSets.id, syntheticChangeSetId),
      );
    expect(persisted).toMatchObject({
      sourceId: seeded.sourceId,
      documentId: localDocumentId,
      state: "approved",
    });
  });

  it("returns gate-mutated blocked status for a production model", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: "blog_article",
    });

    const response = await asOwner(() =>
      prepareReview.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
      }),
    );

    expect(response.review.result.status).toBe("blocked");
    expect(response.review.rows[0]?.execution?.state).toBe("blocked");
    expect(response.review.rows[0]?.execution?.lastError).toContain(
      BUILDER_CMS_SAFE_WRITE_MODEL,
    );
  });

  it("validates publication-transition gates with the same transition intent", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
      lastSourceUpdatedAt: "2026-06-29T14:00:00.000Z",
      metadata: {
        writeMode: "publish_updates",
        pushMode: "publish",
        allowPublicationTransitions: true,
        allowedWriteModes: ["autosave", "publish"],
      },
    });
    const idempotencyKey = `builder-cms:${seeded.sourceId}:${seeded.changeSetId}:publish`;

    await asOwner(() =>
      prepareExecution.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        changeSetId: seeded.changeSetId,
        pushModeConfirmation: "publish",
        publicationTransition: "publish",
      }),
    );
    await asOwner(() =>
      validateExecution.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        changeSetId: seeded.changeSetId,
        idempotencyKey,
        pushModeConfirmation: "publish",
        publicationTransition: "publish",
      }),
    );

    const [execution] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(
        eq(
          schema.contentDatabaseSourceExecutions.idempotencyKey,
          idempotencyKey,
        ),
      );
    const payload = await storedExecutionPayload(execution);

    expect(execution.state).toBe("ready");
    expect(execution.lastError).toBeNull();
    expect(payload.effect).toBe("publish");
    expect(payload.dryRun.status).toBe("validated");
  });

  it("hydrates execution payloads only for a source snapshot scoped to a document", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
    });
    await asOwner(() =>
      prepareExecution.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        changeSetId: seeded.changeSetId,
        pushModeConfirmation: "autosave",
      }),
    );
    const [database] = await getDb()
      .select()
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.id, seeded.databaseId));

    const unscoped = await asOwner(() =>
      getContentDatabaseSourceSnapshot(database!),
    );
    expect(unscoped?.changeSets[0]?.executions[0]).toMatchObject({
      payloadUnavailable: true,
      payload: { unavailable: true },
    });

    const targeted = await asOwner(() =>
      getContentDatabaseSourceSnapshotForWrite(database!, seeded.sourceId, [
        seeded.rowDocumentId,
      ]),
    );
    expect(
      targeted?.changeSets[0]?.executions[0]?.payloadUnavailable,
    ).toBeUndefined();
    expect(targeted?.changeSets[0]?.executions[0]?.payload).toHaveProperty(
      "request",
    );
  });

  it("does not validate over a Builder execution with an active attempt", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
    });
    const args = {
      documentId: seeded.databaseDocumentId,
      sourceId: seeded.sourceId,
      changeSetId: seeded.changeSetId,
      pushModeConfirmation: "autosave" as const,
    };
    await asOwner(() => prepareExecution.run(args));
    const [execution] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(
        eq(schema.contentDatabaseSourceExecutions.sourceId, seeded.sourceId),
      );
    const attemptToken = "active-builder-attempt";
    await getDb()
      .update(schema.contentDatabaseSourceExecutions)
      .set({ state: "running", attemptToken })
      .where(eq(schema.contentDatabaseSourceExecutions.id, execution.id));

    await expect(
      asOwner(() => validateExecution.run(args)),
    ).rejects.toMatchObject({
      errorCode: "builder_execution_running",
      statusCode: 409,
    });

    const [after] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, execution.id));
    expect(after).toMatchObject({
      state: "running",
      attemptToken,
      payloadJson: execution.payloadJson,
    });
  });

  it("preserves a succeeded Builder execution and its response evidence", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
    });
    const args = {
      documentId: seeded.databaseDocumentId,
      sourceId: seeded.sourceId,
      changeSetId: seeded.changeSetId,
      pushModeConfirmation: "autosave" as const,
    };
    await asOwner(() => prepareExecution.run(args));
    const [execution] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(
        eq(schema.contentDatabaseSourceExecutions.sourceId, seeded.sourceId),
      );
    await getDb()
      .update(schema.contentDatabaseSourceExecutions)
      .set({ state: "succeeded" })
      .where(eq(schema.contentDatabaseSourceExecutions.id, execution.id));

    await expect(
      asOwner(() => validateExecution.run(args)),
    ).rejects.toMatchObject({
      errorCode: "builder_execution_already_succeeded",
      statusCode: 409,
    });

    const [after] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, execution.id));
    expect(after).toMatchObject({
      state: "succeeded",
      payloadJson: execution.payloadJson,
      attemptToken: execution.attemptToken,
    });
  });

  it("revalidates a terminal Builder execution with a retained attempt token", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
    });
    const args = {
      documentId: seeded.databaseDocumentId,
      sourceId: seeded.sourceId,
      changeSetId: seeded.changeSetId,
      pushModeConfirmation: "autosave" as const,
    };
    await asOwner(() => prepareExecution.run(args));
    const [execution] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(
        eq(schema.contentDatabaseSourceExecutions.sourceId, seeded.sourceId),
      );
    await getDb()
      .update(schema.contentDatabaseSourceExecutions)
      .set({ state: "failed", attemptToken: "finished-attempt" })
      .where(eq(schema.contentDatabaseSourceExecutions.id, execution.id));

    await asOwner(() => validateExecution.run(args));

    const [after] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, execution.id));
    expect(after.attemptToken).toBeNull();
    expect(after.state).not.toBe("running");
  });

  it("re-prepares a terminal Builder execution and clears its old attempt token", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
    });
    const args = {
      documentId: seeded.databaseDocumentId,
      sourceId: seeded.sourceId,
      changeSetId: seeded.changeSetId,
      pushModeConfirmation: "autosave" as const,
    };
    await asOwner(() => prepareExecution.run(args));
    const [execution] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(
        eq(schema.contentDatabaseSourceExecutions.sourceId, seeded.sourceId),
      );
    await getDb()
      .update(schema.contentDatabaseSourceExecutions)
      .set({ state: "failed", attemptToken: "finished-attempt" })
      .where(eq(schema.contentDatabaseSourceExecutions.id, execution.id));

    await asOwner(() => prepareExecution.run(args));

    const [after] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, execution.id));
    expect(after.attemptToken).toBeNull();
    expect(after.state).not.toBe("running");
  });

  it("does not reopen a Builder execution that requires reconciliation", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
    });
    const args = {
      documentId: seeded.databaseDocumentId,
      sourceId: seeded.sourceId,
      changeSetId: seeded.changeSetId,
      pushModeConfirmation: "autosave" as const,
    };
    await asOwner(() => prepareExecution.run(args));
    const [execution] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(
        eq(schema.contentDatabaseSourceExecutions.sourceId, seeded.sourceId),
      );
    await getDb()
      .update(schema.contentDatabaseSourceExecutions)
      .set({ state: "reconciliation_required", attemptToken: null })
      .where(eq(schema.contentDatabaseSourceExecutions.id, execution.id));

    await expect(
      asOwner(() => validateExecution.run(args)),
    ).rejects.toMatchObject({
      errorCode: "builder_execution_reconciliation_required",
      statusCode: 409,
    });

    const [after] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, execution.id));
    expect(after).toMatchObject({
      state: "reconciliation_required",
      attemptToken: null,
      payloadJson: execution.payloadJson,
    });
  });

  it("refuses to replace a prepared gate after its reviewed Builder baseline moves", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
      lastSourceUpdatedAt: "2026-06-29T14:00:00.000Z",
    });
    const args = {
      documentId: seeded.databaseDocumentId,
      sourceId: seeded.sourceId,
      changeSetId: seeded.changeSetId,
      pushModeConfirmation: "autosave" as const,
    };
    await asOwner(() => prepareExecution.run(args));
    const [before] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(
        eq(schema.contentDatabaseSourceExecutions.sourceId, seeded.sourceId),
      );
    await getDb()
      .update(schema.contentDatabaseSourceRows)
      .set({ lastSourceUpdatedAt: "2026-06-29T14:30:00.000Z" })
      .where(eq(schema.contentDatabaseSourceRows.sourceId, seeded.sourceId));

    await expect(asOwner(() => prepareExecution.run(args))).rejects.toThrow(
      /changed since this change was reviewed/,
    );

    const [after] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, before.id));
    expect(after).toMatchObject({
      state: before.state,
      payloadJson: before.payloadJson,
    });
  });

  it("prepares a publish-key gate that still creates a draft for an unmatched row", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      unmatched: true,
      metadata: {
        writeMode: "publish_updates",
        pushMode: "publish",
        allowPublicationTransitions: true,
        allowedWriteModes: ["autosave", "publish"],
      },
    });

    const response = await asOwner(() =>
      prepareReview.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        changeSetIds: [seeded.changeSetId],
        pushModeConfirmation: "publish",
        transitions: {},
      }),
    );

    expect(response.review.rows).toHaveLength(1);
    expect(response.review.rows[0]).toMatchObject({
      changeSetId: seeded.changeSetId,
      effect: "create_draft",
      execution: {
        idempotencyKey: `builder-cms:${seeded.sourceId}:${seeded.changeSetId}:publish`,
        state: "ready",
        payload: {
          effect: "create_draft",
          request: {
            method: "POST",
            body: { published: "draft" },
          },
        },
      },
    });
  });

  it("rejects a transition for a change-set outside the requested selection", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      metadata: {
        writeMode: "publish_updates",
        pushMode: "publish",
        allowPublicationTransitions: true,
        allowedWriteModes: ["autosave", "publish"],
      },
    });

    await expect(
      asOwner(() =>
        prepareReview.run({
          documentId: seeded.databaseDocumentId,
          sourceId: seeded.sourceId,
          changeSetIds: [seeded.changeSetId],
          pushModeConfirmation: "publish",
          transitions: {
            "foreign-change-set": { publicationTransition: "publish" },
          },
        }),
      ),
    ).rejects.toThrow("does not belong to the requested Builder selection");

    const [changeSet] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceChangeSets)
      .where(eq(schema.contentDatabaseSourceChangeSets.id, seeded.changeSetId));
    expect(changeSet.state).toBe("pending_push");
  });

  it("rejects transition keys when no explicit change-set selection is supplied", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      metadata: {
        writeMode: "publish_updates",
        pushMode: "publish",
        allowPublicationTransitions: true,
        allowedWriteModes: ["autosave", "publish"],
      },
    });

    await expect(
      asOwner(() =>
        prepareReview.run({
          documentId: seeded.databaseDocumentId,
          sourceId: seeded.sourceId,
          pushModeConfirmation: "publish",
          transitions: {
            [seeded.changeSetId]: { publicationTransition: "publish" },
          },
        }),
      ),
    ).rejects.toThrow("does not belong to the requested Builder selection");

    const [changeSet] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceChangeSets)
      .where(eq(schema.contentDatabaseSourceChangeSets.id, seeded.changeSetId));
    expect(changeSet.state).toBe("pending_push");
  });

  it("refuses a transition on a page a collection editor can only view", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
      metadata: {
        writeMode: "publish_updates",
        pushMode: "publish",
        allowPublicationTransitions: true,
        allowedWriteModes: ["autosave", "publish"],
      },
    });
    const collaborator = "collaborator@example.com";
    await getDb()
      .insert(schema.documentShares)
      .values(
        (
          [
            [seeded.databaseDocumentId, "editor"],
            [seeded.rowDocumentId, "viewer"],
          ] as const
        ).map(([resourceId, role]) => ({
          id: `share_${resourceId}_${collaborator}`,
          resourceId,
          principalType: "user" as const,
          principalId: collaborator,
          role,
          createdBy: OWNER,
          createdAt: "2026-06-29T15:00:00.000Z",
        })),
      );
    const asCollaborator = <T>(fn: () => Promise<T>) =>
      runWithRequestContext({ userEmail: collaborator }, fn);
    const refusal = `Requires editor role on document ${seeded.rowDocumentId} (have viewer)`;

    await expect(
      asCollaborator(() =>
        prepareExecution.run({
          documentId: seeded.databaseDocumentId,
          sourceId: seeded.sourceId,
          changeSetId: seeded.changeSetId,
          pushModeConfirmation: "publish",
          publicationTransition: "publish",
        }),
      ),
    ).rejects.toThrow(refusal);
    await expect(
      asCollaborator(() =>
        prepareReview.run({
          documentId: seeded.databaseDocumentId,
          sourceId: seeded.sourceId,
          changeSetIds: [seeded.changeSetId],
          pushModeConfirmation: "publish",
          transitions: {
            [seeded.changeSetId]: { publicationTransition: "publish" },
          },
        }),
      ),
    ).rejects.toThrow(refusal);
    expect(
      await getDb()
        .select()
        .from(schema.contentDatabaseSourceExecutions)
        .where(
          eq(schema.contentDatabaseSourceExecutions.sourceId, seeded.sourceId),
        ),
    ).toEqual([]);

    const prepared = await asCollaborator(() =>
      prepareReview.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        changeSetIds: [seeded.changeSetId],
        pushModeConfirmation: "publish",
      }),
    );
    expect(prepared.review.rows).toHaveLength(1);
    expect(prepared.review.rows[0]?.effect).toBe("update_in_place");
  });

  it("preserves running and response-bearing execution evidence on prepare", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
    });
    await asOwner(() =>
      prepareReview.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        changeSetIds: [seeded.changeSetId],
        pushModeConfirmation: "autosave",
      }),
    );
    const [execution] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(
        eq(schema.contentDatabaseSourceExecutions.sourceId, seeded.sourceId),
      );
    const evidence = {
      preserved: true,
      response: { ok: true, status: 201, entryId: "remote-proof" },
    };
    await getDb()
      .update(schema.contentDatabaseSourceExecutions)
      .set({ state: "running", payloadJson: JSON.stringify(evidence) })
      .where(eq(schema.contentDatabaseSourceExecutions.id, execution.id));

    await asOwner(() =>
      prepareReview.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        changeSetIds: [seeded.changeSetId],
        pushModeConfirmation: "autosave",
      }),
    );
    const [preserved] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, execution.id));
    expect(preserved.state).toBe("running");
    expect(JSON.parse(preserved.payloadJson)).toEqual(evidence);
  });

  it("reuses one execution row across concurrent prepare calls", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
    });
    const prepare = () =>
      asOwner(() =>
        prepareExecution.run({
          documentId: seeded.databaseDocumentId,
          sourceId: seeded.sourceId,
          changeSetId: seeded.changeSetId,
          pushModeConfirmation: "autosave",
        }),
      );

    await Promise.all([prepare(), prepare()]);
    const executions = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(
        eq(schema.contentDatabaseSourceExecutions.sourceId, seeded.sourceId),
      );
    expect(executions).toHaveLength(1);
    const claims = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutionClaims)
      .where(
        eq(
          schema.contentDatabaseSourceExecutionClaims.sourceId,
          seeded.sourceId,
        ),
      );
    expect(claims).toHaveLength(1);
    expect(claims[0]?.executionId).toBe(executions[0]?.id);
  });

  it("surfaces a failed gate replacement instead of reporting a won race", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
    });
    const prepare = () =>
      asOwner(() =>
        prepareExecution.run({
          documentId: seeded.databaseDocumentId,
          sourceId: seeded.sourceId,
          changeSetId: seeded.changeSetId,
          pushModeConfirmation: "autosave",
        }),
      );
    await prepare();
    const readGate = async () =>
      (
        await getDb()
          .select()
          .from(schema.contentDatabaseSourceExecutions)
          .where(
            eq(
              schema.contentDatabaseSourceExecutions.sourceId,
              seeded.sourceId,
            ),
          )
      )[0];
    const before = await readGate();

    privateBlobs.setPutsUnavailable(true);
    try {
      await expect(prepare()).rejects.toThrow();
    } finally {
      privateBlobs.setPutsUnavailable(false);
    }
    expect(await readGate()).toEqual(before);
  });

  it("queues a prepared payload when execution insert fails and readback is empty", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
    });
    const db = getDb();
    const insertOriginal = db.insert.bind(db);
    const cleanupBefore = await db
      .select()
      .from(schema.contentDatabaseBuilderBlobCleanup);
    const cleanupReferencesBefore = new Set(
      cleanupBefore.map((row: { blobReference: string }) => row.blobReference),
    );
    const insertSpy = vi.spyOn(db, "insert").mockImplementation((table) => {
      if (table === schema.contentDatabaseSourceExecutions) {
        return {
          values: () => Promise.reject(new Error("simulated insert failure")),
        } as never;
      }
      return insertOriginal(table);
    });

    try {
      await expect(
        asOwner(() =>
          prepareReview.run({
            documentId: seeded.databaseDocumentId,
            sourceId: seeded.sourceId,
            changeSetIds: [seeded.changeSetId],
            pushModeConfirmation: "autosave",
          }),
        ),
      ).rejects.toThrow("simulated insert failure");
    } finally {
      insertSpy.mockRestore();
    }

    const executions = await db
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(
        eq(
          schema.contentDatabaseSourceExecutions.changeSetId,
          seeded.changeSetId,
        ),
      );
    const cleanupAfter = await db
      .select()
      .from(schema.contentDatabaseBuilderBlobCleanup);
    const queued = cleanupAfter.filter(
      (row: { blobReference: string }) =>
        !cleanupReferencesBefore.has(row.blobReference),
    );
    expect(executions).toHaveLength(0);
    expect(queued).toHaveLength(1);
    const blobId = (
      JSON.parse(queued[0]!.blobReference) as { handle: { id: string } }
    ).handle.id;
    expect(privateBlobs.blobs.has(blobId)).toBe(true);
  });

  it("records reconciliation in SQL when ambiguous-outcome payload storage fails", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
    });
    await asOwner(() =>
      prepareExecution.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        changeSetId: seeded.changeSetId,
        pushModeConfirmation: "autosave",
      }),
    );
    const [execution] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(
        eq(schema.contentDatabaseSourceExecutions.sourceId, seeded.sourceId),
      );
    const attemptToken = "ambiguous-builder-attempt";
    await getDb()
      .update(schema.contentDatabaseSourceExecutions)
      .set({ state: "running", attemptToken })
      .where(eq(schema.contentDatabaseSourceExecutions.id, execution.id));

    privateBlobs.setPutsUnavailable(true);
    try {
      await asOwner(() =>
        realExecutionDeps(
          seeded.sourceId,
          seeded.changeSetId,
        ).markExecutionFailed({
          executionId: execution.id,
          attemptToken,
          state: "reconciliation_required",
          summary: "Builder execution requires reconciliation.",
          payload: { response: { status: 503 } },
          lastError: "The Builder write outcome is ambiguous.",
          now: "2026-06-29T15:01:00.000Z",
        }),
      );
    } finally {
      privateBlobs.setPutsUnavailable(false);
    }

    const [after] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, execution.id));
    expect(after).toMatchObject({
      state: "reconciliation_required",
      attemptToken,
      payloadJson: execution.payloadJson,
      lastError: "The Builder write outcome is ambiguous.",
    });
  });

  it("keeps failed private payload deletion in the durable cleanup queue", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
    });
    await asOwner(() =>
      prepareExecution.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        changeSetId: seeded.changeSetId,
        pushModeConfirmation: "autosave",
      }),
    );
    const [execution] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(
        eq(schema.contentDatabaseSourceExecutions.sourceId, seeded.sourceId),
      );
    const payload = JSON.parse(execution.payloadJson) as Record<
      string,
      unknown
    >;
    const blobReference = payload[
      "__builder.execution.privatePayload"
    ] as string;
    const blobId = (JSON.parse(blobReference) as { handle: { id: string } })
      .handle.id;
    await getDb()
      .delete(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, execution.id));

    const deleteCallsBeforeEnqueue = privateBlobs.getDeleteCalls();
    await asOwner(() =>
      cleanupBuilderPrivatePayload(blobReference, "test cleanup"),
    );
    expect(privateBlobs.getDeleteCalls()).toBe(deleteCallsBeforeEnqueue);
    const queued = await getDb()
      .select()
      .from(schema.contentDatabaseBuilderBlobCleanup)
      .where(
        eq(
          schema.contentDatabaseBuilderBlobCleanup.blobReference,
          blobReference,
        ),
      );
    expect(queued).toHaveLength(1);
    expect(privateBlobs.blobs.has(blobId)).toBe(true);

    const sweep = await runRecurringSweepHandlers({
      deadlineAt: Date.now() + 5_000,
    });
    expect(sweep.failed).not.toContain(
      "content-builder-private-payload-cleanup",
    );

    const retried = await getDb()
      .select()
      .from(schema.contentDatabaseBuilderBlobCleanup)
      .where(
        eq(
          schema.contentDatabaseBuilderBlobCleanup.blobReference,
          blobReference,
        ),
      );
    expect(retried).toHaveLength(0);
    expect(privateBlobs.blobs.has(blobId)).toBe(false);
  });

  it("lets newer cleanup entries pass rows with scheduled retries", async () => {
    const db = getDb();
    await db.update(schema.contentDatabaseBuilderBlobCleanup).set({
      attemptCount: 0,
      nextAttemptAt: "2099-01-01T00:00:00.000Z",
    });

    const oldReferences = Array.from({ length: 50 }, (_, index) =>
      JSON.stringify({
        kind: "agent-native.builder-private-payload",
        version: 1,
        binding: { ownerEmail: OWNER, sourceId: `cleanup-fairness-${counter}` },
        sha256: "unused-in-cleanup-test",
        handle: {
          id: `missing-cleanup-blob-${counter}-${index}`,
          provider: "content-test-memory",
          opaque: true,
          encrypted: false,
        },
      }),
    );
    const newestId = `available-cleanup-blob-${counter}`;
    const newestReference = JSON.stringify({
      kind: "agent-native.builder-private-payload",
      version: 1,
      binding: { ownerEmail: OWNER, sourceId: `cleanup-fairness-${counter}` },
      sha256: "unused-in-cleanup-test",
      handle: {
        id: newestId,
        provider: "content-test-memory",
        opaque: true,
        encrypted: false,
      },
    });
    privateBlobs.blobs.set(newestId, new Uint8Array());
    await db.insert(schema.contentDatabaseBuilderBlobCleanup).values([
      ...oldReferences.map((blobReference, index) => ({
        blobReference,
        createdAt: new Date(Date.now() - 10_000 + index).toISOString(),
      })),
      {
        blobReference: newestReference,
        createdAt: new Date().toISOString(),
      },
    ]);

    await runRecurringSweepHandlers({ deadlineAt: Date.now() + 5_000 });
    const retriedRows = await db
      .select()
      .from(schema.contentDatabaseBuilderBlobCleanup)
      .where(eq(schema.contentDatabaseBuilderBlobCleanup.attemptCount, 1));
    expect(retriedRows).toHaveLength(50);
    expect(
      retriedRows.every((row) => Date.parse(row.nextAttemptAt) > Date.now()),
    ).toBe(true);

    await runRecurringSweepHandlers({ deadlineAt: Date.now() + 5_000 });
    const newestRow = await db
      .select()
      .from(schema.contentDatabaseBuilderBlobCleanup)
      .where(
        eq(
          schema.contentDatabaseBuilderBlobCleanup.blobReference,
          newestReference,
        ),
      );
    expect(newestRow).toHaveLength(0);
    expect(privateBlobs.blobs.has(newestId)).toBe(false);
  });

  it("preserves an active execution checkpoint when replacing source records", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
    });
    const db = getDb();
    const executionId = `replace-source-active-${counter}`;
    const checkpoint = JSON.stringify({
      response: { checkpoint: "preserved" },
    });
    await db.insert(schema.contentDatabaseSourceExecutions).values({
      id: executionId,
      ownerEmail: OWNER,
      sourceId: seeded.sourceId,
      changeSetId: seeded.changeSetId,
      adapter: "builder-cms",
      pushMode: "autosave",
      state: "response_received",
      idempotencyKey: `builder-cms:${seeded.sourceId}:${seeded.changeSetId}:autosave`,
      summary: "Builder response received.",
      payloadJson: checkpoint,
      attemptToken: "active-attempt",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    const [database] = await db
      .select()
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.id, seeded.databaseId));
    const [source] = await db
      .select()
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.id, seeded.sourceId));

    await expect(
      replaceSourceMetadata({
        database,
        source,
        sourceType: "builder-cms",
        sourceName: "Builder CMS replacement",
        sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
        now: new Date().toISOString(),
      }),
    ).rejects.toThrow(
      /while a Builder execution is running or awaiting reconciliation/,
    );

    const [execution] = await db
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, executionId));
    expect(execution).toMatchObject({
      state: "response_received",
      attemptToken: "active-attempt",
      payloadJson: checkpoint,
    });
  });

  it("preserves legacy duplicate gates and blocks their canonical claim", async () => {
    const seeded = await seedBuilderSource({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      changeSetState: "approved",
    });
    const now = "2026-07-13T18:00:00.000Z";
    const idempotencyKey = `builder-cms:${seeded.sourceId}:${seeded.changeSetId}:autosave`;
    await getDb()
      .insert(schema.contentDatabaseSourceExecutions)
      .values([
        {
          id: `duplicate-a-${counter}`,
          ownerEmail: OWNER,
          sourceId: seeded.sourceId,
          changeSetId: seeded.changeSetId,
          adapter: "builder-cms",
          pushMode: "autosave",
          state: "ready",
          idempotencyKey,
          summary: "First legacy gate",
          payloadJson: "{}",
          createdAt: now,
          updatedAt: now,
        },
        {
          id: `duplicate-b-${counter}`,
          ownerEmail: OWNER,
          sourceId: seeded.sourceId,
          changeSetId: seeded.changeSetId,
          adapter: "builder-cms",
          pushMode: "autosave",
          state: "running",
          idempotencyKey,
          summary: "Second legacy gate",
          payloadJson: "{}",
          createdAt: now,
          updatedAt: now,
        },
      ]);

    await asOwner(() =>
      prepareExecution.run({
        documentId: seeded.databaseDocumentId,
        sourceId: seeded.sourceId,
        changeSetId: seeded.changeSetId,
        pushModeConfirmation: "autosave",
      }),
    );

    const executions = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(
        eq(schema.contentDatabaseSourceExecutions.sourceId, seeded.sourceId),
      );
    const claims = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutionClaims)
      .where(
        eq(
          schema.contentDatabaseSourceExecutionClaims.sourceId,
          seeded.sourceId,
        ),
      );
    expect(executions).toHaveLength(2);
    expect(claims).toHaveLength(1);
    expect(
      executions.find((execution) => execution.id === claims[0]?.executionId),
    ).toMatchObject({ state: "reconciliation_required" });
  });
});
