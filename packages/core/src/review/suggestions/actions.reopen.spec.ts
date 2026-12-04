import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../../a2a/test-pglite.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;
const client = {
  execute: async (input: string | { sql: string; args?: unknown[] }) => {
    if (typeof input === "string") {
      await pglite.exec(input);
      return { rows: [], rowsAffected: 0 };
    }
    const result = await pglite.query(input.sql, input.args ?? []);
    return {
      rows: Array.from(result.rows ?? []),
      rowsAffected: result.affectedRows ?? result.rowCount ?? 0,
    };
  },
  transaction: async <T>(
    run: (tx: typeof client) => Promise<T>,
  ): Promise<T> => {
    await pglite.exec("BEGIN");
    try {
      const result = await run(client);
      await pglite.exec("COMMIT");
      return result;
    } catch (error) {
      await pglite.exec("ROLLBACK");
      throw error;
    }
  },
};
let db: Pick<typeof client, "execute"> & Partial<typeof client> = client;
const editorAccess = { role: "editor", ownerEmail: "owner@example.com" };
const access = vi.fn(
  async (..._args: unknown[]): Promise<unknown> => editorAccess,
);
const apply = vi.fn();
const reopenOperations = vi.fn();
const resolveThread = vi.fn();
const adapter = {
  kind: "test",
  version: 1,
  validateProposal: vi.fn(),
  apply,
  reopenOperations,
};
const getAdapter = vi.fn((_kind: string): unknown => adapter);
vi.mock("../../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => db,
  isProductionServerlessFunctionRuntime: () => false,
}));
vi.mock("../registry.js", () => ({
  assertReviewableResourceAccess: (...args: unknown[]) => access(...args),
  REVIEW_SUGGESTION_ANCHOR_KIND: "review-suggestion",
  reviewSuggestionAuthorRole: () => "commenter",
}));
vi.mock("../notifications.js", () => ({ notifyReviewComment: vi.fn() }));
vi.mock("../store.js", () => ({
  ensureReviewTables: vi.fn(),
  insertReviewCommentWithClient: vi.fn(),
  resolveReviewThreadWithClient: (...args: unknown[]) => resolveThread(...args),
}));
vi.mock("./registry.js", () => ({
  getSuggestionAdapter: (kind: string) => getAdapter(kind),
}));

const { decideResourceSuggestion, reopenResourceSuggestion } =
  await import("./actions.js");
const {
  insertSuggestion,
  getSuggestion,
  getDecision,
  ensureSuggestionTables,
  __resetSuggestionTablesForTests,
} = await import("./store.js");

const operation = {
  ordinal: 0,
  kind: "replace_text",
  before: "old",
  after: "new",
  schemaVersion: 1,
};
const undo = [{ ...operation, before: "new", after: "old" }];
const editor = { userEmail: "editor@example.com" };
const resource = { resourceType: "document", resourceId: "doc-1" };
let suggestion: Awaited<ReturnType<typeof insertSuggestion>>;

const insert = (
  overrides: Partial<Parameters<typeof insertSuggestion>[0]> = {},
) =>
  insertSuggestion({
    ...resource,
    adapterKind: "test",
    adapterVersion: 1,
    threadId: "thread-1",
    authorEmail: "author@example.com",
    actorKind: "human",
    baseRevision: "base-1",
    status: "pending",
    summary: "Original",
    ownerEmail: "owner@example.com",
    orgId: null,
    visibility: "private",
    metadata: null,
    operations: [operation],
    ...overrides,
  });
const reopen = (
  args: {
    id?: string;
    observedRevision?: number;
    idempotencyKey?: string;
  } = {},
  ctx: unknown = editor,
) =>
  reopenResourceSuggestion.run(
    { id: suggestion.id, idempotencyKey: "reopen-1", ...args },
    ctx as never,
  );
const accept = (idempotencyKey: string, observedRevision?: number) =>
  decideResourceSuggestion.run(
    {
      id: suggestion.id,
      decision: "accepted",
      observedBase: "base-1",
      observedRevision,
      idempotencyKey,
    },
    editor,
  );
const expectUnchanged = async () => {
  expect(await getSuggestion(suggestion.id)).toMatchObject({
    status: "accepted",
    revision: 1,
  });
  expect(await getDecision(client, "reopen-1")).toBeNull();
  expect(resolveThread).not.toHaveBeenCalled();
};
const staleError = () =>
  Object.assign(new Error("Edited since"), { name: "SuggestionStaleError" });

beforeEach(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  __resetSuggestionTablesForTests();
  db = client;
  access.mockReset().mockResolvedValue(editorAccess);
  apply.mockReset();
  reopenOperations.mockReset().mockReturnValue(undo);
  resolveThread.mockReset();
  getAdapter.mockReset().mockReturnValue(adapter);
  await ensureSuggestionTables();
  suggestion = await insert();
  await accept("decision-1");
  access.mockClear();
  apply.mockClear();
  resolveThread.mockClear();
  getAdapter.mockClear();
});
afterEach(async () => {
  await pglite.close();
});

describe("reopen-resource-suggestion", () => {
  it("puts the old words back and makes the suggestion pending as its next revision, with its thread open", async () => {
    const result = await reopen();

    expect(result.suggestion).toMatchObject({
      id: suggestion.id,
      status: "pending",
      revision: 2,
      operations: [operation],
    });
    expect(result.decision).toMatchObject({
      suggestionId: suggestion.id,
      idempotencyKey: "reopen-1",
      reviewer: editor.userEmail,
      decision: "reopened",
      observedBase: "base-1",
      outcome: "reopened",
      detail: null,
    });
    expect(await getSuggestion(suggestion.id)).toEqual(result.suggestion);
    expect(access.mock.calls).toEqual([
      ["document", "doc-1", editor, "editor"],
      ["document", "doc-1", { ...editor, transaction: client }, "editor"],
    ]);
    expect(reopenOperations).toHaveBeenCalledWith({
      ...resource,
      suggestion: expect.objectContaining({
        id: suggestion.id,
        status: "accepted",
        revision: 1,
        operations: [expect.objectContaining(operation)],
      }),
    });
    expect(apply).toHaveBeenCalledOnce();
    expect(apply).toHaveBeenCalledWith({
      ...resource,
      suggestion: expect.objectContaining({
        id: suggestion.id,
        status: "accepted",
        operations: undo,
      }),
      operations: undo,
      access: editorAccess,
      ctx: { ...editor, suggestionAccess: editorAccess, transaction: client },
      transaction: client,
      coordination: undefined,
      reopening: true,
    });
    expect(resolveThread).toHaveBeenCalledWith(
      client,
      "thread-1",
      editor.userEmail,
      resource,
      undefined,
      "open",
    );
  });

  it("records no reviewer when the call has no caller", async () => {
    const result = await reopenResourceSuggestion.run(
      { id: suggestion.id, idempotencyKey: "reopen-1" },
      undefined,
    );
    expect(result.decision.reviewer).toBeNull();
    expect(result.suggestion).toMatchObject({ status: "pending" });
  });

  it("undoes only the revision the caller saw accepted", async () => {
    await expect(reopen({ observedRevision: 2 })).rejects.toMatchObject({
      message:
        "The suggestion was decided again since; refresh before reopening",
      statusCode: 409,
      errorCode: "suggestion_not_accepted",
    });
    await expectUnchanged();
    expect(apply).not.toHaveBeenCalled();

    const result = await reopen({ observedRevision: 1 });
    expect(result.suggestion).toMatchObject({ status: "pending", revision: 2 });
  });

  it("returns the first reopen for a retry with the same key, without undoing again", async () => {
    const first = await reopen();
    apply.mockClear();
    resolveThread.mockClear();

    expect(await reopen()).toEqual(first);
    expect(apply).not.toHaveBeenCalled();
    expect(resolveThread).not.toHaveBeenCalled();
  });

  it("refuses a key already used for another decision, reviewer or suggestion", async () => {
    const conflict = {
      message: "Idempotency key was already used for a different decision",
      statusCode: 409,
      errorCode: "idempotency_conflict",
    };
    await expect(
      reopen({ idempotencyKey: "decision-1" }),
    ).rejects.toMatchObject(conflict);
    await expectUnchanged();

    await reopen();
    await expect(
      reopen({}, { userEmail: "other@example.com" }),
    ).rejects.toMatchObject(conflict);

    const other = await insert({ status: "accepted", threadId: "thread-2" });
    await expect(reopen({ id: other.id })).rejects.toMatchObject(conflict);
    expect(await getSuggestion(other.id)).toMatchObject({
      status: "accepted",
      revision: 1,
    });
  });

  it("refuses a suggestion that isn't accepted", async () => {
    suggestion = await insert({ threadId: "thread-2" });
    await expect(reopen()).rejects.toMatchObject({
      message: "Only an accepted suggestion can be reopened",
      statusCode: 409,
      errorCode: "suggestion_not_accepted",
    });
    expect(reopenOperations).not.toHaveBeenCalled();
    expect(apply).not.toHaveBeenCalled();
    expect(await getSuggestion(suggestion.id)).toMatchObject({
      status: "pending",
      revision: 1,
    });
  });

  it.each([
    ["no operations", () => reopenOperations.mockReturnValue([])],
    ["nothing", () => reopenOperations.mockReturnValue(undefined)],
    [
      "no way to undo",
      () =>
        getAdapter.mockReturnValue({ ...adapter, reopenOperations: undefined }),
    ],
  ])(
    "refuses when the adapter has %s for the accept",
    async (_label, arrange) => {
      arrange();
      await expect(reopen()).rejects.toMatchObject({
        message: "This suggestion's accept can't be undone",
        statusCode: 409,
        errorCode: "suggestion_reopen_unavailable",
      });
      await expectUnchanged();
      expect(apply).not.toHaveBeenCalled();
    },
  );

  it("refuses, changing nothing, when the words were edited since the accept", async () => {
    apply.mockRejectedValueOnce(staleError());
    await expect(reopen()).rejects.toMatchObject({
      message:
        "The words this suggestion changed have been edited since it was accepted, so it wasn't reopened.",
      statusCode: 409,
      errorCode: "suggestion_stale",
    });
    await expectUnchanged();

    expect(await reopen()).toMatchObject({
      suggestion: { status: "pending", revision: 2 },
    });
  });

  it("passes any other failure through unchanged and rolls the reopen back", async () => {
    const failure = new Error("Write failed");
    apply.mockRejectedValueOnce(failure);
    await expect(reopen()).rejects.toBe(failure);
    await expectUnchanged();
  });

  it("refuses when the suggestion changed after it was read", async () => {
    access
      .mockResolvedValueOnce(editorAccess)
      .mockImplementationOnce(async () => {
        await pglite.query(
          "UPDATE agent_review_suggestions SET revision = revision + 1 WHERE id = ?",
          [suggestion.id],
        );
        return editorAccess;
      });
    await expect(reopen()).rejects.toMatchObject({
      message: "The suggestion changed; refresh before reopening",
      statusCode: 409,
      errorCode: "suggestion_conflict",
    });
    await expectUnchanged();
    expect(apply).not.toHaveBeenCalled();
  });

  it("refuses an accept retried under its old key once it's reopened, and accepts the new revision", async () => {
    await reopen();
    await expect(accept("decision-1", 2)).rejects.toMatchObject({
      message: "The suggestion changed; refresh before deciding",
      statusCode: 409,
      errorCode: "suggestion_conflict",
    });
    expect(await getSuggestion(suggestion.id)).toMatchObject({
      status: "pending",
      revision: 2,
    });
    expect(await accept("decision-2", 2)).toMatchObject({
      suggestion: { status: "accepted", revision: 2 },
    });
  });

  it("refuses a missing suggestion", async () => {
    await expect(reopen({ id: "missing" })).rejects.toThrow(
      "Suggestion not found",
    );
  });

  it("refuses a caller without edit access, before or inside the transaction", async () => {
    access.mockRejectedValueOnce(new Error("Forbidden"));
    await expect(reopen()).rejects.toThrow("Forbidden");
    access
      .mockResolvedValueOnce(editorAccess)
      .mockRejectedValueOnce(new Error("Access revoked"));
    await expect(reopen()).rejects.toThrow("Access revoked");
    await expectUnchanged();
    expect(apply).not.toHaveBeenCalled();
  });

  it("needs a database with transactions", async () => {
    db = { execute: client.execute };
    await expect(reopen()).rejects.toThrow(
      "Suggestion decisions require an atomic database transaction",
    );
    db = client;
    await expectUnchanged();
  });

  it.each([
    ["is missing", () => getAdapter.mockReturnValue(undefined)],
    [
      "has another version",
      () => getAdapter.mockReturnValue({ ...adapter, version: 2 }),
    ],
    [
      "is missing by the time the transaction runs",
      () =>
        getAdapter.mockReturnValueOnce(adapter).mockReturnValueOnce(undefined),
    ],
    [
      "changes version by the time the transaction runs",
      () =>
        getAdapter
          .mockReturnValueOnce(adapter)
          .mockReturnValueOnce({ ...adapter, version: 2 }),
    ],
  ])("refuses when the adapter %s", async (_label, arrange) => {
    arrange();
    await expect(reopen()).rejects.toThrow(
      "Suggestion adapter version is unavailable",
    );
    await expectUnchanged();
    expect(apply).not.toHaveBeenCalled();
  });

  describe("through an adapter that coordinates decisions", () => {
    const coordinate = vi.fn();
    beforeEach(() => {
      coordinate.mockReset();
      getAdapter.mockReturnValue({
        ...adapter,
        coordinateDecision: coordinate,
      });
    });

    it("hands the adapter the undo, and runs the reopen in its transaction", async () => {
      const tx = { ...client };
      coordinate.mockImplementation(
        (_input: unknown, run: (c: unknown, o: unknown) => unknown) =>
          run("lock", { transaction: tx }),
      );
      const result = await reopen();

      expect(coordinate).toHaveBeenCalledWith(
        {
          ...resource,
          suggestion: expect.objectContaining({
            id: suggestion.id,
            status: "accepted",
            operations: undo,
          }),
          operations: undo,
          decision: "accepted",
          reopening: true,
          access: editorAccess,
          ctx: { ...editor, suggestionAccess: editorAccess },
        },
        expect.any(Function),
      );
      expect(apply).toHaveBeenCalledWith(
        expect.objectContaining({ coordination: "lock", reopening: true }),
      );
      expect(apply.mock.lastCall?.[0]?.transaction).toBe(tx);
      expect(resolveThread.mock.lastCall?.[0]).toBe(tx);
      expect(result.suggestion).toMatchObject({
        status: "pending",
        revision: 2,
      });
    });

    it("opens its own transaction when the adapter gives none", async () => {
      coordinate.mockImplementation(
        (_input: unknown, run: (c: unknown) => unknown) => run("lock"),
      );
      const result = await reopen();
      expect(apply.mock.lastCall?.[0]?.transaction).toBe(client);
      expect(result.suggestion).toMatchObject({ status: "pending" });
    });

    it("refuses a suggestion that isn't accepted without asking the adapter", async () => {
      suggestion = await insert({ threadId: "thread-2" });
      await expect(reopen()).rejects.toMatchObject({
        errorCode: "suggestion_not_accepted",
      });
      expect(coordinate).not.toHaveBeenCalled();
    });

    it("refuses before asking the adapter when it can't undo the accept", async () => {
      reopenOperations.mockReturnValue([]);
      await expect(reopen()).rejects.toMatchObject({
        errorCode: "suggestion_reopen_unavailable",
      });
      expect(coordinate).not.toHaveBeenCalled();
    });
  });
});

describe("reopen-resource-suggestion's contract", () => {
  it("takes a suggestion id, an idempotency key and an optional positive revision", () => {
    const schema = reopenResourceSuggestion.schema;
    const args = { id: "suggestion-1", idempotencyKey: "reopen-1" };
    expect(schema.safeParse(args).success).toBe(true);
    expect(schema.safeParse({ ...args, observedRevision: 3 }).success).toBe(
      true,
    );
    expect(schema.safeParse({ ...args, observedRevision: 0 }).success).toBe(
      false,
    );
    expect(schema.safeParse({ ...args, id: "" }).success).toBe(false);
    expect(
      schema.safeParse({ ...args, idempotencyKey: "k".repeat(201) }).success,
    ).toBe(false);
    expect(schema.safeParse({ id: "suggestion-1" }).success).toBe(false);
  });

  it("tells agents which refusals to expect", () => {
    const description = reopenResourceSuggestion.tool.description;
    for (const code of [
      "suggestion_stale",
      "suggestion_reopen_unavailable",
      "suggestion_not_accepted",
    ])
      expect(description).toContain(code);
    expect(
      reopenResourceSuggestion.schema.shape.observedRevision.description,
    ).toContain("suggestion_not_accepted");
    expect(reopenResourceSuggestion.mcpAnnotations).toEqual({
      readOnlyHint: false,
      destructiveHint: true,
      openWorldHint: false,
      idempotentHint: true,
    });
  });
});
