import { sourceContentHash } from "@shared/source-workspace";
import { describe, expect, it, vi } from "vitest";

import { mergeQueuedEdit } from "@/pages/design-editor/three-way-merge";

import {
  acknowledgeDesignSaveOutboxEntry,
  createDesignSaveOutboxEntry,
  DESIGN_SAVE_OUTBOX_RETENTION_MS,
  discardDesignSaveOutboxEntry,
  drainDesignSaveOutbox,
  isConflictSaveError,
  isRejectedRestoreClaimError,
  journalDesignSaveOutboxEntry,
  listDesignSaveOutboxEntries,
  reconcileRejectedRestoreClaimOutboxEntry,
  reconcileRejectedRestoreClaimOutboxEntryResult,
  type DesignSaveOutboxEntry,
  type DesignSaveOutboxStorage,
  stuckDesignSaveOutboxEntries,
  withVerifiedBaseContent,
} from "./design-save-outbox";

class MemoryOutboxStorage implements DesignSaveOutboxStorage {
  readonly entries = new Map<string, DesignSaveOutboxEntry>();

  async putLatest(entry: DesignSaveOutboxEntry): Promise<void> {
    const current = this.entries.get(entry.key);
    if (
      !current ||
      entry.operationRevision > current.operationRevision ||
      (entry.operationRevision === current.operationRevision &&
        entry.updatedAt >= current.updatedAt)
    ) {
      this.entries.set(entry.key, structuredClone(entry));
    }
  }

  async deleteIfRevision(entry: DesignSaveOutboxEntry): Promise<boolean> {
    const current = this.entries.get(entry.key);
    if (
      current?.operationSource !== entry.operationSource ||
      current.operationRevision !== entry.operationRevision
    ) {
      return false;
    }
    this.entries.delete(entry.key);
    return true;
  }

  async list(
    designId: string,
    actorScope: string,
  ): Promise<DesignSaveOutboxEntry[]> {
    return [...this.entries.values()]
      .filter(
        (entry) =>
          entry.designId === designId && entry.actorScope === actorScope,
      )
      .sort((left, right) => left.updatedAt - right.updatedAt)
      .map((entry) => structuredClone(entry));
  }

  async pruneOlderThan(updatedAt: number): Promise<number> {
    let pruned = 0;
    for (const [key, entry] of this.entries) {
      if (entry.updatedAt >= updatedAt) continue;
      this.entries.delete(key);
      pruned += 1;
    }
    return pruned;
  }
}

function fileEntry(revision: number, content = `revision-${revision}`) {
  return createDesignSaveOutboxEntry({
    designId: "design-1",
    actorScope: "user-1",
    actionName: "update-file",
    resourceId: "file-1",
    operationSource: "editor-session-1",
    operationRevision: revision,
    payload: {
      id: "file-1",
      content,
      expectedVersionHash: sourceContentHash("saved base content"),
      syncCollab: true,
      operationSource: "editor-session-1",
      operationRevision: revision,
    },
    updatedAt: Date.now() + revision,
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

const BASE = [
  "<main>",
  '  <button data-agent-native-node-id="alpha" style="border-radius:10px;background:#6366f1">Alpha</button>',
  '  <button data-agent-native-node-id="beta" style="border-radius:10px;background:#22c55e">Beta</button>',
  "</main>",
].join("\n");
const MINE = BASE.replace(
  'beta" style="border-radius:10px',
  'beta" style="border-radius:30px',
);
const THEIRS = BASE.replace("#6366f1", "#ff0000");
// Edits the same `beta` span as MINE, so the two cannot be merged.
const OVERLAPPING_THEIRS = BASE.replace(
  'beta" style="border-radius:10px',
  'beta" style="border-radius:50px',
);

function queuedEdit(): DesignSaveOutboxEntry {
  return createDesignSaveOutboxEntry({
    designId: "design-1",
    actorScope: "user-1",
    actionName: "update-file",
    resourceId: "file-1",
    operationSource: "editor-session-1",
    operationRevision: 1,
    payload: {
      id: "file-1",
      content: MINE,
      expectedVersionHash: sourceContentHash(BASE),
      syncCollab: true,
      operationSource: "editor-session-1",
      operationRevision: 1,
    },
    updatedAt: Date.now(),
  });
}

function liveConflict(): Error {
  return Object.assign(
    new Error("File changed since it was read. Re-read the file and retry."),
    { status: 409, errorCode: "source_version_conflict" },
  );
}

describe("design save outbox", () => {
  it("recognizes deterministic restore authorization failures", () => {
    expect(
      isRejectedRestoreClaimError({
        statusCode: 403,
        errorCode: "localhost_connection_scope_mismatch",
      }),
    ).toBe(true);
    expect(
      isRejectedRestoreClaimError({
        status: 503,
        errorCode: "temporary_failure",
      }),
    ).toBe(false);
  });

  it.each(["localhost_connection_scope_mismatch", "screen_restore_claim_used"])(
    "removes only the rejected restore assignment and preserves other writes (%s)",
    async (errorCode) => {
      const storage = new MemoryOutboxStorage();
      const entry = createDesignSaveOutboxEntry({
        designId: "design-1",
        actorScope: "user-1",
        actionName: "update-design",
        resourceId: "design-1",
        operationSource: "editor-session-1",
        operationRevision: 1,
        payload: {
          id: "design-1",
          operationSource: "editor-session-1",
          operationRevision: 1,
          restoreClaims: [
            {
              claimId: "claim-1",
              sourceFileId: "deleted-screen",
              targetFileId: "restored-screen",
            },
            {
              claimId: "claim-2",
              sourceFileId: "deleted-screen-2",
              targetFileId: "restored-screen-2",
            },
          ],
          dataOperations: [
            {
              op: "set",
              path: ["screenMetadata", "restored-screen"],
              value: { connectionId: "foreign-connection", title: "Restored" },
            },
            {
              op: "set",
              path: ["screenMetadata", "restored-screen-2"],
              value: { connectionId: "valid-connection", title: "Restored 2" },
            },
            {
              op: "set",
              path: ["canvasFrames", "restored-screen"],
              value: { x: 20, y: 30, width: 300, height: 500 },
            },
          ],
        },
      });
      const error = Object.assign(new Error("connection scope mismatch"), {
        statusCode: 403,
        errorCode,
        details: { restoreTargetFileIds: ["restored-screen"] },
      });
      await journalDesignSaveOutboxEntry(entry, storage);

      const firstDrain = await drainDesignSaveOutbox({
        designId: "design-1",
        actorScope: "user-1",
        invokeAction: vi.fn().mockRejectedValue(error),
        storage,
      });

      expect(firstDrain.rebased).toEqual([{ entry, error }]);
      expect(firstDrain.failed).toEqual([]);
      const [reconciled] = await storage.list("design-1", "user-1");
      expect(reconciled?.payload.restoreClaims).toEqual([
        {
          claimId: "claim-2",
          sourceFileId: "deleted-screen-2",
          targetFileId: "restored-screen-2",
        },
      ]);
      expect(reconciled?.payload.dataOperations).toEqual([
        {
          op: "set",
          path: ["screenMetadata", "restored-screen"],
          value: { title: "Restored" },
        },
        {
          op: "set",
          path: ["screenMetadata", "restored-screen-2"],
          value: { connectionId: "valid-connection", title: "Restored 2" },
        },
        {
          op: "set",
          path: ["canvasFrames", "restored-screen"],
          value: { x: 20, y: 30, width: 300, height: 500 },
        },
      ]);
      expect(
        reconcileRejectedRestoreClaimOutboxEntryResult(entry, [
          "restored-screen",
        ]),
      ).toMatchObject({
        kind: "updated",
        entry: { payload: reconciled?.payload },
      });
      expect(
        reconcileRejectedRestoreClaimOutboxEntry(entry, ["restored-screen"])
          ?.payload,
      ).toEqual(reconciled?.payload);

      const retry = await drainDesignSaveOutbox({
        designId: "design-1",
        actorScope: "user-1",
        invokeAction: vi.fn().mockResolvedValue({ updated: true }),
        storage,
      });
      expect(retry.saved).toEqual([reconciled]);
      expect(await storage.list("design-1", "user-1")).toEqual([]);
    },
  );

  it("acknowledges a rejected restore when reconciliation removes the last operation", async () => {
    const storage = new MemoryOutboxStorage();
    const entry = createDesignSaveOutboxEntry({
      designId: "design-1",
      actorScope: "user-1",
      actionName: "update-design",
      resourceId: "design-1",
      operationSource: "editor-session-1",
      operationRevision: 1,
      payload: {
        id: "design-1",
        operationSource: "editor-session-1",
        operationRevision: 1,
        restoreClaims: [
          {
            claimId: "claim-1",
            sourceFileId: "deleted-screen",
            targetFileId: "restored-screen",
          },
        ],
        dataOperations: [
          {
            op: "set",
            path: ["screenMetadata", "restored-screen"],
            value: { connectionId: "foreign-connection" },
          },
        ],
      },
    });
    const error = Object.assign(new Error("connection scope mismatch"), {
      statusCode: 403,
      errorCode: "localhost_connection_scope_mismatch",
      details: { restoreTargetFileIds: ["restored-screen"] },
    });
    await journalDesignSaveOutboxEntry(entry, storage);

    expect(
      reconcileRejectedRestoreClaimOutboxEntryResult(entry, [
        "restored-screen",
      ]),
    ).toEqual({ kind: "empty" });
    expect(
      reconcileRejectedRestoreClaimOutboxEntry(entry, ["restored-screen"]),
    ).toBeNull();

    const invokeAction = vi.fn().mockRejectedValue(error);
    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction,
      storage,
    });

    expect(result.rebased).toEqual([{ entry, error }]);
    expect(result.failed).toEqual([]);
    expect(await storage.list("design-1", "user-1")).toEqual([]);
    expect(invokeAction).toHaveBeenCalledTimes(1);

    const retryAction = vi.fn();
    await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction: retryAction,
      storage,
    });
    expect(retryAction).not.toHaveBeenCalled();
  });

  it.each([undefined, null, false, {}, { ok: true }, { updated: false }])(
    "retains the queued edit when a save has no persistence acknowledgement: %j",
    async (actionResult) => {
      const storage = new MemoryOutboxStorage();
      const entry = fileEntry(1);
      await journalDesignSaveOutboxEntry(entry, storage);
      const result = await drainDesignSaveOutbox({
        designId: "design-1",
        actorScope: "user-1",
        invokeAction: vi.fn().mockResolvedValue(actionResult),
        storage,
      });
      expect(result.saved).toEqual([]);
      expect(result.failed).toHaveLength(1);
      expect(await storage.list("design-1", "user-1")).toEqual([entry]);
    },
  );

  it("keeps the newest revision when an older journal write finishes later", async () => {
    const storage = new MemoryOutboxStorage();
    await journalDesignSaveOutboxEntry(fileEntry(3), storage);
    await journalDesignSaveOutboxEntry(fileEntry(2), storage);

    expect(
      (await storage.list("design-1", "user-1"))[0]?.operationRevision,
    ).toBe(3);
  });

  it("does not let a stale acknowledgement delete a newer edit", async () => {
    const storage = new MemoryOutboxStorage();
    const stale = fileEntry(1);
    const latest = fileEntry(2);
    await journalDesignSaveOutboxEntry(stale, storage);
    await journalDesignSaveOutboxEntry(latest, storage);

    await expect(
      acknowledgeDesignSaveOutboxEntry(stale, storage),
    ).resolves.toBe(false);
    expect(
      (await storage.list("design-1", "user-1"))[0]?.operationRevision,
    ).toBe(2);
  });

  it("clears an older journal entry after a newer operation persisted", async () => {
    const storage = new MemoryOutboxStorage();
    const older = fileEntry(1);
    const persisted = fileEntry(2);
    await journalDesignSaveOutboxEntry(older, storage);

    await expect(
      acknowledgeDesignSaveOutboxEntry(persisted, storage),
    ).resolves.toBe(true);
    expect(await storage.list("design-1", "user-1")).toEqual([]);
  });

  it("does not let a stale cancellation discard a newer queued edit", async () => {
    const storage = new MemoryOutboxStorage();
    const cancelled = fileEntry(4);
    const latest = fileEntry(5);
    await journalDesignSaveOutboxEntry(cancelled, storage);
    await journalDesignSaveOutboxEntry(latest, storage);

    await expect(
      discardDesignSaveOutboxEntry(cancelled, storage),
    ).resolves.toBe(false);
    expect(
      (await storage.list("design-1", "user-1"))[0]?.operationRevision,
    ).toBe(5);
  });

  it("waits for a delayed journal before discarding a cancelled entry", async () => {
    const backingStorage = new MemoryOutboxStorage();
    const journalStarted = deferred<void>();
    const releaseJournal = deferred<void>();
    const storage: DesignSaveOutboxStorage = {
      putLatest: async (entry) => {
        journalStarted.resolve();
        await releaseJournal.promise;
        await backingStorage.putLatest(entry);
      },
      deleteIfRevision: (entry) => backingStorage.deleteIfRevision(entry),
      list: (designId, actorScope) => backingStorage.list(designId, actorScope),
      pruneOlderThan: (updatedAt) => backingStorage.pruneOlderThan(updatedAt),
    };
    const entry = fileEntry(6);
    const journal = journalDesignSaveOutboxEntry(entry, storage);
    await journalStarted.promise;
    let discarded = false;
    const discard = discardDesignSaveOutboxEntry(entry, storage).then(() => {
      discarded = true;
    });

    await Promise.resolve();
    expect(discarded).toBe(false);
    releaseJournal.resolve();
    await Promise.all([journal, discard]);

    expect(discarded).toBe(true);
    expect(await backingStorage.list("design-1", "user-1")).toEqual([]);
  });

  it("replays an HTML payload larger than keepalive limits after reload", async () => {
    const storage = new MemoryOutboxStorage();
    const content = `<main>${"x".repeat(70_000)}</main>`;
    await journalDesignSaveOutboxEntry(fileEntry(1, content), storage);
    const invokeAction = vi.fn().mockResolvedValue({
      updated: true,
      versionHash: sourceContentHash(content),
    });

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction,
      storage,
    });

    expect(result.failed).toEqual([]);
    expect(result.saved).toHaveLength(1);
    expect(invokeAction).toHaveBeenCalledWith(
      "update-file",
      expect.objectContaining({ content }),
    );
    expect(await storage.list("design-1", "user-1")).toEqual([]);
  });

  it("retains conflicts and other failures for a later retry", async () => {
    const storage = new MemoryOutboxStorage();
    await journalDesignSaveOutboxEntry(fileEntry(1), storage);
    const conflict = Object.assign(new Error("version conflict"), {
      status: 409,
    });

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction: vi.fn().mockRejectedValue(conflict),
      storage,
    });

    expect(result.failed).toHaveLength(1);
    expect(await storage.list("design-1", "user-1")).toHaveLength(1);
  });

  it.each([true, false])(
    "retains a file save when the persisted hash belongs to newer content (skipped: %s)",
    async (skippedStaleOperation) => {
      const storage = new MemoryOutboxStorage();
      const entry = fileEntry(1, "requested content");
      await journalDesignSaveOutboxEntry(entry, storage);

      const result = await drainDesignSaveOutbox({
        designId: "design-1",
        actorScope: "user-1",
        invokeAction: vi.fn().mockResolvedValue({
          updated: true,
          skippedStaleOperation,
          versionHash: sourceContentHash("newer persisted content"),
        }),
        storage,
      });

      expect(result.saved).toEqual([]);
      expect(result.failed).toHaveLength(1);
      expect(await storage.list("design-1", "user-1")).toHaveLength(1);
    },
  );

  it("acknowledges an exact idempotent file replay when its content hash is proven", async () => {
    const storage = new MemoryOutboxStorage();
    const content = "already persisted content";
    const entry = fileEntry(1, content);
    await journalDesignSaveOutboxEntry(entry, storage);

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction: vi.fn().mockResolvedValue({
        updated: true,
        skippedStaleOperation: true,
        versionHash: sourceContentHash(content),
      }),
      storage,
    });

    expect(result.failed).toEqual([]);
    expect(result.saved).toEqual([entry]);
    expect(await storage.list("design-1", "user-1")).toEqual([]);
  });

  it.each([
    ["syncCollab true", true, undefined],
    ["syncCollab default", undefined, undefined],
    ["syncCollab false", false, undefined],
    ["empty base hash", true, ""],
  ] as const)(
    "rebases a legacy content snapshot without a usable base hash (%s)",
    async (_label, syncCollab, expectedVersionHash) => {
      const storage = new MemoryOutboxStorage();
      const unsafe = fileEntry(1);
      delete unsafe.payload.expectedVersionHash;
      if (expectedVersionHash !== undefined) {
        unsafe.payload.expectedVersionHash = expectedVersionHash;
      }
      if (syncCollab === undefined) {
        delete unsafe.payload.syncCollab;
      } else {
        unsafe.payload.syncCollab = syncCollab;
      }
      await journalDesignSaveOutboxEntry(unsafe, storage);
      const invokeAction = vi.fn();

      const result = await drainDesignSaveOutbox({
        designId: "design-1",
        actorScope: "user-1",
        invokeAction,
        storage,
      });

      expect(result.rebased).toHaveLength(1);
      expect(result.failed).toEqual([]);
      expect(result.rebased[0]?.error).toMatchObject({ status: 409 });
      expect(invokeAction).not.toHaveBeenCalled();
      expect(await storage.list("design-1", "user-1")).toEqual([]);
    },
  );

  it("replays a metadata-only update-file entry without a content hash", async () => {
    const storage = new MemoryOutboxStorage();
    const metadataOnly = fileEntry(1);
    delete metadataOnly.payload.content;
    delete metadataOnly.payload.expectedVersionHash;
    metadataOnly.payload.filename = "renamed.html";
    await journalDesignSaveOutboxEntry(metadataOnly, storage);
    const invokeAction = vi.fn().mockResolvedValue({ updated: true });

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction,
      storage,
    });

    expect(result.saved).toEqual([metadataOnly]);
    expect(result.rebased).toEqual([]);
    expect(invokeAction).toHaveBeenCalledWith(
      "update-file",
      expect.objectContaining({ filename: "renamed.html" }),
    );
  });

  it("never replays a full tweak snapshot without its base hash", async () => {
    const storage = new MemoryOutboxStorage();
    const unsafe = createDesignSaveOutboxEntry({
      designId: "design-1",
      actorScope: "user-1",
      actionName: "apply-tweaks",
      resourceId: "design-1",
      operationSource: "editor-session-1",
      operationRevision: 1,
      payload: {
        designId: "design-1",
        selections: { density: "compact" },
      },
    });
    await journalDesignSaveOutboxEntry(unsafe, storage);
    const invokeAction = vi.fn();

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction,
      storage,
    });

    expect(result.failed).toHaveLength(1);
    expect(invokeAction).not.toHaveBeenCalled();
    expect(await storage.list("design-1", "user-1")).toHaveLength(1);
  });

  describe("a tweak snapshot the server refuses", () => {
    async function journalTweakSnapshot(storage: MemoryOutboxStorage) {
      const entry = createDesignSaveOutboxEntry({
        designId: "design-1",
        actorScope: "user-1",
        actionName: "apply-tweaks",
        resourceId: "design-1",
        operationSource: "editor-session-1",
        operationRevision: 1,
        payload: {
          designId: "design-1",
          selections: { density: "compact" },
          expectedSelectionsHash: "stale-hash",
        },
      });
      await journalDesignSaveOutboxEntry(entry, storage);
      return entry;
    }

    it("settles a stale snapshot instead of retrying it forever", async () => {
      const storage = new MemoryOutboxStorage();
      const entry = await journalTweakSnapshot(storage);
      const invokeAction = vi.fn().mockRejectedValue(
        Object.assign(new Error("Tweak values changed elsewhere"), {
          status: 409,
          errorCode: "tweak_selections_conflict",
        }),
      );

      const result = await drainDesignSaveOutbox({
        designId: "design-1",
        actorScope: "user-1",
        invokeAction,
        storage,
      });

      expect(result.rebased.map(({ entry: settled }) => settled)).toEqual([
        entry,
      ]);
      expect(result.failed).toEqual([]);
      expect(await storage.list("design-1", "user-1")).toEqual([]);
    });

    it("keeps a snapshot the server failed on for another reason", async () => {
      const storage = new MemoryOutboxStorage();
      await journalTweakSnapshot(storage);
      const invokeAction = vi
        .fn()
        .mockRejectedValue(
          Object.assign(new Error("Internal server error"), { status: 500 }),
        );

      const result = await drainDesignSaveOutbox({
        designId: "design-1",
        actorScope: "user-1",
        invokeAction,
        storage,
      });

      expect(result.failed).toHaveLength(1);
      expect(result.rebased).toEqual([]);
      expect(await storage.list("design-1", "user-1")).toHaveLength(1);
    });

    it("does not read the tweak conflict code on a file save", async () => {
      const storage = new MemoryOutboxStorage();
      await journalDesignSaveOutboxEntry(fileEntry(1), storage);
      const invokeAction = vi.fn().mockRejectedValue(
        Object.assign(new Error("Tweak values changed elsewhere"), {
          status: 409,
          errorCode: "tweak_selections_conflict",
        }),
      );

      const result = await drainDesignSaveOutbox({
        designId: "design-1",
        actorScope: "user-1",
        invokeAction,
        storage,
      });

      expect(result.failed).toHaveLength(1);
      expect(await storage.list("design-1", "user-1")).toHaveLength(1);
    });
  });

  it("prunes abandoned sessions after 30 days without touching fresh edits", async () => {
    const storage = new MemoryOutboxStorage();
    const now = Date.now();
    const stale = fileEntry(1);
    stale.operationSource = "abandoned-tab";
    stale.key = `${stale.key}:abandoned-tab`;
    stale.updatedAt = now - DESIGN_SAVE_OUTBOX_RETENTION_MS - 1;
    const fresh = fileEntry(2);
    fresh.updatedAt = now;
    await storage.putLatest(stale);
    await storage.putLatest(fresh);

    await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction: vi.fn().mockRejectedValue(new Error("offline")),
      storage,
    });

    const remaining = await storage.list("design-1", "user-1");
    expect(remaining).toHaveLength(1);
    expect(remaining[0]?.operationRevision).toBe(2);
  });

  it("never replays another signed-in user's queued changes", async () => {
    const storage = new MemoryOutboxStorage();
    await journalDesignSaveOutboxEntry(fileEntry(1), storage);
    const invokeAction = vi.fn();

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-2",
      invokeAction,
      storage,
    });

    expect(result).toEqual({
      saved: [],
      merged: [],
      alreadyApplied: [],
      deferred: [],
      failed: [],
      dropped: [],
      rebased: [],
    });
    expect(invokeAction).not.toHaveBeenCalled();
    expect(await storage.list("design-1", "user-1")).toHaveLength(1);
  });

  it("drops an unrecoverable save when the target file no longer exists", async () => {
    const storage = new MemoryOutboxStorage();
    await journalDesignSaveOutboxEntry(fileEntry(1), storage);
    const notFound = Object.assign(new Error("File not found: file-1"), {
      status: 404,
    });

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction: vi.fn().mockRejectedValue(notFound),
      storage,
    });

    expect(result.dropped).toHaveLength(1);
    expect(result.failed).toEqual([]);
    expect(await storage.list("design-1", "user-1")).toEqual([]);
  });

  it("rebases (not drops) a server version conflict so it is never shown as a deleted file", async () => {
    const storage = new MemoryOutboxStorage();
    await journalDesignSaveOutboxEntry(fileEntry(1), storage);
    const conflict = Object.assign(
      new Error("File changed since it was read. Re-read the file and retry."),
      { status: 409 },
    );

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction: vi.fn().mockRejectedValue(conflict),
      storage,
    });

    expect(result.rebased).toHaveLength(1);
    expect(result.dropped).toEqual([]);
    expect(result.failed).toEqual([]);
    expect(await storage.list("design-1", "user-1")).toEqual([]);
  });

  it("retries (never drops) a bare 404 that does not name a missing file", async () => {
    const storage = new MemoryOutboxStorage();
    await journalDesignSaveOutboxEntry(fileEntry(1), storage);
    const routeMiss = Object.assign(new Error("Not Found"), { status: 404 });

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction: vi.fn().mockRejectedValue(routeMiss),
      storage,
    });

    expect(result.dropped).toEqual([]);
    expect(result.failed).toHaveLength(1);
    expect(await storage.list("design-1", "user-1")).toHaveLength(1);
  });

  it("attaches a base only when it is the exact text the edit was made from", () => {
    const entry = queuedEdit();

    expect(withVerifiedBaseContent(entry, BASE).baseContent).toBe(BASE);
    expect(withVerifiedBaseContent(entry, THEIRS)).not.toHaveProperty(
      "baseContent",
    );
    expect(withVerifiedBaseContent(entry, undefined)).not.toHaveProperty(
      "baseContent",
    );
    expect(
      withVerifiedBaseContent({ ...entry, actionName: "update-design" }, BASE),
    ).not.toHaveProperty("baseContent");
    expect(
      withVerifiedBaseContent(
        { ...entry, payload: { ...entry.payload, identityOnly: true } },
        BASE,
      ),
    ).not.toHaveProperty("baseContent");
  });

  it("merges a queued edit into a file that moved on instead of dropping it", async () => {
    const storage = new MemoryOutboxStorage();
    const entry = { ...queuedEdit(), baseContent: BASE };
    await journalDesignSaveOutboxEntry(entry, storage);
    const merged = mergeQueuedEdit({ base: BASE, mine: MINE, theirs: THEIRS });
    if (merged === null)
      throw new Error("the fixture edits must merge cleanly");
    const readLiveFileContent = vi.fn().mockResolvedValue(THEIRS);
    const invokeAction = vi
      .fn()
      .mockRejectedValueOnce(liveConflict())
      .mockResolvedValueOnce({
        updated: true,
        versionHash: sourceContentHash(merged),
      });

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction,
      storage,
      merge: { readLiveFileContent, mergeContent: mergeQueuedEdit },
    });

    expect(result.merged).toHaveLength(1);
    expect(result.saved).toEqual([]);
    expect(result.rebased).toEqual([]);
    expect(result.failed).toEqual([]);
    expect(result.dropped).toEqual([]);
    expect(invokeAction).toHaveBeenCalledTimes(2);
    expect(invokeAction.mock.calls[1]?.[1]).toMatchObject({
      content: merged,
      expectedVersionHash: sourceContentHash(THEIRS),
      operationSource: "editor-session-1",
      operationRevision: 1,
    });
    expect(readLiveFileContent).toHaveBeenCalledWith("file-1");
    expect(await storage.list("design-1", "user-1")).toEqual([]);
  });

  it("rebases an overlapping edit loudly instead of merging it", async () => {
    const storage = new MemoryOutboxStorage();
    await journalDesignSaveOutboxEntry(
      { ...queuedEdit(), baseContent: BASE },
      storage,
    );
    expect(
      mergeQueuedEdit({ base: BASE, mine: MINE, theirs: OVERLAPPING_THEIRS }),
    ).toBeNull();
    const invokeAction = vi.fn().mockRejectedValue(liveConflict());

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction,
      storage,
      merge: {
        readLiveFileContent: vi.fn().mockResolvedValue(OVERLAPPING_THEIRS),
        mergeContent: mergeQueuedEdit,
      },
    });

    expect(result.rebased).toHaveLength(1);
    expect(result.merged).toEqual([]);
    expect(await storage.list("design-1", "user-1")).toEqual([]);
    expect(invokeAction).toHaveBeenCalledTimes(1);
  });

  it("rebases a conflicted edit without a known base and never reads the live file", async () => {
    const storage = new MemoryOutboxStorage();
    await journalDesignSaveOutboxEntry(queuedEdit(), storage);
    const readLiveFileContent = vi.fn().mockResolvedValue(THEIRS);

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction: vi.fn().mockRejectedValue(liveConflict()),
      storage,
      merge: { readLiveFileContent, mergeContent: mergeQueuedEdit },
    });

    expect(result.rebased).toHaveLength(1);
    expect(readLiveFileContent).not.toHaveBeenCalled();
    expect(await storage.list("design-1", "user-1")).toEqual([]);
  });

  it("bounds merge attempts and keeps the edit queued when the file keeps moving", async () => {
    const storage = new MemoryOutboxStorage();
    await journalDesignSaveOutboxEntry(
      { ...queuedEdit(), baseContent: BASE },
      storage,
    );
    let reads = 0;
    const invokeAction = vi.fn().mockRejectedValue(liveConflict());

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction,
      storage,
      merge: {
        readLiveFileContent: vi.fn(
          async () => `${THEIRS}<!-- ${(reads += 1)} -->`,
        ),
        mergeContent: vi.fn(({ mine }) => `${mine}x`),
      },
    });

    expect(invokeAction).toHaveBeenCalledTimes(4);
    expect(result.failed).toHaveLength(1);
    expect(isConflictSaveError(result.failed[0]?.error)).toBe(false);
    expect(result.rebased).toEqual([]);
    expect(result.merged).toEqual([]);
    expect(await storage.list("design-1", "user-1")).toHaveLength(1);
  });

  it("drops the edit when the file is deleted while the live file is read for the merge", async () => {
    const storage = new MemoryOutboxStorage();
    await journalDesignSaveOutboxEntry(
      { ...queuedEdit(), baseContent: BASE },
      storage,
    );
    const deleted = Object.assign(
      new Error('Source file id "file-1" not found.'),
      {
        status: 404,
        errorCode: "source_file_not_found",
      },
    );

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction: vi.fn().mockRejectedValue(liveConflict()),
      storage,
      merge: {
        readLiveFileContent: vi.fn().mockRejectedValue(deleted),
        mergeContent: mergeQueuedEdit,
      },
    });

    expect(result.dropped).toHaveLength(1);
    expect(result.failed).toEqual([]);
    expect(result.rebased).toEqual([]);
    expect(await storage.list("design-1", "user-1")).toEqual([]);
  });

  it("drops a copy the server reports as already applied, without merging or warning", async () => {
    const storage = new MemoryOutboxStorage();
    const entry = { ...queuedEdit(), baseContent: BASE };
    await journalDesignSaveOutboxEntry(entry, storage);
    const readLiveFileContent = vi.fn().mockResolvedValue(THEIRS);
    const invokeAction = vi.fn().mockResolvedValue({
      updated: true,
      skippedStaleOperation: true,
      operationAlreadyApplied: true,
      versionHash: sourceContentHash(THEIRS),
    });

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction,
      storage,
      merge: { readLiveFileContent, mergeContent: mergeQueuedEdit },
    });

    expect(result.alreadyApplied).toEqual([entry]);
    expect(result.saved).toEqual([]);
    expect(result.merged).toEqual([]);
    expect(result.failed).toEqual([]);
    expect(result.rebased).toEqual([]);
    expect(result.dropped).toEqual([]);
    expect(invokeAction).toHaveBeenCalledTimes(1);
    expect(readLiveFileContent).not.toHaveBeenCalled();
    expect(await storage.list("design-1", "user-1")).toEqual([]);
  });

  it("does not trust an already-applied flag on a response that did not confirm the save", async () => {
    const storage = new MemoryOutboxStorage();
    await journalDesignSaveOutboxEntry(
      { ...queuedEdit(), baseContent: BASE },
      storage,
    );

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction: vi
        .fn()
        .mockResolvedValue({ operationAlreadyApplied: true }),
      storage,
    });

    expect(result.alreadyApplied).toEqual([]);
    expect(result.failed).toHaveLength(1);
    expect(await storage.list("design-1", "user-1")).toHaveLength(1);
  });

  it("does not merge a save the server skipped as already applied", async () => {
    const storage = new MemoryOutboxStorage();
    await journalDesignSaveOutboxEntry(
      { ...queuedEdit(), baseContent: BASE },
      storage,
    );
    const readLiveFileContent = vi.fn().mockResolvedValue(THEIRS);

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction: vi.fn().mockResolvedValue({
        updated: true,
        skippedStaleOperation: true,
        versionHash: sourceContentHash(THEIRS),
      }),
      storage,
      merge: { readLiveFileContent, mergeContent: mergeQueuedEdit },
    });

    expect(result.failed).toHaveLength(1);
    expect(result.merged).toEqual([]);
    expect(readLiveFileContent).not.toHaveBeenCalled();
    expect(await storage.list("design-1", "user-1")).toHaveLength(1);
  });

  it("keeps the edit when the live file cannot be read for the merge", async () => {
    const storage = new MemoryOutboxStorage();
    await journalDesignSaveOutboxEntry(
      { ...queuedEdit(), baseContent: BASE },
      storage,
    );

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction: vi.fn().mockRejectedValue(liveConflict()),
      storage,
      merge: {
        readLiveFileContent: vi
          .fn()
          .mockRejectedValue(new Error("Failed to fetch")),
        mergeContent: mergeQueuedEdit,
      },
    });

    expect(result.failed).toHaveLength(1);
    expect((result.failed[0]?.error as Error).message).toBe("Failed to fetch");
    expect(result.rebased).toEqual([]);
    expect(await storage.list("design-1", "user-1")).toHaveLength(1);
  });

  it("reads a conflict from the shared client's wrapped failure", () => {
    const wrapped = Object.assign(
      new Error("Something went wrong. Try again."),
      {
        name: "ActionError",
        code: "request_failed",
        status: 409,
        cause: new Error(
          "Action update-file failed: File changed since it was read. Re-read the file and retry.",
        ),
      },
    );
    expect(isConflictSaveError(wrapped)).toBe(true);
    expect(
      isConflictSaveError(
        Object.assign(new Error("Something went wrong. Try again."), {
          name: "ActionError",
          code: "request_failed",
          status: 500,
        }),
      ),
    ).toBe(false);
  });

  it("never reads a typed non-conflict error by its wording", () => {
    for (const errorCode of [
      "design_data_conflict",
      "filename_taken",
      "content_patch_mismatch",
      "some_future_code",
    ]) {
      expect(
        isConflictSaveError({
          status: 409,
          errorCode,
          message:
            "File changed since it was read. Re-read the file and retry.",
        }),
        errorCode,
      ).toBe(false);
    }
  });

  it("classifies conflicts by typed code first and by wording only when no code is present", () => {
    expect(
      isConflictSaveError({
        status: 409,
        errorCode: "source_version_unverifiable",
        message:
          "Could not verify a source file's live version. Re-read the file and retry.",
      }),
    ).toBe(false);
    expect(
      isConflictSaveError({
        errorCode: "source_version_conflict",
        message: "anything",
      }),
    ).toBe(true);
    expect(
      isConflictSaveError({
        message: "File changed since it was read. Re-read the file and retry.",
      }),
    ).toBe(true);
    expect(
      isConflictSaveError({
        code: "client_build_mismatch",
        message: "File changed since it was read",
      }),
    ).toBe(false);
    expect(isConflictSaveError(new Error("boom"))).toBe(false);
  });

  it("keeps an unverifiable live version in the outbox instead of rebasing it", async () => {
    const storage = new MemoryOutboxStorage();
    await journalDesignSaveOutboxEntry(
      { ...queuedEdit(), baseContent: BASE },
      storage,
    );
    const readLiveFileContent = vi.fn().mockResolvedValue(THEIRS);
    const unverifiable = Object.assign(
      new Error(
        "Could not verify a source file's live version. Re-read the design and retry.",
      ),
      { status: 409, errorCode: "source_version_unverifiable" },
    );

    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction: vi.fn().mockRejectedValue(unverifiable),
      storage,
      merge: { readLiveFileContent, mergeContent: mergeQueuedEdit },
    });

    expect(result.failed).toHaveLength(1);
    expect(result.rebased).toEqual([]);
    expect(readLiveFileContent).not.toHaveBeenCalled();
    expect(await storage.list("design-1", "user-1")).toHaveLength(1);
  });
});

describe("copies another open tab is still sending", () => {
  async function drainWith(options: {
    own?: string;
    live: ReadonlySet<string> | null | Error;
    sources: string[];
  }) {
    const storage = new MemoryOutboxStorage();
    for (const [index, source] of options.sources.entries()) {
      const entry = fileEntry(1, `content ${index}`);
      await journalDesignSaveOutboxEntry(
        {
          ...entry,
          key: `key-${index}`,
          resourceId: `file-${index}`,
          operationSource: source,
          payload: { ...entry.payload, operationSource: source },
        },
        storage,
      );
    }
    const invokeAction = vi.fn().mockResolvedValue({
      updated: true,
      versionHash: undefined,
    });
    const listLiveWriters = vi.fn(async () => {
      if (options.live instanceof Error) throw options.live;
      return options.live;
    });
    const result = await drainDesignSaveOutbox({
      designId: "design-1",
      actorScope: "user-1",
      invokeAction,
      storage,
      ...(options.own === undefined ? {} : { ownOperationSource: options.own }),
      listLiveWriters,
    });
    return { result, invokeAction, listLiveWriters, storage };
  }

  it("leaves a copy whose editor is open in another tab, and replays the rest", async () => {
    const { result, invokeAction, storage } = await drainWith({
      own: "tab-a:save:1",
      live: new Set(["tab-a:save:1", "tab-b:save:1"]),
      sources: ["tab-b:save:1", "tab-a:save:1", "tab-c:save:1"],
    });

    expect(invokeAction).toHaveBeenCalledTimes(2);
    expect(
      invokeAction.mock.calls.map(([, payload]) => payload.operationSource),
    ).toEqual(["tab-a:save:1", "tab-c:save:1"]);
    expect(result.saved).toHaveLength(2);
    expect(result.failed).toEqual([]);
    expect(result.deferred.map((entry) => entry.operationSource)).toEqual([
      "tab-b:save:1",
    ]);
    expect(await storage.list("design-1", "user-1")).toHaveLength(1);
  });

  it("replays this editor's own copies even though its lock is held", async () => {
    const { invokeAction } = await drainWith({
      own: "tab-a:save:1",
      live: new Set(["tab-a:save:1"]),
      sources: ["tab-a:save:1"],
    });

    expect(invokeAction).toHaveBeenCalledTimes(1);
  });

  it("replays every copy when the browser cannot say which editors are open", async () => {
    const { invokeAction, result } = await drainWith({
      own: "tab-a:save:1",
      live: null,
      sources: ["tab-b:save:1", "tab-c:save:1"],
    });

    expect(invokeAction).toHaveBeenCalledTimes(2);
    expect(result.deferred).toEqual([]);
  });

  it("replays every copy when no own session is given", async () => {
    const { invokeAction, listLiveWriters } = await drainWith({
      live: new Set(["tab-b:save:1"]),
      sources: ["tab-b:save:1"],
    });

    expect(invokeAction).toHaveBeenCalledTimes(1);
    expect(listLiveWriters).not.toHaveBeenCalled();
  });

  it("asks which editors are open again for each copy", async () => {
    const { listLiveWriters } = await drainWith({
      own: "tab-a:save:1",
      live: new Set(),
      sources: ["tab-b:save:1", "tab-c:save:1", "tab-d:save:1"],
    });

    expect(listLiveWriters).toHaveBeenCalledTimes(3);
  });
});

describe("which queued saves are stuck", () => {
  function entryFor(resourceId: string, operationSource: string) {
    const entry = fileEntry(1, `content of ${resourceId}`);
    return {
      ...entry,
      key: `key-${resourceId}`,
      resourceId,
      operationSource,
      payload: { ...entry.payload, id: resourceId, operationSource },
    };
  }
  const own = "tab-a:save:1";

  it("counts a queued save that nothing is sending", () => {
    const stuck = stuckDesignSaveOutboxEntries([entryFor("file-1", own)], {
      ownOperationSource: own,
      liveWriterSources: new Set([own]),
      sendingResourceIds: new Set(),
    });

    expect(stuck.map((entry) => entry.resourceId)).toEqual(["file-1"]);
  });

  it("does not count a save a live save in this tab is still sending", () => {
    const stuck = stuckDesignSaveOutboxEntries(
      [entryFor("file-1", own), entryFor("file-2", own)],
      {
        ownOperationSource: own,
        liveWriterSources: new Set([own]),
        sendingResourceIds: new Set(["file-1"]),
      },
    );

    expect(stuck.map((entry) => entry.resourceId)).toEqual(["file-2"]);
  });

  it("does not count another open tab's saves, but counts a closed tab's", () => {
    const stuck = stuckDesignSaveOutboxEntries(
      [entryFor("file-1", "tab-b:save:1"), entryFor("file-2", "tab-c:save:1")],
      {
        ownOperationSource: own,
        liveWriterSources: new Set([own, "tab-b:save:1"]),
        sendingResourceIds: new Set(),
      },
    );

    expect(stuck.map((entry) => entry.resourceId)).toEqual(["file-2"]);
  });

  it("counts every unsent save when the browser cannot say which editors are open", () => {
    const stuck = stuckDesignSaveOutboxEntries(
      [entryFor("file-1", "tab-b:save:1"), entryFor("file-2", "tab-c:save:1")],
      {
        ownOperationSource: own,
        liveWriterSources: null,
        sendingResourceIds: new Set(),
      },
    );

    expect(stuck).toHaveLength(2);
  });

  it("is empty once the last queued save is acknowledged", async () => {
    const storage = new MemoryOutboxStorage();
    const entry = entryFor("file-1", own);
    await journalDesignSaveOutboxEntry(entry, storage);
    const options = {
      ownOperationSource: own,
      liveWriterSources: null,
      sendingResourceIds: new Set<string>(),
    };
    expect(
      stuckDesignSaveOutboxEntries(
        await listDesignSaveOutboxEntries("design-1", "user-1", storage),
        options,
      ),
    ).toHaveLength(1);

    await acknowledgeDesignSaveOutboxEntry(entry, storage);

    expect(
      stuckDesignSaveOutboxEntries(
        await listDesignSaveOutboxEntries("design-1", "user-1", storage),
        options,
      ),
    ).toEqual([]);
  });
});

describe("reconcileRejectedRestoreClaimOutboxEntryResult at board scale", () => {
  it("reconciles a dense board's claims without scanning the rejected list per claim", () => {
    const count = 3000;
    const claims = Array.from({ length: count }, (_, i) => ({
      targetFileId: `screen-${i}`,
    }));
    const dataOperations = claims.map((claim, i) => ({
      op: "set",
      path: ["screenMetadata", claim.targetFileId, "connectionId"],
      value: `connection-${i}`,
    }));
    const entry = {
      payload: { restoreClaims: claims, dataOperations },
      updatedAt: 1,
    } as unknown as Parameters<
      typeof reconcileRejectedRestoreClaimOutboxEntryResult
    >[0];
    const rejected = claims.slice(0, count / 2).map((c) => c.targetFileId);

    const includes = vi.spyOn(Array.prototype, "includes");
    let result: ReturnType<
      typeof reconcileRejectedRestoreClaimOutboxEntryResult
    >;
    let largestScan = 0;
    try {
      result = reconcileRejectedRestoreClaimOutboxEntryResult(entry, rejected);
      for (const ctx of includes.mock.contexts) {
        largestScan = Math.max(largestScan, (ctx as unknown[]).length);
      }
    } finally {
      includes.mockRestore();
    }

    expect(largestScan).toBeLessThan(100);
    expect(result).toMatchObject({ kind: "updated" });
    if (result?.kind !== "updated") throw new Error("expected an update");
    expect(result.entry.payload.restoreClaims).toEqual(claims.slice(count / 2));
  });
});

it("binds legacy file entries to the current owner and keeps an existing binding on replay", async () => {
  const storage = new MemoryOutboxStorage();
  const legacy = fileEntry(1);
  await storage.putLatest(legacy);
  const invokeAction = vi
    .fn()
    .mockRejectedValue(
      Object.assign(new Error("Account changed"), { status: 412 }),
    );
  const drain = () =>
    drainDesignSaveOutbox({
      designId: legacy.designId,
      actorScope: legacy.actorScope,
      storage,
      invokeAction,
      expectedActorEmail: "owner@example.test",
    });
  expect((await drain()).failed).toHaveLength(1);
  expect(invokeAction).toHaveBeenLastCalledWith("update-file", {
    ...legacy.payload,
    expectedActorEmail: "owner@example.test",
  });
  const bound = fileEntry(2);
  bound.payload.expectedActorEmail = null;
  await storage.putLatest(bound);
  expect((await drain()).failed).toHaveLength(1);
  expect(invokeAction).toHaveBeenLastCalledWith("update-file", bound.payload);
  expect(await storage.list(legacy.designId, legacy.actorScope)).toEqual([
    bound,
  ]);
});
