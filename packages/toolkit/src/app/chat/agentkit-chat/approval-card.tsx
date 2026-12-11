import type { AgentApprovalRequest } from "@agent-native/agentkit/protocol";
import { useT } from "@agent-native/core/client/i18n";
import { useState } from "react";

import {
  ApprovalCard,
  approvalDescription,
  approvalQuestion,
  approvalRequestKind,
  type ApprovalCardAction,
} from "../../agentkit/react/approval-card.js";
import { AgentApprovalPrompt } from "../../agentkit/react/components.js";
import {
  useAgentKit,
  useAgentKitControl,
  useAgentKitMutation,
  useAgentThread,
  type AgentKitRenderProps,
} from "../../agentkit/react/context.js";

type ApprovalSlotProps = AgentKitRenderProps<AgentApprovalRequest> & {
  runId: string;
};

function SimpleToolApproval({
  request,
  threadId,
  runId,
}: {
  request: AgentApprovalRequest;
  threadId: string;
  runId: string;
}) {
  const t = useT();
  const { requestComposerFocus } = useAgentKit();
  const control = useAgentKitControl(threadId);
  const thread = useAgentThread(threadId);
  const editPrompt = t("agentChat.approval.editPrompt");
  const queuedEdit = thread.queuedMessages.find(
    (message) =>
      message.metadata?.["agent-native.core.approval-edit"] === request.id,
  );
  const resolution = useAgentKitMutation(
    async (options: {
      decision: "approve" | "deny";
      requestRevision?: boolean;
    }) => {
      if (options.requestRevision) {
        if (!queuedEdit) {
          await control.queueMessage({
            text: editPrompt,
            metadata: { "agent-native.core.approval-edit": request.id },
          });
        }
      } else if (queuedEdit) {
        await control.removeQueued(queuedEdit.id);
      }
      await control.resolveApproval(runId, request.id, {
        decision: options.decision,
        optionIds: [options.decision],
      });
    },
  );
  const [pressedId, setPressedId] = useState<string>();
  const resolve = (
    actionId: string,
    decision: "approve" | "deny",
    requestRevision = false,
  ) => {
    setPressedId(actionId);
    void resolution
      .execute({ decision, requestRevision })
      .catch(() => undefined)
      .finally(() => requestComposerFocus(threadId));
  };

  const actions = (
    [
      {
        id: "approve",
        label: t("agentChat.approval.approve"),
        intent: "primary",
        onPress: () => resolve("approve", "approve"),
      },
      {
        id: "deny",
        label: t("agentChat.approval.deny"),
        onPress: () => resolve("deny", "deny"),
      },
      {
        id: "edit",
        label: t("agentChat.approval.edit"),
        onPress: () => resolve("edit", "deny", true),
      },
    ] satisfies ApprovalCardAction[]
  ).map(
    (action): ApprovalCardAction => ({
      ...action,
      pending: resolution.pending && pressedId === action.id,
    }),
  );

  return (
    <ApprovalCard
      title={approvalQuestion(request, t)}
      detail={approvalDescription(request)}
      status={t("agentChat.approval.pending")}
      actions={actions}
      busy={resolution.pending}
      error={resolution.error?.message}
    />
  );
}

export function CoreAgentKitApproval(props: ApprovalSlotProps) {
  const { value: request, runId } = props;
  const simpleToolApproval =
    approvalRequestKind(request) === "approval" &&
    !request.input &&
    (!request.options || request.options.length === 0);

  return simpleToolApproval ? (
    <SimpleToolApproval
      request={request}
      threadId={props.threadId}
      runId={runId}
    />
  ) : (
    <AgentApprovalPrompt request={request} runId={runId} />
  );
}
