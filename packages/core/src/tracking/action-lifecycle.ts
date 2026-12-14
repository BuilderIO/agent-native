import type { ActionRunContext } from "../action.js";
import {
  AGENT_NATIVE_ACTION_EVENTS,
  normalizeTrackingDimension,
  type AgentNativeActionKind,
} from "../shared/analytics-events.js";
import { classifyTrackingFailure } from "./failure-category.js";

const IGNORED_ACTION_NAMES = new Set(["refresh-list"]);
const IGNORED_ACTION_PATTERN =
  /(application-state|app-state|set-state|view-screen|navigate|poll)/i;

function shouldTrackAction(ctx: ActionRunContext | undefined): boolean {
  const actionName = ctx?.actionName?.trim();
  return Boolean(
    actionName &&
    !IGNORED_ACTION_NAMES.has(actionName) &&
    !IGNORED_ACTION_PATTERN.test(actionName),
  );
}

function actionProperties(
  ctx: ActionRunContext,
  kind: AgentNativeActionKind,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  const appName = normalizeTrackingDimension(ctx.appId) ?? "framework";
  return {
    app_name: appName,
    ...(ctx.appId ? { template_name: appName } : {}),
    action_name: ctx.actionName!.trim(),
    action_source: ctx.caller,
    action_kind: kind,
    ...(ctx.userEmail ? { user_email: ctx.userEmail } : {}),
    ...(ctx.orgId ? { workspace_id: ctx.orgId } : {}),
    ...(ctx.threadId ? { thread_id: ctx.threadId } : {}),
    ...(ctx.runId ? { run_id: ctx.runId } : {}),
    ...(ctx.turnId ? { turn_id: ctx.turnId } : {}),
    ...extra,
  };
}

function outputId(result: unknown): string | undefined {
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    return undefined;
  }
  const record = result as Record<string, unknown>;
  for (const key of [
    "output_id",
    "outputId",
    "id",
    "recordingId",
    "planId",
    "deckId",
    "documentId",
    "formId",
  ]) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

const FAILURE_CODE_PATTERN = /^(?:[a-z0-9_-]+|[A-Z0-9_-]+|[A-Za-z_-]+)$/;

function failureCode(error: unknown): string | undefined {
  const code =
    error && typeof error === "object"
      ? (error as { errorCode?: unknown }).errorCode
      : undefined;
  if (typeof code !== "string" || !code || code === "action_failed")
    return undefined;
  return code.length <= 64 && FAILURE_CODE_PATTERN.test(code) ? code : "other";
}

async function isAppUiCall(ctx: ActionRunContext): Promise<boolean> {
  if (ctx.caller !== "frontend") return false;
  const { getRequestContext } = await import("../server/request-context.js");
  return getRequestContext()?.appPageRequest === true;
}

export function wrapRunWithActionTracking(
  run: (args: any, ctx?: ActionRunContext) => any,
  readOnly: boolean | undefined,
  options: {
    includeOutputId?: boolean;
    actionKind?: (
      args: unknown,
      ctx: ActionRunContext,
      fromAppUi: boolean,
    ) => AgentNativeActionKind | Promise<AgentNativeActionKind>;
  } = {},
): (args: any, ctx?: ActionRunContext) => Promise<any> {
  if (readOnly === true) return run;

  return async function trackedRun(args: any, ctx?: ActionRunContext) {
    if (!ctx || !shouldTrackAction(ctx)) return run(args, ctx);

    const kind =
      (await options.actionKind?.(args, ctx, await isAppUiCall(ctx))) ??
      "write";
    const { track } = await import("./registry.js");
    const startedAt = Date.now();
    const operationId =
      globalThis.crypto?.randomUUID?.() ??
      `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    track(
      AGENT_NATIVE_ACTION_EVENTS.started,
      actionProperties(ctx, kind, {
        operation_id: operationId,
        status: "started",
      }),
      ctx,
    );
    const privateCall =
      options.includeOutputId === false ||
      ctx.omitFromPersistedHistory === true;
    try {
      const result = await run(args, ctx);
      const id = privateCall ? undefined : outputId(result);
      track(
        AGENT_NATIVE_ACTION_EVENTS.completed,
        actionProperties(ctx, kind, {
          operation_id: operationId,
          status: "completed",
          outcome: "success",
          success: true,
          duration_ms: Date.now() - startedAt,
          ...(id ? { output_id: id } : {}),
        }),
        ctx,
      );
      return result;
    } catch (error) {
      const code = privateCall ? undefined : failureCode(error);
      track(
        AGENT_NATIVE_ACTION_EVENTS.failed,
        actionProperties(ctx, kind, {
          operation_id: operationId,
          status: "failed",
          outcome: classifyTrackingFailure(error),
          success: false,
          duration_ms: Date.now() - startedAt,
          failure_type: classifyTrackingFailure(error),
          ...(code ? { failure_code: code } : {}),
        }),
        ctx,
      );
      throw error;
    }
  };
}
