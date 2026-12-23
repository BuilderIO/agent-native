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

import { canonicalizeNfm } from "../shared/nfm.js";
import { resolveMarkdownSuggestionRange } from "../shared/suggestion-rebase.js";
import { suggestionTextPresentationForSource } from "../shared/suggestion-text.js";

const decide = vi.hoisted(() => vi.fn());
vi.mock("@agent-native/core/decisions", () => ({ decide }));

const TEST_DB_PATH = join(
  tmpdir(),
  `content-suggest-document-edit-${process.pid}-${Date.now()}.pglite`,
);

type DbModule = typeof import("../db/index.js");
type SuggestAction = typeof import("./suggest-document-edit.js").default;
type CreateDocumentAction = typeof import("./create-document.js").default;
type GetDocumentAction = typeof import("./get-document.js").default;
type ListSuggestionsAction =
  typeof import("@agent-native/core/review/suggestions/actions/list-resource-suggestions").default;
type UpdateDocumentAction = typeof import("./update-document.js").default;
type GetSuggestionAction =
  typeof import("@agent-native/core/review/suggestions/actions/get-resource-suggestion").default;
type DecideSuggestionAction =
  typeof import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion").default;
type AddCommentAction = typeof import("./add-comment.js").default;
type UpdateCommentAction = typeof import("./update-comment.js").default;

let getDb: DbModule["getDb"];
let schema: DbModule["schema"];
let suggestDocumentEdit: SuggestAction;
let createDocument: CreateDocumentAction;
let getDocument: GetDocumentAction;
let listResourceSuggestions: ListSuggestionsAction;
let updateDocument: UpdateDocumentAction;
let getResourceSuggestion: GetSuggestionAction;
let decideResourceSuggestion: DecideSuggestionAction;
let addComment: AddCommentAction;
let updateComment: UpdateCommentAction;

const ctx = {
  caller: "cli" as const,
  userEmail: "owner@example.com",
};

/** A script rewriting the page from its latest read. */
async function rewriteBody(id: string, content: string) {
  const { revision } = (await getDocument.run({ id }, ctx)) as {
    revision: string;
  };
  await updateDocument.run({ id, content, baseRevision: revision }, ctx);
}

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  process.env.AGENT_NATIVE_SYNC_EVENTS_ENABLE_IN_TESTS = "1";
  const dbModule = await import("../server/db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  const plugin = (await import("../server/plugins/db.js")).default;
  await plugin(undefined as never);
  await (
    await import("../server/plugins/suggested-edits.js")
  ).default(undefined as never);
  suggestDocumentEdit = (await import("./suggest-document-edit.js")).default;
  createDocument = (await import("./create-document.js")).default;
  getDocument = (await import("./get-document.js")).default;
  listResourceSuggestions = (
    await import("@agent-native/core/review/suggestions/actions/list-resource-suggestions")
  ).default;
  updateDocument = (await import("./update-document.js")).default;
  getResourceSuggestion = (
    await import("@agent-native/core/review/suggestions/actions/get-resource-suggestion")
  ).default;
  decideResourceSuggestion = (
    await import("@agent-native/core/review/suggestions/actions/decide-resource-suggestion")
  ).default;
  addComment = (await import("./add-comment.js")).default;
  updateComment = (await import("./update-comment.js")).default;
}, 60_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

beforeEach(() => {
  decide.mockReset();
  decide.mockResolvedValue({ status: "not_configured" });
});

let sequence = 0;

async function createPage(content: string) {
  return runWithRequestContext(
    { userEmail: ctx.userEmail, orgScope: "personal" },
    async () => {
      sequence += 1;
      const result = (await createDocument.run(
        {
          title: `Suggest edit page ${sequence}`,
          content,
        },
        ctx,
      )) as { id: string };
      const doc = (await getDocument.run({ id: result.id }, ctx)) as {
        revision: string;
      };
      return { id: result.id as string, revision: doc.revision };
    },
  );
}

describe("suggest-document-edit", () => {
  it("keeps one proposal when racing calls get different answers from a model", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const before =
          "We recieved three invoices and payed two of them yesterday.";
        const { id, revision } = await createPage(before);
        const args = {
          id,
          baseRevision: revision,
          idempotencyKey: `race-${id}`,
          find: before,
          replace: "We received three invoices and paid two of them yesterday.",
        };
        // One answer splits the two fixes and the other doesn't. Neither call
        // goes on until both are past the receipt lookup and waiting on a model.
        const answers = [0.04, 0.5];
        let bothAsked = () => {};
        const waiting = new Promise<void>((resolve) => {
          bothAsked = resolve;
        });
        decide.mockImplementation(async () => {
          const probability = answers.shift();
          if (!answers.length) bothAsked();
          await waiting;
          return {
            status: "ok",
            provider: "jev",
            model: "jev-latest",
            answers: {
              pair_0: { type: "predicate", name: "pair_0", probability },
            },
          };
        });

        const [first = null, second = null] = (await Promise.all([
          suggestDocumentEdit.run(args, ctx),
          suggestDocumentEdit.run(args, ctx),
        ])) as { proposalId: string; suggestionIds: string[] }[];
        if (!first || !second) throw new Error("Both calls return a proposal");

        expect(decide).toHaveBeenCalledTimes(2);
        expect(first.suggestionIds).toHaveLength(2);
        expect(second.proposalId).toBe(first.proposalId);
        expect(second.suggestionIds).toEqual(first.suggestionIds);
      },
    );
  });

  it("creates independent edits under one proposal and replays its membership", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const before = "We shipped quickly, and the results were good.";
        const after = "We shipped quickly and the results were excellent.";
        const { id, revision } = await createPage(before);
        const args = {
          id,
          baseRevision: revision,
          idempotencyKey: `granular-${id}`,
          find: before,
          replace: after,
          summary: "Tighten release sentence",
        };
        const result = (await suggestDocumentEdit.run(args, ctx)) as {
          suggestionId: string;
          suggestionIds: string[];
          proposalId: string;
        };
        expect(result.suggestionIds).toHaveLength(2);
        expect(result.suggestionId).toBe(result.suggestionIds[0]);
        expect(result.proposalId).toBeTruthy();
        const listed = (await listResourceSuggestions.run(
          { resourceType: "document", resourceId: id },
          ctx,
        )) as {
          suggestions: Array<{
            id: string;
            proposalId?: string;
            metadata?: { reviewUnit?: string };
            operations: Array<{
              before: { markdown: string; changedText: string };
              after: { changedText: string };
              anchor: { from: number; to: number };
            }>;
          }>;
        };
        const children = result.suggestionIds.map(
          (childId) => listed.suggestions.find((item) => item.id === childId)!,
        );
        expect(
          children.every((item) => item.proposalId === result.proposalId),
        ).toBe(true);
        // One sentence, so one unit, labeled so a retry writes the same label.
        expect(children.map((item) => item.metadata?.reviewUnit)).toEqual([
          `granular-${id}:0`,
          `granular-${id}:0`,
        ]);
        expect(
          children.map((item) => [
            item.operations[0]!.before.changedText,
            item.operations[0]!.after.changedText,
          ]),
        ).toEqual([
          [",", ""],
          ["good", "excellent"],
        ]);
        const replay = (await suggestDocumentEdit.run(
          args,
          ctx,
        )) as typeof result;
        expect(replay.suggestionIds).toEqual(result.suggestionIds);
        expect(replay.proposalId).toBe(result.proposalId);

        await rewriteBody(id, "A newer body.");
        const staleReplay = (await suggestDocumentEdit.run(
          args,
          ctx,
        )) as typeof result;
        expect(staleReplay.suggestionIds).toEqual(result.suggestionIds);
        await expect(
          suggestDocumentEdit.run(
            { ...args, baseRevision: "a-different-base-revision" },
            ctx,
          ),
        ).rejects.toThrow(/already created a different suggested edit/);
      },
    );
  });

  it("creates no suggestion for a no-op replacement", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id, revision } = await createPage("No change here.");
        await expect(
          suggestDocumentEdit.run(
            {
              id,
              baseRevision: revision,
              idempotencyKey: `noop-${id}`,
              find: "No change here.",
              replace: "No change here.",
            },
            ctx,
          ),
        ).rejects.toThrow(/does not change the page/);
        const listed = (await listResourceSuggestions.run(
          { resourceType: "document", resourceId: id },
          ctx,
        )) as { suggestions: unknown[] };
        expect(listed.suggestions).toEqual([]);
      },
    );
  });

  it("refuses a suggestion that would give two videos one id, as it refuses any change to a video", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const video = (id: string, caption: string) =>
          `<video src="https://example.com/a.mp4" id="${id}">${caption}</video>`;
        const { id, revision } = await createPage(
          `Intro\n${video("video-original", "Demo")}\n${video("video-another1", "Other")}`,
        );
        for (const [find, replace] of [
          ["Intro", `Intro\n${video("video-original", "Copy")}`],
          ['id="video-another1"', 'id="video-original"'],
        ])
          await expect(
            suggestDocumentEdit.run(
              {
                id,
                baseRevision: revision,
                idempotencyKey: `video-copy-${id}-${find}`,
                find,
                replace,
              },
              { caller: "mcp" as const, userEmail: ctx.userEmail },
            ),
          ).rejects.toMatchObject({
            errorCode: "suggestion_structure_unsupported",
            statusCode: 422,
          });
        const listed = (await listResourceSuggestions.run(
          { resourceType: "document", resourceId: id },
          ctx,
        )) as { suggestions: unknown[] };
        expect(listed.suggestions).toEqual([]);
      },
    );
  });

  it("appends another agent edit to an explicit proposal", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const before =
          "We shipped quickly, and the results were good.\nA second note is ready.";
        const { id, revision } = await createPage(before);
        const summary = "Review the release notes";
        const first = (await suggestDocumentEdit.run(
          {
            id,
            baseRevision: revision,
            idempotencyKey: `append-first-${id}`,
            find: "We shipped quickly, and the results were good.",
            replace: "We shipped quickly and the results were excellent.",
            summary,
          },
          ctx,
        )) as { proposalId: string; suggestionIds: string[] };
        const second = (await suggestDocumentEdit.run(
          {
            id,
            baseRevision: revision,
            idempotencyKey: `append-second-${id}`,
            proposalId: first.proposalId,
            find: "A second note is ready.",
            replace: "A second note is approved.",
            summary,
          },
          ctx,
        )) as { proposalId: string; suggestionIds: string[] };
        expect(second.proposalId).toBe(first.proposalId);
        expect(second.suggestionIds).toHaveLength(1);
        expect(second.suggestionIds[0]).not.toBe(first.suggestionIds[0]);
        // A later call on the proposal is its own decision, never part of a unit.
        const listed = (await listResourceSuggestions.run(
          { resourceType: "document", resourceId: id },
          ctx,
        )) as {
          suggestions: Array<{
            id: string;
            metadata?: { reviewUnit?: string };
          }>;
        };
        const added = listed.suggestions.find(
          (item) => item.id === second.suggestionIds[0],
        );
        expect(added?.metadata?.reviewUnit).toBeUndefined();
      },
    );
  });

  it("returns the review's summary, so an edit can join a review whose summary Content wrote", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id, revision } = await createPage(
          "The team will meets on thursday.\nWe will discus the plan.",
        );
        const first = (await suggestDocumentEdit.run(
          {
            id,
            baseRevision: revision,
            idempotencyKey: `written-summary-first-${id}`,
            find: "The team will meets on thursday.",
            replace: "The team will meet on Thursday.",
          },
          ctx,
        )) as { proposalId: string; summary: string; message: string };
        expect(first.summary).toEqual(expect.any(String));
        expect(first.summary.trim()).not.toBe("");
        expect(first.message).toContain(`proposalId "${first.proposalId}"`);
        expect(first.message).toContain(
          `summary ${JSON.stringify(first.summary)}`,
        );

        const secondArgs = {
          id,
          baseRevision: revision,
          idempotencyKey: `written-summary-second-${id}`,
          proposalId: first.proposalId,
          find: "We will discus the plan.",
          replace: "We will discuss the plan.",
          summary: first.summary,
        };
        const second = (await suggestDocumentEdit.run(secondArgs, ctx)) as {
          proposalId: string;
          summary: string;
        };
        expect(second.proposalId).toBe(first.proposalId);
        expect(second.summary).toBe(first.summary);

        const replay = (await suggestDocumentEdit.run(secondArgs, ctx)) as {
          proposalId: string;
          summary: string;
        };
        expect(replay).toMatchObject({
          proposalId: first.proposalId,
          summary: first.summary,
        });
      },
    );
  });

  it("says why an edit can't join a review when its summary was re-worded", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id, revision } = await createPage(
          "The team will meets on thursday.\nWe will discus the plan.",
        );
        const first = (await suggestDocumentEdit.run(
          {
            id,
            baseRevision: revision,
            idempotencyKey: `reworded-summary-first-${id}`,
            find: "The team will meets on thursday.",
            replace: "The team will meet on Thursday.",
            summary: 'Fix grammar: "meets" to "meet"',
          },
          ctx,
        )) as { proposalId: string; summary: string };
        const second = {
          id,
          baseRevision: revision,
          proposalId: first.proposalId,
          find: "We will discus the plan.",
          replace: "We will discuss the plan.",
        };

        const refused = await suggestDocumentEdit
          .run(
            {
              ...second,
              idempotencyKey: `reworded-summary-second-${id}`,
              summary: 'Fix spelling: "discus" to "discuss"',
            },
            ctx,
          )
          .catch((error: unknown) => error);
        expect(refused).toMatchObject({
          errorCode: "SUGGESTION_PROPOSAL_MISMATCH",
          statusCode: 409,
          details: { proposalId: first.proposalId },
        });
        expect((refused as Error).message).toContain("summary");

        const joined = (await suggestDocumentEdit.run(
          {
            ...second,
            idempotencyKey: `reworded-summary-retry-${id}`,
            summary: first.summary,
          },
          ctx,
        )) as { proposalId: string };
        expect(joined.proposalId).toBe(first.proposalId);
      },
    );
  });

  it("returns a summary that still matches once saved when an emoji sits where Content cuts the find text", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const longLine = `${"a".repeat(79)}\u{1F642} and the rest.`;
        const { id, revision } = await createPage(
          `${longLine}\nWe will discus the plan.`,
        );
        const firstArgs = {
          id,
          baseRevision: revision,
          idempotencyKey: `emoji-summary-first-${id}`,
          find: longLine,
          replace: "A shorter line.",
        };
        const first = (await suggestDocumentEdit.run(firstArgs, ctx)) as {
          proposalId: string;
          summary: string;
        };
        expect(first.summary).not.toMatch(/[\uD800-\uDFFF]/);

        const second = (await suggestDocumentEdit.run(
          {
            id,
            baseRevision: revision,
            idempotencyKey: `emoji-summary-second-${id}`,
            proposalId: first.proposalId,
            find: "We will discus the plan.",
            replace: "We will discuss the plan.",
            summary: first.summary,
          },
          ctx,
        )) as { proposalId: string };
        expect(second.proposalId).toBe(first.proposalId);

        const replay = (await suggestDocumentEdit.run(firstArgs, ctx)) as {
          proposalId: string;
          summary: string;
        };
        expect(replay.proposalId).toBe(first.proposalId);
        expect(replay.summary).toBe(first.summary);
      },
    );
  });

  it("names the proposal when a suggestion ID is passed as the proposal ID", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id, revision } = await createPage(
          "The launch is next week.\nThe team is ready.",
        );
        const summary = "Tighten the launch note";
        const first = (await suggestDocumentEdit.run(
          {
            id,
            baseRevision: revision,
            idempotencyKey: `wrong-id-first-${id}`,
            find: "The launch is next week.",
            replace: "The launch is on Tuesday.",
            summary,
          },
          ctx,
        )) as { proposalId: string; suggestionId: string };
        const second = {
          id,
          baseRevision: revision,
          idempotencyKey: `wrong-id-second-${id}`,
          find: "The team is ready.",
          replace: "The team is set.",
          summary,
        };

        const wrong = await suggestDocumentEdit
          .run({ ...second, proposalId: first.suggestionId }, ctx)
          .catch((error: unknown) => error);
        expect(wrong).toMatchObject({
          errorCode: "suggestion_id_not_proposal_id",
          statusCode: 400,
          details: {
            suggestionId: first.suggestionId,
            proposalId: first.proposalId,
          },
        });
        expect((wrong as Error).message).toContain(first.proposalId);

        // Another page's suggestion says nothing about this page's proposals.
        const other = await createPage("Another page.");
        await expect(
          suggestDocumentEdit.run(
            {
              id: other.id,
              baseRevision: other.revision,
              idempotencyKey: `wrong-id-other-${other.id}`,
              proposalId: first.suggestionId,
              find: "Another page.",
              replace: "A different page.",
              summary,
            },
            ctx,
          ),
        ).rejects.toMatchObject({ errorCode: "not_found" });

        // Nor does another author's suggestion: only its author can append.
        const collaborator = "wrong-id-collaborator@example.com";
        await getDb()
          .insert(schema.documentShares)
          .values({
            id: `wrong-id-share-${id}`,
            resourceId: id,
            principalType: "user",
            principalId: collaborator,
            role: "commenter",
            createdBy: ctx.userEmail,
            createdAt: Date.now(),
          });
        await runWithRequestContext(
          { userEmail: collaborator, orgScope: "personal" },
          () =>
            expect(
              suggestDocumentEdit.run(
                {
                  ...second,
                  idempotencyKey: `wrong-id-collaborator-${id}`,
                  proposalId: first.suggestionId,
                },
                { ...ctx, userEmail: collaborator },
              ),
            ).rejects.toMatchObject({ errorCode: "not_found" }),
        );

        const retried = (await suggestDocumentEdit.run(
          { ...second, proposalId: first.proposalId },
          ctx,
        )) as { proposalId: string };
        expect(retried.proposalId).toBe(first.proposalId);
      },
    );
  });

  it("creates a pending suggestion and leaves the page unchanged", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id, revision } = await createPage("Hello suggestion probe.");
        const result = (await suggestDocumentEdit.run(
          {
            id,
            baseRevision: revision,
            idempotencyKey: `se-${id}-1`,
            find: "Hello suggestion probe.",
            replace: "Hello, suggestion probe.",
          },
          ctx,
        )) as { suggestionId: string; status: string; url: string };

        expect(result.status).toBe("pending");
        expect(result.url).toContain(id);

        const after = (await getDocument.run({ id }, ctx)) as {
          content: string;
          revision: string;
        };
        expect(after.content).toBe("Hello suggestion probe.");
        expect(after.revision).toBe(revision);

        const listed = (await listResourceSuggestions.run(
          { resourceType: "document", resourceId: id },
          ctx,
        )) as {
          suggestions: Array<{
            id: string;
            status: string;
            operations: Array<{
              before?: unknown;
              after?: unknown;
              anchor?: unknown;
            }>;
          }>;
        };
        expect(listed.suggestions.map((s) => s.id)).toContain(
          result.suggestionId,
        );
        const persisted = listed.suggestions.find(
          (suggestion) => suggestion.id === result.suggestionId,
        )!;
        const operation = persisted.operations[0]!;
        const before = operation.before as {
          markdown: string;
          changedText: string;
        };
        const afterPayload = operation.after as {
          markdown: string;
          changedText: string;
        };
        const anchor = operation.anchor as { from: number; to: number };
        expect(
          suggestionTextPresentationForSource(before.changedText, {
            source: before.markdown,
            from: anchor.from,
            to: anchor.to,
          }),
        ).not.toBeNull();
        expect(
          suggestionTextPresentationForSource(afterPayload.changedText, {
            source: afterPayload.markdown,
            from: anchor.from,
            to: anchor.from + afterPayload.changedText.length,
          }),
        ).not.toBeNull();
      },
    );
  });

  it("round-trips an action suggestion through canonical preview coordinates", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const content =
          "# Review notes\n\nEditors publish carefully.\n\n- Verify preview\n- Verify highlight";
        const find = "Editors publish carefully.";
        const replace = "Editors publish deliberately.";
        const { id, revision } = await createPage(content);
        const created = (await suggestDocumentEdit.run(
          {
            id,
            baseRevision: revision,
            idempotencyKey: `presentation-${id}`,
            find,
            replace,
          },
          ctx,
        )) as { suggestionId: string };
        const listed = (await listResourceSuggestions.run(
          { resourceType: "document", resourceId: id },
          ctx,
        )) as {
          suggestions: Array<{
            id: string;
            operations: Array<{
              before: { markdown: string; changedText: string };
              after: { markdown: string; changedText: string };
              anchor: { from: number; to: number };
            }>;
          }>;
        };
        const operation = listed.suggestions.find(
          (suggestion) => suggestion.id === created.suggestionId,
        )!.operations[0]!;
        const canonical = canonicalizeNfm(content);
        const range = resolveMarkdownSuggestionRange(canonical, operation);

        expect(range).toEqual({
          from: canonical.indexOf("carefully"),
          to: canonical.indexOf("carefully") + "carefully".length,
        });
        expect(
          suggestionTextPresentationForSource(operation.before.changedText, {
            source: operation.before.markdown,
            from: operation.anchor.from,
            to: operation.anchor.to,
          }),
        ).not.toBeNull();
        expect(
          suggestionTextPresentationForSource(operation.after.changedText, {
            source: operation.after.markdown,
            from: operation.anchor.from,
            to: operation.anchor.from + operation.after.changedText.length,
          }),
        ).not.toBeNull();
      },
    );
  });

  it("replays the same idempotency key instead of duplicating", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id, revision } = await createPage("Repeatable body text.");
        const args = {
          id,
          baseRevision: revision,
          idempotencyKey: `replay-${id}`,
          find: "Repeatable body text.",
          replace: "Replaced body text.",
        };
        const first = (await suggestDocumentEdit.run(args, ctx)) as {
          suggestionId: string;
        };
        const second = (await suggestDocumentEdit.run(args, ctx)) as {
          suggestionId: string;
        };
        expect(second.suggestionId).toBe(first.suggestionId);
      },
    );
  });

  it("replays the same logical edit after the document changed", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id, revision } = await createPage("Original body line.");
        const args = {
          id,
          baseRevision: revision,
          idempotencyKey: `moved-${id}`,
          find: "Original body line.",
          replace: "Edited body line.",
        };
        const first = (await suggestDocumentEdit.run(args, ctx)) as {
          suggestionId: string;
        };
        await rewriteBody(id, "The page changed underneath the proposal.");
        const retry = (await suggestDocumentEdit.run(args, ctx)) as {
          suggestionId: string;
        };
        expect(retry.suggestionId).toBe(first.suggestionId);
        await expect(
          suggestDocumentEdit.run(
            { ...args, baseRevision: "a-different-base-revision" },
            ctx,
          ),
        ).rejects.toThrow(/already created a different suggested edit/);
      },
    );
  });

  it("rejects key reuse for a different edit", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id, revision } = await createPage("Two possible edits here.");
        await suggestDocumentEdit.run(
          {
            id,
            baseRevision: revision,
            idempotencyKey: `reuse-${id}`,
            find: "Two possible edits",
            replace: "One settled edit",
          },
          ctx,
        );
        await expect(
          suggestDocumentEdit.run(
            {
              id,
              baseRevision: revision,
              idempotencyKey: `reuse-${id}`,
              find: "possible edits here",
              replace: "different edit there",
            },
            ctx,
          ),
        ).rejects.toThrow(/already created a different suggested edit/);
      },
    );
  });

  it("links every piece of an edit to the comment it answers, and replays that link", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const before = "We shipped quickly, and the results were good.";
        const { id, revision } = await createPage(before);
        const root = (await addComment.run(
          { documentId: id, content: "Tighten this sentence." },
          ctx,
        )) as { id: string; threadId: string };
        const reply = (await addComment.run(
          {
            documentId: id,
            content: "And say excellent.",
            threadId: root.threadId,
            parentId: root.id,
          },
          ctx,
        )) as { id: string };
        const args = {
          id,
          baseRevision: revision,
          idempotencyKey: `answers-${id}`,
          find: before,
          replace: "We shipped quickly and the results were excellent.",
          summary: "Tighten release sentence",
          commentId: reply.id,
        };
        const result = (await suggestDocumentEdit.run(args, ctx)) as {
          suggestionIds: string[];
        };
        expect(result.suggestionIds).toHaveLength(2);
        const listed = (await listResourceSuggestions.run(
          { resourceType: "document", resourceId: id },
          ctx,
        )) as {
          suggestions: Array<{
            id: string;
            metadata?: Record<string, unknown>;
          }>;
        };
        const links = result.suggestionIds.map((suggestionId) => {
          const metadata = listed.suggestions.find(
            (item) => item.id === suggestionId,
          )?.metadata;
          return [
            metadata?.sourceCommentId,
            metadata?.sourceThreadId,
            metadata?.sourceUrl,
          ];
        });
        const link = [
          reply.id,
          root.threadId,
          `/page/${id}?comment=${root.threadId}`,
        ];
        expect(links).toEqual([link, link]);

        const replay = (await suggestDocumentEdit.run(
          args,
          ctx,
        )) as typeof result;
        expect(replay.suggestionIds).toEqual(result.suggestionIds);
        await expect(
          suggestDocumentEdit.run({ ...args, commentId: undefined }, ctx),
        ).rejects.toThrow(/already created a different suggested edit/);
      },
    );
  });

  it("refuses a comment that isn't open on the page's body, and suggests nothing", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id, revision } = await createPage("A line to answer.");
        const other = await createPage("Another page.");
        const elsewhere = (await addComment.run(
          { documentId: other.id, content: "On the other page." },
          ctx,
        )) as { id: string };
        const resolved = (await addComment.run(
          { documentId: id, content: "Already handled." },
          ctx,
        )) as { id: string };
        await updateComment.run({ id: resolved.id, resolved: true }, ctx);
        const inTab = (await addComment.run(
          { documentId: id, content: "In another tab." },
          ctx,
        )) as { id: string };
        await getDb()
          .update(schema.documentComments)
          .set({ fieldId: "field-notes" })
          .where(eq(schema.documentComments.id, inTab.id));
        const onProperty = (await addComment.run(
          { documentId: id, content: "On the Status Property." },
          ctx,
        )) as { id: string; threadId: string };
        await getDb()
          .update(schema.documentComments)
          .set({ propertyId: "prop-status" })
          .where(eq(schema.documentComments.id, onProperty.id));
        const propertyReply = (await addComment.run(
          {
            documentId: id,
            content: "Still on the Property.",
            threadId: onProperty.threadId,
            parentId: onProperty.id,
          },
          ctx,
        )) as { id: string };
        const closed = (await addComment.run(
          { documentId: id, content: "Closed before replies were." },
          ctx,
        )) as { id: string; threadId: string };
        const openReply = (await addComment.run(
          {
            documentId: id,
            content: "A reply left open.",
            threadId: closed.threadId,
            parentId: closed.id,
          },
          ctx,
        )) as { id: string };
        await getDb()
          .update(schema.documentComments)
          .set({ resolved: 1 })
          .where(eq(schema.documentComments.id, closed.id));
        const suggest = (commentId: string) =>
          suggestDocumentEdit.run(
            {
              id,
              baseRevision: revision,
              idempotencyKey: `refused-${commentId}`,
              find: "A line to answer.",
              replace: "A line answered.",
              commentId,
            },
            ctx,
          );

        await expect(suggest(elsewhere.id)).rejects.toThrow(
          /is not on this page/,
        );
        await expect(suggest("no-such-comment")).rejects.toThrow(
          /is not on this page/,
        );
        await expect(suggest(resolved.id)).rejects.toThrow(
          /thread is resolved/,
        );
        await expect(suggest(inTab.id)).rejects.toThrow(
          /another Blocks field tab/,
        );
        await expect(suggest(onProperty.id)).rejects.toThrow(
          /is on a Property/,
        );
        await expect(suggest(propertyReply.id)).rejects.toThrow(
          /is on a Property/,
        );
        await expect(suggest(openReply.id)).rejects.toThrow(
          /thread is resolved/,
        );
        const listed = (await listResourceSuggestions.run(
          { resourceType: "document", resourceId: id },
          ctx,
        )) as { suggestions: unknown[] };
        expect(listed.suggestions).toEqual([]);
      },
    );
  });

  it("rejects key reuse across documents", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const first = await createPage("Identical body text.");
        const second = await createPage("Identical body text.");
        await suggestDocumentEdit.run(
          {
            id: first.id,
            baseRevision: first.revision,
            idempotencyKey: `cross-doc-${first.id}`,
            find: "Identical body text.",
            replace: "Edited body text.",
          },
          ctx,
        );
        await expect(
          suggestDocumentEdit.run(
            {
              id: second.id,
              baseRevision: second.revision,
              idempotencyKey: `cross-doc-${first.id}`,
              find: "Identical body text.",
              replace: "Edited body text.",
            },
            ctx,
          ),
        ).rejects.toThrow(/already created a different suggested edit/);
      },
    );
  });

  it("replays a legacy human receipt for an external agent retry", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id, revision } = await createPage("Shared inbox body.");
        const args = {
          id,
          baseRevision: revision,
          idempotencyKey: `caller-kind-${id}`,
          find: "Shared inbox body.",
          replace: "Edited body.",
        };
        const createResourceSuggestion = (
          await import("@agent-native/core/review/suggestions/actions/create-resource-suggestion")
        ).default;
        const { buildMarkdownSuggestionOperation } =
          await import("./suggest-document-edit.js");
        const first = (await createResourceSuggestion.run(
          {
            resourceType: "document",
            resourceId: id,
            adapterKind: "content.document-markdown",
            baseRevision: revision,
            summary: `Replace "${args.find}" with "${args.replace}"`,
            idempotencyKey: args.idempotencyKey,
            operations: [
              buildMarkdownSuggestionOperation({
                content: "Shared inbox body.",
                find: args.find,
                replace: args.replace,
                start: 0,
              }),
            ],
          },
          ctx,
        )) as { id: string };
        await (await import("@agent-native/core/db")).getDbExec().execute({
          sql: "UPDATE agent_review_suggestion_creations SET receipt_version = 1 WHERE idempotency_key = ?",
          args: [args.idempotencyKey],
        });
        const retry = (await suggestDocumentEdit.run(args, {
          caller: "mcp" as const,
          userEmail: ctx.userEmail,
        })) as { suggestionId: string };
        expect(retry.suggestionId).toBe(first.id);
      },
    );
  });

  it("suggests an owner-org document shared to another organization", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id } = await createPage("Shared across orgs body.");
        const db = getDb();
        const { organizations, orgMembers } =
          await import("@agent-native/core/org");
        await getDbExec().execute(`CREATE TABLE organizations (
          id TEXT PRIMARY KEY, name TEXT NOT NULL, created_by TEXT NOT NULL, created_at BIGINT NOT NULL,
          allowed_domain TEXT, a2a_secret TEXT, workspace_url TEXT, required_auth_provider TEXT,
          identity_authority TEXT, identity_id TEXT, icon_json TEXT, icon_revision BIGINT NOT NULL DEFAULT 0,
          federation_roster_initialized_at BIGINT
        )`);
        await getDbExec().execute(`CREATE TABLE org_members (
          id TEXT PRIMARY KEY, org_id TEXT NOT NULL, email TEXT NOT NULL, role TEXT NOT NULL, joined_at BIGINT NOT NULL,
          federation_removal_pending_at BIGINT, UNIQUE(org_id, email)
        )`);
        const now = Date.now();
        await db.insert(organizations).values([
          {
            id: "org-owner",
            name: "Document owner's organization",
            createdBy: ctx.userEmail,
            createdAt: now,
          },
          {
            id: "org-shared",
            name: "Shared organization",
            createdBy: "member@other-org",
            createdAt: now,
          },
        ]);
        await db
          .update(schema.documents)
          .set({ orgId: "org-owner" })
          .where(eq(schema.documents.id, id));
        await db.insert(schema.documentShares).values({
          id: `cross-org-share-${id}`,
          resourceId: id,
          principalType: "org",
          principalId: "org-shared",
          role: "commenter",
          createdBy: ctx.userEmail,
        });

        const result = await runWithRequestContext(
          { userEmail: "member@other-org", orgId: "org-shared" },
          async () => {
            const input = {
              id,
              find: "Shared across orgs body.",
              replace: "Edited body.",
              idempotencyKey: `cross-org-${id}`,
            };
            await expect(
              suggestDocumentEdit.run(input, {
                caller: "cli" as const,
                userEmail: "member@other-org",
              }),
            ).rejects.toMatchObject({ statusCode: 404 });
            await db.insert(orgMembers).values({
              id: `cross-org-member-${id}`,
              orgId: "org-shared",
              email: "member@other-org",
              role: "member",
              joinedAt: now,
            });
            const first = (await suggestDocumentEdit.run(input, {
              caller: "cli" as const,
              userEmail: "member@other-org",
            })) as {
              suggestionId: string;
              suggestionIds: string[];
              proposalId: string;
            };
            const retry = (await suggestDocumentEdit.run(input, {
              caller: "cli" as const,
              userEmail: "member@other-org",
            })) as { suggestionId: string; proposalId: string };
            expect(retry).toMatchObject({
              suggestionId: first.suggestionId,
              proposalId: first.proposalId,
            });
            return first;
          },
        );

        // Read back what was actually stored, as the document's owner.
        const listed = (await listResourceSuggestions.run(
          { resourceType: "document", resourceId: id },
          ctx,
        )) as {
          suggestions: Array<{
            id: string;
            proposalId?: string;
            authorEmail: string | null;
            ownerEmail: string | null;
            orgId: string | null;
            status: string;
            operations: Array<{
              before: { changedText: string };
              after: { changedText: string };
            }>;
          }>;
        };
        // The retry replayed the receipt instead of storing a second copy.
        expect(listed.suggestions.map((item) => item.id).sort()).toEqual(
          [...result.suggestionIds].sort(),
        );
        const stored = result.suggestionIds.map(
          (suggestionId) =>
            listed.suggestions.find((item) => item.id === suggestionId)!,
        );
        // The suggestion is attributed to the other org's member but scoped to
        // the document's own owner and org, so the owner's side can review it.
        for (const item of stored) {
          expect(item).toMatchObject({
            proposalId: result.proposalId,
            authorEmail: "member@other-org",
            ownerEmail: ctx.userEmail,
            orgId: "org-owner",
            status: "pending",
          });
        }
        expect(
          stored.map((item) => [
            item.operations[0]!.before.changedText,
            item.operations[0]!.after.changedText,
          ]),
        ).toEqual([["Shared across orgs body", "Edited body"]]);
        // A suggestion proposes; it must not have rewritten the document.
        const unchanged = (await getDocument.run({ id }, ctx)) as {
          content: string;
        };
        expect(unchanged.content).toBe("Shared across orgs body.");
      },
    );
  });

  it("rejects a current human receipt replayed by an external agent", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id, revision } = await createPage("Current human body.");
        const args = {
          id,
          baseRevision: revision,
          idempotencyKey: `current-human-${id}`,
          find: "Current human body.",
          replace: "Edited body.",
        };
        await suggestDocumentEdit.run(args, ctx);
        await expect(
          suggestDocumentEdit.run(args, {
            caller: "mcp" as const,
            userEmail: ctx.userEmail,
          }),
        ).rejects.toThrow(/belongs to another caller/);
      },
    );
  });

  it("rejects an agent receipt replayed by a human caller", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id, revision } = await createPage("Agent receipt body.");
        const args = {
          id,
          baseRevision: revision,
          idempotencyKey: `agent-receipt-${id}`,
          find: "Agent receipt body.",
          replace: "Edited body.",
        };
        await suggestDocumentEdit.run(args, {
          caller: "mcp" as const,
          userEmail: ctx.userEmail,
        });
        await expect(suggestDocumentEdit.run(args, ctx)).rejects.toThrow(
          /belongs to another caller/,
        );
      },
    );
  });

  it("rejects receipt replay with a changed summary", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id, revision } = await createPage("Summarized body line.");
        await suggestDocumentEdit.run(
          {
            id,
            baseRevision: revision,
            idempotencyKey: `summary-${id}`,
            find: "Summarized body line.",
            replace: "Edited body line.",
            summary: "Original summary",
          },
          ctx,
        );
        await expect(
          suggestDocumentEdit.run(
            {
              id,
              baseRevision: revision,
              idempotencyKey: `summary-${id}`,
              find: "Summarized body line.",
              replace: "Edited body line.",
              summary: "Different summary",
            },
            ctx,
          ),
        ).rejects.toThrow(/already created a different suggested edit/);
      },
    );
  });

  it("records external agent attribution for mcp callers", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id, revision } = await createPage("Attribution body text.");
        const result = (await suggestDocumentEdit.run(
          {
            id,
            baseRevision: revision,
            idempotencyKey: `attr-${id}`,
            find: "Attribution body text.",
            replace: "Edited body text.",
          },
          { caller: "mcp" as const, userEmail: ctx.userEmail },
        )) as { suggestionId: string };
        const listed = (await listResourceSuggestions.run(
          { resourceType: "document", resourceId: id },
          ctx,
        )) as { suggestions: Array<{ id: string; actorKind: string }> };
        const recorded = listed.suggestions.find(
          (item) => item.id === result.suggestionId,
        );
        expect(recorded?.actorKind).toBe("agent");
      },
    );
  });

  it("links the inline review card for every edit the call made", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id, revision } = await createPage("Link contract body.");
        const action = (await import("./suggest-document-edit.js")).default;
        const result = (await action.run(
          {
            id,
            baseRevision: revision,
            idempotencyKey: `link-${id}`,
            find: "Link contract body.",
            replace: "Edited body text.",
          },
          ctx,
        )) as { suggestionId: string; suggestionIds: string[]; url: string };
        const link = (
          action as unknown as { link: (input: unknown) => unknown }
        ).link({
          args: { id },
          result,
        });
        expect(link).toEqual({
          url: `/suggestions/${id}?ids=${result.suggestionIds.join(",")}`,
          label: "Review suggestion",
        });
        expect(result.url).toBe(
          `/page/${id}?suggestion=${result.suggestionId}`,
        );
        expect(action.mcpApp?.resource?.html).toBeTruthy();
      },
    );
  });

  it("reports a missing find with the fix in the message", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id, revision } = await createPage("Unique body text.");
        await expect(
          suggestDocumentEdit.run(
            {
              id,
              baseRevision: revision,
              idempotencyKey: `missing-${id}`,
              find: "Text that is not on the page.",
              replace: "x",
            },
            ctx,
          ),
        ).rejects.toThrow(/does not appear on the page/);
      },
    );
  });

  const TABLE_PAGE = [
    "Intro text.",
    "",
    "| Name | Value |",
    "| --- | --- |",
    "| alpha cell | beta |",
    "",
    "Closing text.",
  ].join("\n");
  const CALLOUT_PAGE = [
    '<callout icon="💡">',
    "\tCallout alpha text",
    "</callout>",
  ].join("\n");
  const TOGGLE_PAGE = [
    "<details>",
    "<summary>Title</summary>",
    "\tToggle alpha text",
    "</details>",
  ].join("\n");
  const COLUMNS_PAGE = [
    "<columns>",
    "\t<column>",
    "\t\tLeft alpha text",
    "\t</column>",
    "\t<column>",
    "\t\tRight text",
    "\t</column>",
    "</columns>",
  ].join("\n");

  it.each([
    ["a table cell", TABLE_PAGE, "alpha cell", "omega cell"],
    ["a callout", CALLOUT_PAGE, "alpha", "omega"],
    ["a toggle", TOGGLE_PAGE, "alpha", "omega"],
    ["a column", COLUMNS_PAGE, "alpha", "omega"],
    [
      "a callout's paragraphs",
      CALLOUT_PAGE,
      "Callout alpha text",
      "Callout alpha text\n\tAdded paragraph.",
    ],
    [
      "a toggle's paragraphs",
      TOGGLE_PAGE,
      "Toggle alpha text",
      "Toggle alpha text\n\tAdded paragraph.",
    ],
    [
      "a column's paragraphs",
      COLUMNS_PAGE,
      "Left alpha text",
      "Left alpha text\n\t\tAdded paragraph.",
    ],
  ])(
    "suggests and accepts an edit inside %s",
    async (_block, content, find, replace) => {
      await runWithRequestContext(
        { userEmail: ctx.userEmail, orgScope: "personal" },
        async () => {
          const { id, revision } = await createPage(content);
          const before = (await getDocument.run({ id }, ctx)) as {
            content: string;
          };
          const result = (await suggestDocumentEdit.run(
            {
              id,
              baseRevision: revision,
              idempotencyKey: `frame-text-${id}`,
              find,
              replace,
            },
            { caller: "mcp" as const, userEmail: ctx.userEmail },
          )) as { suggestionId: string; status: string };
          expect(result.status).toBe("pending");
          const suggestion = await getResourceSuggestion.run(
            { id: result.suggestionId },
            ctx,
          );
          const decision = await decideResourceSuggestion.run(
            {
              id: suggestion.id,
              decision: "accepted",
              idempotencyKey: `accept-${suggestion.id}`,
              observedBase: suggestion.baseRevision,
              observedRevision: suggestion.revision,
            },
            ctx,
          );
          expect(decision.suggestion?.status).toBe("accepted");
          const after = (await getDocument.run({ id }, ctx)) as {
            content: string;
          };
          expect(after.content).toBe(before.content.replace(find, replace));
        },
      );
    },
  );

  it.each([
    ["a table cell", "alpha cell", "omega cell"],
    ["a callout", "Callout alpha text", "Callout omega text"],
  ])(
    "accepts an edit inside %s after someone opens a toggle on the page",
    async (_block, find, replace) => {
      await runWithRequestContext(
        { userEmail: ctx.userEmail, orgScope: "personal" },
        async () => {
          const content = [TABLE_PAGE, CALLOUT_PAGE, TOGGLE_PAGE].join("\n\n");
          const { id, revision } = await createPage(content);
          const result = (await suggestDocumentEdit.run(
            {
              id,
              baseRevision: revision,
              idempotencyKey: `frame-reopened-${id}`,
              find,
              replace,
            },
            { caller: "mcp" as const, userEmail: ctx.userEmail },
          )) as { suggestionId: string };
          const opened = canonicalizeNfm(content).replace(
            "<details>",
            "<details open>",
          );
          await rewriteBody(id, opened);
          const before = (await getDocument.run({ id }, ctx)) as {
            content: string;
          };
          expect(before.content).toBe(opened);
          const suggestion = await getResourceSuggestion.run(
            { id: result.suggestionId },
            ctx,
          );
          const decision = await decideResourceSuggestion.run(
            {
              id: suggestion.id,
              decision: "accepted",
              idempotencyKey: `accept-${suggestion.id}`,
              observedBase: suggestion.baseRevision,
              observedRevision: suggestion.revision,
            },
            ctx,
          );
          expect(decision.suggestion?.status).toBe("accepted");
          const after = (await getDocument.run({ id }, ctx)) as {
            content: string;
          };
          expect(after.content).toBe(opened.replace(find, replace));
        },
      );
    },
  );

  it.each([
    ["an agent wrote", (page: string) => page],
    ["saved in canonical form", canonicalizeNfm],
  ])(
    "accepts a cell edit in its own row after someone edits that row on a page %s",
    async (_form, form) => {
      await runWithRequestContext(
        { userEmail: ctx.userEmail, orgScope: "personal" },
        async () => {
          const row = (service: string) =>
            `| Owned by Alice in the platform group | TBD | Waiting on the platform team to confirm | ${service} |`;
          const content = form(
            [
              "| Owner | Status | Notes | Service |",
              "| --- | --- | --- | --- |",
              row("billing"),
              row("search"),
            ].join("\n"),
          );
          const { id, revision } = await createPage(content);
          const createResourceSuggestion = (
            await import("@agent-native/core/review/suggestions/actions/create-resource-suggestion")
          ).default;
          const { buildMarkdownSuggestionOperation } =
            await import("./suggest-document-edit.js");
          // The editor anchors a suggestion on the changed word alone.
          const created = (await createResourceSuggestion.run(
            {
              resourceType: "document",
              resourceId: id,
              adapterKind: "content.document-markdown",
              baseRevision: revision,
              summary: "Mark billing done",
              idempotencyKey: `row-edit-${id}`,
              operations: [
                buildMarkdownSuggestionOperation({
                  content,
                  find: "TBD",
                  replace: "Done",
                  start: content.indexOf("TBD"),
                }),
              ],
            },
            ctx,
          )) as { id: string };
          const edited = canonicalizeNfm(content).replace("Waiting", "Blocked");
          await rewriteBody(id, edited);
          const suggestion = await getResourceSuggestion.run(
            { id: created.id },
            ctx,
          );
          const decision = await decideResourceSuggestion.run(
            {
              id: suggestion.id,
              decision: "accepted",
              idempotencyKey: `accept-${suggestion.id}`,
              observedBase: suggestion.baseRevision,
              observedRevision: suggestion.revision,
            },
            ctx,
          );
          expect(decision.suggestion?.status).toBe("accepted");
          const after = (await getDocument.run({ id }, ctx)) as {
            content: string;
          };
          expect(after.content).toBe(edited.replace("TBD", "Done"));
        },
      );
    },
  );

  it.each([
    [
      "adds a table row",
      TABLE_PAGE,
      "| alpha cell | beta |",
      "| alpha cell | beta |\n| new | row |",
    ],
    [
      "adds a column",
      COLUMNS_PAGE,
      "\t\tRight text\n\t</column>",
      "\t\tRight text\n\t</column>\n\t<column>\n\t\tMore\n\t</column>",
    ],
    ["changes a callout icon", CALLOUT_PAGE, 'icon="💡"', 'icon="🔥"'],
    [
      "changes a toggle title",
      TOGGLE_PAGE,
      "<summary>Title</summary>",
      "<summary>New title</summary>",
    ],
  ])(
    "refuses a suggestion that %s with a typed error",
    async (_change, content, find, replace) => {
      await runWithRequestContext(
        { userEmail: ctx.userEmail, orgScope: "personal" },
        async () => {
          const { id, revision } = await createPage(content);
          await expect(
            suggestDocumentEdit.run(
              {
                id,
                baseRevision: revision,
                idempotencyKey: `frame-shape-${id}`,
                find,
                replace,
              },
              { caller: "mcp" as const, userEmail: ctx.userEmail },
            ),
          ).rejects.toMatchObject({
            statusCode: 422,
            errorCode: "suggestion_structure_unsupported",
          });
        },
      );
    },
  );

  // suggest-document-edit splits these into one suggestion per cell or
  // column; a hand-built proposal can still send them as one operation.
  it.each([
    [
      "changes text in two table cells",
      TABLE_PAGE,
      "alpha cell | beta",
      "omega cell | gamma",
    ],
    [
      "moves text across a table cell edge",
      TABLE_PAGE,
      "alpha cell | beta",
      "alpha | cell beta",
    ],
    [
      "bolds text in two table cells",
      TABLE_PAGE,
      "alpha cell | beta",
      "**alpha cell** | **beta**",
    ],
    [
      "moves a paragraph's text into a callout",
      `${CALLOUT_PAGE}\n\nAfter the callout`,
      "alpha text\n</callout>\n\nAfter the callout",
      "alpha text After\n</callout>\n\nthe callout",
    ],
  ])(
    "refuses one operation that %s",
    async (change, content, find, replace) => {
      await runWithRequestContext(
        { userEmail: ctx.userEmail, orgScope: "personal" },
        async () => {
          const { id, revision } = await createPage(content);
          const createResourceSuggestion = (
            await import("@agent-native/core/review/suggestions/actions/create-resource-suggestion")
          ).default;
          const { buildMarkdownSuggestionOperation } =
            await import("./suggest-document-edit.js");
          await expect(
            createResourceSuggestion.run(
              {
                resourceType: "document",
                resourceId: id,
                adapterKind: "content.document-markdown",
                baseRevision: revision,
                summary: change,
                idempotencyKey: `cross-edge-${id}`,
                operations: [
                  buildMarkdownSuggestionOperation({
                    content,
                    find,
                    replace,
                    start: content.indexOf(find),
                  }),
                ],
              },
              ctx,
            ),
          ).rejects.toMatchObject({
            statusCode: 422,
            errorCode: "suggestion_structure_unsupported",
          });
        },
      );
    },
  );

  describe("of interactive HTML", () => {
    const page = (...code: string[]) =>
      ["Intro", "```html interactive", ...code, "```"].join("\n");

    function suggestOperation(
      { id, revision }: { id: string; revision: string },
      content: string,
      find: string,
      replace: string,
      caller: "cli" | "frontend",
    ) {
      return runWithRequestContext(
        { userEmail: ctx.userEmail, orgScope: "personal" },
        async () => {
          const createResourceSuggestion = (
            await import("@agent-native/core/review/suggestions/actions/create-resource-suggestion")
          ).default;
          const { buildMarkdownSuggestionOperation } =
            await import("./suggest-document-edit.js");
          return createResourceSuggestion.run(
            {
              resourceType: "document",
              resourceId: id,
              adapterKind: "content.document-markdown",
              baseRevision: revision,
              summary: "Change the block",
              idempotencyKey: `interactive-${caller}-${id}`,
              operations: [
                buildMarkdownSuggestionOperation({
                  content,
                  find,
                  replace,
                  start: content.indexOf(find),
                }),
              ],
            },
            { ...ctx, caller },
          );
        },
      );
    }

    it("is refused when an agent's would not work, whichever tool it uses", async () => {
      const content = page(
        '<script src="https://cdn.jsdelivr.net/npm/d3@7"></script>',
      );
      const created = await runWithRequestContext(
        { userEmail: ctx.userEmail, orgScope: "personal" },
        () => createPage(content),
      );
      const refused = { errorCode: "INTERACTIVE_HTML_BLOCK_REFUSED" };

      await expect(
        suggestOperation(
          created,
          content,
          "cdn.jsdelivr.net/npm",
          "unpkg.com",
          "cli",
        ),
      ).rejects.toMatchObject(refused);
      await expect(
        runWithRequestContext(
          { userEmail: ctx.userEmail, orgScope: "personal" },
          () =>
            suggestDocumentEdit.run(
              {
                id: created.id,
                baseRevision: created.revision,
                idempotencyKey: `interactive-edit-${created.id}`,
                find: "cdn.jsdelivr.net/npm",
                replace: "unpkg.com",
              },
              ctx,
            ),
        ),
      ).rejects.toMatchObject(refused);
      await expect(
        suggestOperation(
          created,
          content,
          "cdn.jsdelivr.net/npm",
          "unpkg.com",
          "frontend",
        ),
      ).resolves.toMatchObject({ status: "pending" });
    });

    it("is checked as the whole edit, not piece by piece", async () => {
      const content = page("<p>one</p>", "<p>kept</p>", "<p>two</p>");
      const created = await runWithRequestContext(
        { userEmail: ctx.userEmail, orgScope: "personal" },
        () => createPage(content),
      );

      await expect(
        runWithRequestContext(
          { userEmail: ctx.userEmail, orgScope: "personal" },
          () =>
            suggestDocumentEdit.run(
              {
                id: created.id,
                baseRevision: created.revision,
                idempotencyKey: `interactive-whole-${created.id}`,
                find: "<p>one</p>\n<p>kept</p>\n<p>two</p>",
                replace:
                  '<!--\n<p>kept</p>\n<script src="https://unpkg.com/d3"></script>-->',
              },
              ctx,
            ),
        ),
      ).resolves.toMatchObject({ suggestionId: expect.any(String) });
    });
  });

  it("rejects an ambiguous find", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id } = await createPage(
          "Same text.\n\nSame text.\n\nSame text.",
        );
        await expect(
          suggestDocumentEdit.run(
            {
              id,
              baseRevision: "body:0:x",
              idempotencyKey: `ambiguous-${id}`,
              find: "Same text.",
              replace: "y",
            },
            ctx,
          ),
        ).rejects.toThrow(/appears 3 times/);
      },
    );
  });

  it("requires baseRevision and idempotencyKey from external callers", async () => {
    const { id } = await createPage("Protocol body.");
    await expect(
      suggestDocumentEdit.run(
        { id, find: "Protocol body.", replace: "x" },
        { caller: "mcp" as const, userEmail: ctx.userEmail },
      ),
    ).rejects.toThrow(/baseRevision and idempotencyKey/);
  });

  it("proposes an edit to an ordinary database item without changing its body", async () => {
    const { id, revision } = await createPage("Database item body.");
    const db = getDb();
    const now = new Date().toISOString();
    const databaseId = `suggest-edit-db-${sequence}`;
    await db.insert(schema.documents).values({
      id: `suggest-edit-db-doc-${sequence}`,
      title: "Test database",
      content: "",
      ownerEmail: ctx.userEmail,
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.contentDatabases).values({
      id: databaseId,
      ownerEmail: ctx.userEmail,
      documentId: `suggest-edit-db-doc-${sequence}`,
      title: "Test database",
      createdAt: now,
      updatedAt: now,
    });
    const primaryId = `suggest-edit-primary-${sequence}`;
    await db.insert(schema.documentPropertyDefinitions).values({
      id: primaryId,
      ownerEmail: ctx.userEmail,
      databaseId,
      name: "Content",
      type: "blocks",
      createdAt: now,
      updatedAt: now,
    });
    await db
      .update(schema.contentDatabases)
      .set({ primaryBlocksPropertyId: primaryId, blocksSeeded: 1 })
      .where(eq(schema.contentDatabases.id, databaseId));
    await db.insert(schema.contentDatabaseItems).values({
      id: `suggest-edit-item-${sequence}`,
      ownerEmail: ctx.userEmail,
      databaseId,
      documentId: id,
      createdAt: now,
      updatedAt: now,
    });
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const result = (await suggestDocumentEdit.run(
          {
            id,
            baseRevision: revision,
            idempotencyKey: `db-${id}`,
            find: "Database item body.",
            replace: "x",
          },
          ctx,
        )) as { suggestionId: string };
        expect(result.suggestionId).toBeTruthy();
        const [document] = await db
          .select({ content: schema.documents.content })
          .from(schema.documents)
          .where(eq(schema.documents.id, id));
        expect(document?.content).toBe("Database item body.");
      },
    );
    const collaborator = "collaborator@example.com";
    await db.insert(schema.documentShares).values({
      id: `suggest-edit-row-share-${sequence}`,
      resourceId: id,
      principalType: "user",
      principalId: collaborator,
      role: "commenter",
      createdBy: ctx.userEmail,
      createdAt: now,
    });
    const collaboratorContext = { ...ctx, userEmail: collaborator };
    await runWithRequestContext(
      { userEmail: collaborator, orgScope: "personal" },
      async () => {
        await expect(
          suggestDocumentEdit.run(
            {
              id,
              baseRevision: revision,
              idempotencyKey: `row-only-${id}`,
              find: "Database item body.",
              replace: "x",
            },
            collaboratorContext,
          ),
        ).rejects.toThrow(/no primary Blocks field/);
      },
    );
    await db.insert(schema.documentShares).values({
      id: `suggest-edit-db-share-${sequence}`,
      resourceId: `suggest-edit-db-doc-${sequence}`,
      principalType: "user",
      principalId: collaborator,
      role: "viewer",
      createdBy: ctx.userEmail,
      createdAt: now,
    });
    await runWithRequestContext(
      { userEmail: collaborator, orgScope: "personal" },
      async () => {
        await expect(
          suggestDocumentEdit.run(
            {
              id,
              baseRevision: revision,
              idempotencyKey: `row-and-db-${id}`,
              find: "Database item body.",
              replace: "x",
            },
            collaboratorContext,
          ),
        ).resolves.toMatchObject({ status: "pending" });
      },
    );
  });
});

describe("suggest-document-edit on a Page written through its live copy", () => {
  // An agent writes `$60`; a Page written through its live copy stores `\$60`.
  const AGENT_BODY =
    "Charlie paragraph costs $60 per seat.\n\nDelta paragraph.";

  beforeAll(async () => {
    const { registerFeatureFlags } =
      await import("@agent-native/core/feature-flags");
    const { CONTENT_FEATURE_FLAGS } =
      await import("../shared/feature-flags.js");
    registerFeatureFlags(CONTENT_FEATURE_FLAGS);
    const { putSetting } = await import("@agent-native/core/settings");
    for (const flag of ["content.live-body-shadow", "content.live-body-writer"])
      await putSetting(`feature-flag:${flag}`, {
        version: 1,
        mode: "rules",
        emails: [ctx.userEmail],
        orgIds: [],
        percentage: 0,
        updatedAt: null,
        updatedBy: null,
      });
  });

  async function switchedPage(content: string) {
    const { id } = await createPage(content);
    const { switchPageToLiveCopy } =
      await import("../server/live-copy/switch.js");
    await expect(switchPageToLiveCopy(id)).resolves.toEqual({
      writePath: "live_copy",
    });
    const doc = (await getDocument.run({ id }, ctx)) as {
      revision: string;
      content: string;
    };
    return { id, revision: doc.revision, content: doc.content };
  }

  function suggestOwnSpelling(
    page: { id: string; revision: string },
    find: string,
    replace: string,
  ) {
    return suggestDocumentEdit.run(
      {
        id: page.id,
        baseRevision: page.revision,
        idempotencyKey: `stored-form-${page.id}-${find}`,
        find,
        replace,
      },
      ctx,
    ) as Promise<{ suggestionId: string }>;
  }

  it("places an agent's spelling of the stored text, and accepting stores the change", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const page = await switchedPage(AGENT_BODY);
        expect(page.content).toBe(canonicalizeNfm(AGENT_BODY));

        const { suggestionId } = await suggestOwnSpelling(
          page,
          "costs $60",
          "costs $75",
        );
        const suggestion = (await getResourceSuggestion.run(
          { id: suggestionId },
          ctx,
        )) as {
          revision: number;
          baseRevision: string;
          metadata?: { sourceFind?: string };
          operations: Array<{ before: { markdown: string } }>;
        };
        expect(suggestion.metadata?.sourceFind).toBe("costs $60");
        expect(suggestion.operations[0]!.before.markdown).toBe(page.content);

        await decideResourceSuggestion.run(
          {
            id: suggestionId,
            decision: "accepted",
            idempotencyKey: `accept-${suggestionId}`,
            observedBase: suggestion.baseRevision,
            observedRevision: suggestion.revision,
          },
          ctx,
        );
        expect(
          ((await getDocument.run({ id: page.id }, ctx)) as { content: string })
            .content,
        ).toBe(canonicalizeNfm(AGENT_BODY.replace("$60", "$75")));
      },
    );
  });

  it("reports a stored-form find that matches more than once as ambiguous", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const page = await switchedPage(
          "Seats cost $60 now and desks cost $60 later.",
        );
        await expect(
          suggestOwnSpelling(page, "cost $60", "cost $75"),
        ).rejects.toThrow(/appears 2 times/);
      },
    );
  });

  async function acceptedBody(page: { id: string }, suggestionId: string) {
    const suggestion = (await getResourceSuggestion.run(
      { id: suggestionId },
      ctx,
    )) as { revision: number; baseRevision: string };
    await decideResourceSuggestion.run(
      {
        id: suggestionId,
        decision: "accepted",
        idempotencyKey: `accept-${suggestionId}`,
        observedBase: suggestion.baseRevision,
        observedRevision: suggestion.revision,
      },
      ctx,
    );
    return (
      (await getDocument.run({ id: page.id }, ctx)) as { content: string }
    ).content;
  }

  it("refuses a spelling that reads as other text in its place", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        // On its own `+ x` is a list item, spelled `- x`; mid-line it is text.
        const page = await switchedPage("Now - x costs $60.");
        await expect(
          suggestOwnSpelling(page, "+ x costs $60", "paid"),
        ).rejects.toMatchObject({ errorCode: "SUGGESTION_FIND_NOT_FOUND" });
      },
    );
  });

  it("reads the replacement in its place on the page", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const page = await switchedPage(AGENT_BODY);
        const { suggestionId } = await suggestOwnSpelling(
          page,
          "costs $60",
          "+ x",
        );
        expect(await acceptedBody(page, suggestionId)).toBe(
          canonicalizeNfm(AGENT_BODY.replace("costs $60", "+ x")),
        );
      },
    );
  });

  it("never starts a match inside an escape", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const page = await switchedPage(AGENT_BODY);
        // `$60 per` is a substring of the stored `\$60 per`.
        const { suggestionId } = await suggestOwnSpelling(
          page,
          "$60 per",
          "free",
        );
        expect(await acceptedBody(page, suggestionId)).toBe(
          canonicalizeNfm(AGENT_BODY.replace("$60 per", "free")),
        );
      },
    );
  });

  it("never ends a match on a backslash that escapes the next character", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const page = await switchedPage(AGENT_BODY);
        await expect(
          suggestOwnSpelling(page, "costs \\", "pays "),
        ).rejects.toMatchObject({ errorCode: "SUGGESTION_FIND_NOT_FOUND" });
      },
    );
  });

  it("refuses to split an escape in a link's destination", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const page = await switchedPage("[a](https://example.com/foo\\(bar)");
        expect(page.content).toContain("foo\\(bar");
        await expect(
          suggestOwnSpelling(page, "(bar", "baz"),
        ).rejects.toMatchObject({ errorCode: "SUGGESTION_FIND_NOT_FOUND" });
      },
    );
  });

  it("is not misled by a private-use character already on the page", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const page = await switchedPage("Cost \\`foo then `\uE000` here.");
        expect(page.content).toContain("\\`foo");
        await expect(
          suggestOwnSpelling(page, "`foo", "bar"),
        ).rejects.toMatchObject({ errorCode: "SUGGESTION_FIND_NOT_FOUND" });
      },
    );
  });

  it("refuses a replacement that changes how a backslash beside it reads", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        // The backtick the edit adds closes the code span early, so the kept
        // backslash at its end would escape the backtick after it.
        const page = await switchedPage("\\\\`text\\` end");
        expect(page.content).toContain("`text\\`");
        await expect(
          suggestOwnSpelling(page, "text", "text`"),
        ).rejects.toMatchObject({ errorCode: "SUGGESTION_FIND_NOT_FOUND" });
      },
    );
  });

  // A backslash at its line's start escapes the block marker after it.
  for (const { name, content, find } of [
    { name: "a heading marker", content: "\\# Heading", find: "# Heading" },
    { name: "a numbered list marker", content: "\\1. item", find: ". item" },
  ])
    it(`refuses to strand the backslash that escapes ${name}`, async () => {
      await runWithRequestContext(
        { userEmail: ctx.userEmail, orgScope: "personal" },
        async () => {
          const page = await switchedPage(content);
          expect(page.content).toContain(content);
          await expect(
            suggestOwnSpelling(page, find, "Changed"),
          ).rejects.toMatchObject({ errorCode: "SUGGESTION_FIND_NOT_FOUND" });
        },
      );
    });

  // After the edit the line can't start a block, so the escape that kept it a
  // paragraph has nothing left to escape, and the stored form drops it.
  for (const { name, content, find, stored } of [
    {
      name: "a list marker",
      content: "\\- item",
      find: " item",
      stored: "-Changed",
    },
    {
      name: "a heading marker the match starts inside",
      content: "\\## Heading",
      find: "# Heading",
      stored: "#Changed",
    },
  ])
    it(`edits the text after ${name} its line escapes`, async () => {
      await runWithRequestContext(
        { userEmail: ctx.userEmail, orgScope: "personal" },
        async () => {
          const page = await switchedPage(content);
          expect(page.content).toContain(content);
          const { suggestionId } = await suggestOwnSpelling(
            page,
            find,
            "Changed",
          );
          expect(await acceptedBody(page, suggestionId)).toBe(stored);
        },
      );
    });

  // Where the parse keeps a backslash as written, it escapes nothing.
  for (const { name, content, find, replace } of [
    {
      name: "inline code",
      content: "Example `\\$60` here.",
      find: "$60",
      replace: "$75",
    },
    {
      name: "a code block",
      content: "Example:\n\n```\nprice \\$60\n```",
      find: "$60",
      replace: "$75",
    },
    {
      name: "inline code it ends",
      content: "Path `C:\\` here.",
      find: "C:\\",
      replace: "D:\\",
    },
    {
      name: "a link's destination",
      content: "[a](https://example.com/\\$foo)",
      find: "$foo",
      replace: "$bar",
    },
    {
      name: "a code block's language",
      content: "```lang\\$foo\ncode\n```",
      find: "$foo",
      replace: "$bar",
    },
    {
      name: "inline code it ends after another backslash",
      content: "Path `C:\\$Recycle.Bin\\` here.",
      find: "C:\\$Recycle.Bin\\",
      replace: "C:\\$Archive.Bin\\",
    },
    {
      name: "a line that also escapes its marker, a price and a backslash",
      content: "\\# Costs \\$60 and a \\\\ b here.",
      find: "here.",
      replace: "there.",
    },
  ])
    it(`edits text beside a backslash in ${name}`, async () => {
      await runWithRequestContext(
        { userEmail: ctx.userEmail, orgScope: "personal" },
        async () => {
          const page = await switchedPage(content);
          expect(page.content).toContain(find);
          const { suggestionId } = await suggestOwnSpelling(
            page,
            find,
            replace,
          );
          expect(await acceptedBody(page, suggestionId)).toBe(
            canonicalizeNfm(page.content.replace(find, replace)),
          );
        },
      );
    });

  it("keeps the exact match on a Page that isn't switched", async () => {
    await runWithRequestContext(
      { userEmail: ctx.userEmail, orgScope: "personal" },
      async () => {
        const { id, revision } = await createPage(canonicalizeNfm(AGENT_BODY));
        await expect(
          suggestOwnSpelling({ id, revision }, "costs $60", "costs $75"),
        ).rejects.toMatchObject({ errorCode: "SUGGESTION_FIND_NOT_FOUND" });
      },
    );
  });
});
