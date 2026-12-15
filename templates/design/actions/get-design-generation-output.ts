import { defineAction } from "@agent-native/core/action";
import {
  callerHasThreadAccess,
  getCurrentTurnRunEventsForThread,
  getCurrentTurnRunIdsForThread,
  getRunStatus,
  getRunTurnRef,
} from "@agent-native/core/server";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import { resolveAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import {
  classifyGenerationAttemptMarker,
  readGenerationAttemptMarker,
} from "../shared/generation-attempt-marker.js";
import { classifyDesignGenerationOutput } from "../shared/generation-output-receipt.js";
import { isDesignGenerationAttemptId } from "../shared/generation-provenance.js";
import "../server/db/index.js";

export default defineAction({
  description:
    "Read whether one completed generation saved output, or capture the current Design generation marker for verification.",
  schema: z.object({
    designId: z.string().min(1).describe("Design project ID."),
    runId: z
      .string()
      .min(1)
      .optional()
      .describe("Final run ID for the completed turn."),
    turnId: z
      .string()
      .min(1)
      .optional()
      .describe("Stable turn ID for that run."),
    baselineAttemptId: z
      .string()
      .max(128)
      .optional()
      .describe(
        "Only when runId and turnId are absent: the design's generation attempt marker when the run was submitted, or an empty string when it had none.",
      ),
    readBaseline: z
      .boolean()
      .optional()
      .describe(
        "When true, return the current marker instead of checking output.",
      ),
  }),
  http: { method: "GET" },
  readOnly: true,
  agentTool: false,
  uiOnly: true,
  run: async ({ designId, runId, turnId, baselineAttemptId, readBaseline }) => {
    try {
      const access = await resolveAccess("design", designId);
      if (!access) return { status: "unknown" as const };

      if (
        readBaseline === true &&
        runId === undefined &&
        turnId === undefined
      ) {
        const marker = readGenerationAttemptMarker(
          (access.resource as { data?: unknown } | null)?.data,
        );
        return marker.status === "readable"
          ? { status: "baseline" as const, attemptId: marker.attemptId }
          : { status: "unknown" as const };
      }

      if (runId === undefined && turnId === undefined) {
        if (baselineAttemptId === undefined) {
          return { status: "unknown" as const };
        }
        if (
          baselineAttemptId !== "" &&
          !isDesignGenerationAttemptId(baselineAttemptId)
        ) {
          return { status: "unknown" as const };
        }
        return {
          status: classifyGenerationAttemptMarker(
            baselineAttemptId === "" ? null : baselineAttemptId,
            readGenerationAttemptMarker(
              (access.resource as { data?: unknown } | null)?.data,
            ),
          ),
        };
      }
      if (!runId || !turnId) return { status: "unknown" as const };

      const runRef = await getRunTurnRef(runId);
      const viewerEmail = getRequestUserEmail()?.trim().toLowerCase();
      if (
        !runRef ||
        runRef.turnId !== turnId ||
        !viewerEmail ||
        !(await callerHasThreadAccess(viewerEmail, runRef.threadId, "viewer", {
          orgId: getRequestOrgId(),
        }))
      ) {
        return { status: "unknown" as const };
      }

      const [runStatus, events, runIds] = await Promise.all([
        getRunStatus(runId),
        getCurrentTurnRunEventsForThread(runRef.threadId, runRef.turnId),
        getCurrentTurnRunIdsForThread(runRef.threadId, runRef.turnId),
      ]);

      const status = classifyDesignGenerationOutput({
        designId,
        runId,
        runStatus,
        runIds,
        events,
      });
      return {
        status,
      };
    } catch {
      return { status: "unknown" as const };
    }
  },
});
