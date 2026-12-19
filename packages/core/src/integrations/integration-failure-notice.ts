import { getA2AContinuationTaskOutcome } from "./a2a-continuations-store.js";
import { historyUserText } from "./history-text.js";
import { getIntegrationCampaignForTask } from "./integration-campaigns-store.js";
import {
  getPendingTask,
  requeueTaskForDelivery,
} from "./pending-tasks-store.js";
import type { IncomingMessage } from "./types.js";
import type { IntegrationResponseDeliveryTaskPayload } from "./webhook-handler.js";

export const INTEGRATION_RETRY_NOTICE =
  "My last try didn’t finish, so I’m trying again.";

export const INTEGRATION_STALLED_MESSAGE =
  "I couldn’t finish this request, so I’ve stopped trying. Anything I’d already changed is still in place. Ask me again if you’d like another try.";

type RequestPayload = {
  incoming: IncomingMessage;
  placeholderRef?: string;
  principalType?: "user" | "service";
  orgScope?: "personal";
  userHistoryText?: string;
};

function parseRequestPayload(payload: string): RequestPayload | null {
  let parsed: (Partial<RequestPayload> & { kind?: unknown }) | null;
  try {
    parsed = JSON.parse(payload);
    // coercion-ok: a payload nobody can read has no request to answer
  } catch {
    return null;
  }
  return parsed?.kind === undefined && parsed?.incoming
    ? { ...parsed, incoming: parsed.incoming }
    : null;
}

export async function queueIntegrationFailureNotice(
  taskId: string,
  failureReason: string,
  seen?: { status: string; updatedAt: number },
): Promise<"queued" | "busy" | "unavailable"> {
  const task = await getPendingTask(taskId);
  if (!task || (task.status !== "pending" && task.status !== "processing")) {
    return "busy";
  }
  if (
    seen &&
    (task.status !== seen.status || task.updatedAt !== seen.updatedAt)
  ) {
    return "busy";
  }
  const request = parseRequestPayload(task.payload);
  if (!request) return "unavailable";
  const campaign = await getIntegrationCampaignForTask(taskId);
  if (
    campaign?.status === "processing" &&
    (campaign.leaseExpiresAt ?? 0) > Date.now()
  ) {
    return "busy";
  }
  if ((await getA2AContinuationTaskOutcome(taskId)) !== "missing") {
    return "unavailable";
  }
  const notice: IntegrationResponseDeliveryTaskPayload = {
    kind: "response-delivery",
    incoming: request.incoming,
    userHistoryText:
      request.userHistoryText ?? historyUserText(request.incoming),
    message: { text: INTEGRATION_STALLED_MESSAGE, platformContext: {} },
    principalType: request.principalType ?? "user",
    ...(request.orgScope ? { orgScope: request.orgScope } : {}),
    ...(request.placeholderRef
      ? { placeholderRef: request.placeholderRef }
      : {}),
    ...(campaign ? { internalThreadId: campaign.threadId } : {}),
    campaignTerminalStatus: "failed",
    failureReason,
  };
  return (await requeueTaskForDelivery(
    task,
    JSON.stringify(notice),
    failureReason,
  ))
    ? "queued"
    : "busy";
}
