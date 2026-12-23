import {
  defineAction,
  fail,
  isOutsideAgentCall,
} from "@agent-native/core/action";
import { createFusionAgentFeed } from "@agent-native/core/server";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { getAnStudioOwner } from "../server/lib/an-studio.js";
import { runFusionAgent } from "../server/lib/app-runs.js";
import { isContainerToolsEnabled } from "../server/lib/container-tools.js";
import { sendPendingFirstPrompt } from "../server/lib/create-design-app-project.js";
import { isFullAppBuildingEnabled } from "../server/lib/full-app-lab.js";
import "../server/db/index.js";
import { readFusionApp } from "../shared/full-app.js";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: true,
  },
  description:
    "Send a freeform natural-language prompt directly to a fusion (full-app) " +
    "design's in-container coding agent. Use this to relay user requests that " +
    "are broader than a single visual tweak (new features, pages, data model " +
    "changes, bug fixes) for designs backed by a running app container. For " +
    "small scoped visual edits on a specific screen/element, prefer " +
    "queue-builder-edit + apply-builder-edits instead so edits can be batched. " +
    "To change only what a live frame shows, copy it with navigate " +
    "copyLiveFrame and edit the copy instead, unless the user asks to build. " +
    "On a design with a fusionApp the app code lives in that Builder branch: " +
    "unless the container tools are on (then use them instead), make every app code change (styles, components, source copy, data, " +
    "routes) here or through the queued-edit tools, with a precise prompt. It " +
    "streams Builder's work into the chat and returns when the screens reload. " +
    "When the canvas reports the app is waiting for its build prompt, call it " +
    "with firstPrompt: true. One delegation per request, then report what " +
    "changed. Never ask the user to connect Builder or copy a prompt. Pending " +
    "live visual edits on such a design are app code changes too: pass the " +
    "get-visual-edit-pending prompt here with visualEditRevision (the handoff " +
    "clears when Builder finishes), never through localhost source tools or " +
    "write consent. Canvas annotations (strokes and notes from Annotate) are " +
    "the user describing app changes: work out what each mark asks for and " +
    "send that change here; never edit or delete the strokes.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a fusion app."),
    prompt: z
      .string()
      .min(1)
      .optional()
      .describe(
        "The message to send to the app's coding agent. Omit with firstPrompt.",
      ),
    firstPrompt: z
      .boolean()
      .optional()
      .describe(
        "Send the app's saved build prompt from create-builder-app instead of prompt. Use when the canvas says the app is up and waiting for it.",
      ),
    visualEditRevision: z
      .number()
      .int()
      .positive()
      .optional()
      .describe(
        "When this applies a pending visual-edit handoff, its revision from get-visual-edit-pending. It is cleared only if Builder finishes without an error.",
      ),
  }),
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async ({ designId, prompt, firstPrompt, visualEditRevision }, ctx) => {
    if (!(await isFullAppBuildingEnabled(ctx))) {
      fail("Full app building is not enabled", {
        errorCode: "full_app_building_disabled",
        statusCode: 412,
      });
    }

    const access = await assertAccess("design", designId, "editor");
    const design = access.resource as typeof schema.designs.$inferSelect;
    const fusionApp = readFusionApp(design.data);
    if (!fusionApp) {
      fail("This design has no Builder app. Call create-builder-app first.", {
        errorCode: "builder_app_missing",
        statusCode: 412,
      });
    }

    if (
      !firstPrompt &&
      !isOutsideAgentCall(ctx) &&
      (await isContainerToolsEnabled()) &&
      !(await getAnStudioOwner(designId))
    ) {
      fail(
        "Make this change yourself with container-read, container-edit, container-write and container-bash, then call container-commit.",
        { errorCode: "use_container_tools", statusCode: 409 },
      );
    }

    const ownerEmail = getRequestUserEmail();
    // Delegate to the Builder coding agent as a sub-agent: its reasoning,
    // tools and file edits stream into this chat as they happen, and the
    // turn ends when the Builder agent is done (not when it was dispatched).
    const feed = createFusionAgentFeed({
      send: ctx?.send,
      agent: "Builder",
      agentCallId: `fusion-${nanoid(10)}`,
    });
    const send = {
      ...(ownerEmail ? { userEmail: ownerEmail } : {}),
      fireAndForget: false,
      timeoutMs: 15 * 60_000,
      onEvent: feed.onEvent,
    };
    let result: Awaited<ReturnType<typeof runFusionAgent>>;
    if (firstPrompt) {
      const pendingPrompt = fusionApp.pendingPrompt;
      const sent = pendingPrompt
        ? await sendPendingFirstPrompt(
            designId,
            { ...fusionApp, pendingPrompt },
            send,
            ctx,
          )
        : null;
      if (!sent) {
        return {
          sent: false,
          completed: false,
          alreadySent: true,
          message: "The build prompt was already sent to Builder.",
        };
      }
      result = sent;
    } else {
      if (!prompt) {
        fail("Pass prompt, or firstPrompt: true for the saved build prompt.", {
          errorCode: "prompt_missing",
          statusCode: 400,
        });
      }
      result = await runFusionAgent(
        { designId, kind: "interact-chat", ctx },
        {
          ...send,
          projectId: fusionApp.projectId,
          branchName: fusionApp.branchName,
          prompt,
        },
      );
    }
    const summary = feed.finish(result);

    // A full-app design's visual edits are applied here, by Builder, so
    // this is where their handoff is settled: the acknowledge action
    // is for external coding agents and is not an agent tool.
    const visualEditHandoff =
      visualEditRevision !== undefined && result.completed
        ? await settleVisualEditHandoff(designId, visualEditRevision)
        : undefined;

    return {
      sent: result.sent,
      // Only a completed run changed the app. An unconfirmed one may still be
      // running in Builder: check the screens before resending it.
      completed: result.completed === true,
      ...(result.unconfirmed ? { unconfirmed: true } : {}),
      visualEditHandoff,
      message: summary.text ?? result.response,
      changedFiles: summary.changedFiles,
      creditsUsed: summary.creditsUsed,
      error: result.error,
      next:
        summary.changedFiles.length > 0
          ? "The app's screens reload from the live container; check them before replying."
          : undefined,
    };
  },
});

export async function settleVisualEditHandoff(
  designId: string,
  revision: number,
): Promise<"cleared" | "stale"> {
  const updated = await getDb()
    .update(schema.designVisualEditPending)
    .set({
      pendingEditCount: 0,
      status: "empty",
      prompt: "",
      updatedAt: new Date().toISOString(),
    })
    .where(
      and(
        eq(schema.designVisualEditPending.designId, designId),
        eq(schema.designVisualEditPending.revision, revision),
      ),
    )
    .returning({ designId: schema.designVisualEditPending.designId });
  return updated.length > 0 ? "cleared" : "stale";
}
