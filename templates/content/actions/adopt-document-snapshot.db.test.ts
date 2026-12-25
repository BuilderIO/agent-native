import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { getDbExec } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server";
import { eq } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import * as Y from "yjs";

vi.mock("@agent-native/creative-context/server", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/creative-context/server")
  >()),
  getGenerationCreativeContext: vi.fn(async () => null),
  recordGenerationCreativeContext: vi.fn(async () => {}),
}));

const TEST_DB_PATH = join(
  tmpdir(),
  `adopt-document-snapshot-${process.pid}-${Date.now()}.pglite`,
);
const OWNER = "adopt-owner@example.com";
let DOCUMENT_ID = "adopt-document";
let testRun = 0;

let getDb: typeof import("../server/db/index.js").getDb;
let schema: typeof import("../server/db/schema.js");
let adoptDocumentSnapshot: typeof import("./adopt-document-snapshot.js").default;
let seedDocumentCollab: typeof import("./seed-document-collab.js").default;
let updateDocument: typeof import("./update-document.js").default;
let editDocument: typeof import("./edit-document.js").default;
let collab: typeof import("@agent-native/core/collab");
let documentRevisionToken: typeof import("../server/lib/document-revision.js").documentRevisionToken;
let seedUnwrittenPage: typeof import("../server/lib/unwritten-page-seed.js").seedUnwrittenPage;

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  ({ getDb, schema } = await import("../server/db/index.js"));
  adoptDocumentSnapshot = (await import("./adopt-document-snapshot.js"))
    .default;
  seedDocumentCollab = (await import("./seed-document-collab.js")).default;
  updateDocument = (await import("./update-document.js")).default;
  editDocument = (await import("./edit-document.js")).default;
  collab = await import("@agent-native/core/collab");
  ({ documentRevisionToken } =
    await import("../server/lib/document-revision.js"));
  ({ seedUnwrittenPage } =
    await import("../server/lib/unwritten-page-seed.js"));
  const plugin = (await import("../server/plugins/db.js")).default;
  await plugin(undefined as never);
}, 60_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

beforeEach(async () => {
  // Each test gets its own page, since stored live docs outlast the rows.
  DOCUMENT_ID = `adopt-document-${++testRun}`;
  await getDb().delete(schema.documents);
  const now = new Date().toISOString();
  await getDb().insert(schema.documents).values({
    id: DOCUMENT_ID,
    ownerEmail: OWNER,
    title: "Page",
    content: "Outside paragraph.",
    visibility: "private",
    createdAt: now,
    updatedAt: now,
  });
});

function proposal(clientID: number): string {
  const doc = new Y.Doc();
  doc.clientID = clientID;
  const paragraph = new Y.XmlElement("paragraph");
  const text = new Y.XmlText();
  text.insert(0, "Outside paragraph.");
  paragraph.insert(0, [text]);
  doc.getXmlFragment("default").insert(0, [paragraph]);
  const update = Y.encodeStateAsUpdate(doc);
  doc.destroy();
  return Buffer.from(update).toString("base64");
}

function body(stateBase64: string): string {
  const doc = new Y.Doc();
  try {
    Y.applyUpdate(doc, new Uint8Array(Buffer.from(stateBase64, "base64")));
    return doc.getXmlFragment("default").toString();
  } finally {
    doc.destroy();
  }
}

async function currentRevision(): Promise<string> {
  const [row] = await getDb()
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.id, DOCUMENT_ID));
  return documentRevisionToken(row!.bodyRevision, row!.content ?? "");
}

function adopt(
  input: { revision: string; adoptionUpdateBase64: string },
  options: { userEmail?: string; caller?: "frontend" } = {},
) {
  const userEmail = options.userEmail ?? OWNER;
  return runWithRequestContext({ userEmail }, () =>
    adoptDocumentSnapshot.run({ id: DOCUMENT_ID, ...input }, {
      caller: options.caller ?? "frontend",
      userEmail,
    } as never),
  );
}

function updateFromParagraphs(clientID: number, paragraphs: string[]): string {
  const doc = new Y.Doc();
  doc.clientID = clientID;
  const fragment = doc.getXmlFragment("default");
  for (const text of paragraphs) {
    const p = new Y.XmlElement("paragraph");
    if (text.length > 0) {
      const t = new Y.XmlText();
      t.insert(0, text);
      p.insert(0, [t]);
    }
    fragment.insert(fragment.length, [p]);
  }
  const update = Y.encodeStateAsUpdate(doc);
  doc.destroy();
  return Buffer.from(update).toString("base64");
}

function buildBlindOverwriteProposal(
  serverState: Uint8Array,
  targetParagraphs: string[],
  clientID: number,
): string {
  const doc = new Y.Doc();
  doc.clientID = clientID;
  Y.applyUpdate(doc, serverState);
  const fragment = doc.getXmlFragment("default");
  doc.transact(() => {
    while (fragment.length > 0) fragment.delete(0, 1);
    for (const text of targetParagraphs) {
      const p = new Y.XmlElement("paragraph");
      if (text.length > 0) {
        const t = new Y.XmlText();
        t.insert(0, text);
        p.insert(0, [t]);
      }
      fragment.insert(fragment.length, [p]);
    }
  });
  const update = Y.encodeStateAsUpdate(doc);
  doc.destroy();
  return Buffer.from(update).toString("base64");
}

async function seedRawCollabState(paragraphs: string[], updatedAtIso?: string) {
  const doc = new Y.Doc();
  doc.clientID = 101;
  const fragment = doc.getXmlFragment("default");
  for (const text of paragraphs) {
    const p = new Y.XmlElement("paragraph");
    if (text.length > 0) {
      const t = new Y.XmlText();
      t.insert(0, text);
      p.insert(0, [t]);
    }
    fragment.insert(fragment.length, [p]);
  }
  const state = Y.encodeStateAsUpdate(doc);
  doc.destroy();
  await collab.saveYDocState(DOCUMENT_ID, state, paragraphs.join("\n"));
  if (updatedAtIso) {
    await getDbExec().execute({
      sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
      args: [updatedAtIso, DOCUMENT_ID],
    });
  }
  return state;
}

async function insertVersionRow(args: {
  content: string;
  bodyRevision: number;
  groupKind: string;
  actorKind: string;
  createdAt: string;
}) {
  await getDb()
    .insert(schema.documentVersions)
    .values({
      id: `ver-${Math.random().toString(36).slice(2)}`,
      ownerEmail: OWNER,
      documentId: DOCUMENT_ID,
      title: "Page",
      content: args.content,
      bodyRevision: args.bodyRevision,
      groupId: `grp-${Math.random().toString(36).slice(2)}`,
      groupKind: args.groupKind,
      actorKind: args.actorKind,
      origin: args.actorKind === "agent" ? "mcp" : "frontend",
      operation:
        args.actorKind === "agent" ? "edit-document" : "update-document",
      checkpointKind: "after",
      createdAt: args.createdAt,
      updatedAt: args.createdAt,
    });
}

describe("adopt-document-snapshot", () => {
  it("takes the saved body into the live doc once for every open editor", async () => {
    const revision = await currentRevision();
    const first = await adopt({
      revision,
      adoptionUpdateBase64: proposal(10),
    });
    const second = await adopt({
      revision,
      adoptionUpdateBase64: proposal(20),
    });
    expect(first.status).toBe("adopted");
    expect(second.status).toBe("already-adopted");
    // The saved body travels with the revision, for editors that rebuild on it.
    expect(second.adoptedBody).toBe("Outside paragraph.");
    expect(body(second.stateBase64)).toBe(
      "<paragraph>Outside paragraph.</paragraph>",
    );
  });

  it("refuses a revision the saved body has moved past", async () => {
    const revision = await currentRevision();
    await getDb()
      .update(schema.documents)
      .set({ content: "Newer body.", bodyRevision: 1 })
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const result = await adopt({
      revision,
      adoptionUpdateBase64: proposal(10),
    });
    expect(result.status).toBe("stale");
    expect(body(result.stateBase64)).toBe("");
  });

  it("belongs to the browser editor of someone who can edit the page", async () => {
    const revision = await currentRevision();
    const input = { revision, adoptionUpdateBase64: proposal(10) };
    await expect(
      runWithRequestContext({ userEmail: OWNER }, () =>
        adoptDocumentSnapshot.run({ id: DOCUMENT_ID, ...input }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      adopt(input, { userEmail: "outsider@example.com" }),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("stamps SNAPSHOT_ADOPTION_MAP on initial seed only when seeded body matches current SQL", async () => {
    const seeded = await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(10, ["Outside paragraph."]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    expect(seeded.seeded).toBe(true);
    const state = await collab.readSnapshotAdoptionState(DOCUMENT_ID);
    expect(state?.adoptedRevision).toBe(await currentRevision());
    expect(state?.adoptedBody).toBe("Outside paragraph.");

    // Old tab seeding an older body that does not match current SQL gets no stamp.
    DOCUMENT_ID = `adopt-document-${++testRun}`;
    const now = new Date().toISOString();
    await getDb().insert(schema.documents).values({
      id: DOCUMENT_ID,
      ownerEmail: OWNER,
      title: "Page",
      content: "Current newer body.",
      bodyRevision: 1,
      visibility: "private",
      createdAt: now,
      updatedAt: now,
    });
    const staleSeed = await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(11, ["Stale older body."]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    expect(staleSeed.seeded).toBe(true);
    const staleState = await collab.readSnapshotAdoptionState(DOCUMENT_ID);
    expect(staleState?.adoptedRevision).toBeNull();
  });

  it("refuses body:0 adoption over non-empty live copy for both inserted and replaced words", async () => {
    // Pre-deploy style (no adoption marker), live copy has inserted + replaced words on body:0.
    const serverState = await seedRawCollabState([
      "Replaced paragraph with unsaved typing.",
    ]);
    const rev0 = await currentRevision();
    const blindProposal = buildBlindOverwriteProposal(
      serverState,
      ["Outside paragraph."],
      202,
    );
    const res = await adopt({
      revision: rev0,
      adoptionUpdateBase64: blindProposal,
    });
    expect(res.status).toBe("stale");
    expect(body(res.stateBase64)).toBe(
      "<paragraph>Replaced paragraph with unsaved typing.</paragraph>",
    );
  });

  it("stamps clean browser save when live copy matches, never moves backwards, and guards the commit-to-stamp gap", async () => {
    // Seed at body:0.
    await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(10, ["Outside paragraph."]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const rev0 = await currentRevision();
    // Simulate live copy moving to "Edited paragraph." before browser save commits.
    await seedRawCollabState(["Edited paragraph."]);
    const saved = (await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: "Edited paragraph.",
          baseRevision: rev0,
          authoredBaseRevision: rev0,
          authoredBaseContent: "Outside paragraph.",
          authoredCandidateContent: "Edited paragraph.",
          editorSessionId: "sess-1",
          editorEditGeneration: 1,
          historySessionId: "hist-1",
          browserSaveAttemptId: "attempt-1",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    )) as { revision?: string };
    const rev1 = await currentRevision();
    expect(saved.revision).toBe(rev1);

    const adoptionState = await collab.readSnapshotAdoptionState(DOCUMENT_ID);
    expect(adoptionState?.adoptedRevision).toBe(rev1);

    // Marker never moves backwards to rev0.
    const backwards = await collab.markSnapshotAdoptedIfHeld(
      DOCUMENT_ID,
      rev0,
      "Outside paragraph.",
      {
        isNewerRevision: () => false,
        holdsBody: () => true,
      },
    );
    expect(backwards.marked).toBe(false);
    expect(backwards.adoptedRevision).toBe(rev1);

    // Now simulate the commit-to-stamp gap (body:2 committed by human_session, marker not yet stamped,
    // and Tab A replaced a word in live copy right away).
    const nowIso = new Date().toISOString();
    await getDb()
      .update(schema.documents)
      .set({ content: "Committed body2.", bodyRevision: 2, updatedAt: nowIso })
      .where(eq(schema.documents.id, DOCUMENT_ID));
    await insertVersionRow({
      content: "Committed body2.",
      bodyRevision: 2,
      groupKind: "human_session",
      actorKind: "human",
      createdAt: nowIso,
    });
    const liveWithReplacement = await seedRawCollabState(
      ["Committed REPLACED2."],
      new Date(Date.now() + 200).toISOString(),
    );
    const rev2 = await currentRevision();
    const gapRes = await adopt({
      revision: rev2,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        liveWithReplacement,
        ["Committed body2."],
        303,
      ),
    });
    expect(gapRes.status).toBe("stale");
    expect(body(gapRes.stateBase64)).toBe(
      "<paragraph>Committed REPLACED2.</paragraph>",
    );
  });

  it("allows pre-deploy (no-marker) outside agent insert, change, and delete when live copy is older", async () => {
    const oldTime = new Date(Date.now() - 60_000).toISOString();
    const agentTime = new Date(Date.now() - 5_000).toISOString();
    // 1. Agent deletes a paragraph on a pre-deploy doc with no marker.
    const liveOld = await seedRawCollabState(
      ["Paragraph A", "Paragraph B", "Paragraph C"],
      oldTime,
    );
    await getDb()
      .update(schema.documents)
      .set({
        content: "Paragraph A\n\nParagraph C",
        bodyRevision: 1,
        updatedAt: agentTime,
      })
      .where(eq(schema.documents.id, DOCUMENT_ID));
    await insertVersionRow({
      content: "Paragraph A\n\nParagraph B\n\nParagraph C",
      bodyRevision: 0,
      groupKind: "agent_run",
      actorKind: "agent",
      createdAt: new Date(Date.now() - 6_000).toISOString(),
    });
    await insertVersionRow({
      content: "Paragraph A\n\nParagraph C",
      bodyRevision: 1,
      groupKind: "agent_run",
      actorKind: "agent",
      createdAt: agentTime,
    });
    const rev1 = await currentRevision();
    const resDel = await adopt({
      revision: rev1,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        liveOld,
        ["Paragraph A", "Paragraph C"],
        401,
      ),
    });
    expect(resDel.status).toBe("adopted");
    expect(body(resDel.stateBase64)).toBe(
      "<paragraph>Paragraph A</paragraph><paragraph>Paragraph C</paragraph>",
    );

    // 2. Agent inserts & changes text on a pre-deploy doc with no marker.
    DOCUMENT_ID = `adopt-document-${++testRun}`;
    await getDb().insert(schema.documents).values({
      id: DOCUMENT_ID,
      ownerEmail: OWNER,
      title: "Page",
      content: "Changed heading\n\nInserted agent paragraph",
      bodyRevision: 1,
      visibility: "private",
      createdAt: oldTime,
      updatedAt: agentTime,
    });
    const liveOld2 = await seedRawCollabState(["Original heading"], oldTime);
    await insertVersionRow({
      content: "Changed heading\n\nInserted agent paragraph",
      bodyRevision: 1,
      groupKind: "agent_run",
      actorKind: "agent",
      createdAt: agentTime,
    });
    const revIns = await currentRevision();
    const resIns = await adopt({
      revision: revIns,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        liveOld2,
        ["Changed heading", "Inserted agent paragraph"],
        402,
      ),
    });
    expect(resIns.status).toBe("adopted");
    expect(body(resIns.stateBase64)).toBe(
      "<paragraph>Changed heading</paragraph><paragraph>Inserted agent paragraph</paragraph>",
    );
  });

  it("refuses no-marker blind overwrite when live copy is younger than agent edit, and blocks an old tab from overwriting the agent edit on next save", async () => {
    const agentTime = new Date(Date.now() - 2_000).toISOString();
    const liveNewerTime = new Date(Date.now() + 500).toISOString();
    await getDb()
      .update(schema.documents)
      .set({
        content: "Agent updated line.",
        bodyRevision: 1,
        updatedAt: agentTime,
      })
      .where(eq(schema.documents.id, DOCUMENT_ID));
    await insertVersionRow({
      content: "Agent updated line.",
      bodyRevision: 1,
      groupKind: "agent_run",
      actorKind: "agent",
      createdAt: agentTime,
    });
    const liveNewer = await seedRawCollabState(
      ["Tab A unsaved typing."],
      liveNewerTime,
    );
    const rev1 = await currentRevision();

    // Old Tab B tries blind overwrite -> refused & refusedRevision marked.
    const refused = await adopt({
      revision: rev1,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        liveNewer,
        ["Agent updated line."],
        501,
      ),
    });
    expect(refused.status).toBe("stale");
    expect(body(refused.stateBase64)).toBe(
      "<paragraph>Tab A unsaved typing.</paragraph>",
    );
    const markerState = await collab.readSnapshotAdoptionState(DOCUMENT_ID);
    expect(markerState?.refusedRevision).toBe(rev1);

    // Old Tab B then types and saves claiming authoredBaseRevision === rev1.
    // Server MUST protect the agent's edit in SQL and preserve Tab B's text in History!
    const saveRes = (await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: "Tab A unsaved typing. Tab B extra.",
          baseRevision: rev1,
          authoredBaseRevision: rev1,
          authoredBaseContent: "Agent updated line.",
          authoredCandidateContent: "Tab A unsaved typing. Tab B extra.",
          editorSessionId: "old-tab-b",
          editorEditGeneration: 1,
          historySessionId: "hist-old-b",
          browserSaveAttemptId: "attempt-old-b",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    )) as { preservationRequired?: boolean; checkpointId?: string };
    expect(saveRes.preservationRequired).toBe(true);

    const docRows = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const docRow = docRows.length > 0 ? docRows[0] : undefined;
    expect(docRow?.content).toBe("Agent updated line.");

    const versions = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, DOCUMENT_ID));
    expect(
      versions.some((v) =>
        v.content.includes("Tab A unsaved typing. Tab B extra."),
      ),
    ).toBe(true);
  });

  it("saves unsaved live text to History before adopting an outside agent edit after Tab A closed without saving", async () => {
    const tabATime = new Date(Date.now() - 30_000).toISOString();
    const agentTime = new Date(Date.now() - 2_000).toISOString();
    const liveUnsaved = await seedRawCollabState(
      ["Unsaved words from closed Tab A."],
      tabATime,
    );
    await getDb()
      .update(schema.documents)
      .set({
        content: "Agent edit after Tab A closed.",
        bodyRevision: 1,
        updatedAt: agentTime,
      })
      .where(eq(schema.documents.id, DOCUMENT_ID));
    await insertVersionRow({
      content: "Agent edit after Tab A closed.",
      bodyRevision: 1,
      groupKind: "agent_run",
      actorKind: "agent",
      createdAt: agentTime,
    });
    const rev1 = await currentRevision();
    const res = await adopt({
      revision: rev1,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        liveUnsaved,
        ["Agent edit after Tab A closed."],
        601,
      ),
    });
    expect(res.status).toBe("adopted");
    expect(body(res.stateBase64)).toBe(
      "<paragraph>Agent edit after Tab A closed.</paragraph>",
    );

    const versions = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, DOCUMENT_ID));
    expect(
      versions.some(
        (v) =>
          v.operation === "collab-before-adopt" &&
          v.content.includes("Unsaved words from closed Tab A."),
      ),
    ).toBe(true);
  });

  it("Finding 1: merged human_session save adopts immediately via Rule (a) even when live was touched milliseconds ago", async () => {
    const baseBody = "Alpha line.\n\nBeta line.";
    await getDb()
      .update(schema.documents)
      .set({ content: baseBody, bodyRevision: 1 })
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const seeded = await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(10, [
            "Alpha line.",
            "Beta line.",
          ]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    expect(seeded.seeded).toBe(true);
    const rev1 = await currentRevision();
    const t0 = new Date(Date.now() - 500).toISOString();
    await insertVersionRow({
      content: baseBody,
      bodyRevision: 1,
      groupKind: "human_session",
      actorKind: "human",
      createdAt: t0,
    });

    // Tab A types unsaved A1 into Alpha while agent writes G into Beta (R2).
    const liveWithA1 = Buffer.from(seeded.stateBase64, "base64");
    const liveDoc = new Y.Doc();
    liveDoc.clientID = 11;
    Y.applyUpdate(liveDoc, liveWithA1);
    liveDoc.transact(() => {
      const p0 = liveDoc.getXmlFragment("default").get(0) as Y.XmlElement;
      (p0.get(0) as Y.XmlText).insert(11, " A1");
    });
    const liveA1State = Y.encodeStateAsUpdate(liveDoc);
    liveDoc.destroy();
    await collab.applyUpdate(DOCUMENT_ID, liveA1State);

    // Agent updates SQL to R2 = base + G.
    const r2Body = "Alpha line.\n\nBeta line. G1";
    await getDb()
      .update(schema.documents)
      .set({
        content: r2Body,
        bodyRevision: 2,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(schema.documents.id, DOCUMENT_ID));
    await insertVersionRow({
      content: r2Body,
      bodyRevision: 2,
      groupKind: "agent_run",
      actorKind: "agent",
      createdAt: new Date().toISOString(),
    });

    // A's 500ms save merges into R3 = base + G1 + A1 (groupKind human_session).
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: "Alpha line. A1\n\nBeta line.",
          baseRevision: rev1,
          authoredBaseRevision: rev1,
          authoredBaseContent: baseBody,
          authoredCandidateContent: "Alpha line. A1\n\nBeta line.",
          editorSessionId: "tab-a-f1",
          editorEditGeneration: 1,
          historySessionId: "hist-f1",
          browserSaveAttemptId: "attempt-f1",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const rev3 = await currentRevision();
    const curLive = await collab.getState(DOCUMENT_ID);

    // A proposes merged R3 keeping A1 and adding G1 -> Rule (a) allows immediately!
    const adopted = await adopt({
      revision: rev3,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        curLive,
        ["Alpha line. A1", "Beta line. G1"],
        701,
      ),
    });
    expect(adopted.status).toBe("adopted");
    expect(body(adopted.stateBase64)).toContain("A1");
    expect(body(adopted.stateBase64)).toContain("G1");
  });

  it("Finding 2 & Rule (b): pre-deploy no-marker page stamps proven base on merged browser save so agent insert, replace, and delete all adopt", async () => {
    for (const kind of [
      "insert",
      "replace",
      "delete-word",
      "delete-paragraph",
    ] as const) {
      DOCUMENT_ID = `adopt-nomarker-${kind}-${++testRun}`;
      const baseBody = "Alpha one.\nBeta two.\nGamma three.\nDelta four.";
      const t0 = new Date(Date.now() - 2_000).toISOString();
      await getDb().insert(schema.documents).values({
        id: DOCUMENT_ID,
        ownerEmail: OWNER,
        title: "Pre-deploy page",
        content: baseBody,
        bodyRevision: 1,
        visibility: "private",
        createdAt: t0,
        updatedAt: t0,
      });
      await insertVersionRow({
        content: baseBody,
        bodyRevision: 1,
        groupKind: "human_session",
        actorKind: "human",
        createdAt: t0,
      });
      const rev1 = await currentRevision();

      // Raw pre-deploy live copy with NO marker, plus A's unsaved typing " A1".
      await seedRawCollabState(
        ["Alpha one. A1", "Beta two.", "Gamma three.", "Delta four."],
        new Date().toISOString(),
      );
      expect(
        (await collab.readSnapshotAdoptionState(DOCUMENT_ID))?.adoptedRevision,
      ).toBeNull();

      // Agent writes R2 via real edit-document as insert, replace, or delete.
      const agentEdit =
        kind === "insert"
          ? { find: "Gamma three.", replace: "Gamma three. AGENT_INS" }
          : kind === "replace"
            ? { find: "Gamma three.", replace: "Gamma REPLACED." }
            : kind === "delete-word"
              ? { find: " three.", replace: "" }
              : { find: "\nGamma three.", replace: "" };
      await runWithRequestContext({ userEmail: OWNER }, () =>
        editDocument.run(
          {
            id: DOCUMENT_ID,
            baseRevision: rev1,
            idempotencyKey: `f2-${kind}-${testRun}`,
            contextModeOverride: "off",
            edits: [agentEdit],
          },
          { caller: "mcp", userEmail: OWNER } as never,
        ),
      );

      // A's merged save commits R3 -> update-document stamps proven base rev1!
      await runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocument.run(
          {
            id: DOCUMENT_ID,
            content: "Alpha one. A1\nBeta two.\nGamma three.\nDelta four.",
            baseRevision: rev1,
            authoredBaseRevision: rev1,
            authoredBaseContent: baseBody,
            authoredCandidateContent:
              "Alpha one. A1\nBeta two.\nGamma three.\nDelta four.",
            editorSessionId: `tab-a-t2-${kind}`,
            editorEditGeneration: 1,
            historySessionId: `hist-t2-${kind}`,
            browserSaveAttemptId: `attempt-t2-${kind}`,
          },
          { caller: "frontend", userEmail: OWNER } as never,
        ),
      );
      const afterSaveState =
        await collab.readSnapshotAdoptionState(DOCUMENT_ID);
      expect(afterSaveState?.adoptedRevision).toBe(rev1);
      expect(afterSaveState?.adoptedBody).toBe(baseBody);

      const rev3 = await currentRevision();
      const curLive = await collab.getState(DOCUMENT_ID);
      const targetParas =
        kind === "insert"
          ? [
              "Alpha one. A1",
              "Beta two.",
              "Gamma three. AGENT_INS",
              "Delta four.",
            ]
          : kind === "replace"
            ? ["Alpha one. A1", "Beta two.", "Gamma REPLACED.", "Delta four."]
            : kind === "delete-word"
              ? ["Alpha one. A1", "Beta two.", "Gamma", "Delta four."]
              : ["Alpha one. A1", "Beta two.", "Delta four."];
      const adopted = await adopt({
        revision: rev3,
        adoptionUpdateBase64: buildBlindOverwriteProposal(
          curLive,
          targetParas,
          710,
        ),
      });
      expect(adopted.status).toBe("adopted");
      const finalLive = body(adopted.stateBase64);
      expect(finalLive).toContain("A1");
      const expectedPresent =
        kind === "insert"
          ? "AGENT_INS"
          : kind === "replace"
            ? "Gamma REPLACED."
            : "Alpha one. A1";
      const expectedAbsent =
        kind === "delete-word"
          ? "three."
          : kind === "delete-paragraph"
            ? "Gamma three."
            : "__NEVER_PRESENT__";
      expect(finalLive).toContain(expectedPresent);
      expect(finalLive).not.toContain(expectedAbsent);
    }
  });

  it("Finding 3 & Astra C: checks save's own authoredBaseRevision against refusedRevisions list even after SQL moves on, and records fallback merge base", async () => {
    const r1Body = "Alpha base.\nBeta base.\nGamma base.";
    await getDb()
      .update(schema.documents)
      .set({ content: r1Body, bodyRevision: 1 })
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const seeded = await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(20, [
            "Alpha base.",
            "Beta base.",
            "Gamma base.",
          ]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    expect(seeded.seeded).toBe(true);
    const rev1 = await currentRevision();

    // Tab A types unsaved A1 into Alpha.
    const liveDoc = new Y.Doc();
    liveDoc.clientID = 21;
    Y.applyUpdate(liveDoc, Buffer.from(seeded.stateBase64, "base64"));
    liveDoc.transact(() => {
      const p0 = liveDoc.getXmlFragment("default").get(0) as Y.XmlElement;
      (p0.get(0) as Y.XmlText).insert(11, " A1");
    });
    await collab.applyUpdate(DOCUMENT_ID, Y.encodeStateAsUpdate(liveDoc));
    liveDoc.destroy();

    // Agent writes R2 adding G1 to Beta via real edit-document.
    const r2Body = "Alpha base.\nBeta base. G1\nGamma base.";
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocument.run(
        {
          id: DOCUMENT_ID,
          baseRevision: rev1,
          idempotencyKey: `f3-agent-${testRun}`,
          contextModeOverride: "off",
          edits: [{ find: "Beta base.", replace: "Beta base. G1" }],
        },
        { caller: "mcp", userEmail: OWNER } as never,
      ),
    );
    const rev2 = await currentRevision();

    // B opens at R2 and proposes blind overwrite (drops A1) -> refused & R2 marked.
    const liveBeforeR2 = await collab.getState(DOCUMENT_ID);
    const refR2 = await adopt({
      revision: rev2,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        liveBeforeR2,
        ["Alpha base.", "Beta base. G1", "Gamma base."],
        720,
      ),
    });
    expect(refR2.status).toBe("stale");

    // SQL moves on to R3 (A saves A1 via real update-document, merged with G1).
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: "Alpha base. A1\nBeta base.\nGamma base.",
          baseRevision: rev1,
          authoredBaseRevision: rev1,
          authoredBaseContent: r1Body,
          authoredCandidateContent: "Alpha base. A1\nBeta base.\nGamma base.",
          editorSessionId: "tab-a-f3",
          editorEditGeneration: 1,
          historySessionId: "hist-a-f3",
          browserSaveAttemptId: "attempt-a-f3",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const rev3 = await currentRevision();
    // A types newer unsaved A2 so B's blind R3 proposal drops A2 and is also refused;
    // second refusal on R3 MUST NOT overwrite R2 in refusedRevisions!
    const liveBeforeR3Base = await collab.getState(DOCUMENT_ID);
    const liveDoc2 = new Y.Doc();
    liveDoc2.clientID = 22;
    Y.applyUpdate(liveDoc2, liveBeforeR3Base);
    liveDoc2.transact(() => {
      const p0 = liveDoc2.getXmlFragment("default").get(0) as Y.XmlElement;
      const t0 = p0.get(0) as Y.XmlText;
      t0.insert(t0.length, " A2");
    });
    await collab.applyUpdate(DOCUMENT_ID, Y.encodeStateAsUpdate(liveDoc2));
    liveDoc2.destroy();
    const liveBeforeR3 = await collab.getState(DOCUMENT_ID);
    const refR3 = await adopt({
      revision: rev3,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        liveBeforeR3,
        ["Alpha base. A1", "Beta base. G1", "Gamma base."],
        721,
      ),
    });
    expect(refR3.status).toBe("stale");
    const afterTwoRefusals =
      await collab.readSnapshotAdoptionState(DOCUMENT_ID);
    expect(afterTwoRefusals?.refusedRevisions).toContain(rev2);
    expect(afterTwoRefusals?.refusedRevisions).toContain(rev3);

    // B saves claiming authoredBaseRevision = rev2 (while SQL is at rev3!) without G1.
    // Guard MUST fire on rev2 and fall back to adopted marker rev1, keeping G1, A1, and B1!
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: "Alpha base. A1\nBeta base.\nGamma base. B1",
          baseRevision: rev2,
          authoredBaseRevision: rev2,
          authoredBaseContent: r2Body,
          authoredCandidateContent:
            "Alpha base. A1\nBeta base.\nGamma base. B1",
          editorSessionId: "tab-b-f3",
          editorEditGeneration: 1,
          historySessionId: "hist-f3",
          browserSaveAttemptId: "attempt-f3",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const [finalDoc] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(finalDoc.content).toContain("G1");
    expect(finalDoc.content).toContain("A1");
    expect(finalDoc.content).toContain("B1");

    // Astra C.4: intent row recorded fallback base revision (1), NOT refused rev 2!
    const intents = await getDb()
      .select()
      .from(schema.documentBodyIntents)
      .where(eq(schema.documentBodyIntents.documentId, DOCUMENT_ID));
    expect(intents.some((i) => i.authoredBaseRevision === 1)).toBe(true);
    expect(intents.some((i) => i.authoredBaseRevision === 2)).toBe(false);
  });

  it("Finding 4: title-only human_session row on same bodyRevision does not misclassify an agent edit", async () => {
    const oldTime = new Date(Date.now() - 30_000).toISOString();
    const agentTime = new Date(Date.now() - 15_000).toISOString();
    const titleTime = new Date(Date.now() - 2_000).toISOString();
    const liveOld = await seedRawCollabState(["Initial text."], oldTime);
    await getDb()
      .update(schema.documents)
      .set({
        title: "Renamed Title",
        content: "Agent replaced text.",
        bodyRevision: 1,
        updatedAt: titleTime,
      })
      .where(eq(schema.documents.id, DOCUMENT_ID));
    await insertVersionRow({
      content: "Agent replaced text.",
      bodyRevision: 1,
      groupKind: "agent_run",
      actorKind: "agent",
      createdAt: agentTime,
    });
    // Later title-only save writes a newer human_session row with the SAME bodyRevision = 1.
    await insertVersionRow({
      content: "Agent replaced text.",
      bodyRevision: 1,
      groupKind: "human_session",
      actorKind: "human",
      createdAt: titleTime,
    });

    const rev1 = await currentRevision();
    const res = await adopt({
      revision: rev1,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        liveOld,
        ["Agent replaced text."],
        730,
      ),
    });
    expect(res.status).toBe("adopted");
    expect(body(res.stateBase64)).toContain("Agent replaced text.");
  });

  it("T5: merged R3 + newer unsaved A2 refuses B's blind proposal (and marks R3) while adopting A's merged proposal", async () => {
    const r1Body = "Alpha.\n\nBeta.";
    await getDb()
      .update(schema.documents)
      .set({ content: r1Body, bodyRevision: 1 })
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const seeded = await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(30, ["Alpha.", "Beta."]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    expect(seeded.seeded).toBe(true);

    // Live has A1 + newer unsaved A2.
    const d = new Y.Doc();
    d.clientID = 31;
    Y.applyUpdate(d, Buffer.from(seeded.stateBase64, "base64"));
    d.transact(() => {
      const p0 = d.getXmlFragment("default").get(0) as Y.XmlElement;
      (p0.get(0) as Y.XmlText).insert(6, " A1 A2");
    });
    await collab.applyUpdate(DOCUMENT_ID, Y.encodeStateAsUpdate(d));
    d.destroy();

    // SQL has merged R3 = Alpha. A1 + Beta. G1 (missing A2!).
    const r3Body = "Alpha. A1\n\nBeta. G1";
    await getDb()
      .update(schema.documents)
      .set({
        content: r3Body,
        bodyRevision: 3,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(schema.documents.id, DOCUMENT_ID));
    await insertVersionRow({
      content: r3Body,
      bodyRevision: 3,
      groupKind: "human_session",
      actorKind: "human",
      createdAt: new Date().toISOString(),
    });
    const rev3 = await currentRevision();

    // Tab B proposes blind R3 (drops A2) -> REFUSED & R3 marked in refusedRevisions!
    const curLive1 = await collab.getState(DOCUMENT_ID);
    const bBlind = await adopt({
      revision: rev3,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        curLive1,
        ["Alpha. A1", "Beta. G1"],
        740,
      ),
    });
    expect(bBlind.status).toBe("stale");
    expect(
      (await collab.readSnapshotAdoptionState(DOCUMENT_ID))?.refusedRevisions,
    ).toContain(rev3);

    // Tab A proposes merged R3 keeping A1 A2 + G1 -> ADOPTED and R3 cleared from refusedRevisions!
    const curLive2 = await collab.getState(DOCUMENT_ID);
    const aMerged = await adopt({
      revision: rev3,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        curLive2,
        ["Alpha. A1 A2", "Beta. G1"],
        741,
      ),
    });
    expect(aMerged.status).toBe("adopted");
    expect(body(aMerged.stateBase64)).toContain("A1 A2");
    expect(body(aMerged.stateBase64)).toContain("G1");
    expect(
      (await collab.readSnapshotAdoptionState(DOCUMENT_ID))?.refusedRevisions,
    ).not.toContain(rev3);
  });

  it("Astra A: refuses blind proposal that keeps a trailing empty paragraph while dropping unsaved typing", async () => {
    const r1Body = "Tuesday\n\nDraft";
    await getDb()
      .update(schema.documents)
      .set({ content: r1Body, bodyRevision: 1 })
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const seeded = await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(40, ["Tuesday", "Draft"]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    expect(seeded.seeded).toBe(true);

    // Live has A's " finished" + trailing empty paragraph (press Enter).
    const liveWithEnter = Buffer.from(seeded.stateBase64, "base64");
    const d = new Y.Doc();
    d.clientID = 41;
    Y.applyUpdate(d, liveWithEnter);
    d.transact(() => {
      const frag = d.getXmlFragment("default");
      const p1 = frag.get(1) as Y.XmlElement;
      (p1.get(0) as Y.XmlText).insert(5, " finished");
      frag.insert(frag.length, [new Y.XmlElement("paragraph")]);
    });
    await collab.applyUpdate(DOCUMENT_ID, Y.encodeStateAsUpdate(d));
    d.destroy();

    // Agent updates para 1 -> R2 = "Wednesday\n\nDraft".
    const r2Body = "Wednesday\n\nDraft";
    await getDb()
      .update(schema.documents)
      .set({
        content: r2Body,
        bodyRevision: 2,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(schema.documents.id, DOCUMENT_ID));
    await insertVersionRow({
      content: r2Body,
      bodyRevision: 2,
      groupKind: "agent_run",
      actorKind: "agent",
      createdAt: new Date().toISOString(),
    });
    const rev2 = await currentRevision();

    // Blind proposal drops " finished" while keeping the trailing empty paragraph
    // so proposal != SQL, yet it MUST still be refused!
    const curLive = await collab.getState(DOCUMENT_ID);
    const blindWithEmpty = await adopt({
      revision: rev2,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        curLive,
        ["Wednesday", "Draft", ""],
        750,
      ),
    });
    expect(blindWithEmpty.status).toBe("stale");
    expect(body(blindWithEmpty.stateBase64)).toContain("finished");
  });

  it("Astra B, D, E, F: seedUnwrittenPage stamps marker, History restore reaches open page, agent clear backs up idempotently", async () => {
    // Astra B: server-side seedUnwrittenPage stamps marker on first load.
    expect(
      await runWithRequestContext({ userEmail: OWNER }, () =>
        seedUnwrittenPage(DOCUMENT_ID),
      ),
    ).toBe(true);
    const seededState = await collab.readSnapshotAdoptionState(DOCUMENT_ID);
    expect(seededState?.adoptedRevision).toBe(await currentRevision());
    expect(seededState?.adoptedBody).toBe("Outside paragraph.");

    // Astra D: legacy restore without bodyRevision still adopts on an open page
    // even if live was edited 2 seconds earlier, backing up live to History.
    DOCUMENT_ID = `adopt-restore-${++testRun}`;
    const recentTyping = new Date(Date.now() - 2_000).toISOString();
    const restoreTime = new Date(Date.now() - 500).toISOString();
    await getDb().insert(schema.documents).values({
      id: DOCUMENT_ID,
      ownerEmail: OWNER,
      title: "Restored page",
      content: "Restored old version.",
      bodyRevision: 2,
      visibility: "private",
      createdAt: recentTyping,
      updatedAt: restoreTime,
    });
    const liveBeforeRestore = await seedRawCollabState(
      ["Live text right before restore."],
      recentTyping,
    );
    await getDb()
      .insert(schema.documentVersions)
      .values({
        id: `legacy-restore-${testRun}`,
        ownerEmail: OWNER,
        documentId: DOCUMENT_ID,
        title: "Restored page",
        content: "Restored old version.",
        bodyRevision: null,
        groupId: `restore-grp-${testRun}`,
        groupKind: "operation",
        actorKind: "human",
        origin: "frontend",
        operation: "restore-document-version",
        checkpointKind: "after",
        createdAt: restoreTime,
        updatedAt: restoreTime,
      });
    const revRestore = await currentRevision();
    const restored = await adopt({
      revision: revRestore,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        liveBeforeRestore,
        ["Restored old version."],
        760,
      ),
    });
    expect(restored.status).toBe("adopted");
    expect(body(restored.stateBase64)).toContain("Restored old version.");

    // Astra E + F: agent clears a pre-deploy (no-marker) page after idle live ->
    // live text backed up once (stable id) and cleared cleanly.
    DOCUMENT_ID = `adopt-clear-${++testRun}`;
    const staleTime = new Date(Date.now() - 30_000).toISOString();
    const clearTime = new Date(Date.now() - 1_000).toISOString();
    await getDb().insert(schema.documents).values({
      id: DOCUMENT_ID,
      ownerEmail: OWNER,
      title: "Cleared page",
      content: "",
      bodyRevision: 2,
      visibility: "private",
      createdAt: staleTime,
      updatedAt: clearTime,
    });
    const liveBeforeClear = await seedRawCollabState(
      ["Old stale live text before agent clear."],
      staleTime,
    );
    await insertVersionRow({
      content: "",
      bodyRevision: 2,
      groupKind: "agent_run",
      actorKind: "agent",
      createdAt: clearTime,
    });
    const revClear = await currentRevision();
    const cleared = await adopt({
      revision: revClear,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        liveBeforeClear,
        [""],
        770,
      ),
    });
    expect(cleared.status).toBe("adopted");
    const backups = (
      await getDb()
        .select()
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, DOCUMENT_ID))
    ).filter((v) => v.operation === "collab-before-adopt");
    expect(backups).toHaveLength(1);
    expect(backups[0]?.id).toMatch(/^collab-before-adopt:[a-f0-9]{32}$/);
  });

  it("Rule (d): clean browser save whose text live already holds is NOT marked refused, so A's next save succeeds cleanly", async () => {
    const r0Body = "Start paragraph.";
    const r1Body = "Start paragraph. A1";
    await getDb()
      .update(schema.documents)
      .set({ content: r0Body, bodyRevision: 0 })
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const rev0 = await currentRevision();
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: r1Body,
          baseRevision: rev0,
          authoredBaseRevision: rev0,
          authoredBaseContent: r0Body,
          authoredCandidateContent: r1Body,
          editorSessionId: "tab-a-clean",
          editorEditGeneration: 1,
          historySessionId: "hist-clean",
          browserSaveAttemptId: "attempt-clean-1",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    // Live already holds A1 + newer unsaved A2 (no marker yet).
    const liveA1A2 = await seedRawCollabState(
      ["Start paragraph. A1 A2"],
      new Date().toISOString(),
    );
    const rev1 = await currentRevision();

    // Tab B proposes blind R1 (drops A2) -> refused, NOT marked because live holds R1!
    const ref = await adopt({
      revision: rev1,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        liveA1A2,
        [r1Body],
        780,
      ),
    });
    expect(ref.status).toBe("stale");
    expect(
      (await collab.readSnapshotAdoptionState(DOCUMENT_ID))?.refusedRevisions,
    ).toEqual([]);

    // A's own next save of A2 claiming authoredBaseRevision = rev1 saves directly to page!
    const saveRes = (await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: "Start paragraph. A1 A2",
          baseRevision: rev1,
          authoredBaseRevision: rev1,
          authoredBaseContent: r1Body,
          authoredCandidateContent: "Start paragraph. A1 A2",
          editorSessionId: "tab-a-clean",
          editorEditGeneration: 2,
          historySessionId: "hist-clean",
          browserSaveAttemptId: "attempt-clean",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    )) as { preservationRequired?: boolean };
    expect(saveRes.preservationRequired).toBeFalsy();
    const [docRow] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(docRow.content).toBe("Start paragraph. A1 A2");
  });

  it("Astra C.3 & 4a: malformed collab state preserves into History, while a DB read error fails cleanly so the transaction rolls back", async () => {
    const rev0 = await currentRevision();

    // Case 1: malformed Yjs state (CollabStateMalformedError) preserves candidate into History.
    const spyMalformed = vi
      .spyOn(collab, "readSnapshotAdoptionState")
      .mockRejectedValueOnce(
        new collab.CollabStateMalformedError(
          DOCUMENT_ID,
          "yjs",
          "corrupt yjs payload",
        ),
      );
    try {
      const saveRes = (await runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocument.run(
          {
            id: DOCUMENT_ID,
            content: "Outside paragraph. Malformed edit.",
            baseRevision: rev0,
            authoredBaseRevision: rev0,
            authoredBaseContent: "Outside paragraph.",
            authoredCandidateContent: "Outside paragraph. Malformed edit.",
            editorSessionId: "tab-c3-malformed",
            editorEditGeneration: 1,
            historySessionId: "hist-c3-malformed",
            browserSaveAttemptId: "attempt-c3-malformed",
          },
          { caller: "frontend", userEmail: OWNER } as never,
        ),
      )) as { preservationRequired?: boolean };
      expect(saveRes.preservationRequired).toBe(true);
      const [docRow] = await getDb()
        .select()
        .from(schema.documents)
        .where(eq(schema.documents.id, DOCUMENT_ID));
      expect(docRow.content).toBe("Outside paragraph.");
      const versions = await getDb()
        .select()
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, DOCUMENT_ID));
      expect(versions.some((v) => v.content.includes("Malformed edit."))).toBe(
        true,
      );
    } finally {
      spyMalformed.mockRestore();
    }

    // Case 2: real DB read error rethrows cleanly (never hits 25P02 inside catch)
    // and leaves SQL untouched so the browser keeps its draft and retries.
    const spyDbErr = vi
      .spyOn(collab, "readSnapshotAdoptionState")
      .mockRejectedValueOnce(new Error("simulated db read failure"));
    try {
      await expect(
        runWithRequestContext({ userEmail: OWNER }, () =>
          updateDocument.run(
            {
              id: DOCUMENT_ID,
              content: "Outside paragraph. Db error edit.",
              baseRevision: rev0,
              authoredBaseRevision: rev0,
              authoredBaseContent: "Outside paragraph.",
              authoredCandidateContent: "Outside paragraph. Db error edit.",
              editorSessionId: "tab-c3-dberr",
              editorEditGeneration: 1,
              historySessionId: "hist-c3-dberr",
              browserSaveAttemptId: "attempt-c3-dberr",
            },
            { caller: "frontend", userEmail: OWNER } as never,
          ),
        ),
      ).rejects.toThrow("simulated db read failure");
      const [docRow] = await getDb()
        .select()
        .from(schema.documents)
        .where(eq(schema.documents.id, DOCUMENT_ID));
      expect(docRow.content).toBe("Outside paragraph.");
    } finally {
      spyDbErr.mockRestore();
    }
  });
});
