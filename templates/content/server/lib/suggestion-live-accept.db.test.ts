import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { ResourceSuggestion } from "@agent-native/core/review";
import { runWithRequestContext } from "@agent-native/core/server";
import { putSetting } from "@agent-native/core/settings";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";

import { commentAnchorText } from "../../shared/comment-reanchor.js";
import { materializeLiveBody } from "../../shared/live-body.js";
import { canonicalizeNfm } from "../../shared/nfm.js";
import { markdownSuggestionOperationsForFindReplace } from "../../shared/suggestion-diff.js";

vi.mock("@agent-native/creative-context/server", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/creative-context/server")
  >()),
  getGenerationCreativeContext: vi.fn(async () => null),
}));

// Gate reads that answer legacy, as though a live-copy commit raced them.
// Only the decide path's choice of writer, `liveCopyPage`, misses; the live
// copy's own check that it covers the page reads the real gate.
const gateMisses = vi.hoisted(() => ({ left: 0 }));

vi.mock("./live-body-writer.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./live-body-writer.js")>();
  return {
    ...actual,
    liveBodyWriterGate: async (
      ...args: Parameters<typeof actual.liveBodyWriterGate>
    ) => {
      if (gateMisses.left === 0 || !new Error().stack?.includes("liveCopyPage"))
        return actual.liveBodyWriterGate(...args);
      gateMisses.left -= 1;
      return {
        writePath: "legacy" as const,
        reason: "stored_body_behind" as const,
      };
    },
  };
});

// Refusals the live-copy writer throws before writing, in order.
const liveWrites = vi.hoisted(() => ({ refusals: [] as Error[], calls: 0 }));

vi.mock("../live-copy/write.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../live-copy/write.js")>();
  return {
    ...actual,
    editContentLiveCopy: async (
      ...args: Parameters<typeof actual.editContentLiveCopy>
    ) => {
      liveWrites.calls += 1;
      const refusal = liveWrites.refusals.shift();
      if (refusal) throw refusal;
      return actual.editContentLiveCopy(...args);
    },
  };
});

// Runs once in the next legacy accept, after core's check that the Page has
// no live copy and before the decide transaction opens: PGlite has one
// connection, so a change made inside that transaction rolls back with it.
const preparedEdit = vi.hoisted(() => ({
  midAccept: undefined as (() => Promise<void>) | undefined,
}));

vi.mock("@agent-native/core/collab", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/collab")>();
  return {
    ...actual,
    withPreparedYDocMutation: (
      ...[docId, requestSource, run]: Parameters<
        typeof actual.withPreparedYDocMutation
      >
    ) =>
      actual.withPreparedYDocMutation(docId, requestSource, async (lease) => {
        const midAccept = preparedEdit.midAccept;
        preparedEdit.midAccept = undefined;
        await midAccept?.();
        return run(lease);
      }),
  };
});

const TEST_DB_PATH = join(
  tmpdir(),
  `content-suggestion-live-accept-${process.pid}-${Date.now()}.pglite`,
);

type DbModule = typeof import("../db/index.js");
type Collab = typeof import("@agent-native/core/collab");

let getDb: DbModule["getDb"];
let schema: DbModule["schema"];
let collab: Collab;
let binding: import("@agent-native/core/collab").LiveCopyBinding;
let switchPageToLiveCopy: typeof import("../live-copy/switch.js").switchPageToLiveCopy;
let adapterKind: string;
let getDocumentAction: typeof import("../../actions/get-document.js").default;
let editDocumentAction: typeof import("../../actions/edit-document.js").default;
let createSuggestion: typeof import("@agent-native/core/review/suggestions/actions/create-resource-suggestion").default;
let createProposal: typeof import("@agent-native/core/review/suggestions/actions/create-resource-suggestion-proposal").default;
let decideSuggestion: typeof import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion").default;
let decideProposal: typeof import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion-proposal").default;
let reopenSuggestion: typeof import("@agent-native/core/review/suggestions/actions/reopen-resource-suggestion").default;
const previousSyncEventsEnabled =
  process.env.AGENT_NATIVE_SYNC_EVENTS_ENABLE_IN_TESTS;

const ownerEmail = "live-accept-owner@example.com";
const ctx = { caller: "cli" as const, userEmail: ownerEmail };
let sequence = 0;

/** Turns Content's live-body flags on or off for the test owner. */
async function setFlags(on: boolean) {
  for (const flag of ["content.live-body-shadow", "content.live-body-writer"])
    await putSetting(`feature-flag:${flag}`, {
      version: 1,
      mode: "rules",
      emails: on ? [ownerEmail] : [],
      orgIds: [],
      percentage: 0,
      updatedAt: null,
      updatedBy: null,
    });
}

beforeAll(async () => {
  process.env.AGENT_NATIVE_SYNC_EVENTS_ENABLE_IN_TESTS = "1";
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  const dbModule = await import("../db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  getDocumentAction = (await import("../../actions/get-document.js")).default;
  editDocumentAction = (await import("../../actions/edit-document.js")).default;
  createSuggestion = (
    await import("@agent-native/core/review/suggestions/actions/create-resource-suggestion")
  ).default;
  createProposal = (
    await import("@agent-native/core/review/suggestions/actions/create-resource-suggestion-proposal")
  ).default;
  decideSuggestion = (
    await import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion")
  ).default;
  decideProposal = (
    await import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion-proposal")
  ).default;
  reopenSuggestion = (
    await import("@agent-native/core/review/suggestions/actions/reopen-resource-suggestion")
  ).default;
  const plugin = (await import("../plugins/db.js")).default;
  await plugin(undefined as never);
  await (await import("../plugins/suggested-edits.js")).default();

  const { registerFeatureFlags } =
    await import("@agent-native/core/feature-flags");
  const { CONTENT_FEATURE_FLAGS } =
    await import("../../shared/feature-flags.js");
  registerFeatureFlags(CONTENT_FEATURE_FLAGS);
  await setFlags(true);
  collab = await import("@agent-native/core/collab");
  binding = (await import("../live-copy/binding.js")).contentLiveCopy;
  switchPageToLiveCopy = (await import("../live-copy/switch.js"))
    .switchPageToLiveCopy;
  adapterKind = (await import("./suggested-edits.js"))
    .CONTENT_DOCUMENT_SUGGESTION_ADAPTER;
}, 120_000);

afterAll(async () => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
  if (previousSyncEventsEnabled === undefined)
    delete process.env.AGENT_NATIVE_SYNC_EVENTS_ENABLE_IN_TESTS;
  else
    process.env.AGENT_NATIVE_SYNC_EVENTS_ENABLE_IN_TESTS =
      previousSyncEventsEnabled;
});

const page = [
  "# Plan",
  "",
  "The first paragraph sets the scene.",
  "",
  "The budget is $60 for the team.",
  "",
  "A closing paragraph sits here.",
].join("\n");

async function insertPage(
  markdown: string,
  content = canonicalizeNfm(markdown),
) {
  sequence += 1;
  const id = `live-accept-${sequence}`;
  const now = new Date().toISOString();
  await getDb().insert(schema.documents).values({
    id,
    title: "Live page",
    content,
    ownerEmail,
    bodyRevision: 1,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

/** A Page switched to its live copy. */
async function seedPage(markdown: string) {
  const id = await insertPage(markdown);
  await expect(switchPageToLiveCopy(id)).resolves.toEqual({
    writePath: "live_copy",
  });
  return id;
}

async function stored(documentId: string) {
  const [row] = await getDb()
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.id, documentId));
  return row!;
}

/** The live copy's version, and each top-level block's Yjs item and text. */
async function liveCopy(documentId: string) {
  const read = await collab.readLiveCopy(binding, documentId);
  if (read.kind !== "live") throw new Error(`live copy is ${read.kind}`);
  const doc = new Y.Doc();
  Y.applyUpdate(doc, read.state);
  const blocks = doc
    .getXmlFragment("default")
    .toArray()
    .map((node) => ({
      item: JSON.stringify((node as Y.XmlElement)._item?.id),
      text: node.toString(),
    }));
  doc.destroy();
  return { version: read.version, text: read.text, blocks };
}

/**
 * The body browsers load. A legacy write takes the Page off its live copy,
 * which the binding then refuses to read.
 */
async function browsersBody(documentId: string) {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, await collab.getState(documentId));
  const body = materializeLiveBody(doc);
  doc.destroy();
  if (body.kind !== "body") throw new Error(`browsers' body is ${body.kind}`);
  return body.markdown;
}

async function suggest(
  documentId: string,
  find: string,
  replace: string,
  metadata?: Record<string, unknown>,
) {
  const document = await getDocumentAction.run({ id: documentId }, ctx);
  sequence += 1;
  const [operation] = markdownSuggestionOperationsForFindReplace({
    before: document.content,
    find,
    replace,
    start: document.content.indexOf(find),
  });
  return createSuggestion.run(
    {
      resourceType: "document",
      resourceId: documentId,
      adapterKind,
      baseRevision: document.revision,
      summary: "Edit",
      idempotencyKey: `live-accept-suggestion-${sequence}`,
      operations: [operation!],
      ...(metadata ? { metadata } : {}),
    },
    ctx,
  );
}

function decide(
  suggestion: ResourceSuggestion,
  decision: "accepted" | "rejected",
  overrides: { idempotencyKey?: string; observedRevision?: number } = {},
) {
  return decideSuggestion.run(
    {
      id: suggestion.id,
      decision,
      idempotencyKey:
        overrides.idempotencyKey ?? `decide-${suggestion.id}-${decision}`,
      observedBase: suggestion.baseRevision,
      observedRevision: overrides.observedRevision ?? suggestion.revision,
    },
    ctx,
  );
}

function reopen(suggestion: ResourceSuggestion, idempotencyKey?: string) {
  return reopenSuggestion.run(
    {
      id: suggestion.id,
      idempotencyKey: idempotencyKey ?? `reopen-${suggestion.id}`,
    },
    ctx,
  );
}

async function editSince(documentId: string, find: string, replace: string) {
  sequence += 1;
  await editDocumentAction.run(
    {
      id: documentId,
      baseRevision: (await getDocumentAction.run({ id: documentId }, ctx))
        .revision,
      idempotencyKey: `edit-since-${sequence}`,
      find,
      replace,
    },
    ctx,
  );
}

function ownerIt(name: string, run: () => Promise<void>) {
  it(name, () => runWithRequestContext({ userEmail: ownerEmail }, run));
}

// Two agent edits to neighboring list items, saved from one version of the
// Page. Each splits into pieces, most of the first anchored only to the single
// space between them.
const listPage = [
  "# Plan",
  "",
  "**To confirm:**",
  "",
  "- **Vendor:** whether to feature request signing, and in which piece; which plan includes the retry hooks we'd use; whether the vendor's test tool can point at our host; and the vendor's technical reviewer.",
  "- **Host:** which regions to test, and who reviews the benchmark.",
  "",
  "Thanks.",
].join("\n");

const listEdits = [
  {
    find: "whether to feature request signing, and in which piece; which plan includes the retry hooks we'd use; whether the vendor's test tool can point at our host; and the vendor's technical reviewer.",
    replace:
      "\n\t- **Request signing.** Would the vendor like to show that, and in which article?\n\t- **Retries.** Which vendor plan includes them?\n\t- **Testing.** Can its test tool point at our host?\n\t- **Reviewer.** Who should check the vendor claims?",
  },
  {
    find: "which regions to test, and who reviews the benchmark.",
    replace:
      "\n\t- **Regions.** Which three should we test?\n\t- **Benchmark.** Who reviews it?",
  },
] as const;

/** Saves `edit` as an agent's edit is saved: one proposal, split into pieces. */
async function proposeSplitEdit(
  documentId: string,
  edit: { find: string; replace: string },
) {
  const document = await getDocumentAction.run({ id: documentId }, ctx);
  sequence += 1;
  const operations = markdownSuggestionOperationsForFindReplace({
    before: document.content,
    find: edit.find,
    replace: edit.replace,
    start: document.content.indexOf(edit.find),
  });
  return createProposal.run(
    {
      resourceType: "document",
      resourceId: documentId,
      adapterKind,
      baseRevision: document.revision,
      summary: `Edit ${sequence}`,
      idempotencyKey: `live-accept-split-${sequence}`,
      suggestions: operations.map((operation, index) => ({
        summary: `Piece ${index + 1}`,
        operations: [operation],
      })),
    },
    ctx,
  );
}

/** Accepts every piece of an agent's edit in one decision. */
async function acceptWhole(
  proposed: Awaited<ReturnType<typeof proposeSplitEdit>>,
  idempotencyKey = `decide-${proposed.proposal.id}`,
) {
  await decideProposal.run(
    {
      proposalId: proposed.proposal.id,
      decision: "accepted",
      idempotencyKey,
      members: proposed.suggestions.map((suggestion) => ({
        id: suggestion.id,
        observedRevision: suggestion.revision,
        observedBase: suggestion.baseRevision,
      })),
    },
    ctx,
  );
}

/**
 * Accepts the lower edit whole, then the upper one piece by piece or whole:
 * once the lower edit and the upper one's first pieces have changed the Page
 * on both sides of a piece, the spaces it was anchored to match in many
 * places.
 */
async function acceptUpperAfterLower(
  documentId: string,
  upperBy: "piece" | "whole",
) {
  const upper = await proposeSplitEdit(documentId, listEdits[0]);
  const lower = await proposeSplitEdit(documentId, listEdits[1]);
  expect(upper.suggestions.length).toBeGreaterThan(5);
  await acceptWhole(lower);
  if (upperBy === "whole") await acceptWhole(upper);
  else
    for (const piece of upper.suggestions)
      expect((await decide(piece, "accepted")).suggestion.status).toBe(
        "accepted",
      );
  return canonicalizeNfm(
    listEdits.reduce(
      (text, edit) => text.replace(edit.find, edit.replace),
      listPage,
    ),
  );
}

describe("accepting a suggestion on a Page written through its live copy", () => {
  ownerIt(
    "lets an agent's save from before the accept merge with it",
    async () => {
      const documentId = await seedPage(page);
      const suggestion = await suggest(documentId, "sets the scene", "opens");
      const base = (await getDocumentAction.run({ id: documentId }, ctx))
        .revision;
      await decide(suggestion, "accepted");

      await editDocumentAction.run(
        {
          id: documentId,
          baseRevision: base,
          idempotencyKey: `stale-save-${documentId}`,
          find: "A closing paragraph",
          replace: "A final paragraph",
        },
        ctx,
      );
      expect((await stored(documentId)).content).toBe(
        canonicalizeNfm(
          page
            .replace("sets the scene", "opens")
            .replace("A closing paragraph", "A final paragraph"),
        ),
      );
    },
  );

  ownerIt(
    "applies exactly its change once, and every block keeps its element",
    async () => {
      const documentId = await seedPage(page);
      const suggestion = await suggest(documentId, "sets the scene", "opens");
      const before = await liveCopy(documentId);
      const storedBefore = await stored(documentId);

      const result = await decide(suggestion, "accepted");
      expect(result.suggestion.status).toBe("accepted");
      const after = await liveCopy(documentId);
      expect(after.version).toBe(before.version + 1);
      expect(after.blocks.map((block) => block.item)).toEqual(
        before.blocks.map((block) => block.item),
      );
      after.blocks.forEach((block, index) => {
        if (index !== 1) expect(block.text).toBe(before.blocks[index]!.text);
      });
      const expected = canonicalizeNfm(page.replace("sets the scene", "opens"));
      expect(after.text).toBe(expected);
      expect(await stored(documentId)).toMatchObject({
        content: expected,
        bodyRevision: storedBefore.bodyRevision + 1,
      });

      // The same decision again replays without editing.
      expect((await decide(suggestion, "accepted")).suggestion.status).toBe(
        "accepted",
      );
      expect((await liveCopy(documentId)).version).toBe(after.version);
      expect((await stored(documentId)).content).toBe(expected);
    },
  );

  ownerIt(
    "accepts on the live copy when the legacy writer refuses a Page the gate read as legacy",
    async () => {
      const documentId = await seedPage(page);
      const suggestion = await suggest(documentId, "sets the scene", "opens");
      const before = await liveCopy(documentId);
      gateMisses.left = 1;

      expect((await decide(suggestion, "accepted")).suggestion.status).toBe(
        "accepted",
      );
      expect(gateMisses.left).toBe(0);
      const expected = canonicalizeNfm(page.replace("sets the scene", "opens"));
      const after = await liveCopy(documentId);
      expect(after.text).toBe(expected);
      expect(after.version).toBe(before.version + 1);
      expect((await stored(documentId)).content).toBe(expected);
    },
  );

  ownerIt(
    "fails with the writer's refusal and writes nothing when every read of the gate misses",
    async () => {
      const documentId = await seedPage(page);
      const suggestion = await suggest(documentId, "sets the scene", "opens");
      const before = await liveCopy(documentId);
      const storedBefore = await stored(documentId);
      gateMisses.left = 3;

      await expect(decide(suggestion, "accepted")).rejects.toMatchObject({
        name: "LiveCopyError",
        code: "write_refused",
      });
      expect(gateMisses.left).toBe(0);
      expect(await liveCopy(documentId)).toEqual(before);
      expect(await stored(documentId)).toEqual(storedBefore);
      // The suggestion stayed pending.
      expect((await decide(suggestion, "accepted")).suggestion.status).toBe(
        "accepted",
      );
    },
  );

  ownerIt(
    "fails at once with the live copy's refusal when its binding was replaced",
    async () => {
      const documentId = await seedPage(page);
      const suggestion = await suggest(documentId, "sets the scene", "opens");
      const before = await liveCopy(documentId);
      const storedBefore = await stored(documentId);
      // What the old handle throws after a dev reload defines it again.
      const replaced = () =>
        new collab.LiveCopyError(
          "not_live_copy",
          documentId,
          "Live copy binding was released or replaced",
          { reason: "binding_inactive" },
        );
      liveWrites.refusals = [replaced(), replaced(), replaced()];
      liveWrites.calls = 0;
      try {
        await expect(decide(suggestion, "accepted")).rejects.toMatchObject({
          name: "LiveCopyError",
          code: "not_live_copy",
          reason: "binding_inactive",
        });
        expect(liveWrites.calls).toBe(1);
      } finally {
        liveWrites.refusals = [];
      }
      expect(await liveCopy(documentId)).toEqual(before);
      expect(await stored(documentId)).toEqual(storedBefore);
      // The suggestion stayed pending.
      expect((await decide(suggestion, "accepted")).suggestion.status).toBe(
        "accepted",
      );
    },
  );

  ownerIt("leaves the body and its live copy alone on reject", async () => {
    const documentId = await seedPage(page);
    const suggestion = await suggest(documentId, "sets the scene", "opens");
    const before = await liveCopy(documentId);
    const storedBefore = await stored(documentId);

    expect((await decide(suggestion, "rejected")).suggestion.status).toBe(
      "rejected",
    );
    expect(await liveCopy(documentId)).toEqual(before);
    expect(await stored(documentId)).toEqual(storedBefore);
  });

  ownerIt(
    "commits neither the edit nor the decision when the decision fails",
    async () => {
      const documentId = await seedPage(page);
      const suggestion = await suggest(documentId, "sets the scene", "opens");
      const before = await liveCopy(documentId);
      const storedBefore = await stored(documentId);

      await expect(
        decide(suggestion, "accepted", {
          observedRevision: suggestion.revision + 1,
        }),
      ).rejects.toMatchObject({ errorCode: "suggestion_conflict" });
      expect(await liveCopy(documentId)).toEqual(before);
      expect(await stored(documentId)).toEqual(storedBefore);
    },
  );

  ownerIt(
    "keeps a suggestion pending when an earlier accept rewrote its text",
    async () => {
      const documentId = await seedPage(page);
      const first = await suggest(documentId, "sets the scene", "opens");
      const second = await suggest(documentId, "the scene", "the stage");
      await decide(first, "accepted");
      const before = await liveCopy(documentId);

      await expect(decide(second, "accepted")).rejects.toMatchObject({
        errorCode: "suggestion_stale",
      });
      expect(await liveCopy(documentId)).toEqual(before);
      const { getSuggestion } = await import("@agent-native/core/review");
      expect((await getSuggestion(second.id))?.status).toBe("pending");
    },
  );

  for (const upperBy of ["piece", "whole"] as const)
    ownerIt(
      `places an agent's edit ${upperBy === "piece" ? "piece by piece" : "as a whole"} after the edit below it was accepted`,
      async () => {
        const documentId = await seedPage(listPage);
        const expected = await acceptUpperAfterLower(documentId, upperBy);
        expect((await liveCopy(documentId)).text).toBe(expected);
        expect((await stored(documentId)).content).toBe(expected);
      },
    );

  ownerIt("accepts a proposal's members in one edit", async () => {
    const documentId = await seedPage(page);
    const document = await getDocumentAction.run({ id: documentId }, ctx);
    const find = "first paragraph sets the scene";
    const replace = "opening paragraph sets the whole scene";
    const operations = markdownSuggestionOperationsForFindReplace({
      before: document.content,
      find,
      replace,
      start: document.content.indexOf(find),
    });
    expect(operations.length).toBeGreaterThan(1);
    const created = await createProposal.run(
      {
        resourceType: "document",
        resourceId: documentId,
        adapterKind,
        baseRevision: document.revision,
        summary: "Edits",
        idempotencyKey: `live-accept-proposal-${documentId}`,
        suggestions: operations.map((operation, index) => ({
          summary: `Edit ${index + 1}`,
          operations: [operation],
        })),
      },
      ctx,
    );
    const before = await liveCopy(documentId);

    const result = await decideProposal.run(
      {
        proposalId: created.proposal.id,
        decision: "accepted",
        idempotencyKey: `decide-proposal-${documentId}`,
        members: created.suggestions.map((suggestion) => ({
          id: suggestion.id,
          observedRevision: suggestion.revision,
          observedBase: suggestion.baseRevision,
        })),
      },
      ctx,
    );
    expect(result.suggestions.map((suggestion) => suggestion.status)).toEqual(
      created.suggestions.map(() => "accepted"),
    );
    const after = await liveCopy(documentId);
    expect(after.version).toBe(before.version + 1);
    expect(after.text).toBe(canonicalizeNfm(page.replace(find, replace)));
    expect((await stored(documentId)).content).toBe(after.text);
  });

  describe("a member that joined its proposal after some of it was accepted", () => {
    const pages = {
      "one paragraph each":
        "# Town\n\nThe coastal town wakes early.\n\nGulls circle overhead.\n\nBoats leave at dawn.",
      "one paragraph":
        "# Town\n\nThe coastal town wakes early as gulls circle overhead and boats leave at dawn.",
    };
    const edits = [
      ["coastal", "seaside"],
      ["early", "slowly"],
      ["dawn", "sunrise"],
    ] as const;

    function operationsFor(markdown: string, find: string, replace: string) {
      const operations = markdownSuggestionOperationsForFindReplace({
        before: markdown,
        find,
        replace,
        start: markdown.indexOf(find),
      });
      expect(operations).toHaveLength(1);
      return operations;
    }

    function memberFor(suggestions: ResourceSuggestion[], find: string) {
      const member = suggestions.find(({ summary }) =>
        summary.startsWith(`${find} to `),
      );
      if (!member) throw new Error(`No member changes ${find}`);
      return member;
    }

    async function proposeLateMember(documentId: string) {
      const document = await getDocumentAction.run({ id: documentId }, ctx);
      sequence += 1;
      const created = await createProposal.run(
        {
          resourceType: "document",
          resourceId: documentId,
          adapterKind,
          baseRevision: document.revision,
          summary: "Town edits",
          idempotencyKey: `live-accept-late-${sequence}`,
          suggestions: edits.map(([find, replace]) => ({
            summary: `${find} to ${replace}`,
            operations: operationsFor(document.content, find, replace),
          })),
        },
        ctx,
      );
      await decide(memberFor(created.suggestions, "coastal"), "accepted");
      const later = await getDocumentAction.run({ id: documentId }, ctx);
      sequence += 1;
      const added = await createProposal.run(
        {
          resourceType: "document",
          resourceId: documentId,
          adapterKind,
          baseRevision: later.revision,
          summary: "Town edits",
          idempotencyKey: `live-accept-late-${sequence}`,
          proposalId: created.proposal.id,
          suggestions: [
            {
              summary: "circle to wheel",
              operations: operationsFor(later.content, "circle", "wheel"),
            },
          ],
        },
        ctx,
      );
      const wheel = memberFor(added.suggestions, "circle");
      expect(wheel.proposalId).toBe(created.proposal.id);
      return {
        proposalId: created.proposal.id,
        slowly: memberFor(created.suggestions, "early"),
        sunrise: memberFor(created.suggestions, "dawn"),
        wheel,
      };
    }

    const accepted = (markdown: string) =>
      canonicalizeNfm(
        [...edits, ["circle", "wheel"] as const].reduce(
          (text, [find, replace]) => text.replace(find, replace),
          markdown,
        ),
      );

    for (const [shape, markdown] of Object.entries(pages)) {
      for (const order of ["late member last", "late member first"] as const)
        ownerIt(`accepts the rest with it, ${order}, on ${shape}`, async () => {
          const documentId = await seedPage(markdown);
          const { proposalId, slowly, sunrise, wheel } =
            await proposeLateMember(documentId);
          const members =
            order === "late member last"
              ? [slowly, sunrise, wheel]
              : [wheel, slowly, sunrise];

          const result = await decideProposal.run(
            {
              proposalId,
              decision: "accepted",
              idempotencyKey: `decide-late-${documentId}`,
              members: members.map((member) => ({
                id: member.id,
                observedRevision: member.revision,
                observedBase: member.baseRevision,
              })),
            },
            ctx,
          );

          expect(result.suggestions.map(({ status }) => status)).toEqual([
            "accepted",
            "accepted",
            "accepted",
          ]);
          expect((await liveCopy(documentId)).text).toBe(accepted(markdown));
          expect((await stored(documentId)).content).toBe(accepted(markdown));
        });

      ownerIt(`accepts it alone once the rest is, on ${shape}`, async () => {
        const documentId = await seedPage(markdown);
        const { slowly, sunrise, wheel } = await proposeLateMember(documentId);
        await decide(slowly, "accepted");
        await decide(sunrise, "accepted");

        await expect(decide(wheel, "accepted")).resolves.toMatchObject({
          suggestion: { status: "accepted" },
        });
        expect((await liveCopy(documentId)).text).toBe(accepted(markdown));
      });
    }

    async function suggestLateMemberAsAgent(documentId: string) {
      const { getSuggestion } = await import("@agent-native/core/review");
      const suggestDocumentEdit = (
        await import("../../actions/suggest-document-edit.js")
      ).default;
      const save = async (
        find: string,
        replace: string,
        proposalId?: string,
      ) => {
        sequence += 1;
        const saved = (await suggestDocumentEdit.run(
          {
            id: documentId,
            find,
            replace,
            summary: "Town edits",
            idempotencyKey: `live-accept-agent-${sequence}`,
            ...(proposalId ? { proposalId } : {}),
          },
          ctx,
        )) as { suggestionId: string; proposalId: string };
        const suggestion = await getSuggestion(saved.suggestionId);
        if (!suggestion) throw new Error(`No suggestion ${saved.suggestionId}`);
        return suggestion;
      };
      const seaside = await save("coastal", "seaside");
      const { proposalId } = seaside;
      if (!proposalId) throw new Error("The first edit has no proposal");
      const slowly = await save("wakes early", "wakes slowly", proposalId);
      const sunrise = await save("at dawn", "at sunrise", proposalId);
      await decide(seaside, "accepted");
      const wheel = await save("circle", "wheel", proposalId);
      expect(wheel.baseRevision).not.toBe(slowly.baseRevision);
      return { proposalId, slowly, sunrise, wheel };
    }

    for (const [writer, body] of [
      ["live copy", "canonical"],
      ["legacy writer", "canonical"],
      ["legacy writer", "as written"],
    ] as const)
      ownerIt(
        `accepts the rest with it as an agent saved them, through the ${writer}, on a body stored ${body}`,
        async () => {
          const markdown = pages["one paragraph each"];
          const documentId =
            writer === "live copy"
              ? await seedPage(markdown)
              : await insertPage(
                  markdown,
                  body === "as written" ? markdown : undefined,
                );
          const { proposalId, slowly, sunrise, wheel } =
            await suggestLateMemberAsAgent(documentId);

          const result = await decideProposal.run(
            {
              proposalId,
              decision: "accepted",
              idempotencyKey: `decide-late-agent-${documentId}`,
              members: [slowly, sunrise, wheel].map((member) => ({
                id: member.id,
                observedRevision: member.revision,
                observedBase: member.baseRevision,
              })),
            },
            ctx,
          );

          expect(result.suggestions.map(({ status }) => status)).toEqual([
            "accepted",
            "accepted",
            "accepted",
          ]);
          expect(canonicalizeNfm((await stored(documentId)).content)).toBe(
            accepted(markdown),
          );
        },
      );
  });

  /**
   * A proposal of a whole-page member and a ranged one, in `order`. With
   * `changedText`, the whole-page member names the whole page as its change.
   */
  async function decideWholePageProposal(
    documentId: string,
    order: "whole page first" | "range first",
    { changedText = false } = {},
  ) {
    const document = await getDocumentAction.run({ id: documentId }, ctx);
    const before = document.content;
    const payload = (markdown: string) =>
      changedText ? { markdown, changedText: markdown } : { markdown };
    const wholePage = {
      ordinal: 0,
      kind: "replace_text",
      targetId: "body",
      schemaVersion: 1,
      before: payload(before),
      after: payload(before.replace("sets the scene", "opens")),
      anchor: null,
    };
    const [ranged] = markdownSuggestionOperationsForFindReplace({
      before,
      find: "closing",
      replace: "final",
      start: before.indexOf("closing"),
    });
    const operations =
      order === "whole page first"
        ? [wholePage, ranged!]
        : [ranged!, wholePage];
    const created = await createProposal.run(
      {
        resourceType: "document",
        resourceId: documentId,
        adapterKind,
        baseRevision: document.revision,
        summary: "Edits",
        idempotencyKey: `live-accept-whole-page-${documentId}`,
        suggestions: operations.map((operation, index) => ({
          summary: `Edit ${index + 1}`,
          operations: [operation],
        })),
      },
      ctx,
    );
    return decideProposal.run(
      {
        proposalId: created.proposal.id,
        decision: "accepted",
        idempotencyKey: `decide-whole-page-${documentId}`,
        members: created.suggestions.map((suggestion) => ({
          id: suggestion.id,
          observedRevision: suggestion.revision,
          observedBase: suggestion.baseRevision,
        })),
      },
      ctx,
    );
  }

  ownerIt(
    "accepts a proposal whose first member was saved as the whole page",
    async () => {
      const documentId = await seedPage(page);
      const result = await decideWholePageProposal(
        documentId,
        "whole page first",
      );
      expect(result.suggestions.map(({ status }) => status)).toEqual([
        "accepted",
        "accepted",
      ]);
      expect((await stored(documentId)).content).toBe(
        canonicalizeNfm(
          page.replace("sets the scene", "opens").replace("closing", "final"),
        ),
      );
    },
  );

  for (const changedText of [false, true])
    ownerIt(
      `refuses a whole-page member${changedText ? " that names its changed text" : ""} once a sibling changed the page, and writes nothing`,
      async () => {
        const documentId = await seedPage(page);
        const before = await liveCopy(documentId);
        await expect(
          decideWholePageProposal(documentId, "range first", { changedText }),
        ).rejects.toMatchObject({ errorCode: "suggestion_stale" });
        expect(await liveCopy(documentId)).toEqual(before);
      },
    );

  ownerIt(
    "moves the stored anchor of a comment on text after the change",
    async () => {
      const documentId = await seedPage(page);
      const content = (await stored(documentId)).content;
      const text = commentAnchorText(content);
      const quote = "closing paragraph";
      const at = text.indexOf(quote);
      const created = "2026-10-01T00:00:00.000Z";
      await getDb()
        .insert(schema.documentComments)
        .values({
          id: `comment-${documentId}`,
          ownerEmail,
          documentId,
          threadId: `comment-${documentId}`,
          content: "Look at this",
          quotedText: quote,
          anchorPrefix: text.slice(Math.max(0, at - 32), at),
          anchorSuffix: text.slice(at + quote.length, at + quote.length + 32),
          anchorStartOffset: at,
          authorEmail: ownerEmail,
          createdAt: created,
          updatedAt: created,
        });
      const suggestion = await suggest(documentId, "sets the scene", "opens");
      await decide(suggestion, "accepted");

      const after = commentAnchorText((await stored(documentId)).content);
      const [comment] = await getDb()
        .select()
        .from(schema.documentComments)
        .where(eq(schema.documentComments.id, `comment-${documentId}`));
      expect(comment).toMatchObject({
        quotedText: quote,
        anchorStartOffset: after.indexOf(quote),
        anchorPrefix: after.slice(
          Math.max(0, after.indexOf(quote) - 32),
          after.indexOf(quote),
        ),
        updatedAt: created,
      });
    },
  );
  ownerIt(
    "re-anchors the comment that asked for the suggestion onto its rewrite",
    async () => {
      const documentId = await seedPage(page);
      const text = commentAnchorText((await stored(documentId)).content);
      const quote = "sets the scene";
      const at = text.indexOf(quote);
      const now = new Date().toISOString();
      const comment = {
        id: `ai-comment-${documentId}`,
        ownerEmail,
        documentId,
        threadId: `ai-comment-${documentId}`,
        parentId: null,
        content: "Make this shorter",
        quotedText: quote,
        anchorPrefix: text.slice(Math.max(0, at - 32), at),
        anchorSuffix: text.slice(at + quote.length, at + quote.length + 32),
        anchorStartOffset: at,
        resolved: 0,
        authorEmail: ownerEmail,
        createdAt: now,
        updatedAt: now,
      };
      await getDb().insert(schema.documentComments).values(comment);
      const { commentThreadDigest } = await import("./comment-ai.js");
      const { copyDocumentComments } =
        await import("./document-comment-mirror.js");
      const { commentCopyDifferences } =
        await import("./document-comment-mirror.test-fixture.js");
      const requestId = `ai-request-${documentId}`;
      await getDb()
        .insert(schema.commentAiRequests)
        .values({
          id: requestId,
          ownerEmail,
          requesterEmail: ownerEmail,
          documentId,
          threadId: comment.threadId,
          rootCommentId: comment.id,
          fieldId: "body",
          intent: "suggest",
          status: "running",
          threadDigest: commentThreadDigest([comment]),
          snapshotJson: "[]",
          baseRevision: "base-revision",
          suggestionRevision: now,
          createdAt: now,
          updatedAt: now,
        });
      const suggestion = await suggest(documentId, quote, "opens", {
        commentAiRequestId: requestId,
        sourceThreadId: comment.threadId,
      });
      await copyDocumentComments(documentId);
      await decide(suggestion, "accepted");

      const after = commentAnchorText((await stored(documentId)).content);
      const [anchored] = await getDb()
        .select()
        .from(schema.documentComments)
        .where(eq(schema.documentComments.id, comment.id));
      expect(anchored!.quotedText).toBe("opens");
      expect(anchored!.anchorStartOffset).toBe(after.indexOf("opens"));
      expect(await commentCopyDifferences(documentId)).toEqual([]);
    },
  );
});

describe("accepting a suggestion on a Page its legacy writer still writes", () => {
  ownerIt(
    "accepts through the legacy writer when the Page leaves its live copy mid-accept",
    async () => {
      const documentId = await seedPage(page);
      const suggestion = await suggest(documentId, "sets the scene", "opens");
      const run = binding.runner.run.bind(binding.runner);
      const spy = vi
        .spyOn(binding.runner, "run")
        .mockImplementation(async (...args) => {
          const result = await run(...args);
          await setFlags(false);
          return result;
        });
      try {
        expect((await decide(suggestion, "accepted")).suggestion.status).toBe(
          "accepted",
        );
      } finally {
        spy.mockRestore();
        await setFlags(true);
      }
      const expected = canonicalizeNfm(page.replace("sets the scene", "opens"));
      expect((await stored(documentId)).content).toBe(expected);
      expect(await browsersBody(documentId)).toBe(expected);
    },
  );

  ownerIt(
    "accepts on the live copy when the Page switches to it mid-accept, and discards the legacy writer's Yjs edit",
    async () => {
      const documentId = await seedPage(page);
      const suggestion = await suggest(documentId, "sets the scene", "opens");
      const before = await liveCopy(documentId);
      const liveWritesBefore = liveWrites.calls;
      await setFlags(false);
      let switched = false;
      preparedEdit.midAccept = async () => {
        await setFlags(true);
        switched = true;
      };
      try {
        expect((await decide(suggestion, "accepted")).suggestion.status).toBe(
          "accepted",
        );
      } finally {
        preparedEdit.midAccept = undefined;
        await setFlags(true);
      }
      expect(switched).toBe(true);
      expect(liveWrites.calls).toBe(liveWritesBefore + 1);
      const expected = canonicalizeNfm(page.replace("sets the scene", "opens"));
      const after = await liveCopy(documentId);
      expect(after.version).toBe(before.version + 1);
      expect(after.text).toBe(expected);
      expect(after.blocks.map((block) => block.item)).toEqual(
        before.blocks.map((block) => block.item),
      );
      expect((await stored(documentId)).content).toBe(expected);
      expect(await browsersBody(documentId)).toBe(expected);
    },
  );

  ownerIt(
    "accepts on a Page never switched, and leaves it unswitched",
    async () => {
      const documentId = await insertPage(page);
      const suggestion = await suggest(documentId, "sets the scene", "opens");

      expect((await decide(suggestion, "accepted")).suggestion.status).toBe(
        "accepted",
      );
      expect(await stored(documentId)).toMatchObject({
        content: canonicalizeNfm(page.replace("sets the scene", "opens")),
        bodyRevision: 2,
        liveBodySwitchedAt: null,
      });
    },
  );

  for (const upperBy of ["piece", "whole"] as const)
    ownerIt(
      `places an agent's edit ${upperBy === "piece" ? "piece by piece" : "as a whole"} after the edit below it was accepted`,
      async () => {
        const documentId = await insertPage(listPage);
        const expected = await acceptUpperAfterLower(documentId, upperBy);
        expect((await stored(documentId)).content).toBe(expected);
      },
    );

  ownerIt("accepts on a switched Page whose flags are off", async () => {
    const documentId = await seedPage(page);
    const suggestion = await suggest(documentId, "sets the scene", "opens");
    await setFlags(false);
    try {
      expect((await decide(suggestion, "accepted")).suggestion.status).toBe(
        "accepted",
      );
    } finally {
      await setFlags(true);
    }
    const expected = canonicalizeNfm(page.replace("sets the scene", "opens"));
    expect((await stored(documentId)).content).toBe(expected);
    expect(await browsersBody(documentId)).toBe(expected);
  });
});

describe("undoing an accepted suggestion", () => {
  for (const writer of ["live copy", "legacy writer"] as const) {
    const pageFor = (markdown: string) =>
      writer === "live copy" ? seedPage(markdown) : insertPage(markdown);

    ownerIt(
      `puts its words back through the ${writer}, keeps a later edit, and can accept it again`,
      async () => {
        const documentId = await pageFor(page);
        const suggestion = await suggest(documentId, "sets the scene", "opens");
        await decide(suggestion, "accepted");
        await editSince(documentId, "A closing paragraph", "A final paragraph");

        const reopened = (await reopen(suggestion)).suggestion;
        expect(reopened).toMatchObject({
          status: "pending",
          revision: suggestion.revision + 1,
        });
        const restored = canonicalizeNfm(
          page.replace("A closing paragraph", "A final paragraph"),
        );
        expect((await stored(documentId)).content).toBe(restored);
        const browsers = await browsersBody(documentId);
        expect(browsers).toContain("sets the scene");
        expect(browsers).not.toContain("opens");

        const revision = (await stored(documentId)).bodyRevision;
        expect((await reopen(suggestion)).suggestion.status).toBe("pending");
        expect((await stored(documentId)).bodyRevision).toBe(revision);

        await expect(decide(suggestion, "accepted")).rejects.toMatchObject({
          errorCode: "suggestion_conflict",
        });
        expect(
          (
            await decide(reopened, "accepted", {
              idempotencyKey: `accept-again-${suggestion.id}`,
            })
          ).suggestion.status,
        ).toBe("accepted");
        expect((await stored(documentId)).content).toBe(
          canonicalizeNfm(
            page
              .replace("sets the scene", "opens")
              .replace("A closing paragraph", "A final paragraph"),
          ),
        );
        expect(
          (await reopen(suggestion, `reopen-again-${suggestion.id}`)).suggestion
            .status,
        ).toBe("pending");
        expect((await stored(documentId)).content).toBe(restored);
      },
    );

    ownerIt(
      `keeps it accepted through the ${writer} when its words were edited since`,
      async () => {
        const documentId = await pageFor(page);
        const suggestion = await suggest(documentId, "sets the scene", "opens");
        await decide(suggestion, "accepted");
        await editSince(documentId, "opens", "begins");
        const edited = await stored(documentId);

        await expect(reopen(suggestion)).rejects.toMatchObject({
          errorCode: "suggestion_stale",
        });
        expect(await stored(documentId)).toMatchObject({
          content: edited.content,
          bodyRevision: edited.bodyRevision,
        });
        const { getSuggestion } = await import("@agent-native/core/review");
        expect((await getSuggestion(suggestion.id))?.status).toBe("accepted");
      },
    );

    ownerIt(
      `undoes an agent's edit piece by piece, last first, through the ${writer}, and accepts it whole again`,
      async () => {
        const documentId = await pageFor(listPage);
        const original = (await stored(documentId)).content;
        const proposed = await proposeSplitEdit(documentId, listEdits[0]);
        await acceptWhole(proposed);
        const accepted = (await stored(documentId)).content;
        expect(accepted).not.toBe(original);

        const reopened: ResourceSuggestion[] = [];
        for (const piece of [...proposed.suggestions].reverse()) {
          const { suggestion } = await reopen(piece);
          expect(suggestion).toMatchObject({
            status: "pending",
            revision: piece.revision + 1,
          });
          reopened.unshift(suggestion);
        }
        expect((await stored(documentId)).content).toBe(original);

        await acceptWhole(
          { ...proposed, suggestions: reopened },
          `accept-again-${proposed.proposal.id}`,
        );
        expect((await stored(documentId)).content).toBe(accepted);
      },
    );
  }
});
