import type { ActionApprovalNoticeContext } from "@agent-native/core/action";

import { emailApprovalNotice, mayShowEmail } from "./email-approval-notice.js";
import {
  listPendingJobs,
  type SendLaterPayload,
  type SnoozeJobPayload,
} from "./jobs.js";

const EMAIL_NOT_READABLE =
  "This email couldn't be read, so its subject and recipients can't be shown.";

/** Which of the person's scheduled emails an approval is about. */
export async function scheduledEmailNotice(
  doing: "Sends" | "Cancels",
  id: string,
  ctx: ActionApprovalNoticeContext,
): Promise<string | undefined> {
  if (!mayShowEmail(ctx) || !ctx.userEmail) return undefined;
  const jobId = id.startsWith("scheduled-")
    ? id.slice("scheduled-".length)
    : id;
  const job = (await listPendingJobs(ctx.userEmail)).find(
    (candidate) => candidate.id === jobId,
  );
  if (!job) return EMAIL_NOT_READABLE;
  if (job.type === "snooze") {
    const { snapshot }: Partial<SnoozeJobPayload> = JSON.parse(job.payload);
    if (!snapshot) return EMAIL_NOT_READABLE;
    const heading =
      doing === "Sends"
        ? "This is a snoozed email, not a scheduled one, so nothing will be sent:"
        : "Cancels the reminder for this snoozed email:";
    return emailApprovalNotice(heading, [
      { subject: snapshot.subject, from: snapshot.from.email },
    ]);
  }
  const email: SendLaterPayload = JSON.parse(job.payload);
  return emailApprovalNotice(`${doing} this scheduled email:`, [
    { ...email, from: null },
  ]);
}
