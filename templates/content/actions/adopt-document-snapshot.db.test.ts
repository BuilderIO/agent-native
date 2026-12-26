import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { getDbExec } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server";
import { and, eq } from "drizzle-orm";
import {
  afterAll,
  afterEach,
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

// Most of these pages have a History that accounts for every step, so the
// server takes the saved page in itself. The rules for a page where it can't
// are tested by turning that off.
const history = vi.hoisted(() => ({ hasGap: false }));
vi.mock("../server/lib/live-page.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../server/lib/live-page.js")>();
  return {
    ...actual,
    livePageWithUnseenWrites: (
      args: Parameters<typeof actual.livePageWithUnseenWrites>[0],
    ) =>
      history.hasGap
        ? Promise.resolve(null)
        : actual.livePageWithUnseenWrites(args),
  };
});
afterEach(() => {
  history.hasGap = false;
});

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
  const rows = await getDb()
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.id, DOCUMENT_ID));
  const row = rows.shift();
  if (!row) throw new Error("Expected a saved page");
  return documentRevisionToken(row.bodyRevision, row.content);
}

function adopt(
  input: {
    revision: string;
    adoptionUpdateBase64: string;
    mergeOnServer?: "first" | "only";
  },
  options: { userEmail?: string; caller?: "frontend" } = {},
) {
  const userEmail = options.userEmail ?? OWNER;
  return runWithRequestContext({ userEmail }, () =>
    adoptDocumentSnapshot.run(
      { id: DOCUMENT_ID, mergeOnServer: "first", ...input },
      {
        caller: options.caller ?? "frontend",
        userEmail,
      } as never,
    ),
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
          liveCopyAware: true,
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
    const beforeGapState = await collab.getState(DOCUMENT_ID);
    const incEditBase64 = buildBlindOverwriteProposal(
      beforeGapState,
      ["Committed REPLACED2."],
      302,
    );
    await collab.applyUpdate(DOCUMENT_ID, Buffer.from(incEditBase64, "base64"));
    await getDbExec().execute({
      sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
      args: [new Date(Date.now() + 200).toISOString(), DOCUMENT_ID],
    });
    const liveWithReplacement = await collab.getState(DOCUMENT_ID);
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
    history.hasGap = true;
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
    expect(body(resDel.stateBase64).replaceAll(' indent="0"', "")).toBe(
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
          liveCopyAware: true,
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
          liveCopyAware: true,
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
    history.hasGap = true;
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
      const mergedSaveRes = (await runWithRequestContext(
        { userEmail: OWNER },
        () =>
          updateDocument.run(
            {
              id: DOCUMENT_ID,
              content: "Alpha one. A1\nBeta two.\nGamma three.\nDelta four.",
              baseRevision: rev1,
              authoredBaseRevision: rev1,
              liveCopyAware: true,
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
      )) as { preservationRequired?: boolean; content?: string };
      expect(Boolean(mergedSaveRes.preservationRequired)).toBe(
        kind === "delete-paragraph",
      );
      expect(
        kind === "delete-paragraph" ||
          (mergedSaveRes.content ?? "").includes("A1"),
      ).toBe(true);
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
    history.hasGap = true;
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
          liveCopyAware: true,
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
          liveCopyAware: true,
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
    // oracle-change: Use the deployed checkpoint ID so mixed servers deduplicate the same recovery.
    expect(backups[0]?.id).toMatch(/^collab-before-adopt:[a-f0-9]{64}$/);
  });

  it("Rule (d): clean browser save whose text live already holds is NOT marked refused, so A's next save succeeds cleanly", async () => {
    history.hasGap = true;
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
          liveCopyAware: true,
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
          liveCopyAware: true,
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

  it("Astra C.3 & 4a: malformed collab state still saves on the editor's own base, while a DB read error fails cleanly so the transaction rolls back", async () => {
    const rev0 = await currentRevision();

    // Case 1: malformed Yjs state (CollabStateMalformedError) saves as a page without a marker does.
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
            liveCopyAware: true,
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
      expect(saveRes.preservationRequired).toBeUndefined();
      const [docRow] = await getDb()
        .select()
        .from(schema.documents)
        .where(eq(schema.documents.id, DOCUMENT_ID));
      expect(docRow.content).toBe("Outside paragraph. Malformed edit.");
    } finally {
      spyMalformed.mockRestore();
    }

    const rev1 = await currentRevision();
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
              content: "Outside paragraph. Malformed edit. Db error edit.",
              baseRevision: rev1,
              authoredBaseRevision: rev1,
              liveCopyAware: true,
              authoredBaseContent: "Outside paragraph. Malformed edit.",
              authoredCandidateContent:
                "Outside paragraph. Malformed edit. Db error edit.",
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
      expect(docRow.content).toBe("Outside paragraph. Malformed edit.");
    } finally {
      spyDbErr.mockRestore();
    }
  });

  it("Item A: stamps only a base live holds across 2 agent edits, 3 agent edits, and 2 edits in 1 History group", async () => {
    history.hasGap = true;
    const scenarios = ["two-edits", "three-edits", "one-group"] as const;
    for (const mode of scenarios) {
      DOCUMENT_ID = `item-a-${mode}-${++testRun}`;
      const r0 = "Seed line.";
      const r1 = "P1 alpha\nP2 beta\nP3 gamma\nP4 delta";
      await getDb()
        .insert(schema.documents)
        .values({
          id: DOCUMENT_ID,
          ownerEmail: OWNER,
          title: `Item A ${mode}`,
          content: r0,
          bodyRevision: 0,
          visibility: "private",
          createdAt: new Date(Date.now() - 60_000).toISOString(),
          updatedAt: new Date(Date.now() - 60_000).toISOString(),
        });
      await runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocument.run(
          {
            id: DOCUMENT_ID,
            content: r1,
            baseRevision: documentRevisionToken(0, r0),
            authoredBaseRevision: documentRevisionToken(0, r0),
            liveCopyAware: true,
            authoredBaseContent: r0,
            authoredCandidateContent: r1,
            editorSessionId: `sa-${mode}`,
            editorEditGeneration: 1,
            historySessionId: `ha-${mode}`,
            browserSaveAttemptId: `aa-${mode}`,
          },
          { caller: "frontend", userEmail: OWNER } as never,
        ),
      );
      const rev1 = await currentRevision();
      // Unmarked live copy holds R1 + unsaved HUMAN typing.
      await seedRawCollabState(
        ["P1 alpha HUMAN", "P2 beta", "P3 gamma", "P4 delta"],
        new Date(Date.now() + 2_000).toISOString(),
      );

      // Agent makes R2 (AG1) and R3 (AG2) (and R4 AG3 for three-edits).
      await runWithRequestContext({ userEmail: OWNER }, () =>
        editDocument.run(
          {
            id: DOCUMENT_ID,
            baseRevision: rev1,
            idempotencyKey: `a1-${mode}-${testRun}`,
            contextModeOverride: "off",
            edits: [{ find: "P2 beta", replace: "P2 beta AG1" }],
          },
          { caller: "mcp", userEmail: OWNER } as never,
        ),
      );
      const rev2 = await currentRevision();
      await runWithRequestContext({ userEmail: OWNER }, () =>
        editDocument.run(
          {
            id: DOCUMENT_ID,
            baseRevision: rev2,
            idempotencyKey: `a2-${mode}-${testRun}`,
            contextModeOverride: "off",
            edits: [{ find: "P3 gamma", replace: "P3 gamma AG2" }],
          },
          { caller: "mcp", userEmail: OWNER } as never,
        ),
      );
      if (mode === "three-edits") {
        const rev3Mid = await currentRevision();
        await runWithRequestContext({ userEmail: OWNER }, () =>
          editDocument.run(
            {
              id: DOCUMENT_ID,
              baseRevision: rev3Mid,
              idempotencyKey: `a3-${mode}-${testRun}`,
              contextModeOverride: "off",
              edits: [{ find: "P4 delta", replace: "P4 delta AG3" }],
            },
            { caller: "mcp", userEmail: OWNER } as never,
          ),
        );
      } else if (mode === "one-group") {
        // Put R2 and R3 into the same History group.
        const sharedGrp = `shared-agent-grp-${testRun}`;
        await getDb()
          .update(schema.documentVersions)
          .set({ groupId: sharedGrp })
          .where(
            and(
              eq(schema.documentVersions.documentId, DOCUMENT_ID),
              eq(schema.documentVersions.actorKind, "agent"),
            ),
          );
      }

      const [dLatest] = await getDb()
        .select()
        .from(schema.documents)
        .where(eq(schema.documents.id, DOCUMENT_ID));
      const revLatest = documentRevisionToken(
        dLatest.bodyRevision,
        dLatest.content,
      );
      await getDbExec().execute({
        sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
        args: [new Date(Date.now() + 2_000).toISOString(), DOCUMENT_ID],
      });

      const curState = await collab.getState(DOCUMENT_ID);
      const ref = await adopt({
        revision: revLatest,
        adoptionUpdateBase64: buildBlindOverwriteProposal(
          curState,
          dLatest.content.split("\n"),
          810,
        ),
      });
      expect(ref.status).toBe("stale");
      const stamped = await collab.readSnapshotAdoptionState(DOCUMENT_ID);
      expect(stamped?.adoptedRevision).toBe(rev1);

      const cand = "P1 alpha HUMAN NEXT\nP2 beta\nP3 gamma\nP4 delta";
      const nextSave = (await runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocument.run(
          {
            id: DOCUMENT_ID,
            content: cand,
            baseRevision: revLatest,
            authoredBaseRevision: revLatest,
            liveCopyAware: true,
            authoredBaseContent: dLatest.content,
            authoredCandidateContent: cand,
            editorSessionId: `sb-${mode}`,
            editorEditGeneration: 2,
            historySessionId: `hb-${mode}`,
            browserSaveAttemptId: `ab-${mode}`,
          },
          { caller: "frontend", userEmail: OWNER } as never,
        ),
      )) as { preservationRequired?: boolean };
      expect(nextSave.preservationRequired).toBeFalsy();
      const [dFinal] = await getDb()
        .select()
        .from(schema.documents)
        .where(eq(schema.documents.id, DOCUMENT_ID));
      expect(dFinal.content).toContain("AG1");
      expect(dFinal.content).toContain("AG2");
      expect(dFinal.content).toContain("HUMAN");
      expect(dFinal.content).toContain("NEXT");
      expect(mode !== "three-edits" || dFinal.content.includes("AG3")).toBe(
        true,
      );
    }
  });

  it("Item B & Item 2: clean browser save missing from live adopts with backup when older or merges when younger, and never undoes a post-save deletion", async () => {
    // B1: live=R0 (older than A's clean save R1), A closes -> B adopts R1 with backup, A's words survive B's next save.
    DOCUMENT_ID = `item-b1-${++testRun}`;
    const r0 = "P1 alpha\nP2 beta";
    const r1 = "P1 alpha SAVED_BY_A\nP2 beta";
    const tOld = new Date(Date.now() - 60_000).toISOString();
    const tSave = new Date(Date.now() - 20_000).toISOString();
    await getDb().insert(schema.documents).values({
      id: DOCUMENT_ID,
      ownerEmail: OWNER,
      title: "B1",
      content: r0,
      bodyRevision: 0,
      visibility: "private",
      createdAt: tOld,
      updatedAt: tOld,
    });
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: r1,
          baseRevision: documentRevisionToken(0, r0),
          authoredBaseRevision: documentRevisionToken(0, r0),
          liveCopyAware: true,
          authoredBaseContent: r0,
          authoredCandidateContent: r1,
          editorSessionId: "sb1-a",
          editorEditGeneration: 1,
          historySessionId: "hb1-a",
          browserSaveAttemptId: "ab1-a",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    await getDb()
      .update(schema.documents)
      .set({ updatedAt: tSave })
      .where(eq(schema.documents.id, DOCUMENT_ID));
    await getDbExec().execute({
      sql: "UPDATE document_versions SET created_at = ?, updated_at = ? WHERE document_id = ? AND body_revision = 1",
      args: [tSave, tSave, DOCUMENT_ID],
    });
    const stB1 = await seedRawCollabState(["P1 alpha", "P2 beta"], tOld);
    const revB1 = await currentRevision();
    const resB1 = await adopt({
      revision: revB1,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        stB1,
        ["P1 alpha SAVED_BY_A", "P2 beta"],
        820,
      ),
    });
    expect(resB1.status).toBe("adopted");
    expect(body(resB1.stateBase64)).toContain("SAVED_BY_A");
    // B saves on top of R1 -> SAVED_BY_A stays in SQL.
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: "P1 alpha SAVED_BY_A\nP2 beta B_EDIT",
          baseRevision: revB1,
          authoredBaseRevision: revB1,
          liveCopyAware: true,
          authoredBaseContent: r1,
          authoredCandidateContent: "P1 alpha SAVED_BY_A\nP2 beta B_EDIT",
          editorSessionId: "sb1-b",
          editorEditGeneration: 2,
          historySessionId: "hb1-b",
          browserSaveAttemptId: "ab1-b",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const [dB1End] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(dB1End.content).toContain("SAVED_BY_A");
    expect(dB1End.content).toContain("B_EDIT");

    // B2: live = R0 + B's own unsaved word (younger than save) -> refuses & stamps R0, B's next save merges both!
    DOCUMENT_ID = `item-b2-${++testRun}`;
    await getDb().insert(schema.documents).values({
      id: DOCUMENT_ID,
      ownerEmail: OWNER,
      title: "B2",
      content: r0,
      bodyRevision: 0,
      visibility: "private",
      createdAt: tOld,
      updatedAt: tOld,
    });
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: r1,
          baseRevision: documentRevisionToken(0, r0),
          authoredBaseRevision: documentRevisionToken(0, r0),
          liveCopyAware: true,
          authoredBaseContent: r0,
          authoredCandidateContent: r1,
          editorSessionId: "sb2-a",
          editorEditGeneration: 1,
          historySessionId: "hb2-a",
          browserSaveAttemptId: "ab2-a",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const revB2 = await currentRevision();
    const stB2 = await seedRawCollabState(
      ["P1 alpha", "P2 beta B_UNSAVED"],
      new Date(Date.now() + 2_000).toISOString(),
    );
    const resB2 = await adopt({
      revision: revB2,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        stB2,
        ["P1 alpha SAVED_BY_A", "P2 beta"],
        821,
      ),
    });
    expect(resB2.status).toBe("stale");
    expect(body(resB2.stateBase64)).toContain("B_UNSAVED");
    const saveB2 = (await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: "P1 alpha\nP2 beta B_UNSAVED",
          baseRevision: revB2,
          authoredBaseRevision: revB2,
          liveCopyAware: true,
          authoredBaseContent: r1,
          authoredCandidateContent: "P1 alpha\nP2 beta B_UNSAVED",
          editorSessionId: "sb2-b",
          editorEditGeneration: 2,
          historySessionId: "hb2-b",
          browserSaveAttemptId: "ab2-b",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    )) as { preservationRequired?: boolean };
    expect(saveB2.preservationRequired).toBeFalsy();
    const [dB2End] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(dB2End.content).toContain("SAVED_BY_A");
    expect(dB2End.content).toContain("B_UNSAVED");

    // Item 2: marker "Plan", clean browser save "Plan now please", live "Plan now" (deleted "please" after save)
    // must NOT undo deletion via marker_proposal_preserves_live!
    DOCUMENT_ID = `item-2-${++testRun}`;
    await getDb().insert(schema.documents).values({
      id: DOCUMENT_ID,
      ownerEmail: OWNER,
      title: "Item 2",
      content: "Plan",
      bodyRevision: 0,
      visibility: "private",
      createdAt: tOld,
      updatedAt: tOld,
    });
    const revPlan0 = documentRevisionToken(0, "Plan");
    await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(822, ["Plan"]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: "Plan now please",
          baseRevision: revPlan0,
          authoredBaseRevision: revPlan0,
          liveCopyAware: true,
          authoredBaseContent: "Plan",
          authoredCandidateContent: "Plan now please",
          editorSessionId: "s2-a",
          editorEditGeneration: 1,
          historySessionId: "h2-a",
          browserSaveAttemptId: "a2-a",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    // Live moved on to "Plan now" (deleted "please") while marker stays at "Plan".
    const curPlanState = await collab.getState(DOCUMENT_ID);
    await collab.applyUpdate(
      DOCUMENT_ID,
      Buffer.from(
        buildBlindOverwriteProposal(curPlanState, ["Plan now"], 823),
        "base64",
      ),
    );
    await getDbExec().execute({
      sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
      args: [new Date(Date.now() + 2_000).toISOString(), DOCUMENT_ID],
    });
    const revPlan1 = await currentRevision();
    const stPlan = await collab.getState(DOCUMENT_ID);
    const resPlan = await adopt({
      revision: revPlan1,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        stPlan,
        ["Plan now please"],
        824,
      ),
    });
    expect(resPlan.status).toBe("stale");
    expect(body(resPlan.stateBase64)).toBe("<paragraph>Plan now</paragraph>");
  });

  it("Item 3: autosave before adoption falls back to marker for outside write in (marker, claimed], but keeps deletion for browser-only writes", async () => {
    // 3a: Outside write side — marker at R1, agent writes R2 (G), browser autosaves claiming R2 without G BEFORE adoption answers.
    DOCUMENT_ID = `item-3-outside-${++testRun}`;
    const r1 = "P1 alpha\nP2 beta";
    await getDb()
      .insert(schema.documents)
      .values({
        id: DOCUMENT_ID,
        ownerEmail: OWNER,
        title: "Item 3a",
        content: r1,
        bodyRevision: 1,
        visibility: "private",
        createdAt: new Date(Date.now() - 30_000).toISOString(),
        updatedAt: new Date(Date.now() - 30_000).toISOString(),
      });
    await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(830, ["P1 alpha", "P2 beta"]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const rev1 = await currentRevision();
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocument.run(
        {
          id: DOCUMENT_ID,
          baseRevision: rev1,
          idempotencyKey: `ag-3a-${testRun}`,
          contextModeOverride: "off",
          edits: [{ find: "P2 beta", replace: "P2 beta AGENT_G" }],
        },
        { caller: "mcp", userEmail: OWNER } as never,
      ),
    );
    const [d2] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const rev2 = documentRevisionToken(d2.bodyRevision, d2.content);
    // R2 is NOT in refusedRevisions yet; browser autosaves claiming R2 with live text lacking AGENT_G!
    const cand3a = "P1 alpha HUMAN_AUTOSAVE\nP2 beta";
    const save3a = (await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: cand3a,
          baseRevision: rev2,
          authoredBaseRevision: rev2,
          liveCopyAware: true,
          authoredBaseContent: d2.content,
          authoredCandidateContent: cand3a,
          editorSessionId: "s3a",
          editorEditGeneration: 1,
          historySessionId: "h3a",
          browserSaveAttemptId: "a3a",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    )) as { preservationRequired?: boolean };
    expect(save3a.preservationRequired).toBeFalsy();
    const [d3aEnd] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(d3aEnd.content).toContain("AGENT_G");
    expect(d3aEnd.content).toContain("HUMAN_AUTOSAVE");

    // 3b: Browser-only side — marker merely late at R1, browser saved R2 ("Plan now please"),
    // user deletes "please" and saves claiming R2 -> deletion MUST succeed, NOT bring "please" back!
    DOCUMENT_ID = `item-3-browser-${++testRun}`;
    await getDb()
      .insert(schema.documents)
      .values({
        id: DOCUMENT_ID,
        ownerEmail: OWNER,
        title: "Item 3b",
        content: "Plan",
        bodyRevision: 1,
        visibility: "private",
        createdAt: new Date(Date.now() - 30_000).toISOString(),
        updatedAt: new Date(Date.now() - 30_000).toISOString(),
      });
    await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(831, ["Plan"]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const rev3b1 = await currentRevision();
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: "Plan now please",
          baseRevision: rev3b1,
          authoredBaseRevision: rev3b1,
          liveCopyAware: true,
          authoredBaseContent: "Plan",
          authoredCandidateContent: "Plan now please",
          editorSessionId: "s3b",
          editorEditGeneration: 1,
          historySessionId: "h3b",
          browserSaveAttemptId: "a3b-1",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const rev3b2 = await currentRevision();
    const save3b = (await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: "Plan now",
          baseRevision: rev3b2,
          authoredBaseRevision: rev3b2,
          liveCopyAware: true,
          authoredBaseContent: "Plan now please",
          authoredCandidateContent: "Plan now",
          editorSessionId: "s3b",
          editorEditGeneration: 2,
          historySessionId: "h3b",
          browserSaveAttemptId: "a3b-2",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    )) as { preservationRequired?: boolean };
    expect(save3b.preservationRequired).toBeFalsy();
    const [d3bEnd] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(d3bEnd.content).toBe("Plan now");
  });

  it("Item 4: delayed old save claiming a revision that was refused before later being adopted cannot strip the outside edit", async () => {
    history.hasGap = true;
    DOCUMENT_ID = `item-4-${++testRun}`;
    const r1 = "P1 alpha\nP2 beta";
    await getDb()
      .insert(schema.documents)
      .values({
        id: DOCUMENT_ID,
        ownerEmail: OWNER,
        title: "Item 4",
        content: r1,
        bodyRevision: 1,
        visibility: "private",
        createdAt: new Date(Date.now() - 60_000).toISOString(),
        updatedAt: new Date(Date.now() - 60_000).toISOString(),
      });
    await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(840, ["P1 alpha", "P2 beta"]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const rev1 = await currentRevision();
    // Agent writes R2 with AGENT_G.
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocument.run(
        {
          id: DOCUMENT_ID,
          baseRevision: rev1,
          idempotencyKey: `ag-4-${testRun}`,
          contextModeOverride: "off",
          edits: [{ find: "P2 beta", replace: "P2 beta AGENT_G" }],
        },
        { caller: "mcp", userEmail: OWNER } as never,
      ),
    );
    const [d2] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const rev2 = documentRevisionToken(d2.bodyRevision, d2.content);
    // Live has unsaved typing -> R2 is refused first.
    const st1 = await collab.getState(DOCUMENT_ID);
    await collab.applyUpdate(
      DOCUMENT_ID,
      Buffer.from(
        buildBlindOverwriteProposal(
          st1,
          ["P1 alpha LIVE_TYPING", "P2 beta"],
          841,
        ),
        "base64",
      ),
    );
    await getDbExec().execute({
      sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
      args: [new Date(Date.now() + 2_000).toISOString(), DOCUMENT_ID],
    });
    const ref = await adopt({
      revision: rev2,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        await collab.getState(DOCUMENT_ID),
        ["P1 alpha", "P2 beta AGENT_G"],
        842,
      ),
    });
    expect(ref.status).toBe("stale");
    // Later, live becomes idle and R2 IS adopted (clearing active refusedRevisions, keeping everRefusedRevisions!).
    await getDbExec().execute({
      sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
      args: [new Date(Date.now() - 40_000).toISOString(), DOCUMENT_ID],
    });
    const adp = await adopt({
      revision: rev2,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        await collab.getState(DOCUMENT_ID),
        ["P1 alpha", "P2 beta AGENT_G"],
        843,
      ),
    });
    expect(adp.status).toBe("adopted");
    const stAfterAdopt = await collab.readSnapshotAdoptionState(DOCUMENT_ID);
    expect(stAfterAdopt?.refusedRevisions).toEqual([]);
    expect(stAfterAdopt?.everRefusedRevisions).toContain(rev2);

    // Now the delayed old save claiming R2 arrives WITHOUT AGENT_G -> must merge and keep AGENT_G!
    const delayedCand = "P1 alpha DELAYED_WORD\nP2 beta";
    const delayedRes = (await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: delayedCand,
          baseRevision: rev2,
          authoredBaseRevision: rev2,
          liveCopyAware: true,
          authoredBaseContent: d2.content,
          authoredCandidateContent: delayedCand,
          editorSessionId: "s4-delayed",
          editorEditGeneration: 1,
          historySessionId: "h4-delayed",
          browserSaveAttemptId: "a4-delayed",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    )) as { preservationRequired?: boolean };
    expect(delayedRes.preservationRequired).toBeFalsy();
    const [d4End] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(d4End.content).toContain("AGENT_G");
    expect(d4End.content).toContain("DELAYED_WORD");
  });

  it("Item 5: refusal + person adds paragraph + agent adds paragraph merges via block fallback, adopts into live, and keeps saving across 3 saves", async () => {
    history.hasGap = true;
    DOCUMENT_ID = `item-5-${++testRun}`;
    const r1 = "P1 alpha\nP2 beta";
    await getDb()
      .insert(schema.documents)
      .values({
        id: DOCUMENT_ID,
        ownerEmail: OWNER,
        title: "Item 5",
        content: r1,
        bodyRevision: 1,
        visibility: "private",
        createdAt: new Date(Date.now() - 60_000).toISOString(),
        updatedAt: new Date(Date.now() - 60_000).toISOString(),
      });
    await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(850, ["P1 alpha", "P2 beta"]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const rev1 = await currentRevision();
    // Person adds a new paragraph in live; agent adds a new paragraph in SQL.
    await collab.applyUpdate(
      DOCUMENT_ID,
      Buffer.from(
        buildBlindOverwriteProposal(
          await collab.getState(DOCUMENT_ID),
          ["P1 alpha", "P2 beta", "P4 person PWORD"],
          851,
        ),
        "base64",
      ),
    );
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocument.run(
        {
          id: DOCUMENT_ID,
          baseRevision: rev1,
          idempotencyKey: `ag-5-${testRun}`,
          contextModeOverride: "off",
          edits: [{ find: "P2 beta", replace: "P2 beta\nP5 agent AGENTW" }],
        },
        { caller: "mcp", userEmail: OWNER } as never,
      ),
    );
    const [d2] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const rev2 = documentRevisionToken(d2.bodyRevision, d2.content);
    await getDbExec().execute({
      sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
      args: [new Date(Date.now() + 2_000).toISOString(), DOCUMENT_ID],
    });
    const ref = await adopt({
      revision: rev2,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        await collab.getState(DOCUMENT_ID),
        d2.content.split("\n"),
        852,
      ),
    });
    expect(ref.status).toBe("stale");

    // Save 1 claiming refused rev2 merges BOTH paragraphs via Item 5 block fallback!
    const cand1 = "P1 alpha\nP2 beta\nP4 person PWORD S1";
    const s1 = (await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: cand1,
          baseRevision: rev2,
          authoredBaseRevision: rev2,
          liveCopyAware: true,
          authoredBaseContent: d2.content,
          authoredCandidateContent: cand1,
          editorSessionId: "s5",
          editorEditGeneration: 1,
          historySessionId: "h5",
          browserSaveAttemptId: "a5-1",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    )) as { preservationRequired?: boolean };
    expect(s1.preservationRequired).toBeFalsy();
    const [d3] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(d3.content).toContain("PWORD");
    expect(d3.content).toContain("S1");
    expect(d3.content).toContain("AGENTW");

    // Next adoption takes merged R3 into live immediately (marker_proposal_preserves_live)!
    const rev3 = documentRevisionToken(d3.bodyRevision, d3.content);
    const adp3 = await adopt({
      revision: rev3,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        await collab.getState(DOCUMENT_ID),
        d3.content.split("\n"),
        853,
      ),
    });
    expect(adp3.status).toBe("adopted");
    expect(body(adp3.stateBase64)).toContain("AGENTW");
    expect(body(adp3.stateBase64)).toContain("PWORD");

    // Saves 2 & 3 continue working cleanly!
    const cand2 = `${d3.content}\nS2`;
    const s2 = (await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: cand2,
          baseRevision: rev3,
          authoredBaseRevision: rev3,
          liveCopyAware: true,
          authoredBaseContent: d3.content,
          authoredCandidateContent: cand2,
          editorSessionId: "s5",
          editorEditGeneration: 2,
          historySessionId: "h5",
          browserSaveAttemptId: "a5-2",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    )) as { preservationRequired?: boolean };
    expect(s2.preservationRequired).toBeFalsy();
    const rev4 = await currentRevision();
    const [d4] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const cand3 = `${d4.content} S3`;
    const s3 = (await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: cand3,
          baseRevision: rev4,
          authoredBaseRevision: rev4,
          liveCopyAware: true,
          authoredBaseContent: d4.content,
          authoredCandidateContent: cand3,
          editorSessionId: "s5",
          editorEditGeneration: 3,
          historySessionId: "h5",
          browserSaveAttemptId: "a5-3",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    )) as { preservationRequired?: boolean };
    expect(s3.preservationRequired).toBeFalsy();
    const [dEnd] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(dEnd.content).toContain("AGENTW");
    expect(dEnd.content).toContain("PWORD");
    expect(dEnd.content).toContain("S2");
    expect(dEnd.content).toContain("S3");
  });

  it("Item 7: 5 s clock-skew guard refuses when live timestamp is within 5 s of save, and adopts when >5 s older and >10 s idle", async () => {
    history.hasGap = true;
    DOCUMENT_ID = `item-7-${++testRun}`;
    const nowMs = Date.now();
    const r1 = "P1 alpha\nP2 beta";
    await getDb()
      .insert(schema.documents)
      .values({
        id: DOCUMENT_ID,
        ownerEmail: OWNER,
        title: "Item 7",
        content: r1,
        bodyRevision: 1,
        visibility: "private",
        createdAt: new Date(nowMs - 90_000).toISOString(),
        updatedAt: new Date(nowMs - 90_000).toISOString(),
      });
    await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(860, ["P1 alpha", "P2 beta"]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const rev1 = await currentRevision();
    await collab.applyUpdate(
      DOCUMENT_ID,
      Buffer.from(
        buildBlindOverwriteProposal(
          await collab.getState(DOCUMENT_ID),
          ["P1 alpha SKEW_LIVE", "P2 beta"],
          861,
        ),
        "base64",
      ),
    );
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocument.run(
        {
          id: DOCUMENT_ID,
          baseRevision: rev1,
          idempotencyKey: `ag-7-${testRun}`,
          contextModeOverride: "off",
          edits: [{ find: "P2 beta", replace: "P2 beta AGENT_7" }],
        },
        { caller: "mcp", userEmail: OWNER } as never,
      ),
    );
    const [d2] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const rev2 = documentRevisionToken(d2.bodyRevision, d2.content);
    // Live timestamp 3 s older than save (both >20s ago, within 5 s skew guard) -> must refuse!
    const tSave = new Date(nowMs - 20_000).toISOString();
    const tLive3s = new Date(nowMs - 23_000).toISOString();
    await getDb()
      .update(schema.documents)
      .set({ updatedAt: tSave })
      .where(eq(schema.documents.id, DOCUMENT_ID));
    await getDbExec().execute({
      sql: "UPDATE document_versions SET created_at = ?, updated_at = ? WHERE document_id = ? AND body_revision = 2",
      args: [tSave, tSave, DOCUMENT_ID],
    });
    await getDbExec().execute({
      sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
      args: [tLive3s, DOCUMENT_ID],
    });
    const refSkew = await adopt({
      revision: rev2,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        await collab.getState(DOCUMENT_ID),
        d2.content.split("\n"),
        862,
      ),
    });
    expect(refSkew.status).toBe("stale");
    expect(body(refSkew.stateBase64)).toContain("SKEW_LIVE");

    // Now move live timestamp 8 s older than save (>5 s and >10 s idle) -> adopts with backup!
    const tLive8s = new Date(nowMs - 28_000).toISOString();
    await getDbExec().execute({
      sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
      args: [tLive8s, DOCUMENT_ID],
    });
    const adpOld = await adopt({
      revision: rev2,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        await collab.getState(DOCUMENT_ID),
        d2.content.split("\n"),
        863,
      ),
    });
    expect(adpOld.status).toBe("adopted");
    expect(body(adpOld.stateBase64)).toContain("AGENT_7");
  });

  it("R1 & R2: failed History backup throws 503 history_backup_failed without replacing live, and successful backup can be listed, read, and restored from History", async () => {
    DOCUMENT_ID = `item-r1-r2-${++testRun}`;
    const nowMs = Date.now();
    const tOld = new Date(nowMs - 60_000).toISOString();
    const tBeforeRestore = new Date(nowMs - 2_000).toISOString();
    const tRestore = new Date(nowMs - 500).toISOString();
    await getDb().insert(schema.documents).values({
      id: DOCUMENT_ID,
      ownerEmail: OWNER,
      title: "R1 R2 page",
      content: "Restored older text.",
      bodyRevision: 2,
      visibility: "private",
      createdAt: tOld,
      updatedAt: tRestore,
    });
    await getDb()
      .insert(schema.documentVersions)
      .values({
        id: `restore-r1r2-${testRun}`,
        ownerEmail: OWNER,
        documentId: DOCUMENT_ID,
        title: "R1 R2 page",
        content: "Restored older text.",
        bodyRevision: null,
        groupId: `grp-r1r2-${testRun}`,
        groupKind: "operation",
        actorKind: "human",
        origin: "frontend",
        operation: "restore-document-version",
        checkpointKind: "after",
        createdAt: tRestore,
        updatedAt: tRestore,
      });
    await seedRawCollabState(
      ["Words typed right before restore."],
      tBeforeRestore,
    );
    const revRestore = await currentRevision();

    // R1: simulate History backup insert failure -> 503 history_backup_failed, live UNCHANGED!
    const dbInst = getDb();
    const insertSpy = vi.spyOn(dbInst, "insert").mockImplementationOnce(() => {
      throw new Error("simulated history disk error");
    });
    let caughtError: unknown = null;
    try {
      await adopt({
        revision: revRestore,
        adoptionUpdateBase64: buildBlindOverwriteProposal(
          await collab.getState(DOCUMENT_ID),
          ["Restored older text."],
          870,
        ),
      });
    } catch (err) {
      caughtError = err;
    } finally {
      insertSpy.mockRestore();
    }
    expect(caughtError).toMatchObject({
      statusCode: 503,
      errorCode: "history_backup_failed",
    });
    expect(
      body(Buffer.from(await collab.getState(DOCUMENT_ID)).toString("base64")),
    ).toContain("Words typed right before restore.");

    // R2: retry succeeds -> backs up live to History and adopts restore; user opens History and restores backed-up text!
    const adopted = await adopt({
      revision: revRestore,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        await collab.getState(DOCUMENT_ID),
        ["Restored older text."],
        871,
      ),
    });
    expect(adopted.status).toBe("adopted");

    const listDocumentHistory = (await import("./list-document-history.js"))
      .default;
    const listDocumentHistoryCheckpoints = (
      await import("./list-document-history-checkpoints.js")
    ).default;
    const getDocumentHistoryCheckpoint = (
      await import("./get-document-history-checkpoint.js")
    ).default;
    const restoreDocumentVersion = (
      await import("./restore-document-version.js")
    ).default;

    const historyPage = await runWithRequestContext({ userEmail: OWNER }, () =>
      listDocumentHistory.run({ documentId: DOCUMENT_ID }, {
        caller: "frontend",
        userEmail: OWNER,
      } as never),
    );
    const backupGroup = historyPage.groups.find((e) =>
      e.id.startsWith("collab-before-adopt:"),
    );
    if (!backupGroup) throw new Error("expected backup history group");

    const checkpoints = await runWithRequestContext({ userEmail: OWNER }, () =>
      listDocumentHistoryCheckpoints.run(
        { documentId: DOCUMENT_ID, groupId: backupGroup.id },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const firstCheckpoint =
      checkpoints.checkpoints.length > 0
        ? checkpoints.checkpoints[0]
        : undefined;
    if (!firstCheckpoint) throw new Error("expected backup checkpoint");
    const backupCheckpointId = firstCheckpoint.id;

    const loaded = await runWithRequestContext({ userEmail: OWNER }, () =>
      getDocumentHistoryCheckpoint.run(
        { documentId: DOCUMENT_ID, versionId: backupCheckpointId },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    expect(loaded.checkpoint.content).toContain(
      "Words typed right before restore.",
    );

    // Undo of a later change must ignore the "recovery" backup entry (never resurrect replaced live text).
    const [docBeforeLaterEdit] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const revBeforeLater = documentRevisionToken(
      docBeforeLaterEdit.bodyRevision,
      docBeforeLaterEdit.content,
    );
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocument.run(
        {
          id: DOCUMENT_ID,
          baseRevision: revBeforeLater,
          idempotencyKey: `later-edit-r2-${testRun}`,
          contextModeOverride: "off",
          edits: [
            {
              find: "Restored older text.",
              replace: "Restored older text. LATER_AGENT_EDIT",
            },
          ],
        },
        { caller: "mcp", userEmail: OWNER } as never,
      ),
    );
    const historyAfterLater = await runWithRequestContext(
      { userEmail: OWNER },
      () =>
        listDocumentHistory.run({ documentId: DOCUMENT_ID }, {
          caller: "frontend",
          userEmail: OWNER,
        } as never),
    );
    const laterAgentGroup = historyAfterLater.groups.find(
      (g) => g.actorKind === "agent",
    );
    if (!laterAgentGroup) throw new Error("expected later agent history group");
    const undoDocumentChange = (await import("./undo-document-change.js"))
      .default;
    await runWithRequestContext({ userEmail: OWNER }, () =>
      undoDocumentChange.run(
        {
          documentId: DOCUMENT_ID,
          groupId: laterAgentGroup.id,
          idempotencyKey: `undo-r2-${testRun}`,
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const [docAfterUndo] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(docAfterUndo.content).toBe("Restored older text.");
    expect(docAfterUndo.content).not.toContain(
      "Words typed right before restore.",
    );

    const [docBeforeUndo] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    await runWithRequestContext({ userEmail: OWNER }, () =>
      restoreDocumentVersion.run(
        {
          documentId: DOCUMENT_ID,
          versionId: backupCheckpointId,
          expectedUpdatedAt: docBeforeUndo.updatedAt,
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const [docAfterRestore] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(docAfterRestore.content).toContain(
      "Words typed right before restore.",
    );
  });

  it("1-connection pool: concurrent adopt-document-snapshot + update-document complete without deadlock or 25P02", async () => {
    DOCUMENT_ID = `pool-1conn-${++testRun}`;
    const r1 = "Pool line one\nPool line two";
    await getDb()
      .insert(schema.documents)
      .values({
        id: DOCUMENT_ID,
        ownerEmail: OWNER,
        title: "Pool 1",
        content: r1,
        bodyRevision: 1,
        visibility: "private",
        createdAt: new Date(Date.now() - 30_000).toISOString(),
        updatedAt: new Date(Date.now() - 30_000).toISOString(),
      });
    await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(880, [
            "Pool line one",
            "Pool line two",
          ]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const rev1 = await currentRevision();
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocument.run(
        {
          id: DOCUMENT_ID,
          baseRevision: rev1,
          idempotencyKey: `pool-ag-${testRun}`,
          contextModeOverride: "off",
          edits: [
            { find: "Pool line two", replace: "Pool line two POOL_AGENT" },
          ],
        },
        { caller: "mcp", userEmail: OWNER } as never,
      ),
    );
    const [d2] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const rev2 = documentRevisionToken(d2.bodyRevision, d2.content);
    const prop = buildBlindOverwriteProposal(
      await collab.getState(DOCUMENT_ID),
      d2.content.split("\n"),
      881,
    );
    // Run adoption and browser save concurrently against the single serialized PGlite connection!
    const [adoptRes, saveRes] = await Promise.all([
      adopt({ revision: rev2, adoptionUpdateBase64: prop }),
      runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocument.run(
          {
            id: DOCUMENT_ID,
            content: "Pool line one POOL_HUMAN\nPool line two",
            baseRevision: rev2,
            authoredBaseRevision: rev2,
            liveCopyAware: true,
            authoredBaseContent: d2.content,
            authoredCandidateContent: "Pool line one POOL_HUMAN\nPool line two",
            editorSessionId: "pool-s1",
            editorEditGeneration: 1,
            historySessionId: "pool-h1",
            browserSaveAttemptId: "pool-a1",
          },
          { caller: "frontend", userEmail: OWNER } as never,
        ),
      ) as Promise<{ preservationRequired?: boolean }>,
    ]);
    expect(["adopted", "already-adopted", "stale", "rebase"]).toContain(
      adoptRes.status,
    );
    expect(saveRes.preservationRequired).toBeFalsy();
    const [dEnd] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(dEnd.content).toContain("POOL_AGENT");
    expect(dEnd.content).toContain("POOL_HUMAN");
  });

  it("recent-adoption guard prevents pre-adoption browser save from overwriting freshly-adopted agent edit", async () => {
    DOCUMENT_ID = `fresh-adopt-${++testRun}`;
    const nowIso = new Date().toISOString();
    await getDb().insert(schema.documents).values({
      id: DOCUMENT_ID,
      ownerEmail: OWNER,
      title: "Fresh Adopt",
      content: "P1 alpha\nP2 beta",
      bodyRevision: 1,
      visibility: "private",
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(910, ["P1 alpha", "P2 beta"]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const rev1 = await currentRevision();
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocument.run(
        {
          id: DOCUMENT_ID,
          baseRevision: rev1,
          idempotencyKey: `ag-fresh-${testRun}`,
          contextModeOverride: "off",
          edits: [{ find: "P1 alpha", replace: "P1 alpha AGENT_FRESH" }],
        },
        { caller: "mcp", userEmail: OWNER } as never,
      ),
    );
    const [d2] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const rev2 = documentRevisionToken(d2.bodyRevision, d2.content);
    const adopted = await adopt({
      revision: rev2,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        await collab.getState(DOCUMENT_ID),
        ["P1 alpha HUMAN_FRESH AGENT_FRESH", "P2 beta"],
        911,
      ),
    });
    expect(adopted.status).toBe("adopted");

    // Pre-adoption save authored on rev1 (lacking AGENT_FRESH) claims base = rev2 right after adoption
    const preAdoptCandidate = "P1 alpha HUMAN_FRESH\nP2 beta";
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: preAdoptCandidate,
          baseRevision: rev2,
          authoredBaseRevision: rev2,
          liveCopyAware: true,
          authoredBaseContent: d2.content,
          authoredCandidateContent: preAdoptCandidate,
          editorSessionId: `fresh-adopt-${testRun}`,
          editorEditGeneration: 1,
          historySessionId: `h-fresh-adopt-${testRun}`,
          browserSaveAttemptId: `att-fresh-adopt-${testRun}`,
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const [afterSave] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(afterSave.content).toContain("AGENT_FRESH");
    expect(afterSave.content).toContain("HUMAN_FRESH");
  });

  it("Point 3: deliberate deletion after adoption of a previously-refused revision stays deleted at 1s, 30s, and 5min", async () => {
    history.hasGap = true;
    for (const delayLabel of ["1s", "30s", "5min"]) {
      DOCUMENT_ID = `point3-${delayLabel}-${++testRun}`;
      const nowIso = new Date().toISOString();
      await getDb()
        .insert(schema.documents)
        .values({
          id: DOCUMENT_ID,
          ownerEmail: OWNER,
          title: `Point 3 ${delayLabel}`,
          content: "Alpha line\nBeta line",
          bodyRevision: 1,
          visibility: "private",
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      await runWithRequestContext({ userEmail: OWNER }, () =>
        seedDocumentCollab.run(
          {
            id: DOCUMENT_ID,
            seedUpdateBase64: updateFromParagraphs(920, [
              "Alpha line",
              "Beta line",
            ]),
          },
          { caller: "frontend", userEmail: OWNER } as never,
        ),
      );
      const rev1 = await currentRevision();
      // Live typing so R2 adoption is refused first (puts R2 into everRefusedRevisions)
      await collab.applyUpdate(
        DOCUMENT_ID,
        Buffer.from(
          buildBlindOverwriteProposal(
            await collab.getState(DOCUMENT_ID),
            ["Alpha line LIVE_TYPING", "Beta line"],
            921,
          ),
          "base64",
        ),
      );
      await runWithRequestContext({ userEmail: OWNER }, () =>
        editDocument.run(
          {
            id: DOCUMENT_ID,
            baseRevision: rev1,
            idempotencyKey: `ag-p3-${delayLabel}-${testRun}`,
            contextModeOverride: "off",
            edits: [
              { find: "Beta line", replace: "Beta line AGENT_REMOVE_ME" },
            ],
          },
          { caller: "mcp", userEmail: OWNER } as never,
        ),
      );
      const [d2] = await getDb()
        .select()
        .from(schema.documents)
        .where(eq(schema.documents.id, DOCUMENT_ID));
      const rev2 = documentRevisionToken(d2.bodyRevision, d2.content);
      const ref = await adopt({
        revision: rev2,
        adoptionUpdateBase64: buildBlindOverwriteProposal(
          await collab.getState(DOCUMENT_ID),
          ["Alpha line", "Beta line AGENT_REMOVE_ME"],
          922,
        ),
      });
      expect(ref.status).toBe("stale");
      // Now adopt R2 cleanly into live
      const adopted = await adopt({
        revision: rev2,
        adoptionUpdateBase64: buildBlindOverwriteProposal(
          await collab.getState(DOCUMENT_ID),
          ["Alpha line LIVE_TYPING", "Beta line AGENT_REMOVE_ME"],
          923,
        ),
      });
      expect(adopted.status).toBe("adopted");

      // Simulate user seeing AGENT_REMOVE_ME and deliberately deleting it in editor (live no longer holds it)
      const deletedBody = "Alpha line LIVE_TYPING\nBeta line";
      await collab.applyUpdate(
        DOCUMENT_ID,
        Buffer.from(
          buildBlindOverwriteProposal(
            await collab.getState(DOCUMENT_ID),
            ["Alpha line LIVE_TYPING", "Beta line"],
            924,
          ),
          "base64",
        ),
      );
      await runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocument.run(
          {
            id: DOCUMENT_ID,
            content: deletedBody,
            baseRevision: rev2,
            authoredBaseRevision: rev2,
            liveCopyAware: true,
            authoredBaseContent: d2.content,
            authoredCandidateContent: deletedBody,
            editorSessionId: `p3-del-${delayLabel}-${testRun}`,
            editorEditGeneration: 1,
            historySessionId: `h-p3-del-${delayLabel}-${testRun}`,
            browserSaveAttemptId: `att-p3-del-${delayLabel}-${testRun}`,
          },
          { caller: "frontend", userEmail: OWNER } as never,
        ),
      );
      const [afterDel] = await getDb()
        .select()
        .from(schema.documents)
        .where(eq(schema.documents.id, DOCUMENT_ID));
      expect(
        afterDel.content,
        `SQL (${delayLabel}) must keep deletion`,
      ).not.toContain("AGENT_REMOVE_ME");
      expect(
        body(
          Buffer.from(await collab.getState(DOCUMENT_ID)).toString("base64"),
        ),
        `Live (${delayLabel}) must keep deletion`,
      ).not.toContain("AGENT_REMOVE_ME");
    }
  });

  it("Point 4: 100 old bodyRevision=null history rows do not crowd out real revisions in Item 3, everRefused, fresh-adoption, or rangeAfterRows, and missing marker row does not match ancient restores", async () => {
    history.hasGap = true;
    DOCUMENT_ID = `point4-nulls-${++testRun}`;
    const baseTime = Date.now() - 3_600_000;
    await getDb()
      .insert(schema.documents)
      .values({
        id: DOCUMENT_ID,
        ownerEmail: OWNER,
        title: "Point 4 Old Page",
        content: "P1 alpha\nP2 beta",
        bodyRevision: 1,
        visibility: "private",
        createdAt: new Date(baseTime).toISOString(),
        updatedAt: new Date(baseTime).toISOString(),
      });
    // Insert 100 legacy bodyRevision=null rows older than current edits
    const legacyRows = Array.from({ length: 100 }, (_, i) => ({
      id: `legacy-null-${testRun}-${i}`,
      ownerEmail: OWNER,
      documentId: DOCUMENT_ID,
      title: "Point 4 Old Page",
      content: `Legacy snapshot ${i}`,
      bodyRevision: null,
      groupId: `legacy-grp-${testRun}-${i}`,
      groupKind: "human_session" as const,
      actorKind: "human" as const,
      origin: "frontend" as const,
      operation: i === 0 ? "restore-document-version" : "update-document",
      checkpointKind: "after" as const,
      createdAt: new Date(baseTime - 1_000_000 + i * 1000).toISOString(),
    }));
    await getDb().insert(schema.documentVersions).values(legacyRows);

    // Seed collab with marker at rev 1
    await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(930, ["P1 alpha", "P2 beta"]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const rev1 = await currentRevision();

    // Agent writes R2 (Item 3 test: claimed base R2 > marker R1 with 100 null rows present)
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocument.run(
        {
          id: DOCUMENT_ID,
          baseRevision: rev1,
          idempotencyKey: `ag-p4-${testRun}`,
          contextModeOverride: "off",
          edits: [{ find: "P1 alpha", replace: "P1 alpha AGENT_P4" }],
        },
        { caller: "mcp", userEmail: OWNER } as never,
      ),
    );
    const [d2] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const rev2 = documentRevisionToken(d2.bodyRevision, d2.content);

    // Browser autosave claims base R2 before adoption, lacking AGENT_P4 -> Item 3 must still find R2 despite 100 null rows!
    const candItem3 = "P1 alpha\nP2 beta HUMAN_P4";
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: candItem3,
          baseRevision: rev2,
          authoredBaseRevision: rev2,
          liveCopyAware: true,
          authoredBaseContent: d2.content,
          authoredCandidateContent: candItem3,
          editorSessionId: `p4-item3-${testRun}`,
          editorEditGeneration: 1,
          historySessionId: `h-p4-item3-${testRun}`,
          browserSaveAttemptId: `att-p4-item3-${testRun}`,
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const [afterItem3] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(afterItem3.content).toContain("AGENT_P4");
    expect(afterItem3.content).toContain("HUMAN_P4");

    // Also test missing marker row: browser-only edit R4 on a doc with an ancient null restore must NOT trigger Item 3
    DOCUMENT_ID = `point4-no-marker-row-${++testRun}`;
    await getDb()
      .insert(schema.documents)
      .values({
        id: DOCUMENT_ID,
        ownerEmail: OWNER,
        title: "Point 4 No Marker Row",
        content: "Keep me\nDelete me",
        bodyRevision: 1,
        visibility: "private",
        createdAt: new Date(baseTime).toISOString(),
        updatedAt: new Date(baseTime).toISOString(),
      });
    await getDb()
      .insert(schema.documentVersions)
      .values({
        id: `ancient-restore-${testRun}`,
        ownerEmail: OWNER,
        documentId: DOCUMENT_ID,
        title: "Point 4 No Marker Row",
        content: "Ancient restored words",
        bodyRevision: null,
        groupId: `ancient-grp-${testRun}`,
        groupKind: "restore",
        actorKind: "human",
        origin: "frontend",
        operation: "restore-document-version",
        checkpointKind: "after",
        createdAt: new Date(baseTime - 5_000_000).toISOString(),
      });
    // Seed collab with marker at rev 1 (no rev 1 row exists in document_versions!)
    await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(931, ["Keep me", "Delete me"]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const r1NoRow = await currentRevision();
    // Browser saves R2 (adds "Added by browser"), then browser immediately saves R3 claiming R2 deleting "Added by browser"
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: "Keep me\nDelete me\nAdded by browser",
          baseRevision: r1NoRow,
          authoredBaseRevision: r1NoRow,
          liveCopyAware: true,
          authoredBaseContent: "Keep me\nDelete me",
          authoredCandidateContent: "Keep me\nDelete me\nAdded by browser",
          editorSessionId: `p4-br1-${testRun}`,
          editorEditGeneration: 1,
          historySessionId: `h-p4-br1-${testRun}`,
          browserSaveAttemptId: `att-p4-br1-${testRun}`,
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const [dBr2] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const r2Br = documentRevisionToken(dBr2.bodyRevision, dBr2.content);
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: "Keep me",
          baseRevision: r2Br,
          authoredBaseRevision: r2Br,
          liveCopyAware: true,
          authoredBaseContent: dBr2.content,
          authoredCandidateContent: "Keep me",
          editorSessionId: `p4-br2-${testRun}`,
          editorEditGeneration: 1,
          historySessionId: `h-p4-br2-${testRun}`,
          browserSaveAttemptId: `att-p4-br2-${testRun}`,
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const [afterBrDel] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(afterBrDel.content).toBe("Keep me");

    // Also test everRefused, fresh-adoption, and rangeAfterRows with 100 null rows!
    const make100Nulls = (docId: string) =>
      Array.from({ length: 100 }, (_, i) => ({
        id: `null100-${docId}-${i}`,
        ownerEmail: OWNER,
        documentId: docId,
        title: "Old",
        content: `Old ${i}`,
        bodyRevision: null,
        groupId: `null100-g-${docId}-${i}`,
        groupKind: "human_session" as const,
        actorKind: "human" as const,
        origin: "frontend" as const,
        operation: "update-document",
        checkpointKind: "after" as const,
        createdAt: new Date(baseTime - 2_000_000 + i * 1000).toISOString(),
      }));

    // (a) rangeAfterRows with 100 null rows (same-paragraph human + agent edit from R1)
    DOCUMENT_ID = `point4-rangeafter-${++testRun}`;
    await getDb()
      .insert(schema.documents)
      .values({
        id: DOCUMENT_ID,
        ownerEmail: OWNER,
        title: "RangeAfter",
        content: "P1 alpha\nP2 beta",
        bodyRevision: 1,
        visibility: "private",
        createdAt: new Date(baseTime).toISOString(),
        updatedAt: new Date(baseTime).toISOString(),
      });
    await getDb()
      .insert(schema.documentVersions)
      .values(make100Nulls(DOCUMENT_ID));
    await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(932, ["P1 alpha", "P2 beta"]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const rRange1 = await currentRevision();
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocument.run(
        {
          id: DOCUMENT_ID,
          baseRevision: rRange1,
          idempotencyKey: `ag-ra-${testRun}`,
          contextModeOverride: "off",
          edits: [{ find: "P2 beta", replace: "P2 beta AGENT_RA" }],
        },
        { caller: "mcp", userEmail: OWNER } as never,
      ),
    );
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: "P1 alpha\nP2 beta HUMAN_RA",
          baseRevision: rRange1,
          authoredBaseRevision: rRange1,
          liveCopyAware: true,
          authoredBaseContent: "P1 alpha\nP2 beta",
          authoredCandidateContent: "P1 alpha\nP2 beta HUMAN_RA",
          editorSessionId: `ra-${testRun}`,
          editorEditGeneration: 1,
          historySessionId: `h-ra-${testRun}`,
          browserSaveAttemptId: `att-ra-${testRun}`,
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const [afterRa] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(afterRa.content).toContain("AGENT_RA");
    expect(afterRa.content).toContain("HUMAN_RA");

    // (b) fresh-adoption with 100 null rows
    DOCUMENT_ID = `point4-fresh-${++testRun}`;
    await getDb()
      .insert(schema.documents)
      .values({
        id: DOCUMENT_ID,
        ownerEmail: OWNER,
        title: "Fresh100",
        content: "P1 alpha\nP2 beta",
        bodyRevision: 1,
        visibility: "private",
        createdAt: new Date(baseTime).toISOString(),
        updatedAt: new Date(baseTime).toISOString(),
      });
    await getDb()
      .insert(schema.documentVersions)
      .values(make100Nulls(DOCUMENT_ID));
    await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(933, ["P1 alpha", "P2 beta"]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const rFresh1 = await currentRevision();
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocument.run(
        {
          id: DOCUMENT_ID,
          baseRevision: rFresh1,
          idempotencyKey: `ag-fr-${testRun}`,
          contextModeOverride: "off",
          edits: [{ find: "P1 alpha", replace: "P1 alpha AGENT_FR" }],
        },
        { caller: "mcp", userEmail: OWNER } as never,
      ),
    );
    const [dFr2] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const rFresh2 = documentRevisionToken(dFr2.bodyRevision, dFr2.content);
    const adFr = await adopt({
      revision: rFresh2,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        await collab.getState(DOCUMENT_ID),
        ["P1 alpha HUMAN_FR AGENT_FR", "P2 beta"],
        934,
      ),
    });
    expect(adFr.status).toBe("adopted");
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: "P1 alpha HUMAN_FR\nP2 beta",
          baseRevision: rFresh2,
          authoredBaseRevision: rFresh2,
          liveCopyAware: true,
          authoredBaseContent: dFr2.content,
          authoredCandidateContent: "P1 alpha HUMAN_FR\nP2 beta",
          editorSessionId: `fr-${testRun}`,
          editorEditGeneration: 1,
          historySessionId: `h-fr-${testRun}`,
          browserSaveAttemptId: `att-fr-${testRun}`,
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const [afterFr] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(afterFr.content).toContain("AGENT_FR");
    expect(afterFr.content).toContain("HUMAN_FR");

    // (c) everRefused with 100 null rows (delayed save while live still holds agent edit)
    DOCUMENT_ID = `point4-everref-${++testRun}`;
    await getDb()
      .insert(schema.documents)
      .values({
        id: DOCUMENT_ID,
        ownerEmail: OWNER,
        title: "EverRef100",
        content: "P1 alpha\nP2 beta",
        bodyRevision: 1,
        visibility: "private",
        createdAt: new Date(baseTime).toISOString(),
        updatedAt: new Date(baseTime).toISOString(),
      });
    await getDb()
      .insert(schema.documentVersions)
      .values(make100Nulls(DOCUMENT_ID));
    await runWithRequestContext({ userEmail: OWNER }, () =>
      seedDocumentCollab.run(
        {
          id: DOCUMENT_ID,
          seedUpdateBase64: updateFromParagraphs(935, ["P1 alpha", "P2 beta"]),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const rEv1 = await currentRevision();
    await collab.applyUpdate(
      DOCUMENT_ID,
      Buffer.from(
        buildBlindOverwriteProposal(
          await collab.getState(DOCUMENT_ID),
          ["P1 alpha LIVE_EV", "P2 beta"],
          936,
        ),
        "base64",
      ),
    );
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocument.run(
        {
          id: DOCUMENT_ID,
          baseRevision: rEv1,
          idempotencyKey: `ag-ev-${testRun}`,
          contextModeOverride: "off",
          edits: [{ find: "P2 beta", replace: "P2 beta AGENT_EV" }],
        },
        { caller: "mcp", userEmail: OWNER } as never,
      ),
    );
    const [dEv2] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const rEv2 = documentRevisionToken(dEv2.bodyRevision, dEv2.content);
    const refEv = await adopt({
      revision: rEv2,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        await collab.getState(DOCUMENT_ID),
        ["P1 alpha", "P2 beta AGENT_EV"],
        937,
      ),
    });
    expect(refEv.status).toBe("stale");
    const adEv = await adopt({
      revision: rEv2,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        await collab.getState(DOCUMENT_ID),
        ["P1 alpha LIVE_EV", "P2 beta AGENT_EV"],
        938,
      ),
    });
    expect(adEv.status).toBe("adopted");
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: "P1 alpha LIVE_EV\nP2 beta",
          baseRevision: rEv2,
          authoredBaseRevision: rEv2,
          liveCopyAware: true,
          authoredBaseContent: dEv2.content,
          authoredCandidateContent: "P1 alpha LIVE_EV\nP2 beta",
          editorSessionId: `ev-${testRun}`,
          editorEditGeneration: 1,
          historySessionId: `h-ev-${testRun}`,
          browserSaveAttemptId: `att-ev-${testRun}`,
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const [afterEv] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(afterEv.content).toContain("AGENT_EV");
    expect(afterEv.content).toContain("LIVE_EV");
  });

  it("Point 5: failed History backup error log contains neither page text, title, nor document id", async () => {
    const secretId = `secret-doc-id-${++testRun}`;
    const secretTitle = `TOP_SECRET_TITLE_${testRun}`;
    const secretBody = `PRIVATE_CUSTOMER_SENTENCE_${testRun}`;
    DOCUMENT_ID = secretId;
    const oldIso = new Date(Date.now() - 60_000).toISOString();
    await getDb().insert(schema.documents).values({
      id: secretId,
      ownerEmail: OWNER,
      title: secretTitle,
      content: "Older saved body",
      bodyRevision: 1,
      visibility: "private",
      createdAt: oldIso,
      updatedAt: oldIso,
    });
    await collab.applyUpdate(
      secretId,
      Buffer.from(updateFromParagraphs(940, [secretBody]), "base64"),
    );
    await getDbExec().execute({
      sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
      args: [new Date(Date.now() - 30_000).toISOString(), secretId],
    });
    const rev1 = await currentRevision();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const origInsert = getDb().insert.bind(getDb());
    const insertSpy = vi.spyOn(getDb(), "insert").mockImplementation(((
      table: unknown,
    ) => {
      if (table === schema.documentVersions) {
        return {
          values: () => ({
            onConflictDoNothing: () => ({
              returning: async () => {
                throw Object.assign(
                  new Error(
                    `Failed query: insert into document_versions params: ${secretId}, ${secretTitle}, ${secretBody}`,
                  ),
                  { code: "23505" },
                );
              },
            }),
          }),
        } as never;
      }
      return origInsert(table as never);
    }) as never);
    try {
      await expect(
        adopt({
          revision: rev1,
          adoptionUpdateBase64: buildBlindOverwriteProposal(
            await collab.getState(secretId),
            ["Older saved body"],
            941,
          ),
        }),
      ).rejects.toMatchObject({
        statusCode: 503,
        errorCode: "history_backup_failed",
      });
    } finally {
      insertSpy.mockRestore();
    }
    const logged = errorSpy.mock.calls
      .flat()
      .map((arg) =>
        arg instanceof Error ? `${arg.name}: ${arg.message}` : String(arg),
      )
      .join("\n");
    errorSpy.mockRestore();
    expect(logged).toContain("history_backup_failed");
    expect(logged).not.toContain(secretBody);
    expect(logged).not.toContain(secretTitle);
    expect(logged).not.toContain(secretId);
  });

  it("3.1 (Astra): 64 same-revision checkpoints, 24 newer recovery rows, and 48 older null rows do not hide previous revisions in adopt-document-snapshot", async () => {
    DOCUMENT_ID = `astra-31-${++testRun}`;
    const baseMs = Date.now() - 120_000;
    await getDb()
      .insert(schema.documents)
      .values({
        id: DOCUMENT_ID,
        ownerEmail: OWNER,
        title: "Astra 3.1",
        content: "P1 alpha\nP2 beta",
        bodyRevision: 1,
        visibility: "private",
        createdAt: new Date(baseMs).toISOString(),
        updatedAt: new Date(baseMs).toISOString(),
      });
    // Record R1 after row
    await getDb()
      .insert(schema.documentVersions)
      .values({
        id: `a31-r1-${testRun}`,
        ownerEmail: OWNER,
        documentId: DOCUMENT_ID,
        title: "Astra 3.1",
        content: "P1 alpha\nP2 beta",
        bodyRevision: 1,
        groupId: `a31-g1-${testRun}`,
        groupKind: "human_session",
        actorKind: "human",
        origin: "frontend",
        operation: "update-document",
        checkpointKind: "after",
        createdAt: new Date(baseMs).toISOString(),
      });
    const rev1 = await currentRevision();
    // Unmarked live doc holds R1 + typing
    await collab.applyUpdate(
      DOCUMENT_ID,
      Buffer.from(
        updateFromParagraphs(950, ["P1 alpha", "P2 beta LIVE_31"]),
        "base64",
      ),
    );
    // Agent writes R2
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocument.run(
        {
          id: DOCUMENT_ID,
          baseRevision: rev1,
          idempotencyKey: `a31-ag2-${testRun}`,
          contextModeOverride: "off",
          edits: [{ find: "P1 alpha", replace: "P1 alpha AGENT_31" }],
        },
        { caller: "mcp", userEmail: OWNER } as never,
      ),
    );
    const [d2] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const rev2 = documentRevisionToken(d2.bodyRevision, d2.content);

    // Flood 64 same-revision checkpoints on R2 + 24 newer recovery rows
    const noiseRows = [
      ...Array.from({ length: 64 }, (_, i) => ({
        id: `a31-same-${testRun}-${i}`,
        ownerEmail: OWNER,
        documentId: DOCUMENT_ID,
        title: `Title ${i}`,
        content: d2.content,
        bodyRevision: 2,
        groupId: `a31-sg-${testRun}-${i}`,
        groupKind: "human_session" as const,
        actorKind: "human" as const,
        origin: "frontend" as const,
        operation: "update-document",
        checkpointKind: "after" as const,
        createdAt: new Date(baseMs + 20_000 + i * 100).toISOString(),
      })),
      ...Array.from({ length: 24 }, (_, i) => ({
        id: `a31-rec-${testRun}-${i}`,
        ownerEmail: OWNER,
        documentId: DOCUMENT_ID,
        title: "Astra 3.1",
        content: `Recovery ${i}`,
        bodyRevision: null,
        groupId: `a31-rg-${testRun}-${i}`,
        groupKind: "operation" as const,
        actorKind: "system" as const,
        origin: "collab" as const,
        operation: "collab-before-adopt",
        checkpointKind: "recovery" as const,
        createdAt: new Date(baseMs + 50_000 + i * 100).toISOString(),
      })),
    ];
    await getDb().insert(schema.documentVersions).values(noiseRows);

    // Refusing R2 must STILL find and stamp verified base R1 despite 64+24 noise rows!
    const ref = await adopt({
      revision: rev2,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        await collab.getState(DOCUMENT_ID),
        ["P1 alpha AGENT_31", "P2 beta"],
        951,
      ),
    });
    expect(ref.status).toBe("stale");
    const st = await collab.readSnapshotAdoptionState(DOCUMENT_ID);
    expect(st?.adoptedRevision).toBe(rev1);
  });

  it("3.2 (Astra): four-paragraph unmarked live holding coincidentally matching R3 edit without R2 G must NOT stamp R3", async () => {
    history.hasGap = true;
    DOCUMENT_ID = `astra-32-${++testRun}`;
    const t0 = Date.now() - 120_000;
    const r1 = "Para one\nPara two\nPara three\nPara four";
    await getDb()
      .insert(schema.documents)
      .values({
        id: DOCUMENT_ID,
        ownerEmail: OWNER,
        title: "Astra 3.2",
        content: r1,
        bodyRevision: 1,
        visibility: "private",
        createdAt: new Date(t0).toISOString(),
        updatedAt: new Date(t0).toISOString(),
      });
    await getDb()
      .insert(schema.documentVersions)
      .values({
        id: `a32-r1-${testRun}`,
        ownerEmail: OWNER,
        documentId: DOCUMENT_ID,
        title: "Astra 3.2",
        content: r1,
        bodyRevision: 1,
        groupId: `a32-g1-${testRun}`,
        groupKind: "human_session",
        actorKind: "human",
        origin: "frontend",
        operation: "update-document",
        checkpointKind: "after",
        createdAt: new Date(t0).toISOString(),
      });
    const rev1 = await currentRevision();

    // R2 adds G in paragraph 1
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocument.run(
        {
          id: DOCUMENT_ID,
          baseRevision: rev1,
          idempotencyKey: `a32-r2-${testRun}`,
          contextModeOverride: "off",
          edits: [{ find: "Para one", replace: "Para one G_OUTSIDE" }],
        },
        { caller: "mcp", userEmail: OWNER } as never,
      ),
    );
    const rev2 = await currentRevision();

    // R3 adds ! in paragraph 3
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocument.run(
        {
          id: DOCUMENT_ID,
          baseRevision: rev2,
          idempotencyKey: `a32-r3-${testRun}`,
          contextModeOverride: "off",
          edits: [{ find: "Para three", replace: "Para three!" }],
        },
        { caller: "mcp", userEmail: OWNER } as never,
      ),
    );
    const rev3 = await currentRevision();

    // R4 edits paragraph 4
    await runWithRequestContext({ userEmail: OWNER }, () =>
      editDocument.run(
        {
          id: DOCUMENT_ID,
          baseRevision: rev3,
          idempotencyKey: `a32-r4-${testRun}`,
          contextModeOverride: "off",
          edits: [{ find: "Para four", replace: "Para four R4_EDIT" }],
        },
        { caller: "mcp", userEmail: OWNER } as never,
      ),
    );
    const [d4] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const rev4 = documentRevisionToken(d4.bodyRevision, d4.content);

    // Unmarked live independently has "Para three!" and typing in Para two, but LACKS G_OUTSIDE!
    await collab.applyUpdate(
      DOCUMENT_ID,
      Buffer.from(
        updateFromParagraphs(952, [
          "Para one",
          "Para two LIVE_P2",
          "Para three!",
          "Para four",
        ]),
        "base64",
      ),
    );

    const ref = await adopt({
      revision: rev4,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        await collab.getState(DOCUMENT_ID),
        d4.content.split("\n"),
        953,
      ),
    });
    expect(ref.status).toBe("stale");
    const st = await collab.readSnapshotAdoptionState(DOCUMENT_ID);
    // Must stamp R1 (NOT R3!), because live never held R2's G_OUTSIDE.
    expect(st?.adoptedRevision).toBe(rev1);
    expect(st?.adoptedRevision).not.toBe(rev3);

    // Next save claiming R4 must fall back to R1 and keep G_OUTSIDE, R4_EDIT, and LIVE_P2!
    const nextCand = "Para one\nPara two LIVE_P2 NEXT\nPara three!\nPara four";
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id: DOCUMENT_ID,
          content: nextCand,
          baseRevision: rev4,
          authoredBaseRevision: rev4,
          liveCopyAware: true,
          authoredBaseContent: d4.content,
          authoredCandidateContent: nextCand,
          editorSessionId: `a32-save-${testRun}`,
          editorEditGeneration: 1,
          historySessionId: `h-a32-save-${testRun}`,
          browserSaveAttemptId: `att-a32-save-${testRun}`,
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const [afterSave] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, DOCUMENT_ID));
    expect(afterSave.content).toContain("G_OUTSIDE");
    expect(afterSave.content).toContain("R4_EDIT");
    expect(afterSave.content).toContain("LIVE_P2 NEXT");
  });

  it("3.3 (Astra): restore refuses post-restore typing even after 35 s idle on verified base, and historical-equality shortcut refuses post-save revert", async () => {
    // Part A: Restore at T, live typed at T + 1s, reopened at T + 36s (verified base present) -> REFUSE!
    DOCUMENT_ID = `astra-33-restore-${++testRun}`;
    const now = Date.now();
    const tRestore = new Date(now - 36_000).toISOString();
    const tLiveAfter = new Date(now - 35_000).toISOString();
    const tLiveBefore = new Date(now - 39_000).toISOString();
    await getDb()
      .insert(schema.documents)
      .values({
        id: DOCUMENT_ID,
        ownerEmail: OWNER,
        title: "Restore 3.3",
        content: "Restored body",
        bodyRevision: 2,
        visibility: "private",
        createdAt: new Date(now - 90_000).toISOString(),
        updatedAt: tRestore,
      });
    await getDb()
      .insert(schema.documentVersions)
      .values({
        id: `a33-rest-${testRun}`,
        ownerEmail: OWNER,
        documentId: DOCUMENT_ID,
        title: "Restore 3.3",
        content: "Restored body",
        bodyRevision: 2,
        groupId: `a33-g-${testRun}`,
        groupKind: "restore",
        actorKind: "human",
        origin: "frontend",
        operation: "restore-document-version",
        checkpointKind: "after",
        createdAt: tRestore,
      });
    const revRest = await currentRevision();
    // Seed marked live doc (verified base R1) with typing made +1s AFTER restore
    const seedDoc = new Y.Doc();
    seedDoc.clientID = 955;
    const frag = seedDoc.getXmlFragment("default");
    const pNode = new Y.XmlElement("paragraph");
    const txt = new Y.XmlText();
    txt.insert(0, "Typed AFTER restore");
    pNode.insert(0, [txt]);
    frag.insert(0, [pNode]);
    const marker = seedDoc.getMap("agentNativeSnapshotAdoption");
    marker.set("revision", documentRevisionToken(1, "Pre-restore body"));
    marker.set("body", "Pre-restore body");
    await collab.applyUpdate(DOCUMENT_ID, Y.encodeStateAsUpdate(seedDoc));
    seedDoc.destroy();
    await getDbExec().execute({
      sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
      args: [tLiveAfter, DOCUMENT_ID],
    });

    const refAfter = await adopt({
      revision: revRest,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        await collab.getState(DOCUMENT_ID),
        ["Restored body"],
        956,
      ),
    });
    expect(refAfter.status).toBe("stale");
    expect(
      body(Buffer.from(await collab.getState(DOCUMENT_ID)).toString("base64")),
    ).toContain("Typed AFTER restore");

    // Same restore when live was typed -3s BEFORE restore and is now >35s idle -> ALLOW with History backup!
    await getDbExec().execute({
      sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
      args: [tLiveBefore, DOCUMENT_ID],
    });
    const allowBefore = await adopt({
      revision: revRest,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        await collab.getState(DOCUMENT_ID),
        ["Restored body"],
        957,
      ),
    });
    expect(allowBefore.status).toBe("adopted");

    // Part B: Historical-equality shortcut — R1 "Plan", R2 "Plan now", R3 edits para 2;
    // user deletes "now" in unmarked live AFTER R3 so live equals R1 -> must REFUSE R3!
    DOCUMENT_ID = `astra-33-eq-${++testRun}`;
    const tR1 = new Date(now - 90_000).toISOString();
    const tR2 = new Date(now - 60_000).toISOString();
    const tR3 = new Date(now - 30_000).toISOString();
    const tRevert = new Date(now - 25_000).toISOString();
    await getDb().insert(schema.documents).values({
      id: DOCUMENT_ID,
      ownerEmail: OWNER,
      title: "Eq 3.3",
      content: "Plan now\nPara two R3",
      bodyRevision: 3,
      visibility: "private",
      createdAt: tR1,
      updatedAt: tR3,
    });
    await getDb()
      .insert(schema.documentVersions)
      .values([
        {
          id: `a33-eq1-${testRun}`,
          ownerEmail: OWNER,
          documentId: DOCUMENT_ID,
          title: "Eq 3.3",
          content: "Plan\nPara two",
          bodyRevision: 1,
          groupId: `a33-eqg1-${testRun}`,
          groupKind: "human_session",
          actorKind: "human",
          origin: "frontend",
          operation: "update-document",
          checkpointKind: "after",
          createdAt: tR1,
        },
        {
          id: `a33-eq2-${testRun}`,
          ownerEmail: OWNER,
          documentId: DOCUMENT_ID,
          title: "Eq 3.3",
          content: "Plan now\nPara two",
          bodyRevision: 2,
          groupId: `a33-eqg2-${testRun}`,
          groupKind: "human_session",
          actorKind: "human",
          origin: "frontend",
          operation: "update-document",
          checkpointKind: "after",
          createdAt: tR2,
        },
        {
          id: `a33-eq3-${testRun}`,
          ownerEmail: OWNER,
          documentId: DOCUMENT_ID,
          title: "Eq 3.3",
          content: "Plan now\nPara two R3",
          bodyRevision: 3,
          groupId: `a33-eqg3-${testRun}`,
          groupKind: "operation",
          actorKind: "agent",
          origin: "mcp",
          operation: "edit-document",
          checkpointKind: "after",
          createdAt: tR3,
        },
      ]);
    const revEq3 = await currentRevision();
    await collab.applyUpdate(
      DOCUMENT_ID,
      Buffer.from(updateFromParagraphs(958, ["Plan", "Para two"]), "base64"),
    );
    await getDbExec().execute({
      sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
      args: [tRevert, DOCUMENT_ID],
    });
    const refEq = await adopt({
      revision: revEq3,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        await collab.getState(DOCUMENT_ID),
        ["Plan now", "Para two R3"],
        959,
      ),
    });
    expect(refEq.status).toBe("stale");
    expect(
      body(Buffer.from(await collab.getState(DOCUMENT_ID)).toString("base64")),
    ).toBe("<paragraph>Plan</paragraph><paragraph>Para two</paragraph>");
  });

  it("3.4 (Astra): unmarked legacy page with R9 before-checkpoint and clean browser R10 recovers via History backup after 10 s idle instead of staying History-only forever", async () => {
    DOCUMENT_ID = `astra-34-${++testRun}`;
    const now = Date.now();
    const tNull = new Date(now - 300_000).toISOString();
    const tR10 = new Date(now - 40_000).toISOString();
    const tLiveNewerButIdle = new Date(now - 25_000).toISOString();
    await getDb().insert(schema.documents).values({
      id: DOCUMENT_ID,
      ownerEmail: OWNER,
      title: "Astra 3.4",
      content: "R9 base\nR10 browser save",
      bodyRevision: 10,
      visibility: "private",
      createdAt: tNull,
      updatedAt: tR10,
    });
    await getDb()
      .insert(schema.documentVersions)
      .values([
        {
          id: `a34-oldnull-${testRun}`,
          ownerEmail: OWNER,
          documentId: DOCUMENT_ID,
          title: "Astra 3.4",
          content: "Older legacy body",
          bodyRevision: null,
          groupId: `a34-gn-${testRun}`,
          groupKind: "human_session",
          actorKind: "human",
          origin: "frontend",
          operation: "update-document",
          checkpointKind: "after",
          createdAt: tNull,
        },
        {
          id: `a34-r9b-${testRun}`,
          ownerEmail: OWNER,
          documentId: DOCUMENT_ID,
          title: "Astra 3.4",
          content: "R9 base",
          bodyRevision: 9,
          groupId: `a34-g10-${testRun}`,
          groupKind: "human_session",
          actorKind: "human",
          origin: "frontend",
          operation: "update-document",
          checkpointKind: "before",
          createdAt: tR10,
        },
        {
          id: `a34-r10a-${testRun}`,
          ownerEmail: OWNER,
          documentId: DOCUMENT_ID,
          title: "Astra 3.4",
          content: "R9 base\nR10 browser save",
          bodyRevision: 10,
          groupId: `a34-g10-${testRun}`,
          groupKind: "human_session",
          actorKind: "human",
          origin: "frontend",
          operation: "update-document",
          checkpointKind: "after",
          createdAt: tR10,
        },
      ]);
    await getDb()
      .insert(schema.documentBodyIntents)
      .values({
        id: `a34-int10-${testRun}`,
        ownerEmail: OWNER,
        documentId: DOCUMENT_ID,
        writerId: "browser:legacy-tab",
        operationId: `a34-op10-${testRun}`,
        candidateHash: "a34-cand-hash",
        metadataHash: "a34-meta-hash",
        generation: 1,
        authoredBaseRevision: 9,
        committedRevision: 10,
        createdAt: tR10,
      });
    const rev10 = await currentRevision();
    // Unmarked live has R9 + L_UNSAVED, younger than R10, but idle 25 s (> 10 s)!
    await collab.applyUpdate(
      DOCUMENT_ID,
      Buffer.from(
        updateFromParagraphs(960, ["Older legacy body", "L_UNSAVED"]),
        "base64",
      ),
    );
    await getDbExec().execute({
      sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
      args: [tLiveNewerButIdle, DOCUMENT_ID],
    });

    // Must back up L_UNSAVED to History and ADOPT R10 (never stay stuck forever!)
    const recovered = await adopt({
      revision: rev10,
      adoptionUpdateBase64: buildBlindOverwriteProposal(
        await collab.getState(DOCUMENT_ID),
        ["R9 base", "R10 browser save"],
        961,
      ),
    });
    expect(recovered.status).toBe("adopted");
    const versions = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, DOCUMENT_ID));
    expect(versions.some((v) => v.content.includes("L_UNSAVED"))).toBe(true);
    const st = await collab.readSnapshotAdoptionState(DOCUMENT_ID);
    expect(st?.adoptedRevision).toBe(rev10);
  });

  it("5.1 & 5.3 (Astra): strict error allowlist redacts poisoned error.name/code/cause and exact same-byte replay handles retry, intervening update (rebase), and lost response (already-adopted)", async () => {
    const secretId = `sentinel-id-${++testRun}`;
    const secretTitle = `SENTINEL_TITLE_${testRun}`;
    const secretBody = `SENTINEL_BODY_${testRun}`;
    DOCUMENT_ID = secretId;
    const oldIso = new Date(Date.now() - 60_000).toISOString();
    await getDb().insert(schema.documents).values({
      id: secretId,
      ownerEmail: OWNER,
      title: secretTitle,
      content: "Saved snapshot",
      bodyRevision: 1,
      visibility: "private",
      createdAt: oldIso,
      updatedAt: oldIso,
    });
    await collab.applyUpdate(
      secretId,
      Buffer.from(updateFromParagraphs(965, [secretBody]), "base64"),
    );
    await getDbExec().execute({
      sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
      args: [new Date(Date.now() - 30_000).toISOString(), secretId],
    });
    const rev1 = await currentRevision();
    // Build ONE exact proposal byte buffer and replay it across failure -> success -> lost response
    const exactProposalB64 = buildBlindOverwriteProposal(
      await collab.getState(secretId),
      ["Saved snapshot"],
      966,
    );

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const origInsert = getDb().insert.bind(getDb());
    const insertSpy = vi.spyOn(getDb(), "insert").mockImplementation(((
      table: unknown,
    ) => {
      if (table === schema.documentVersions) {
        return {
          values: () => ({
            onConflictDoNothing: () => ({
              returning: async () => {
                const poisoned = new Error(
                  `SQL params: ${secretId} ${secretTitle} ${secretBody}`,
                );
                poisoned.name = `BadName_${secretTitle}`;
                Object.assign(poisoned, {
                  code: `BAD_${secretBody}`,
                  cause: { message: secretBody, code: `CAUSE_${secretId}` },
                });
                throw poisoned;
              },
            }),
          }),
        } as never;
      }
      return origInsert(table as never);
    }) as never);
    try {
      await expect(
        adopt({ revision: rev1, adoptionUpdateBase64: exactProposalB64 }),
      ).rejects.toMatchObject({
        statusCode: 503,
        errorCode: "history_backup_failed",
      });
    } finally {
      insertSpy.mockRestore();
    }
    const logged = errorSpy.mock.calls.flat().map(String).join("\n");
    errorSpy.mockRestore();
    expect(logged).toContain("history_backup_failed");
    expect(logged).not.toContain(secretId);
    expect(logged).not.toContain(secretTitle);
    expect(logged).not.toContain(secretBody);

    // 5.3a: Replay the EXACT same bytes once DB recovers -> adopted
    const retryOk = await adopt({
      revision: rev1,
      adoptionUpdateBase64: exactProposalB64,
    });
    expect(retryOk.status).toBe("adopted");

    // 5.3b: Lost successful response -> replaying the EXACT same bytes returns already-adopted (no duplication)
    const replayAfterSuccess = await adopt({
      revision: rev1,
      adoptionUpdateBase64: exactProposalB64,
    });
    expect(replayAfterSuccess.status).toBe("already-adopted");
    expect(body(replayAfterSuccess.stateBase64)).toBe(
      "<paragraph>Saved snapshot</paragraph>",
    );

    // 5.3c: Intervening collab update before exact-byte replay on a fresh doc -> rebase
    DOCUMENT_ID = `astra-53-rebase-${++testRun}`;
    await getDb().insert(schema.documents).values({
      id: DOCUMENT_ID,
      ownerEmail: OWNER,
      title: "Rebase 5.3",
      content: "Snapshot B",
      bodyRevision: 1,
      visibility: "private",
      createdAt: oldIso,
      updatedAt: oldIso,
    });
    await collab.applyUpdate(
      DOCUMENT_ID,
      Buffer.from(updateFromParagraphs(967, ["Live A"]), "base64"),
    );
    const revB = await currentRevision();
    const staleProposalB64 = buildBlindOverwriteProposal(
      await collab.getState(DOCUMENT_ID),
      ["Snapshot B"],
      968,
    );
    // Intervening peer update arrives on server before proposal
    await collab.applyUpdate(
      DOCUMENT_ID,
      Buffer.from(
        buildBlindOverwriteProposal(
          await collab.getState(DOCUMENT_ID),
          ["Live A plus peer"],
          969,
        ),
        "base64",
      ),
    );
    const rebaseRes = await adopt({
      revision: revB,
      adoptionUpdateBase64: staleProposalB64,
    });
    expect(rebaseRes.status).toBe("rebase");
    expect(body(rebaseRes.stateBase64)).toContain("Live A plus peer");
  });
});
