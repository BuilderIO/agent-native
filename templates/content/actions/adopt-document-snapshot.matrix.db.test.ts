import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { getDbExec } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server";
import { prosemirrorToYXmlFragment } from "@tiptap/y-tiptap";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";

import { buildEditorBody } from "../server/live-copy/build-body.js";
import { openEditorTab } from "../server/test-support/open-editor-tab.js";
import { createContentEditorStructuralSchema } from "../shared/content-editor-structural-schema.js";
import { LIVE_BODY_FIELD, materializeLiveBody } from "../shared/live-body.js";

const structuralSchema = createContentEditorStructuralSchema();

vi.mock("@agent-native/creative-context/server", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/creative-context/server")
  >()),
  getGenerationCreativeContext: vi.fn(async () => null),
  recordGenerationCreativeContext: vi.fn(async () => {}),
}));

const TEST_DB_PATH = join(
  tmpdir(),
  `adopt-matrix-${process.pid}-${Date.now()}.pglite`,
);
const OWNER = "matrix-owner@example.com";

let getDb: typeof import("../server/db/index.js").getDb;
let schema: typeof import("../server/db/schema.js");
let adoptDocumentSnapshot: typeof import("./adopt-document-snapshot.js").default;
let seedDocumentCollab: typeof import("./seed-document-collab.js").default;
let updateDocument: typeof import("./update-document.js").default;
let editDocument: typeof import("./edit-document.js").default;
let restoreDocumentVersion: typeof import("./restore-document-version.js").default;
let collab: typeof import("@agent-native/core/collab");
let documentRevisionToken: typeof import("../server/lib/document-revision.js").documentRevisionToken;

let seq = 0;

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  ({ getDb, schema } = await import("../server/db/index.js"));
  adoptDocumentSnapshot = (await import("./adopt-document-snapshot.js"))
    .default;
  seedDocumentCollab = (await import("./seed-document-collab.js")).default;
  updateDocument = (await import("./update-document.js")).default;
  editDocument = (await import("./edit-document.js")).default;
  restoreDocumentVersion = (await import("./restore-document-version.js"))
    .default;
  collab = await import("@agent-native/core/collab");
  ({ documentRevisionToken } =
    await import("../server/lib/document-revision.js"));
  const plugin = (await import("../server/plugins/db.js")).default;
  await plugin(undefined as never);
}, 60_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

function buildYDocFromMarkdown(clientID: number, markdown: string): Uint8Array {
  const doc = new Y.Doc();
  doc.clientID = clientID;
  const fragment = doc.getXmlFragment(LIVE_BODY_FIELD);
  if (markdown === "") {
    fragment.insert(0, [new Y.XmlElement("paragraph")]);
  } else {
    const built = buildEditorBody(markdown, structuralSchema);
    if (built.kind !== "built")
      throw new Error(`buildEditorBody failed: ${built.kind}`);
    prosemirrorToYXmlFragment(built.root, fragment);
  }
  const update = Y.encodeStateAsUpdate(doc);
  doc.destroy();
  return update;
}

function buildProposalOverState(
  baseState: Uint8Array,
  targetMarkdown: string,
  clientID: number,
): string {
  const doc = new Y.Doc();
  doc.clientID = clientID;
  Y.applyUpdate(doc, baseState);
  doc.transact(() => {
    const fragment = doc.getXmlFragment(LIVE_BODY_FIELD);
    if (fragment.length > 0) fragment.delete(0, fragment.length);
    if (targetMarkdown === "") {
      fragment.insert(0, [new Y.XmlElement("paragraph")]);
    } else {
      const built = buildEditorBody(targetMarkdown, structuralSchema);
      if (built.kind !== "built")
        throw new Error(`buildEditorBody failed: ${built.kind}`);
      prosemirrorToYXmlFragment(built.root, fragment);
    }
  });
  const update = Y.encodeStateAsUpdate(doc);
  doc.destroy();
  return Buffer.from(update).toString("base64");
}

function readLiveMarkdown(stateBytes: Uint8Array): string {
  const doc = new Y.Doc();
  try {
    Y.applyUpdate(doc, stateBytes);
    const live = materializeLiveBody(doc);
    return live.kind === "body" ? live.markdown : "";
  } finally {
    doc.destroy();
  }
}

function linesOf(md: string): string[] {
  return md === "" ? [""] : md.split("\n");
}

type MarkerMode = "none" | "present";
type LiveChange =
  | "same"
  | "text-added"
  | "word-deleted"
  | "word-replaced"
  | "link-to-text"
  | "everything-cleared";
type SavedBy =
  | "this-editor"
  | "this-editor-merged-agent"
  | "agent"
  | "restore"
  | "old-no-history";
type Timing = "under-10s" | "after-30s" | "live-newer-after-30s";
type FirstBrowser = "returns-with-save" | "gone-for-good";

const BASE_P1 = "Do not ship this release.";
const BASE_P2 = "Read [guide](https://example.org/STOP) carefully.";
const BASE_P3 = "Agent paragraph unchanged.";
const BASE_P4 = "Peer paragraph unchanged.";
const BASE_P5 = "Followup paragraph unchanged.";
const BASE_BODY = [BASE_P1, BASE_P2, BASE_P3, BASE_P4, BASE_P5].join("\n");
const OLDER_RESTORE_BODY = [
  "Restored older paragraph.",
  BASE_P2,
  BASE_P3,
  BASE_P4,
  BASE_P5,
].join("\n");

function applyLiveEdit(
  base: string,
  change: LiveChange,
): {
  liveBody: string;
  humanToken: string | null;
  removedToken: string | null;
} {
  const lines = base.split("\n");
  if (change === "same") {
    return { liveBody: base, humanToken: null, removedToken: null };
  }
  if (change === "text-added") {
    lines[0] = `${lines[0]} HUMAN_ADD`;
    return {
      liveBody: lines.join("\n"),
      humanToken: "HUMAN_ADD",
      removedToken: null,
    };
  }
  if (change === "word-deleted") {
    lines[0] = lines[0].replace("not ", "");
    return {
      liveBody: lines.join("\n"),
      humanToken: "Do ship",
      removedToken: "Do not ship",
    };
  }
  if (change === "word-replaced") {
    lines[0] = lines[0].replace("release", "REPLACED_WORD");
    return {
      liveBody: lines.join("\n"),
      humanToken: "REPLACED_WORD",
      removedToken: "this release",
    };
  }
  if (change === "link-to-text") {
    lines[1] = "Read STOP carefully.";
    return {
      liveBody: lines.join("\n"),
      humanToken: "Read STOP carefully.",
      removedToken: "[guide](https://example.org/STOP)",
    };
  }
  // everything-cleared
  return {
    liveBody: "",
    humanToken: null,
    removedToken: "Do not ship",
  };
}

interface MatrixRow {
  marker: MarkerMode;
  liveVsBase: LiveChange;
  savedBy: SavedBy;
  timing: Timing;
  firstBrowser: FirstBrowser;
}

const ROWS: MatrixRow[] = [];
const MARKERS: MarkerMode[] = ["none", "present"];
const LIVE_CHANGES: LiveChange[] = [
  "same",
  "text-added",
  "word-deleted",
  "word-replaced",
  "link-to-text",
  "everything-cleared",
];
const SAVED_BYS: SavedBy[] = [
  "this-editor",
  "this-editor-merged-agent",
  "agent",
  "restore",
  "old-no-history",
];
const TIMING_BROWSER: Array<[Timing, FirstBrowser]> = [
  ["under-10s", "returns-with-save"],
  ["under-10s", "gone-for-good"],
  ["after-30s", "gone-for-good"],
  ["live-newer-after-30s", "gone-for-good"],
];

for (const marker of MARKERS) {
  for (const liveVsBase of LIVE_CHANGES) {
    for (const savedBy of SAVED_BYS) {
      if (savedBy === "old-no-history" && marker === "present") continue;
      for (const [timing, firstBrowser] of TIMING_BROWSER) {
        ROWS.push({ marker, liveVsBase, savedBy, timing, firstBrowser });
      }
    }
  }
}

describe("adopt-document-snapshot decision matrix", () => {
  it("1b-with-marker: bodyHoldsChanges rejects blind overwrite that reverts link-to-plain-text", async () => {
    const { bodyHoldsChanges } =
      await import("../shared/document-intent-merge.js");
    const base = BASE_BODY;
    const live = applyLiveEdit(BASE_BODY, "link-to-text").liveBody;
    const blindSame = BASE_BODY;
    const blindWithAgent = [
      BASE_P1,
      BASE_P2,
      `${BASE_P3} AGENT_G`,
      BASE_P4,
    ].join("\n");
    const mergedWithAgent = [
      BASE_P1,
      "Read STOP carefully.",
      `${BASE_P3} AGENT_G`,
      BASE_P4,
    ].join("\n");
    expect(bodyHoldsChanges(base, blindSame, live)).toBe(false);
    expect(bodyHoldsChanges(base, blindWithAgent, live)).toBe(false);
    expect(bodyHoldsChanges(base, mergedWithAgent, live)).toBe(true);
  });

  it.each(ROWS)(
    "$marker | $liveVsBase | $savedBy | $timing | $firstBrowser",
    async (row) => {
      const id = `matrix-${++seq}`;
      const nowMs = Date.now();
      const liveAgeMs = row.timing === "under-10s" ? 1_500 : 35_000;
      const saveAgeMs =
        row.timing === "under-10s"
          ? 2_000
          : row.timing === "after-30s"
            ? 5_000
            : 40_000;
      const tInit = new Date(nowMs - 90_000).toISOString();
      const tBeforeSave = new Date(nowMs - 60_000).toISOString();
      const tSave = new Date(nowMs - saveAgeMs).toISOString();
      const tLive = new Date(nowMs - liveAgeMs).toISOString();

      // 1. Create initial page at R0 -> R1 = BASE_BODY (or old-no-history at R1 with 0 version rows).
      await getDb()
        .insert(schema.documents)
        .values({
          id,
          ownerEmail: OWNER,
          title: "Matrix page",
          content: row.savedBy === "restore" ? OLDER_RESTORE_BODY : BASE_BODY,
          bodyRevision: row.savedBy === "old-no-history" ? 1 : 0,
          visibility: "private",
          createdAt: tInit,
          updatedAt: tInit,
        });

      const getCurrentDoc = async () => {
        const rows = await getDb()
          .select()
          .from(schema.documents)
          .where(eq(schema.documents.id, id));
        return rows[0];
      };

      const revOf = (d: { bodyRevision: number; content: string | null }) =>
        documentRevisionToken(d.bodyRevision, d.content ?? "");

      let restoreCheckpointId: string | null = null;
      if (row.savedBy === "restore") {
        // Move R0 (OLDER_RESTORE_BODY) -> R1 (BASE_BODY) via real updateDocument so History has OLDER_RESTORE_BODY.
        const d0 = await getCurrentDoc();
        await runWithRequestContext({ userEmail: OWNER }, () =>
          updateDocument.run(
            {
              id,
              content: BASE_BODY,
              baseRevision: revOf(d0),
              authoredBaseRevision: revOf(d0),
              liveCopyAware: true,
              authoredBaseContent: OLDER_RESTORE_BODY,
              authoredCandidateContent: BASE_BODY,
              editorSessionId: `init-${seq}`,
              editorEditGeneration: 1,
              historySessionId: `h-init-${seq}`,
              browserSaveAttemptId: `att-init-${seq}`,
            },
            { caller: "frontend", userEmail: OWNER } as never,
          ),
        );
        const versions = await getDb()
          .select()
          .from(schema.documentVersions)
          .where(eq(schema.documentVersions.documentId, id));
        restoreCheckpointId =
          versions.find((v) => v.content === OLDER_RESTORE_BODY)?.id ?? null;
      } else if (row.savedBy !== "old-no-history") {
        // Establish R1 = BASE_BODY via real browser save so History + intents exist.
        await getDb()
          .update(schema.documents)
          .set({ content: "Seed line.", bodyRevision: 0 })
          .where(eq(schema.documents.id, id));
        const d0 = await getCurrentDoc();
        await runWithRequestContext({ userEmail: OWNER }, () =>
          updateDocument.run(
            {
              id,
              content: BASE_BODY,
              baseRevision: revOf(d0),
              authoredBaseRevision: revOf(d0),
              liveCopyAware: true,
              authoredBaseContent: "Seed line.",
              authoredCandidateContent: BASE_BODY,
              editorSessionId: `init-${seq}`,
              editorEditGeneration: 1,
              historySessionId: `h-init-${seq}`,
              browserSaveAttemptId: `att-init-${seq}`,
            },
            { caller: "frontend", userEmail: OWNER } as never,
          ),
        );
      }

      const dBase = await getCurrentDoc();
      const revBase = revOf(dBase);

      // 2. Seed collab doc (with or without adoption marker) at BASE_BODY, then apply A's unsaved live edit.
      if (row.marker === "present") {
        await runWithRequestContext({ userEmail: OWNER }, () =>
          seedDocumentCollab.run(
            {
              id,
              seedUpdateBase64: Buffer.from(
                buildYDocFromMarkdown(10, BASE_BODY),
              ).toString("base64"),
            },
            { caller: "frontend", userEmail: OWNER } as never,
          ),
        );
      } else {
        const raw = buildYDocFromMarkdown(10, BASE_BODY);
        await collab.saveYDocState(id, raw, BASE_BODY);
      }

      const liveEdit = applyLiveEdit(BASE_BODY, row.liveVsBase);
      if (row.liveVsBase !== "same") {
        const prevState = await collab.getState(id);
        const editUpdate = Buffer.from(
          buildProposalOverState(prevState, liveEdit.liveBody, 11),
          "base64",
        );
        await collab.applyUpdate(id, editUpdate);
      }

      // 3. Produce the newest saved body according to savedBy.
      let agentToken: string | null = null;
      if (row.savedBy === "this-editor") {
        // Saved body is already BASE_BODY (R1 from this editor).
      } else if (row.savedBy === "agent") {
        agentToken = "AGENT_G";
        await runWithRequestContext({ userEmail: OWNER }, () =>
          editDocument.run(
            {
              id,
              baseRevision: revBase,
              idempotencyKey: `ag-${seq}`,
              contextModeOverride: "off",
              edits: [{ find: BASE_P3, replace: `${BASE_P3} ${agentToken}` }],
            },
            { caller: "mcp", userEmail: OWNER } as never,
          ),
        );
      } else if (row.savedBy === "this-editor-merged-agent") {
        agentToken = "AGENT_G";
        await runWithRequestContext({ userEmail: OWNER }, () =>
          editDocument.run(
            {
              id,
              baseRevision: revBase,
              idempotencyKey: `agm-${seq}`,
              contextModeOverride: "off",
              edits: [{ find: BASE_P3, replace: `${BASE_P3} ${agentToken}` }],
            },
            { caller: "mcp", userEmail: OWNER } as never,
          ),
        );
        // Server merges a human_session save from A (prior edit in P4) on top of agent edit -> R3!
        const priorCandidate = [
          BASE_P1,
          BASE_P2,
          BASE_P3,
          `${BASE_P4} A_MERGED`,
          BASE_P5,
        ].join("\n");
        await runWithRequestContext({ userEmail: OWNER }, () =>
          updateDocument.run(
            {
              id,
              content: priorCandidate,
              baseRevision: revBase,
              authoredBaseRevision: revBase,
              liveCopyAware: true,
              authoredBaseContent: BASE_BODY,
              authoredCandidateContent: priorCandidate,
              editorSessionId: `tab-a-m-${seq}`,
              editorEditGeneration: 1,
              historySessionId: `h-a-m-${seq}`,
              browserSaveAttemptId: `att-a-m-${seq}`,
            },
            { caller: "frontend", userEmail: OWNER } as never,
          ),
        );
      } else if (row.savedBy === "restore") {
        await runWithRequestContext({ userEmail: OWNER }, () =>
          restoreDocumentVersion.run(
            {
              documentId: id,
              versionId: restoreCheckpointId as string,
              expectedUpdatedAt: dBase.updatedAt,
            },
            { caller: "frontend", userEmail: OWNER } as never,
          ),
        );
      } else {
        // Pre-deploy page with no History rows at all; SQL differs from live.
        await getDb()
          .update(schema.documents)
          .set({
            content: [
              BASE_P1,
              BASE_P2,
              `${BASE_P3} OLD_SQL`,
              BASE_P4,
              BASE_P5,
            ].join("\n"),
            bodyRevision: 2,
            updatedAt: tBeforeSave,
          })
          .where(eq(schema.documents.id, id));
      }

      // Pin timestamps deterministically for under-10s vs after-30s vs live-newer-after-30s.
      const dBeforePin = await getCurrentDoc();
      await getDb()
        .update(schema.documents)
        .set({ updatedAt: tSave })
        .where(eq(schema.documents.id, id));
      await getDbExec().execute({
        sql: "UPDATE document_versions SET created_at = ?, updated_at = ? WHERE document_id = ? AND (body_revision = ? OR body_revision IS NULL)",
        args: [tSave, tSave, id, dBeforePin.bodyRevision],
      });
      await getDbExec().execute({
        sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
        args: [tLive, id],
      });

      const dSaved = await getCurrentDoc();
      const revSaved = revOf(dSaved);
      const savedContent = dSaved.content;

      // oracle-change: A's tab is listed as open here, since a deletion no open
      // tab stands behind no longer holds against the saved page. Without one, "a tab changed the live copy and
      // never saved that" in update-document.db.test.ts covers what happens.
      await openEditorTab(id, OWNER);

      // 4. Tab B opens and sends a blind adoption proposal of savedContent.
      const stateBeforeB = await collab.getState(id);
      const bAdopt1 = await runWithRequestContext({ userEmail: OWNER }, () =>
        adoptDocumentSnapshot.run(
          {
            id,
            revision: revSaved,
            mergeOnServer: "first",
            adoptionUpdateBase64: buildProposalOverState(
              stateBeforeB,
              savedContent,
              201,
            ),
          },
          { caller: "frontend", userEmail: OWNER } as never,
        ),
      );
      // oracle-change: A's tab asks as well, as every open one does, and only its
      // own request settles what it deleted. B alone changes nothing there.
      if (bAdopt1.status === "stale") {
        await runWithRequestContext({ userEmail: OWNER }, () =>
          adoptDocumentSnapshot.run(
            {
              id,
              revision: revSaved,
              mergeOnServer: "first",
              editorHoldsUnsaved: true,
              adoptionUpdateBase64: buildProposalOverState(
                stateBeforeB,
                savedContent,
                203,
              ),
            },
            { caller: "frontend", userEmail: OWNER } as never,
          ),
        );
      }
      const liveAfterB1 = readLiveMarkdown(await collab.getState(id));

      // Check 5: second proposal of the same revision changes nothing.
      const stateBeforeB2 = await collab.getState(id);
      const bAdopt2 = await runWithRequestContext({ userEmail: OWNER }, () =>
        adoptDocumentSnapshot.run(
          {
            id,
            revision: revSaved,
            mergeOnServer: "first",
            adoptionUpdateBase64: buildProposalOverState(
              stateBeforeB2,
              savedContent,
              202,
            ),
          },
          { caller: "frontend", userEmail: OWNER } as never,
        ),
      );
      const liveAfterB2 = readLiveMarkdown(await collab.getState(id));
      expect(liveAfterB2, "Check 5: 2nd proposal changes live").toBe(
        liveAfterB1,
      );
      expect(
        bAdopt1.status !== "adopted" || bAdopt2.status === "already-adopted",
        "Check 5: 2nd proposal status must be already-adopted after adopt",
      ).toBe(true);

      // Check 2: active person's unsaved deletion/replacement is NOT undone in live copy under 10s
      // (or live-newer-after-30s with verified base), except explicit restore.
      const check2Applies =
        (row.timing === "under-10s" ||
          (row.timing === "live-newer-after-30s" &&
            row.savedBy !== "old-no-history")) &&
        row.savedBy !== "restore" &&
        (row.liveVsBase === "word-deleted" ||
          row.liveVsBase === "word-replaced" ||
          row.liveVsBase === "link-to-text" ||
          row.liveVsBase === "everything-cleared");
      expect(
        !check2Applies ||
          !liveEdit.humanToken ||
          liveAfterB1.includes(liveEdit.humanToken),
        "Check 2: active replacement/deletion kept in live",
      ).toBe(true);
      expect(
        !check2Applies ||
          !liveEdit.removedToken ||
          !liveAfterB1.includes(liveEdit.removedToken),
        "Check 2: active deleted/replaced text not restored in live",
      ).toBe(true);

      // Clears check: everything-cleared under 10s (or live-newer-after-30s with verified base) stays cleared in live.
      const clearCheckApplies =
        row.liveVsBase === "everything-cleared" &&
        row.savedBy !== "restore" &&
        (row.timing === "under-10s" ||
          (row.timing === "live-newer-after-30s" &&
            row.savedBy !== "old-no-history"));
      expect(
        !clearCheckApplies ||
          liveAfterB1.replace(/<empty-block\s*\/>/g, "").trim() === "",
        "Clears check: cleared page stays empty in live",
      ).toBe(true);

      // Release invariant: when a base is verified, a live copy NEWER than the save must not be overwritten even after 30s.
      const liveNewerInvariantApplies =
        row.timing === "live-newer-after-30s" &&
        row.savedBy !== "old-no-history" &&
        row.savedBy !== "restore" &&
        row.liveVsBase === "text-added" &&
        Boolean(liveEdit.humanToken);
      expect(
        !liveNewerInvariantApplies ||
          liveAfterB1.includes(liveEdit.humanToken ?? ""),
        "Live newer than save with verified base must not be overwritten after 30s",
      ).toBe(true);

      // Check 1 (post-adopt): no visible human text disappears from live AND SQL AND History.
      const versionsAfterAdopt = await getDb()
        .select()
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, id));
      const humanToken = liveEdit.humanToken;
      const anywhereAfterAdopt =
        !humanToken ||
        liveAfterB1.includes(humanToken) ||
        savedContent.includes(humanToken) ||
        versionsAfterAdopt.some((v) => v.content.includes(humanToken));
      expect(
        anywhereAfterAdopt,
        "Check 1: human visible text exists in live, SQL, or History",
      ).toBe(true);

      // 5. Next save: either A returns with its save (base = revBase) or B saves (base = revSaved).
      const nextWord = "NEXT_SAVE_OK";
      const nextBaseRev =
        row.firstBrowser === "returns-with-save" ? revBase : revSaved;
      const nextBaseContent =
        row.firstBrowser === "returns-with-save" ? BASE_BODY : savedContent;
      const baseLiveLines = linesOf(liveAfterB1);
      const nextCandidate =
        baseLiveLines[baseLiveLines.length - 1] === "" ||
        baseLiveLines[baseLiveLines.length - 1] === "<empty-block/>"
          ? nextWord
          : [
              ...baseLiveLines.slice(0, -1),
              `${baseLiveLines[baseLiveLines.length - 1]} ${nextWord}`,
            ].join("\n");

      const nextSave = (await runWithRequestContext({ userEmail: OWNER }, () =>
        updateDocument.run(
          {
            id,
            content: nextCandidate,
            baseRevision: nextBaseRev,
            authoredBaseRevision: nextBaseRev,
            liveCopyAware: true,
            authoredBaseContent: nextBaseContent,
            authoredCandidateContent: nextCandidate,
            editorSessionId: `next-${seq}`,
            editorEditGeneration: 2,
            historySessionId: `h-next-${seq}`,
            browserSaveAttemptId: `att-next-${seq}`,
          },
          { caller: "frontend", userEmail: OWNER } as never,
        ),
      )) as { preservationRequired?: boolean };

      const dFinal = await getCurrentDoc();
      const finalSql = dFinal.content;
      const finalVersions = await getDb()
        .select()
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, id));

      // Check 3: agent's text is neither lost nor removed by a save that never saw it.
      expect(
        !agentToken || finalSql.includes(agentToken),
        "Check 3: agent text survives in SQL",
      ).toBe(true);

      // Check 4: next save reaches SQL immediately, except for the remaining
      // rows where Save 1 uses ordinary (non-marker-fallback) merge or
      // old-no-history under 10s; Item 5 already resolves the gone-for-good
      // marker-fallback rows on Save 1 itself!
      const wasInPrevious44Rows =
        (row.savedBy === "old-no-history" && row.timing === "under-10s") ||
        (row.liveVsBase === "everything-cleared" &&
          (row.savedBy === "agent" ||
            row.savedBy === "this-editor-merged-agent") &&
          row.timing !== "after-30s") ||
        (row.savedBy === "restore" &&
          row.timing === "under-10s" &&
          row.liveVsBase !== "same");
      // After Commit 6 tightening:
      // - old-no-history under 10s preserves Save 1 (no verifiable base).
      // - minimal block merge (4.1-4.3) returns null on delete-vs-edit
      //   (everything-cleared vs agent/merged-agent), same-block replace/delete,
      //   and formatted/link blocks.
      // - removing single-block heuristic (3.2) preserves Save 1 on unmarked
      //   R0->R1 destructive live edits (word-deleted/word-replaced/link-to-text).
      // - a restore goes into the live copy beside what was typed; words deleted
      //   or replaced there since still refuse it, even after 30s.
      const liveNewerThanSave = row.timing !== "after-30s";
      const stillPreservedOnSave1 =
        (row.savedBy === "old-no-history" && row.timing === "under-10s") ||
        (row.savedBy === "restore" &&
          liveNewerThanSave &&
          (row.liveVsBase === "word-deleted" ||
            row.liveVsBase === "word-replaced" ||
            row.liveVsBase === "everything-cleared") &&
          !(row.marker === "none" && row.firstBrowser === "gone-for-good")) ||
        (row.liveVsBase === "everything-cleared" &&
          liveNewerThanSave &&
          (row.savedBy === "agent" ||
            row.savedBy === "this-editor-merged-agent")) ||
        (row.marker === "none" &&
          liveNewerThanSave &&
          (row.liveVsBase === "word-deleted" ||
            row.liveVsBase === "word-replaced" ||
            row.liveVsBase === "link-to-text") &&
          (row.savedBy === "this-editor" ||
            (row.firstBrowser === "gone-for-good" &&
              (row.savedBy === "agent" ||
                row.savedBy === "this-editor-merged-agent"))));
      expect(
        Boolean(nextSave.preservationRequired),
        "Check 4: Save 1 preservationRequired matches exact outcome",
      ).toBe(stillPreservedOnSave1);
      expect(
        stillPreservedOnSave1
          ? finalVersions.some((v) => v.content.includes(nextWord))
          : finalSql.includes(nextWord),
        "Check 4: Save 1 word lands in SQL (or History on preserved Save 1)",
      ).toBe(true);

      // Re-read live at end instead of reusing stale liveAfterB1 (L675).
      const liveAfterSave1 = readLiveMarkdown(await collab.getState(id));
      const anywhereAfterSave1 =
        !humanToken ||
        finalSql.includes(humanToken) ||
        liveAfterSave1.includes(humanToken) ||
        finalVersions.some((v) => v.content.includes(humanToken));
      expect(anywhereAfterSave1, "Check 1 (final): human text preserved").toBe(
        true,
      );

      // Triage TESTS: for EVERY ONE of the 44 previously-History-only rows,
      // continue through 3 saves, then reopen after 35 s and verify the page
      // is saving again and all words are in live or the saved page!
      let recoveryOk = true;
      if (wasInPrevious44Rows || stillPreservedOnSave1) {
        // Saves 2 & 3 during active window
        for (const extraWord of ["SAVE_2_WORD", "SAVE_3_WORD"]) {
          const dCur = await getCurrentDoc();
          const rCur = revOf(dCur);
          const candExtra = `${nextCandidate}\n${extraWord}`;
          await runWithRequestContext({ userEmail: OWNER }, () =>
            updateDocument.run(
              {
                id,
                content: candExtra,
                baseRevision: rCur,
                authoredBaseRevision: rCur,
                liveCopyAware: true,
                authoredBaseContent: dCur.content,
                authoredCandidateContent: candExtra,
                editorSessionId: `next-${seq}-${extraWord}`,
                editorEditGeneration: 3,
                historySessionId: `h-next-${seq}`,
                browserSaveAttemptId: `att-${seq}-${extraWord}`,
              },
              { caller: "frontend", userEmail: OWNER } as never,
            ),
          );
        }
        // Advance timestamps 35 s so live is idle >35 s, then fresh tab reopens & adopts!
        const tAfter35Live = new Date(Date.now() - 40_000).toISOString();
        const tAfter35Save = new Date(Date.now() - 10_000).toISOString();
        const dBeforeReopen = await getCurrentDoc();
        await getDb()
          .update(schema.documents)
          .set({ updatedAt: tAfter35Save })
          .where(eq(schema.documents.id, id));
        await getDbExec().execute({
          sql: "UPDATE document_versions SET created_at = ?, updated_at = ? WHERE document_id = ? AND (body_revision = ? OR body_revision IS NULL)",
          args: [tAfter35Save, tAfter35Save, id, dBeforeReopen.bodyRevision],
        });
        await getDbExec().execute({
          sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
          args: [tAfter35Live, id],
        });
        // A's tab showed itself last 40 s ago too.
        await getDbExec().execute({
          sql: "UPDATE _collab_awareness SET last_seen = last_seen - 40000 WHERE doc_id = ?",
          args: [id],
        });
        const revReopen = revOf(dBeforeReopen);
        const stateBeforeReopen = await collab.getState(id);
        await runWithRequestContext({ userEmail: OWNER }, () =>
          adoptDocumentSnapshot.run(
            {
              id,
              revision: revReopen,
              mergeOnServer: "first",
              adoptionUpdateBase64: buildProposalOverState(
                stateBeforeReopen,
                dBeforeReopen.content,
                250,
              ),
            },
            { caller: "frontend", userEmail: OWNER } as never,
          ),
        );
        const liveReopened = readLiveMarkdown(await collab.getState(id));
        const reopenWord = "AFTER_REOPEN_SAVES_OK";
        const reopenCand =
          liveReopened.trim().length > 0
            ? `${liveReopened}\n${reopenWord}`
            : reopenWord;
        const reopenSave = (await runWithRequestContext(
          { userEmail: OWNER },
          () =>
            updateDocument.run(
              {
                id,
                content: reopenCand,
                baseRevision: revReopen,
                authoredBaseRevision: revReopen,
                liveCopyAware: true,
                authoredBaseContent: dBeforeReopen.content,
                authoredCandidateContent: reopenCand,
                editorSessionId: `reopen-${seq}`,
                editorEditGeneration: 4,
                historySessionId: `h-reopen-${seq}`,
                browserSaveAttemptId: `att-reopen-${seq}`,
              },
              { caller: "frontend", userEmail: OWNER } as never,
            ),
        )) as { preservationRequired?: boolean };
        const dReopenedEnd = await getCurrentDoc();
        const liveEnd = readLiveMarkdown(await collab.getState(id));
        const hasAgentEnd =
          !agentToken || dReopenedEnd.content.includes(agentToken);
        const hasReopenEnd =
          !reopenSave.preservationRequired &&
          dReopenedEnd.content.includes(reopenWord);
        const hasNextOrLiveEnd = !stillPreservedOnSave1
          ? dReopenedEnd.content.includes(nextWord) ||
            liveEnd.includes(nextWord)
          : true;
        recoveryOk = hasAgentEnd && hasReopenEnd && hasNextOrLiveEnd;
      }
      expect(
        recoveryOk,
        "3 saves + 35s reopen: page saves again and preserves agent/reopen words",
      ).toBe(true);
    },
  );

  it("never-seeded: empty unwritten live copy is filled from the saved page", async () => {
    const id = `matrix-never-seeded-${++seq}`;
    await getDb()
      .insert(schema.documents)
      .values({
        id,
        ownerEmail: OWNER,
        title: "Never seeded",
        content: BASE_BODY,
        bodyRevision: 1,
        updatedAt: new Date(Date.now() - 1_000).toISOString(),
      });
    const rev = documentRevisionToken(1, BASE_BODY);
    const emptyState = await collab.getState(id);
    const res = await runWithRequestContext({ userEmail: OWNER }, () =>
      adoptDocumentSnapshot.run(
        {
          id,
          revision: rev,
          mergeOnServer: "first",
          adoptionUpdateBase64: buildProposalOverState(
            emptyState,
            BASE_BODY,
            301,
          ),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    expect(res.status).toBe("adopted");
    expect(readLiveMarkdown(await collab.getState(id))).toContain(
      "Do not ship",
    );
  });

  it("cleared-reopened-after-30s-save-lost: live cleared by user and newer than save stays cleared when reopened 35s later", async () => {
    const id = `matrix-cleared-30s-${++seq}`;
    const nowMs = Date.now();
    const tSave = new Date(nowMs - 40_000).toISOString();
    const tLive = new Date(nowMs - 35_000).toISOString();
    await getDb()
      .insert(schema.documents)
      .values({
        id,
        ownerEmail: OWNER,
        title: "Cleared 30s",
        content: "Seed line.",
        bodyRevision: 0,
        updatedAt: new Date(nowMs - 90_000).toISOString(),
      });
    const rev0 = documentRevisionToken(0, "Seed line.");
    await runWithRequestContext({ userEmail: OWNER }, () =>
      updateDocument.run(
        {
          id,
          content: BASE_BODY,
          baseRevision: rev0,
          authoredBaseRevision: rev0,
          liveCopyAware: true,
          authoredBaseContent: "Seed line.",
          authoredCandidateContent: BASE_BODY,
          editorSessionId: "clr-init",
          editorEditGeneration: 1,
          historySessionId: "h-clr-init",
          browserSaveAttemptId: "att-clr-init",
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    const [d1] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, id));
    const rev1 = documentRevisionToken(d1.bodyRevision, d1.content);
    // Seed live with BASE_BODY, then clear all text (hasPriorWrites = true, live = "").
    await collab.saveYDocState(
      id,
      buildYDocFromMarkdown(10, BASE_BODY),
      BASE_BODY,
    );
    const prev = await collab.getState(id);
    await collab.applyUpdate(
      id,
      Buffer.from(buildProposalOverState(prev, "", 11), "base64"),
    );
    await getDb()
      .update(schema.documents)
      .set({ updatedAt: tSave })
      .where(eq(schema.documents.id, id));
    await getDbExec().execute({
      sql: "UPDATE document_versions SET created_at = ?, updated_at = ? WHERE document_id = ? AND body_revision = ?",
      args: [tSave, tSave, id, d1.bodyRevision],
    });
    await getDbExec().execute({
      sql: "UPDATE _collab_docs SET updated_at = ? WHERE doc_id = ?",
      args: [tLive, id],
    });
    // 35s later, B opens and proposes saved BASE_BODY -> live is newer than save -> must NOT bring back deleted text!
    const stateBeforeB = await collab.getState(id);
    const res = await runWithRequestContext({ userEmail: OWNER }, () =>
      adoptDocumentSnapshot.run(
        {
          id,
          revision: rev1,
          mergeOnServer: "first",
          adoptionUpdateBase64: buildProposalOverState(
            stateBeforeB,
            BASE_BODY,
            302,
          ),
        },
        { caller: "frontend", userEmail: OWNER } as never,
      ),
    );
    expect(res.status).toBe("stale");
    expect(
      readLiveMarkdown(await collab.getState(id))
        .replace(/<empty-block\s*\/>/g, "")
        .trim(),
    ).toBe("");
  });
});
