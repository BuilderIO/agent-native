import { ActionContractError, embedApp } from "@agent-native/core";
import type { ActionRunContext } from "@agent-native/core/action";
import {
  defineAction,
  fail,
  isActionContractError,
} from "@agent-native/core/action";
import { getDbExec } from "@agent-native/core/db";
import {
  ensureSuggestionTables,
  getSuggestionByCreationKey,
  suggestionActorKind,
  suggestionActorKindMatchesReceipt,
} from "@agent-native/core/review";
import createResourceSuggestionProposal from "@agent-native/core/review/suggestions/actions/create-resource-suggestion-proposal";
import getResourceSuggestionProposalByCreationKey from "@agent-native/core/review/suggestions/actions/get-resource-suggestion-proposal-by-creation-key";
import { roleSatisfies } from "@agent-native/core/sharing";
import { track } from "@agent-native/core/tracking";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { documentChangeResource } from "../server/lib/document-change-resource.js";
import {
  assertInteractiveHtmlBlocks,
  savePiecesOfCheckedEdit,
} from "../server/lib/interactive-html-blocks.js";
import { isLiveBodyWriterPage } from "../server/lib/live-body-writer.js";
import {
  createWithSavedUnits,
  modelUnits,
} from "../server/lib/suggestion-model-units.js";
import {
  resolveDocumentTextEdits,
  type DocumentTextEdit,
} from "../shared/document-text-edits.js";
import { canonicalizeNfm, nfmToDoc } from "../shared/nfm.js";
import {
  findReplaceSuggestionSummary,
  markdownSuggestionOperation,
  markdownSuggestionOperationsForFindReplace,
  markdownSuggestionOperationSummary,
  wellFormedText,
} from "../shared/suggestion-diff.js";
import {
  contentSuggestionPath,
  contentSuggestionReviewPath,
} from "../shared/suggestion-link.js";
import { resolveDocumentAccess } from "./_document-access.js";
import { assertAgentsMayCommentOnPage } from "./_document-agent-lock.js";
import { documentRevisionToken } from "./_document-edit-mutation.js";

const ANCHOR_CONTEXT_CHARS = 32;

async function answeredComment(
  documentId: string,
  ownerEmail: string,
  commentId: string,
) {
  const onPage = async (rowId: string) => {
    const rows = await getDb()
      .select({
        threadId: schema.documentComments.threadId,
        fieldId: schema.documentComments.fieldId,
        propertyId: schema.documentComments.propertyId,
        resolved: schema.documentComments.resolved,
      })
      .from(schema.documentComments)
      .where(
        and(
          eq(schema.documentComments.id, rowId),
          eq(schema.documentComments.documentId, documentId),
          eq(schema.documentComments.ownerEmail, ownerEmail),
        ),
      )
      .limit(1);
    return rows.shift();
  };
  const comment = await onPage(commentId);
  const root =
    comment && comment.threadId !== commentId
      ? await onPage(comment.threadId)
      : comment;
  if (!root) {
    throw new ActionContractError(
      `Comment "${commentId}" is not on this page. Pass a comment's id from list-comments.`,
      { errorCode: "SUGGESTION_COMMENT_NOT_FOUND", statusCode: 404 },
    );
  }
  if (root.fieldId || root.propertyId) {
    throw new ActionContractError(
      "That comment is on a Property or in another Blocks field tab, and suggest-document-edit suggests on the page body only.",
      { errorCode: "SUGGESTION_COMMENT_NOT_ON_BODY", statusCode: 400 },
    );
  }
  if (root.resolved) {
    throw new ActionContractError(
      "That comment's thread is resolved. Answer an open comment, or leave commentId off.",
      { errorCode: "SUGGESTION_COMMENT_RESOLVED", statusCode: 409 },
    );
  }
  return {
    sourceCommentId: commentId,
    sourceThreadId: root.threadId,
    sourceUrl: `/page/${encodeURIComponent(documentId)}?comment=${encodeURIComponent(root.threadId)}`,
  };
}

function explainedAppendRefusal(
  error: unknown,
  proposalId: string | undefined,
): unknown {
  if (
    !proposalId ||
    !isActionContractError(error) ||
    error.errorCode !== "suggestion_conflict" ||
    error.message !== "Proposal does not match this request"
  )
    return error;
  return new ActionContractError(
    `This edit can't join review ${proposalId}. A review keeps the summary it started with: pass the summary the call that started it returned, unchanged. Only whoever started the review can add to it, from the same account and as the same kind of caller (agent or person), and only on the same page's body. To start a new review instead, leave proposalId out.`,
    {
      errorCode: "SUGGESTION_PROPOSAL_MISMATCH",
      statusCode: 409,
      details: { proposalId },
    },
  );
}

function reviewReceiptMessage(proposalId: string, summary: string): string {
  return `Suggested edit saved in review ${proposalId}. To add another edit to this review, call again with proposalId "${proposalId}" and summary ${JSON.stringify(summary)}, unchanged.`;
}

const SUMMARY_DESCRIPTION =
  "One-line title for the review, shown above its edits; each edit's card names its own change. Left out, Content writes one, and the result returns it as summary. To add an edit to a review with proposalId, pass that review's summary unchanged.";

const suggestDocumentEditSchema = z.object({
  id: z
    .string()
    .optional()
    .describe("Stable ID of the document to suggest an edit for (required)."),
  baseRevision: z
    .string()
    .optional()
    .describe(
      "Opaque revision returned by get-document for the exact body the suggestion is based on.",
    ),
  idempotencyKey: z
    .string()
    .min(1)
    .max(200)
    .optional()
    .describe("Caller-generated stable key for one logical suggested edit."),
  proposalId: z
    .string()
    .min(1)
    .optional()
    .describe(
      "Adds this edit to an earlier edit's review: the proposalId (not the suggestionId) an earlier suggest-document-edit call on this page returned. Pass the summary that call returned too, unchanged.",
    ),
  find: z
    .string()
    .optional()
    .describe(
      "Exact non-empty current text to replace. Must appear exactly once in the page; expand the surrounding text when it is ambiguous.",
    ),
  replace: z
    .string()
    .optional()
    .describe(
      'Replacement Markdown text; omit or pass "" to suggest deleting the matched text.',
    ),
  summary: z.string().max(500).optional().describe(SUMMARY_DESCRIPTION),
  commentId: z
    .string()
    .min(1)
    .optional()
    .describe(
      "The comment this edit answers: its id from list-comments, a thread's first comment or a reply. It must be open and on the page body. The suggestion's card then links to it.",
    ),
});

const externalSuggestDocumentEditSchema = suggestDocumentEditSchema.extend({
  id: z
    .string()
    .min(1)
    .describe("Stable ID of the document to suggest an edit for."),
  baseRevision: z
    .string()
    .min(1)
    .describe(
      "Required. Opaque revision returned by get-document for the exact body the suggestion is based on.",
    ),
  idempotencyKey: z
    .string()
    .min(1)
    .max(200)
    .describe(
      "Required. Caller-generated stable key for one logical suggested edit.",
    ),
  find: z
    .string()
    .min(1)
    .describe(
      "Exact current text to replace. Must appear exactly once in the page; expand the surrounding text when it is ambiguous.",
    ),
  summary: z.string().max(500).optional().describe(SUMMARY_DESCRIPTION),
});

export function buildMarkdownSuggestionOperation(args: {
  content: string;
  find: string;
  replace: string;
  start: number;
}) {
  const { content, find, replace, start } = args;
  const before = content;
  const after = `${content.slice(0, start)}${replace}${content.slice(start + find.length)}`;
  return {
    ordinal: 0,
    kind: "replace_text",
    targetId: "body",
    schemaVersion: 1,
    before: { markdown: before, changedText: find },
    after: { markdown: after, changedText: replace },
    anchor: {
      from: start,
      to: start + find.length,
      prefix: content.slice(Math.max(0, start - ANCHOR_CONTEXT_CHARS), start),
      suffix: content.slice(
        start + find.length,
        start + find.length + ANCHOR_CONTEXT_CHARS,
      ),
    },
  };
}

// Text between edge whitespace, as a stored body would spell it on its own:
// a candidate that resolveOnStoredForm checks in place. An edge newline
// separates blocks, which the stored form spells differently.
function inStoredForm(text: string): string | undefined {
  const core = text.trim();
  if (!core) return text;
  const start = text.indexOf(core);
  const lead = text.slice(0, start);
  const trail = text.slice(start + core.length);
  if (lead.includes("\n") || trail.includes("\n")) return undefined;
  return `${lead}${canonicalizeNfm(core)}${trail}`;
}

/** Characters `text` doesn't use, so the parse shows each only where it's put. */
function unusedCharacters(text: string, count: number) {
  const used = new Set(text.match(/[\uE000-\uF8FF]/g));
  const unused: string[] = [];
  for (let code = 0xe000; code <= 0xf8ff && unused.length < count; code += 1) {
    const character = String.fromCharCode(code);
    if (!used.has(character)) unused.push(character);
  }
  return unused.length === count ? unused : undefined;
}

/** What follows each probe every place the parse shows it, in text or an attribute. */
function shownAfter(value: unknown, after: Map<string, string[]>) {
  if (typeof value === "string")
    for (let index = 0; index < value.length; index += 1)
      after.get(value[index]!)?.push(value[index + 1] ?? "");
  else if (value && typeof value === "object")
    for (const child of Object.values(value)) shownAfter(child, after);
}

/**
 * Reads backslashes as the parse does, parsing each text once. Code keeps a
 * backslash as written, and so do a link's destination, except before a
 * parenthesis, and a code block's language; elsewhere it escapes, and what
 * it escapes at its line's start is a block marker. Only the parse can tell,
 * and it is asked two ways, each blind where the other sees: a character the
 * page doesn't use, put just before the backslash, shows followed by it
 * wherever the parse kept it, but moves it off its line's start; deleting
 * it deletes one shown backslash exactly when it was kept, unless a
 * backslash before it takes over its escape.
 */
function backslashReader() {
  const parsed = new Map<string, string>();
  const parse = (text: string) => {
    let json = parsed.get(text);
    if (json === undefined)
      parsed.set(text, (json = JSON.stringify(nfmToDoc(text))));
    return json;
  };
  /**
   * Whether the parse shows each backslash at `positions`, in order, as
   * written; undefined when the page leaves too few characters to ask with.
   */
  const kept = (text: string, positions: number[]) => {
    const probes = unusedCharacters(text, positions.length);
    if (probes === undefined) return undefined;
    /** What follows each probe asked about, and the parse it shows in. */
    const ask = (asked: number[]) => {
      let probed = "";
      let from = 0;
      for (const index of asked) {
        probed += `${text.slice(from, positions[index])}${probes[index]}`;
        from = positions[index]!;
      }
      const doc = nfmToDoc(`${probed}${text.slice(from)}`);
      const after = new Map(
        asked.map((index) => [probes[index]!, [] as string[]]),
      );
      shownAfter(doc, after);
      return { json: JSON.stringify(doc), after };
    };
    const together = ask(positions.map((_, index) => index));
    // A probe can change how another backslash reads (one between two frees
    // the second to escape a backtick), so asking them all at once counts
    // only when the page, its probes taken out, reads exactly as it did.
    const alone =
      positions.length > 1 &&
      together.json.replace(new RegExp(`[${probes.join("")}]`, "g"), "") !==
        parse(text);
    return positions.map((at, index) => {
      const next = (alone ? ask([index]) : together).after.get(probes[index]!)!;
      if (!next.length || next.some((shown) => shown !== "\\")) return false;
      const shown = parse(text);
      // Each is parsed once, so it isn't kept.
      const without = JSON.stringify(
        nfmToDoc(`${text.slice(0, at)}${text.slice(at + 1)}`),
      );
      let same = 0;
      while (same < without.length && shown[same] === without[same]) same += 1;
      // JSON spells a shown backslash as two.
      return (
        shown.slice(same, same + 2) === "\\\\" &&
        shown.slice(same + 2) === without.slice(same)
      );
    });
  };
  return {
    kept,
    /** Whether the backslashes before `index` escape the character there. */
    escapes(text: string, index: number) {
      let slashes = 0;
      while (text[index - slashes - 1] === "\\") slashes += 1;
      // Taking a kept backslash for an escape only refuses the match.
      return slashes % 2 === 1 && kept(text, [index - 1])?.[0] !== true;
    },
  };
}

/**
 * Where an agent's edit lands on a Page written through its live copy. Its
 * body is stored in canonical form, so the agent's find can be its own
 * spelling of stored text, such as `$60` for the stored `\$60`. A spelling
 * means what it means in its place on the page, not on its own: a range
 * qualifies only when the page with the agent's find put back there still
 * spells the stored page, and the replacement is the canonical form of the
 * page with the agent's replace there. A range never splits an escape.
 */
function resolveOnStoredForm(content: string, edit: DocumentTextEdit) {
  const exact = resolveDocumentTextEdits(content, [edit]);
  if (canonicalizeNfm(content) !== content) return exact;
  const missing = {
    ok: false as const,
    error: { kind: "missing" as const, editIndex: 0, find: edit.find },
  };
  let found = exact;
  if (!exact.ok && exact.error.kind === "missing") {
    const find = inStoredForm(edit.find);
    if (find === undefined || find === edit.find) return exact;
    found = resolveDocumentTextEdits(content, [{ find, replace: "" }]);
    if (!found.ok && found.error.kind === "missing") return exact;
  }
  if (!found.ok) return found;
  const backslashes = backslashReader();
  let { start, end } = found.ranges[0]!;
  if (backslashes.escapes(content, start)) start -= 1;
  if (
    end > start &&
    content[end - 1] === "\\" &&
    backslashes.escapes(content, end)
  )
    return missing;
  const placed = (text: string) =>
    `${content.slice(0, start)}${text}${content.slice(end)}`;
  if (canonicalizeNfm(placed(edit.find)) !== content) return missing;
  // What a backslash escapes can depend on the rest of its line, so each one
  // on the lines the edit touches must still read as it did.
  const replaced = placed(edit.replace);
  const lineStart = content.lastIndexOf("\n", start - 1) + 1;
  const newline = content.indexOf("\n", end);
  const lineEnd = newline === -1 ? content.length : newline;
  const shift = edit.replace.length - (end - start);
  const around: number[] = [];
  for (const [first, last] of [
    [lineStart, start],
    [end, lineEnd],
  ] as const)
    for (let at = first; at < last; at += 1)
      if (content[at] === "\\") around.push(at);
  if (around.length) {
    const before = backslashes.kept(content, around);
    const after = backslashes.kept(
      replaced,
      around.map((at) => (at < start ? at : at + shift)),
    );
    if (
      !before ||
      !after ||
      before.some((read, index) => read !== after[index])
    )
      return missing;
  }
  const after = canonicalizeNfm(replaced);
  // Canonicalizing can respell text next to the replacement, so the range
  // widens to every byte the change touches.
  let prefix = 0;
  while (
    prefix < Math.min(content.length, after.length) &&
    content[prefix] === after[prefix]
  )
    prefix += 1;
  let suffix = 0;
  while (
    suffix < Math.min(content.length, after.length) - prefix &&
    content[content.length - 1 - suffix] === after[after.length - 1 - suffix]
  )
    suffix += 1;
  const from = Math.min(start, prefix);
  const to = Math.max(end, content.length - suffix);
  return {
    ok: true as const,
    content: after,
    ranges: [
      {
        find: content.slice(from, to),
        replace: after.slice(from, after.length - (content.length - to)),
        start: from,
        end: to,
      },
    ],
  };
}

function rejectedFind(
  error:
    | { kind: "missing"; editIndex: number; find: string }
    | { kind: "ambiguous"; editIndex: number; find: string; matches: number }
    | { kind: "overlapping"; editIndexes: [number, number] },
): never {
  if (error.kind === "missing") {
    throw new ActionContractError(
      `The find text does not appear on the page. Read the page with get-document and use its exact current text, including Markdown punctuation.`,
      {
        errorCode: "SUGGESTION_FIND_NOT_FOUND",
        statusCode: 400,
        details: { find: error.find },
      },
    );
  }
  if (error.kind === "ambiguous") {
    throw new ActionContractError(
      `The find text appears ${error.matches} times on the page. Include more surrounding text so it matches exactly once.`,
      {
        errorCode: "SUGGESTION_FIND_AMBIGUOUS",
        statusCode: 400,
        details: { find: error.find, matches: error.matches },
      },
    );
  }
  throw new ActionContractError(
    "A single suggested edit cannot use overlapping text ranges.",
    { errorCode: "SUGGESTION_FIND_OVERLAPPING", statusCode: 400 },
  );
}

export default defineAction({
  description:
    "Propose a reviewable suggested edit (track changes) to a document without changing the page. First call get-document, then pass its baseRevision and a caller-generated idempotencyKey. Content builds the tracked change from find/replace against the page's current text; the page stays unchanged until a reviewer accepts the pending suggestion. When the edit answers a comment, pass its commentId so the suggestion links to it.",
  deferLoading: false,
  mcpTool: true,
  agentInputSchema: externalSuggestDocumentEditSchema,
  schema: suggestDocumentEditSchema,
  http: false,
  changeResource: (input) => documentChangeResource(input.id),
  // MCP Apps hosts embed this link as the inline review card. Every other
  // caller gets a link that forwards to the suggestion on its page.
  link: ({ args, result }) => {
    const suggestion = result as {
      suggestionId?: string;
      suggestionIds?: string[];
    };
    const resourceId =
      args.id ?? (result as { resourceId?: string }).resourceId;
    if (!suggestion.suggestionId || !resourceId) return null;
    return {
      url: contentSuggestionReviewPath(
        resourceId,
        suggestion.suggestionIds ?? [suggestion.suggestionId],
      ),
      label: "Review suggestion",
    };
  },
  mcpApp: {
    resource: embedApp({
      title: "Review suggestion",
      description:
        "Show the suggested edit inline so the user can accept or reject it without leaving the conversation.",
      iframeTitle: "Agent-Native Content",
      openLabel: "Open in Content",
      height: 520,
    }),
  },
  run: async (args, ctx) => {
    const id = args.id;
    if (!id)
      fail("--id is required", { errorCode: "action_invalid_parameters" });
    if (!args.find)
      fail("--find is required", { errorCode: "action_invalid_parameters" });
    if (args.proposalId && !args.summary?.trim()) {
      throw new ActionContractError(
        "Adding an edit to a review needs that review's summary, which the call that started it returned as summary. Pass it unchanged.",
        { errorCode: "SUGGESTION_PROPOSAL_SUMMARY_REQUIRED", statusCode: 400 },
      );
    }
    if (args.find === (args.replace ?? "")) {
      throw new ActionContractError(
        "The proposed replacement does not change the page.",
        {
          errorCode: "SUGGESTION_EDIT_NO_CHANGE",
          statusCode: 400,
        },
      );
    }

    const isExternalCaller =
      ctx?.caller === "tool" ||
      ctx?.caller === "mcp" ||
      ctx?.caller === "webmcp" ||
      ctx?.caller === "a2a";
    if (isExternalCaller && (!args.baseRevision || !args.idempotencyKey)) {
      throw new ActionContractError(
        "External suggested edits require baseRevision and idempotencyKey from get-document.",
        { errorCode: "SUGGESTION_EDIT_PROTOCOL_REQUIRED", statusCode: 400 },
      );
    }

    const access = await resolveDocumentAccess(id);
    if (!access) {
      throw Object.assign(new Error(`Document "${id}" not found`), {
        statusCode: 404,
      });
    }
    if (
      !roleSatisfies(
        access.role as Parameters<typeof roleSatisfies>[0],
        "commenter",
      )
    ) {
      throw new ActionContractError(
        "Commenter access is required to suggest edits on this page.",
        { errorCode: "SUGGESTION_EDIT_ACCESS_REQUIRED", statusCode: 403 },
      );
    }
    const existing = access.resource;
    const content = existing.content ?? "";
    const suggestionContext = {
      ...(ctx as ActionRunContext),
      orgId:
        access.authority?.orgId ?? existing.orgId ?? ctx?.orgId ?? undefined,
    };

    const effectiveSummary = wellFormedText(
      args.summary?.trim() ||
        findReplaceSuggestionSummary(args.find, args.replace ?? ""),
    );
    if (args.idempotencyKey) {
      await ensureSuggestionTables();
      const receipt = await getSuggestionByCreationKey(
        getDbExec(),
        args.idempotencyKey,
      );
      if (receipt) {
        const callerEmail = ctx?.userEmail ?? null;
        const callerKind = suggestionActorKind(ctx);
        const [first] = receipt.suggestion.operations ?? [];
        const before = first?.before as { changedText?: unknown } | undefined;
        const after = first?.after as { changedText?: unknown } | undefined;
        if (
          receipt.suggestion.resourceType !== "document" ||
          receipt.suggestion.resourceId !== id
        ) {
          throw new ActionContractError(
            "This idempotencyKey was already used for a suggestion on a different page; use a fresh key.",
            {
              errorCode: "SUGGESTION_EDIT_PROTOCOL_KEY_MISMATCH",
              statusCode: 409,
            },
          );
        }
        const sameEdit =
          !args.proposalId &&
          receipt.suggestion.adapterKind === "content.document-markdown" &&
          (receipt.suggestion.operations?.length ?? 0) === 1 &&
          first?.targetId === "body" &&
          first?.schemaVersion === 1 &&
          receipt.suggestion.summary === effectiveSummary &&
          first?.kind === "replace_text" &&
          before?.changedText === args.find &&
          after?.changedText === (args.replace ?? "") &&
          (receipt.authorEmail ?? null) === callerEmail &&
          (receipt.suggestion.metadata?.sourceCommentId ?? null) ===
            (args.commentId ?? null) &&
          suggestionActorKindMatchesReceipt(
            receipt.actorKind ?? null,
            callerKind,
            receipt.receiptVersion ?? 1,
          );
        if (!sameEdit) {
          throw new ActionContractError(
            `This idempotencyKey already created suggestion ${receipt.suggestion.id} with a different edit; use a fresh key for a different change.`,
            {
              errorCode: "SUGGESTION_EDIT_PROTOCOL_KEY_MISMATCH",
              statusCode: 409,
              details: { suggestionId: receipt.suggestion.id },
            },
          );
        }
        return {
          suggestionId: receipt.suggestion.id,
          summary: receipt.suggestion.summary,
          status: receipt.suggestion.status,
          revision: receipt.suggestion.revision,
          threadId: receipt.suggestion.threadId,
          url: contentSuggestionPath(id, receipt.suggestion.id),
        };
      }
      const groupedReceipt =
        await getResourceSuggestionProposalByCreationKey.run(
          { idempotencyKey: args.idempotencyKey },
          suggestionContext,
        );
      if (groupedReceipt) {
        const first = groupedReceipt.suggestions[0];
        const sameEdit =
          groupedReceipt.proposal.resourceType === "document" &&
          groupedReceipt.proposal.resourceId === id &&
          groupedReceipt.proposal.adapterKind === "content.document-markdown" &&
          groupedReceipt.proposal.summary === effectiveSummary &&
          groupedReceipt.suggestions.every(
            (suggestion) =>
              (suggestion.metadata?.sourceCommentId ?? null) ===
              (args.commentId ?? null),
          ) &&
          (first?.metadata?.sourceProposalId ?? null) ===
            (args.proposalId ?? null) &&
          (!args.baseRevision || first?.baseRevision === args.baseRevision) &&
          first?.metadata?.sourceFind === args.find &&
          first?.metadata?.sourceReplace === (args.replace ?? "");
        if (!first || !sameEdit) {
          throw new ActionContractError(
            "This idempotencyKey already created a different suggested edit; use a fresh key.",
            {
              errorCode: "SUGGESTION_EDIT_PROTOCOL_KEY_MISMATCH",
              statusCode: 409,
            },
          );
        }
        return {
          suggestionId: first.id,
          suggestionIds: groupedReceipt.suggestions.map((item) => item.id),
          proposalId: groupedReceipt.proposal.id,
          summary: groupedReceipt.proposal.summary,
          message: reviewReceiptMessage(
            groupedReceipt.proposal.id,
            groupedReceipt.proposal.summary,
          ),
          status: first.status,
          revision: first.revision,
          threadId: first.threadId,
          url: contentSuggestionPath(id, first.id),
        };
      }
    }

    // After the receipts, so a retry of a suggestion that landed first replays.
    assertAgentsMayCommentOnPage(existing, ctx);
    const source = args.commentId
      ? await answeredComment(id, existing.ownerEmail, args.commentId)
      : undefined;
    const edit = { find: args.find, replace: args.replace ?? "" };
    const resolved = (await isLiveBodyWriterPage(id))
      ? resolveOnStoredForm(content, edit)
      : resolveDocumentTextEdits(content, [edit]);
    if (!resolved.ok) rejectedFind(resolved.error);
    assertInteractiveHtmlBlocks(ctx, content, resolved.content);
    const range = resolved.ranges[0]!;

    // Where the stored form respells text beside the agent's change, the
    // respelling is part of it: split into its own member, dropping an
    // escape alone can turn the line into another block.
    const operations =
      range.find === edit.find && range.replace === edit.replace
        ? markdownSuggestionOperationsForFindReplace({
            before: content,
            find: range.find,
            replace: range.replace,
            start: range.start,
          })
        : [markdownSuggestionOperation(content, resolved.content)].filter(
            (operation) => operation !== null,
          );
    if (operations.length === 0) {
      throw new ActionContractError(
        "The proposed replacement does not change the page.",
        {
          errorCode: "SUGGESTION_EDIT_NO_CHANGE",
          statusCode: 400,
        },
      );
    }

    const summary = effectiveSummary;
    // Unit labels come from the creation key, so a later call that extends this
    // proposal never joins its units. A retry that reached the receipt above has
    // already returned; one racing the first call keeps the labels it saved.
    const creationKey = args.idempotencyKey ?? crypto.randomUUID();
    const units = await modelUnits({ ownerEmail: ctx?.userEmail, operations });

    const grouped = await createWithSavedUnits({
      labels: units.map((unit) => `${creationKey}:${unit}`),
      idempotencyKey: creationKey,
      ctx: suggestionContext,
      create: (labels) =>
        savePiecesOfCheckedEdit(() =>
          createResourceSuggestionProposal.run(
            {
              resourceType: "document",
              resourceId: id,
              adapterKind: "content.document-markdown",
              baseRevision:
                args.baseRevision ||
                documentRevisionToken(existing.bodyRevision, content),
              summary,
              proposalId: args.proposalId,
              idempotencyKey: creationKey,
              suggestions: operations.map((operation, index) => {
                const unit =
                  operations.length > 1
                    ? { reviewUnit: labels[index] }
                    : undefined;
                return {
                  summary: markdownSuggestionOperationSummary(operation),
                  operations: [{ ...operation, ordinal: 0 }],
                  metadata:
                    index === 0
                      ? {
                          sourceFind: args.find,
                          sourceReplace: args.replace ?? "",
                          sourceProposalId: args.proposalId ?? null,
                          ...source,
                          ...unit,
                        }
                      : source || unit
                        ? { ...source, ...unit }
                        : undefined,
                };
              }),
            },
            suggestionContext,
          ),
        ),
    }).catch((error: unknown) => {
      throw explainedAppendRefusal(error, args.proposalId);
    });
    const first = grouped.suggestions[0]!;

    if (isExternalCaller) {
      track(
        "ai_refine_used",
        {
          app_name: "content",
          template_name: "content",
          output_id: id,
          output_type: "document",
          edit_count: operations.length,
          refine_type: "suggested_edit",
        },
        ctx,
      );
    }

    return {
      suggestionId: first.id,
      suggestionIds: grouped.suggestions.map((item) => item.id),
      proposalId: grouped.proposal.id,
      summary: grouped.proposal.summary,
      message: reviewReceiptMessage(
        grouped.proposal.id,
        grouped.proposal.summary,
      ),
      status: first.status,
      revision: first.revision,
      threadId: first.threadId,
      url: contentSuggestionPath(id, first.id),
    };
  },
});
