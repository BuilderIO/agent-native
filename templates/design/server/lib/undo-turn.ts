import { fail, type ActionRunContext } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";

import { readFusionApp } from "../../shared/full-app.js";
import { schema } from "../db/index.js";
import { requireAnStudio } from "./an-studio.js";
import {
  assertNoRunningAppRun,
  listAppRuns,
  rejectableRunId,
  runFusionAgent,
  undoableRunIds,
} from "./app-runs.js";
import { isFullAppBuildingEnabled } from "./full-app-lab.js";
import { failureMessage } from "./fusion-errors.js";

const UNDO_MAX_WAIT_MS = 5 * 60_000;

export async function undoAgentTurn(
  input: { designId: string; runId: string; latestOnly: boolean },
  ctx: ActionRunContext | undefined,
) {
  if (!(await isFullAppBuildingEnabled(ctx))) {
    fail("Full app building is not enabled", {
      errorCode: "full_app_building_disabled",
      statusCode: 412,
    });
  }
  await requireAnStudio();
  const access = await assertAccess("design", input.designId, "editor");
  const design = access.resource as typeof schema.designs.$inferSelect;
  const fusionApp = readFusionApp(design.data);
  if (!fusionApp?.draftBranchId) {
    fail("This design has no draft of its own to act on.", {
      errorCode: "builder_draft_missing",
      statusCode: 412,
    });
  }

  await assertNoRunningAppRun(input.designId);
  const runs = await listAppRuns(input.designId, 50);
  const run = runs.find((candidate) => candidate.id === input.runId);
  if (!run || !undoableRunIds(runs).includes(run.id)) {
    fail(
      "Only a completed agent turn that is not already undone can be undone.",
      {
        errorCode: "run_not_undoable",
        statusCode: 409,
      },
    );
  }
  const latest = rejectableRunId(runs) === run.id;
  if (input.latestOnly && !latest) {
    fail(
      "Only the latest turn can be rejected. Ask the agent to undo this one.",
      { errorCode: "run_not_latest", statusCode: 409 },
    );
  }

  const what = run.summary ? `\n\nThat turn: ${run.summary}` : "";
  const files = run.changedFiles?.length
    ? `\n\nFiles it changed: ${run.changedFiles.join(", ")}`
    : "";
  const prompt = latest
    ? "The user rejected your last turn. Revert the commits that turn made " +
      `on this branch and leave everything before it untouched.${what}${files}`
    : "The user wants one earlier turn undone. Revert only what that turn " +
      "changed, keep every later turn's work, and sort out any overlap " +
      `yourself.${what}${files}`;

  const result = await runFusionAgent(
    { designId: input.designId, kind: "reject", undoesRunId: run.id, ctx },
    {
      projectId: fusionApp.projectId,
      branchName: fusionApp.branchName,
      prompt,
      fireAndForget: false,
      timeoutMs: UNDO_MAX_WAIT_MS,
    },
  );
  if (!result.sent) {
    fail(failureMessage(result.error ?? "The request was not sent"), {
      errorCode: "fusion_reject_failed",
      statusCode: 502,
    });
  }
  return {
    completed: result.completed === true,
    ...(result.unconfirmed ? { unconfirmed: true } : {}),
    ...(result.error ? { error: failureMessage(result.error) } : {}),
  };
}
