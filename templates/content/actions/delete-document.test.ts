import { beforeEach, describe, expect, it, vi } from "vitest";

import { getDb } from "../server/db/index.js";

vi.mock("drizzle-orm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("drizzle-orm")>();
  return {
    ...actual,
    and: (...conds: unknown[]) => ({ __and: conds }),
    eq: (col: unknown, value: unknown) => ({ __eq: [col, value] }),
    inArray: (col: unknown, values: unknown[]) => ({
      __inArray: [col, values],
    }),
  };
});

const mutationLock = vi.hoisted(() => vi.fn());
const membershipLock = vi.hoisted(() => vi.fn());
const deletePrivateBlob = vi.hoisted(() => vi.fn());

vi.mock("@agent-native/core/private-blob", () => ({
  deletePrivateBlob,
}));

const pageLock = vi.hoisted(() =>
  vi.fn(async (_db: unknown, ids: Iterable<string>) => [...ids]),
);

vi.mock("./_content-database-mutation-lock.js", () => ({
  lockContentDatabaseMutation: mutationLock,
  touchContentDatabase: vi.fn(),
}));

vi.mock("./_database-membership-lock.js", () => ({
  lockDatabaseMemberships: membershipLock,
}));

vi.mock("../server/lib/document-comments.js", () => ({
  liveDocumentComments: () => undefined,
  reviewComments: { resourceId: "reviewComments.resourceId" },
}));

vi.mock("./_row-lock-order.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./_row-lock-order.js")>()),
  lockDocumentRows: pageLock,
}));

const { schema } = vi.hoisted(() => ({
  schema: {
    documents: {
      id: "documents.id",
      parentId: "documents.parentId",
      ownerEmail: "documents.ownerEmail",
    },
    contentDatabases: {
      id: "contentDatabases.id",
      documentId: "contentDatabases.documentId",
      ownerEmail: "contentDatabases.ownerEmail",
    },
    contentDatabaseItems: {
      id: "contentDatabaseItems.id",
      databaseId: "contentDatabaseItems.databaseId",
      documentId: "contentDatabaseItems.documentId",
      ownerEmail: "contentDatabaseItems.ownerEmail",
    },
    contentDatabaseItemKeyClaims: {
      databaseId: "contentDatabaseItemKeyClaims.databaseId",
      documentId: "contentDatabaseItemKeyClaims.documentId",
    },
    contentSpaceCatalogItems: {
      id: "contentSpaceCatalogItems.id",
      documentId: "contentSpaceCatalogItems.documentId",
    },
    documentPropertyDefinitions: {
      id: "documentPropertyDefinitions.id",
      databaseId: "documentPropertyDefinitions.databaseId",
    },
    contentDatabaseSources: {
      id: "contentDatabaseSources.id",
      databaseId: "contentDatabaseSources.databaseId",
    },
    contentDatabaseBodyHydrationQueue: {
      sourceId: "contentDatabaseBodyHydrationQueue.sourceId",
      documentId: "contentDatabaseBodyHydrationQueue.documentId",
    },
    contentDatabaseSourceExecutions: {
      sourceId: "contentDatabaseSourceExecutions.sourceId",
      changeSetId: "contentDatabaseSourceExecutions.changeSetId",
      state: "contentDatabaseSourceExecutions.state",
      updatedAt: "contentDatabaseSourceExecutions.updatedAt",
      ownerEmail: "contentDatabaseSourceExecutions.ownerEmail",
      payloadJson: "contentDatabaseSourceExecutions.payloadJson",
    },
    contentDatabaseBuilderBlobCleanup: {
      blobReference: "contentDatabaseBuilderBlobCleanup.blobReference",
    },
    contentDatabaseSourceChangeReviews: {
      sourceId: "contentDatabaseSourceChangeReviews.sourceId",
    },
    contentDatabaseSourceChangeSets: {
      sourceId: "contentDatabaseSourceChangeSets.sourceId",
    },
    contentDatabaseSourceRows: {
      sourceId: "contentDatabaseSourceRows.sourceId",
    },
    contentDatabaseSourceFields: {
      sourceId: "contentDatabaseSourceFields.sourceId",
    },
    documentPropertyValues: {
      propertyId: "documentPropertyValues.propertyId",
      documentId: "documentPropertyValues.documentId",
      ownerEmail: "documentPropertyValues.ownerEmail",
    },
    documentPropertyValueTombstones: {
      documentId: "documentPropertyValueTombstones.documentId",
      propertyId: "documentPropertyValueTombstones.propertyId",
    },
    documentBlockFieldContents: {
      propertyId: "documentBlockFieldContents.propertyId",
      documentId: "documentBlockFieldContents.documentId",
    },
    documentBlockFields: {
      id: "documentBlockFields.id",
      documentId: "documentBlockFields.documentId",
      propertyId: "documentBlockFields.propertyId",
    },
    documentBlocks: {
      fieldId: "documentBlocks.fieldId",
    },
    documentImports: {
      documentId: "documentImports.documentId",
      originalBlob: "documentImports.originalBlob",
    },
    pageLinks: {
      sourceDocumentId: "pageLinks.sourceDocumentId",
      targetDocumentId: "pageLinks.targetDocumentId",
    },
    pageNames: {
      documentId: "pageNames.documentId",
    },
    documentSyncLinks: {
      documentId: "documentSyncLinks.documentId",
      ownerEmail: "documentSyncLinks.ownerEmail",
    },
    documentVersions: {
      documentId: "documentVersions.documentId",
      ownerEmail: "documentVersions.ownerEmail",
    },
    documentBodySteps: {
      documentId: "documentBodySteps.documentId",
      ownerEmail: "documentBodySteps.ownerEmail",
    },
    builderDocSidecars: {
      documentId: "builderDocSidecars.documentId",
      ownerEmail: "builderDocSidecars.ownerEmail",
    },
    documentComments: {
      documentId: "documentComments.documentId",
      ownerEmail: "documentComments.ownerEmail",
    },
    documentShares: { resourceId: "documentShares.resourceId" },
    contentWebhookDeliveries: {
      documentId: "contentWebhookDeliveries.documentId",
    },
    contentFormSubmissions: {
      documentId: "contentFormSubmissions.documentId",
    },
    contentDatabaseMigrationReceipts: {
      databaseId: "contentDatabaseMigrationReceipts.databaseId",
    },
  },
}));

vi.mock("../server/db/index.js", () => ({
  getDb: vi.fn(),
  schema,
}));

import deleteDocument, { deleteDocumentRecursive } from "./delete-document";

type DeleteCall = { table: string; cond: unknown };

function tableNameFor(colRef: string): string {
  return colRef.split(".")[0];
}

function matches(row: Record<string, unknown>, cond: any): boolean {
  if (!cond) return true;
  if (cond.__and) return cond.__and.every((c: any) => matches(row, c));
  if (cond.__eq) {
    const [col, value] = cond.__eq;
    const key = String(col).split(".").pop() as string;
    return row[key] === value;
  }
  if (cond.__inArray) {
    const [col, values] = cond.__inArray;
    const key = String(col).split(".").pop() as string;
    return values.includes(row[key]);
  }
  return true;
}

describe("deleteDocumentRecursive", () => {
  let deleteCalls: DeleteCall[];
  let selectRows: Record<string, Record<string, unknown>[]>;
  let db: any;
  let transactionDepth: number;
  let operationsOutsideTransaction: string[];
  let insertCalls: Array<{ table: string; values: unknown }>;

  beforeEach(() => {
    mutationLock.mockReset();
    membershipLock.mockReset();
    deletePrivateBlob.mockReset();
    deletePrivateBlob.mockImplementation(async () => {
      expect(transactionDepth).toBe(0);
      return { deleted: true, provider: "test" };
    });
    pageLock.mockClear();
    deleteCalls = [];
    selectRows = {
      documents: [],
    };
    transactionDepth = 0;
    operationsOutsideTransaction = [];
    insertCalls = [];

    db = {
      select: () => ({
        from: (table: Record<string, string>) => ({
          where: async (cond: any) => {
            const name = tableNameFor(Object.values(table)[0] as string);
            if (transactionDepth === 0)
              operationsOutsideTransaction.push(`select:${name}`);
            const rows = selectRows[name] ?? [];
            return rows.filter((row) => matches(row, cond));
          },
        }),
      }),
      delete: (table: Record<string, string>) => ({
        where: (cond: any) => {
          const name = tableNameFor(Object.values(table)[0] as string);
          if (transactionDepth === 0)
            operationsOutsideTransaction.push(`delete:${name}`);
          deleteCalls.push({ table: name, cond });
          return {
            returning: async () =>
              (selectRows[name] ?? []).filter((row) => matches(row, cond)),
          };
        },
      }),
      insert: (table: Record<string, string>) => ({
        values: (values: unknown) => ({
          onConflictDoNothing: async () => {
            const name = tableNameFor(Object.values(table)[0] as string);
            if (transactionDepth === 0)
              operationsOutsideTransaction.push(`insert:${name}`);
            insertCalls.push({ table: name, values });
          },
        }),
      }),
      update: () => ({
        set: () => ({
          where: async () => [],
        }),
      }),
      transaction: async (run: (tx: unknown) => Promise<unknown>) => {
        transactionDepth += 1;
        try {
          return await run(db);
        } finally {
          transactionDepth -= 1;
        }
      },
    };
    db.selectDistinct = db.select;
    vi.mocked(getDb).mockReturnValue(db);
  });

  function seedBuilderSourceBlobs() {
    const ownerEmail = "owner-a@example.com";
    const sourceId = "source-1";
    const reference = (id: string, boundSourceId = sourceId) =>
      JSON.stringify({
        kind: "agent-native.builder-private-payload",
        version: 1,
        binding: { ownerEmail, sourceId: boundSourceId },
        sha256: "test-digest",
        handle: { id, provider: "test", opaque: true, encrypted: true },
      });
    selectRows.contentDatabases = [
      { id: "database-1", documentId: "database-doc", ownerEmail },
    ];
    selectRows.contentDatabaseSources = [
      { id: sourceId, databaseId: "database-1" },
    ];
    selectRows.contentDatabaseSourceExecutions = [
      {
        sourceId,
        ownerEmail,
        payloadJson: JSON.stringify({
          "__builder.execution.privatePayload": reference("execution"),
        }),
      },
      {
        sourceId,
        ownerEmail,
        payloadJson: JSON.stringify({
          "__builder.execution.privatePayload": reference(
            "foreign",
            "different-source",
          ),
        }),
      },
    ];
  }

  it("queues only matching deleted Builder blobs without inline deletion", async () => {
    seedBuilderSourceBlobs();
    await deleteDocumentRecursive(db, "database-doc", "owner-a@example.com");
    expect(
      new Set(
        insertCalls
          .filter((call) => call.table === "contentDatabaseBuilderBlobCleanup")
          .flatMap((call) => {
            const rows = Array.isArray(call.values)
              ? call.values
              : [call.values];
            return rows.map(
              (row) =>
                (
                  JSON.parse(
                    (row as { blobReference: string }).blobReference,
                  ) as { handle: { id: string } }
                ).handle.id,
            );
          }),
      ),
    ).toEqual(new Set(["execution"]));
    expect(deletePrivateBlob).not.toHaveBeenCalled();
  });

  it("preserves active Builder execution checkpoints during permanent deletion", async () => {
    seedBuilderSourceBlobs();
    selectRows.contentDatabaseSourceExecutions![0] = {
      ...selectRows.contentDatabaseSourceExecutions![0],
      state: "response_received",
      updatedAt: new Date().toISOString(),
    };

    await expect(
      deleteDocumentRecursive(db, "database-doc", "owner-a@example.com"),
    ).rejects.toMatchObject({
      errorCode: "builder_execution_running",
      statusCode: 409,
    });

    expect(mutationLock).toHaveBeenCalledWith(db, "database-1");
    expect(
      deleteCalls.some(
        (call) => call.table === "contentDatabaseSourceExecutions",
      ),
    ).toBe(false);
  });

  it("retains deleted-row blob references when commit acknowledgement is uncertain", async () => {
    seedBuilderSourceBlobs();
    const transaction = db.transaction;
    db.transaction = async (run: (tx: unknown) => Promise<unknown>) => {
      await transaction(run);
      throw new Error("commit acknowledgement lost");
    };
    await expect(
      deleteDocumentRecursive(db, "database-doc", "owner-a@example.com"),
    ).rejects.toThrow("commit acknowledgement lost");
    expect(deletePrivateBlob).not.toHaveBeenCalled();
  });

  it("keeps lock, final recollection, and cleanup on one transaction handle", async () => {
    await deleteDocumentRecursive(db, "doc-1", "owner-a@example.com");

    expect(operationsOutsideTransaction).toEqual([]);
    expect(transactionDepth).toBe(0);
  });

  it("locks a row document's parent database without deleting that database", async () => {
    selectRows.contentDatabaseItems = [
      {
        id: "row-membership",
        databaseId: "parent-database",
        documentId: "row-document",
        ownerEmail: "owner-a@example.com",
      },
    ];
    selectRows.contentDatabases = [
      {
        id: "parent-database",
        documentId: "parent-database-document",
        ownerEmail: "owner-a@example.com",
      },
    ];
    await deleteDocumentRecursive(db, "row-document", "owner-a@example.com");

    expect(mutationLock).toHaveBeenCalledWith(db, "parent-database");
    expect(pageLock).toHaveBeenCalledWith(db, ["row-document"]);
    expect(membershipLock.mock.invocationCallOrder[0]).toBeLessThan(
      pageLock.mock.invocationCallOrder[0]!,
    );
    const parentDatabaseDeletes = deleteCalls.filter(
      (call) => call.table === "contentDatabases",
    );
    expect(parentDatabaseDeletes).toEqual([]);
  });

  it("deletes document_comments rows for the document being deleted (n38)", async () => {
    await deleteDocumentRecursive(db, "doc-1", "owner-a@example.com");

    const commentDeletes = deleteCalls.filter(
      (c) => c.table === "documentComments",
    );
    expect(commentDeletes).toHaveLength(1);
    expect(commentDeletes[0].cond).toEqual({
      __and: [
        { __inArray: [schema.documentComments.documentId, ["doc-1"]] },
        { __eq: [schema.documentComments.ownerEmail, "owner-a@example.com"] },
      ],
    });
  });

  it("deletes the body steps that hold the deleted document's text", async () => {
    await deleteDocumentRecursive(db, "doc-1", "owner-a@example.com");

    const stepDeletes = deleteCalls.filter(
      (c) => c.table === "documentBodySteps",
    );
    expect(stepDeletes).toHaveLength(1);
    expect(stepDeletes[0].cond).toEqual({
      __and: [
        { __inArray: [schema.documentBodySteps.documentId, ["doc-1"]] },
        { __eq: [schema.documentBodySteps.ownerEmail, "owner-a@example.com"] },
      ],
    });
  });

  it("deletes the webhook events about the deleted document", async () => {
    await deleteDocumentRecursive(db, "doc-1", "owner-a@example.com");

    const eventDeletes = deleteCalls.filter(
      (c) => c.table === "contentWebhookDeliveries",
    );
    expect(eventDeletes.map((c) => c.cond)).toEqual([
      { __inArray: [schema.contentWebhookDeliveries.documentId, ["doc-1"]] },
    ]);
  });

  it("deletes the links the deleted page records", async () => {
    await deleteDocumentRecursive(db, "doc-1", "owner-a@example.com");

    const linkDeletes = deleteCalls.filter((c) => c.table === "pageLinks");
    expect(linkDeletes.map((c) => c.cond)).toEqual([
      { __inArray: [schema.pageLinks.sourceDocumentId, ["doc-1"]] },
    ]);
  });

  it("deletes the names the deleted page answers to", async () => {
    await deleteDocumentRecursive(db, "doc-1", "owner-a@example.com");

    const nameDeletes = deleteCalls.filter((c) => c.table === "pageNames");
    expect(nameDeletes.map((c) => c.cond)).toEqual([
      { __inArray: [schema.pageNames.documentId, ["doc-1"]] },
    ]);
  });

  it("deletes the form receipts that point at the deleted record", async () => {
    await deleteDocumentRecursive(db, "doc-1", "owner-a@example.com");

    expect(
      deleteCalls
        .filter((c) => c.table === "contentFormSubmissions")
        .map((c) => c.cond),
    ).toEqual([
      { __inArray: [schema.contentFormSubmissions.documentId, ["doc-1"]] },
    ]);
  });

  it("deletes document_comments for every recursively deleted child", async () => {
    selectRows.documents = [
      { id: "child-1", parentId: "doc-1", ownerEmail: "owner-a@example.com" },
      { id: "child-2", parentId: "doc-1", ownerEmail: "owner-a@example.com" },
    ];

    const deleted = await deleteDocumentRecursive(
      db,
      "doc-1",
      "owner-a@example.com",
    );

    expect(deleted.sort((a, b) => a.localeCompare(b))).toEqual(
      ["child-1", "child-2", "doc-1"].sort((a, b) => a.localeCompare(b)),
    );
    const commentDeleteDocIds = deleteCalls
      .filter((c) => c.table === "documentComments")
      .flatMap((c: any) => c.cond.__and[0].__inArray[1]);
    expect(commentDeleteDocIds.sort((a, b) => a.localeCompare(b))).toEqual(
      ["child-1", "child-2", "doc-1"].sort((a, b) => a.localeCompare(b)),
    );
  });

  it("includes database item pages in one recursive delete pass", async () => {
    selectRows.contentDatabases = [
      {
        id: "database-1",
        documentId: "database-doc",
        ownerEmail: "owner-a@example.com",
      },
    ];
    selectRows.contentDatabaseItems = [
      {
        id: "membership-1",
        databaseId: "database-1",
        documentId: "row-doc-1",
        ownerEmail: "owner-a@example.com",
      },
      {
        id: "membership-2",
        databaseId: "database-1",
        documentId: "row-doc-2",
        ownerEmail: "owner-a@example.com",
      },
    ];
    selectRows.documents = [
      { id: "row-doc-1", ownerEmail: "owner-a@example.com" },
      { id: "row-doc-2", ownerEmail: "owner-a@example.com" },
    ];

    const deleted = await deleteDocumentRecursive(
      db,
      "database-doc",
      "owner-a@example.com",
    );

    expect(deleted.sort()).toEqual(
      ["database-doc", "row-doc-1", "row-doc-2"].sort(),
    );

    const membershipDeletes = deleteCalls.filter(
      (c) =>
        c.table === "contentDatabaseItems" &&
        c.cond.__inArray?.[0] === schema.contentDatabaseItems.databaseId,
    );
    expect(membershipDeletes).toHaveLength(1);
    expect(membershipDeletes[0].cond).toEqual({
      __inArray: [schema.contentDatabaseItems.databaseId, ["database-1"]],
    });
    expect(mutationLock).toHaveBeenCalledWith(db, "database-1");
    expect(membershipLock).toHaveBeenCalledWith(
      db,
      expect.arrayContaining(["membership-1", "membership-2"]),
    );
  });

  it("recollects database rows after acquiring the permanent-cleanup lock", async () => {
    selectRows.contentDatabases = [
      {
        id: "database-1",
        documentId: "database-doc",
        ownerEmail: "owner-a@example.com",
      },
    ];
    selectRows.contentDatabaseItems = [
      {
        databaseId: "database-1",
        documentId: "row-doc-1",
        ownerEmail: "owner-a@example.com",
      },
    ];
    selectRows.documents = [
      { id: "row-doc-1", ownerEmail: "owner-a@example.com" },
    ];
    mutationLock.mockImplementationOnce(async () => {
      selectRows.contentDatabaseItems.push({
        databaseId: "database-1",
        documentId: "late-row-doc",
        ownerEmail: "owner-a@example.com",
      });
      selectRows.documents.push({
        id: "late-row-doc",
        ownerEmail: "owner-a@example.com",
      });
    });

    const deleted = await deleteDocumentRecursive(
      db,
      "database-doc",
      "owner-a@example.com",
    );

    expect(deleted.sort()).toEqual(
      ["database-doc", "late-row-doc", "row-doc-1"].sort(),
    );
    expect(operationsOutsideTransaction).toEqual([]);
  });

  it("does not collect foreign-owned database item documents", async () => {
    selectRows.contentDatabases = [
      {
        id: "database-1",
        documentId: "database-doc",
        ownerEmail: "owner-a@example.com",
      },
    ];
    selectRows.contentDatabaseItems = [
      {
        id: "membership-1",
        databaseId: "database-1",
        documentId: "row-doc-1",
        ownerEmail: "owner-a@example.com",
      },
      {
        id: "membership-foreign",
        databaseId: "database-1",
        documentId: "foreign-row-doc",
        ownerEmail: "owner-b@example.com",
      },
      {
        id: "membership-mismatched",
        databaseId: "database-1",
        documentId: "mismatched-row-doc",
        ownerEmail: "owner-a@example.com",
      },
    ];
    selectRows.documents = [
      { id: "row-doc-1", ownerEmail: "owner-a@example.com" },
      { id: "foreign-row-doc", ownerEmail: "owner-b@example.com" },
      { id: "mismatched-row-doc", ownerEmail: "owner-b@example.com" },
    ];

    const deleted = await deleteDocumentRecursive(
      db,
      "database-doc",
      "owner-a@example.com",
    );

    expect(deleted.sort()).toEqual(["database-doc", "row-doc-1"].sort());
  });

  it("chunks the final documents delete", async () => {
    selectRows.documents = Array.from({ length: 95 }, (_, index) => ({
      id: `child-${index}`,
      parentId: "doc-1",
      ownerEmail: "owner-a@example.com",
    }));

    await deleteDocumentRecursive(db, "doc-1", "owner-a@example.com");

    const documentDeletes = deleteCalls.filter((c) => c.table === "documents");
    expect(documentDeletes).toHaveLength(2);
    expect(
      documentDeletes.map((c: any) => c.cond.__and[0].__inArray[1].length),
    ).toEqual([90, 6]);
  });

  it("tells every collaborator who can read the page that it moved to Trash", () => {
    expect(
      deleteDocument.changeResource?.({ id: "doc-1" }, {
        success: true,
      } as never),
    ).toEqual({ resourceType: "document", resourceId: "doc-1" });
  });

  it("does not announce a change when the page was only removed from Favorites", () => {
    expect(
      deleteDocument.changeResource?.(
        { id: "doc-1", databaseDocumentId: "favorites-doc" },
        { success: true, deleted: 0, removed: 1 } as never,
      ),
    ).toBeNull();
  });
});
