import { fail } from "@agent-native/core/action";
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
  },
  args: SendArgs,
): Promise<SendFusionMessageResult> {
  const result = await sendWithRunLog(run, args);
  if (result.completed) await markRunFinished(run.designId);
  return result;
}

async function markRunFinished(designId: string): Promise<void> {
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
    const result = await logFusionRun(run, args, requestedBy);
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
  run: {
    designId: string;
    kind: AppRunKind;
    buildBatchId?: string;
    undoesRunId?: string;
  },
  args: SendArgs,
  requestedBy: string,
): Promise<SendFusionMessageResult> {
  const id = nanoid();
  const db = getDb();
  await db.insert(schema.designAppRuns).values({
    id,
    designId: run.designId,
    kind: run.kind,
    requestedBy,
    startedAt: new Date().toISOString(),
    outcome: "running",
    buildBatchId: run.buildBatchId ?? null,
    undoesRunId: run.undoesRunId ?? null,
  });

  const changed = new Set<string>();
  const unlistedTools = new Set<string>();
  const onEvent = (step: Record<string, unknown>) => {
    if (step.type === "file" || step.type === "diff") {
      const filePath = str(step.filePath);
      if (filePath) changed.add(filePath);
    } else if (step.type === "tool") {
      const tool = str(step.name);
      if (!tool || !TOOLS_THAT_NAME_EVERY_FILE_THEY_WRITE.has(tool))
        unlistedTools.add(tool ?? "unnamed");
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
    await finishRun(id, run.buildBatchId, {
      outcome: "failed",
      summary: error instanceof Error ? error.message : String(error),
      changedFiles: null,
    });
    throw error;
  }

  const outcome = outcomeForResult(result, fireAndForget);
  const streamSeen = !fireAndForget && !result.unconfirmed && !result.timedOut;
  await finishRun(id, run.buildBatchId, {
    outcome,
    summary: (result.response ?? result.error)?.slice(0, MAX_SUMMARY_LENGTH),
    changedFiles: streamSeen && unlistedTools.size === 0 ? [...changed] : null,
  });
  return result;
}

async function finishRun(
  id: string,
  buildBatchId: string | undefined,
  update: Pick<AppRun, "outcome" | "changedFiles"> & {
    summary: string | null | undefined;
  },
): Promise<void> {
  try {
    await getDb()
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
      );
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
