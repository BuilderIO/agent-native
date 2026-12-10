import { ActionContractError } from "@agent-native/core/action";
import { describe, expect, it, vi } from "vitest";

import type {
  ContentDatabaseItem,
  ContentDatabaseSourceChangeSet,
  DocumentProperty,
  DocumentPropertyValue,
} from "../shared/api";
import { builderBlocksHash } from "../shared/builder-mdx";
import {
  BUILDER_CMS_BODY_BLOCK_COUNT_KEY,
  BUILDER_CMS_BODY_BLOCKS_HASH_KEY,
  BUILDER_CMS_BODY_CONTENT_KEY,
  BUILDER_CMS_BODY_LAST_UPDATED_KEY,
  BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY,
  BUILDER_CMS_BODY_READABLE_MAP_KEY,
  BUILDER_CMS_BODY_SIDECARS_KEY,
  BUILDER_CMS_FIXTURE_ROW_PROVENANCE,
} from "./_builder-cms-source-adapter";
import { BUILDER_CMS_UNPUBLISHED_CHANGES_KEY } from "./_builder-cms-unpublished-changes";
import { resolveBuilderCmsWriteEffect } from "./_builder-cms-write-adapter";
import {
  builderCmsContinuationIdentityProblem,
  builderCmsContinuationNeedsRestart,
  buildBuilderLocalOutboundChangeSets,
  builderBodyChangeForLocalContent,
  builderBodyChangeForSourceSnapshotDocument,
  builderBodyChangeForUnsourcedLocalCreate,
  builderBodyHydrationPriorityForRequest,
  builderBodyHydrationAttemptIsTerminal,
  builderBodyHydrationNextAttemptAt,
  builderBodyHydrationFailureEvidence,
  builderBodyIsRawPlaceholderOnly,
  builderBodyNeedsSourceComponentWrite,
  builderBodyReadSourceValues,
  knownBuilderReviewDocumentIds,
  builderSourcePropertyAssignments,
  builderBodyHydrationVersion,
  builderBodyUnavailableVersion,
  builderBodyHydrationNeedsLiveBaseline,
  builderBodyHydrationIsCodecMigration,
  builderBodyHydrationCanAdoptSameVersionVariant,
  builderBodyBaselineHasSameVersionConflict,
  builderAuthoritativeRawBodyHash,
  builderBodyHydrationBulkChunkLimit,
  builderCmsEntryAlreadyRepresented,
  builderCmsSourceContinuationIsCurrent,
  builderExecutionIsProvablyLocallyBlockedUnsent,
  latestSnapshotExecutionIds,
  hydrateSnapshotExecutionRows,
  canRefreshLocallyBlockedBuilderReview,
  withoutReplacedBuilderChangeSets,
  buildMockBodyChange,
  buildMockFieldChange,
  withBuilderBodySourceValues,
  mapBuilderCmsEntriesToLocalItems,
  mergeBuilderCmsModelFieldsPreservingReferenceModels,
  mockProposedValue,
  normalizeSourceFederation,
  normalizeSourceFreshness,
  refreshBuilderBodySourceValuesFromStoredLossless,
  serializeBuilderCmsSourceReadMetadataRecord,
  serializeSourceField,
  serializeSourceMetadataRecord,
  sourceSnapshotValuesJsonProjectionSql,
  sourceSnapshotDocumentSelection,
  sourceSnapshotPageDocumentIds,
  sourceValuesForSnapshot,
  sourceValuesForSeededSourceRow,
  sourceChangeSetKey,
  sourceChangeSetSummary,
  sortBuilderBodyHydrationQueueForProcessing,
} from "./_database-source-utils";
import { serializeBodyHydration } from "./_database-utils";
import { interactiveHtmlUrl } from "./_interactive-html-blocks";

vi.mock("./_body-block-fields", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./_body-block-fields")>()),
  bodyBlocksPropertyIds: async () => [],
}));

describe("Builder body hydration failure evidence", () => {
  it.each([
    ["builder_source_binding_required", 409],
    ["builder_connection_required", 412],
    ["builder_oauth_reauthorization_required", 400],
  ])("keeps %s retryable", (errorCode, statusCode) => {
    const evidence = builderBodyHydrationFailureEvidence(
      new ActionContractError("Builder source binding is unavailable.", {
        errorCode,
        statusCode,
      }),
    );

    expect(evidence).toMatchObject({
      retryable: true,
      providerStatus: errorCode,
    });
  });

  it("keeps unrelated conflicts terminal", () => {
    const evidence = builderBodyHydrationFailureEvidence(
      new ActionContractError("The read cursor is stale.", {
        errorCode: "builder_source_continuation_mismatch",
        statusCode: 409,
      }),
    );

    expect(evidence.retryable).toBe(false);
  });

  it("retries a read Content's own database timed out on", () => {
    const timeout = Object.assign(
      new Error("DB connect timed out after 15000ms (connection terminated)"),
      { name: "DbTimeoutError", code: "CONNECT_TIMEOUT" },
    );

    expect(builderBodyHydrationFailureEvidence(timeout)).toMatchObject({
      reason: "transient_read_failure",
      providerStatus: "database",
      retryable: true,
    });
  });

  it("keeps a body Content can't convert terminal", () => {
    expect(
      builderBodyHydrationFailureEvidence(
        new Error("The body has a block Content can't read."),
      ),
    ).toMatchObject({ reason: "conversion_failed", retryable: false });
  });
});

describe("Builder execution snapshot payload hydration", () => {
  it("selects only the latest execution row from each change set", () => {
    const ids = latestSnapshotExecutionIds([
      { id: "old-review", changeSetId: "review" },
      { id: "old-history", changeSetId: "history" },
      { id: "new-review", changeSetId: "review" },
    ]);

    expect(ids).toEqual(new Set(["old-history", "new-review"]));
  });

  it("bounds concurrent reads and isolates unavailable payloads", async () => {
    const rows = Array.from({ length: 9 }, (_, index) => ({
      id: `execution-${index}`,
      payloadJson: `payload-${index}`,
    })) as unknown as Parameters<typeof hydrateSnapshotExecutionRows>[0];
    let inFlight = 0;
    let maximumInFlight = 0;

    const hydrated = await hydrateSnapshotExecutionRows(rows, async (row) => {
      inFlight += 1;
      maximumInFlight = Math.max(maximumInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 0));
      inFlight -= 1;
      if (row.id === "execution-3") throw new Error("payload unavailable");
      return row;
    });

    expect(maximumInFlight).toBe(4);
    expect(hydrated).toHaveLength(rows.length);
    expect(hydrated[3]).toMatchObject({
      payloadJson: JSON.stringify({ unavailable: true }),
      payloadUnavailable: true,
    });
    expect(hydrated.filter((row) => row.payloadUnavailable)).toHaveLength(1);
  });

  it("hydrates only executions needed by an unscoped review snapshot", async () => {
    const rows = [
      { id: "current", changeSetId: "reviewable" },
      { id: "history", changeSetId: "succeeded-history" },
    ] as unknown as Parameters<typeof hydrateSnapshotExecutionRows>[0];
    const hydratedIds: string[] = [];

    const hydrated = await hydrateSnapshotExecutionRows(
      rows,
      async (row) => {
        hydratedIds.push(row.id);
        return row;
      },
      (row) => row.changeSetId === "reviewable",
    );

    expect(hydratedIds).toEqual(["current"]);
    expect(hydrated[0]?.payloadUnavailable).toBeUndefined();
    expect(hydrated[1]).toMatchObject({
      payloadUnavailable: true,
      payloadJson: JSON.stringify({ unavailable: true }),
    });
  });
});

function property(
  type: DocumentProperty["definition"]["type"],
  value: DocumentProperty["value"],
): DocumentProperty {
  return {
    definition: {
      id: "prop-1",
      databaseId: "db-1",
      name: "Headline",
      type,
      visibility: "always_show",
      options: {},
      position: 0,
      createdAt: "2026-06-08T00:00:00.000Z",
      updatedAt: "2026-06-08T00:00:00.000Z",
    },
    value,
    editable: true,
  };
}

function item(id: string, title: string): ContentDatabaseItem {
  return {
    id: `item-${id}`,
    databaseId: "database-1",
    position: 0,
    document: {
      id,
      parentId: "database-page",
      title,
      content: "",
      icon: null,
      position: 0,
      isFavorite: false,
      hideFromSearch: false,
      visibility: "private",
      createdAt: "2026-06-08T00:00:00.000Z",
      updatedAt: "2026-06-08T00:00:00.000Z",
    },
    properties: [],
  };
}

describe("database source helpers", () => {
  it("finds saved continuation identity drift and cross-page overlap", () => {
    expect(
      builderCmsContinuationIdentityProblem({
        continueOffset: 1,
        activeReadSourceRowIds: ["entry-1", "entry-2"],
      }),
    ).toMatch(/exceeds its saved provider offset/);
    expect(
      builderCmsContinuationIdentityProblem({
        continueOffset: 2,
        activeReadSourceRowIds: ["entry-1", "entry-2"],
        entries: [{ id: "entry-2" }, { id: "entry-3" }],
      }),
    ).toMatch(/repeated an entry from an earlier page/);
  });

  it("accepts a provider offset beyond the normalized source row count", () => {
    expect(
      builderCmsContinuationIdentityProblem({
        continueOffset: 2,
        activeReadSourceRowIds: ["entry-1"],
      }),
    ).toBeNull();
  });

  it("restarts a continuation only when Builder's collection no longer matches it", () => {
    const progress = {
      requestedLimit: 10_000,
      pageSize: 100,
      startOffset: 100,
      nextOffset: 100,
      fetchedEntryCount: 100,
      hasMore: false,
      partial: false,
      readMode: "builder-api" as const,
    };
    const failedRead = (errorCode?: string) => ({
      state: "error" as const,
      entries: [],
      fetchedAt: "2026-12-04T16:45:25.952Z",
      message: "Builder read failed.",
      ...(errorCode ? { errorCode } : {}),
      progress,
    });
    const continuation = {
      continueOffset: 100,
      activeReadSourceRowIds: ["entry-1"],
      savedCollectionCount: 587,
    };
    expect(
      builderCmsContinuationNeedsRestart({
        ...continuation,
        read: failedRead("builder_source_changed"),
      }),
    ).toBe(true);
    expect(
      builderCmsContinuationNeedsRestart({
        ...continuation,
        read: failedRead("builder_source_continuation_mismatch"),
      }),
    ).toBe(true);
    expect(
      builderCmsContinuationNeedsRestart({
        ...continuation,
        read: failedRead("builder_upstream_failed"),
      }),
    ).toBe(false);
    expect(
      builderCmsContinuationNeedsRestart({
        ...continuation,
        read: failedRead(),
      }),
    ).toBe(false);
    expect(
      builderCmsContinuationNeedsRestart({
        ...continuation,
        savedCollectionCount: undefined,
        read: failedRead("builder_source_continuation_mismatch"),
      }),
    ).toBe(false);
    expect(
      builderCmsContinuationNeedsRestart({
        ...continuation,
        read: failedRead("builder_response_invalid"),
      }),
    ).toBe(false);
    expect(
      builderCmsContinuationNeedsRestart({
        continueOffset: 0,
        activeReadSourceRowIds: [],
        savedCollectionCount: 587,
        read: failedRead("builder_source_changed"),
      }),
    ).toBe(false);
    expect(
      builderCmsContinuationNeedsRestart({
        ...continuation,
        read: {
          state: "live",
          entries: [
            {
              id: "entry-1",
              model: "blog-article",
              title: "Repeated",
              urlPath: "/blog/repeated",
              updatedAt: "2026-12-04T16:45:25.952Z",
              sourceValues: {},
            },
          ],
          fetchedAt: "2026-12-04T16:45:25.952Z",
          message: null,
          progress,
        },
      }),
    ).toBe(true);
  });

  it("page-scopes primary Builder rows without truncating secondary federation", () => {
    expect(
      sourceSnapshotPageDocumentIds({
        sourceType: "builder-cms",
        metadataJson: "{}",
        documentIds: ["doc-1", "doc-2"],
      }),
    ).toEqual(["doc-1", "doc-2"]);
    expect(
      sourceSnapshotPageDocumentIds({
        sourceType: "builder-cms",
        metadataJson: "{}",
        documentIds: [],
      }),
    ).toEqual([]);

    expect(
      sourceSnapshotPageDocumentIds({
        sourceType: "builder-cms",
        metadataJson: JSON.stringify({
          federation: {
            role: "secondary",
            keyField: "slug",
            normalizationFormula: "lower(trim(value))",
            join: {
              kind: "identity",
              collection: null,
              localExpr: "{Slug}",
              remoteKeyField: "slug",
              normalizationFormula: "lower(trim(value))",
            },
          },
        }),
        documentIds: ["doc-1"],
      }),
    ).toBeUndefined();

    expect(
      sourceSnapshotPageDocumentIds({
        sourceType: "local-table",
        metadataJson: "{}",
        documentIds: ["doc-1"],
      }),
    ).toBeUndefined();
  });

  it("keeps the provider-bound property when duplicate local labels collide", () => {
    const existingFields = [
      {
        propertyId: "local-blurb",
        sourceFieldKey: "data.blurb",
        provenance: "source field",
      },
      {
        propertyId: "builder-blurb",
        sourceFieldKey: "data.blurb",
        provenance: "Builder model field",
      },
    ];
    const properties = [
      {
        definition: { id: "local-blurb", name: "Blurb", type: "text" },
      },
      {
        definition: { id: "builder-blurb", name: "Blurb", type: "text" },
      },
      {
        definition: { id: "summary", name: "Summary", type: "text" },
      },
    ];

    for (const fields of [existingFields, [...existingFields].reverse()]) {
      const assignments = builderSourcePropertyAssignments({
        properties,
        existingFields: fields,
      });

      expect(
        assignments.map(({ property, sourceFieldKey }) => ({
          propertyId: property.definition.id,
          sourceFieldKey,
        })),
      ).toEqual([
        {
          propertyId: "builder-blurb",
          sourceFieldKey: "data.blurb",
        },
        {
          propertyId: "summary",
          sourceFieldKey: "data.summary",
        },
      ]);
    }
  });

  it("accepts only the persisted Builder continuation offset", () => {
    const metadataJson = JSON.stringify({
      sourceFetchState: "fetching",
      lastReadHasMore: true,
      lastReadNextOffset: 400,
      activeReadSourceRowIds: ["entry-1"],
    });

    expect(builderCmsSourceContinuationIsCurrent(metadataJson, 400)).toBe(true);
    expect(builderCmsSourceContinuationIsCurrent(metadataJson, 100)).toBe(
      false,
    );
    expect(builderCmsSourceContinuationIsCurrent(metadataJson, 0)).toBe(false);
    expect(
      builderCmsSourceContinuationIsCurrent(
        JSON.stringify({
          sourceFetchState: "fetching",
          lastReadHasMore: true,
          lastReadNextOffset: 400,
        }),
        400,
      ),
    ).toBe(false);
    expect(
      builderCmsSourceContinuationIsCurrent(
        JSON.stringify({
          sourceFetchState: "idle",
          lastReadHasMore: false,
          lastReadNextOffset: 580,
        }),
        400,
      ),
    ).toBe(false);
  });

  it("selects document bodies only for explicitly heavy Builder snapshots", () => {
    expect(sourceSnapshotDocumentSelection(false)).not.toHaveProperty(
      "content",
    );
    expect(sourceSnapshotDocumentSelection(true)).toHaveProperty("content");
  });

  it("refreshes only execution evidence that proves dispatch never started", () => {
    const locallyBlocked = {
      state: "blocked",
      attemptToken: null,
      payloadJson: JSON.stringify({
        request: { method: "POST" },
        dryRun: { status: "blocked" },
      }),
    };
    expect(builderExecutionIsProvablyLocallyBlockedUnsent(locallyBlocked)).toBe(
      true,
    );
    expect(canRefreshLocallyBlockedBuilderReview([])).toBe(true);
    expect(canRefreshLocallyBlockedBuilderReview([locallyBlocked])).toBe(true);
    expect(
      builderExecutionIsProvablyLocallyBlockedUnsent({
        ...locallyBlocked,
        payloadJson: JSON.stringify({
          dryRun: { status: "validated" },
          livePreflight: { blocksHash: "new-live-hash" },
        }),
      }),
    ).toBe(true);

    for (const execution of [
      { ...locallyBlocked, state: "running" },
      { ...locallyBlocked, state: "response_received" },
      { ...locallyBlocked, state: "reconciliation_required" },
      { ...locallyBlocked, state: "failed", attemptToken: "attempt-1" },
      {
        ...locallyBlocked,
        payloadJson: JSON.stringify({
          dryRun: { status: "blocked" },
          response: { status: 201 },
        }),
      },
    ]) {
      expect(builderExecutionIsProvablyLocallyBlockedUnsent(execution)).toBe(
        false,
      );
      expect(canRefreshLocallyBlockedBuilderReview([execution])).toBe(false);
    }
  });

  it("drops a never-sent save once a later retry of it reached Builder", () => {
    const blocked = {
      state: "blocked",
      attemptToken: null,
      payloadJson: JSON.stringify({ dryRun: { status: "blocked" } }),
    };
    const title = (proposedValue: string) => ({
      propertyId: null,
      propertyName: "Title",
      localFieldKey: "title",
      sourceFieldKey: "data.title",
      currentValue: "Draft",
      proposedValue,
    });
    const body = { summary: "Body", currentExcerpt: null, proposedExcerpt: "" };
    const save = (
      id: string,
      createdAt: string,
      overrides: Partial<{
        state: "approved" | "applied";
        pushMode: "autosave" | "draft";
        documentId: string;
        fieldChanges: ReturnType<typeof title>[];
        bodyChange: typeof body | null;
      }> = {},
    ) => ({
      id,
      documentId: "doc-1",
      direction: "outbound" as const,
      state: "approved" as const,
      pushMode: "autosave" as const,
      createdAt,
      fieldChanges: [title("First")],
      bodyChange: body,
      ...overrides,
    });
    const changeSets = [
      save("row-1-change", "2026-06-29T15:00:00.000Z"),
      save("row-1-change-revision-a", "2026-06-29T15:01:00.000Z"),
      save("row-1-change-revision-a-2", "2026-06-29T15:02:00.000Z", {
        state: "applied",
      }),
      save("row-1-change-revision-a-3", "2026-06-29T15:02:00.000Z"),
      save("row-1-change-revision-b", "2026-06-29T15:03:00.000Z"),
      save("row-1-change-revision-c", "2026-06-29T15:00:30.000Z"),
      save("row-1-change-revision-e", "2026-06-29T15:01:30.000Z", {
        fieldChanges: [title("Older")],
      }),
      save("row-1-draft", "2026-06-29T15:00:00.000Z", { pushMode: "draft" }),
      save("row-1-change-revision-d", "2026-06-29T15:00:40.000Z", {
        pushMode: "draft",
      }),
      save("row-2-change", "2026-06-29T15:00:00.000Z", {
        documentId: "doc-2",
      }),
      save("row-3-change", "2026-06-29T15:00:00.000Z", {
        documentId: "doc-3",
        fieldChanges: [],
      }),
      save("row-3-change-revision-x", "2026-06-29T15:01:00.000Z", {
        documentId: "doc-3",
        state: "applied",
        bodyChange: null,
      }),
    ];
    const executions = new Map(
      changeSets.map((changeSet) => [changeSet.id, [blocked]]),
    );
    executions.set("row-1-change-revision-a-2", [
      { ...blocked, state: "succeeded", attemptToken: "attempt-1" },
    ]);
    executions.set("row-1-change-revision-c", [
      { ...blocked, state: "failed", attemptToken: "attempt-2" },
    ]);

    expect(
      withoutReplacedBuilderChangeSets(changeSets, executions).map(
        (changeSet) => changeSet.id,
      ),
    ).toEqual([
      "row-1-change-revision-a-2",
      "row-1-change-revision-b",
      "row-1-change-revision-c",
      "row-1-change-revision-e",
      "row-1-draft",
      "row-1-change-revision-d",
      "row-2-change",
      "row-3-change",
      "row-3-change-revision-x",
    ]);
    expect(
      withoutReplacedBuilderChangeSets(
        changeSets.filter(
          (changeSet) => changeSet.id !== "row-1-change-revision-a-2",
        ),
        executions,
      ),
    ).toHaveLength(changeSets.length - 1);
  });

  it("uses one fewer transaction for the 584-row Postgres hydration case", () => {
    expect(builderBodyHydrationBulkChunkLimit()).toBe(200);
  });

  it("serializes queued Builder body hydration with an unset item status as pending", () => {
    expect(
      serializeBodyHydration(
        {
          bodyHydrationStatus: null,
          bodyHydrationAttemptedAt: null,
          bodyHydrationError: null,
          bodyHydrationVersion: null,
        } as any,
        { queued: true },
      ).status,
    ).toBe("pending");
  });

  it("normalizes freshness safely", () => {
    expect(normalizeSourceFreshness("fresh")).toBe("fresh");
    expect(normalizeSourceFreshness("stale")).toBe("stale");
    expect(normalizeSourceFreshness("mysterious fog")).toBe("unknown");
  });

  it("rejects unreadable source field write policy during serialization", () => {
    const row = {
      id: "field-1",
      propertyId: "property-1",
      localFieldKey: "property-1",
      sourceFieldKey: "field",
      sourceFieldLabel: "Field",
      sourceFieldType: "text",
      mappingType: "property",
      writeOwner: "unknown",
      readOnly: 0,
      provenance: "test",
      freshness: "fresh",
      lastSyncedAt: null,
    };
    expect(() => serializeSourceField(row as never, "Field")).toThrow(
      "Invalid Content source field write owner: unknown",
    );
    expect(() =>
      serializeSourceField(
        { ...row, writeOwner: "local", readOnly: 2 } as never,
        "Field",
      ),
    ).toThrow("Invalid Content source field read-only value: 2");
  });

  it("omits heavy Builder body payloads from read snapshots", () => {
    const values = {
      "data.title": "Readable title",
      "data.tags": ["AI", "CMS"],
      [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "hash-1",
      [BUILDER_CMS_BODY_CONTENT_KEY]: "Readable hydrated body",
      [BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY]: "<BuilderText />",
      [BUILDER_CMS_BODY_READABLE_MAP_KEY]: '{"blocks":[]}',
      [BUILDER_CMS_BODY_SIDECARS_KEY]: '{"huge":"sidecar"}',
    };

    expect(sourceValuesForSnapshot(values)).toEqual({
      "data.title": "Readable title",
      "data.tags": ["AI", "CMS"],
      [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "hash-1",
    });
    expect(
      sourceValuesForSnapshot(values, { includeHeavyBuilderBodyValues: true }),
    ).toBe(values);
  });

  it("strips heavy Builder bodies in the database snapshot projection", () => {
    const postgresProjection = sourceSnapshotValuesJsonProjectionSql();
    expect(postgresProjection).toContain("::jsonb");
    for (const key of [
      BUILDER_CMS_BODY_CONTENT_KEY,
      BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY,
      BUILDER_CMS_BODY_READABLE_MAP_KEY,
      BUILDER_CMS_BODY_SIDECARS_KEY,
    ]) {
      expect(postgresProjection).toContain(key);
    }
  });

  it("drops stored federation metadata with unsafe regex formulas", () => {
    expect(
      normalizeSourceFederation({
        role: "primary",
        keyField: "url",
        normalizationFormula: 'regexextract({url}, "(a+)+$", 1)',
        join: {
          kind: "identity",
          collection: null,
          localExpr: "{canonical}",
          remoteKeyField: "url",
          normalizationFormula: 'regexextract({url}, "(a+)+$", 1)',
        },
      }),
    ).toBeUndefined();
  });

  it("serializes Builder read progress metadata for partial refreshes", () => {
    expect(
      JSON.parse(
        serializeBuilderCmsSourceReadMetadataRecord({
          sourceTable: "blog-article",
          readState: "live",
          entryCount: 100,
          matchedRowCount: 98,
          progress: {
            requestedLimit: 500,
            pageSize: 100,
            startOffset: 0,
            nextOffset: 100,
            fetchedEntryCount: 100,
            hasMore: true,
            partial: true,
            readMode: "builder-api",
            sourceSpacePublicKey: "selected-space-key",
            sourceConnectionId: "builder-oauth-connection-1",
            observedCollectionCount: 580,
          },
          sourceFetchState: "fetching",
        }),
      ),
    ).toMatchObject({
      readMode: "builder-api",
      liveReadConfigured: true,
      lastReadEntryCount: 100,
      lastReadMatchedRowCount: 98,
      lastReadLimit: 500,
      lastReadFetchedEntryCount: 100,
      lastReadCollectionCount: 580,
      lastReadPartial: true,
      lastReadHasMore: true,
      lastReadNextOffset: 100,
      sourceFetchState: "fetching",
      builderSpacePublicKey: "selected-space-key",
      connectionId: "builder-oauth-connection-1",
    });
  });

  it("clears an old collection count when a new read has no count evidence", () => {
    const metadata = JSON.parse(
      serializeBuilderCmsSourceReadMetadataRecord({
        sourceTable: "blog-article",
        readState: "live",
        entryCount: 10,
        matchedRowCount: 10,
        existingMetadataJson: JSON.stringify({ lastReadCollectionCount: 580 }),
        progress: {
          requestedLimit: 500,
          pageSize: 100,
          startOffset: 0,
          nextOffset: 10,
          fetchedEntryCount: 10,
          hasMore: false,
          partial: false,
          readMode: "builder-api",
        },
      }),
    );

    expect(metadata).not.toHaveProperty("lastReadCollectionCount");
  });

  it("records suspicious empty Builder reads without calling them healthy", () => {
    expect(
      JSON.parse(
        serializeBuilderCmsSourceReadMetadataRecord({
          sourceTable: "blog-article",
          readState: "live",
          entryCount: 0,
          matchedRowCount: 0,
          suspiciousEmpty: true,
          sourceFetchState: "error",
        }),
      ),
    ).toMatchObject({
      liveReadConfigured: true,
      lastReadEntryCount: 0,
      lastReadSuspiciousEmpty: true,
      sourceFetchState: "error",
      activeReadSourceRowIds: [],
    });
  });

  it("clears the Builder refresh claim when read metadata is finalized", () => {
    const metadata = JSON.parse(
      serializeBuilderCmsSourceReadMetadataRecord({
        sourceTable: "agent-native-blog-article-test",
        readState: "live",
        entryCount: 580,
        matchedRowCount: 580,
        existingMetadataJson: JSON.stringify({
          builderContinuationClaimId: "claim-1",
          builderContinuationClaimOffset: 400,
        }),
        completedBuilderContinuationClaimId: "claim-1",
      }),
    );

    expect(metadata).not.toHaveProperty("builderContinuationClaimId");
    expect(metadata).not.toHaveProperty("builderContinuationClaimOffset");
  });

  it("preserves a Builder refresh claim for unrelated metadata writers", () => {
    const metadata = JSON.parse(
      serializeBuilderCmsSourceReadMetadataRecord({
        sourceTable: "agent-native-blog-article-test",
        readState: "live",
        entryCount: 400,
        matchedRowCount: 400,
        existingMetadataJson: JSON.stringify({
          builderContinuationClaimId: "claim-1",
          builderContinuationClaimOffset: 400,
          builderContinuationClaimedAt: "2026-01-01T00:00:00.000Z",
        }),
      }),
    );

    expect(metadata.builderContinuationClaimId).toBe("claim-1");
    expect(metadata.builderContinuationClaimOffset).toBe(400);
  });

  it("preserves existing Builder model fields during metadata rewrites", () => {
    const existingMetadataJson = JSON.stringify({
      builderModelFields: [
        {
          name: "topics",
          label: "Topics",
          type: "list",
          inputType: "tags",
          required: false,
          options: ["Headless CMS"],
        },
      ],
    });

    expect(
      JSON.parse(
        serializeSourceMetadataRecord({
          sourceType: "builder-cms",
          sourceTable: "blog-article",
          existingMetadataJson,
        }),
      ).builderModelFields,
    ).toEqual([
      {
        name: "topics",
        label: "Topics",
        type: "list",
        inputType: "tags",
        required: false,
        options: ["Headless CMS"],
      },
    ]);
    expect(
      JSON.parse(
        serializeBuilderCmsSourceReadMetadataRecord({
          sourceTable: "blog-article",
          readState: "live",
          entryCount: 1,
          matchedRowCount: 1,
          existingMetadataJson,
        }),
      ).builderModelFields?.[0]?.name,
    ).toBe("topics");
  });

  it("preserves the configured Builder write tier during read metadata refreshes", () => {
    expect(
      JSON.parse(
        serializeBuilderCmsSourceReadMetadataRecord({
          sourceTable: "agent-native-blog-article-test",
          readState: "live",
          entryCount: 580,
          matchedRowCount: 580,
          existingMetadataJson: JSON.stringify({
            writeMode: "publish_updates",
            pushMode: "publish",
            pushModeLabel: "Publish updates",
            allowPublicationTransitions: true,
            allowedWriteModes: ["autosave", "publish"],
          }),
        }),
      ),
    ).toMatchObject({
      writeMode: "publish_updates",
      pushMode: "publish",
      pushModeLabel: "Publish updates",
      allowPublicationTransitions: true,
      allowedWriteModes: ["autosave", "publish"],
      readMode: "builder-api",
    });
  });

  it("preserves a raw-reference model learned during required-field materialization", () => {
    expect(
      mergeBuilderCmsModelFieldsPreservingReferenceModels({
        existing: [
          {
            name: "author",
            type: "reference",
            required: true,
            model: "blog-author",
          },
        ],
        refreshed: [
          { name: "author", type: "reference", required: true },
          { name: "tags", type: "Tags", required: true },
        ],
      }),
    ).toEqual([
      {
        name: "author",
        type: "reference",
        required: true,
        model: "blog-author",
      },
      { name: "tags", type: "Tags", required: true },
    ]);
  });

  it("creates a mock field change for text properties", () => {
    const headline = property("text", "Launch week");
    expect(
      buildMockFieldChange({
        property: headline,
        currentValue: headline.value,
      }),
    ).toMatchObject({
      propertyId: "prop-1",
      sourceFieldKey: "fields.headline",
      currentValue: "Launch week",
      proposedValue: "Launch week (mock source update)",
    });
  });

  it("uses typed mock proposed values for numeric and checkbox properties", () => {
    expect(mockProposedValue(property("number", 4), 4)).toBe(5);
    expect(mockProposedValue(property("checkbox", true), true)).toBe(false);
  });

  it("creates a body diff summary without requiring a remote system", () => {
    expect(buildMockBodyChange("First paragraph.")).toEqual({
      summary: "Mock body diff for review-only Phase 1 verification.",
      currentExcerpt: "First paragraph.",
      proposedExcerpt: "First paragraph.\n\n[Mock source proposed paragraph]",
    });
  });

  it("includes the readable body codec in Builder body hydration versions", () => {
    expect(
      builderBodyHydrationVersion({
        id: "entry-1",
        title: "Entry",
        updatedAt: "2026-06-30T00:00:00.000Z",
        sourceValues: {
          "__builder.body.blocksHash": "blocks-hash-1",
        },
      }),
    ).toBe(
      "blocks-hash-1:readable-native-images-authoritative-raw-baseline-v10",
    );
  });

  it("versions terminal bodyless entries by remote update instead of an empty-body hash", () => {
    expect(
      builderBodyUnavailableVersion({
        id: "entry-1",
        title: "Bodyless entry",
        updatedAt: "2026-06-30T00:00:00.000Z",
        sourceValues: {
          lastUpdated: "1783976416742",
          "__builder.body.blocksHash": "empty-body-hash",
        },
      }),
    ).toBe(
      "1783976416742:readable-native-images-authoritative-raw-baseline-v10",
    );
  });

  it("requires a live baseline when migrating a stored body codec or repairing a hash", () => {
    expect(
      builderBodyHydrationNeedsLiveBaseline({
        bodyHydrationVersion:
          "old-hash:readable-native-images-canonical-pixel-v6",
        storedBlocksHash: "old-hash",
        rebuiltBlocksHash: "old-hash",
      }),
    ).toBe(true);
    expect(
      builderBodyHydrationNeedsLiveBaseline({
        bodyHydrationVersion:
          "old-hash:readable-native-images-authoritative-raw-baseline-v10",
        storedBlocksHash: "old-hash",
        rebuiltBlocksHash: "rebuilt-hash",
      }),
    ).toBe(true);
    expect(
      builderBodyHydrationNeedsLiveBaseline({
        bodyHydrationVersion:
          "stable-hash:readable-native-images-authoritative-raw-baseline-v10",
        storedBlocksHash: "stable-hash",
        rebuiltBlocksHash: "stable-hash",
      }),
    ).toBe(false);
    expect(
      builderBodyHydrationNeedsLiveBaseline({
        bodyHydrationVersion:
          "stable-hash:readable-native-images-authoritative-raw-baseline-v10",
        storedBlocksHash: "stable-hash",
        rebuiltBlocksHash: null,
      }),
    ).toBe(true);
  });

  it("allows a bad v8 hash to migrate once while keeping v10 conflicts fail-closed", () => {
    expect(
      builderBodyHydrationIsCodecMigration(
        "2abdywxepbd:readable-native-images-fresh-raw-baseline-v8",
      ),
    ).toBe(true);
    expect(
      builderBodyHydrationIsCodecMigration(
        "15ed04whkyf:readable-native-images-authoritative-raw-baseline-v10",
      ),
    ).toBe(false);
  });

  it("adopts a same-version live body variant only while the local document still matches its stored baseline", () => {
    expect(
      builderBodyHydrationCanAdoptSameVersionVariant({
        documentContent: "Imported body\n",
        persistedContent: "Imported body",
      }),
    ).toBe(true);
    expect(
      builderBodyHydrationCanAdoptSameVersionVariant({
        documentContent: "Local edit",
        persistedContent: "Imported body",
      }),
    ).toBe(false);
    expect(
      builderBodyHydrationCanAdoptSameVersionVariant({
        documentContent: undefined,
        persistedContent: "Imported body",
      }),
    ).toBe(false);
  });

  it("hashes the post-publish raw response instead of a normalized body bundle", () => {
    const rawBlocks = Array.from({ length: 17 }, (_, index) => ({
      "@type": "@builder.io/sdk:Element",
      id: `published-rich-${index + 1}`,
      component: {
        name: index === 15 ? "Image" : index === 16 ? "Video" : "Text",
        options: { text: `Published section ${index + 1}` },
      },
    }));
    const normalizedOldVariant = rawBlocks.slice(0, 5).map((block, index) => ({
      ...block,
      id: `normalized-old-${index + 1}`,
    }));
    const rawHash = builderBlocksHash(rawBlocks);
    const normalizedHash = builderBlocksHash(normalizedOldVariant);
    expect(rawHash).not.toBe(normalizedHash);

    expect(
      builderAuthoritativeRawBodyHash({
        entry: {
          id: "published-target",
          model: "agent-native-blog-article-test",
          title: "Quiet Comet",
          urlPath: "/quiet-comet",
          updatedAt: "1784009460665",
          sourceValues: {},
          rawEntry: {
            id: "published-target",
            model: "agent-native-blog-article-test",
            published: "published",
            lastUpdated: "1784009460665",
            data: { blocks: rawBlocks },
          },
        },
        generatedBlocks: normalizedOldVariant,
      }),
    ).toBe(rawHash);
  });

  it("detects conflicting Builder bodies at the same authoritative timestamp", () => {
    expect(
      builderBodyBaselineHasSameVersionConflict({
        persistedBlocksHash: "published-rich-hash",
        incomingBlocksHash: "stale-public-hash",
        persistedLastUpdated: "1784009460665",
        incomingLastUpdated: "2026-07-14T06:11:00.665Z",
      }),
    ).toBe(true);
    expect(
      builderBodyBaselineHasSameVersionConflict({
        persistedBlocksHash: "published-rich-hash",
        incomingBlocksHash: "new-remote-hash",
        persistedLastUpdated: "1784009460665",
        incomingLastUpdated: "1784009461665",
      }),
    ).toBe(false);
  });

  it("recomputes a canonical remote hash from the stored lossless baseline", async () => {
    const authoredBlock = {
      "@type": "@builder.io/sdk:Element",
      "@version": 2,
      id: "authored-text-1",
      component: {
        name: "Text",
        options: { text: "<p>Remote baseline.</p>" },
      },
    };
    const trackingPixel = {
      "@type": "@builder.io/sdk:Element",
      id: "builder-pixel-old-response",
      tagName: "img",
      properties: {
        src: "https://cdn.builder.io/api/v1/pixel?apiKey=public-key",
        "aria-hidden": "true",
        alt: "",
        role: "presentation",
        width: "0",
        height: "0",
      },
    };
    const hydrated = await withBuilderBodySourceValues({
      id: "entry-1",
      model: "agent-native-blog-article-test",
      title: "Entry",
      urlPath: "/entry",
      updatedAt: "2026-07-14T00:00:00.000Z",
      sourceValues: {},
      rawEntry: {
        id: "entry-1",
        model: "agent-native-blog-article-test",
        data: { blocks: [authoredBlock, trackingPixel] },
      },
    });
    const repaired = await refreshBuilderBodySourceValuesFromStoredLossless({
      ...hydrated,
      rawEntry: undefined,
      sourceValues: {
        ...hydrated.sourceValues,
        [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "legacy-pixel-sensitive-hash",
      },
    });

    expect(repaired.sourceValues[BUILDER_CMS_BODY_BLOCKS_HASH_KEY]).toBe(
      builderBlocksHash([authoredBlock]),
    );
    expect(repaired.sourceValues[BUILDER_CMS_BODY_CONTENT_KEY]).toContain(
      "Remote baseline.",
    );
    expect(repaired.sourceValues[BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY]).toBe(
      hydrated.sourceValues[BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY],
    );
  });

  it("never replaces a fresh raw Builder hash with a divergent lossless rebuild", async () => {
    const storedOnly = await withBuilderBodySourceValues({
      id: "stored-entry",
      model: "agent-native-blog-article-test",
      title: "Stored",
      urlPath: "/stored",
      updatedAt: "2026-07-14T00:00:00.000Z",
      sourceValues: {},
      rawEntry: {
        id: "stored-entry",
        model: "agent-native-blog-article-test",
        data: {
          blocks: [
            {
              "@type": "@builder.io/sdk:Element",
              id: "stored-text",
              component: {
                name: "Text",
                options: { text: "<p>Different stored lossless body.</p>" },
              },
            },
          ],
        },
      },
    });
    const freshRawBlock = {
      "@type": "@builder.io/sdk:Element",
      id: "fresh-text",
      component: {
        name: "Text",
        options: { text: "<p>Fresh raw Builder body.</p>" },
      },
    };
    const freshRawHash = builderBlocksHash([freshRawBlock]);
    const freshEntry = {
      ...storedOnly,
      id: "fresh-entry",
      rawEntry: {
        id: "fresh-entry",
        model: "agent-native-blog-article-test",
        data: { blocks: [freshRawBlock] },
      },
      sourceValues: {
        ...storedOnly.sourceValues,
        [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: freshRawHash,
      },
    };

    const result =
      await refreshBuilderBodySourceValuesFromStoredLossless(freshEntry);

    expect(result.sourceValues[BUILDER_CMS_BODY_BLOCKS_HASH_KEY]).toBe(
      freshRawHash,
    );
    expect(result.sourceValues[BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY]).toBe(
      storedOnly.sourceValues[BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY],
    );
  });

  it("caps Builder body hydration retries on the fifth failed attempt", () => {
    expect(builderBodyHydrationAttemptIsTerminal(4)).toBe(false);
    expect(builderBodyHydrationAttemptIsTerminal(5)).toBe(true);
  });

  it("backs Builder body retries off without exceeding five minutes", () => {
    const attemptedAt = "2026-08-21T12:00:00.000Z";
    expect(builderBodyHydrationNextAttemptAt(1, attemptedAt)).toBe(
      "2026-08-21T12:00:30.000Z",
    );
    expect(builderBodyHydrationNextAttemptAt(5, attemptedAt)).toBe(
      "2026-08-21T12:05:00.000Z",
    );
  });

  it("prioritizes opened Builder body hydration ahead of background work", () => {
    expect(
      builderBodyHydrationPriorityForRequest({ documentId: "doc-open" }),
    ).toBeLessThan(builderBodyHydrationPriorityForRequest({}));

    const ordered = sortBuilderBodyHydrationQueueForProcessing([
      {
        id: "background-old",
        priority: builderBodyHydrationPriorityForRequest({}),
        createdAt: "2026-07-02T10:00:00.000Z",
      },
      {
        id: "opened",
        priority: builderBodyHydrationPriorityForRequest({
          documentId: "doc-open",
        }),
        createdAt: "2026-07-02T10:05:00.000Z",
      },
      {
        id: "background-new",
        priority: builderBodyHydrationPriorityForRequest({}),
        createdAt: "2026-07-02T10:10:00.000Z",
      },
    ]);

    expect(ordered.map((row) => row.id)).toEqual([
      "opened",
      "background-old",
      "background-new",
    ]);
  });

  it("detects stale Builder source markers when prose is unchanged", () => {
    expect(
      builderBodyNeedsSourceComponentWrite({
        currentContent:
          'Opening paragraph.\n\n<SourceComponent componentName="Image" />\n\nClosing paragraph.',
        nextContent:
          'Opening paragraph.\n\n<SourceComponent componentName="Image" previewUrl={"https://cdn.builder.io/image.png"} />\n\nClosing paragraph.',
      }),
    ).toBe(true);
    expect(
      builderBodyNeedsSourceComponentWrite({
        currentContent:
          'Opening paragraph.\n\n<SourceComponent id="source-component-builder-image" provider="builder" componentName="Image" rawRef="content/builder/.raw/image.json" previewUrl={"https://cdn.builder.io/image.png"} />\n\nClosing paragraph.',
        nextContent:
          "Opening paragraph.\n\n![Diagram](https://cdn.builder.io/image.png)\n\nClosing paragraph.",
      }),
    ).toBe(true);
    expect(
      builderBodyNeedsSourceComponentWrite({
        currentContent:
          'Opening paragraph with a local edit.\n\n<SourceComponent componentName="Image" />\n\nClosing paragraph.',
        nextContent:
          "Opening paragraph.\n\n![Diagram](https://cdn.builder.io/image.png)\n\nClosing paragraph.",
      }),
    ).toBe(false);
  });

  it("treats a body as a raw placeholder only when it has no text of its own", () => {
    const raw = (summary: string) =>
      `<BuilderRawBlock id="b1" rawRef="r1" rawHash="h1" componentName="Hero" summary={${JSON.stringify(summary)}} />`;
    const plain = '<BuilderRawBlock id="b2" rawRef="r2" rawHash="h2" />';
    expect(builderBodyIsRawPlaceholderOnly(raw("A hero />"))).toBe(true);
    expect(builderBodyIsRawPlaceholderOnly(`${raw("One")}\n\n${plain}\n`)).toBe(
      true,
    );
    expect(
      builderBodyIsRawPlaceholderOnly(
        `${raw("A hero")}\n\nA paragraph written in Content.`,
      ),
    ).toBe(false);
    expect(
      builderBodyIsRawPlaceholderOnly(`${plain}\n\n<BuilderText id="t1" />`),
    ).toBe(false);
  });

  it("keys open mock proposals by row, field set, kind, and body presence", () => {
    const headline = property("text", "Launch week");
    const fieldChange = buildMockFieldChange({
      property: headline,
      currentValue: headline.value,
    });

    expect(
      sourceChangeSetKey({
        documentId: "row-1",
        databaseItemId: "item-1",
        kind: "field_update",
        fieldChanges: [fieldChange],
        bodyChange: null,
      }),
    ).toBe("row-1|incoming|field_update|no-push-mode|prop-1|no-body");
    expect(
      sourceChangeSetKey({
        documentId: "row-1",
        databaseItemId: "item-1",
        kind: "field_update",
        direction: "outbound",
        pushMode: "autosave",
        fieldChanges: [fieldChange],
        bodyChange: buildMockBodyChange("First paragraph."),
      }),
    ).toBe("row-1|outbound|field_update|autosave|prop-1|body");
  });

  it("separates incoming and outbound Builder changes in de-dupe keys", () => {
    const headline = property("text", "Launch week");
    const fieldChange = buildMockFieldChange({
      property: headline,
      currentValue: headline.value,
    });

    expect(
      sourceChangeSetKey({
        documentId: "row-1",
        databaseItemId: "item-1",
        kind: "field_update",
        direction: "incoming",
        pushMode: null,
        fieldChanges: [fieldChange],
        bodyChange: null,
      }),
    ).not.toBe(
      sourceChangeSetKey({
        documentId: "row-1",
        databaseItemId: "item-1",
        kind: "field_update",
        direction: "outbound",
        pushMode: "autosave",
        fieldChanges: [fieldChange],
        bodyChange: null,
      }),
    );
  });

  it("detects local Builder title edits as outbound pending changes", () => {
    const [changeSet] = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [
        {
          id: "row-source",
          databaseItemId: "item-1",
          documentId: "doc-1",
          sourceDisplayKey: "Old title",
        },
      ],
      documentTitleById: new Map([["doc-1", "New title"]]),
      storedChangeSets: [],
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    expect(changeSet).toMatchObject({
      direction: "outbound",
      state: "pending_push",
      pushMode: "autosave",
      localOnly: true,
      summary: 'Pending local Builder CMS title change for "New title".',
      fieldChanges: [
        {
          localFieldKey: "title",
          sourceFieldKey: "data.title",
          currentValue: "Old title",
          proposedValue: "New title",
        },
      ],
    });
  });

  it("uses Builder data.title as the outbound title baseline", () => {
    const pending = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [
        {
          id: "row-source",
          databaseItemId: "item-1",
          documentId: "doc-1",
          sourceDisplayKey:
            "How to evaluate vibe coding tools for your enterprise",
          sourceValuesJson: JSON.stringify({
            "data.title":
              "How to Evaluate Vibe Coding Tools for Your Enterprise",
          }),
        },
      ],
      documentTitleById: new Map([
        ["doc-1", "How to Evaluate Vibe Coding Tools for Your Enterprise"],
      ]),
      storedChangeSets: [],
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    expect(pending).toHaveLength(0);
  });

  it("scopes a bounded known review batch before broad body discovery", () => {
    expect(
      knownBuilderReviewDocumentIds(
        [
          { documentId: "doc-new" },
          { documentId: "doc-new" },
          { documentId: "doc-existing" },
        ],
        100,
      ),
    ).toEqual(["doc-new", "doc-existing"]);
    expect(knownBuilderReviewDocumentIds([], 100)).toBeNull();
    expect(
      knownBuilderReviewDocumentIds([{ documentId: null }], 100),
    ).toBeNull();
    expect(
      knownBuilderReviewDocumentIds(
        [{ documentId: "doc-1" }, { documentId: "doc-2" }],
        1,
      ),
    ).toBeNull();
  });

  it("detects local Builder body edits as outbound pending changes", () => {
    const [changeSet] = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [
        {
          id: "row-source",
          databaseItemId: "item-1",
          documentId: "doc-1",
          sourceDisplayKey: "Same title",
        },
      ],
      documentTitleById: new Map([["doc-1", "Same title"]]),
      storedChangeSets: [],
      bodyChangeByDocumentId: new Map([
        [
          "doc-1",
          {
            summary: "Builder body blocks changed.",
            currentExcerpt: "Old body",
            proposedExcerpt: "New body",
            currentHash: "old-hash",
            proposedHash: "new-hash",
            proposedContent: "New body",
            proposedBlocksJson: "[]",
            sidecarsJson: "{}",
            warnings: [],
          },
        ],
      ]),
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    expect(changeSet).toMatchObject({
      id: "local-pending-row-source-change",
      kind: "body_update",
      direction: "outbound",
      state: "pending_push",
      summary: 'Pending local Builder CMS body change for "Same title".',
      fieldChanges: [],
      bodyChange: {
        proposedHash: "new-hash",
        proposedContent: "New body",
      },
      riskReasons: ["body diff"],
    });

    const [fieldOnlyChangeSet] = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [
        {
          id: "row-source",
          databaseItemId: "item-1",
          documentId: "doc-1",
          sourceDisplayKey: "Same title",
        },
      ],
      documentTitleById: new Map([["doc-1", "Changed title"]]),
      storedChangeSets: [],
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);
    expect(fieldOnlyChangeSet?.id).toBe(changeSet?.id);
  });

  it("does not report hydrated Builder bodies as edits when the local content still matches the baseline", async () => {
    const change = await builderBodyChangeForLocalContent({
      row: {
        documentId: "doc-1",
        sourceValuesJson: JSON.stringify({
          [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "builder-hash",
          [BUILDER_CMS_BODY_CONTENT_KEY]: "Readable Builder body\n",
        }),
      },
      localContent: "Readable Builder body",
    });

    expect(change).toBeNull();
  });

  it("does not restage converter-owned media for a current-codec hydrated baseline", async () => {
    const localContent = "![Current](https://cdn.example.com/current.png)";
    const change = await builderBodyChangeForLocalContent({
      row: {
        documentId: "doc-1",
        sourceValuesJson: JSON.stringify({
          [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "builder-hash",
          [BUILDER_CMS_BODY_CONTENT_KEY]: localContent,
        }),
      },
      localContent,
      usesCurrentHydrationCodec: true,
    });

    expect(change).toBeNull();
  });

  it("merges current-codec media edits through the escaped lossless baseline", async () => {
    const entry = await withBuilderBodySourceValues({
      id: "current-codec-media-edit",
      model: "blog-article",
      title: "Current codec media edit",
      urlPath: "/blog/current-codec-media-edit",
      updatedAt: "2026-08-13T00:00:00.000Z",
      sourceValues: { "data.title": "Current codec media edit" },
      rawEntry: {
        id: "current-codec-media-edit",
        model: "blog-article",
        data: {
          title: "Current codec media edit",
          blocks: [
            {
              "@type": "@builder.io/sdk:Element",
              "@version": 2,
              id: "text-with-braces",
              component: {
                name: "Text",
                options: { text: "<p>Use {curly} braces.</p>" },
              },
            },
            {
              "@type": "@builder.io/sdk:Element",
              "@version": 2,
              id: "current-image",
              component: {
                name: "Image",
                options: {
                  image: "https://cdn.example.com/current.png",
                  altText: "Current",
                },
              },
            },
          ],
        },
      },
    });
    const currentContent = String(
      typeof entry.sourceValues[BUILDER_CMS_BODY_CONTENT_KEY] === "string"
        ? entry.sourceValues[BUILDER_CMS_BODY_CONTENT_KEY]
        : (JSON.stringify(entry.sourceValues[BUILDER_CMS_BODY_CONTENT_KEY]) ??
            ""),
    );
    const change = await builderBodyChangeForLocalContent({
      row: {
        documentId: "doc-1",
        sourceValuesJson: JSON.stringify(entry.sourceValues),
      },
      localContent: currentContent.replace(
        "Use {curly} braces.",
        "Use {curly} braces. violet canary",
      ),
      usesCurrentHydrationCodec: true,
    });

    expect(change).toMatchObject({
      summary: "Builder body blocks changed.",
      warnings: [],
    });
    expect(change?.proposedBlocksJson).toContain("violet canary");
  });

  it("stages Quiet Comet converter-only native media drift once, then reaches a fixpoint", async () => {
    const localContent = [
      "![Quiet Comet](https://cdn.example.com/quiet-comet.png)",
      "",
      '<video src="https://cdn.example.com/quiet-comet.mp4" controls></video>',
    ].join("\n");
    const staleRemote = await withBuilderBodySourceValues({
      id: "quiet-comet",
      model: "agent-native-blog-article-test",
      title: "Quiet Comet",
      urlPath: "/quiet-comet",
      updatedAt: "2026-07-13T00:00:00.000Z",
      sourceValues: { "data.title": "Quiet Comet" },
      rawEntry: {
        id: "quiet-comet",
        model: "agent-native-blog-article-test",
        data: {
          title: "Quiet Comet",
          blocks: [
            {
              "@type": "@builder.io/sdk:Element",
              "@version": 2,
              id: "legacy-literal-media",
              component: {
                name: "Text",
                options: {
                  text: `<p>${localContent}</p>`,
                },
              },
            },
          ],
        },
      },
    });

    const change = await builderBodyChangeForLocalContent({
      row: {
        documentId: "doc-1",
        sourceValuesJson: JSON.stringify(staleRemote.sourceValues),
      },
      localContent,
    });
    const generatedBlocks = JSON.parse(
      change?.proposedBlocksJson ?? "null",
    ) as Array<{ component?: { name?: string } }>;

    expect(change).toMatchObject({
      summary: "Builder body blocks changed.",
      proposedContent: localContent,
      warnings: [],
    });
    expect(change?.proposedHash).not.toBe(change?.currentHash);
    expect(generatedBlocks.map((block) => block.component?.name)).toEqual([
      "Image",
      "Video",
    ]);

    const [linkedUpdate] = buildBuilderLocalOutboundChangeSets({
      source: {
        id: "source-quiet-comet",
        sourceType: "builder-cms",
        metadataJson: JSON.stringify({ writeMode: "publish_updates" }),
      },
      rowRows: [
        {
          id: "row-quiet-comet",
          databaseItemId: "item-quiet-comet",
          documentId: "doc-quiet-comet",
          sourceRowId: "quiet-comet",
          sourceQualifiedId:
            "builder-cms://agent-native-blog-article-test/quiet-comet",
          sourceDisplayKey: "Quiet Comet",
          sourceValuesJson: JSON.stringify(staleRemote.sourceValues),
        },
      ],
      documentTitleById: new Map([["doc-quiet-comet", "Quiet Comet"]]),
      storedChangeSets: [],
      bodyChangeByDocumentId: new Map([["doc-quiet-comet", change!]]),
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);
    expect(linkedUpdate.summary).toBe(
      'Pending local Builder CMS body change for "Quiet Comet".',
    );
    expect(
      resolveBuilderCmsWriteEffect({
        source: {
          metadata: { writeMode: "publish_updates" },
          rows: [
            {
              documentId: "doc-quiet-comet",
              sourceRowId: "quiet-comet",
            },
          ],
        },
        changeSet: linkedUpdate,
      } as Parameters<typeof resolveBuilderCmsWriteEffect>[0]),
    ).toBe("update_in_place");

    const reconciledRemote = await withBuilderBodySourceValues({
      id: "quiet-comet",
      model: "agent-native-blog-article-test",
      title: "Quiet Comet",
      urlPath: "/quiet-comet",
      updatedAt: "2026-07-13T00:01:00.000Z",
      sourceValues: { "data.title": "Quiet Comet" },
      rawEntry: {
        id: "quiet-comet",
        model: "agent-native-blog-article-test",
        data: { title: "Quiet Comet", blocks: generatedBlocks },
      },
    });
    await expect(
      builderBodyChangeForLocalContent({
        row: {
          documentId: "doc-1",
          sourceValuesJson: JSON.stringify(reconciledRemote.sourceValues),
        },
        localContent,
      }),
    ).resolves.toBeNull();
  });

  it("uses the same MDX escape normalization for hydrated Builder body baselines and diffs", async () => {
    const entry = await withBuilderBodySourceValues({
      id: "entry-mdx-escape",
      model: "blog-article",
      title: "MDX escape",
      urlPath: "/blog/mdx-escape",
      updatedAt: "2026-07-02T00:00:00.000Z",
      sourceValues: {
        "data.title": "MDX escape",
        "data.url": "/blog/mdx-escape",
      },
      rawEntry: {
        id: "entry-mdx-escape",
        model: "blog-article",
        name: "MDX escape",
        lastUpdated: "2026-07-02T00:00:00.000Z",
        data: {
          title: "MDX escape",
          url: "/blog/mdx-escape",
          blocks: [
            {
              "@type": "@builder.io/sdk:Element",
              "@version": 2,
              id: "text-1",
              component: {
                name: "Text",
                options: {
                  text: "<p>Use values &lt;5 with {curly} braces.</p>",
                },
              },
            },
          ],
        },
      },
    });
    const content =
      typeof entry.sourceValues[BUILDER_CMS_BODY_CONTENT_KEY] === "string"
        ? entry.sourceValues[BUILDER_CMS_BODY_CONTENT_KEY]
        : (JSON.stringify(entry.sourceValues[BUILDER_CMS_BODY_CONTENT_KEY]) ??
          "");
    const losslessContent = String(
      typeof entry.sourceValues[BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY] ===
        "string"
        ? entry.sourceValues[BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY]
        : (JSON.stringify(
            entry.sourceValues[BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY],
          ) ?? ""),
    );

    expect(content).toContain("<5");
    expect(content).toContain("{curly}");
    expect(losslessContent).toContain("\\<5");
    expect(losslessContent).toContain("\\{curly\\}");
    expect(entry.sourceValues[BUILDER_CMS_BODY_SIDECARS_KEY]).toBeTruthy();

    const change = await builderBodyChangeForLocalContent({
      row: {
        documentId: "doc-1",
        sourceValuesJson: JSON.stringify(entry.sourceValues),
      },
      localContent: content,
    });

    expect(change).toBeNull();
  });

  it("reports a real user body edit after Builder body hydration", async () => {
    const change = await builderBodyChangeForLocalContent({
      row: {
        documentId: "doc-1",
        sourceValuesJson: JSON.stringify({
          [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "builder-hash",
          [BUILDER_CMS_BODY_CONTENT_KEY]: "Readable Builder body",
        }),
      },
      localContent: "Readable Builder body with a local edit",
    });

    expect(change).toMatchObject({
      summary: "Builder body blocks changed.",
      proposedContent: "Readable Builder body with a local edit",
    });
  });

  it("does not report a local Builder body edit without a full body baseline", async () => {
    const change = await builderBodyChangeForLocalContent({
      row: {
        documentId: "doc-1",
        sourceValuesJson: JSON.stringify({
          [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "builder-hash",
        }),
      },
      localContent: "Hydrated local body that came from Builder.",
    });

    expect(change).toBeNull();
  });

  it("proposes a Content body over a known-empty Builder body, not over an unread one", async () => {
    const bodyChange = (sourceValues: Record<string, unknown>) =>
      builderBodyChangeForSourceSnapshotDocument({
        documentId: "doc-empty",
        row: {
          documentId: "doc-empty",
          sourceRowId: "entry-empty",
          sourceQualifiedId: "builder-cms://blog-article/entry-empty",
          provenance: "Builder CMS read adapter",
          sourceValuesJson: JSON.stringify({
            published: "draft",
            ...sourceValues,
          }),
        },
        isHydrated: true,
        allowUnsourcedCreate: false,
        localContent: "Body written in Content.",
      });

    expect(
      await bodyChange({ [BUILDER_CMS_BODY_BLOCK_COUNT_KEY]: 0 }),
    ).toMatchObject({
      currentHash: null,
      proposedHash: expect.any(String),
      proposedContent: "Body written in Content.",
    });
    expect(await bodyChange({})).toBeNull();
  });

  it("proposes an emptied Content body over Builder's live body", async () => {
    const bodyChange = await builderBodyChangeForSourceSnapshotDocument({
      documentId: "doc-cleared",
      row: {
        documentId: "doc-cleared",
        sourceRowId: "entry-cleared",
        sourceQualifiedId: "builder-cms://blog-article/entry-cleared",
        provenance: "Builder CMS read adapter",
        // Content saved an empty body over the live one.
        sourceValuesJson: JSON.stringify({
          published: "published",
          [BUILDER_CMS_BODY_CONTENT_KEY]: "",
        }),
      },
      isHydrated: true,
      allowUnsourcedCreate: false,
      localContent: "",
      liveBaseline: { blocksHash: "live-hash", bodyEmpty: false },
    });

    expect(bodyChange).toMatchObject({
      currentHash: "live-hash",
      proposedHash: expect.any(String),
      proposedBlocksJson: "[]",
    });
  });

  it("proposes an emptied Content body over a live body Builder sent no hash for, unless that body was empty", async () => {
    const bodyChange = (liveBaseline: {
      blocksHash: string | null;
      bodyEmpty: boolean;
    }) =>
      builderBodyChangeForSourceSnapshotDocument({
        documentId: "doc-cleared",
        row: {
          documentId: "doc-cleared",
          sourceRowId: "entry-cleared",
          sourceQualifiedId: "builder-cms://blog-article/entry-cleared",
          provenance: "Builder CMS read adapter",
          sourceValuesJson: JSON.stringify({
            published: "published",
            [BUILDER_CMS_BODY_CONTENT_KEY]: "",
          }),
        },
        isHydrated: true,
        allowUnsourcedCreate: false,
        localContent: "",
        liveBaseline,
      });

    expect(
      await bodyChange({ blocksHash: null, bodyEmpty: false }),
    ).toMatchObject({
      currentHash: null,
      proposedHash: expect.any(String),
      proposedBlocksJson: "[]",
    });
    expect(await bodyChange({ blocksHash: null, bodyEmpty: true })).toBeNull();
  });

  it("converts a rich unsourced local body into a create-draft body payload", async () => {
    const localContent = [
      "Opening paragraph.",
      "",
      "- First semantic item",
      "- Second semantic item",
      "",
      '<img src="https://cdn.example.com/diagram.png" alt="Architecture diagram" width="420" />',
      "",
      '<video src="https://cdn.example.com/demo.mp4" controls width="640"></video>',
      "",
      "[Watch the walkthrough on YouTube](https://www.youtube.com/watch?v=abc123)",
    ].join("\n");

    const bodyChange = await builderBodyChangeForUnsourcedLocalCreate({
      documentId: "doc-1",
      localContent,
    });
    const blocks = JSON.parse(
      bodyChange?.proposedBlocksJson ?? "null",
    ) as Array<{
      component?: { name?: string; options?: Record<string, unknown> };
    }>;
    const textHtml = blocks
      .filter((block) => block.component?.name === "Text")
      .map((block) =>
        typeof block.component?.options?.text === "string"
          ? block.component.options.text
          : (JSON.stringify(block.component?.options?.text ?? "") ?? ""),
      )
      .join("\n");
    const image = blocks.find(
      (block) => block.component?.name === "Image",
    )?.component;
    const video = blocks.find(
      (block) => block.component?.name === "Video",
    )?.component;

    expect(bodyChange).toMatchObject({
      currentHash: null,
      proposedContent: localContent,
      sidecarsJson: "{}",
      warnings: [],
    });
    expect(bodyChange?.proposedHash).toBeTruthy();
    expect(textHtml).toContain("<p>Opening paragraph.</p>");
    expect(textHtml).toContain(
      "<ul><li>First semantic item</li><li>Second semantic item</li></ul>",
    );
    expect(textHtml).toContain(
      '<a href="https://www.youtube.com/watch?v=abc123">Watch the walkthrough on YouTube</a>',
    );
    expect(image).toMatchObject({
      name: "Image",
      options: {
        image: "https://cdn.example.com/diagram.png",
        altText: "Architecture diagram",
      },
    });
    expect(video).toMatchObject({
      name: "Video",
      options: {
        video: "https://cdn.example.com/demo.mp4",
        controls: true,
      },
    });

    const [create] = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [],
      documentTitleById: new Map([["doc-new", "Rich new article"]]),
      storedChangeSets: [],
      databaseItems: [{ databaseItemId: "item-new", documentId: "doc-new" }],
      allowUnsourcedCreates: true,
      bodyChangeByDocumentId: new Map([["doc-new", bodyChange!]]),
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    expect(create).toMatchObject({
      documentId: "doc-new",
      summary: 'Pending new Builder entry "Rich new article".',
      bodyChange: {
        proposedContent: localContent,
        sidecarsJson: "{}",
      },
    });
  });

  it("keeps image tags inside code as code when a new article is created", async () => {
    const tag = '<img src="https://example.com/demo.png" alt="Example" />';
    const bodyChange = await builderBodyChangeForUnsourcedLocalCreate({
      documentId: "doc-1",
      localContent: [
        "```jsx",
        tag,
        "```",
        "",
        `Inline \`${tag}\` stays code.`,
        "",
        tag,
      ].join("\n"),
    });
    const blocks = JSON.parse(bodyChange?.proposedBlocksJson ?? "[]") as Array<{
      component?: { name?: string; options?: Record<string, unknown> };
    }>;
    const named = (name: string) =>
      blocks.find((block) => block.component?.name === name)?.component
        ?.options;

    expect(bodyChange?.warnings).toEqual([]);
    expect(named("Code Block")).toMatchObject({ code: tag, language: "jsx" });
    expect(named("Text")?.text).toContain(
      "<code>&lt;img src=&quot;https://example.com/demo.png&quot;",
    );
    expect(named("Image")).toMatchObject({
      image: "https://example.com/demo.png",
      altText: "Example",
    });
  });
  it("sends Builder a link in place of an interactive block it can't run", async () => {
    const localContent =
      "Intro\n```html interactive\n<title>Tap counter</title>\n<button>0</button>\n```";
    const url = interactiveHtmlUrl("doc-1");

    const created = await builderBodyChangeForUnsourcedLocalCreate({
      documentId: "doc-1",
      localContent,
    });
    const edited = await builderBodyChangeForLocalContent({
      row: {
        documentId: "doc-1",
        sourceValuesJson: JSON.stringify({
          [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "builder-hash",
          [BUILDER_CMS_BODY_CONTENT_KEY]: "Intro",
        }),
      },
      localContent,
    });

    for (const change of [created, edited]) {
      expect(change?.proposedContent).toBe(localContent);
      expect(change?.proposedBlocksJson).toContain("Open “Tap counter”");
      expect(change?.proposedBlocksJson).toContain(url);
      expect(change?.proposedBlocksJson).not.toContain("button>");
    }
  });

  it("treats a synthetic Builder fixture row body as create-draft content before hydration", async () => {
    const documentId = "doc-fixture-create";
    const bodyChange = await builderBodyChangeForSourceSnapshotDocument({
      documentId,
      row: {
        documentId,
        sourceRowId: `builder-${documentId}`,
        sourceQualifiedId: `builder-cms://blog-article/${documentId}`,
        provenance: BUILDER_CMS_FIXTURE_ROW_PROVENANCE,
        sourceValuesJson: JSON.stringify({ "data.title": "Fixture title" }),
      },
      isHydrated: false,
      allowUnsourcedCreate: false,
      localContent: "Local draft body with **rich text**.",
    });

    expect(bodyChange).toMatchObject({
      currentHash: null,
      proposedContent: "Local draft body with **rich text**.",
      sidecarsJson: "{}",
      warnings: [],
    });
  });

  it("keeps an unhydrated imported Builder row body fail-closed", async () => {
    const bodyChange = await builderBodyChangeForSourceSnapshotDocument({
      documentId: "doc-imported",
      row: {
        documentId: "doc-imported",
        sourceRowId: "real-builder-entry-id",
        sourceQualifiedId: "builder-cms://blog-article/real-builder-entry-id",
        provenance: "Builder CMS read adapter",
        sourceValuesJson: JSON.stringify({
          [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "remote-baseline-hash",
        }),
      },
      isHydrated: false,
      allowUnsourcedCreate: true,
      localContent: "Content that must not be reinterpreted as a create.",
    });

    expect(bodyChange).toBeNull();
  });

  it("detects a changed mapped property field on an existing row (not just title)", () => {
    const [changeSet] = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [
        {
          id: "row-source",
          databaseItemId: "item-1",
          documentId: "doc-1",
          sourceDisplayKey: "Same title",
          sourceValuesJson: JSON.stringify({ "data.body": "old body" }),
        },
      ],
      documentTitleById: new Map([["doc-1", "Same title"]]),
      storedChangeSets: [],
      localValuesByDocument: new Map([
        ["doc-1", new Map([["prop-body", "new body"]])],
      ]),
      writableFields: [
        {
          propertyId: "prop-body",
          localFieldKey: "prop-body",
          sourceFieldKey: "data.body",
          sourceFieldLabel: "Body",
        },
      ],
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    expect(changeSet).toMatchObject({
      direction: "outbound",
      fieldChanges: [
        {
          localFieldKey: "prop-body",
          sourceFieldKey: "data.body",
          currentValue: "old body",
          proposedValue: "new body",
        },
      ],
    });
  });

  it("does NOT diff a mapped field whose local value matches the source baseline", () => {
    const pending = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [
        {
          id: "row-source",
          databaseItemId: "item-1",
          documentId: "doc-1",
          sourceDisplayKey: "Same title",
          sourceValuesJson: JSON.stringify({ "data.body": "same body" }),
        },
      ],
      documentTitleById: new Map([["doc-1", "Same title"]]),
      storedChangeSets: [],
      localValuesByDocument: new Map([
        ["doc-1", new Map([["prop-body", "same body"]])],
      ]),
      writableFields: [
        {
          propertyId: "prop-body",
          localFieldKey: "prop-body",
          sourceFieldKey: "data.body",
          sourceFieldLabel: "Body",
        },
      ],
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);
    expect(pending).toHaveLength(0);
  });

  it("creates a create_draft change-set for a new local row not linked to Builder", () => {
    const pending = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [
        {
          id: "row-source",
          databaseItemId: "item-linked",
          documentId: "doc-linked",
          sourceDisplayKey: "Linked entry",
        },
      ],
      documentTitleById: new Map([
        ["doc-linked", "Linked entry"],
        ["doc-new", "Brand New Article"],
      ]),
      storedChangeSets: [],
      databaseItems: [
        { databaseItemId: "item-linked", documentId: "doc-linked" },
        { databaseItemId: "item-new", documentId: "doc-new" },
      ],
      localValuesByDocument: new Map([
        ["doc-new", new Map([["prop-body", "Hello body"]])],
      ]),
      writableFields: [
        {
          propertyId: "prop-body",
          localFieldKey: "prop-body",
          sourceFieldKey: "data.body",
          sourceFieldLabel: "Body",
        },
      ],
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    const create = pending.find((cs) => cs.documentId === "doc-new");
    expect(create).toMatchObject({
      direction: "outbound",
      state: "pending_push",
      databaseItemId: "item-new",
      summary: 'Pending new Builder entry "Brand New Article".',
      fieldChanges: [
        {
          localFieldKey: "title",
          sourceFieldKey: "data.title",
          currentValue: null,
          proposedValue: "Brand New Article",
        },
        {
          localFieldKey: "prop-body",
          sourceFieldKey: "data.body",
          currentValue: null,
          proposedValue: "Hello body",
        },
      ],
    });
    expect(
      pending.find((cs) => cs.documentId === "doc-linked"),
    ).toBeUndefined();
  });

  it("does not create a draft for a row imported from Builder even when linkage is missing", () => {
    const pending = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [],
      documentTitleById: new Map([
        ["doc-imported", "Best AI Coding Tools for Developers in 2024"],
      ]),
      storedChangeSets: [],
      databaseItems: [
        { databaseItemId: "item-imported", documentId: "doc-imported" },
      ],
      sourceImportedDocumentIds: new Set(["doc-imported"]),
      bodyChangeByDocumentId: new Map([
        [
          "doc-imported",
          {
            summary: "Builder body blocks changed.",
            currentExcerpt: "",
            proposedExcerpt: "Hydrated body",
            currentHash: null,
            proposedHash: "hydrated-hash",
            proposedContent: "Hydrated body",
            proposedBlocksJson: "[]",
            sidecarsJson: "{}",
            warnings: [],
          },
        ],
      ]),
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    expect(pending).toHaveLength(0);
  });

  it("does NOT diff source-materialized date values after property normalization", () => {
    const pending = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [
        {
          id: "row-source",
          databaseItemId: "item-1",
          documentId: "doc-1",
          sourceDisplayKey: "Same title",
          sourceValuesJson: JSON.stringify({
            "data.date": "2026-07-02T18:45:00.000Z",
          }),
        },
      ],
      documentTitleById: new Map([["doc-1", "Same title"]]),
      storedChangeSets: [],
      localValuesByDocument: new Map([
        [
          "doc-1",
          new Map([
            ["prop-date", { start: "2026-07-02T18:45", includeTime: true }],
          ]),
        ],
      ]),
      writableFields: [
        {
          propertyId: "prop-date",
          localFieldKey: "prop-date",
          sourceFieldKey: "data.date",
          sourceFieldLabel: "Date",
          propertyType: "date",
        },
      ],
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    expect(pending).toHaveLength(0);
  });

  it("does not diff Builder option labels from equivalent local IDs or multi-select order", () => {
    const pending = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [
        {
          id: "row-source",
          databaseItemId: "item-1",
          documentId: "doc-1",
          sourceDisplayKey: "Same title",
          sourceValuesJson: JSON.stringify({
            "data.status": "In review",
            "data.topics": ["Headless CMS", "Agent workflows"],
          }),
        },
      ],
      documentTitleById: new Map([["doc-1", "Same title"]]),
      storedChangeSets: [],
      localValuesByDocument: new Map([
        [
          "doc-1",
          new Map([
            ["prop-status", "in-review"],
            ["prop-topics", ["agent-workflows", "headless-cms"]],
          ]),
        ],
      ]),
      writableFields: [
        {
          propertyId: "prop-status",
          localFieldKey: "prop-status",
          sourceFieldKey: "data.status",
          sourceFieldLabel: "Status",
          propertyType: "select",
          propertyOptions: {
            options: [{ id: "in-review", name: "In review", color: "blue" }],
          },
        },
        {
          propertyId: "prop-topics",
          localFieldKey: "prop-topics",
          sourceFieldKey: "data.topics",
          sourceFieldLabel: "Topics",
          propertyType: "multi_select",
          propertyOptions: {
            options: [
              { id: "headless-cms", name: "Headless CMS", color: "blue" },
              {
                id: "agent-workflows",
                name: "Agent workflows",
                color: "green",
              },
            ],
          },
        },
      ],
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    expect(pending).toHaveLength(0);
  });

  it("still diffs real Builder select and multi-select edits after option canonicalization", () => {
    const [changeSet] = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [
        {
          id: "row-source",
          databaseItemId: "item-1",
          documentId: "doc-1",
          sourceDisplayKey: "Same title",
          sourceValuesJson: JSON.stringify({
            "data.status": "Draft",
            "data.topics": ["Headless CMS"],
          }),
        },
      ],
      documentTitleById: new Map([["doc-1", "Same title"]]),
      storedChangeSets: [],
      localValuesByDocument: new Map([
        [
          "doc-1",
          new Map([
            ["prop-status", "published"],
            ["prop-topics", ["headless-cms", "agent-workflows"]],
          ]),
        ],
      ]),
      writableFields: [
        {
          propertyId: "prop-status",
          localFieldKey: "prop-status",
          sourceFieldKey: "data.status",
          sourceFieldLabel: "Status",
          propertyType: "select",
          propertyOptions: {
            options: [
              { id: "draft", name: "Draft", color: "gray" },
              { id: "published", name: "Published", color: "green" },
            ],
          },
        },
        {
          propertyId: "prop-topics",
          localFieldKey: "prop-topics",
          sourceFieldKey: "data.topics",
          sourceFieldLabel: "Topics",
          propertyType: "multi_select",
          propertyOptions: {
            options: [
              { id: "headless-cms", name: "Headless CMS", color: "blue" },
              {
                id: "agent-workflows",
                name: "Agent workflows",
                color: "green",
              },
            ],
          },
        },
      ],
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    expect(changeSet.fieldChanges).toMatchObject([
      {
        propertyName: "Status",
        currentValue: "draft",
        proposedValue: "published",
      },
      {
        propertyName: "Topics",
        currentValue: ["headless-cms"],
        proposedValue: ["Headless CMS", "Agent workflows"],
        builderValueJson: JSON.stringify(["Headless CMS", "Agent workflows"]),
      },
    ]);
  });

  it("stores human-readable safe-model metadata reviews with exact Builder-native values", () => {
    const [changeSet] = buildBuilderLocalOutboundChangeSets({
      source: {
        id: "safe-source",
        sourceType: "builder-cms",
        metadataJson: JSON.stringify({ liveReadConfigured: true }),
      },
      rowRows: [],
      databaseItems: [{ databaseItemId: "item-new", documentId: "doc-new" }],
      documentTitleById: new Map([["doc-new", "Rich metadata article"]]),
      storedChangeSets: [],
      localValuesByDocument: new Map([
        [
          "doc-new",
          new Map([
            ["prop-date", { start: "2026-07-14", includeTime: false }],
            ["prop-author", "author-entry-id"],
            ["prop-image", ["https://cdn.example.com/cover.jpg"]],
            ["prop-tags", ["agent-native", "builder-sync"]],
          ]),
        ],
      ]),
      writableFields: [
        {
          propertyId: "prop-date",
          localFieldKey: "prop-date",
          sourceFieldKey: "data.date",
          sourceFieldLabel: "Date",
          propertyType: "date",
          sourceFieldType: "datetime",
        },
        {
          propertyId: "prop-author",
          localFieldKey: "prop-author",
          sourceFieldKey: "data.author",
          sourceFieldLabel: "Author",
          propertyType: "select",
          sourceFieldType: "reference",
          sourceFieldModel: "author",
          propertyOptions: {
            options: [
              { id: "author-entry-id", name: "Apoorva", color: "blue" },
            ],
          },
        },
        {
          propertyId: "prop-image",
          localFieldKey: "prop-image",
          sourceFieldKey: "data.image",
          sourceFieldLabel: "Image",
          propertyType: "files_media",
          sourceFieldType: "file",
        },
        {
          propertyId: "prop-tags",
          localFieldKey: "prop-tags",
          sourceFieldKey: "data.tags",
          sourceFieldLabel: "Tags",
          propertyType: "multi_select",
          sourceFieldType: "list",
          propertyOptions: {
            options: [
              { id: "agent-native", name: "Agent-Native", color: "blue" },
              { id: "builder-sync", name: "Builder Sync", color: "green" },
            ],
          },
        },
      ],
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    expect(changeSet.fieldChanges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sourceFieldKey: "data.date",
          builderValueJson: JSON.stringify("2026-07-14"),
        }),
        expect.objectContaining({
          sourceFieldKey: "data.author",
          proposedValue: "Apoorva",
          builderValueJson: JSON.stringify({
            "@type": "@builder.io/core:Reference",
            id: "author-entry-id",
            model: "author",
          }),
        }),
        expect.objectContaining({
          sourceFieldKey: "data.image",
          builderValueJson: JSON.stringify("https://cdn.example.com/cover.jpg"),
        }),
        expect.objectContaining({
          sourceFieldKey: "data.tags",
          proposedValue: ["Agent-Native", "Builder Sync"],
          builderValueJson: JSON.stringify(["Agent-Native", "Builder Sync"]),
        }),
      ]),
    );
  });

  it.each([
    {
      label: "select",
      propertyType: "select" as const,
      propertyId: "prop-status",
      sourceFieldKey: "data.status",
      sourceFieldLabel: "Status",
      sourceValue: "Draft",
      localValue: "published",
      storedCurrentValue: "Draft",
      storedProposedValue: "Published",
      options: [
        { id: "draft", name: "Draft", color: "gray" },
        { id: "published", name: "Published", color: "green" },
      ],
    },
    {
      label: "multi-select",
      propertyType: "multi_select" as const,
      propertyId: "prop-topics",
      sourceFieldKey: "data.topics",
      sourceFieldLabel: "Topics",
      sourceValue: ["Headless CMS"],
      localValue: ["headless-cms", "agent-workflows"],
      storedCurrentValue: ["Headless CMS"],
      storedProposedValue: ["Agent workflows", "Headless CMS"],
      options: [
        { id: "headless-cms", name: "Headless CMS", color: "blue" },
        {
          id: "agent-workflows",
          name: "Agent workflows",
          color: "green",
        },
      ],
    },
  ])(
    "does not duplicate legacy label-based Builder $label reviews",
    ({
      propertyType,
      propertyId,
      sourceFieldKey,
      sourceFieldLabel,
      sourceValue,
      localValue,
      storedCurrentValue,
      storedProposedValue,
      options,
    }) => {
      const pending = buildBuilderLocalOutboundChangeSets({
        source: { sourceType: "builder-cms" },
        rowRows: [
          {
            id: "row-source",
            databaseItemId: "item-1",
            documentId: "doc-1",
            sourceDisplayKey: "Same title",
            sourceValuesJson: JSON.stringify({
              [sourceFieldKey]: sourceValue,
            }),
          },
        ],
        documentTitleById: new Map([["doc-1", "Same title"]]),
        localValuesByDocument: new Map([
          ["doc-1", new Map([[propertyId, localValue]])],
        ]),
        writableFields: [
          {
            propertyId,
            localFieldKey: propertyId,
            sourceFieldKey,
            sourceFieldLabel,
            propertyType,
            propertyOptions: { options },
          },
        ],
        storedChangeSets: [
          {
            id: "legacy-pending-1",
            databaseItemId: "item-1",
            documentId: "doc-1",
            kind: "field_update",
            direction: "outbound",
            state: "pending_push",
            pushMode: "autosave",
            localOnly: true,
            summary: "Pending local Builder CMS changes.",
            fieldChanges: [
              {
                propertyId,
                propertyName: sourceFieldLabel,
                localFieldKey: propertyId,
                sourceFieldKey,
                currentValue: storedCurrentValue,
                proposedValue: storedProposedValue,
              },
            ],
            bodyChange: null,
            createdAt: "2026-07-10T00:00:00.000Z",
            updatedAt: "2026-07-10T00:00:00.000Z",
          },
        ],
      } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

      expect(pending).toHaveLength(0);
    },
  );

  it("treats duplicate Builder natural keys as ambiguous rather than guessing a row link", () => {
    const entries = [
      {
        id: "entry-1",
        model: "blog-article",
        title: "Duplicate title",
        urlPath: "/duplicate",
        sourceValues: { "data.title": "Duplicate title" },
      },
      {
        id: "entry-2",
        model: "blog-article",
        title: "Duplicate title",
        urlPath: "/duplicate",
        sourceValues: { "data.title": "Duplicate title" },
      },
    ];

    const links = mapBuilderCmsEntriesToLocalItems({
      entries,
      items: [item("doc-1", "Duplicate title")],
      sourceTable: "blog-article",
      now: "2026-07-02T00:00:00.000Z",
      existingRows: [],
    });

    expect(links.size).toBe(0);
  });

  it("does not create rows owned by another source (row-union scoping)", () => {
    const pending = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [],
      documentTitleById: new Map([
        ["doc-mine", "My new row"],
        ["doc-other", "Belongs to another collection"],
      ]),
      storedChangeSets: [],
      databaseItems: [
        { databaseItemId: "item-mine", documentId: "doc-mine" },
        { databaseItemId: "item-other", documentId: "doc-other" },
      ],
      otherSourceDocumentIds: new Set(["doc-other"]),
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    expect(pending.find((cs) => cs.documentId === "doc-mine")).toBeDefined();
    expect(pending.find((cs) => cs.documentId === "doc-other")).toBeUndefined();
  });

  it("a non-primary source adopts a row tagged for it via the Source property", () => {
    const pending = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms", id: "source-zz" },
      rowRows: [],
      documentTitleById: new Map([
        ["doc-zz", "New resource"],
        ["doc-blog", "New blog row"],
      ]),
      storedChangeSets: [],
      databaseItems: [
        { databaseItemId: "item-zz", documentId: "doc-zz" },
        { databaseItemId: "item-blog", documentId: "doc-blog" },
      ],
      allowUnsourcedCreates: false,
      taggedSourceByDocumentId: new Map([
        ["doc-zz", "source-zz"],
        ["doc-blog", "source-blog"],
      ]),
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    expect(pending.find((cs) => cs.documentId === "doc-zz")).toBeDefined();
    expect(pending.find((cs) => cs.documentId === "doc-blog")).toBeUndefined();
  });

  it("only the primary adopts unsourced rows as creates (allowUnsourcedCreates)", () => {
    const args = {
      source: { sourceType: "builder-cms" },
      rowRows: [],
      documentTitleById: new Map([["doc-local", "Unsourced local row"]]),
      storedChangeSets: [],
      databaseItems: [
        { databaseItemId: "item-local", documentId: "doc-local" },
      ],
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0];

    expect(
      buildBuilderLocalOutboundChangeSets({
        ...args,
        allowUnsourcedCreates: false,
      }),
    ).toHaveLength(0);
    expect(
      buildBuilderLocalOutboundChangeSets({
        ...args,
        allowUnsourcedCreates: true,
      }).find((cs) => cs.documentId === "doc-local"),
    ).toBeDefined();
  });

  it("skips creates for titleless rows or rows that already have a stored change", () => {
    const pending = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [],
      documentTitleById: new Map([["doc-titled", "Has Title"]]),
      storedChangeSets: [
        {
          direction: "outbound",
          state: "pending_push",
          documentId: "doc-titled",
        },
      ],
      databaseItems: [
        { databaseItemId: "item-empty", documentId: "doc-empty" },
        { databaseItemId: "item-titled", documentId: "doc-titled" },
      ],
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);
    expect(pending).toHaveLength(0);
  });

  it("does not synthesize live Builder push diffs for legacy fixture rows", () => {
    const pending = buildBuilderLocalOutboundChangeSets({
      source: {
        sourceType: "builder-cms",
        capabilitiesJson: JSON.stringify({ liveWritesEnabled: true }),
        metadataJson: JSON.stringify({ liveReadConfigured: true }),
      },
      rowRows: [
        {
          id: "fixture-row",
          databaseItemId: "item-1",
          documentId: "BU5P0mT9anul",
          sourceDisplayKey: "Old fixture title",
          provenance: "Builder CMS fixture adapter",
        },
        {
          id: "live-row",
          databaseItemId: "item-2",
          documentId: "doc-2",
          sourceDisplayKey: "Old live title",
          provenance: "Builder CMS read adapter",
        },
      ],
      documentTitleById: new Map([
        ["BU5P0mT9anul", "New fixture title"],
        ["doc-2", "New live title"],
      ]),
      storedChangeSets: [],
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    expect(pending).toHaveLength(1);
    expect(pending[0]).toMatchObject({
      documentId: "doc-2",
      fieldChanges: [{ proposedValue: "New live title" }],
    });
  });

  it("recognizes already imported Builder rows by source-qualified identity", () => {
    expect(
      builderCmsEntryAlreadyRepresented({
        sourceTable: "agent-native-blog-article-test",
        entry: {
          id: "builder-entry-1",
          model: "agent-native-blog-article-test",
          title: "A renamed local title",
          urlPath: "/blog/a-renamed-local-title",
          updatedAt: "2026-06-08T00:00:00.000Z",
        },
        existingSourceRows: [
          {
            sourceQualifiedId:
              "builder-cms://agent-native-blog-article-test/builder-entry-1",
          },
        ],
      }),
    ).toBe(true);
  });

  it("does not treat legacy fixture-wrapped Builder row IDs as represented live entries", () => {
    expect(
      builderCmsEntryAlreadyRepresented({
        sourceTable: "agent-native-blog-article-test",
        entry: {
          id: "BU5P0mT9anul",
          model: "agent-native-blog-article-test",
          title: "TestName",
          urlPath: "/blog/test-name",
          updatedAt: "2026-06-08T00:00:00.000Z",
        },
        existingSourceRows: [
          {
            documentId: "BU5P0mT9anul",
            sourceRowId: "builder-BU5P0mT9anul",
            sourceQualifiedId:
              "builder-cms://agent-native-blog-article-test/builder-BU5P0mT9anul",
            provenance: "Builder CMS fixture adapter",
          },
        ],
      }),
    ).toBe(false);
  });

  it("does not duplicate a Builder title edit that already has a staged outbound record", () => {
    expect(
      buildBuilderLocalOutboundChangeSets({
        source: { sourceType: "builder-cms" },
        rowRows: [
          {
            id: "row-source",
            databaseItemId: "item-1",
            documentId: "doc-1",
            sourceDisplayKey: "Old title",
          },
        ],
        documentTitleById: new Map([["doc-1", "New title"]]),
        storedChangeSets: [
          {
            id: "staged-1",
            databaseItemId: "item-1",
            documentId: "doc-1",
            kind: "field_update",
            direction: "outbound",
            state: "staged_revision",
            pushMode: "autosave",
            localOnly: true,
            summary: "Staged local-only Builder CMS title change.",
            fieldChanges: [
              {
                propertyId: null,
                propertyName: "Title",
                localFieldKey: "title",
                sourceFieldKey: "data.title",
                currentValue: "Old title",
                proposedValue: "New title",
              },
            ],
            bodyChange: null,
            createdAt: "2026-06-08T00:00:00.000Z",
            updatedAt: "2026-06-08T00:00:00.000Z",
          },
        ],
      } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]),
    ).toEqual([]);
  });

  it("leaves out of a new edit the change a waiting record already sends", () => {
    const pending = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [
        {
          id: "row-source",
          databaseItemId: "item-1",
          documentId: "doc-1",
          sourceDisplayKey: "Old title",
        },
      ],
      documentTitleById: new Map([["doc-1", "New title"]]),
      localValuesByDocument: new Map([
        ["doc-1", new Map([["prop-handle", "draft-fields-check"]])],
      ]),
      writableFields: [
        {
          propertyId: "prop-handle",
          localFieldKey: "prop-handle",
          sourceFieldKey: "data.handle",
          sourceFieldLabel: "Handle",
          propertyType: "text",
          sourceFieldType: "text",
        },
      ],
      storedChangeSets: [
        {
          id: "waiting-1",
          databaseItemId: "item-1",
          documentId: "doc-1",
          kind: "field_update",
          direction: "outbound",
          state: "pending_push",
          pushMode: "autosave",
          localOnly: true,
          summary: "Pending local Builder CMS title change.",
          fieldChanges: [
            {
              propertyId: null,
              propertyName: "Title",
              localFieldKey: "title",
              sourceFieldKey: "data.title",
              currentValue: "Old title",
              proposedValue: "New title",
            },
          ],
          bodyChange: null,
          createdAt: "2026-06-08T00:00:00.000Z",
          updatedAt: "2026-06-08T00:00:00.000Z",
        },
      ],
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    expect(pending).toHaveLength(1);
    expect(pending[0]?.fieldChanges).toEqual([
      expect.objectContaining({
        localFieldKey: "prop-handle",
        proposedValue: "draft-fields-check",
      }),
    ]);
  });

  it("surfaces a new pending Builder title edit after an older staged record", () => {
    const pending = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [
        {
          id: "row-source",
          databaseItemId: "item-1",
          documentId: "doc-1",
          sourceDisplayKey: "Old title",
        },
      ],
      documentTitleById: new Map([["doc-1", "Newest title"]]),
      storedChangeSets: [
        {
          id: "staged-1",
          databaseItemId: "item-1",
          documentId: "doc-1",
          kind: "field_update",
          direction: "outbound",
          state: "staged_revision",
          pushMode: "autosave",
          localOnly: true,
          summary: "Staged local-only Builder CMS title change.",
          fieldChanges: [
            {
              propertyId: null,
              propertyName: "Title",
              localFieldKey: "title",
              sourceFieldKey: "data.title",
              currentValue: "Old title",
              proposedValue: "Older local title",
            },
          ],
          bodyChange: null,
          createdAt: "2026-06-08T00:00:00.000Z",
          updatedAt: "2026-06-08T00:00:00.000Z",
        },
      ],
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    expect(pending[0]).toMatchObject({
      state: "pending_push",
      fieldChanges: [{ proposedValue: "Newest title" }],
    });
  });

  it("gives a corrected local diff a distinct identity from its failed approved gate", () => {
    const stableId = "local-pending-row-source-change";
    const pending = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [
        {
          id: "row-source",
          databaseItemId: "item-1",
          documentId: "doc-1",
          sourceDisplayKey: "Remote title",
        },
      ],
      documentTitleById: new Map([["doc-1", "Corrected local title"]]),
      storedChangeSets: [
        {
          id: stableId,
          databaseItemId: "item-1",
          documentId: "doc-1",
          kind: "field_update",
          direction: "outbound",
          state: "approved",
          pushMode: "autosave",
          localOnly: true,
          summary: "Previously approved Builder title change.",
          fieldChanges: [
            {
              propertyId: null,
              propertyName: "Title",
              localFieldKey: "title",
              sourceFieldKey: "data.title",
              currentValue: "Remote title",
              proposedValue: "Invalid local title",
            },
          ],
          bodyChange: null,
          riskLevel: "low",
          riskReasons: [],
          conflictState: "none",
          reviewEvents: [],
          executions: [],
          createdAt: "2026-07-26T00:00:00.000Z",
          updatedAt: "2026-07-26T00:01:00.000Z",
        },
      ],
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    expect(pending).toHaveLength(1);
    expect(pending[0]).toMatchObject({
      id: expect.stringMatching(
        /^local-pending-row-source-change-revision-[a-f0-9]{16}$/,
      ),
      state: "pending_push",
      fieldChanges: [{ proposedValue: "Corrected local title" }],
    });
    expect(pending[0]?.id).not.toBe(stableId);
  });

  it("resurfaces a pending Builder title edit after a rejected outbound record", () => {
    const pending = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [
        {
          id: "row-source",
          databaseItemId: "item-1",
          documentId: "doc-1",
          sourceDisplayKey: "Old title",
        },
      ],
      documentTitleById: new Map([["doc-1", "Rejected local title"]]),
      storedChangeSets: [
        {
          id: "rejected-1",
          databaseItemId: "item-1",
          documentId: "doc-1",
          kind: "field_update",
          direction: "outbound",
          state: "rejected",
          pushMode: "autosave",
          localOnly: true,
          summary: "Rejected local-only Builder CMS title change.",
          fieldChanges: [
            {
              propertyId: null,
              propertyName: "Title",
              localFieldKey: "title",
              sourceFieldKey: "data.title",
              currentValue: "Old title",
              proposedValue: "Rejected local title",
            },
          ],
          bodyChange: null,
          createdAt: "2026-06-08T00:00:00.000Z",
          updatedAt: "2026-06-08T00:00:00.000Z",
        },
      ],
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    expect(pending[0]).toMatchObject({
      state: "pending_push",
      fieldChanges: [{ proposedValue: "Rejected local title" }],
    });
  });

  it("suppresses the exact unchanged snapshot after a prepared Builder update is cancelled", () => {
    const rejected = {
      id: "cancelled-1",
      databaseItemId: "item-1",
      documentId: "doc-1",
      kind: "field_update",
      direction: "outbound",
      state: "rejected",
      pushMode: "autosave",
      localOnly: true,
      summary: "Prepared title update.",
      fieldChanges: [
        {
          propertyId: null,
          propertyName: "Title",
          localFieldKey: "title",
          sourceFieldKey: "data.title",
          currentValue: "Remote title",
          proposedValue: "Local title",
        },
      ],
      bodyChange: null,
      createdAt: "2026-07-13T00:00:00.000Z",
      updatedAt: "2026-07-13T00:01:00.000Z",
    } as ContentDatabaseSourceChangeSet;

    const pending = buildBuilderLocalOutboundChangeSets({
      source: { sourceType: "builder-cms" },
      rowRows: [
        {
          id: "row-source",
          databaseItemId: "item-1",
          documentId: "doc-1",
          sourceDisplayKey: "Remote title",
        },
      ],
      documentTitleById: new Map([["doc-1", "Local title"]]),
      storedChangeSets: [rejected],
      cancelledRejectedChangeSetIds: new Set([rejected.id]),
    } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

    expect(pending).toEqual([]);
  });

  it.each([
    ["local", "Remote title", "Changed local title"],
    ["remote", "Changed remote title", "Local title"],
  ])(
    "resurfaces a cancelled Builder diff when %s relevant content changes",
    (_side, remoteTitle, localTitle) => {
      const rejected = {
        id: "cancelled-1",
        databaseItemId: "item-1",
        documentId: "doc-1",
        kind: "field_update",
        direction: "outbound",
        state: "rejected",
        pushMode: "autosave",
        localOnly: true,
        summary: "Prepared title update.",
        fieldChanges: [
          {
            propertyId: null,
            propertyName: "Title",
            localFieldKey: "title",
            sourceFieldKey: "data.title",
            currentValue: "Remote title",
            proposedValue: "Local title",
          },
        ],
        bodyChange: null,
        createdAt: "2026-07-13T00:00:00.000Z",
        updatedAt: "2026-07-13T00:01:00.000Z",
      } as ContentDatabaseSourceChangeSet;

      const pending = buildBuilderLocalOutboundChangeSets({
        source: { sourceType: "builder-cms" },
        rowRows: [
          {
            id: "row-source",
            databaseItemId: "item-1",
            documentId: "doc-1",
            sourceDisplayKey: remoteTitle,
          },
        ],
        documentTitleById: new Map([["doc-1", localTitle]]),
        storedChangeSets: [rejected],
        cancelledRejectedChangeSetIds: new Set([rejected.id]),
      } as Parameters<typeof buildBuilderLocalOutboundChangeSets>[0]);

      expect(pending).toHaveLength(1);
      expect(pending[0]?.fieldChanges).toMatchObject([
        { currentValue: remoteTitle, proposedValue: localTitle },
      ]);
    },
  );

  it("maps live Builder entries to local rows by Builder ID before natural key", () => {
    const mapped = mapBuilderCmsEntriesToLocalItems({
      entries: [
        {
          id: "builder-existing",
          model: "blog_article",
          title: "Remote existing title",
          urlPath: "/blog/not-the-local-title",
          updatedAt: "2026-06-08T12:00:00.000Z",
        },
        {
          id: "builder-natural-key",
          model: "blog_article",
          title: "Natural key title",
          urlPath: "/blog/local-natural-title",
          updatedAt: "2026-06-08T12:30:00.000Z",
        },
      ],
      items: [
        item("doc-existing", "Local existing title"),
        item("doc-natural", "Local natural title"),
      ],
      sourceTable: "blog_article",
      now: "2026-06-08T13:00:00.000Z",
      existingRows: [
        {
          documentId: "doc-existing",
          sourceRowId: "builder-existing",
          sourceQualifiedId: "builder-cms://blog_article/builder-existing",
        },
      ] as Parameters<
        typeof mapBuilderCmsEntriesToLocalItems
      >[0]["existingRows"],
    });

    expect(mapped.get("doc-existing")?.id).toBe("builder-existing");
    expect(mapped.get("doc-natural")?.id).toBe("builder-natural-key");
  });

  it("does not rebind an established Builder row during a partial read", () => {
    const mapped = mapBuilderCmsEntriesToLocalItems({
      entries: [
        {
          id: "builder-same-title-neighbor",
          model: "blog_article",
          title: "Same title",
          urlPath: "/blog/same-title",
          updatedAt: "2026-06-08T12:00:00.000Z",
        },
      ],
      items: [item("doc-established", "Same title")],
      sourceTable: "blog_article",
      now: "2026-06-08T13:00:00.000Z",
      existingRows: [
        {
          documentId: "doc-established",
          sourceRowId: "builder-established-not-on-this-page",
          sourceQualifiedId:
            "builder-cms://blog_article/builder-established-not-on-this-page",
          provenance: "Builder CMS read adapter",
        },
      ] as Parameters<
        typeof mapBuilderCmsEntriesToLocalItems
      >[0]["existingRows"],
    });

    expect(mapped.has("doc-established")).toBe(false);
  });

  it("allows a synthetic Builder fixture row to adopt a live identity", () => {
    const mapped = mapBuilderCmsEntriesToLocalItems({
      entries: [
        {
          id: "builder-live",
          model: "blog_article",
          title: "Fixture title",
          urlPath: "/blog/fixture-title",
          updatedAt: "2026-06-08T12:00:00.000Z",
        },
      ],
      items: [item("doc-fixture", "Fixture title")],
      sourceTable: "blog_article",
      now: "2026-06-08T13:00:00.000Z",
      existingRows: [
        {
          documentId: "doc-fixture",
          sourceRowId: "builder-doc-fixture",
          sourceQualifiedId: "builder-cms://blog_article/builder-doc-fixture",
          provenance: BUILDER_CMS_FIXTURE_ROW_PROVENANCE,
        },
      ] as Parameters<
        typeof mapBuilderCmsEntriesToLocalItems
      >[0]["existingRows"],
    });

    expect(mapped.get("doc-fixture")?.id).toBe("builder-live");
  });

  it("matches imported Builder entries by title when no row identity exists yet", () => {
    const mapped = mapBuilderCmsEntriesToLocalItems({
      entries: [
        {
          id: "builder-same-title",
          model: "blog_article",
          title: "Same title",
          urlPath: "/blog/different-natural-key",
          updatedAt: "2026-06-08T12:00:00.000Z",
        },
      ],
      items: [item("doc-title-only", "Same title")],
      sourceTable: "blog_article",
      now: "2026-06-08T13:00:00.000Z",
      existingRows: [],
    });

    expect(mapped.get("doc-title-only")?.id).toBe("builder-same-title");
  });

  it("does not bind live Builder entries by ambiguous title or URL fallbacks", () => {
    const mapped = mapBuilderCmsEntriesToLocalItems({
      entries: [
        {
          id: "builder-duplicate-url-1",
          model: "blog_article",
          title: "Remote one",
          urlPath: "/blog/ambiguous",
          updatedAt: "2026-06-08T12:00:00.000Z",
        },
        {
          id: "builder-duplicate-url-2",
          model: "blog_article",
          title: "Remote two",
          urlPath: "/blog/ambiguous",
          updatedAt: "2026-06-08T12:05:00.000Z",
        },
        {
          id: "builder-duplicate-title-1",
          model: "blog_article",
          title: "Same title",
          urlPath: "/blog/not-local-title-1",
          updatedAt: "2026-06-08T12:10:00.000Z",
        },
        {
          id: "builder-duplicate-title-2",
          model: "blog_article",
          title: "Same title",
          urlPath: "/blog/not-local-title-2",
          updatedAt: "2026-06-08T12:15:00.000Z",
        },
      ],
      items: [
        item("doc-ambiguous", "Ambiguous"),
        item("doc-title-only", "Same title"),
      ],
      sourceTable: "blog_article",
      now: "2026-06-08T13:00:00.000Z",
      existingRows: [],
    });

    expect(mapped.has("doc-ambiguous")).toBe(false);
    expect(mapped.has("doc-title-only")).toBe(false);
  });

  it("keeps persisted Builder identity matches even when fallback keys are ambiguous", () => {
    const mapped = mapBuilderCmsEntriesToLocalItems({
      entries: [
        {
          id: "builder-existing",
          model: "blog_article",
          title: "Duplicate title",
          urlPath: "/blog/duplicate-url",
          updatedAt: "2026-06-08T12:00:00.000Z",
        },
        {
          id: "builder-other",
          model: "blog_article",
          title: "Duplicate title",
          urlPath: "/blog/duplicate-url",
          updatedAt: "2026-06-08T12:05:00.000Z",
        },
      ],
      items: [item("doc-existing", "Duplicate title")],
      sourceTable: "blog_article",
      now: "2026-06-08T13:00:00.000Z",
      existingRows: [
        {
          documentId: "doc-existing",
          sourceRowId: "builder-existing",
          sourceQualifiedId: "builder-cms://blog_article/builder-existing",
        },
      ] as Parameters<
        typeof mapBuilderCmsEntriesToLocalItems
      >[0]["existingRows"],
    });

    expect(mapped.get("doc-existing")?.id).toBe("builder-existing");
  });

  it("uses fixture Builder source values when no live entry or snapshot exists", () => {
    expect(
      sourceValuesForSeededSourceRow({
        sourceType: "builder-cms",
        item: item("Doc Fixture", "Fixture title"),
        sourceTable: "blog_article",
        now: "2026-06-08T13:00:00.000Z",
      }),
    ).toMatchObject({
      "data.title": "Fixture title",
      "data.url": "/blog/fixture-title",
      lastUpdated: "2026-06-08T13:00:00.000Z",
    });
  });

  it("preserves existing source values before falling back to fixture values", () => {
    expect(
      sourceValuesForSeededSourceRow({
        sourceType: "builder-cms",
        item: item("Doc Fixture", "Fixture title"),
        sourceTable: "blog_article",
        now: "2026-06-08T13:00:00.000Z",
        existingSourceValuesJson: JSON.stringify({
          "data.url": "/blog/persisted-url",
        }),
      }),
    ).toEqual({
      "data.url": "/blog/persisted-url",
    });
  });

  it("keeps a saved unpublished change through a refresh that still reads the live value", () => {
    const refreshed = (title: string) =>
      sourceValuesForSeededSourceRow({
        sourceType: "builder-cms",
        item: item("doc-1", "Saved title"),
        sourceTable: "blog_article",
        now: "2026-06-08T13:00:00.000Z",
        builderEntry: {
          id: "entry-1",
          model: "blog_article",
          title,
          urlPath: "/blog/live-title",
          updatedAt: "2026-06-08T13:00:00.000Z",
          sourceValues: { published: "published", "data.title": title },
        },
        existingSourceValuesJson: JSON.stringify({
          published: "published",
          "data.title": "Saved title",
          [BUILDER_CMS_UNPUBLISHED_CHANGES_KEY]: JSON.stringify({
            liveValues: { "data.title": "Live title" },
          }),
        }),
      });

    expect(refreshed("Live title")["data.title"]).toBe("Saved title");
    const published = refreshed("Published in Builder");
    expect(published["data.title"]).toBe("Published in Builder");
    expect(published).not.toHaveProperty(BUILDER_CMS_UNPUBLISHED_CHANGES_KEY);
  });

  it("keeps saved unpublished fields through every Builder body read", () => {
    const rowValues = {
      published: "published",
      "data.title": "Saved title",
      [BUILDER_CMS_UNPUBLISHED_CHANGES_KEY]: JSON.stringify({
        liveValues: { "data.title": "Live title" },
      }),
    };

    const kept = builderBodyReadSourceValues(rowValues, {
      sourceValues: {
        published: "published",
        "data.title": "Live title",
        [BUILDER_CMS_BODY_CONTENT_KEY]: "Live body",
      },
    });
    expect(kept["data.title"]).toBe("Saved title");
    expect(kept[BUILDER_CMS_BODY_CONTENT_KEY]).toBe("Live body");
    expect(kept).toHaveProperty(BUILDER_CMS_UNPUBLISHED_CHANGES_KEY);

    const published = builderBodyReadSourceValues(rowValues, {
      sourceValues: { published: "published", "data.title": "Published title" },
    });
    expect(published["data.title"]).toBe("Published title");
    expect(published).not.toHaveProperty(BUILDER_CMS_UNPUBLISHED_CHANGES_KEY);
  });

  it("keeps a newer save through a queued body read from before it", () => {
    const rowValues = {
      published: "published",
      lastUpdated: "2000",
      "data.title": "Second save",
      [BUILDER_CMS_UNPUBLISHED_CHANGES_KEY]: JSON.stringify({
        liveValues: { "data.title": "First save, published in Builder" },
        liveLastUpdated: 2000,
      }),
    };

    const next = builderBodyReadSourceValues(rowValues, {
      sourceValues: {
        published: "published",
        lastUpdated: "1000",
        "data.title": "Title before the first save",
      },
    });

    expect(next["data.title"]).toBe("Second save");
    expect(next).toHaveProperty(BUILDER_CMS_UNPUBLISHED_CHANGES_KEY);
  });

  it("lets a reference Builder changed win through a body read", () => {
    const authorId = "__agent_native_builder_reference_id:data.author";
    const rowValues = {
      published: "published",
      "data.author": {
        "@type": "@builder.io/core:Reference",
        id: "author-b",
        model: "blog-author",
      },
      [authorId]: "author-b",
      [BUILDER_CMS_UNPUBLISHED_CHANGES_KEY]: JSON.stringify({
        liveValues: { "data.author": "Author A", [authorId]: "author-a" },
      }),
    };

    const labelOnly = builderBodyReadSourceValues(rowValues, {
      sourceValues: { published: "published", "data.author": "Author C" },
    });
    expect(labelOnly["data.author"]).toBe("Author C");
    expect(labelOnly).not.toHaveProperty(authorId);
    expect(labelOnly).not.toHaveProperty(BUILDER_CMS_UNPUBLISHED_CHANGES_KEY);

    const withRawEntry = builderBodyReadSourceValues(rowValues, {
      sourceValues: { published: "published", "data.author": "Author A" },
      rawEntry: {
        id: "entry-1",
        model: "blog_article",
        data: {
          author: {
            "@type": "@builder.io/core:Reference",
            id: "author-c",
            model: "blog-author",
          },
        },
      },
    });
    expect(withRawEntry[authorId]).toBe("author-c");
    expect(withRawEntry).not.toHaveProperty(
      BUILDER_CMS_UNPUBLISHED_CHANGES_KEY,
    );

    const unchanged = builderBodyReadSourceValues(rowValues, {
      sourceValues: { published: "published", "data.author": "Author A" },
    });
    expect(unchanged[authorId]).toBe("author-b");
    expect(unchanged).toHaveProperty(BUILDER_CMS_UNPUBLISHED_CHANGES_KEY);
  });

  it("keeps a saved unpublished body through a metadata refresh that puts the stored body back", () => {
    const refreshed = sourceValuesForSeededSourceRow({
      sourceType: "builder-cms",
      item: item("doc-1", "Same title"),
      sourceTable: "blog_article",
      now: "2026-06-08T13:00:00.000Z",
      builderEntry: {
        id: "entry-1",
        model: "blog_article",
        title: "Same title",
        urlPath: "/blog/same-title",
        updatedAt: "2026-06-08T13:00:00.000Z",
        sourceValues: {
          published: "published",
          lastUpdated: "1000",
          "data.title": "Same title",
          [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "live-body-hash",
        },
      },
      existingSourceValuesJson: JSON.stringify({
        published: "published",
        lastUpdated: "1000",
        "data.title": "Same title",
        [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "saved-body-hash",
        [BUILDER_CMS_BODY_CONTENT_KEY]: "Saved body",
        [BUILDER_CMS_UNPUBLISHED_CHANGES_KEY]: JSON.stringify({
          liveValues: {},
          liveBlocksHash: "live-body-hash",
        }),
      }),
    });

    expect(refreshed[BUILDER_CMS_BODY_CONTENT_KEY]).toBe("Saved body");
    expect(refreshed[BUILDER_CMS_BODY_BLOCKS_HASH_KEY]).toBe("saved-body-hash");
    expect(
      JSON.parse(refreshed[BUILDER_CMS_UNPUBLISHED_CHANGES_KEY] as string),
    ).toEqual({ liveValues: {}, liveBlocksHash: "live-body-hash" });
  });

  it("keeps a body known-empty through refreshes until Builder returns one", () => {
    const refresh = (
      existing: Record<string, unknown>,
      incoming: Record<string, DocumentPropertyValue>,
    ) =>
      sourceValuesForSeededSourceRow({
        sourceType: "builder-cms",
        item: item("doc-1", "Same title"),
        sourceTable: "blog_article",
        now: "2026-06-08T13:00:00.000Z",
        builderEntry: {
          id: "entry-1",
          model: "blog_article",
          title: "Same title",
          urlPath: "/blog/same-title",
          updatedAt: "2026-06-08T13:00:00.000Z",
          sourceValues: {
            published: "draft",
            "data.title": "Same title",
            ...incoming,
          },
        },
        existingSourceValuesJson: JSON.stringify(existing),
        existingLastSourceUpdatedAt: "1000",
      });

    const sameVersion = refresh(
      {
        published: "draft",
        "data.title": "Same title",
        [BUILDER_CMS_BODY_BLOCK_COUNT_KEY]: 0,
      },
      { lastUpdated: "1000" },
    );
    expect(sameVersion[BUILDER_CMS_BODY_BLOCK_COUNT_KEY]).toBe(0);

    const afterFieldEdit = refresh(sameVersion, { lastUpdated: "2000" });
    expect(afterFieldEdit[BUILDER_CMS_BODY_BLOCK_COUNT_KEY]).toBe(0);

    const bodyAdded = refresh(afterFieldEdit, {
      lastUpdated: "3000",
      [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "body-typed-in-builder",
      [BUILDER_CMS_BODY_BLOCK_COUNT_KEY]: 2,
    });
    expect(bodyAdded[BUILDER_CMS_BODY_BLOCK_COUNT_KEY]).toBe(2);

    const neverRead = refresh(
      { published: "draft", "data.title": "Same title" },
      { lastUpdated: "1000" },
    );
    expect(neverRead).not.toHaveProperty(BUILDER_CMS_BODY_BLOCK_COUNT_KEY);
  });

  it("lets an empty body Builder published replace a saved body on refresh", () => {
    const existing = {
      published: "published",
      lastUpdated: "1000",
      "data.title": "Same title",
      [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "saved-body-hash",
      [BUILDER_CMS_BODY_CONTENT_KEY]: "Saved body",
      [BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY]: "Live body, lossless",
      [BUILDER_CMS_UNPUBLISHED_CHANGES_KEY]: JSON.stringify({
        liveValues: {},
        liveLastUpdated: 1000,
        liveBlocksHash: "live-body-hash",
        liveBodyLastUpdated: 1000,
      }),
    };
    const emptied = {
      published: "published",
      lastUpdated: "2000",
      "data.title": "Same title",
      [BUILDER_CMS_BODY_BLOCK_COUNT_KEY]: 0,
    };

    const refreshed = sourceValuesForSeededSourceRow({
      sourceType: "builder-cms",
      item: item("doc-1", "Same title"),
      sourceTable: "blog_article",
      now: "2026-06-08T13:00:00.000Z",
      builderEntry: {
        id: "entry-1",
        model: "blog_article",
        title: "Same title",
        urlPath: "/blog/same-title",
        updatedAt: "2026-06-08T13:00:00.000Z",
        sourceValues: emptied,
      },
      existingSourceValuesJson: JSON.stringify(existing),
    });
    expect(refreshed).not.toHaveProperty(BUILDER_CMS_BODY_CONTENT_KEY);
    expect(refreshed).not.toHaveProperty(BUILDER_CMS_BODY_BLOCKS_HASH_KEY);
    expect(refreshed).not.toHaveProperty(BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY);
    expect(refreshed[BUILDER_CMS_BODY_BLOCK_COUNT_KEY]).toBe(0);
    expect(refreshed).not.toHaveProperty(BUILDER_CMS_UNPUBLISHED_CHANGES_KEY);

    const bodyRead = builderBodyReadSourceValues(existing, {
      sourceValues: emptied,
    });
    expect(bodyRead).not.toHaveProperty(BUILDER_CMS_BODY_CONTENT_KEY);
    expect(bodyRead).not.toHaveProperty(BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY);
    expect(bodyRead).not.toHaveProperty(BUILDER_CMS_UNPUBLISHED_CHANGES_KEY);
  });

  it("preserves a hydrated Builder body baseline across metadata-only refreshes with the same hash", () => {
    expect(
      sourceValuesForSeededSourceRow({
        sourceType: "builder-cms",
        item: item("doc-1", "Same title"),
        sourceTable: "blog_article",
        now: "2026-06-08T13:00:00.000Z",
        builderEntry: {
          id: "entry-1",
          model: "blog_article",
          title: "Same title",
          urlPath: "/blog/same-title",
          updatedAt: "2026-06-08T13:00:00.000Z",
          sourceValues: {
            "data.title": "Same title",
            [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "same-body-hash",
          },
        },
        existingSourceValuesJson: JSON.stringify({
          [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "same-body-hash",
          [BUILDER_CMS_BODY_CONTENT_KEY]: "Readable hydrated baseline",
          [BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY]: "Lossless baseline",
          [BUILDER_CMS_BODY_READABLE_MAP_KEY]: '{"blocks":[]}',
          [BUILDER_CMS_BODY_SIDECARS_KEY]: "{}",
        }),
      }),
    ).toMatchObject({
      "data.title": "Same title",
      [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "same-body-hash",
      [BUILDER_CMS_BODY_CONTENT_KEY]: "Readable hydrated baseline",
      [BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY]: "Lossless baseline",
      [BUILDER_CMS_BODY_READABLE_MAP_KEY]: '{"blocks":[]}',
      [BUILDER_CMS_BODY_SIDECARS_KEY]: "{}",
    });
  });

  it("drops a hydrated Builder body baseline when metadata reports a different hash", () => {
    expect(
      sourceValuesForSeededSourceRow({
        sourceType: "builder-cms",
        item: item("doc-1", "Same title"),
        sourceTable: "blog_article",
        now: "2026-06-08T13:00:00.000Z",
        builderEntry: {
          id: "entry-1",
          model: "blog_article",
          title: "Same title",
          urlPath: "/blog/same-title",
          updatedAt: "2026-06-08T13:00:00.000Z",
          sourceValues: {
            "data.title": "Same title",
            [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "new-body-hash",
          },
        },
        existingSourceValuesJson: JSON.stringify({
          [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "old-body-hash",
          [BUILDER_CMS_BODY_CONTENT_KEY]: "Readable hydrated baseline",
        }),
      }),
    ).toEqual({
      "data.title": "Same title",
      [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "new-body-hash",
    });
  });

  it("preserves the authoritative hydrated body when an unchanged list read reports a different lightweight hash", () => {
    expect(
      sourceValuesForSeededSourceRow({
        sourceType: "builder-cms",
        item: item("doc-1", "Same title"),
        sourceTable: "blog_article",
        now: "2026-06-08T13:00:00.000Z",
        builderEntry: {
          id: "entry-1",
          model: "blog_article",
          title: "Same title",
          urlPath: "/blog/same-title",
          updatedAt: "2026-06-08T13:00:00.000Z",
          sourceValues: {
            "data.title": "Same title",
            lastUpdated: "2026-06-08T13:00:00.000Z",
            [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "lightweight-list-hash",
          },
        },
        existingSourceValuesJson: JSON.stringify({
          lastUpdated: "2026-06-08T13:00:00.000Z",
          [BUILDER_CMS_BODY_LAST_UPDATED_KEY]: "2026-06-08T13:00:00.000Z",
          [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "authoritative-entry-hash",
          [BUILDER_CMS_BODY_CONTENT_KEY]: "Readable hydrated baseline",
          [BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY]: "Lossless baseline",
        }),
        existingLastSourceUpdatedAt: "2026-06-08T13:00:00.000Z",
      }),
    ).toMatchObject({
      [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: "authoritative-entry-hash",
      [BUILDER_CMS_BODY_CONTENT_KEY]: "Readable hydrated baseline",
      [BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY]: "Lossless baseline",
      [BUILDER_CMS_BODY_LAST_UPDATED_KEY]: "2026-06-08T13:00:00.000Z",
    });
  });

  it("summarizes proposed changes with the current row title and changed field names", () => {
    const headline = property("text", "Launch week");
    const fieldChange = buildMockFieldChange({
      property: headline,
      currentValue: headline.value,
    });

    expect(
      sourceChangeSetSummary({
        itemTitle: "Alph",
        fieldChanges: [fieldChange],
        bodyChange: null,
      }),
    ).toBe('Review mock source field change for "Alph" (Headline).');
    expect(
      sourceChangeSetSummary({
        itemTitle: "Alph",
        fieldChanges: [fieldChange],
        bodyChange: buildMockBodyChange("First paragraph."),
      }),
    ).toBe('Review mock source body changes for "Alph".');
  });
});
