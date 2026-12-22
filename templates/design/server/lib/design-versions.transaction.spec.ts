// oracle-change: restore no longer stages a blob or builds a full snapshot for its Before restore checkpoint; that checkpoint and its rollback are covered in design-versions.manifest.pglite.spec.ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  db: null as Record<string, unknown> | null,
  design: {} as Record<string, unknown>,
  files: [] as Array<Record<string, unknown>>,
  targetVersion: {} as Record<string, unknown>,
  checkpoints: [] as Array<Record<string, unknown>>,
  designVersionSelects: 0,
  designSelects: 0,
  failFinalDesignConfirmation: false,
  failCommitAfterCallback: false,
  currentSnapshot: {
    designId: "design-1",
    files: [
      {
        id: "file-1",
        filename: "index.html",
        fileType: "html",
        content: "<main>current</main>",
        source: "stored" as const,
      },
    ],
    tweaks: [],
    appliedTweaks: {},
    resolvedCssVars: {},
  },
  events: [] as string[],
  buildDesignSnapshot: vi.fn(),
  assertAccess: vi.fn(),
  hasCollabState: vi.fn(),
  awarenessRows: [] as Array<Record<string, unknown>>,
  loadAwarenessRowsStrict: vi.fn(async () => state.awarenessRows),
  seedFromText: vi.fn(),
  writeAppState: vi.fn(),
}));

const schema = vi.hoisted(() => {
  const column = (name: string) => ({ name });
  return {
    designs: {
      id: column("id"),
      data: column("data"),
      title: column("title"),
      description: column("description"),
      projectType: column("projectType"),
      updatedAt: column("updatedAt"),
    },
    designFiles: {
      id: column("id"),
      designId: column("designId"),
      filename: column("filename"),
      fileType: column("fileType"),
      content: column("content"),
      updatedAt: column("updatedAt"),
    },
    designVersions: {
      id: column("id"),
      designId: column("designId"),
      snapshot: column("snapshot"),
      label: column("label"),
      chatContext: column("chatContext"),
      fileCount: column("fileCount"),
      createdAt: column("createdAt"),
    },
  };
});

function selectRows(table: unknown): Array<Record<string, unknown>> {
  if (table === schema.designVersions) {
    state.designVersionSelects += 1;
    if (state.designVersionSelects === 1) return [state.targetVersion];
    if (state.designVersionSelects === 2) return [];
    return state.checkpoints.slice(-1);
  }
  if (table === schema.designFiles)
    return state.files.map((file) => ({ ...file }));
  if (table === schema.designs) {
    state.designSelects += 1;
    const design = { ...state.design };
    if (state.failFinalDesignConfirmation && state.designSelects >= 3) {
      design.updatedAt = "wrong-revision";
    }
    return [design];
  }
  return [];
}

function queryChain(tableHolder: { table: unknown }): Record<string, unknown> {
  const chain: Record<string, unknown> = {
    from: (table: unknown) => {
      tableHolder.table = table;
      return chain;
    },
    where: () => chain,
    orderBy: () => chain,
    for: () => chain,
    limit: async () => selectRows(tableHolder.table),
    then: (
      resolve: (value: unknown) => unknown,
      reject?: (error: unknown) => unknown,
    ) => Promise.resolve(selectRows(tableHolder.table)).then(resolve, reject),
  };
  return chain;
}

vi.mock("@agent-native/core/application-state", () => ({
  writeAppState: state.writeAppState,
}));

vi.mock("@agent-native/core/collab", () => ({
  AGENT_CLIENT_ID: "agent-client",
  applyText: vi.fn(),
  CollabWriteBusyError: class CollabWriteBusyError extends Error {},
  getText: vi.fn(),
  hasCollabState: state.hasCollabState,
  loadAwarenessRowsStrict: state.loadAwarenessRowsStrict,
  seedFromText: state.seedFromText,
  withPreparedYDocMutation: async (
    _fileId: string,
    _source: string | undefined,
    callback: (lease: unknown) => Promise<unknown>,
  ) =>
    callback({
      baseVersion: 1,
      doc: {
        getText: () => ({
          toString: () => state.currentSnapshot.files[0]?.content ?? "",
        }),
      },
      persist: vi.fn(),
    }),
}));

vi.mock("@agent-native/core/private-blob", () => ({
  deletePrivateBlob: vi.fn(),
  putPrivateBlob: vi.fn(),
  readPrivateBlob: vi.fn(),
}));

vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestAuthCapability: vi.fn(),
  getRequestRunContext: vi.fn(() => undefined),
  getRequestUserEmail: vi.fn(() => "owner@example.com"),
}));

vi.mock("@agent-native/core/sharing", () => ({
  accessFilter: vi.fn(() => undefined),
  assertAccess: state.assertAccess,
}));

vi.mock("drizzle-orm", () => ({
  and: (...args: unknown[]) => ({ and: args }),
  asc: (value: unknown) => ({ asc: value }),
  desc: (value: unknown) => ({ desc: value }),
  eq: (left: unknown, right: unknown) => ({ left, right }),
  isNull: (value: unknown) => ({ isNull: value }),
  sql: (strings: TemplateStringsArray, ...values: unknown[]) => ({
    strings,
    values,
  }),
}));

vi.mock("nanoid", () => ({ nanoid: vi.fn(() => "restored-file-id") }));

vi.mock("../source-workspace.js", () => ({
  affectedRowCount: (result: { rowCount?: unknown } | undefined) =>
    typeof result?.rowCount === "number" ? result.rowCount : undefined,
  designSourceMutationLockKey: (designId: string) =>
    `agent-native:design-source:${designId}`,
  getDesignSourceMutationExec: () => ({
    execute: vi.fn(async () => ({ rows: [] })),
  }),
  lockPreparedSourceCollaboration: vi.fn(async () => ({
    hasState: true,
    needsSeed: false,
  })),
  lockDesignSourceMutation: vi.fn(async () => {
    state.events.push("advisory");
  }),
  lockDesignFilesTable: vi.fn(async () => {
    state.events.push("table");
  }),
  readPreparedSourceText: (lease: {
    doc: { getText: () => { toString: () => string } };
  }) => lease.doc.getText().toString(),
  withDesignSourceMutationTransaction: async (
    _designId: string,
    callback: (tx: Record<string, unknown>) => Promise<unknown>,
    outcome?: { callbackCompleted: boolean; rollbackConfirmed: boolean },
  ) => {
    state.events.push("advisory");
    let callbackError: unknown;
    let callbackThrew = false;
    try {
      return await (state.db as any).transaction(
        async (tx: Record<string, unknown>) => {
          try {
            const result = await callback(tx);
            if (outcome) outcome.callbackCompleted = true;
            return result;
          } catch (error) {
            callbackThrew = true;
            callbackError = error;
            throw error;
          }
        },
      );
    } catch (error) {
      if (outcome && callbackThrew && callbackError === error) {
        outcome.rollbackConfirmed = true;
      }
      throw error;
    }
  },
  withSourceFileWriteLock: async (
    _fileId: string,
    work: () => Promise<unknown>,
  ) => {
    state.events.push("file-lock");
    return work();
  },
}));

vi.mock("./design-snapshot.js", () => ({
  buildDesignSnapshot: state.buildDesignSnapshot,
}));

vi.mock("../db/index.js", () => {
  const db: Record<string, unknown> = {
    select: () => queryChain({ table: undefined }),
    insert: () => {
      let values: Record<string, unknown> = {};
      const query = {
        values: (next: Record<string, unknown>) => {
          values = next;
          return query;
        },
        onConflictDoNothing: () => {
          state.events.push("checkpoint");
          state.checkpoints.push({ ...values });
          return query;
        },
        returning: async () => [{ id: values.id }],
      };
      return query;
    },
    update: (table: unknown) => ({
      set: (values: Record<string, unknown>) => ({
        where: async () => {
          if (table === schema.designFiles) {
            Object.assign(state.files[0]!, values);
            state.events.push("file-update");
          } else if (table === schema.designs) {
            Object.assign(state.design, values);
            state.events.push("design-update");
          }
          return { rowCount: 1 };
        },
      }),
    }),
    delete: () => ({ where: async () => ({ rowCount: 1 }) }),
    execute: async () => ({ rows: [] }),
    transaction: async (
      callback: (tx: Record<string, unknown>) => Promise<unknown>,
    ) => {
      state.events.push("transaction");
      const files = state.files.map((file) => ({ ...file }));
      const design = { ...state.design };
      const checkpoints = state.checkpoints.map((checkpoint) => ({
        ...checkpoint,
      }));
      try {
        const result = await callback(db);
        if (state.failCommitAfterCallback) {
          state.failCommitAfterCallback = false;
          throw new Error("commit outcome unknown");
        }
        return result;
      } catch (error) {
        state.files = files;
        state.design = design;
        state.checkpoints = checkpoints;
        throw error;
      }
    },
  };
  state.db = db;
  return { getDb: () => db, schema };
});

import { restoreDesignVersion } from "./design-versions.js";

beforeEach(() => {
  vi.clearAllMocks();
  state.events = [];
  state.files = [
    {
      id: "file-1",
      designId: "design-1",
      filename: "index.html",
      fileType: "html",
      content: "<main>current</main>",
      createdAt: "2026-07-08T00:00:00.000Z",
      updatedAt: "2026-07-08T00:00:00.000Z",
    },
  ];
  state.design = {
    id: "design-1",
    data: JSON.stringify({}),
    title: "Landing page",
    description: null,
    projectType: "prototype",
    updatedAt: "2026-07-08T00:00:00.000Z",
    ownerEmail: "owner@example.com",
  };
  state.targetVersion = {
    id: "version-1",
    designId: "design-1",
    snapshot: JSON.stringify({
      schemaVersion: 1,
      snapshotKind: "design-history",
      designId: "design-1",
      designData: JSON.stringify({}),
      designTitle: "Landing page",
      designDescription: null,
      projectType: "prototype",
      files: [
        {
          id: "file-1",
          filename: "index.html",
          fileType: "html",
          content: "<main>restored</main>",
        },
      ],
    }),
  };
  state.checkpoints = [];
  state.designVersionSelects = 0;
  state.designSelects = 0;
  state.failFinalDesignConfirmation = false;
  state.failCommitAfterCallback = false;
  state.awarenessRows = [];
  state.assertAccess.mockResolvedValue({ resource: { ...state.design } });
  state.hasCollabState.mockResolvedValue(true);
  state.buildDesignSnapshot.mockImplementation(async (...args: unknown[]) => {
    state.events.push("snapshot");
    return state.currentSnapshot;
  });
});

describe("restoreDesignVersion collab writes", () => {
  function useScreens(restored: string[], deleted: string[] = []) {
    state.files = [...restored, ...deleted].map((id) => ({
      id,
      designId: "design-1",
      filename: `${id}.html`,
      fileType: "html",
      content: `<main>${id} current</main>`,
      createdAt: "2026-07-08T00:00:00.000Z",
      updatedAt: "2026-07-08T00:00:00.000Z",
    }));
    state.targetVersion = {
      id: "version-1",
      designId: "design-1",
      snapshot: JSON.stringify({
        schemaVersion: 1,
        snapshotKind: "design-history",
        designId: "design-1",
        designData: JSON.stringify({}),
        designTitle: "Landing page",
        designDescription: null,
        projectType: "prototype",
        files: restored.map((id) => ({
          id,
          filename: `${id}.html`,
          fileType: "html",
          content: `<main>${id} restored</main>`,
        })),
      }),
    };
  }

  async function restore() {
    const outcome = restoreDesignVersion({
      designId: "design-1",
      versionId: "version-1",
    }).then(
      (result) => ({ result, error: undefined }),
      (error: unknown) => ({ result: undefined, error }),
    );
    await vi.runAllTimersAsync();
    return outcome;
  }

  async function collabWrites(
    respond: (fileId: string, attempt: number) => void,
  ) {
    const collab = await import("@agent-native/core/collab");
    const attempts = new Map<string, number>();
    const calls: string[] = [];
    let inFlight = 0;
    let maxInFlight = 0;
    vi.mocked(collab.applyText).mockImplementation(async (fileId: string) => {
      const attempt = (attempts.get(fileId) ?? 0) + 1;
      attempts.set(fileId, attempt);
      calls.push(fileId);
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await Promise.resolve();
      inFlight -= 1;
      respond(fileId, attempt);
      return "";
    });
    return {
      calls,
      maxInFlight: () => maxInFlight,
      busy: (fileId: string) => new collab.CollabWriteBusyError(fileId),
    };
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("retries a screen write that found the screen busy", async () => {
    useScreens(["file-1"]);
    const writes = await collabWrites((fileId, attempt) => {
      if (attempt === 1) throw writes.busy(fileId);
    });

    const { result, error } = await restore();

    expect(error).toBeUndefined();
    expect(result?.restoredFileCount).toBe(1);
    expect(writes.calls).toEqual(["file-1", "file-1"]);
  });

  it("waits before retrying a busy screen", async () => {
    useScreens(["file-1"]);
    const writes = await collabWrites((fileId, attempt) => {
      if (attempt === 1) throw writes.busy(fileId);
    });

    const outcome = restoreDesignVersion({
      designId: "design-1",
      versionId: "version-1",
    }).then(
      () => undefined,
      (error: unknown) => error,
    );
    await vi.advanceTimersByTimeAsync(249);
    expect(writes.calls).toEqual(["file-1"]);
    await vi.advanceTimersByTimeAsync(501);

    expect(writes.calls).toEqual(["file-1", "file-1"]);
    expect(await outcome).toBeUndefined();
  });

  it("writes screens one at a time", async () => {
    useScreens(["file-1", "file-2", "file-3"]);
    const writes = await collabWrites(() => {});

    const { error } = await restore();

    expect(error).toBeUndefined();
    expect(writes.calls).toEqual(["file-1", "file-2", "file-3"]);
    expect(writes.maxInFlight()).toBe(1);
  });

  it("keeps writing later screens after one fails, then reports the restore pending", async () => {
    useScreens(["file-1", "file-2", "file-3"]);
    const writes = await collabWrites((fileId) => {
      if (fileId === "file-2") throw new Error("connection reset");
    });

    const { error } = await restore();

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toMatch(
      /collaboration sync is still pending/,
    );
    expect(writes.calls).toEqual(["file-1", "file-2", "file-3"]);
    expect(state.writeAppState).not.toHaveBeenCalledWith(
      "refresh-signal",
      expect.anything(),
    );
  });

  it("reports the restore pending when a screen is still busy after its retry", async () => {
    useScreens(["file-1", "file-2"]);
    const writes = await collabWrites((fileId) => {
      if (fileId === "file-1") throw writes.busy(fileId);
    });

    const { error } = await restore();

    expect((error as Error).message).toMatch(
      /collaboration sync is still pending/,
    );
    expect(writes.calls).toEqual(["file-1", "file-1", "file-2"]);
  });

  it("does not retry a screen write that failed for another reason", async () => {
    useScreens(["file-1"]);
    const writes = await collabWrites(() => {
      throw new Error("connection reset");
    });

    const { error } = await restore();

    expect((error as Error).message).toMatch(
      /collaboration sync is still pending/,
    );
    expect(writes.calls).toEqual(["file-1"]);
  });

  it("retries clearing a removed screen that found it busy", async () => {
    useScreens(["file-1"], ["file-9"]);
    const writes = await collabWrites((fileId, attempt) => {
      if (fileId === "file-9" && attempt === 1) throw writes.busy(fileId);
    });

    const { error } = await restore();

    expect(error).toBeUndefined();
    expect(writes.calls).toEqual(["file-1", "file-9", "file-9"]);
  });
});

describe("restoreDesignVersion transaction boundary", () => {
  it("ignores cleared awareness tombstones when checking active collaborators", async () => {
    state.awarenessRows = [
      {
        clientId: 23,
        state: "",
        lastSeen: Date.now(),
        cleared: true,
        actorEmail: "peer@example.com",
      },
    ];

    const result = await restoreDesignVersion({
      designId: "design-1",
      versionId: "version-1",
    });

    expect(result.restoredFileCount).toBe(1);
    expect(state.files[0]?.content).toBe("<main>restored</main>");
    expect(state.loadAwarenessRowsStrict).toHaveBeenCalledTimes(4);
  });

  it("rolls back the checkpoint and file rewrite when the design CAS fails", async () => {
    state.failFinalDesignConfirmation = true;

    await expect(
      restoreDesignVersion({
        designId: "design-1",
        versionId: "version-1",
      }),
    ).rejects.toThrow(/Design changed while history was being restored/i);

    expect(state.checkpoints).toEqual([]);
    expect(state.files[0]?.content).toBe("<main>current</main>");
  });
});
