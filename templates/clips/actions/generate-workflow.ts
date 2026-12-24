import { randomUUID } from "node:crypto";

import { defineAction, fail } from "@agent-native/core/action";
import {
  compareAndSetManyAppState,
  readAppState,
  writeAppState,
} from "@agent-native/core/application-state";
import { assertAccess } from "@agent-native/core/sharing";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { canViewWhileRedacting } from "../server/lib/pending-redactions.js";
import { assertRecordingNotExpired } from "../server/lib/recording-read-access.js";
import { viewerCuts } from "../server/lib/viewer-cuts.js";
import { withFullVideoAiInstructions } from "../shared/clips-ai-prefs.js";
import {
  isRecentWorkflowGeneration,
  WorkflowKindSchema,
} from "../shared/workflow.js";
import { readIncludeFullVideoInAi } from "./lib/clips-ai-prefs.js";

const KIND_PROMPTS = {
  pr: `Compose a pull-request description. Include:
- **Summary** (2–3 bullets)
- **Changes** (bulleted list from the recording)
- **Test plan** (how to verify)
Output GitHub-flavored markdown.`,
  sop: `Compose a Standard Operating Procedure (SOP). Include:
- **Purpose**
- **Prerequisites**
- **Steps** (numbered, with any commands/URLs called out)
- **Troubleshooting** (optional)
Output markdown.`,
  ticket: `Compose a bug/issue ticket. Include:
- **Title** (one line)
- **Steps to reproduce** (numbered)
- **Expected behavior**
- **Actual behavior**
- **Severity**
Output markdown.`,
  email: `Compose an email summarizing the recording. Include:
- Subject line (prefix with "Subject: ")
- Greeting
- Summary paragraph
- Next steps / action items
Keep it concise, warm, and professional.`,
} as const;

const workflowGenerationLocks = new Set<string>();

export default defineAction({
  description:
    "Ask the agent to generate a structured workflow doc (pr/sop/ticket/email) from this recording's transcript (and the full video when Include full video is enabled). The agent saves the result with complete-workflow.",
  schema: z.object({
    recordingId: z.string().describe("Recording ID"),
    kind: WorkflowKindSchema.describe("Workflow kind"),
    openInChat: z
      .boolean()
      .optional()
      .describe("Open the user-visible agent chat for this request"),
  }),
  mcpTool: "search",
  run: async (args, ctx) => {
    const access = assertRecordingNotExpired(
      await assertAccess("recording", args.recordingId, "viewer"),
    );

    const stateKey = `clips-workflow-${args.recordingId}`;
    if (workflowGenerationLocks.has(stateKey)) {
      return {
        queued: false,
        duplicate: true,
        recordingId: args.recordingId,
        kind: args.kind,
        stateKey,
      };
    }
    workflowGenerationLocks.add(stateKey);

    try {
      const db = getDb();
      const [rec] = await db
        .select()
        .from(schema.recordings)
        .where(eq(schema.recordings.id, args.recordingId))
        .limit(1);
      if (!rec) throw new Error(`Recording not found: ${args.recordingId}`);

      if (
        !canViewWhileRedacting(access.role) &&
        viewerCuts(rec.editsJson, rec.ownerEmail) !== "original"
      )
        fail("This clip isn't available right now.", {
          errorCode: "recording_unavailable",
          statusCode: 403,
        });
      const [transcript] = await db
        .select()
        .from(schema.recordingTranscripts)
        .where(eq(schema.recordingTranscripts.recordingId, args.recordingId))
        .limit(1);

      const includeFullVideoInAi = await readIncludeFullVideoInAi();

      const existing = await readAppState(stateKey);
      if (isRecentWorkflowGeneration(existing)) {
        return {
          queued: false,
          duplicate: true,
          recordingId: args.recordingId,
          kind: existing?.kind ?? args.kind,
          stateKey,
        };
      }

      const requestKey = `clips-ai-request-${args.recordingId}`;
      const existingRequest = await readAppState(requestKey);
      const requestedAt = new Date().toISOString();
      const requestId = randomUUID();
      const requestedBy = ctx?.userEmail?.trim().toLowerCase();
      const workflowState = {
        kind: args.kind,
        status: "generating",
        recordingId: args.recordingId,
        requestedAt,
        requestId,
        ...(requestedBy ? { requestedBy } : {}),
      };

      const baseMessage =
        `Generate a ${args.kind.toUpperCase()} workflow document from recording ${args.recordingId} ` +
        `(title: "${rec.title}"). Read the transcript from this request's context. ` +
        `${KIND_PROMPTS[args.kind]} ` +
        `Then call complete-workflow with recordingId "${args.recordingId}", ` +
        `the exact requestedAt and requestId "${requestId}" from this request's context, ` +
        `and the final markdown. ` +
        `Do not report completion unless that action returns saved: true. ` +
        `Finish by replying in chat with the same generated markdown.`;

      const request = {
        kind: "generate-workflow" as const,
        workflowKind: args.kind,
        recordingId: args.recordingId,
        requestedAt,
        requestId,
        ...(requestedBy ? { requestedBy } : {}),
        recordingTitle: rec.title,
        recordingDescription: rec.description,
        transcriptStatus: transcript?.status ?? "pending",
        transcriptText: transcript?.fullText ?? "",
        stateKey,
        instructions: KIND_PROMPTS[args.kind],
        includeFullVideoInAi,
        openInChat: args.openInChat === true,
        message: withFullVideoAiInstructions(
          baseMessage,
          args.recordingId,
          includeFullVideoInAi,
        ),
      };

      const claimed = await compareAndSetManyAppState([
        {
          key: stateKey,
          expectedValue: existing,
          nextValue: workflowState,
        },
        {
          key: requestKey,
          expectedValue: existingRequest,
          nextValue: request,
        },
      ]);
      if (!claimed) {
        const current = await readAppState(stateKey);
        if (isRecentWorkflowGeneration(current)) {
          return {
            queued: false,
            duplicate: true,
            recordingId: args.recordingId,
            kind: current?.kind ?? args.kind,
            stateKey,
          };
        }
        return {
          queued: false,
          duplicate: false,
          retry: true,
          reason: "claim-contended",
          recordingId: args.recordingId,
          kind: args.kind,
          stateKey,
        };
      }

      await writeAppState("refresh-signal", { ts: Date.now() });

      console.log(
        `Delegation queued: generate-workflow (${args.kind}) for ${args.recordingId}`,
      );
      return {
        queued: true,
        recordingId: args.recordingId,
        kind: args.kind,
        stateKey,
        includeFullVideoInAi,
      };
    } finally {
      workflowGenerationLocks.delete(stateKey);
    }
  },
});
