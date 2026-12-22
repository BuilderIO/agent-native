import { fail, type ActionRunContext } from "@agent-native/core/action";
import { resolveOrgIdForEmail } from "@agent-native/core/org";
import {
  sendFusionBranchMessage,
  type SendFusionMessageResult,
} from "@agent-native/core/server";
import { assertAccess } from "@agent-native/core/sharing";
import { and, desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import { readFusionApp, writeFusionApp } from "../../shared/full-app.js";
import { getDb, schema } from "../db/index.js";
import {
  assertWithinCreditLimits,
  recordBranchCredits,
  type LimitOwner,
} from "./an-studio-limits.js";
import { isAnStudioEnabled } from "./an-studio.js";
import { trackAppEvent } from "./app-events.js";
import { mutateDesignData } from "./design-data-mutation.js";
import { withOwnerBuilderAccess } from "./owner-access.js";

export type AppRunKind = "prompt" | "build" | "interact-chat" | "reject";
export type AppRunOutcome =
  | "running"
  | "completed"
  | "failed"
  | "unconfirmed"
  | "stopped";

export interface AppRun {
  id: string;
  designId: string;
  kind: AppRunKind;
  requestedBy: string;
  startedAt: string;
  finishedAt: string | null;
  outcome: AppRunOutcome;
  summary: string | null;
  changedFiles: string[] | null;
  buildBatchId: string | null;
  undoesRunId: string | null;
}

export const APP_RUN_MAX_WAIT_MS = 15 * 60_000;

export type TrackedAppRun = Pick<
  AppRun,
  "id" | "designId" | "kind" | "requestedBy" | "startedAt" | "buildBatchId"
>;

export function trackedAppRunColumns() {
  return {
    id: schema.designAppRuns.id,
    designId: schema.designAppRuns.designId,
    kind: schema.designAppRuns.kind,
    requestedBy: schema.designAppRuns.requestedBy,
    startedAt: schema.designAppRuns.startedAt,
    buildBatchId: schema.designAppRuns.buildBatchId,
  };
}

function appRunProperties(
  run: TrackedAppRun,
  ownerEmail: string,
  ctx: ActionRunContext | undefined,
  privateTurn: boolean,
) {
  const ids = privateTurn
    ? {}
    : {
        output_id: run.designId,
        app_run_id: run.id,
        ...(run.buildBatchId ? { build_batch_id: run.buildBatchId } : {}),
      };
  return {
    ...ids,
    output_type: "design" as const,
    run_kind: run.kind,
    is_owner: run.requestedBy.toLowerCase() === ownerEmail.toLowerCase(),
    ...(ctx?.actionName ? { action_name: ctx.actionName } : {}),
  };
}

function appRunSource(run: TrackedAppRun, ctx: ActionRunContext | undefined) {
  return ctx?.userEmail?.toLowerCase() === run.requestedBy.toLowerCase()
    ? ctx
    : { userId: run.requestedBy };
}

function trackAppRunStarted(
  run: TrackedAppRun,
  ownerEmail: string,
  ctx: ActionRunContext | undefined,
): void {
  try {
    trackAppEvent(
      "app_run_started",
      appRunProperties(
        run,
        ownerEmail,
        ctx,
        ctx?.omitFromPersistedHistory === true,
      ),
      appRunSource(run, ctx),
    );
  } catch {
    // coercion-ok: analytics is best-effort and must never fail the operation it describes.
  }
}

export function trackAppRunFinished(
  run: TrackedAppRun,
  ownerEmail: string,
  outcome: AppRunOutcome,
  ctx?: ActionRunContext,
  privateTurn = ctx?.omitFromPersistedHistory === true,
): void {
  try {
    trackAppEvent(
      "app_run_finished",
      {
        ...appRunProperties(run, ownerEmail, ctx, privateTurn),
        outcome,
        ms: Date.now() - Date.parse(run.startedAt),
      },
      appRunSource(run, ctx),
    );
  } catch {
    // coercion-ok: analytics is best-effort and must never fail the operation it describes.
  }
}

export function readAppRunOutcome(
  run: Pick<AppRun, "outcome" | "startedAt">,
  now = Date.now(),
): AppRunOutcome {
  const waitedTooLong = now - Date.parse(run.startedAt) > APP_RUN_MAX_WAIT_MS;
  return run.outcome === "running" && waitedTooLong
    ? "unconfirmed"
    : run.outcome;
}

export function outcomeForResult(
  result: SendFusionMessageResult,
  fireAndForget: boolean,
): AppRunOutcome {
  if (result.completed) return "completed";
  if (result.unconfirmed || result.timedOut) return "unconfirmed";
  if (result.error) return "failed";
  if (result.sent && fireAndForget) return "unconfirmed";
  return "failed";
}

const FILE_WRITING_TOOLS = new Set(["Write", "Edit", "MultiEdit"]);

function toolFilePath(content: unknown): string | undefined {
  if (typeof content !== "string") return undefined;
  try {
    const input: unknown = JSON.parse(content);
    return input && typeof input === "object" && "file_path" in input
      ? str(input.file_path)
      : undefined;
  } catch {
    // coercion-ok: the caller marks the run's files unknown when no path comes back
    return undefined;
  }
}

const TOOLS_THAT_NAME_EVERY_FILE_THEY_WRITE = new Set([
  "Read",
  "Write",
  "Edit",
  "MultiEdit",
  "BuilderEdit",
  "ReadRule",
  "Skill",
  "Grep",
  "Glob",
  "WebSearch",
  "WebFetch",
  "TodoRead",
  "TodoWrite",
  "TaskCreate",
  "TaskUpdate",
  "TaskList",
  "AskUserQuestion",
  "GetScreenshot",
  "GetStyleInspiration",
  "NavigatePreview",
  "DevServerLogs",
  "FindMedia",
  "AddMemory",
  "SearchMemories",
  "ScoreMemories",
  "ReadMcpResource",
  "IDEDiagnostics",
  "ExplorationMetadata",
  "EnterPlanMode",
  "ExitPlanMode",
]);

const MAX_SUMMARY_LENGTH = 2000;

type SendArgs = Parameters<typeof sendFusionBranchMessage>[0];

function str(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

export async function runFusionAgent(
  run: {
    designId: string;
    kind: AppRunKind;
    buildBatchId?: string;
    undoesRunId?: string;
    ctx?: ActionRunContext | undefined;
  },
  args: SendArgs,
): Promise<SendFusionMessageResult> {
  const result = await sendWithRunLog(run, args);
  // An unconfirmed run may still have written files, and the preview only
  // reloads on this stamp.
  if (result.completed || result.unconfirmed || result.timedOut)
    await markRunFinished(run.designId);
  return result;
}

export async function markRunFinished(designId: string): Promise<void> {
  const at = new Date().toISOString();
  try {
    await mutateDesignData({
      designId,
      mutate: (current) => {
        const app = readFusionApp(current);
        return app
          ? writeFusionApp(current, { ...app, lastRunFinishedAt: at })
          : current;
      },
      isApplied: (current) => {
        const app = readFusionApp(current);
        return !app || (app.lastRunFinishedAt ?? "") >= at;
      },
    });
  } catch (error) {
    console.error("[design:app-runs] could not mark the run finished", error);
  }
}

async function sendWithRunLog(
  run: Parameters<typeof runFusionAgent>[0],
  args: SendArgs,
): Promise<SendFusionMessageResult> {
  if (!(await isAnStudioEnabled(run.designId)))
    return sendFusionBranchMessage(args);
  const owner = await readDesignOwner(run.designId);
  return withOwnerBuilderAccess(run.designId, async (requestedBy) => {
    if (!requestedBy) {
      throw new Error("An agent run needs a signed-in user to log it against");
    }
    await recordBranchCredits({
      projectId: args.projectId,
      branchName: args.branchName,
      owner,
    });
    await assertWithinCreditLimits(owner);
    const result = await logFusionRun(run, args, requestedBy, owner);
    await recordCreditsAfterRun(args, owner);
    return result;
  });
}

async function readDesignOwner(designId: string): Promise<LimitOwner> {
  const access = await assertAccess("design", designId, "editor", undefined, {
    skipResourceBody: true,
  });
  const { ownerEmail } = access.resource;
  return {
    email: ownerEmail,
    orgId: await resolveOrgIdForEmail(ownerEmail),
  };
}

async function recordCreditsAfterRun(
  args: SendArgs,
  owner: LimitOwner,
): Promise<void> {
  try {
    await recordBranchCredits({
      projectId: args.projectId,
      branchName: args.branchName,
      owner,
    });
  } catch (error) {
    console.error(
      "[design:app-runs] could not read the branch's credits",
      error,
    );
  }
}

async function logFusionRun(
  run: Parameters<typeof runFusionAgent>[0],
  args: SendArgs,
  requestedBy: string,
  owner: LimitOwner,
): Promise<SendFusionMessageResult> {
  const id = nanoid();
  const db = getDb();
  const tracked: TrackedAppRun = {
    id,
    designId: run.designId,
    kind: run.kind,
    requestedBy,
    startedAt: new Date().toISOString(),
    buildBatchId: run.buildBatchId ?? null,
  };
  await db.insert(schema.designAppRuns).values({
    ...tracked,
    outcome: "running",
    undoesRunId: run.undoesRunId ?? null,
  });
  trackAppRunStarted(tracked, owner.email, run.ctx);
  const trackFinished = (outcome: AppRunOutcome) =>
    trackAppRunFinished(tracked, owner.email, outcome, run.ctx);

  const changed = new Set<string>();
  const unlistedTools = new Set<string>();
  const writesAwaitingResult = new Map<string, string>();
  const openTools: string[] = [];
  let toolsSeen = 0;
  const onEvent = (step: Record<string, unknown>) => {
    if (step.type === "file" || step.type === "diff") {
      const filePath = str(step.filePath);
      if (filePath) changed.add(filePath);
    } else if (step.type === "tool") {
      const tool = str(step.name) ?? str(step.toolName);
      const key = str(step.id) ?? `unnumbered-${toolsSeen}`;
      toolsSeen += 1;
      openTools.push(key);
      if (!tool || !TOOLS_THAT_NAME_EVERY_FILE_THEY_WRITE.has(tool)) {
        unlistedTools.add(tool ?? "unnamed");
      } else if (FILE_WRITING_TOOLS.has(tool)) {
        // Edit's file step is never streamed, so its input is the only place the path appears.
        const filePath = toolFilePath(step.content);
        if (filePath) writesAwaitingResult.set(key, filePath);
        else unlistedTools.add(tool);
      }
    } else if (step.type === "tool_result") {
      const readable =
        typeof step.result === "object" &&
        step.result !== null &&
        !Array.isArray(step.result) &&
        Object.keys(step.result).length > 0;
      const result = (readable ? step.result : {}) as Record<string, unknown>;
      const knownId = str(result.tool_use_id) ?? str(result.id);
      // Same pairing as the Fusion feed: no id (or one never started) finishes the oldest open call.
      const key =
        knownId && openTools.includes(knownId) ? knownId : openTools[0];
      if (key) openTools.splice(openTools.indexOf(key), 1);
      const filePath = key ? writesAwaitingResult.get(key) : undefined;
      if (key && filePath) {
        writesAwaitingResult.delete(key);
        const failed = result.is_error;
        if (
          readable &&
          "content" in result &&
          (failed === undefined || failed === false)
        ) {
          changed.add(filePath);
        } else if (failed !== true) {
          unlistedTools.add("unreadable tool result");
        }
      }
    }
    args.onEvent?.(step);
  };

  const fireAndForget = args.fireAndForget ?? true;
  let result: SendFusionMessageResult;
  try {
    result = await sendFusionBranchMessage({
      ...args,
      userEmail: requestedBy,
      onEvent,
    });
  } catch (error) {
    const recorded = await finishRun(id, run.buildBatchId, {
      outcome: "failed",
      summary: error instanceof Error ? error.message : String(error),
      changedFiles: null,
    });
    if (recorded) trackFinished("failed");
    throw error;
  }

  const outcome = outcomeForResult(result, fireAndForget);
  const streamSeen = !fireAndForget && !result.unconfirmed && !result.timedOut;
  const recorded = await finishRun(id, run.buildBatchId, {
    outcome,
    summary: (result.response ?? result.error)?.slice(0, MAX_SUMMARY_LENGTH),
    changedFiles:
      streamSeen && unlistedTools.size === 0 && writesAwaitingResult.size === 0
        ? [...changed]
        : null,
  });
  if (recorded) trackFinished(outcome);
  return result;
}

async function finishRun(
  id: string,
  buildBatchId: string | undefined,
  update: Pick<AppRun, "outcome" | "changedFiles"> & {
    summary: string | null | undefined;
  },
): Promise<boolean> {
  let ended = false;
  try {
    const rows = await getDb()
      .update(schema.designAppRuns)
      .set({
        outcome: update.outcome,
        summary: update.summary ?? null,
        changedFiles: update.changedFiles,
        finishedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(schema.designAppRuns.id, id),
          eq(schema.designAppRuns.outcome, "running"),
        ),
      )
      .returning({ id: schema.designAppRuns.id });
    ended = rows.length > 0;
    if (buildBatchId && update.outcome !== "completed") {
      await getDb()
        .update(schema.designFusionEdits)
        .set({ status: "error", updatedAt: new Date().toISOString() })
        .where(
          and(
            eq(schema.designFusionEdits.batchId, buildBatchId),
            eq(schema.designFusionEdits.status, "sent"),
          ),
        );
    }
  } catch (error) {
    console.error("[design:app-runs] could not record the run's end", error);
  }
  return ended;
}

export async function listAppRuns(
  designId: string,
  limit = 20,
): Promise<AppRun[]> {
  const rows = await getDb()
    .select()
    .from(schema.designAppRuns)
    .where(eq(schema.designAppRuns.designId, designId))
    .orderBy(desc(schema.designAppRuns.startedAt))
    .limit(limit);
  return rows.map((row) => ({ ...row, outcome: readAppRunOutcome(row) }));
}

export function undoableRunIds(runsNewestFirst: AppRun[]): string[] {
  const undone = new Set(
    runsNewestFirst
      .filter((run) => run.kind === "reject" && run.outcome === "completed")
      .map((run) => run.undoesRunId),
  );
  return runsNewestFirst
    .filter(
      (run) =>
        run.kind !== "reject" &&
        run.outcome === "completed" &&
        !undone.has(run.id),
    )
    .map((run) => run.id);
}

export function rejectableRunId(runsNewestFirst: AppRun[]): string | null {
  for (const id of undoableRunIds(runsNewestFirst)) return id;
  return null;
}

export async function assertNoRunningAppRun(designId: string): Promise<void> {
  const runs = await listAppRuns(designId, 5);
  if (runs.some((run) => run.outcome === "running")) {
    fail("The agent is still working. Stop it or wait for it to finish.", {
      errorCode: "run_in_progress",
      statusCode: 409,
    });
  }
}
