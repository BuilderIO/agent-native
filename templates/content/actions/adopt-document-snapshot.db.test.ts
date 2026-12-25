import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { getDbExec } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as Y from "yjs";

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
let collab: typeof import("@agent-native/core/collab");
let documentRevisionToken: typeof import("../server/lib/document-revision.js").documentRevisionToken;

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  ({ getDb, schema } = await import("../server/db/index.js"));
  adoptDocumentSnapshot = (await import("./adopt-document-snapshot.js"))
    .default;
  seedDocumentCollab = (await import("./seed-document-collab.js")).default;
  updateDocument = (await import("./update-document.js")).default;
  collab = await import("@agent-native/core/collab");
  ({ documentRevisionToken } =
    await import("../server/lib/document-revision.js"));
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
});
