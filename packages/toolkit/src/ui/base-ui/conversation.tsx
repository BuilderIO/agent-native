import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "../../utils.js";

/**
 * The reading surface of a conversation. The host controls its size, scrolling,
 * and placement of the composer.
 *
 * @import import { Conversation, ConversationTitle, ConversationGreeting, ConversationActivity, ConversationActivityTarget, ConversationMessage, ConversationMessageBody } from "@agent-native/toolkit/ui/base-ui/conversation";
 */
export function Conversation({
  className,
  ...props
}: ComponentProps<"section">) {
  return <section className={cn("conversation", className)} {...props} />;
}

/** The concise title of the open conversation. */
export function ConversationTitle({
  className,
  ...props
}: ComponentProps<"div">) {
  return <div className={cn("conversation-title", className)} {...props} />;
}

/** The opening prompt shown above the composer of a new conversation. */
export function ConversationGreeting({
  className,
  ...props
}: ComponentProps<"p">) {
  return <p className={cn("conversation-greeting", className)} {...props} />;
}

export type ConversationActivityStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "cancelled"
  | "skipped";

export interface ConversationActivityProps extends Omit<
  ComponentProps<"span">,
  "children"
> {
  label: ReactNode;
  icon?: ReactNode;
  target?: ReactNode;
  elapsed?: ReactNode;
  status?: ConversationActivityStatus;
  /** A localized description of the state, announced when it changes. */
  statusLabel?: string;
}

/** An inline summary of one action in a conversation. */
export function ConversationActivity({
  label,
  icon,
  target,
  elapsed,
  status,
  statusLabel,
  className,
  ...props
}: ConversationActivityProps) {
  const duration = elapsed && (
    <span className="conversation-activity-elapsed">{elapsed}</span>
  );
  return (
    <span
      className={cn("conversation-activity", className)}
      data-activity-status={status}
      {...props}
    >
      {icon && (
        <span className="conversation-activity-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="conversation-activity-content">
        <span className="conversation-activity-label">{label}</span>
        {target && duration ? (
          <span className="conversation-activity-meta">
            {target}
            {duration}
          </span>
        ) : (
          <>
            {target}
            {duration}
          </>
        )}
        {status && statusLabel && (
          <span className="conversation-activity-status" role="status">
            {statusLabel}
          </span>
        )}
      </span>
    </span>
  );
}

export type ConversationActivityTargetProps = useRender.ComponentProps<"span">;

/** A compact chip naming the object acted on. Use `render` for a real link. */
export function ConversationActivityTarget({
  render,
  ...props
}: ConversationActivityTargetProps) {
  return useRender({
    defaultTagName: "span",
    render,
    props: mergeProps<"span">(
      { className: "conversation-activity-target" },
      props,
    ),
  });
}

export interface ConversationMessageProps extends ComponentProps<"article"> {
  author: "user" | "assistant" | "system" | "tool" | "developer";
  editing?: boolean;
}

/** One participant's message. The user aligns to the end of the lane. */
export function ConversationMessage({
  author,
  editing,
  className,
  ...props
}: ConversationMessageProps) {
  return (
    <article
      className={cn("conversation-message", className)}
      data-role={author}
      data-editing={editing ? "true" : undefined}
      {...props}
    />
  );
}

/** The content of a message. User messages have a neutral bubble. */
export function ConversationMessageBody({
  className,
  ...props
}: ComponentProps<"div">) {
  return (
    <div className={cn("conversation-message-body", className)} {...props} />
  );
}

/** A prompt for input inside the conversation. */
export function ConversationQuestion({
  className,
  ...props
}: ComponentProps<"section">) {
  return (
    <section
      className={cn("conversation-question", "composer", className)}
      {...props}
    />
  );
}

/** Keeps the response field and step actions together as the lane narrows. */
export function ConversationQuestionFooter({
  className,
  response,
  children,
  ...props
}: ComponentProps<"div"> & { response?: ReactNode }) {
  return (
    <div className={cn("conversation-question-footer", className)} {...props}>
      {response ? (
        <div className="conversation-question-response">{response}</div>
      ) : null}
      <div className="conversation-question-actions">{children}</div>
    </div>
  );
}

/** A submitted answer receipt inside the user's message body. */
export function ConversationAnswers({
  className,
  ...props
}: ComponentProps<"dl">) {
  return <dl className={cn("conversation-answers", className)} {...props} />;
}
