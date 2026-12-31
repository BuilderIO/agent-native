import {
  defineEventHandler,
  getHeader,
  getMethod,
  getQuery,
  setResponseHeader,
  setResponseStatus,
  type H3Event,
} from "h3";
import { z } from "zod";

import { isActionContractError } from "../action.js";
import { resolveThreadAccess } from "../chat-threads/store.js";
import { getOrgContext } from "../org/context.js";
import { isOrgMember } from "../org/membership.js";
import { getSession } from "../server/auth.js";
import { readBody, readBodyWithSizeLimit } from "../server/h3-helpers.js";
import { getRequestContext } from "../server/request-context.js";
import { track } from "../tracking/registry.js";
import {
  promoteTraceEvalFromStore,
  PROMOTE_TRACE_EVAL_BODY_LIMIT,
} from "./actions/promote-trace-eval.js";
import { emitAiFeedbackSurveyEvent } from "./posthog-ai.js";
import {
  getObservabilityOverview,
  getTraceSummaries,
  getTraceSummary,
  getTraceSpansForRun,
  getEvalsForRun,
  insertFeedback,
  getFeedback,
  getFeedbackStats,
  getSatisfactionScores,
  getEvalStats,
  listExperimentsPageResult,
  insertExperiment,
  getExperiment,
  updateExperiment,
  getExperimentResults,
} from "./store.js";
import { trackingIdentityProperties } from "./tracking-identity.js";
import type { FeedbackType, ExperimentStatus } from "./types.js";

const FEEDBACK_TYPES = [
  "thumbs_up",
  "thumbs_down",
  "category",
  "text",
] as const satisfies readonly FeedbackType[];

const MAX_FEEDBACK_VALUE_CHARS = 20_000;
const MAX_ID_CHARS = 200;
const tracePromotionRequestSchema = z
  .object({
    reviewedPrompt: z.string().optional(),
    reviewedHistory: z
      .array(
        z.object({
          role: z.enum(["user", "assistant"]),
          text: z.string(),
        }),
      )
      .optional(),
    mustContain: z.string().optional(),
    datasetName: z.string().optional(),
  })
  .strict();

// An id past the bound is recorded truncated but never looked up: no real id is
// that long, and its prefix can name a different row.
function idClaim(value: unknown): { id: string; overlong: boolean } | null {
  if (!value) return null;
  const id = String(value);
  return { id: id.slice(0, MAX_ID_CHARS), overlong: id.length > MAX_ID_CHARS };
}

function isFeedbackType(value: unknown): value is FeedbackType {
  return (
    typeof value === "string" &&
    (FEEDBACK_TYPES as readonly string[]).includes(value)
  );
}

function nanoid(size = 21): string {
  const alphabet =
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  let id = "";
  const bytes = crypto.getRandomValues(new Uint8Array(size));
  for (let i = 0; i < size; i++) {
    id += alphabet[bytes[i] % alphabet.length];
  }
  return id;
}

async function resolveOwner(event: H3Event): Promise<string> {
  const session = await getSession(event);
  if (!session?.email) {
    const { createError } = await import("h3");
    throw createError({ statusCode: 401, statusMessage: "Unauthenticated" });
  }
  return session.email;
}

async function traceReadScope(
  event: H3Event,
  userId: string,
): Promise<{
  userId: string;
  sharedChatThreads: { userEmail: string; orgId?: string };
}> {
  const org = await getOrgContext(event);
  return {
    userId,
    sharedChatThreads: {
      userEmail: userId,
      ...(org.orgId ? { orgId: org.orgId } : {}),
    },
  };
}

async function feedbackReadScope(
  event: H3Event,
  userId: string,
): Promise<{ orgId: string } | { userId: string; orgId?: string }> {
  const org = await getOrgContext(event);
  return org.orgId && (org.role === "owner" || org.role === "admin")
    ? { orgId: org.orgId }
    : { userId, ...(org.orgId ? { orgId: org.orgId } : {}) };
}

function canManageExperiments(ownerEmail: string): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  const admins = (process.env.AGENT_NATIVE_EXPERIMENT_ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(ownerEmail.trim().toLowerCase());
}

function parseSince(q: Record<string, any>): number {
  const raw = q.since;
  if (typeof raw === "string" && raw.length > 0) {
    const n = Number(raw);
    if (!isNaN(n) && n >= 0) return n;
  }
  return Date.now() - 7 * 86_400_000;
}

function parseLimit(q: Record<string, any>, fallback = 100): number {
  const raw = q.limit;
  if (typeof raw === "string") {
    const n = Number(raw);
    if (!isNaN(n) && n > 0) return Math.min(n, 500);
  }
  return fallback;
}

export function createObservabilityHandler() {
  return defineEventHandler(async (event: H3Event) => {
    const rawMethod = getMethod(event);
    const method = rawMethod === "HEAD" ? "GET" : rawMethod;
    const pathname = (event.url?.pathname || "")
      .replace(/^\/+/, "")
      .replace(/\/+$/, "");
    const parts = pathname ? pathname.split("/") : [];

    const owner = await resolveOwner(event);

    if (method === "GET" && parts.length === 0) {
      const q = getQuery(event);
      const sinceMs = parseSince(q);
      return getObservabilityOverview(
        sinceMs,
        await traceReadScope(event, owner),
      );
    }

    if (method === "GET" && parts.length === 1 && parts[0] === "traces") {
      const q = getQuery(event);
      return getTraceSummaries({
        sinceMs: parseSince(q),
        limit: parseLimit(q),
        ...(await traceReadScope(event, owner)),
      });
    }

    if (
      method === "GET" &&
      parts.length === 3 &&
      parts[0] === "traces" &&
      parts[2] === "evals"
    ) {
      const runId = parts.at(1);
      if (runId === undefined) {
        setResponseStatus(event, 400);
        return { error: "Invalid trace id" };
      }
      return getEvalsForRun(
        decodeURIComponent(runId),
        await traceReadScope(event, owner),
      );
    }

    // POST /traces/:runId/promote — turn a completed run into a CI eval case.
    // Same owner scope as GET /traces/:runId: a guessed runId from another
    // user is not_found, never an empty passing fixture.
    if (
      method === "POST" &&
      parts.length === 3 &&
      parts[0] === "traces" &&
      parts[2] === "promote"
    ) {
      const runId = decodeURIComponent(parts[1]);
      let body: z.infer<typeof tracePromotionRequestSchema>;
      try {
        const raw = await readBodyWithSizeLimit(
          event,
          PROMOTE_TRACE_EVAL_BODY_LIMIT,
        );
        // An unreadable or non-object payload is not the same as an absent
        // one. Absent bodies arrive as `{}` and may promote; garbage must not.
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
          setResponseStatus(event, 400);
          return { error: "Invalid JSON body" };
        }
        const parsed = tracePromotionRequestSchema.safeParse(raw);
        if (!parsed.success) {
          setResponseStatus(event, 400);
          return { error: "Invalid trace promotion body" };
        }
        body = parsed.data;
      } catch (error) {
        const statusCode = (error as { statusCode?: unknown })?.statusCode;
        if (statusCode === 413) {
          setResponseStatus(event, 413);
          return { error: "Request body too large" };
        }
        setResponseStatus(event, 400);
        return { error: "Invalid JSON body" };
      }
      try {
        return await promoteTraceEvalFromStore(
          {
            runId,
            reviewedPrompt:
              typeof body.reviewedPrompt === "string"
                ? body.reviewedPrompt
                : undefined,
            reviewedHistory: body.reviewedHistory,
            mustContain:
              typeof body.mustContain === "string"
                ? body.mustContain
                : undefined,
            datasetName:
              typeof body.datasetName === "string"
                ? body.datasetName
                : undefined,
          },
          { userId: owner },
        );
      } catch (err) {
        if (isActionContractError(err)) {
          setResponseStatus(event, err.statusCode);
          return { error: err.errorCode, message: err.message };
        }
        throw err;
      }
    }

    if (method === "GET" && parts.length === 2 && parts[0] === "traces") {
      const runId = decodeURIComponent(parts[1]);
      const scope = await traceReadScope(event, owner);
      const [summary, spans] = await Promise.all([
        getTraceSummary(runId, scope),
        getTraceSpansForRun(runId, scope),
      ]);
      if (!summary) {
        setResponseStatus(event, 404);
        return { error: "Trace not found" };
      }
      return { summary, spans };
    }

    if (
      method === "GET" &&
      parts.length === 2 &&
      parts[0] === "feedback" &&
      parts[1] === "stats"
    ) {
      setResponseHeader(event, "Cache-Control", "private, no-store");
      const q = getQuery(event);
      return getFeedbackStats(
        parseSince(q),
        await feedbackReadScope(event, owner),
      );
    }

    if (method === "POST" && parts.length === 1 && parts[0] === "feedback") {
      let body: any;
      try {
        body = await readBody(event);
      } catch {
        setResponseStatus(event, 400);
        return { error: "Invalid JSON body" };
      }
      const feedbackType = body?.feedbackType;
      if (!isFeedbackType(feedbackType)) {
        setResponseStatus(event, 400);
        return { error: "feedbackType is required" };
      }
      const rawValue = body.value;
      let value =
        rawValue == null
          ? ""
          : typeof rawValue === "object"
            ? JSON.stringify(rawValue)
            : String(rawValue);
      if (value.length > MAX_FEEDBACK_VALUE_CHARS) {
        setResponseStatus(event, 413);
        return { error: "Feedback value is too large" };
      }
      const id = nanoid();
      const idempotencyKey =
        feedbackType === "text"
          ? getHeader(event, "idempotency-key")?.trim() || null
          : null;
      const org = await getOrgContext(event);
      const runClaim = idClaim(body.runId);
      const threadClaim = idClaim(body.threadId);
      let runId = runClaim?.id ?? null;
      let threadId = threadClaim?.id ?? null;
      let model: string | undefined;
      let orgId = org.orgId;
      let unverifiedRunId: string | undefined;
      let unverifiedThreadId: string | undefined;
      // A thread id is the caller's claim until one of their own runs vouches
      // for it or they are shown to have access to the thread.
      let threadVouched = false;
      if (runId && runClaim?.overlong) {
        unverifiedRunId = runId;
        runId = null;
      } else if (runId) {
        // Ownership is the user, not the org: a run recorded with no org, or
        // under another of the caller's orgs, is still the caller's own.
        const summary = await getTraceSummary(runId, { userId: owner });
        // Trace writes are fire-and-forget, so a vote can arrive for a run
        // that was never persisted. That is a missing trace, not a run that
        // belongs to someone else: the latter still answers 404.
        const traceMissing = !summary && !(await getTraceSummary(runId));
        if (traceMissing) {
          unverifiedRunId = runId;
          runId = null;
        } else if (
          !summary ||
          (threadId && (threadClaim?.overlong || threadId !== summary.threadId))
        ) {
          setResponseStatus(event, 404);
          return { error: "Trace not found" };
        } else {
          threadId = summary.threadId;
          threadVouched = true;
          model = summary.model || undefined;
          // The run is the caller's, but it may be recorded under an org they
          // have since left; that org's review data is not theirs to write to.
          if (summary.orgId && summary.orgId !== org.orgId) {
            orgId = (await isOrgMember(summary.orgId, owner))
              ? summary.orgId
              : null;
          }
        }
      }
      if (
        threadId &&
        !threadVouched &&
        (threadClaim?.overlong ||
          !(await resolveThreadAccess(owner, threadId, "viewer", {
            orgId: org.orgId ?? undefined,
          })))
      ) {
        // The thread may live in another app (a workspace chat rail posts
        // votes to the host for a remote app's thread), so an unverifiable id
        // is not an error. A missing and an inaccessible thread must answer
        // alike, or the route reveals which thread ids exist.
        unverifiedThreadId = threadId;
        threadId = null;
      }
      const traceMissing = !!(unverifiedRunId || unverifiedThreadId);
      if (traceMissing && rawValue && typeof rawValue === "object") {
        value = JSON.stringify({
          ...rawValue,
          traceMissing: true,
          ...(unverifiedRunId ? { unverifiedRunId } : {}),
          ...(unverifiedThreadId ? { unverifiedThreadId } : {}),
        });
      }
      const traceMissingResult = traceMissing
        ? { traceMissing: true as const }
        : {};
      const inserted = await insertFeedback({
        id,
        runId,
        threadId,
        messageSeq:
          typeof body.messageSeq === "number" ? body.messageSeq : null,
        feedbackType,
        value,
        idempotencyKey,
        userId: owner,
        orgId,
        source: "chat",
        createdAt: Date.now(),
      });
      if (!inserted) return { id, ...traceMissingResult };
      {
        const isThumb =
          feedbackType === "thumbs_up" || feedbackType === "thumbs_down";

        track(
          "$ai_feedback",
          {
            ...trackingIdentityProperties(),
            source: "agent_observability",
            ...(isThumb
              ? {
                  sentiment:
                    feedbackType === "thumbs_up" ? "positive" : "negative",
                }
              : {}),
            feedback_type: feedbackType,
            run_id: runId,
            thread_id: threadId,
            model,
            ...(traceMissing ? { trace_missing: true } : {}),
            ...(unverifiedRunId ? { unverified_run_id: unverifiedRunId } : {}),
            ...(unverifiedThreadId
              ? { unverified_thread_id: unverifiedThreadId }
              : {}),
            $ai_trace_id: runId ?? undefined,
            $ai_session_id: threadId ?? undefined,
            $ai_model: model,
          },
          { userId: owner },
        );

        emitAiFeedbackSurveyEvent({
          runId,
          threadId,
          userId: owner,
          feedbackType,
          value,
          submissionId:
            runId && typeof body.messageSeq === "number"
              ? `${runId}:${body.messageSeq}`
              : id,
          model,
          browserSessionId: getRequestContext()?.browserSessionId,
        });
      }
      if (threadId) {
        import("./feedback.js")
          .then(({ computeSatisfactionScore }) =>
            computeSatisfactionScore(threadId!, {
              ownerEmail: owner,
              userId: owner,
            }).catch(() => {}),
          )
          .catch(() => {});
      }
      return { id, ...traceMissingResult };
    }

    if (method === "GET" && parts.length === 1 && parts[0] === "feedback") {
      setResponseHeader(event, "Cache-Control", "private, no-store");
      const q = getQuery(event);
      return getFeedback({
        sinceMs: parseSince(q),
        limit: parseLimit(q),
        feedbackType: isFeedbackType(q.feedbackType)
          ? q.feedbackType
          : undefined,
        source: "chat",
        ...(await feedbackReadScope(event, owner)),
      });
    }

    if (method === "GET" && parts.length === 1 && parts[0] === "satisfaction") {
      const q = getQuery(event);
      return getSatisfactionScores({
        sinceMs: parseSince(q),
        ...(await traceReadScope(event, owner)),
      });
    }

    if (
      method === "GET" &&
      parts.length === 2 &&
      parts[0] === "evals" &&
      parts[1] === "stats"
    ) {
      const q = getQuery(event);
      return getEvalStats(parseSince(q), await traceReadScope(event, owner));
    }

    if (parts[0] === "experiments" && !canManageExperiments(owner)) {
      setResponseStatus(event, 403);
      return { error: "Experiment administrator access required" };
    }

    if (method === "POST" && parts.length === 1 && parts[0] === "experiments") {
      let body: any;
      try {
        body = await readBody(event);
      } catch {
        setResponseStatus(event, 400);
        return { error: "Invalid JSON body" };
      }
      if (!body?.name) {
        setResponseStatus(event, 400);
        return { error: "name is required" };
      }
      if (body.variants !== undefined && !Array.isArray(body.variants)) {
        setResponseStatus(event, 400);
        return { error: "variants must be an array" };
      }
      const id = nanoid();
      await insertExperiment({
        id,
        name: String(body.name),
        status: "draft",
        variants: Array.isArray(body.variants) ? body.variants : [],
        metrics: Array.isArray(body.metrics) ? body.metrics : [],
        assignmentLevel:
          body.assignmentLevel === "session" ? "session" : "user",
        startedAt: null,
        endedAt: null,
        createdAt: Date.now(),
        ownerEmail: owner,
      });
      return { id };
    }

    if (method === "GET" && parts.length === 1 && parts[0] === "experiments") {
      const q = getQuery(event);
      const beforeCreatedAt = Number(q.beforeCreatedAt);
      const beforeId = typeof q.beforeId === "string" ? q.beforeId : undefined;
      return listExperimentsPageResult({
        limit: parseLimit(q),
        ...(Number.isFinite(beforeCreatedAt) && beforeId
          ? { before: { createdAt: beforeCreatedAt, id: beforeId } }
          : {}),
      });
    }

    if (
      method === "POST" &&
      parts.length === 3 &&
      parts[0] === "experiments" &&
      parts[2] === "results"
    ) {
      const id = decodeURIComponent(parts[1]);
      const existing = await getExperiment(id);
      if (!existing) {
        setResponseStatus(event, 404);
        return { error: "Experiment not found" };
      }
      if (existing.ownerEmail && existing.ownerEmail !== owner) {
        setResponseStatus(event, 404);
        return { error: "Experiment not found" };
      }
      try {
        const { computeExperimentResults } = await import("./experiments.js");
        const results = await computeExperimentResults(id);
        return results;
      } catch (err: any) {
        setResponseStatus(event, 500);
        return { error: err?.message ?? "Failed to compute results" };
      }
    }

    if (
      method === "GET" &&
      parts.length === 3 &&
      parts[0] === "experiments" &&
      parts[2] === "results"
    ) {
      return getExperimentResults(decodeURIComponent(parts[1]));
    }

    if (method === "PUT" && parts.length === 2 && parts[0] === "experiments") {
      const id = decodeURIComponent(parts[1]);
      const existing = await getExperiment(id);
      if (!existing) {
        setResponseStatus(event, 404);
        return { error: "Experiment not found" };
      }
      if (existing.ownerEmail && existing.ownerEmail !== owner) {
        setResponseStatus(event, 404);
        return { error: "Experiment not found" };
      }
      let body: any;
      try {
        body = await readBody(event);
      } catch {
        setResponseStatus(event, 400);
        return { error: "Invalid JSON body" };
      }
      const updates: Record<string, any> = {};
      if (typeof body.name === "string") updates.name = body.name;
      if (typeof body.status === "string") {
        const s = body.status as ExperimentStatus;
        if (!["draft", "running", "paused", "completed"].includes(s)) {
          setResponseStatus(event, 400);
          return { error: "Invalid status" };
        }
        updates.status = s;
        if (s === "completed") updates.endedAt = Date.now();
      }
      if (Array.isArray(body.variants)) updates.variants = body.variants;
      if (Array.isArray(body.metrics)) updates.metrics = body.metrics;
      await updateExperiment(id, updates);
      return { ok: true };
    }

    if (method === "GET" && parts.length === 2 && parts[0] === "experiments") {
      const exp = await getExperiment(decodeURIComponent(parts[1]));
      if (!exp) {
        setResponseStatus(event, 404);
        return { error: "Experiment not found" };
      }
      return exp;
    }

    setResponseStatus(event, 404);
    return { error: "Not found" };
  });
}
