import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../../a2a/test-pglite.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;
const rawClient = {
  execute: vi.fn(async (input: string | { sql: string; args?: unknown[] }) => {
    if (typeof input === "string") {
      await pglite.exec(input);
      return { rows: [], rowsAffected: 0 };
    }
    const result = await pglite.query(input.sql, input.args ?? []);
    return {
      rows: Array.from(result.rows ?? []),
      rowsAffected: result.affectedRows ?? result.rowCount ?? 0,
    };
  }),
  transaction: async <T>(fn: (tx: typeof rawClient) => Promise<T>) => {
    await pglite.exec("BEGIN");
    try {
      const result = await fn(rawClient);
      await pglite.exec("COMMIT");
      return result;
    } catch (error) {
      await pglite.exec("ROLLBACK");
      throw error;
    }
  },
};
vi.mock("../../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => rawClient,
  isProductionServerlessFunctionRuntime: () => false,
}));
const {
  ensureSuggestionTables,
  insertSuggestion,
  getSuggestion,
  getSuggestions,
  listSuggestions,
  getSuggestionByCreationKey,
  recordSuggestionCreation,
  amendSuggestion,
  rebaseSuggestion,
  recordDecision,
  reopenAcceptedSuggestion,
  __resetSuggestionTablesForTests,
} = await import("./store.js");

const { __resetStoreLedgerSnapshotForTests } =
  await import("../../db/store-registry.js");

beforeEach(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  __resetStoreLedgerSnapshotForTests();
  __resetSuggestionTablesForTests();
  await ensureSuggestionTables();
});
afterEach(async () => {
  await pglite.close();
});

const input = {
  resourceType: "document",
  resourceId: "d1",
  adapterKind: "document",
  adapterVersion: 1,
  threadId: "thread-1",
  authorEmail: "alice@example.com",
  actorKind: "human" as const,
  baseRevision: "rev-1",
  status: "pending" as const,
  summary: "Replace text",
  ownerEmail: "alice@example.com",
  orgId: null,
  visibility: "private" as const,
  metadata: null,
  operations: [
    {
      ordinal: 0,
      kind: "replace_text",
      before: "old",
      after: "new",
      schemaVersion: 1,
    },
  ],
};

describe("suggestion store", () => {
  it("persists operations and rolls back an atomic failed insert", async () => {
    const suggestion = await rawClient.transaction((tx) =>
      insertSuggestion(input, tx),
    );
    expect((await getSuggestion(suggestion.id))?.operations[0].after).toBe(
      "new",
    );
    await expect(
      rawClient.transaction(async (tx) => {
        await insertSuggestion(input, tx);
        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");
    expect((await getSuggestion(suggestion.id))?.operations).toHaveLength(1);
  });

  it("records idempotent decisions and rejects conflicting key reuse", async () => {
    const suggestion = await insertSuggestion(input);
    const first = await recordDecision(rawClient, {
      suggestionId: suggestion.id,
      idempotencyKey: "key-1",
      reviewer: "editor@example.com",
      decision: "accepted",
      observedBase: "rev-1",
      outcome: "accepted",
      detail: null,
    });
    expect(first.duplicate).toBe(false);
    expect(
      (
        await recordDecision(rawClient, {
          suggestionId: suggestion.id,
          idempotencyKey: "key-1",
          reviewer: "editor@example.com",
          decision: "accepted",
          observedBase: "rev-1",
          outcome: "accepted",
          detail: null,
        })
      ).duplicate,
    ).toBe(true);
    await expect(
      recordDecision(rawClient, {
        suggestionId: "other",
        idempotencyKey: "key-1",
        reviewer: null,
        decision: "rejected",
        observedBase: "rev-1",
        outcome: "rejected",
        detail: null,
      }),
    ).rejects.toThrow("different decision");
  });

  it("rebases a pending suggestion onto a new base as an amendment", async () => {
    const original = await insertSuggestion(input);
    const operations = [{ ...input.operations[0], before: "OLD" }];
    const rebased = await rawClient.transaction((tx) =>
      rebaseSuggestion(tx, original, {
        operations,
        baseRevision: "rev-2",
        idempotencyKey: "rebase-key",
        reason: "canonical-form",
      }),
    );
    expect(rebased).toMatchObject({
      revision: 2,
      baseRevision: "rev-2",
      summary: original.summary,
      status: "pending",
    });
    expect(rebased?.operations[0]).toMatchObject({ before: "OLD" });
    expect(await getSuggestion(original.id)).toEqual(rebased);
    // A reader holding the old revision is refused rather than overwritten.
    expect(
      await rawClient.transaction((tx) =>
        rebaseSuggestion(tx, original, {
          operations,
          baseRevision: "rev-3",
          idempotencyKey: "rebase-key-2",
          reason: "canonical-form",
        }),
      ),
    ).toBeNull();
    expect((await getSuggestion(original.id))?.baseRevision).toBe("rev-2");
  });

  it("keeps the original creation result and converges a competing receipt", async () => {
    const original = await insertSuggestion(input);
    const request = '{"request":"original"}';
    await recordSuggestionCreation(
      rawClient,
      "create-key",
      original,
      original.authorEmail,
      original.actorKind,
      request,
    );
    const competing = await insertSuggestion({
      ...input,
      threadId: "thread-2",
    });
    const winner = await recordSuggestionCreation(
      rawClient,
      "create-key",
      competing,
      competing.authorEmail,
      competing.actorKind,
      request,
    );
    expect(winner.suggestion.id).toBe(original.id);

    await rawClient.transaction((tx) =>
      amendSuggestion(
        tx,
        original,
        [{ ...input.operations[0], after: "amended" }],
        "Amended",
        "amend-key",
        '{"request":"amend"}',
      ),
    );
    expect(
      (await getSuggestionByCreationKey(rawClient, "create-key"))?.suggestion,
    ).toEqual(original);
  });

  it("uses the immutable amendment receipt after an interleaved creation replay read", async () => {
    const original = await insertSuggestion(input);
    const interleavedClient = {
      execute: vi
        .fn()
        .mockResolvedValueOnce({
          rows: [
            {
              suggestion_id: original.id,
              author_email: original.authorEmail,
              actor_kind: original.actorKind,
              request_hash: "request-hash",
            },
          ],
          rowsAffected: 0,
        })
        .mockResolvedValueOnce({
          rows: [
            {
              id: original.id,
              revision: 1,
              resource_type: original.resourceType,
              resource_id: original.resourceId,
              adapter_kind: original.adapterKind,
              adapter_version: original.adapterVersion,
              thread_id: original.threadId,
              author_email: original.authorEmail,
              actor_kind: original.actorKind,
              base_revision: original.baseRevision,
              status: original.status,
              summary: original.summary,
              owner_email: original.ownerEmail,
              org_id: original.orgId,
              visibility: original.visibility,
              created_at: original.createdAt,
              updated_at: original.updatedAt,
              metadata_json: null,
            },
          ],
          rowsAffected: 0,
        })
        .mockResolvedValueOnce({
          rows: [
            {
              ...original.operations[0],
              suggestion_id: original.id,
              operation_kind: original.operations[0]?.kind,
              after_json: '"interleaved amendment"',
            },
          ],
          rowsAffected: 0,
        })
        .mockResolvedValueOnce({
          rows: [{ before_json: JSON.stringify(original) }],
          rowsAffected: 0,
        }),
    };

    expect(
      (await getSuggestionByCreationKey(interleavedClient, "creation-replay"))
        ?.suggestion,
    ).toEqual(original);
    expect(interleavedClient.execute).toHaveBeenCalledTimes(4);
  });

  it("loads complete suggestion operations in one resource-scoped query", async () => {
    await insertSuggestion(input);
    await insertSuggestion({
      ...input,
      threadId: "thread-2",
      summary: "Second suggestion",
      operations: [{ ...input.operations[0], ordinal: 1, after: "newer" }],
    });
    rawClient.execute.mockClear();

    const suggestions = await listSuggestions(
      input.resourceType,
      input.resourceId,
      ["pending"],
    );

    expect(suggestions).toHaveLength(2);
    expect(
      suggestions.map((suggestion) => suggestion.operations[0]?.after),
    ).toEqual(["new", "newer"]);
    expect(rawClient.execute).toHaveBeenCalledOnce();
  });

  it("loads several suggestions by id in two queries, in the order asked", async () => {
    const first = await insertSuggestion(input);
    const second = await insertSuggestion({
      ...input,
      threadId: "thread-2",
      summary: "Second suggestion",
      operations: [
        { ...input.operations[0], ordinal: 1, after: "newest" },
        { ...input.operations[0], ordinal: 0, after: "newer" },
      ],
    });
    const expected = [
      await getSuggestion(second.id),
      null,
      await getSuggestion(first.id),
    ];
    rawClient.execute.mockClear();

    const loaded = await getSuggestions([second.id, "missing", first.id]);

    expect(loaded).toEqual(expected);
    expect(loaded[0]?.operations.map((operation) => operation.after)).toEqual([
      "newer",
      "newest",
    ]);
    expect(rawClient.execute).toHaveBeenCalledTimes(2);
  });

  it("keeps how an agent's suggestion arrived and which client sent it", async () => {
    const agent = await insertSuggestion({
      ...input,
      actorKind: "agent",
      authorSource: "mcp",
      authorClient: "claude-code",
    });
    const person = await insertSuggestion({ ...input, threadId: "thread-2" });

    expect(await getSuggestion(agent.id)).toMatchObject({
      authorSource: "mcp",
      authorClient: "claude-code",
    });
    expect(await getSuggestion(person.id)).toMatchObject({
      authorSource: null,
      authorClient: null,
    });
    const listed = await listSuggestions(input.resourceType, input.resourceId, [
      "pending",
    ]);
    expect(
      listed.map(({ authorSource, authorClient }) => [
        authorSource,
        authorClient,
      ]),
    ).toEqual([
      ["mcp", "claude-code"],
      [null, null],
    ]);
  });
  it("reopens an accepted suggestion only at the revision the caller read", async () => {
    const accepted = await insertSuggestion({ ...input, status: "accepted" });
    const pending = await insertSuggestion({ ...input, threadId: "thread-2" });

    expect(await reopenAcceptedSuggestion(rawClient, accepted.id, 2)).toBe(
      false,
    );
    expect(await getSuggestion(accepted.id)).toMatchObject({
      status: "accepted",
      revision: 1,
      updatedAt: accepted.updatedAt,
    });
    expect(await reopenAcceptedSuggestion(rawClient, pending.id, 1)).toBe(
      false,
    );

    expect(await reopenAcceptedSuggestion(rawClient, accepted.id, 1)).toBe(
      true,
    );
    const reopened = await getSuggestion(accepted.id);
    expect(reopened).toMatchObject({ status: "pending", revision: 2 });
    expect(Number.isNaN(Date.parse(reopened?.updatedAt ?? ""))).toBe(false);
    expect(await reopenAcceptedSuggestion(rawClient, accepted.id, 1)).toBe(
      false,
    );
    expect(await getSuggestion(pending.id)).toMatchObject({
      status: "pending",
      revision: 1,
    });
  });
});
