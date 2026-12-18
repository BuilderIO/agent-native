import { z } from "zod";

import { defineAction, fail, isOutsideAgentCall } from "../../action.js";
import { getDbExec, type DbExec } from "../../db/client.js";
import { notifyReviewComment } from "../notifications.js";
import {
  assertReviewableResourceAccess,
  REVIEW_SUGGESTION_ANCHOR_KIND,
  reviewSuggestionAuthorRole,
} from "../registry.js";
import {
  ensureReviewTables,
  insertReviewCommentWithClient,
  resolveReviewThreadWithClient,
} from "../store.js";
import type { ReviewResourceContext } from "../types.js";
import {
  suggestionActorKind,
  suggestionActorKindMatchesReceipt,
  suggestionAuthorClient,
  suggestionAuthorSource,
} from "./actor-kind.js";
import { getSuggestionAdapter } from "./registry.js";
import {
  getSuggestion,
  getSuggestions,
  ensureSuggestionTables,
  insertSuggestion,
  listSuggestions,
  recordDecision,
  getDecision,
  getSuggestionByCreationKey,
  recordSuggestionCreation,
  updateSuggestionStatus,
  reopenAcceptedSuggestion,
  getSuggestionAmendment,
  amendSuggestion,
  deleteUnclaimedSuggestion,
  type SuggestionCreationReceipt,
  getSuggestionProposal,
  insertSuggestionProposal,
  getProposalCreation,
  recordProposalCreation,
  getProposalDecision,
  recordProposalDecision,
} from "./store.js";
import type {
  ResourceSuggestion,
  SuggestionDecisionRunOptions,
} from "./types.js";

const base = { resourceType: z.string().min(1), resourceId: z.string().min(1) };
// Sent by an editor that shows the resource live, so an accept lands where
// the reviewer saw it while others keep typing. Agents leave it out.
const suggestionPlacement = z
  .record(z.string(), z.unknown())
  .optional()
  .describe(
    "Set by the resource's editor to say where it showed the suggestion. Leave it out.",
  );
const operation = z.object({
  ordinal: z.number().int().nonnegative(),
  kind: z.string().min(1),
  targetId: z.string().nullable().optional(),
  before: z.unknown().optional(),
  after: z.unknown().optional(),
  anchor: z.unknown().optional(),
  dependencies: z.unknown().optional(),
  schemaVersion: z.number().int().positive(),
});

function stableJson(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableJson(item) ?? "null").join(",")}]`;
  }
  return `{${Object.entries(value as Record<string, unknown>)
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .flatMap(([key, item]) => {
      const encoded = stableJson(item);
      return encoded === undefined ? [] : [`${JSON.stringify(key)}:${encoded}`];
    })
    .join(",")}}`;
}

async function creationRequestHash(args: {
  resourceType: string;
  resourceId: string;
  adapterKind: string;
  baseRevision: string;
  summary: string;
  operations: unknown[];
  metadata?: Record<string, unknown>;
  supersedes?: string[];
}): Promise<string> {
  const request = stableJson({
    resourceType: args.resourceType,
    resourceId: args.resourceId,
    adapterKind: args.adapterKind,
    baseRevision: args.baseRevision,
    summary: args.summary,
    operations: args.operations,
    metadata: args.metadata ?? null,
    // Absent for callers that never supersede, so their receipts still match.
    supersedes: args.supersedes,
  })!;
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(request),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function assertCreationReplay(
  receipt: SuggestionCreationReceipt,
  requestHash: string,
  authorEmail: string | null,
  actorKind: ResourceSuggestion["actorKind"],
): ResourceSuggestion {
  const actorKindMatches = suggestionActorKindMatchesReceipt(
    receipt.actorKind,
    actorKind,
    receipt.receiptVersion,
  );
  if (
    receipt.requestHash !== requestHash ||
    receipt.authorEmail !== authorEmail ||
    !actorKindMatches
  ) {
    throw new Error(
      "Idempotency key was already used for a different suggestion",
    );
  }
  return receipt.suggestion;
}

// One revised proposal can replace every edit of the one before it.
const MAX_SUPERSEDED = 100;

async function supersedeSuggestions(
  tx: DbExec,
  args: {
    resourceType: string;
    resourceId: string;
    idempotencyKey: string;
    supersedes?: string[];
  },
  authorEmail: string | null,
  replacementId: string,
) {
  for (const supersededId of new Set(args.supersedes ?? [])) {
    const prior = await getSuggestion(supersededId, tx);
    if (
      !prior ||
      prior.resourceType !== args.resourceType ||
      prior.resourceId !== args.resourceId
    ) {
      fail("A superseded suggestion was not found on this resource", {
        statusCode: 404,
        errorCode: "not_found",
      });
    }
    if (!authorEmail || prior.authorEmail !== authorEmail) {
      fail("Only the author can supersede this suggestion", {
        statusCode: 403,
        errorCode: "forbidden",
      });
    }
    if (prior.status !== "pending") continue;
    const claimed = await updateSuggestionStatus(
      tx,
      prior.id,
      "superseded",
      prior.revision,
    );
    if (!claimed) {
      const latest = await getSuggestion(prior.id, tx);
      // A reviewer decided it first; only pending proposals are replaced.
      if (latest && latest.status !== "pending") continue;
      fail("The superseded suggestion changed; refresh and try again", {
        statusCode: 409,
        errorCode: "suggestion_conflict",
      });
    }
    await recordDecision(tx, {
      suggestionId: prior.id,
      idempotencyKey: `${args.idempotencyKey}:supersedes:${prior.id}`,
      reviewer: authorEmail,
      decision: "superseded",
      observedBase: prior.baseRevision,
      outcome: "superseded",
      detail: replacementId,
    });
    await resolveReviewThreadWithClient(
      tx,
      prior.threadId,
      authorEmail,
      { resourceType: prior.resourceType, resourceId: prior.resourceId },
      "superseded",
    );
  }
}

// So a suggestion's change event reaches everyone who can read the resource,
// not only the actor: their open page shows it without a reload.
function suggestionChangeResource(
  suggestion: ResourceSuggestion | null | undefined,
) {
  return suggestion
    ? {
        resourceType: suggestion.resourceType,
        resourceId: suggestion.resourceId,
      }
    : null;
}

// A failed call reaches changeResource with no result, whatever its type says.
function decisionChangeResource(
  result:
    | { suggestion?: ResourceSuggestion; suggestions?: ResourceSuggestion[] }
    | undefined,
) {
  return suggestionChangeResource(
    result?.suggestion ?? result?.suggestions?.[0],
  );
}

export const createResourceSuggestion = defineAction({
  description:
    "Create a typed pending suggestion without changing the canonical resource. Pass supersedes to replace your own earlier pending suggestions on the same resource in the same step.",
  schema: z.object({
    ...base,
    adapterKind: z.string().min(1),
    baseRevision: z.string().min(1),
    summary: z.string().trim().min(1).max(500),
    idempotencyKey: z.string().min(1).max(200),
    operations: z.array(operation).min(1),
    metadata: z.record(z.string(), z.unknown()).optional(),
    supersedes: z
      .array(z.string().min(1))
      .max(MAX_SUPERSEDED)
      .optional()
      .describe(
        "IDs of your own earlier suggestions on this resource that this one replaces. Pending ones become superseded atomically with this creation; already decided ones are left as they are.",
      ),
  }),
  link: ({ args, result }) => {
    const suggestion = result as ResourceSuggestion;
    const url = getSuggestionAdapter(args.adapterKind)?.buildUrl?.(
      args.resourceId,
      suggestion.id,
    );
    return url ? { url, label: "Open suggestion" } : null;
  },
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: true,
    idempotentHint: true,
  },
  changeResource: ({ resourceType, resourceId }) => ({
    resourceType,
    resourceId,
  }),
  mcpTool: "search",
  run: async (args, ctx) => {
    const access = await assertReviewableResourceAccess(
      args.resourceType,
      args.resourceId,
      ctx as any,
      reviewSuggestionAuthorRole(args.resourceType),
    );
    const adapter = getSuggestionAdapter(args.adapterKind);
    if (!adapter) throw new Error("Suggestion adapter not registered");
    const actorKind = suggestionActorKind(ctx);
    const authorEmail = (ctx as any)?.userEmail ?? null;
    const requestHash = await creationRequestHash(args);
    const db = getDbExec();
    await ensureSuggestionTables();
    await ensureReviewTables();
    if (!db.transaction)
      throw new Error(
        "Suggestion creation requires an atomic database transaction",
      );
    const result = await db.transaction(async (tx) => {
      const prior = await getSuggestionByCreationKey(tx, args.idempotencyKey);
      if (prior) {
        return {
          suggestion: assertCreationReplay(
            prior,
            requestHash,
            authorEmail,
            actorKind,
          ),
          threadComment: null,
        };
      }
      const operations =
        (await adapter.validateProposal({
          ...args,
          ctx: {
            ...(ctx as any),
            suggestionAccess: access,
            transaction: tx,
          },
        })) ?? args.operations;
      const created = await insertSuggestion(
        {
          resourceType: args.resourceType,
          resourceId: args.resourceId,
          adapterKind: adapter.kind,
          adapterVersion: adapter.version,
          threadId: `suggestion-thread-${globalThis.crypto.randomUUID()}`,
          authorEmail,
          actorKind,
          authorSource: suggestionAuthorSource(ctx),
          authorClient: suggestionAuthorClient(ctx),
          baseRevision: args.baseRevision,
          status: "pending",
          summary: args.summary,
          ownerEmail: access.ownerEmail ?? null,
          orgId: access.orgId ?? null,
          visibility: access.visibility ?? "private",
          metadata: args.metadata ?? null,
          operations,
        },
        tx,
      );
      const receipt = await recordSuggestionCreation(
        tx,
        args.idempotencyKey,
        created,
        authorEmail,
        actorKind,
        requestHash,
      );
      if (receipt.suggestion.id !== created.id) {
        await deleteUnclaimedSuggestion(tx, created.id);
        return {
          suggestion: assertCreationReplay(
            receipt,
            requestHash,
            authorEmail,
            actorKind,
          ),
          threadComment: null,
        };
      }
      await supersedeSuggestions(tx, args, authorEmail, created.id);
      const threadComment = await insertReviewCommentWithClient(
        {
          resourceType: created.resourceType,
          resourceId: created.resourceId,
          threadId: created.threadId,
          targetId: created.id,
          kind: "correction",
          anchor: created.operations.map((item) => item.anchor ?? null),
          anchorKind: REVIEW_SUGGESTION_ANCHOR_KIND,
          body: created.summary,
          authorEmail: created.authorEmail,
          createdBy: actorKind,
          resolutionTarget: "human",
          ownerEmail: created.ownerEmail,
          orgId: created.orgId,
          visibility: created.visibility,
          metadata: { suggestionId: created.id },
        },
        tx,
      );
      return { suggestion: created, threadComment };
    });
    if (result.threadComment) await notifyReviewComment(result.threadComment);
    return result.suggestion;
  },
  audit: {
    target: (args, result) => {
      const suggestion = result as {
        ownerEmail?: string | null;
        orgId?: string | null;
        visibility?: "private" | "org" | "public";
      };
      return {
        type: args.resourceType,
        id: args.resourceId,
        ownerEmail: suggestion.ownerEmail,
        orgId: suggestion.orgId,
        visibility: suggestion.visibility,
      };
    },
  },
});

export const updateResourceSuggestion = defineAction({
  description:
    "Amend your pending suggestion while preserving its discussion and history; returns the updated suggestion and revision.",
  schema: z.object({
    id: z.string().min(1).describe("The existing pending suggestion to amend."),
    observedRevision: z
      .number()
      .int()
      .positive()
      .describe(
        "The suggestion revision you read; refresh after a conflict before editing again.",
      ),
    idempotencyKey: z
      .string()
      .min(1)
      .max(200)
      .describe(
        "Reuse this key only for an exact retry of this amendment; use a new key for new edits.",
      ),
    operations: z
      .array(operation)
      .min(1)
      .describe(
        "Replacement proposal operations against the suggestion's existing canonical basis, or against baseRevision when it is given.",
      ),
    baseRevision: z
      .string()
      .min(1)
      .optional()
      .describe(
        "The resource revision the operations were written against, when it is newer than the suggestion's own; the amendment moves the suggestion onto it. Omission keeps the suggestion's basis.",
      ),
    summary: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .optional()
      .describe(
        "Optional replacement summary; omission preserves the existing summary.",
      ),
  }),
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
    idempotentHint: true,
  },
  mcpTool: "search",
  run: async (args, ctx) => {
    const initial = await getSuggestion(args.id);
    if (!initial)
      fail("Suggestion not found", { statusCode: 404, errorCode: "not_found" });
    await assertReviewableResourceAccess(
      initial.resourceType,
      initial.resourceId,
      ctx as any,
      reviewSuggestionAuthorRole(initial.resourceType),
    );
    const author = (ctx as any)?.userEmail;
    if (!author || author !== initial.authorEmail) {
      fail("Only the author can amend this suggestion", {
        statusCode: 403,
        errorCode: "forbidden",
      });
    }
    const db = getDbExec();
    if (!db.transaction)
      throw new Error(
        "Suggestion amendments require an atomic database transaction",
      );
    const request = JSON.stringify({
      id: args.id,
      observedRevision: args.observedRevision,
      operations: args.operations,
      summary: args.summary ?? null,
      baseRevision: args.baseRevision,
    });
    return db.transaction(async (tx) => {
      const current = await getSuggestion(args.id, tx);
      if (!current)
        fail("Suggestion not found", {
          statusCode: 404,
          errorCode: "not_found",
        });
      const access = await assertReviewableResourceAccess(
        current.resourceType,
        current.resourceId,
        { ...(ctx as any), transaction: tx },
        reviewSuggestionAuthorRole(current.resourceType),
      );
      if (current.authorEmail !== author)
        fail("Only the author can amend this suggestion", {
          statusCode: 403,
          errorCode: "forbidden",
        });
      const prior = await getSuggestionAmendment(tx, args.idempotencyKey);
      if (prior) {
        if (prior.suggestionId !== current.id || prior.request !== request) {
          fail("Idempotency key was already used for a different amendment", {
            statusCode: 409,
            errorCode: "idempotency_conflict",
          });
        }
        return prior.suggestion;
      }
      if (
        current.status !== "pending" ||
        current.revision !== args.observedRevision
      ) {
        fail("The suggestion changed; refresh before editing", {
          statusCode: 409,
          errorCode: "suggestion_conflict",
        });
      }
      const targets = new Set(
        current.operations.map((operation) => operation.targetId ?? null),
      );
      if (
        args.operations.some(
          (operation) => !targets.has(operation.targetId ?? null),
        )
      )
        fail("An amendment must edit what the suggestion edits", {
          statusCode: 422,
          errorCode: "suggestion_invalid",
        });
      const adapter = getSuggestionAdapter(current.adapterKind);
      if (!adapter || adapter.version !== current.adapterVersion)
        throw new Error("Suggestion adapter version is unavailable");
      const baseRevision = args.baseRevision ?? current.baseRevision;
      const operations =
        (await adapter.validateProposal({
          resourceType: current.resourceType,
          resourceId: current.resourceId,
          baseRevision,
          operations: args.operations,
          ctx: { ...(ctx as any), transaction: tx, suggestionAccess: access },
        })) ?? args.operations;
      const updated = await amendSuggestion(
        tx,
        current,
        operations,
        args.summary ?? current.summary,
        args.idempotencyKey,
        request,
        baseRevision,
      );
      if (!updated)
        fail("The suggestion changed; refresh before editing", {
          statusCode: 409,
          errorCode: "suggestion_conflict",
        });
      return updated;
    });
  },
  audit: {
    target: (_args, result) => {
      const suggestion = result as ResourceSuggestion;
      return {
        type: suggestion.resourceType,
        id: suggestion.resourceId,
        ownerEmail: suggestion.ownerEmail,
        orgId: suggestion.orgId,
        visibility: suggestion.visibility,
      };
    },
  },
  changeResource: (_input, result) => suggestionChangeResource(result),
});

export const listResourceSuggestions = defineAction({
  description: "List typed suggestions for a resource.",
  schema: z.object({
    ...base,
    statuses: z
      .array(
        z.enum([
          "pending",
          "accepted",
          "rejected",
          "stale",
          "superseded",
          "withdrawn",
        ]),
      )
      .optional(),
  }),
  http: { method: "GET" },
  readOnly: true,
  parallelSafe: true,
  mcpTool: "search",
  run: async (args, ctx) => {
    await assertReviewableResourceAccess(
      args.resourceType,
      args.resourceId,
      ctx as any,
      "viewer",
    );
    return {
      suggestions: await listSuggestions(
        args.resourceType,
        args.resourceId,
        args.statuses,
      ),
    };
  },
});
export const getResourceSuggestion = defineAction({
  description: "Get one typed suggestion and its operations.",
  schema: z.object({ id: z.string().min(1) }),
  readOnly: true,
  link: ({ result }) => {
    const suggestion = result as ResourceSuggestion | null;
    if (!suggestion) return null;
    const url = getSuggestionAdapter(suggestion.adapterKind)?.buildUrl?.(
      suggestion.resourceId,
      suggestion.id,
    );
    return url ? { url, label: "Open suggestion" } : null;
  },
  mcpTool: "search",
  run: async (args, ctx) => {
    const suggestion = await getSuggestion(args.id);
    if (!suggestion) throw new Error("Suggestion not found");
    await assertReviewableResourceAccess(
      suggestion.resourceType,
      suggestion.resourceId,
      ctx as any,
      "viewer",
    );
    return suggestion;
  },
});

function decisionAccessRole(
  suggestion: Pick<ResourceSuggestion, "authorEmail" | "resourceType">,
  decision: "accepted" | "rejected" | "withdrawn",
  ctx: unknown,
) {
  if (decision !== "withdrawn") return "editor";
  const author = (ctx as any)?.userEmail;
  if (!author || author !== suggestion.authorEmail) {
    fail("Only the author can withdraw this suggestion", {
      statusCode: 403,
      errorCode: "forbidden",
    });
  }
  return reviewSuggestionAuthorRole(suggestion.resourceType);
}

export const decideResourceSuggestion = defineAction({
  description:
    "Accept or reject a pending suggestion atomically, which needs edit access. An accept that can no longer be placed on the current resource fails with 409 `suggestion_stale`, changes nothing, and leaves the suggestion pending. Its author may instead withdraw it with comment access; a withdrawn suggestion was never reviewed and leaves the resource unchanged.",
  schema: z.object({
    id: z.string().min(1),
    decision: z.enum(["accepted", "rejected", "withdrawn"]),
    idempotencyKey: z.string().min(1),
    observedBase: z.string().min(1),
    observedRevision: z.number().int().positive().optional(),
    placement: suggestionPlacement,
  }),
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
    idempotentHint: true,
  },
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async (args, ctx) => {
    const suggestion = await getSuggestion(args.id);
    if (!suggestion) throw new Error("Suggestion not found");
    const access = await assertReviewableResourceAccess(
      suggestion.resourceType,
      suggestion.resourceId,
      ctx as any,
      decisionAccessRole(suggestion, args.decision, ctx),
    );
    const db = getDbExec();
    if (!db.transaction)
      throw new Error(
        "Suggestion decisions require an atomic database transaction",
      );
    const adapter = getSuggestionAdapter(suggestion.adapterKind);
    if (!adapter || adapter.version !== suggestion.adapterVersion)
      throw new Error("Suggestion adapter version is unavailable");
    const reviewer = (ctx as any)?.userEmail ?? null;
    const observedRevision = args.observedRevision ?? 1;
    const replayDecision = async (tx: DbExec) => {
      const decision = await getDecision(tx, args.idempotencyKey);
      const latest = await getSuggestion(args.id, tx);
      if (
        !decision ||
        !latest ||
        decision.suggestionId !== args.id ||
        decision.reviewer !== reviewer ||
        decision.decision !== args.decision ||
        decision.observedBase !== args.observedBase ||
        latest.revision !== observedRevision
      ) {
        fail("The suggestion changed; refresh before deciding", {
          statusCode: 409,
          errorCode: "suggestion_conflict",
        });
      }
      return { suggestion: latest, decision };
    };
    const decideIn = async (tx: DbExec, coordination: unknown) => {
      const current = await getSuggestion(args.id, tx);
      if (!current) throw new Error("Suggestion not found");
      const decisionAccess = await assertReviewableResourceAccess(
        current.resourceType,
        current.resourceId,
        { ...(ctx as any), transaction: tx },
        decisionAccessRole(current, args.decision, ctx),
      );
      if (current.status !== "pending") {
        return replayDecision(tx);
      }
      const currentAdapter = getSuggestionAdapter(current.adapterKind);
      if (observedRevision !== current.revision) {
        fail("The suggestion changed; refresh before deciding", {
          statusCode: 409,
          errorCode: "suggestion_conflict",
        });
      }
      if (!currentAdapter || currentAdapter.version !== current.adapterVersion)
        throw new Error("Suggestion adapter version is unavailable");
      // Withdrawing never applies the suggestion, so a base that moved on
      // since the author last saw it is no conflict.
      if (
        args.decision !== "withdrawn" &&
        current.baseRevision !== args.observedBase
      ) {
        fail("The suggestion changed; refresh before deciding", {
          statusCode: 409,
          errorCode: "suggestion_conflict",
        });
      }
      const claimed = await updateSuggestionStatus(
        tx,
        current.id,
        args.decision,
        current.revision,
      );
      if (!claimed) return replayDecision(tx);
      const prior = await recordDecision(tx, {
        suggestionId: current.id,
        idempotencyKey: args.idempotencyKey,
        reviewer: (ctx as any)?.userEmail ?? null,
        decision: args.decision,
        observedBase: args.observedBase,
        outcome: args.decision,
        detail: null,
      });
      if (prior.duplicate)
        fail("The suggestion changed; refresh before deciding", {
          statusCode: 409,
          errorCode: "suggestion_conflict",
        });
      if (args.decision === "accepted") {
        try {
          await currentAdapter.apply({
            resourceType: current.resourceType,
            resourceId: current.resourceId,
            suggestion: current,
            operations: current.operations,
            access: decisionAccess,
            ctx: {
              ...(ctx as any),
              suggestionAccess: decisionAccess,
              transaction: tx,
            },
            transaction: tx,
            coordination,
            placement: args.placement,
          });
        } catch (error) {
          // Failing inside the transaction also rolls back the claim and
          // decision above, so the suggestion stays pending and reviewable.
          if (error instanceof Error && error.name === "SuggestionStaleError")
            fail(error.message, {
              statusCode: 409,
              errorCode: "suggestion_stale",
            });
          throw error;
        }
      }
      await resolveReviewThreadWithClient(
        tx,
        current.threadId,
        (ctx as ReviewResourceContext | undefined)?.userEmail ?? null,
        {
          resourceType: current.resourceType,
          resourceId: current.resourceId,
        },
        args.decision,
      );
      const decided = await getSuggestion(current.id, tx);
      if (!decided) throw new Error("Decided suggestion disappeared");
      return { suggestion: decided, decision: prior.record };
    };
    const decide = (
      coordination?: unknown,
      options: SuggestionDecisionRunOptions = {},
    ) =>
      options.transaction
        ? decideIn(options.transaction as DbExec, coordination)
        : db.transaction!((tx) => decideIn(tx, coordination));
    if (args.decision === "accepted" && adapter.coordinateDecision) {
      return adapter.coordinateDecision(
        {
          resourceType: suggestion.resourceType,
          resourceId: suggestion.resourceId,
          suggestion,
          operations: suggestion.operations,
          decision: args.decision,
          access,
          ctx: { ...(ctx as any), suggestionAccess: access },
        },
        decide,
      );
    }
    return decide();
  },
  audit: {
    target: (_args, result) => {
      const suggestion = (result as { suggestion?: ResourceSuggestion })
        .suggestion;
      return suggestion
        ? {
            type: suggestion.resourceType,
            id: suggestion.resourceId,
            ownerEmail: suggestion.ownerEmail,
            orgId: suggestion.orgId,
            visibility: suggestion.visibility,
          }
        : undefined;
    },
  },
  changeResource: (_input, result) => decisionChangeResource(result),
});

function failReopenUnavailable(): never {
  fail("This suggestion's accept can't be undone", {
    statusCode: 409,
    errorCode: "suggestion_reopen_unavailable",
  });
}

// guard:allow-no-output-schema — returns the same suggestion and decision records as decide-resource-suggestion, which declares no output schema
export const reopenResourceSuggestion = defineAction({
  description:
    "Undo accepting a suggestion, which needs edit access: put back the words it replaced and make it pending again as its next revision, with its comment thread open. Fails with 409 `suggestion_stale`, changing nothing, when those words have been edited since the accept, with 409 `suggestion_reopen_unavailable` when the suggestion's kind of edit can't be undone, and with 409 `suggestion_not_accepted` when it isn't accepted, or was accepted again at a revision other than `observedRevision`.",
  schema: z.object({
    id: z.string().min(1),
    observedRevision: z
      .number()
      .int()
      .positive()
      .optional()
      .describe(
        "The revision you saw accepted; when the suggestion has been reopened or accepted again since, the reopen fails with 409 `suggestion_not_accepted`",
      ),
    idempotencyKey: z
      .string()
      .min(1)
      .max(200)
      .describe(
        "Caller-generated key; a retry with the same key returns the first reopen instead of reopening again",
      ),
  }),
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
    idempotentHint: true,
  },
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async (args, ctx) => {
    const actionCtx = ctx as ReviewResourceContext | undefined;
    const suggestion = await getSuggestion(args.id);
    if (!suggestion) throw new Error("Suggestion not found");
    const access = await assertReviewableResourceAccess(
      suggestion.resourceType,
      suggestion.resourceId,
      actionCtx,
      "editor",
    );
    const db = getDbExec();
    const transaction = db.transaction?.bind(db);
    if (!transaction)
      throw new Error(
        "Suggestion decisions require an atomic database transaction",
      );
    const adapter = getSuggestionAdapter(suggestion.adapterKind);
    if (!adapter || adapter.version !== suggestion.adapterVersion)
      throw new Error("Suggestion adapter version is unavailable");
    const reviewer = actionCtx?.userEmail ?? null;
    const reopening = (current: ResourceSuggestion) => {
      const operations = adapter.reopenOperations?.({
        resourceType: current.resourceType,
        resourceId: current.resourceId,
        suggestion: current,
      });
      if (!operations?.length) failReopenUnavailable();
      return { suggestion: { ...current, operations }, operations };
    };
    const replayReopen = async (tx: DbExec) => {
      const decision = await getDecision(tx, args.idempotencyKey);
      const latest = await getSuggestion(args.id, tx);
      if (
        !decision ||
        !latest ||
        decision.suggestionId !== args.id ||
        decision.reviewer !== reviewer ||
        decision.decision !== "reopened"
      ) {
        fail("Idempotency key was already used for a different decision", {
          statusCode: 409,
          errorCode: "idempotency_conflict",
        });
      }
      return { suggestion: latest, decision };
    };
    const reopenIn = async (tx: DbExec, coordination: unknown) => {
      const current = await getSuggestion(args.id, tx);
      if (!current) throw new Error("Suggestion not found");
      const reopenAccess = await assertReviewableResourceAccess(
        current.resourceType,
        current.resourceId,
        { ...actionCtx, transaction: tx },
        "editor",
      );
      if (await getDecision(tx, args.idempotencyKey)) return replayReopen(tx);
      if (current.status !== "accepted")
        fail("Only an accepted suggestion can be reopened", {
          statusCode: 409,
          errorCode: "suggestion_not_accepted",
        });
      if (
        args.observedRevision !== undefined &&
        current.revision !== args.observedRevision
      )
        fail(
          "The suggestion was decided again since; refresh before reopening",
          {
            statusCode: 409,
            errorCode: "suggestion_not_accepted",
          },
        );
      const currentAdapter = getSuggestionAdapter(current.adapterKind);
      if (!currentAdapter || currentAdapter.version !== current.adapterVersion)
        throw new Error("Suggestion adapter version is unavailable");
      const reopened = reopening(current);
      if (!(await reopenAcceptedSuggestion(tx, current.id, current.revision))) {
        if (await getDecision(tx, args.idempotencyKey)) return replayReopen(tx);
        fail("The suggestion changed; refresh before reopening", {
          statusCode: 409,
          errorCode: "suggestion_conflict",
        });
      }
      const record = await recordDecision(tx, {
        suggestionId: current.id,
        idempotencyKey: args.idempotencyKey,
        reviewer,
        decision: "reopened",
        observedBase: current.baseRevision,
        outcome: "reopened",
        detail: null,
      });
      try {
        await currentAdapter.apply({
          resourceType: current.resourceType,
          resourceId: current.resourceId,
          suggestion: reopened.suggestion,
          operations: reopened.operations,
          access: reopenAccess,
          ctx: {
            ...actionCtx,
            suggestionAccess: reopenAccess,
            transaction: tx,
          },
          transaction: tx,
          coordination,
          reopening: true,
        });
      } catch (error) {
        if (error instanceof Error && error.name === "SuggestionStaleError")
          fail(
            "The words this suggestion changed have been edited since it was accepted, so it wasn't reopened.",
            { statusCode: 409, errorCode: "suggestion_stale" },
          );
        throw error;
      }
      await resolveReviewThreadWithClient(
        tx,
        current.threadId,
        reviewer,
        {
          resourceType: current.resourceType,
          resourceId: current.resourceId,
        },
        undefined,
        "open",
      );
      const latest = await getSuggestion(current.id, tx);
      if (!latest) throw new Error("Reopened suggestion disappeared");
      return { suggestion: latest, decision: record.record };
    };
    const reopen = (
      coordination?: unknown,
      options: SuggestionDecisionRunOptions = {},
    ) =>
      options.transaction
        ? reopenIn(options.transaction as DbExec, coordination)
        : transaction((tx) => reopenIn(tx, coordination));
    if (suggestion.status !== "accepted" || !adapter.coordinateDecision)
      return reopen();
    const reopened = reopening(suggestion);
    return adapter.coordinateDecision(
      {
        resourceType: suggestion.resourceType,
        resourceId: suggestion.resourceId,
        suggestion: reopened.suggestion,
        operations: reopened.operations,
        decision: "accepted",
        reopening: true,
        access,
        ctx: { ...actionCtx, suggestionAccess: access },
      },
      reopen,
    );
  },
  audit: {
    target: (_args, result) => {
      const suggestion = (result as { suggestion?: ResourceSuggestion })
        .suggestion;
      return suggestion
        ? {
            type: suggestion.resourceType,
            id: suggestion.resourceId,
            ownerEmail: suggestion.ownerEmail,
            orgId: suggestion.orgId,
            visibility: suggestion.visibility,
          }
        : undefined;
    },
  },
  changeResource: (_input, result) => decisionChangeResource(result),
});

const proposalCreationSchema = z.object({
  ...base,
  adapterKind: z.string().min(1),
  baseRevision: z.string().min(1),
  summary: z.string().trim().min(1).max(500),
  proposalId: z.string().min(1).optional(),
  idempotencyKey: z.string().min(1).max(200),
  suggestions: z
    .array(
      z.object({
        summary: z.string().trim().min(1).max(500),
        operations: z.array(operation).length(1),
        metadata: z.record(z.string(), z.unknown()).optional(),
      }),
    )
    .min(1),
  supersedes: z
    .array(z.string().min(1))
    .max(MAX_SUPERSEDED)
    .optional()
    .describe(
      "IDs of your own earlier suggestions on this resource that this proposal replaces. Pending ones become superseded atomically with this creation; already decided ones are left as they are.",
    ),
});

export const getResourceSuggestionProposalByCreationKey = defineAction({
  description:
    "Find an earlier proposal creation by its idempotency key before recomputing an edit.",
  schema: z.object({ idempotencyKey: z.string().min(1).max(200) }),
  readOnly: true,
  mcpTool: "search",
  run: async (args, ctx) => {
    await ensureSuggestionTables();
    const db = getDbExec();
    const receipt = await getProposalCreation(db, args.idempotencyKey);
    if (!receipt) return null;
    const proposal = await getSuggestionProposal(db, receipt.proposalId);
    if (!proposal)
      throw new Error(
        "Proposal creation receipt references a missing proposal",
      );
    await assertReviewableResourceAccess(
      proposal.resourceType,
      proposal.resourceId,
      ctx as any,
      "viewer",
    );
    if (
      receipt.authorEmail !== ((ctx as any)?.userEmail ?? null) ||
      receipt.actorKind !== suggestionActorKind(ctx)
    ) {
      fail("The proposal creation key belongs to another caller", {
        statusCode: 403,
        errorCode: "forbidden",
      });
    }
    const suggestions = await Promise.all(
      receipt.suggestionIds.map(async (id) => {
        const suggestion = await getSuggestion(id, db);
        if (!suggestion)
          throw new Error(
            "Proposal creation receipt references a missing suggestion",
          );
        return suggestion;
      }),
    );
    return { proposal, suggestions };
  },
});

export const createResourceSuggestionProposal = defineAction({
  description:
    "Create or append independently reviewable suggestions under one durable proposal. Pass supersedes to replace your own earlier pending suggestions on the same resource in the same step.",
  schema: proposalCreationSchema,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
    idempotentHint: true,
  },
  changeResource: ({ resourceType, resourceId }) => ({
    resourceType,
    resourceId,
  }),
  mcpTool: "search",
  run: async (args, ctx) => {
    await assertReviewableResourceAccess(
      args.resourceType,
      args.resourceId,
      ctx as any,
      reviewSuggestionAuthorRole(args.resourceType),
    );
    const adapter = getSuggestionAdapter(args.adapterKind);
    if (!adapter) throw new Error("Suggestion adapter not registered");
    const authorEmail = (ctx as any)?.userEmail ?? null;
    const actorKind = suggestionActorKind(ctx);
    const requestHash = await creationRequestHash({
      resourceType: args.resourceType,
      resourceId: args.resourceId,
      adapterKind: args.adapterKind,
      baseRevision: args.baseRevision,
      summary: args.summary,
      operations: args.suggestions,
      metadata: { proposalId: args.proposalId ?? null },
      supersedes: args.supersedes,
    });
    const db = getDbExec();
    await ensureSuggestionTables();
    await ensureReviewTables();
    if (!db.transaction)
      throw new Error(
        "Proposal creation requires an atomic database transaction",
      );
    const replay = async (
      tx: DbExec,
      prior: NonNullable<Awaited<ReturnType<typeof getProposalCreation>>>,
    ) => {
      await assertReviewableResourceAccess(
        args.resourceType,
        args.resourceId,
        { ...(ctx as any), transaction: tx },
        reviewSuggestionAuthorRole(args.resourceType),
      );
      if (
        prior.requestHash !== requestHash ||
        prior.authorEmail !== authorEmail ||
        prior.actorKind !== actorKind
      ) {
        fail(
          "Idempotency key was already used for a different proposal creation",
          {
            statusCode: 409,
            errorCode: "idempotency_conflict",
          },
        );
      }
      const proposal = await getSuggestionProposal(tx, prior.proposalId);
      if (!proposal)
        throw new Error(
          "Proposal creation receipt references a missing proposal",
        );
      const suggestions = await Promise.all(
        prior.suggestionIds.map(async (id) => {
          const suggestion = await getSuggestion(id, tx);
          if (!suggestion)
            throw new Error(
              "Proposal creation receipt references a missing suggestion",
            );
          return suggestion;
        }),
      );
      return {
        proposal,
        suggestions,
        comments: [] as Awaited<
          ReturnType<typeof insertReviewCommentWithClient>
        >[],
      };
    };
    const concurrentCreation = new Error("Concurrent proposal creation won");
    const result = await db
      .transaction(async (tx) => {
        const prior = await getProposalCreation(tx, args.idempotencyKey);
        if (prior) return replay(tx, prior);
        const access = await assertReviewableResourceAccess(
          args.resourceType,
          args.resourceId,
          { ...(ctx as any), transaction: tx },
          reviewSuggestionAuthorRole(args.resourceType),
        );
        const proposal = args.proposalId
          ? await getSuggestionProposal(tx, args.proposalId)
          : await insertSuggestionProposal(tx, {
              resourceType: args.resourceType,
              resourceId: args.resourceId,
              adapterKind: args.adapterKind,
              summary: args.summary,
              authorEmail,
              actorKind,
            });
        if (!proposal) {
          // A first call returns both a suggestion ID and a proposal ID, and
          // agents appending a second edit often pass the suggestion's. Name
          // the proposal when that suggestion is the caller's own, on this
          // same resource: only its author can append to it.
          const suggestion = args.proposalId
            ? await getSuggestion(args.proposalId, tx)
            : null;
          if (
            suggestion &&
            suggestion.resourceType === args.resourceType &&
            suggestion.resourceId === args.resourceId &&
            suggestion.authorEmail === authorEmail &&
            suggestion.actorKind === actorKind
          ) {
            fail(
              suggestion.proposalId
                ? `${suggestion.id} is a suggestion ID, not a proposal ID. To add this edit to the same review, pass its proposal ID: ${suggestion.proposalId}.`
                : `${suggestion.id} is a suggestion ID, not a proposal ID, and it belongs to no proposal. Leave the proposal ID out to start a new review.`,
              {
                statusCode: 400,
                errorCode: "suggestion_id_not_proposal_id",
                details: {
                  suggestionId: suggestion.id,
                  proposalId: suggestion.proposalId ?? null,
                },
              },
            );
          }
          fail("Proposal not found", {
            statusCode: 404,
            errorCode: "not_found",
          });
        }
        if (
          proposal.resourceType !== args.resourceType ||
          proposal.resourceId !== args.resourceId ||
          proposal.adapterKind !== args.adapterKind ||
          proposal.authorEmail !== authorEmail ||
          proposal.actorKind !== actorKind ||
          proposal.summary !== args.summary
        ) {
          fail("Proposal does not match this request", {
            statusCode: 409,
            errorCode: "suggestion_conflict",
          });
        }
        const comments: Awaited<
          ReturnType<typeof insertReviewCommentWithClient>
        >[] = [];
        const suggestions: ResourceSuggestion[] = [];
        for (const item of args.suggestions) {
          const operations =
            (await adapter.validateProposal({
              resourceType: args.resourceType,
              resourceId: args.resourceId,
              baseRevision: args.baseRevision,
              operations: item.operations,
              metadata: item.metadata,
              ctx: {
                ...(ctx as any),
                suggestionAccess: access,
                transaction: tx,
              },
            })) ?? item.operations;
          const created = await insertSuggestion(
            {
              proposalId: proposal.id,
              proposalSummary: proposal.summary,
              resourceType: args.resourceType,
              resourceId: args.resourceId,
              adapterKind: adapter.kind,
              adapterVersion: adapter.version,
              threadId: `suggestion-thread-${globalThis.crypto.randomUUID()}`,
              authorEmail,
              actorKind,
              authorSource: suggestionAuthorSource(ctx),
              authorClient: suggestionAuthorClient(ctx),
              baseRevision: args.baseRevision,
              status: "pending",
              summary: item.summary,
              ownerEmail: access.ownerEmail ?? null,
              orgId: access.orgId ?? null,
              visibility: access.visibility ?? "private",
              metadata: item.metadata ?? null,
              operations,
            },
            tx,
          );
          suggestions.push(created);
          comments.push(
            await insertReviewCommentWithClient(
              {
                resourceType: created.resourceType,
                resourceId: created.resourceId,
                threadId: created.threadId,
                targetId: created.id,
                kind: "correction",
                anchor: created.operations.map((part) => part.anchor ?? null),
                anchorKind: REVIEW_SUGGESTION_ANCHOR_KIND,
                body: created.summary,
                authorEmail,
                createdBy: actorKind,
                resolutionTarget: "human",
                ownerEmail: created.ownerEmail,
                orgId: created.orgId,
                visibility: created.visibility,
                metadata: { suggestionId: created.id, proposalId: proposal.id },
              },
              tx,
            ),
          );
        }
        const recorded = await recordProposalCreation(
          tx,
          args.idempotencyKey,
          proposal.id,
          authorEmail,
          actorKind,
          requestHash,
          suggestions.map((suggestion) => suggestion.id),
        );
        if (!recorded) throw concurrentCreation;
        await supersedeSuggestions(tx, args, authorEmail, suggestions[0]!.id);
        return { proposal, suggestions, comments };
      })
      .catch(async (error) => {
        if (error !== concurrentCreation) throw error;
        return db.transaction!(async (tx) => {
          const prior = await getProposalCreation(tx, args.idempotencyKey);
          if (!prior)
            throw new Error("Concurrent proposal creation receipt is missing");
          return replay(tx, prior);
        });
      });
    for (const comment of result.comments) await notifyReviewComment(comment);
    return { proposal: result.proposal, suggestions: result.suggestions };
  },
  audit: {
    target: (_args, result) => {
      const suggestion = (result as { suggestions: ResourceSuggestion[] })
        .suggestions[0];
      return suggestion
        ? {
            type: suggestion.resourceType,
            id: suggestion.resourceId,
            ownerEmail: suggestion.ownerEmail,
            orgId: suggestion.orgId,
            visibility: suggestion.visibility,
          }
        : undefined;
    },
  },
});

export const decideResourceSuggestionProposal = defineAction({
  description:
    "Accept or reject an exact observed set of proposal members in one transaction.",
  schema: z.object({
    proposalId: z.string().min(1),
    decision: z.enum(["accepted", "rejected"]),
    idempotencyKey: z.string().min(1).max(200),
    members: z
      .array(
        z.object({
          id: z.string().min(1),
          observedRevision: z.number().int().positive(),
          observedBase: z.string().min(1),
          placement: suggestionPlacement,
        }),
      )
      .min(1),
  }),
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
    idempotentHint: true,
  },
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async (args, ctx) => {
    await ensureSuggestionTables();
    const db = getDbExec();
    if (!db.transaction)
      throw new Error(
        "Proposal decisions require an atomic database transaction",
      );
    const proposal = await getSuggestionProposal(db, args.proposalId);
    if (!proposal)
      fail("Proposal not found", { statusCode: 404, errorCode: "not_found" });
    const access = await assertReviewableResourceAccess(
      proposal.resourceType,
      proposal.resourceId,
      ctx as any,
      "editor",
    );
    const members = args.members;
    if (new Set(members.map((member) => member.id)).size !== members.length) {
      fail("A proposal member was listed twice", {
        statusCode: 409,
        errorCode: "suggestion_conflict",
      });
    }
    const reviewer = (ctx as any)?.userEmail ?? null;
    // A retry from another editor shows the words elsewhere; it's the same
    // decision.
    const request = stableJson({
      proposalId: args.proposalId,
      decision: args.decision,
      members: members.map(({ id, observedRevision, observedBase }) => ({
        id,
        observedRevision,
        observedBase,
      })),
    })!;
    const initial = await getSuggestion(members[0]!.id, db);
    if (!initial || initial.proposalId !== proposal.id) {
      fail("A proposal member is unavailable", {
        statusCode: 409,
        errorCode: "suggestion_conflict",
      });
    }
    const adapter = getSuggestionAdapter(proposal.adapterKind);
    if (!adapter) throw new Error("Suggestion adapter not registered");
    const replayDecision = async (
      tx: DbExec,
      prior: NonNullable<Awaited<ReturnType<typeof getProposalDecision>>>,
    ) => {
      if (
        prior.proposalId !== proposal.id ||
        prior.reviewer !== reviewer ||
        prior.decision !== args.decision ||
        prior.request !== request
      ) {
        fail(
          "Idempotency key was already used for a different proposal decision",
          {
            statusCode: 409,
            errorCode: "idempotency_conflict",
          },
        );
      }
      const currentProposal = await getSuggestionProposal(tx, args.proposalId);
      if (!currentProposal)
        throw new Error(
          "Proposal decision receipt references a missing proposal",
        );
      const suggestions = await getSuggestions(prior.suggestionIds, tx);
      if (suggestions.some((suggestion) => !suggestion))
        throw new Error(
          "Proposal decision receipt references a missing suggestion",
        );
      return {
        proposal: currentProposal,
        suggestions: suggestions as ResourceSuggestion[],
      };
    };
    const decideIn = async (tx: DbExec, coordination: unknown) => {
      const currentProposal = await getSuggestionProposal(tx, args.proposalId);
      if (!currentProposal)
        fail("Proposal not found", {
          statusCode: 404,
          errorCode: "not_found",
        });
      await assertReviewableResourceAccess(
        proposal.resourceType,
        proposal.resourceId,
        { ...(ctx as any), transaction: tx },
        "editor",
      );
      const prior = await getProposalDecision(tx, args.idempotencyKey);
      if (prior) return replayDecision(tx, prior);
      const suggestions: ResourceSuggestion[] = [];
      const loaded = await getSuggestions(
        members.map((member) => member.id),
        tx,
      );
      for (const [index, observed] of members.entries()) {
        const current = loaded[index];
        if (
          !current ||
          current.proposalId !== proposal.id ||
          current.resourceType !== proposal.resourceType ||
          current.resourceId !== proposal.resourceId ||
          current.adapterKind !== proposal.adapterKind ||
          current.adapterVersion !== adapter.version ||
          current.status !== "pending" ||
          current.revision !== observed.observedRevision ||
          current.baseRevision !== observed.observedBase
        ) {
          fail("A proposal member changed; refresh before deciding", {
            statusCode: 409,
            errorCode: "suggestion_conflict",
          });
        }
        suggestions.push(current);
      }
      const staleProposal = (error: unknown) => {
        if (error instanceof Error && error.name === "SuggestionStaleError") {
          fail("A proposal member is stale; no proposal edits were applied", {
            statusCode: 409,
            errorCode: "suggestion_stale",
          });
        }
        throw error;
      };
      for (const [index, suggestion] of suggestions.entries()) {
        const updated = await updateSuggestionStatus(
          tx,
          suggestion.id,
          args.decision,
          suggestion.revision,
        );
        if (!updated)
          fail("A proposal member changed; refresh before deciding", {
            statusCode: 409,
            errorCode: "suggestion_conflict",
          });
        if (args.decision === "accepted") {
          try {
            await adapter.apply({
              resourceType: suggestion.resourceType,
              resourceId: suggestion.resourceId,
              suggestion,
              operations: suggestion.operations,
              access,
              ctx: {
                ...(ctx as any),
                suggestionAccess: access,
                transaction: tx,
              },
              transaction: tx,
              coordination,
              placement: members[index]?.placement,
            });
          } catch (error) {
            staleProposal(error);
          }
        }
        await resolveReviewThreadWithClient(
          tx,
          suggestion.threadId,
          reviewer,
          {
            resourceType: suggestion.resourceType,
            resourceId: suggestion.resourceId,
          },
          args.decision,
        );
      }
      if (args.decision === "accepted") {
        try {
          await adapter.finalizeProposalDecision?.({
            resourceType: proposal.resourceType,
            resourceId: proposal.resourceId,
            transaction: tx,
            coordination,
          });
        } catch (error) {
          staleProposal(error);
        }
      }
      await recordProposalDecision(
        tx,
        args.idempotencyKey,
        proposal.id,
        reviewer,
        args.decision,
        request,
        suggestions.map((suggestion) => suggestion.id),
      );
      const decided = await getSuggestions(
        suggestions.map((suggestion) => suggestion.id),
        tx,
      );
      if (decided.some((suggestion) => !suggestion))
        throw new Error("Decided suggestion disappeared");
      return {
        proposal: currentProposal,
        suggestions: decided as ResourceSuggestion[],
      };
    };
    // A failure in the adapter's transaction aborts it, so the receipt of a
    // decision that won meanwhile can't be read here; the adapter replays.
    const decide = (
      coordination?: unknown,
      options: SuggestionDecisionRunOptions = {},
    ) =>
      options.transaction
        ? decideIn(options.transaction as DbExec, coordination)
        : db.transaction!((tx) => decideIn(tx, coordination)).catch(
            async (error) => {
              const prior = await getProposalDecision(db, args.idempotencyKey);
              if (!prior) throw error;
              return db.transaction!(async (tx) => {
                await assertReviewableResourceAccess(
                  proposal.resourceType,
                  proposal.resourceId,
                  { ...(ctx as any), transaction: tx },
                  "editor",
                );
                return replayDecision(tx, prior);
              });
            },
          );
    if (args.decision === "accepted" && adapter.coordinateDecision) {
      return adapter.coordinateDecision(
        {
          resourceType: proposal.resourceType,
          resourceId: proposal.resourceId,
          suggestion: initial,
          operations: initial.operations,
          decision: args.decision,
          proposalDecision: true,
          proposalMemberIds: members.map((member) => member.id),
          access,
          ctx: { ...(ctx as any), suggestionAccess: access },
        },
        decide,
      );
    }
    return decide();
  },
  audit: {
    target: (_args, result) => {
      const suggestion = (result as { suggestions: ResourceSuggestion[] })
        .suggestions[0];
      return suggestion
        ? {
            type: suggestion.resourceType,
            id: suggestion.resourceId,
            ownerEmail: suggestion.ownerEmail,
            orgId: suggestion.orgId,
            visibility: suggestion.visibility,
          }
        : undefined;
    },
  },
  changeResource: (_input, result) => decisionChangeResource(result),
});
