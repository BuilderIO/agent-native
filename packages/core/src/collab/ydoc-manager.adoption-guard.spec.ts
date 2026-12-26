import { afterEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";

import { createTestPglite } from "../a2a/test-pglite.js";

function xmlSeedUpdate(text: string): Uint8Array {
  const doc = new Y.Doc();
  const paragraph = new Y.XmlElement("paragraph");
  const content = new Y.XmlText();
  content.insert(0, text);
  paragraph.insert(0, [content]);
  doc.getXmlFragment("default").insert(0, [paragraph]);
  const update = Y.encodeStateAsUpdate(doc);
  doc.destroy();
  return update;
}

function buildUpdateOnState(
  baseState: Uint8Array,
  mutate: (doc: Y.Doc) => void,
  clientId = 900,
): Uint8Array {
  const doc = new Y.Doc();
  doc.clientID = clientId;
  try {
    Y.applyUpdate(doc, baseState);
    doc.transact(() => mutate(doc));
    return Y.encodeStateAsUpdate(doc);
  } finally {
    doc.destroy();
  }
}

async function createIsolatedCollab() {
  const pglite = await createTestPglite();
  const emitted: Array<{ docId: string; update: string; source?: string }> = [];
  const exec = {
    async execute(input: string | { sql: string; args?: unknown[] }) {
      const sql = typeof input === "string" ? input : input.sql;
      const args = typeof input === "string" ? [] : (input.args ?? []);
      if (/^\s*SELECT/i.test(sql)) {
        const rows = await pglite.prepare(sql).all(...args);
        return { rows, rowsAffected: 0 };
      }
      const result = await pglite.prepare(sql).run(...args);
      return { rows: [], rowsAffected: result.changes };
    },
  };
  const db = {
    ...exec,
    transaction: <T>(fn: (tx: typeof exec) => Promise<T>) => fn(exec),
  };

  const actualClient =
    await vi.importActual<typeof import("../db/client.js")>("../db/client.js");
  vi.doMock("../db/client.js", () => ({
    ...actualClient,
    getDbExec: () => db,
    isPostgres: () => true,
    intType: () => "INTEGER",
    nowExpr: () => "CURRENT_TIMESTAMP",
  }));
  vi.doMock("../db/ddl-guard.js", () => ({
    assertDdlAllowed: () => {},
  }));
  vi.doMock("./emitter.js", () => ({
    emitCollabUpdate: (docId: string, update: string, source?: string) => {
      emitted.push({ docId, update, source });
    },
  }));

  const manager = await import("./ydoc-manager.js");
  const storage = await import("./storage.js");
  return { pglite, db, emitted, manager, storage };
}

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("../db/client.js");
  vi.doUnmock("../db/ddl-guard.js");
  vi.doUnmock("./emitter.js");
});

describe("ydoc-manager adoption guards and markers", () => {
  it("stamps marker on seedXmlFragmentIfEmpty only when resolveSeedMarker returns one", async () => {
    const { manager, storage } = await createIsolatedCollab();

    const noMarker = await manager.seedXmlFragmentIfEmpty(
      "doc-no-marker",
      xmlSeedUpdate("Initial"),
      "seed-a",
      {
        resolveSeedMarker: async () => null,
      },
    );
    expect(noMarker.seeded).toBe(true);
    expect(await manager.readSnapshotAdoptionState("doc-no-marker")).toEqual({
      adoptedRevision: null,
      adoptedBody: null,
      adoptedViaSnapshotAtMs: null,
      refusedRevision: null,
      refusedRevisions: [],
      everRefusedRevisions: [],
      state: expect.any(Uint8Array),
    });

    const withMarker = await manager.seedXmlFragmentIfEmpty(
      "doc-with-marker",
      xmlSeedUpdate("Seeded body"),
      "seed-b",
      {
        resolveSeedMarker: async () => ({
          revision: "body:0:abc",
          body: "Seeded body",
        }),
      },
    );
    expect(withMarker.seeded).toBe(true);
    expect(await manager.readSnapshotAdoptionState("doc-with-marker")).toEqual({
      adoptedRevision: "body:0:abc",
      adoptedBody: "Seeded body",
      adoptedViaSnapshotAtMs: null,
      refusedRevision: null,
      refusedRevisions: [],
      everRefusedRevisions: [],
      state: expect.any(Uint8Array),
    });

    // loadYDocUpdatedAt returns timestamps for existing doc and null for missing doc.
    const missingTs = await storage.loadYDocUpdatedAt("doc-missing");
    expect(missingTs).toBeNull();
    const existingTs = await storage.loadYDocUpdatedAt("doc-with-marker");
    expect(existingTs).not.toBeNull();
    expect(typeof existingTs?.updatedAt).toBe("string");
    expect(typeof existingTs?.dbNow).toBe("string");
  });

  it.each([
    [
      { revision: "body:1:new", body: "Saved now" },
      { adoptedRevision: "body:1:new", adoptedBody: "Saved now" },
    ],
    [null, { adoptedRevision: null, adoptedBody: null }],
  ])(
    "fills a copy that was emptied after it was seeded, and marks what it holds now (%o)",
    async (now, marked) => {
      const { manager } = await createIsolatedCollab();
      const seeded = await manager.seedXmlFragmentIfEmpty(
        "doc-emptied",
        xmlSeedUpdate("Saved then"),
        undefined,
        {
          resolveSeedMarker: async () => ({
            revision: "body:0:old",
            body: "Saved then",
          }),
        },
      );
      await manager.applyUpdate(
        "doc-emptied",
        buildUpdateOnState(seeded.state, (doc) => {
          const body = doc.getXmlFragment("default");
          body.delete(0, body.length);
          body.insert(0, [new Y.XmlElement("paragraph")]);
        }),
      );
      const refused = await manager.seedXmlFragmentIfEmpty(
        "doc-emptied",
        xmlSeedUpdate("Saved now"),
        undefined,
        { resolveSeedMarker: async () => now },
      );
      expect(refused.seeded).toBe(false);
      const again = await manager.seedXmlFragmentIfEmpty(
        "doc-emptied",
        xmlSeedUpdate("Saved now"),
        undefined,
        { resolveSeedMarker: async () => now, refillEmptied: async () => true },
      );
      expect(again.seeded).toBe(true);
      const doc = new Y.Doc();
      Y.applyUpdate(doc, again.state);
      expect(doc.getXmlFragment("default").toJSON()).toBe(
        "<paragraph>Saved now</paragraph>",
      );
      doc.destroy();
      expect(
        await manager.readSnapshotAdoptionState("doc-emptied"),
      ).toMatchObject(marked);
    },
  );

  it("asks again about a body the doc was seeded with, and not once it took that in", async () => {
    const { manager } = await createIsolatedCollab();
    const revision = "body:1:saved";
    await manager.seedXmlFragmentIfEmpty(
      "doc-held",
      xmlSeedUpdate("Saved"),
      undefined,
      { resolveSeedMarker: async () => ({ revision, body: "Saved" }) },
    );
    const asked: Array<string | null> = [];
    const propose = async (recheckHeld: boolean, current = true) => {
      const { status } = await manager.adoptSnapshotOnce(
        "doc-held",
        buildUpdateOnState(await manager.getState("doc-held"), (doc) => {
          const body = doc.getXmlFragment("default");
          body.delete(0, body.length);
          body.insert(0, [new Y.XmlElement("paragraph")]);
        }),
        revision,
        {
          recheckHeld,
          body: "Saved",
          isCurrent: () => current,
          beforeCommit: async ({ adoptedRevision }) => {
            asked.push(adoptedRevision);
            return "allow";
          },
        },
      );
      return status;
    };
    expect(await propose(false)).toBe("already-adopted");
    expect(await propose(true, false)).toBe("already-adopted");
    expect(asked).toEqual([]);
    expect(await propose(true)).toBe("adopted");
    expect(await propose(true)).toBe("already-adopted");
    expect(asked).toEqual([revision]);
  });

  it("reads legacy refusedRevision and recovers from malformed refusedRevisions JSON", async () => {
    const { manager, storage } = await createIsolatedCollab();
    expect(await manager.readSnapshotAdoptionState("missing-doc")).toBeNull();

    const doc = new Y.Doc();
    doc.getXmlFragment("default");
    const marker = doc.getMap("agentNativeSnapshotAdoption");
    marker.set("revision", "body:1:old");
    marker.set("body", "Old body");
    marker.set("refusedRevision", "body:2:legacy");
    marker.set("refusedRevisions", "{not-json");
    await storage.saveYDocState(
      "legacy-doc",
      Y.encodeStateAsUpdate(doc),
      "Old",
    );
    doc.destroy();

    const state = await manager.readSnapshotAdoptionState("legacy-doc");
    expect(state).toEqual({
      adoptedRevision: "body:1:old",
      adoptedBody: "Old body",
      adoptedViaSnapshotAtMs: null,
      refusedRevision: "body:2:legacy",
      refusedRevisions: ["body:2:legacy"],
      everRefusedRevisions: ["body:2:legacy"],
      state: expect.any(Uint8Array),
    });
  });

  it("enforces all markSnapshotAdoptedIfHeld guards and preserves unrelated refusedRevisions", async () => {
    const { manager, emitted } = await createIsolatedCollab();

    // Empty revision or missing doc never marks.
    expect(
      await manager.markSnapshotAdoptedIfHeld("missing", "", "body", {
        holdsBody: () => true,
      }),
    ).toEqual({ marked: false, adoptedRevision: null });
    expect(
      await manager.markSnapshotAdoptedIfHeld("missing", "body:1:a", "body", {
        holdsBody: () => true,
      }),
    ).toEqual({ marked: false, adoptedRevision: null });

    // Seed without marker first.
    const seeded = await manager.seedXmlFragmentIfEmpty(
      "doc-mark",
      xmlSeedUpdate("Alpha"),
    );

    // Refuse two revisions via beforeCommit so refusedRevisions holds both.
    const noopUpdate = buildUpdateOnState(seeded.state, (d) => {
      const p = d.getXmlFragment("default").get(0) as Y.XmlElement;
      (p.get(0) as Y.XmlText).insert(5, "!");
    });
    const ref1 = await manager.adoptSnapshotOnce(
      "doc-mark",
      noopUpdate,
      "body:2:r2",
      { beforeCommit: async () => "refuse-and-mark" },
    );
    expect(ref1.status).toBe("stale");
    const noopUpdate2 = buildUpdateOnState(
      ref1.state,
      (d) => {
        const p = d.getXmlFragment("default").get(0) as Y.XmlElement;
        (p.get(0) as Y.XmlText).insert(5, "?");
      },
      901,
    );
    const ref2 = await manager.adoptSnapshotOnce(
      "doc-mark",
      noopUpdate2,
      "body:3:r3",
      { beforeCommit: async () => "refuse-and-mark" },
    );
    expect(ref2.status).toBe("stale");
    // Repeat refusal of body:2:r2 does not duplicate.
    const noopUpdate3 = buildUpdateOnState(
      ref2.state,
      (d) => {
        const p = d.getXmlFragment("default").get(0) as Y.XmlElement;
        (p.get(0) as Y.XmlText).insert(5, ".");
      },
      902,
    );
    await manager.adoptSnapshotOnce("doc-mark", noopUpdate3, "body:2:r2", {
      beforeCommit: async () => "refuse-and-mark",
    });
    expect(
      (await manager.readSnapshotAdoptionState("doc-mark"))?.refusedRevisions,
    ).toEqual(["body:2:r2", "body:3:r3"]);

    // holdsBody false -> not marked.
    expect(
      await manager.markSnapshotAdoptedIfHeld(
        "doc-mark",
        "body:1:r1",
        "Alpha",
        {
          holdsBody: () => false,
        },
      ),
    ).toEqual({ marked: false, adoptedRevision: null });

    // isCurrent false -> not marked.
    expect(
      await manager.markSnapshotAdoptedIfHeld(
        "doc-mark",
        "body:1:r1",
        "Alpha",
        {
          holdsBody: () => true,
          isCurrent: () => false,
        },
      ),
    ).toEqual({ marked: false, adoptedRevision: null });

    // requireNoExistingMarker succeeds when existingRevision is null.
    const emittedBefore = emitted.length;
    expect(
      await manager.markSnapshotAdoptedIfHeld(
        "doc-mark",
        "body:2:r2",
        "Alpha",
        {
          requireNoExistingMarker: true,
          holdsBody: () => true,
          isCurrent: () => true,
          requestSource: "save-stamp",
        },
      ),
    ).toEqual({ marked: true, adoptedRevision: "body:2:r2" });
    expect(emitted.length).toBe(emittedBefore + 1);

    // Stamping body:2:r2 removes ONLY body:2:r2 from refusedRevisions; body:3:r3 stays!
    expect(await manager.readSnapshotAdoptionState("doc-mark")).toEqual({
      adoptedRevision: "body:2:r2",
      adoptedBody: "Alpha",
      adoptedViaSnapshotAtMs: null,
      refusedRevision: "body:3:r3",
      refusedRevisions: ["body:3:r3"],
      everRefusedRevisions: ["body:2:r2", "body:3:r3"],
      state: expect.any(Uint8Array),
    });

    // requireNoExistingMarker refuses once a marker exists.
    expect(
      await manager.markSnapshotAdoptedIfHeld(
        "doc-mark",
        "body:3:r3",
        "Alpha",
        {
          requireNoExistingMarker: true,
          holdsBody: () => true,
        },
      ),
    ).toEqual({ marked: false, adoptedRevision: "body:2:r2" });

    // Same revision is a no-op.
    expect(
      await manager.markSnapshotAdoptedIfHeld(
        "doc-mark",
        "body:2:r2",
        "Alpha",
        {
          holdsBody: () => true,
        },
      ),
    ).toEqual({ marked: false, adoptedRevision: "body:2:r2" });

    // isNewerRevision false prevents moving marker backwards.
    expect(
      await manager.markSnapshotAdoptedIfHeld(
        "doc-mark",
        "body:1:r1",
        "Alpha",
        {
          holdsBody: () => true,
          isNewerRevision: () => false,
        },
      ),
    ).toEqual({ marked: false, adoptedRevision: "body:2:r2" });
  });

  it("handles adoptSnapshotOnce beforeCommit decisions and caps refusedRevisions at 16", async () => {
    const { manager } = await createIsolatedCollab();
    const seeded = await manager.seedXmlFragmentIfEmpty(
      "doc-adopt",
      xmlSeedUpdate("Base"),
      undefined,
      {
        resolveSeedMarker: async () => ({
          revision: "body:0:init",
          body: "Base",
        }),
      },
    );

    const makeProposal = (state: Uint8Array, extra: string, cid: number) =>
      buildUpdateOnState(
        state,
        (d) => {
          const p = d.getXmlFragment("default").get(0) as Y.XmlElement;
          (p.get(0) as Y.XmlText).insert(0, extra);
        },
        cid,
      );

    // "already-adopted" and "stale" do not mutate refusedRevisions.
    const already = await manager.adoptSnapshotOnce(
      "doc-adopt",
      makeProposal(seeded.state, "A", 101),
      "body:1:a",
      { beforeCommit: async () => "already-adopted" },
    );
    expect(already.status).toBe("already-adopted");

    const plainStale = await manager.adoptSnapshotOnce(
      "doc-adopt",
      makeProposal(seeded.state, "B", 102),
      "body:1:b",
      { beforeCommit: async () => "stale" },
    );
    expect(plainStale.status).toBe("stale");
    expect(
      (await manager.readSnapshotAdoptionState("doc-adopt"))?.refusedRevisions,
    ).toEqual([]);

    // Cap refusedRevisions at 16 across 18 distinct refusals.
    let latestState = seeded.state;
    for (let i = 1; i <= 18; i += 1) {
      const res = await manager.adoptSnapshotOnce(
        "doc-adopt",
        makeProposal(latestState, `${i}`, 200 + i),
        `body:${i}:ref`,
        { beforeCommit: async () => "refuse-and-mark" },
      );
      expect(res.status).toBe("stale");
      latestState = res.state;
    }
    const capped = await manager.readSnapshotAdoptionState("doc-adopt");
    expect(capped?.refusedRevisions).toHaveLength(16);
    expect(capped?.refusedRevisions[0]).toBe("body:3:ref");
    expect(capped?.refusedRevisions[15]).toBe("body:18:ref");

    // Adopting body:18:ref removes ONLY body:18:ref; body:3:ref..body:17:ref remain!
    const adopted = await manager.adoptSnapshotOnce(
      "doc-adopt",
      makeProposal(latestState, "OK ", 500),
      "body:18:ref",
      {
        body: "OK Base",
        beforeCommit: async () => "allow",
      },
    );
    expect(adopted.status).toBe("adopted");
    const afterAdopt = await manager.readSnapshotAdoptionState("doc-adopt");
    expect(afterAdopt?.adoptedRevision).toBe("body:18:ref");
    expect(afterAdopt?.adoptedBody).toBe("OK Base");
    expect(afterAdopt?.refusedRevisions).toHaveLength(15);
    expect(afterAdopt?.refusedRevisions).not.toContain("body:18:ref");
    expect(afterAdopt?.refusedRevisions).toContain("body:17:ref");
  });

  it("preserves updated_at on metadata-only writes, stamps base atomically on refuse-and-mark, and throws CollabStateMalformedError on corrupt bytes", async () => {
    const { manager, storage, db } = await createIsolatedCollab();
    const seeded = await manager.seedXmlFragmentIfEmpty(
      "doc-meta-ts",
      xmlSeedUpdate("Initial text"),
    );
    const oldTs = "2025-01-01T00:00:00.000Z";
    await db.execute({
      sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
      args: [oldTs, "doc-meta-ts"],
    });

    // Atomic refuse-and-mark + stampBase preserves updated_at!
    const prop = buildUpdateOnState(seeded.state, (d) => {
      const p = d.getXmlFragment("default").get(0) as Y.XmlElement;
      (p.get(0) as Y.XmlText).insert(0, "New ");
    });
    const ref = await manager.adoptSnapshotOnce(
      "doc-meta-ts",
      prop,
      "body:2:agent",
      {
        beforeCommit: async () => ({
          decision: "refuse-and-mark",
          stampBase: { revision: "body:1:base", body: "Initial text" },
        }),
      },
    );
    expect(ref.status).toBe("stale");
    const tsAfterRefuse = await storage.loadYDocUpdatedAt("doc-meta-ts");
    expect(tsAfterRefuse?.updatedAt).toBe(oldTs);
    const stateAfterRefuse = await manager.readSnapshotAdoptionState(
      "doc-meta-ts",
      { skipEnsureTable: true },
    );
    expect(stateAfterRefuse).toEqual({
      adoptedRevision: "body:1:base",
      adoptedBody: "Initial text",
      adoptedViaSnapshotAtMs: null,
      refusedRevision: "body:2:agent",
      refusedRevisions: ["body:2:agent"],
      everRefusedRevisions: ["body:2:agent"],
      state: expect.any(Uint8Array),
    });

    // markSnapshotAdoptedIfHeld also preserves updated_at!
    const marked = await manager.markSnapshotAdoptedIfHeld(
      "doc-meta-ts",
      "body:3:saved",
      "Initial text",
      { holdsBody: () => true },
    );
    expect(marked.marked).toBe(true);
    const tsAfterMark = await storage.loadYDocUpdatedAt("doc-meta-ts");
    expect(tsAfterMark?.updatedAt).toBe(oldTs);

    // Corrupt Yjs bytes raise CollabStateMalformedError!
    await db.execute({
      sql: "UPDATE _collab_docs SET yjs_state = ? WHERE doc_id = ?",
      args: [
        Buffer.from([255, 255, 255, 255]).toString("base64"),
        "doc-meta-ts",
      ],
    });
    await expect(
      manager.readSnapshotAdoptionState("doc-meta-ts", {
        skipEnsureTable: true,
      }),
    ).rejects.toBeInstanceOf(storage.CollabStateMalformedError);
  });

  it("keeps everRefusedRevisions after adoption, recovers malformed everRefusedRevisions, and preserves updated_at with or without expectedDigest", async () => {
    const manager = await import("./ydoc-manager.js");
    const docId = "doc-ever-refused-and-digest";
    const initial = (() => {
      const d = new Y.Doc();
      d.clientID = 901;
      const el = new Y.XmlElement("paragraph");
      el.insert(0, [new Y.XmlText("Initial")]);
      d.getXmlFragment("default").insert(0, [el]);
      const u = Y.encodeStateAsUpdate(d);
      d.destroy();
      return u;
    })();
    const seedRes = await manager.seedXmlFragmentIfEmpty(
      docId,
      initial,
      "Initial",
      {
        resolveSeedMarker: () => ({ revision: "body:1:r1", body: "Initial" }),
      },
    );
    expect(seedRes.seeded).toBe(true);

    // 1. Refuse body:2:r2, then adopt body:2:r2 -> refusedRevisions clears, everRefusedRevisions retains body:2:r2.
    const state1 = await manager.getState(docId);
    const prop2 = (() => {
      const d = new Y.Doc();
      Y.applyUpdate(d, state1);
      d.clientID = 902;
      d.transact(() => {
        const f = d.getXmlFragment("default");
        if (f.length) f.delete(0, f.length);
        const el = new Y.XmlElement("paragraph");
        el.insert(0, [new Y.XmlText("Agent text")]);
        f.insert(0, [el]);
      });
      const u = Y.encodeStateAsUpdate(d);
      d.destroy();
      return u;
    })();
    const refused = await manager.adoptSnapshotOnce(docId, prop2, "body:2:r2", {
      body: "Agent text",
      beforeCommit: () => "refuse-and-mark",
    });
    expect(refused.status).toBe("stale");
    const prop2b = (() => {
      const d = new Y.Doc();
      Y.applyUpdate(d, refused.state);
      d.clientID = 903;
      d.transact(() => {
        const f = d.getXmlFragment("default");
        if (f.length) f.delete(0, f.length);
        const el = new Y.XmlElement("paragraph");
        el.insert(0, [new Y.XmlText("Agent text")]);
        f.insert(0, [el]);
      });
      const u = Y.encodeStateAsUpdate(d);
      d.destroy();
      return u;
    })();
    const adopted = await manager.adoptSnapshotOnce(
      docId,
      prop2b,
      "body:2:r2",
      {
        body: "Agent text",
        beforeCommit: () => "allow",
      },
    );
    expect(adopted.status).toBe("adopted");
    const afterAdopt = await manager.readSnapshotAdoptionState(docId);
    expect(afterAdopt?.refusedRevisions).toEqual([]);
    expect(afterAdopt?.everRefusedRevisions).toEqual(["body:2:r2"]);
    expect(typeof afterAdopt?.adoptedViaSnapshotAtMs).toBe("number");

    // 2. preserveUpdatedAt keeps old updated_at in BOTH statements (with and without expectedDigest).
    const storage = await import("./storage.js");
    const oldStamp = "2024-01-01T00:00:00.000Z";
    const db = await import("../db/index.js");
    await db.getDbExec().execute({
      sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
      args: [oldStamp, docId],
    });
    const rec1 = await storage.loadYDocRecord(docId);
    if (!rec1) throw new Error("expected collab record");
    const savedNoDigest = await storage.trySaveYDocState(
      docId,
      rec1.state,
      "Initial",
      rec1.version,
      { preserveUpdatedAt: true },
    );
    expect(savedNoDigest).toBe(true);
    expect((await storage.loadYDocUpdatedAt(docId))?.updatedAt).toBe(oldStamp);

    const stamp = await storage.loadYDocStamp(docId);
    if (!stamp) throw new Error("expected collab stamp");
    const savedWithDigest = await storage.trySaveYDocStateWithClient(
      db.getDbExec(),
      docId,
      rec1.state,
      "Initial",
      stamp.version,
      stamp.digest,
      { preserveUpdatedAt: true },
    );
    expect(savedWithDigest).toBe(true);
    expect((await storage.loadYDocUpdatedAt(docId))?.updatedAt).toBe(oldStamp);

    // 3. Malformed everRefusedRevisions JSON recovers gracefully.
    const curState = await manager.getState(docId);
    const badDoc = new Y.Doc();
    Y.applyUpdate(badDoc, curState);
    badDoc.transact(() => {
      badDoc
        .getMap("agentNativeSnapshotAdoption")
        .set("everRefusedRevisions", "{bad");
    });
    await storage.saveYDocState(
      docId,
      Y.encodeStateAsUpdate(badDoc),
      "Agent text",
    );
    badDoc.destroy();
    const recovered = await manager.readSnapshotAdoptionState(docId);
    expect(recovered?.everRefusedRevisions).toEqual([]);
  });
});
