import { useT } from "@agent-native/core/client/i18n";
import type { ReviewComment } from "@agent-native/core/review";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemMedia,
  ItemTitle,
} from "@agent-native/toolkit/ui/base-ui/item";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import {
  Tooltip,
  TooltipPopup,
  TooltipProvider,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  CheckCircledIcon,
  CircleBackslashIcon,
  ExclamationTriangleIcon,
} from "@radix-ui/react-icons";
import type { ReviewAgentRequest } from "@shared/review-agent";
import { IconBulb, IconMessageCheck } from "@tabler/icons-react";
import { useEffect, useState, type ReactNode } from "react";

import {
  freshResultRemainingMs,
  reviewAgentModelName,
  shouldShowStatus,
  statusPresentation,
  type ReviewAgentStatusIcon,
} from "@/lib/review-agent/review-agent-status";

interface ThreadForStatus {
  root: ReviewComment;
  replies: readonly ReviewComment[];
}

export interface ReviewAgentRequestStatusProps {
  className?: string | undefined;
  /** The latest request for the thread. */
  request: ReviewAgentRequest | undefined;
  thread: ThreadForStatus;
  /** This tab is starting a run; shown at once, before the request exists. */
  starting?: boolean | undefined;
  startingAgentName?: string | null | undefined;
  stopping?: boolean | undefined;
  onStop?: ((request: ReviewAgentRequest) => void) | undefined;
  onOpen?: ((request: ReviewAgentRequest) => void) | undefined;
  onRetry?: ((request: ReviewAgentRequest) => void) | undefined;
}

function StatusIcon({ icon }: { icon: ReviewAgentStatusIcon }) {
  switch (icon) {
    case "spinner":
      return <Spinner />;
    case "replied":
      return <IconMessageCheck aria-hidden />;
    case "suggested":
      return <IconBulb aria-hidden />;
    case "applied":
      return <CheckCircledIcon aria-hidden />;
    case "needs-input":
      return <ExclamationTriangleIcon aria-hidden />;
    case "failed":
      return <ExclamationTriangleIcon className="text-fg-danger" aria-hidden />;
    case "cancelled":
      return <CircleBackslashIcon aria-hidden />;
  }
}

function StatusFrame({
  status,
  className,
  icon,
  title,
  children,
}: {
  status: string;
  className: string | undefined;
  icon: ReactNode;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Item
      size="xs"
      role="status"
      data-review-agent-status={status}
      className={className}
    >
      <ItemMedia>{icon}</ItemMedia>
      <ItemContent>{title}</ItemContent>
      {children ? <ItemActions>{children}</ItemActions> : null}
    </Item>
  );
}

/**
 * One row in the thread card: what the agent is doing on this thread, with the
 * few actions that status allows. It is chrome-free on purpose; the agent's
 * reply in the thread is the lasting record, so a finished run's row expires.
 */
export function ReviewAgentRequestStatus({
  className,
  request,
  thread,
  starting = false,
  startingAgentName = null,
  stopping = false,
  onStop,
  onOpen,
  onRetry,
}: ReviewAgentRequestStatusProps) {
  const t = useT();
  const [, setClock] = useState(0);
  const status = request?.status;
  const updatedAt = request?.updatedAt;
  useEffect(() => {
    if (status === undefined || updatedAt === undefined) return;
    const remaining = freshResultRemainingMs({ status, updatedAt }, Date.now());
    if (remaining === null || remaining <= 0) return;
    const timer = setTimeout(
      () => setClock((tick) => tick + 1),
      remaining + 50,
    );
    return () => clearTimeout(timer);
  }, [status, updatedAt]);

  if (starting) {
    return (
      <StatusFrame
        status="starting"
        className={className}
        icon={<Spinner />}
        title={
          <ItemTitle>
            {t("review.agent.working", {
              agent: startingAgentName ?? t("review.agent.fallbackName"),
            })}
          </ItemTitle>
        }
      />
    );
  }
  if (!request || !shouldShowStatus(request, thread, Date.now())) return null;

  const presentation = statusPresentation(request);
  const agent = reviewAgentModelName(request) ?? t("review.agent.fallbackName");
  const label = presentation.namesAgent
    ? t(presentation.labelKey, { agent })
    : t(presentation.labelKey);
  return (
    <StatusFrame
      status={request.status}
      className={className}
      icon={<StatusIcon icon={presentation.icon} />}
      title={
        presentation.tooltipKey ? (
          <TooltipProvider delay={300}>
            <Tooltip>
              <TooltipTrigger render={<ItemTitle tabIndex={0} />}>
                {label}
              </TooltipTrigger>
              <TooltipPopup>{t(presentation.tooltipKey)}</TooltipPopup>
            </Tooltip>
          </TooltipProvider>
        ) : (
          <ItemTitle>{label}</ItemTitle>
        )
      }
    >
      {presentation.canRetry && onRetry ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onRetry(request)}
          color="gray"
        >
          {t("review.agent.retry")}
        </Button>
      ) : null}
      {presentation.canOpenChat && onOpen ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onOpen(request)}
          color="gray"
        >
          {t("review.agent.openChat")}
        </Button>
      ) : null}
      {presentation.canCancel && onStop ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={stopping}
          onClick={() => onStop(request)}
          color="gray"
        >
          {t("review.agent.cancel")}
        </Button>
      ) : null}
    </StatusFrame>
  );
}
