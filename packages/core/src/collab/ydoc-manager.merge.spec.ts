import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";

interface Row {
  yjs_state: string;
  text_snapshot: string;
  version: number;
}

const store = vi.hoisted(() => ({
  rows: new Map<
    string,
    { yjs_state: string; text_snapshot: string; version: number }
  >(),
  onStateRead: null as null | (() => void),
  statements: [] as { text: string; transaction: number | null }[],
  transactions: 0,
  callerTransaction: false,
  enclosingTransaction: false,
  loadGate: null as null | Promise<void>,
  lockTimesOut: false,
}));

const emitMock = vi.hoisted(() => ({ fn: vi.fn() }));

function b64(arr: Uint8Array): string {
  return Buffer.from(arr).toString("base64");
}
function fromB64(s: string): Uint8Array {
  return new Uint8Array(Buffer.from(s, "base64"));
}

vi.mock("../db/client.js", async () => {
  const { storeLedgerResult } =
    await import("../db/store-ledger.test-helpers.js");
  return {
    dbOpTimeoutMs: () => 8_000,
    getEnclosingTransactionDbExec: () =>
      store.enclosingTransaction
        ? { execute: async () => ({ rows: [] }) }
        : undefined,
    insideDbTransactionCallback: () => store.callerTransaction,
    getDbExec: () => {
      const run = async (
        query: string | { sql: string; args?: unknown[] },
        transaction: number | null,
      ) => {
        const sql = typeof query === "string" ? query : query.sql;
        store.statements.push({ text: sql, transaction });
        const args = typeof query === "string" ? [] : (query.args ?? []);
        const ledger = storeLedgerResult(sql);
        if (ledger) return ledger;

        if (/^\s*CREATE TABLE/i.test(sql) || /^\s*ALTER TABLE/i.test(sql)) {
          return { rows: [], rowsAffected: 0 };
        }
        if (/^\s*SELECT set_config\('lock_timeout'/i.test(sql)) {
          return { rows: [], rowsAffected: 0 };
        }
        if (store.lockTimesOut && /\bFOR UPDATE\b/i.test(sql)) {
          throw Object.assign(
            new Error("canceling statement due to lock timeout"),
            { code: "55P03" },
          );
        }
        if (/^\s*SELECT yjs_state, version FROM _collab_docs/i.test(sql)) {
          if (store.loadGate) await store.loadGate;
          const row = store.rows.get(String(args[0]));
          const result = { rows: row ? [{ ...row }] : [], rowsAffected: 0 };
          const hook = store.onStateRead;
          store.onStateRead = null;
          hook?.();
          return result;
        }
        if (/^\s*SELECT version FROM _collab_docs/i.test(sql)) {
          const row = store.rows.get(String(args[0]));
          return {
            rows: row ? [{ version: row.version }] : [],
            rowsAffected: 0,
          };
        }
        if (/^\s*SELECT 1 FROM _collab_docs/i.test(sql)) {
          const row = store.rows.get(String(args[0]));
          return { rows: row ? [{ "1": 1 }] : [], rowsAffected: 0 };
        }
        if (/^\s*UPDATE _collab_docs\b/i.test(sql)) {
          const hasVersionGuard = /\bAND version = \?/i.test(sql);
          const docId = String(args[2]);
          const row = store.rows.get(docId);
          if (!row) return { rows: [], rowsAffected: 0 };
          if (hasVersionGuard && row.version !== Number(args[3])) {
            return { rows: [], rowsAffected: 0 };
          }
          store.rows.set(docId, {
            yjs_state: String(args[0]),
            text_snapshot: String(args[1]),
            version: row.version + 1,
          });
          return { rows: [], rowsAffected: 1 };
        }
        if (/^\s*INSERT INTO _collab_docs/i.test(sql)) {
          const docId = String(args[0]);
          if (store.rows.has(docId)) return { rows: [], rowsAffected: 0 };
          store.rows.set(docId, {
            yjs_state: String(args[1]),
            text_snapshot: String(args[2]),
            version: 0,
          });
          return { rows: [], rowsAffected: 1 };
        }
        if (/^\s*DELETE FROM _collab_docs/i.test(sql)) {
          store.rows.delete(String(args[0]));
          return { rows: [], rowsAffected: 1 };
        }
        throw new Error(`Unexpected SQL: ${sql}`);
      };
      type Query = string | { sql: string; args?: unknown[] };
      const execute = (query: Query) => run(query, null);
      const transaction = async <T>(
        fn: (tx: { execute: typeof execute }) => Promise<T>,
      ): Promise<T> => {
        store.transactions += 1;
        const id = store.transactions;
        return fn({ execute: (query: Query) => run(query, id) });
      };
      return { execute, transaction };
    },
  };
});

vi.mock("../db/ddl-guard.js", () => ({
  ensureColumnExists: vi.fn().mockResolvedValue(undefined),
  ensureTableExists: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./emitter.js", () => ({
  emitCollabUpdate: (...args: unknown[]) => emitMock.fn(...args),
}));

let manager: typeof import("./ydoc-manager.js");

function storedText(docId: string, field = "content"): string {
  const row = store.rows.get(docId);
  if (!row) return "";
  const doc = new Y.Doc();
  Y.applyUpdate(doc, fromB64(row.yjs_state));
  return doc.getText(field).toString();
}

function storedRow(docId: string): Row {
  const row = store.rows.get(docId);
  if (!row) throw new Error(`No stored row for ${docId}`);
  return row;
}

beforeEach(async () => {
  vi.resetModules();
  store.rows.clear();
  store.onStateRead = null;
  store.statements.length = 0;
  store.transactions = 0;
  store.callerTransaction = false;
  store.enclosingTransaction = false;
  store.loadGate = null;
  store.lockTimesOut = false;
  emitMock.fn.mockReset();
  manager = await import("./ydoc-manager.js");
});

afterEach(() => {
  store.rows.clear();
});

describe("ydoc-manager multi-client merge", () => {
  it("merges two concurrent client inserts with no lost update", async () => {
    const docId = "plan_p1:block_a";
    const docA = new Y.Doc();
    docA.getText("content").insert(0, "AAA");
    const updA = Y.encodeStateAsUpdate(docA);

    const docB = new Y.Doc();
    docB.getText("content").insert(0, "BBB");
    const updB = Y.encodeStateAsUpdate(docB);

    await manager.applyUpdate(docId, updA, "tabA");
    await manager.applyUpdate(docId, updB, "tabB");

    const merged = storedText(docId);
    expect(merged).toContain("AAA");
    expect(merged).toContain("BBB");
    expect(merged.length).toBe(6);
  });

  it("is idempotent under a replayed update (no duplication)", async () => {
    const docId = "plan_p2:block_a";
    const docA = new Y.Doc();
    docA.getText("content").insert(0, "Hello");
    const updA = Y.encodeStateAsUpdate(docA);

    await manager.applyUpdate(docId, updA, "tabA");
    const once = storedText(docId);
    await manager.applyUpdate(docId, updA, "tabA");
    await manager.applyUpdate(docId, updA, "tabA");

    expect(storedText(docId)).toBe(once);
    expect(storedText(docId)).toBe("Hello");
  });

  it("handles an out-of-order / stale-base update without losing newer content", async () => {
    const docId = "plan_p3:block_a";
    const docA = new Y.Doc();
    docA.getText("content").insert(0, "v1");
    await manager.applyUpdate(docId, Y.encodeStateAsUpdate(docA), "tabA");

    const docB = new Y.Doc();
    docB.getText("content").insert(0, "v2-");
    const staleUpdB = Y.encodeStateAsUpdate(docB);

    docA.getText("content").insert(2, "!");
    const newerUpdA = Y.encodeStateAsUpdate(docA);

    await manager.applyUpdate(docId, newerUpdA, "tabA");
    await manager.applyUpdate(docId, staleUpdB, "tabB");

    const merged = storedText(docId);
    expect(merged).toContain("v1");
    expect(merged).toContain("!");
    expect(merged).toContain("v2-");
  });

  it("survives interleaved concurrent applyUpdate calls (Promise.all) without lost updates", async () => {
    const docId = "plan_p4:block_a";
    const updates: Uint8Array[] = [];
    for (let i = 0; i < 8; i++) {
      const d = new Y.Doc();
      d.getText("content").insert(0, `X${i}`);
      updates.push(Y.encodeStateAsUpdate(d));
    }
    // Fire them all "at once" — withDocWriteLock must serialize so every insert
    // survives (no read-modify-write race that drops one).
    await Promise.all(
      updates.map((u, i) => manager.applyUpdate(docId, u, `tab${i}`)),
    );

    const merged = storedText(docId);
    for (let i = 0; i < 8; i++) {
      expect(merged).toContain(`X${i}`);
    }
  });

  it("recovers persisted state across a cache eviction (durability)", async () => {
    const docId = "plan_p5:block_a";
    const docA = new Y.Doc();
    docA.getText("content").insert(0, "persisted");
    await manager.applyUpdate(docId, Y.encodeStateAsUpdate(docA), "tabA");

    manager.releaseDoc(docId);

    const docB = new Y.Doc();
    docB.getText("content").insert(0, " more");
    await manager.applyUpdate(docId, Y.encodeStateAsUpdate(docB), "tabB");

    const merged = storedText(docId);
    expect(merged).toContain("persisted");
    expect(merged).toContain("more");
  });
});

describe("ydoc-manager applyText (agent full-text path)", () => {
  it("emits exactly once for a real change and returns the new text", async () => {
    const docId = "plan_t1:block_a";
    const result = await manager.applyText(
      docId,
      "agent wrote this",
      "content",
      "agent",
    );
    expect(result).toBe("agent wrote this");
    expect(emitMock.fn).toHaveBeenCalledTimes(1);
    expect(emitMock.fn).toHaveBeenCalledWith(
      docId,
      expect.any(String),
      "agent",
    );
  });

  it("does NOT emit when applyText produces no change (no-op)", async () => {
    const docId = "plan_t2:block_a";
    await manager.applyText(docId, "same", "content", "agent");
    emitMock.fn.mockReset();
    const result = await manager.applyText(docId, "same", "content", "agent");
    expect(result).toBe("same");
    expect(emitMock.fn).not.toHaveBeenCalled();
  });

  it("computes a minimal diff so concurrent edits merge (agent edit + earlier client text)", async () => {
    const docId = "plan_t3:block_a";
    const docA = new Y.Doc();
    docA.getText("content").insert(0, "The quick fox");
    await manager.applyUpdate(docId, Y.encodeStateAsUpdate(docA), "tabA");

    const out = await manager.applyText(
      docId,
      "The quick brown fox",
      "content",
      "agent",
    );
    expect(out).toBe("The quick brown fox");
    expect(storedText(docId)).toBe("The quick brown fox");
  });

  it("does not publish a cold-loaded doc a peer already moved past", async () => {
    const docId = "design_cold:screen_a";
    await manager.applyText(docId, "v1", "content", "seed");
    manager.releaseDoc(docId);

    const durable = store.rows.get(docId)!;
    store.onStateRead = () => {
      const peer = new Y.Doc();
      Y.applyUpdate(peer, fromB64(durable.yjs_state));
      peer.transact(() => {
        const text = peer.getText("content");
        text.delete(0, text.length);
        text.insert(0, "v2-from-peer");
      }, "peer");
      store.rows.set(docId, {
        yjs_state: b64(Y.encodeStateAsUpdate(peer)),
        text_snapshot: "v2-from-peer",
        version: durable.version + 1,
      });
    };

    expect(await manager.getText(docId, "content")).toBe("v2-from-peer");
  });

  it("serves another process's newer durable text from an already-cached doc", async () => {
    const docId = "design_t3b:screen_a";
    await manager.applyText(docId, "base", "content", "seed");
    expect(await manager.getText(docId)).toBe("base");

    const durable = store.rows.get(docId)!;
    const remoteDoc = new Y.Doc();
    Y.applyUpdate(remoteDoc, fromB64(durable.yjs_state));
    remoteDoc.transact(() => {
      const text = remoteDoc.getText("content");
      text.delete(0, text.length);
      text.insert(0, "human");
    }, "remote");
    store.rows.set(docId, {
      yjs_state: b64(Y.encodeStateAsUpdate(remoteDoc)),
      text_snapshot: "human",
      version: durable.version + 1,
    });

    expect(await manager.getText(docId)).toBe("human");
  });

  it("rejects a full-text write whose base a peer process already moved past", async () => {
    const docId = "design_t4:screen_a";
    await manager.applyText(docId, "base", "content", "seed");
    emitMock.fn.mockReset();

    const durableBefore = store.rows.get(docId)!;
    const remoteDoc = new Y.Doc();
    Y.applyUpdate(remoteDoc, fromB64(durableBefore.yjs_state));
    remoteDoc.transact(() => {
      const text = remoteDoc.getText("content");
      text.delete(0, text.length);
      text.insert(0, "human");
    }, "remote");
    const remoteDurable = {
      yjs_state: b64(Y.encodeStateAsUpdate(remoteDoc)),
      text_snapshot: "human",
      version: durableBefore.version + 1,
    };
    store.rows.set(docId, remoteDurable);

    await expect(
      manager.applyText(docId, "agent", "content", "agent", {
        validateBase: (base) => {
          if (base !== "base") throw new Error("stale base");
        },
      }),
      // Rejected either by the caller's own base check or by the pinned
      // version failing the CAS — the write path no longer pre-merges the
      // peer, so which guard fires depends on ordering. Both are the conflict.
    ).rejects.toThrow(/stale base|moved from version|kept changing/);

    expect(store.rows.get(docId)).toEqual(remoteDurable);
    expect(storedText(docId)).toBe("human");
    expect(emitMock.fn).not.toHaveBeenCalled();
    expect(await manager.getText(docId)).toBe("human");
  });

  it("refuses a whole-text write whose base a peer changed during the write", async () => {
    const docId = "design_t5:screen_a";
    await manager.applyText(docId, "The quick fox", "content", "seed");
    emitMock.fn.mockReset();

    const durableBefore = store.rows.get(docId)!;

    store.onStateRead = () => {
      const remoteDoc = new Y.Doc();
      Y.applyUpdate(remoteDoc, fromB64(durableBefore.yjs_state));
      remoteDoc.transact(() => {
        const text = remoteDoc.getText("content");
        text.delete(0, text.length);
        text.insert(0, "human wrote this instead");
      }, "remote");
      store.rows.set(docId, {
        yjs_state: b64(Y.encodeStateAsUpdate(remoteDoc)),
        text_snapshot: "human wrote this instead",
        version: durableBefore.version + 1,
      });
    };

    await expect(
      manager.applyText(docId, "The quick brown fox", "content", "agent", {
        validateBase: (base) => {
          if (base !== "The quick fox") throw new Error("stale base");
        },
        validateSnapshot: (snapshot) => {
          if (snapshot !== "The quick brown fox") {
            throw new Error("invalid concurrent merge");
          }
        },
      }),
    ).rejects.toThrow(/stale base/);

    expect(storedText(docId)).toBe("human wrote this instead");
    expect(emitMock.fn).not.toHaveBeenCalled();
    expect(await manager.getText(docId)).toBe("human wrote this instead");
  });

  it("stores exactly the requested text when a peer replaces it between load and save", async () => {
    const docId = "design_t6:screen_a";
    await manager.applyText(docId, "base", "content", "seed");

    store.onStateRead = () => {
      const row = storedRow(docId);
      const peer = new Y.Doc();
      Y.applyUpdate(peer, fromB64(row.yjs_state));
      const text = peer.getText("content");
      text.delete(0, text.length);
      text.insert(0, "BBB");
      store.rows.set(docId, {
        yjs_state: b64(Y.encodeStateAsUpdate(peer)),
        text_snapshot: "BBB",
        version: row.version + 1,
      });
    };

    await expect(
      manager.applyText(docId, "AAA", "content", "agent"),
    ).resolves.toBe("AAA");
    expect(storedText(docId)).toBe("AAA");
    expect(storedRow(docId).text_snapshot).toBe("AAA");
  });
});

describe("ydoc-manager server writes", () => {
  it("keeps an editor in step with SQL after a sent write is rolled back", async () => {
    const docId = "plan_c1:block_a";
    await manager.applyText(docId, "base", "content", "seed");
    const beforeRollback = storedRow(docId);
    const editor = new Y.Doc();
    Y.applyUpdate(editor, fromB64(beforeRollback.yjs_state));
    const applyEmitted = () => {
      const update: unknown = emitMock.fn.mock.calls.at(-1)?.[1];
      if (typeof update !== "string") throw new Error("Nothing was emitted");
      Y.applyUpdate(editor, fromB64(update));
    };

    await manager.applyText(docId, "base AAA", "content", "agent");
    applyEmitted();
    store.rows.set(docId, beforeRollback);
    await manager.applyText(docId, "base BBB", "content", "agent");
    applyEmitted();

    await manager.applyUpdate(docId, Y.encodeStateAsUpdate(editor), "editor");
    Y.applyUpdate(editor, fromB64(storedRow(docId).yjs_state));
    expect(editor.getText("content").toString()).toBe(storedText(docId));
  });
});

describe("ydoc-manager write locking", () => {
  it("holds the doc's row from load to save", async () => {
    const docId = "design_l1:screen_a";
    await manager.applyText(docId, "base", "content", "seed");
    store.statements.length = 0;

    await manager.applyText(docId, "base edited", "content", "agent");

    const kinds = [
      ["timeout", /^\s*SELECT set_config\('lock_timeout', \?, true\)/i],
      ["lock", /^\s*SELECT version FROM _collab_docs .*FOR UPDATE/i],
      ["load", /^\s*SELECT yjs_state/i],
      ["save", /^\s*UPDATE _collab_docs/i],
    ] as const;
    const steps = kinds.map(([name, pattern]) => {
      const index = store.statements.findIndex((s) => pattern.test(s.text));
      return { name, index, transaction: store.statements[index]?.transaction };
    });
    expect(steps.map((step) => step.index >= 0)).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect(steps.map((step) => step.index)).toEqual(
      [...steps.map((step) => step.index)].sort((a, b) => a - b),
    );
    const transactions = new Set(steps.map((step) => step.transaction));
    expect([...transactions]).toHaveLength(1);
    expect(transactions.has(null)).toBe(false);
  });

  it("reports a write that waited too long for the lock as busy", async () => {
    const docId = "design_l4:screen_a";
    await manager.applyText(docId, "base", "content", "seed");
    store.lockTimesOut = true;

    await expect(
      manager.applyText(docId, "base edited", "content", "agent"),
    ).rejects.toBeInstanceOf(manager.CollabWriteBusyError);
    expect(storedText(docId)).toBe("base");
  });
});

describe("ydoc-manager writes inside a caller's transaction", () => {
  it.each(["callerTransaction", "enclosingTransaction"] as const)(
    "refuses the write instead of sending an edit that may roll back (%s)",
    async (kind) => {
      const docId = `design_l2:${kind}`;
      await manager.applyText(docId, "base", "content", "seed");
      const before = storedRow(docId);
      emitMock.fn.mockReset();
      store[kind] = true;

      await expect(
        manager.applyText(docId, "base edited", "content", "agent"),
      ).rejects.toBeInstanceOf(manager.CollabWriteInTransactionError);

      expect(storedRow(docId)).toEqual(before);
      expect(emitMock.fn).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["applyText", () => manager.applyText("design_l5:a", "x", "content")],
    ["applyJson", () => manager.applyJson("design_l5:b", { a: 1 })],
    [
      "applyPatchOps",
      () =>
        manager.applyPatchOps("design_l5:c", [
          { op: "set", path: "a", value: 1 },
        ]),
    ],
    [
      "searchAndReplace",
      () => manager.searchAndReplace("design_l5:d", "a", "b"),
    ],
    [
      "applyUpdate",
      () => {
        const doc = new Y.Doc();
        doc.getText("content").insert(0, "x");
        return manager.applyUpdate("design_l5:e", Y.encodeStateAsUpdate(doc));
      },
    ],
  ] as const)(
    "%s refuses to write inside a caller's transaction",
    async (_name, write) => {
      store.callerTransaction = true;

      await expect(write()).rejects.toBeInstanceOf(
        manager.CollabWriteInTransactionError,
      );
      expect(store.rows.size).toBe(0);
    },
  );

  it("refuses before waiting behind another write to the doc", async () => {
    const docId = "design_l3:screen_a";
    await manager.applyText(docId, "base", "content", "seed");
    let openLoads!: () => void;
    store.loadGate = new Promise((resolve) => (openLoads = resolve));
    const first = manager.applyText(docId, "first", "content", "agent");
    const settle = async () => {
      for (let i = 0; i < 10; i += 1) {
        await new Promise((resolve) => setImmediate(resolve));
      }
    };
    await settle();

    store.callerTransaction = true;
    let outcome = "waiting";
    void manager.applyText(docId, "second", "content", "agent").then(
      () => (outcome = "saved"),
      (error: unknown) =>
        (outcome =
          error instanceof manager.CollabWriteInTransactionError
            ? "refused"
            : "failed"),
    );
    await settle();
    const seen = outcome;

    store.callerTransaction = false;
    openLoads();
    await first;
    expect(seen).toBe("refused");
  });
});

describe("ydoc-manager failed writes", () => {
  it("serves the stored doc, not an edit that could not be saved", async () => {
    const docId = "dash_f1";
    await manager.applyJson(docId, { title: "saved" });

    const bumpVersion = () => {
      const row = storedRow(docId);
      store.rows.set(docId, { ...row, version: row.version + 1 });
      store.onStateRead = bumpVersion;
    };
    store.onStateRead = bumpVersion;
    emitMock.fn.mockReset();
    await expect(
      manager.applyJson(docId, { title: "refused" }),
    ).rejects.toThrow(/kept changing/);
    store.onStateRead = null;

    expect(emitMock.fn).not.toHaveBeenCalled();
    expect(await manager.getJson(docId)).toEqual({ title: "saved" });
  });
});

describe("ydoc-manager searchAndReplace", () => {
  it("does not emit or change state when the text is not found", async () => {
    const docId = "plan_sr1:block_a";
    const seed = new Y.Doc();
    const frag = seed.getXmlFragment("default");
    const para = new Y.XmlElement("paragraph");
    const t = new Y.XmlText();
    t.insert(0, "hello world");
    para.insert(0, [t]);
    frag.insert(0, [para]);
    await manager.applyUpdate(docId, Y.encodeStateAsUpdate(seed), "seed");
    emitMock.fn.mockReset();

    const res = await manager.searchAndReplace(
      docId,
      "NOT-PRESENT",
      "x",
      "agent",
    );
    expect(res.found).toBe(false);
    expect(emitMock.fn).not.toHaveBeenCalled();
  });

  it("replaces a found term, emits once, and persists the change", async () => {
    const docId = "plan_sr2:block_a";
    const seed = new Y.Doc();
    const frag = seed.getXmlFragment("default");
    const para = new Y.XmlElement("paragraph");
    const t = new Y.XmlText();
    t.insert(0, "hello world");
    para.insert(0, [t]);
    frag.insert(0, [para]);
    await manager.applyUpdate(docId, Y.encodeStateAsUpdate(seed), "seed");
    emitMock.fn.mockReset();

    const res = await manager.searchAndReplace(
      docId,
      "world",
      "there",
      "agent",
    );
    expect(res.found).toBe(true);
    expect(emitMock.fn).toHaveBeenCalledTimes(1);

    const row = store.rows.get(docId)!;
    const check = new Y.Doc();
    Y.applyUpdate(check, fromB64(row.yjs_state));
    const checkFrag = check.getXmlFragment("default");
    expect(checkFrag.toString()).toContain("hello there");
  });
});

describe("ydoc-manager seedFromText guard", () => {
  it("does not overwrite existing collab state when re-seeded", async () => {
    const docId = "plan_seed1:block_a";
    const docA = new Y.Doc();
    docA.getText("content").insert(0, "user typed this");
    await manager.applyUpdate(docId, Y.encodeStateAsUpdate(docA), "tabA");

    await manager.seedFromText(docId, "stale original markdown", "content");

    expect(storedText(docId)).toBe("user typed this");
  });
});
