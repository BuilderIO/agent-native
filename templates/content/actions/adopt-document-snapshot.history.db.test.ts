import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  applyUpdate,
  loadYDocState,
  uint8ArrayToBase64,
} from "@agent-native/core/collab";
import { getDbExec } from "@agent-native/core/db";
import { registerLabs } from "@agent-native/core/labs/registry";
import { runWithRequestContext } from "@agent-native/core/server";
import { CREATIVE_CONTEXT_LIBRARY_LAB } from "@agent-native/creative-context";
import { eq, sql } from "drizzle-orm";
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

import { materializeLiveBody } from "../shared/live-body.js";
import { pageState } from "./_adopt-document-snapshot.test-fixture.js";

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
let documentRevisionToken: typeof import("../server/lib/document-revision.js").documentRevisionToken;

beforeAll(async () => {
  registerLabs([CREATIVE_CONTEXT_LIBRARY_LAB]);
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  ({ getDb, schema } = await import("../server/db/index.js"));
  adoptDocumentSnapshot = (await import("./adopt-document-snapshot.js"))
    .default;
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

async function savedPage() {
  const [row] = await getDb()
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.id, DOCUMENT_ID));
  return row;
}

async function currentRevision(): Promise<string> {
  const row = await savedPage();
  return documentRevisionToken(row.bodyRevision, row.content);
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
});

const UNSAVED = "Words only in the live editor.";
const FORMATTED = [
  "# Notes",
  "- Read [the guide](https://example.com/guide)",
  '<table header-row="true">',
  "<tr>",
  "<td>Task</td>",
  "</tr>",
  "<tr>",
  "<td>Keep my words</td>",
  "</tr>",
  "</table>",
].join("\n");

async function typeInEditor(content: string, withMarker = true) {
  let previous: Uint8Array | undefined;
  if (withMarker) {
    const initial = await adopt({
      revision: await currentRevision(),
      adoptionUpdateBase64: proposal(10),
    });
    previous = Buffer.from(initial.stateBase64, "base64");
  }
  const live = pageState(content, previous);
  await applyUpdate(DOCUMENT_ID, live);
  return live;
}

async function outsideEdit(
  live: Uint8Array,
  saved = "Outside edit.",
  proposed = saved,
) {
  // oracle-change: Exercise the backup on a live copy older than the
  // incoming revision. Active typing is protected separately below.
  await getDbExec().execute({
    sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
    args: ["2000-01-01T00:00:00.000Z", DOCUMENT_ID],
  });
  await getDb()
    .update(schema.documents)
    .set({ content: saved, bodyRevision: (await savedPage()).bodyRevision + 1 })
    .where(eq(schema.documents.id, DOCUMENT_ID));
  return {
    revision: await currentRevision(),
    adoptionUpdateBase64: uint8ArrayToBase64(pageState(proposed, live)),
  };
}

async function versions() {
  return getDb()
    .select({ content: schema.documentVersions.content })
    .from(schema.documentVersions)
    .where(eq(schema.documentVersions.documentId, DOCUMENT_ID))
    .limit(10);
}

async function checkpoint(content: string) {
  const id = crypto.randomUUID();
  await getDb().insert(schema.documentVersions).values({
    id,
    ownerEmail: OWNER,
    documentId: DOCUMENT_ID,
    title: "Page",
    content,
  });
  return id;
}

async function restore(versionId: string) {
  const { default: restoreVersion } =
    await import("./restore-document-version.js");
  const { updatedAt } = await savedPage();
  return runWithRequestContext({ userEmail: OWNER }, () =>
    restoreVersion.run(
      { documentId: DOCUMENT_ID, versionId, expectedUpdatedAt: updatedAt },
      { caller: "frontend", userEmail: OWNER },
    ),
  );
}

function snapshotOf(live: Uint8Array): string {
  const doc = new Y.Doc();
  try {
    Y.applyUpdate(doc, live);
    return uint8ArrayToBase64(Y.encodeSnapshot(Y.snapshot(doc)));
  } finally {
    doc.destroy();
  }
}

async function saveTyping(
  base: Awaited<ReturnType<typeof savedPage>>,
  content: string,
  live?: Uint8Array,
) {
  const { default: update } = await import("./update-document.js");
  const revision = documentRevisionToken(base.bodyRevision, base.content);
  return runWithRequestContext({ userEmail: OWNER }, () =>
    update.run(
      {
        id: DOCUMENT_ID,
        content,
        baseRevision: revision,
        authoredBaseRevision: revision,
        authoredBaseContent: base.content,
        authoredCandidateContent: content,
        ...(live
          ? {
              liveCopyAware: true as const,
              authoredLiveSnapshotBase64: snapshotOf(live),
            }
          : {}),
        editorSessionId: DOCUMENT_ID,
        editorEditGeneration: 1,
        historySessionId: DOCUMENT_ID,
        browserSaveAttemptId: DOCUMENT_ID,
      },
      { caller: "frontend", userEmail: OWNER },
    ),
  );
}

describe("History before snapshot adoption", () => {
  async function serverMerge(mode: "replace" | "delete") {
    const { default: edit } = await import("./edit-document.js");
    const base = "Outside paragraph.\nMiddle unchanged.\nBudget pending.";
    await getDb()
      .update(schema.documents)
      .set({ content: base })
      .where(eq(schema.documents.id, DOCUMENT_ID));
    const baseRow = await savedPage();
    const revision = await currentRevision();
    const initial = await adopt({
      revision,
      adoptionUpdateBase64: uint8ArrayToBase64(pageState(base)),
    });
    const content = base.replace(
      "Outside paragraph.",
      "Outside paragraph. " + UNSAVED,
    );
    const live = pageState(content, Buffer.from(initial.stateBase64, "base64"));
    await applyUpdate(DOCUMENT_ID, live);
    const replacement =
      mode === "delete"
        ? "Middle unchanged.\nBudget approved."
        : "New paragraph.\nMiddle unchanged.\nBudget approved.";
    await runWithRequestContext({ userEmail: OWNER }, () =>
      edit.run(
        {
          id: DOCUMENT_ID,
          baseRevision: revision,
          idempotencyKey: DOCUMENT_ID,
          contextModeOverride: "off",
          edits: [{ find: base, replace: replacement }],
        },
        { caller: "mcp", userEmail: OWNER },
      ),
    );
    // The browser proposal is unchanged. Only the server's update can
    // cause a replacement, and that update can depend on the live state.
    const input = {
      revision: await currentRevision(),
      adoptionUpdateBase64: uint8ArrayToBase64(live),
      mergeOnServer: "only" as const,
    };
    return { input, content, baseRow, live, replacement };
  }

  async function checkServerMerge({
    input,
    content,
  }: Awaited<ReturnType<typeof serverMerge>>) {
    const result = await adopt(input);
    expect(result.status).toBe("adopted");
    expect(body(result.stateBase64)).toContain("Budget approved.");
    expect((await adopt(input)).status).toBe("already-adopted");
    const checkpoints = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, DOCUMENT_ID));
    expect(
      checkpoints.filter((row) => row.checkpointKind === "recovery"),
    ).toMatchObject([{ content }]);
  }

  it("backs up the live page once before a server merge (replace)", async () => {
    await checkServerMerge(await serverMerge("replace"));
  });

  it("lets the save report a deletion of the line being edited", async () => {
    const { input, content, baseRow, live, replacement } =
      await serverMerge("delete");
    const before = await loadYDocState(DOCUMENT_ID);
    const recoveries = async () =>
      (
        await getDb()
          .select()
          .from(schema.documentVersions)
          .where(eq(schema.documentVersions.documentId, DOCUMENT_ID))
      ).filter((row) => row.checkpointKind === "recovery");
    // oracle-change: Decision A keeps the edited line and reports the deletion on save.
    expect((await adopt(input)).status).toBe("stale");
    expect(await loadYDocState(DOCUMENT_ID)).toEqual(before);
    expect(await recoveries()).toEqual([]);

    const saved = await saveTyping(baseRow, content, live);
    const outcome =
      "bodyIntentOutcome" in saved ? saved.bodyIntentOutcome : undefined;
    expect(outcome).toMatchObject({
      status: "applied",
      setAsideCheckpointId: expect.any(String),
    });
    const displaced = await recoveries();
    expect(displaced).toMatchObject([
      { operation: "update-document-set-aside", content: replacement },
    ]);
    expect(outcome).toMatchObject({ setAsideCheckpointId: displaced[0].id });
    const merged = content.replace("Budget pending.", "Budget approved.");
    expect((await savedPage()).content).toBe(merged);
    const result = await adopt({ ...input, revision: await currentRevision() });
    expect(result.status).toBe("adopted");
    const doc = new Y.Doc();
    try {
      Y.applyUpdate(doc, Buffer.from(result.stateBase64, "base64"));
      expect(materializeLiveBody(doc)).toMatchObject({
        kind: "body",
        markdown: merged,
      });
    } finally {
      doc.destroy();
    }
    // Each original has its own checkpoint. Neither one is copied twice.
    const after = await recoveries();
    expect(
      after.map(({ operation, content }) => ({ operation, content })),
    ).toEqual(
      expect.arrayContaining([
        { operation: "update-document-set-aside", content: replacement },
        { operation: "collab-before-adopt", content },
      ]),
    );
    expect(after).toHaveLength(2);
  });

  it("keeps the original after an unreadable server update and backs it up once on retry", async () => {
    const scenario = await serverMerge("replace");
    const { input } = scenario;
    const module = await import("../server/lib/live-page.js");
    const before = await loadYDocState(DOCUMENT_ID);
    const update = vi
      .spyOn(module, "updateToPage")
      .mockReturnValueOnce(Uint8Array.of(255));
    try {
      await expect(adopt(input)).rejects.toMatchObject({
        statusCode: 422,
        errorCode: "unreadable_live_body",
      });
      expect(await loadYDocState(DOCUMENT_ID)).toEqual(before);
    } finally {
      update.mockRestore();
    }
    await checkServerMerge(scenario);
  });

  it("recovers newer typing before an older editor replaces the live page", async () => {
    const initial = await adopt({
      revision: await currentRevision(),
      adoptionUpdateBase64: proposal(10),
    });
    const saved = "Outside edit.";
    await getDb()
      .update(schema.documents)
      .set({ content: saved, bodyRevision: 1 })
      .where(eq(schema.documents.id, DOCUMENT_ID));

    // The user typed after the outside save. The old editor sends no
    // merge preference and its proposal replaces this newer live text.
    const live = pageState(UNSAVED, Buffer.from(initial.stateBase64, "base64"));
    await applyUpdate(DOCUMENT_ID, live);
    const input = {
      revision: await currentRevision(),
      adoptionUpdateBase64: uint8ArrayToBase64(pageState(saved, live)),
    };
    const before = await loadYDocState(DOCUMENT_ID);
    await getDb().execute(
      sql`ALTER TABLE document_versions ADD CONSTRAINT reject_legacy_backup CHECK (false) NOT VALID`,
    );
    try {
      await expect(adopt(input)).rejects.toMatchObject({ statusCode: 503 });
      expect(await loadYDocState(DOCUMENT_ID)).toEqual(before);
    } finally {
      await getDb().execute(
        sql`ALTER TABLE document_versions DROP CONSTRAINT reject_legacy_backup`,
      );
    }

    const result = await adopt(input);
    expect(result.status).toBe("adopted");
    expect(body(result.stateBase64)).toContain(saved);
    expect(body(result.stateBase64)).not.toContain(UNSAVED);
    expect((await adopt(input)).status).toBe("already-adopted");
    expect(await versions()).toEqual([{ content: UNSAVED }]);
  });

  it("keeps active typing live and saves it alongside the outside edit", async () => {
    const { default: edit } = await import("./edit-document.js");
    const base = await savedPage();
    const content = base.content + "\n" + UNSAVED;
    const live = await typeInEditor(content);
    const revision = await currentRevision();
    await runWithRequestContext({ userEmail: OWNER }, () =>
      edit.run(
        {
          id: DOCUMENT_ID,
          baseRevision: revision,
          idempotencyKey: DOCUMENT_ID,
          contextModeOverride: "off",
          edits: [{ find: "Outside paragraph.", replace: "Outside edit." }],
        },
        { caller: "mcp", userEmail: OWNER },
      ),
    );
    const input = {
      revision: await currentRevision(),
      adoptionUpdateBase64: uint8ArrayToBase64(
        pageState("Outside edit.", live),
      ),
      mergeOnServer: "first" as const,
    };
    const result = await adopt(input);
    // oracle-change: A current editor merges both edits instead of refusing adoption.
    expect(result.status).toBe("adopted");
    expect(body(result.stateBase64)).toContain("Outside edit.");
    expect(body(result.stateBase64)).toContain(UNSAVED);

    // The waiting save has the text and proof from before adoption.
    await saveTyping(base, content, live);
    expect((await savedPage()).content).toBe("Outside edit.\n" + UNSAVED);
    const rows = await getDb()
      .select()
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, DOCUMENT_ID));
    expect(
      rows.filter((row) => row.checkpointKind === "recovery"),
    ).toMatchObject([{ operation: "collab-before-adopt", content }]);
  });

  it.each([
    ["plain page", UNSAVED, true],
    ["formatted page", FORMATTED, true],
    ["picture-only page", "![Cover](https://example.com/cover.png)", true],
    ["divider-only page", "---", true],
    [
      "embed-only page",
      '<video src="https://example.com/video.mp4"></video>',
      true,
    ],
    ["empty table", "<table>\n<tr>\n<td></td>\n</tr>\n</table>", true],
    ["page without a prior adoption", UNSAVED, false],
  ] as const)(
    "keeps the displaced body in History (%s)",
    async (_, content, marked) => {
      const live = await typeInEditor(content, marked);
      const input = await outsideEdit(live);
      const saved = await savedPage();
      const result = await adopt(input);
      expect(result.status).toBe("adopted");
      expect(body(result.stateBase64)).toBe(body(input.adoptionUpdateBase64));
      const persisted = await loadYDocState(DOCUMENT_ID);
      if (!persisted)
        throw new Error("Adoption did not persist the live document");
      expect(body(uint8ArrayToBase64(persisted))).toBe(
        body(input.adoptionUpdateBase64),
      );
      expect(await savedPage()).toEqual(saved);
      expect(await versions()).toEqual([{ content }]);
    },
  );

  it.each([
    ["empty editor", "", "Outside edit.", "Outside edit."],
    ["unchanged proposal", UNSAVED, "Outside edit.", UNSAVED],
    ["saved page", UNSAVED, UNSAVED, "Combined edit."],
    ["recent History", UNSAVED, "Outside edit.", "Outside edit."],
  ])(
    "skips a redundant copy for %s",
    async (source, content, saved, proposed) => {
      const live = await typeInEditor(content);
      if (source === "recent History") {
        await checkpoint(content);
        await checkpoint("Later checkpoint.");
      }
      const before = await versions();
      const result = await adopt(await outsideEdit(live, saved, proposed));
      expect(result.status).toBe("adopted");
      expect(await versions()).toEqual(before);
    },
  );

  it("leaves live state intact on a failed History insert and retries once", async () => {
    const live = await typeInEditor(UNSAVED);
    const input = await outsideEdit(live);
    const before = await loadYDocState(DOCUMENT_ID);
    await getDb().execute(
      sql`ALTER TABLE document_versions ADD CONSTRAINT reject_insert CHECK (false) NOT VALID`,
    );
    const log = vi.spyOn(console, "error");
    try {
      await expect(adopt(input)).rejects.toMatchObject({ statusCode: 503 });
      expect(await loadYDocState(DOCUMENT_ID)).toEqual(before);
      expect(await versions()).toEqual([]);
      // oracle-change: Keep the existing redacted error code and driver code.
      expect(log.mock.calls).toEqual([
        ["adopt-document-snapshot: history_backup_failed", "23514"],
      ]);
    } finally {
      log.mockRestore();
      await getDb().execute(
        sql`ALTER TABLE document_versions DROP CONSTRAINT reject_insert`,
      );
    }
    expect((await adopt(input)).status).toBe("adopted");
    expect(await versions()).toEqual([{ content: UNSAVED }]);
  });

  it("makes one checkpoint when two tabs propose the same revision", async () => {
    const live = await typeInEditor(UNSAVED);
    const first = await outsideEdit(live);
    const second = {
      ...first,
      adoptionUpdateBase64: uint8ArrayToBase64(
        pageState("Outside edit.", live),
      ),
    };
    const results = await Promise.all([adopt(first), adopt(second)]);
    expect(results.map((result) => result.status).sort()).toEqual([
      "adopted",
      "already-adopted",
    ]);
    expect(await versions()).toEqual([{ content: UNSAVED }]);
  });

  it("keeps a fresh copy when the same words are displaced again after other edits", async () => {
    const first = await adopt(await outsideEdit(await typeInEditor(UNSAVED)));
    expect(first.status).toBe("adopted");
    await getDb()
      .update(schema.documentVersions)
      .set({ createdAt: "2020-01-01T00:00:00.000Z" })
      .where(eq(schema.documentVersions.documentId, DOCUMENT_ID));
    for (const text of ["One", "Two", "Three", "Four"]) await checkpoint(text);

    const live = await typeInEditor(UNSAVED);
    const second = await adopt(await outsideEdit(live, "Another edit."));
    expect(second.status).toBe("adopted");
    expect(
      (await versions()).filter((row) => row.content === UNSAVED),
    ).toHaveLength(2);
  });

  async function unsupportedBlock(words?: string) {
    const doc = new Y.Doc();
    try {
      const block = new Y.XmlElement("unsupportedBlock");
      if (words) block.insert(0, [new Y.XmlText(words)]);
      doc.getXmlFragment("default").insert(0, [block]);
      const live = Y.encodeStateAsUpdate(doc);
      await applyUpdate(DOCUMENT_ID, live);
      return live;
    } finally {
      doc.destroy();
    }
  }

  it("ignores the recovered draft when undoing a later change", async () => {
    const { default: undo } = await import("./undo-document-change.js");
    const { recordDocumentHistoryTransition } =
      await import("../server/lib/document-history.js");
    const documentId = DOCUMENT_ID;
    const input = await outsideEdit(await typeInEditor(UNSAVED));
    const before = { title: "Page", content: "Outside edit." };
    const after = { title: "Page", content: "Later change." };
    await getDb()
      .insert(schema.documentVersions)
      .values({
        ...before,
        id: crypto.randomUUID(),
        documentId,
        ownerEmail: OWNER,
        checkpointKind: "after",
        createdAt: "2020-01-01T00:00:00.000Z",
      });
    expect((await adopt(input)).status).toBe("adopted");

    // A later edit with no separate before checkpoint looks back to the last saved state.
    await getDb()
      .update(schema.documents)
      .set(after)
      .where(eq(schema.documents.id, documentId));
    const { groupId } = await recordDocumentHistoryTransition({
      db: getDb(),
      ownerEmail: OWNER,
      documentId,
      before,
      after,
      cause: { operation: "update-document", skipBeforeCheckpoint: true },
      now: new Date().toISOString(),
    });
    const result = await runWithRequestContext({ userEmail: OWNER }, () =>
      undo.run(
        { documentId, groupId, idempotencyKey: crypto.randomUUID() },
        { caller: "frontend", userEmail: OWNER },
      ),
    );
    expect(result.outcome).toBe("undone");
    expect((await savedPage()).content).toBe(before.content);
  });

  it.each(["proposal", "saved page", "recent History"])(
    "keeps a lossy copy even if the words match the %s",
    async (source) => {
      const live = await unsupportedBlock(UNSAVED);
      if (source === "recent History") await checkpoint(UNSAVED);
      const input = await outsideEdit(
        live,
        source === "saved page" ? UNSAVED : "Outside edit.",
        source === "proposal" ? UNSAVED : "Changed block.",
      );
      expect((await adopt(input)).status).toBe("adopted");
      await recoverBackup();
    },
  );

  it("accepts unchanged unreadable XML without a recovery entry", async () => {
    const live = await unsupportedBlock();
    const proposal = new Y.Doc();
    try {
      Y.applyUpdate(proposal, live);
      const fragment = proposal.getXmlFragment("default");
      fragment.delete(0, 1);
      fragment.insert(0, [new Y.XmlElement("unsupportedBlock")]);
      const result = await adopt({
        revision: await currentRevision(),
        adoptionUpdateBase64: uint8ArrayToBase64(
          Y.encodeStateAsUpdate(proposal),
        ),
      });
      expect(result.status).toBe("adopted");
      expect(await versions()).toEqual([]);
    } finally {
      proposal.destroy();
    }
  });

  it.each(["ECONNREFUSED", "CONNECT_TIMEOUT"])(
    "logs only the driver code for a failed History insert (%s)",
    async (code) => {
      const input = await outsideEdit(await typeInEditor(UNSAVED));
      const log = vi.spyOn(console, "error");
      const insert = vi.spyOn(getDb(), "insert").mockImplementationOnce(() => {
        throw Object.assign(new Error(UNSAVED), { cause: { code } });
      });
      try {
        await expect(adopt(input)).rejects.toMatchObject({ statusCode: 503 });
        // oracle-change: Keep the existing redacted error code and driver code.
        expect(log.mock.calls).toEqual([
          ["adopt-document-snapshot: history_backup_failed", code],
        ]);
      } finally {
        insert.mockRestore();
        log.mockRestore();
      }
    },
  );

  it("restores the words from a block the editor schema cannot read", async () => {
    const live = await unsupportedBlock(UNSAVED);
    const result = await adopt(await outsideEdit(live));
    expect(result.status).toBe("adopted");
    await recoverBackup();
  });

  async function expectRetainedLiveCopy(
    input: Awaited<ReturnType<typeof outsideEdit>>,
    errorClass: string,
    existing: { content: string }[] = [],
  ) {
    const before = await loadYDocState(DOCUMENT_ID);
    const log = vi.spyOn(console, "error");
    try {
      // oracle-change: A failed conversion must stop this replacement.
      await expect(adopt(input)).rejects.toMatchObject({
        statusCode: 422,
        errorCode: "unreadable_live_body",
      });
      // oracle-change: Retain the original bytes, including unknown blocks.
      expect(await loadYDocState(DOCUMENT_ID)).toEqual(before);
      expect(await versions()).toEqual(existing);
      // oracle-change: Conversion failures are distinct from database failures.
      expect(log.mock.calls).toEqual([
        ["adopt-document-snapshot: unreadable live body", errorClass],
      ]);
    } finally {
      log.mockRestore();
    }
  }

  it("retains an unreadable block with no words and accepts the next save", async () => {
    const input = await outsideEdit(await unsupportedBlock());
    await expectRetainedLiveCopy(input, "Error");
    const base = await savedPage();
    const next = base.content + " Next word.";
    const before = await loadYDocState(DOCUMENT_ID);
    if (!before) throw new Error("Missing live document");
    await applyUpdate(DOCUMENT_ID, pageState(next, before));
    await saveTyping(base, next);
    expect((await savedPage()).content).toBe(next);
  });

  it("retains the original when materializing the live copy throws", async () => {
    const input = await outsideEdit(await typeInEditor(UNSAVED));
    const liveBody = await import("../shared/live-body.js");
    const materialize = vi
      .spyOn(liveBody, "materializeLiveBody")
      .mockImplementationOnce(() => {
        throw Object.assign(new TypeError(UNSAVED), { code: "PRIVATE" });
      });
    try {
      await expectRetainedLiveCopy(input, "TypeError");
    } finally {
      materialize.mockRestore();
    }
  });

  it.each(["live copy", "recent checkpoint"])(
    "retains the original when canonicalizing the %s throws",
    async (source) => {
      const input = await outsideEdit(await typeInEditor(UNSAVED));
      const recent = source === "recent checkpoint";
      const target = recent ? "Previous saved text" : UNSAVED;
      if (recent) await checkpoint(target);
      const nfm = await import("../shared/nfm.js");
      const original = nfm.canonicalizeNfm;
      const canonicalize = vi
        .spyOn(nfm, "canonicalizeNfm")
        .mockImplementation((value) => {
          if (value === target) throw new RangeError(target);
          return original(value);
        });
      try {
        await expectRetainedLiveCopy(
          input,
          "RangeError",
          recent ? [{ content: target }] : [],
        );
      } finally {
        canonicalize.mockRestore();
      }
    },
  );

  it("keeps the live copy and retries when the History read fails", async () => {
    const input = await outsideEdit(await typeInEditor(UNSAVED));
    const before = await loadYDocState(DOCUMENT_ID);
    await getDb().execute(
      sql`ALTER TABLE document_versions RENAME TO unavailable_versions`,
    );
    const log = vi.spyOn(console, "error");
    try {
      await expect(adopt(input)).rejects.toMatchObject({ statusCode: 503 });
      expect(await loadYDocState(DOCUMENT_ID)).toEqual(before);
      // oracle-change: Keep the existing redacted error code and driver code.
      expect(log.mock.calls).toEqual([
        ["adopt-document-snapshot: history_backup_failed", "42P01"],
      ]);
    } finally {
      log.mockRestore();
      await getDb().execute(
        sql`ALTER TABLE unavailable_versions RENAME TO document_versions`,
      );
    }
    expect((await adopt(input)).status).toBe("adopted");
    expect(await versions()).toEqual([{ content: UNSAVED }]);
  });

  it("opens and restores the words typed just before a deliberate restore", async () => {
    const older = await checkpoint("Earlier page.");
    const live = await typeInEditor(UNSAVED);
    await restore(older);
    expect((await savedPage()).content).toBe("Earlier page.");
    const adoptionUpdateBase64 = uint8ArrayToBase64(
      pageState("Earlier page.", live),
    );
    const result = await adopt({
      revision: await currentRevision(),
      adoptionUpdateBase64,
    });
    expect(result.status).toBe("adopted");
    expect(body(result.stateBase64)).toBe(body(adoptionUpdateBase64));
    await recoverBackup();
  });

  async function recoverBackup() {
    const { default: list } = await import("./list-document-history.js");
    const { default: open } =
      await import("./get-document-history-checkpoint.js");
    const documentId = DOCUMENT_ID;
    const { groups } = await runWithRequestContext({ userEmail: OWNER }, () =>
      list.run({ documentId, limit: 10 }),
    );
    const backup = groups.find(
      (group) => group.operation === "collab-before-adopt",
    );
    if (!backup) throw new Error("No History entry for the displaced text");
    const versionId = backup.latestCheckpointId;
    const { checkpoint: opened } = await runWithRequestContext(
      { userEmail: OWNER },
      () => open.run({ documentId, versionId }),
    );
    expect(opened.checkpointKind).toBe("recovery");
    expect(opened.content).toBe(UNSAVED);
    await restore(versionId);
    expect((await savedPage()).content).toBe(UNSAVED);
  }
});
