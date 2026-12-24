import { createHash } from "node:crypto";

import { defineAction, fail } from "@agent-native/core/action";
import type { ActionRunContext } from "@agent-native/core/action";
import { matchesApprovedNotice } from "@agent-native/core/server/request-context";
import { z } from "zod";

import { requiresEmailSendApproval } from "../server/lib/automation-settings.js";
import {
  emailApprovalNotice,
  mayShowEmail,
} from "../server/lib/email-approval-notice.js";
import {
  claimQueuedDraftForSending,
  listQueuedDrafts,
  markQueuedDraftSent,
  releaseQueuedDraftClaim,
  requireQueuedDraft,
  type QueuedEmailDraft,
} from "../server/lib/queued-drafts.js";
import sendEmailAction from "./send-email.js";

function extractSentMessageId(result: unknown): string | undefined {
  if (result && typeof result === "object" && "id" in result) {
    return String((result as { id: unknown }).id);
  }
  if (typeof result !== "string") return undefined;
  try {
    const parsed = JSON.parse(result);
    if (parsed?.id) return String(parsed.id);
  } catch {}
  return result.match(/\bid:\s*([^)]+)/)?.[1]?.trim();
}

type SendOutcome =
  | {
      outcome: "sent";
      id: string;
      sentMessageId?: string;
      draft: QueuedEmailDraft;
    }
  | { outcome: "skipped"; id: string; reason: string }
  | { outcome: "failed"; id: string; error: string };

/** The drafts a call sends, as they are now. */
async function readDrafts(args: {
  all?: boolean | undefined;
  id?: string | undefined;
  limit?: number | undefined;
}): Promise<QueuedEmailDraft[]> {
  if (args.all) {
    return listQueuedDrafts({
      scope: "review",
      status: "active",
      limit: args.limit ?? 50,
    });
  }
  return args.id ? [(await requireQueuedDraft(args.id)).draft] : [];
}

/** Which drafts, each in which state: a long list doesn't show all of them. */
function draftsVersion(drafts: QueuedEmailDraft[]): string {
  const states = drafts.map(({ id, updatedAt }) => `${id}:${updatedAt}`).sort();
  return createHash("sha256")
    .update(states.join("\n"))
    .digest("hex")
    .slice(0, 12);
}

// The last change stands for what the notice doesn't show of a draft: its body
// and the sending account.
function draftsNotice(all: boolean, drafts: QueuedEmailDraft[]): string {
  const single = all ? undefined : drafts[0];
  const inactive = single?.status === "sent" || single?.status === "dismissed";
  const heading = all
    ? `Sends the queued drafts assigned to you (${drafts.length} now):`
    : inactive
      ? `This draft is already ${single.status}, so nothing will be sent:`
      : "Sends this queued draft:";
  const notice = emailApprovalNotice(heading, drafts);
  if (drafts.length === 0) return notice;
  const changed = Math.max(...drafts.map((draft) => draft.updatedAt));
  const time = new Date(changed).toISOString().replace(/T(.*)Z/, " $1 UTC");
  const version = all ? ` (version ${draftsVersion(drafts)})` : "";
  return `${notice}\n\nLast changed: ${time}${version}`;
}

async function sendOne(
  id: string,
  unchangedSince: number | undefined,
  actionContext?: ActionRunContext,
): Promise<SendOutcome> {
  const claim = await claimQueuedDraftForSending(id, unchangedSince);
  if (!claim.claimed) {
    if (claim.reason === "sent") {
      return { outcome: "skipped", id, reason: "Already sent." };
    }
    if (claim.reason === "sending") {
      return {
        outcome: "skipped",
        id,
        reason: "Already being sent by another request.",
      };
    }
    if (claim.reason === "changed") {
      return {
        outcome: "failed",
        id,
        error: "The draft changed, so it was not sent.",
      };
    }
    return { outcome: "skipped", id, reason: "No longer active." };
  }

  const { ctx, draft, claimId, priorStatus } = claim;
  try {
    const result = await sendEmailAction.run(
      {
        to: draft.to,
        cc: draft.cc || undefined,
        bcc: draft.bcc || undefined,
        subject: draft.subject,
        body: draft.body,
        account: draft.accountEmail || undefined,
      },
      actionContext,
    );

    if (typeof result === "string" && result.startsWith("Error")) {
      throw new Error(result);
    }

    const sentMessageId = extractSentMessageId(result);
    const updated = await markQueuedDraftSent(id, ctx, claimId, sentMessageId);
    return { outcome: "sent", id, sentMessageId, draft: updated };
  } catch (err) {
    await releaseQueuedDraftClaim(id, ctx, claimId, priorStatus);
    return {
      outcome: "failed",
      id,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export default defineAction({
  description:
    "Send one queued email draft, or send all active queued drafts assigned to the current user.",
  schema: z.object({
    id: z.string().optional().describe("Queued draft ID to send"),
    all: z.coerce
      .boolean()
      .optional()
      .describe("Send all active queued drafts assigned to me"),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(50)
      .optional()
      .describe("Maximum drafts to send when all=true"),
  }),
  needsApproval: (_args, ctx?: ActionRunContext) =>
    requiresEmailSendApproval(ctx),
  approvalNotice: async (args, ctx) => {
    if (!mayShowEmail(ctx) || (!args.all && !args.id)) return undefined;
    return draftsNotice(args.all === true, await readDrafts(args));
  },
  mcpTool: "search",
  run: async (args, ctx) => {
    if (!args.all && !args.id) {
      fail("Provide id, or set all=true.", {
        errorCode: "queued_draft_required",
        statusCode: 400,
      });
    }
    const drafts = await readDrafts(args);
    const approved = matchesApprovedNotice(() =>
      draftsNotice(args.all === true, drafts),
    );
    if (approved === false) {
      fail(
        "The queued drafts changed after they were approved, so nothing was sent.",
        { errorCode: "queued_draft_changed_after_approval" },
      );
    }

    if (drafts.length === 0) {
      return {
        sent: [],
        failed: [],
        message: "No active queued drafts to send.",
      };
    }

    const sent: Array<Extract<SendOutcome, { outcome: "sent" }>> = [];
    const failed: Array<{ id: string; error: string }> = [];

    for (const { id, updatedAt } of drafts) {
      const result = await sendOne(id, approved ? updatedAt : undefined, ctx);
      if (result.outcome === "sent") {
        sent.push(result);
      } else if (result.outcome === "failed") {
        failed.push({ id: result.id, error: result.error });
      }
      // "skipped" (already sent / already sending / no longer active)
      // reports cleanly by simply not appearing in either list — re-running
      // an already-sent draft is a clean no-op, not an error.
    }

    if (failed.length > 0 && sent.length === 0) {
      const failures = failed
        .map(({ id, error }) => `${id}: ${error}`)
        .join("; ");
      fail(
        `Failed to send queued draft${failed.length === 1 ? "" : "s"}: ${failures}`,
        {
          errorCode: "queued_draft_send_failed",
        },
      );
    }

    return { sent, failed };
  },
});
