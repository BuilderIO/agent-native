import type { AgentApprovalRequest } from "@agent-native/agentkit/protocol";
import { IconChevronDown, IconShieldCheck } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { ActionButton, Menu } from "../../../agentkit.js";
import { Badge } from "../../../ui/base-ui/badge.js";
import { ItemMedia } from "../../../ui/base-ui/item.js";
import { cn } from "../../../utils.js";

const SESSION_REPLAY_MASK_PROPS = { "data-an-mask": "" } as const;
const STRUCTURED_APPROVAL_COPY = /(?:^|\n)\s*(?:```|\{|\[)/;

export type ApprovalDecision = "approve" | "deny";

// The protocol gives an option no decision of its own, so its id is the only
// signal. Anything other than a refusal is a way of approving ("Allow once",
// "Delete branches").
const DENY_OPTION_IDS = new Set(["deny", "cancel", "reject", "decline", "no"]);

export function approvalOptionDecision(option: {
  id: string;
}): ApprovalDecision {
  return DENY_OPTION_IDS.has(option.id.trim().toLowerCase())
    ? "deny"
    : "approve";
}

/**
 * How a request renders: "approval" is one-click buttons, "choice" is a
 * pick-then-submit list. A kind-less request with options means a choice
 * list, so only the bare approve/deny pair reads as an approval there.
 */
export function approvalRequestKind(
  request: Pick<AgentApprovalRequest, "kind" | "input" | "options">,
): "approval" | "choice" | "input" {
  const optionIds = (request.options ?? []).map((option) => option.id);
  if (request.kind === "approval" || request.kind === "choice") {
    return request.kind;
  }
  if (optionIds.length > 0) {
    return request.kind === undefined &&
      optionIds.length === 2 &&
      optionIds.includes("approve") &&
      optionIds.includes("deny")
      ? "approval"
      : "choice";
  }
  // An input request with nothing to fill in has only approve or deny left.
  return request.input ? "input" : "approval";
}

type ApprovalTranslate = (
  key: string,
  options?: Record<string, unknown>,
) => string;

function approvalToolLabel(toolName: unknown): string | undefined {
  if (
    typeof toolName !== "string" ||
    !/^[A-Za-z0-9_][A-Za-z0-9._:-]*$/.test(toolName)
  ) {
    return undefined;
  }

  const name = toolName.startsWith("mcp__")
    ? (toolName.split("__").filter(Boolean).at(-1) ?? toolName)
    : toolName;
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[._:-]+/g, " ")
    .trim()
    .toLowerCase();
}

export function toolApprovalQuestion(toolName: unknown, t?: ApprovalTranslate) {
  const tool =
    approvalToolLabel(toolName) ||
    (t ? t("agentChat.approval.action") : "the requested action");
  return t
    ? t("agentChat.approval.question", { tool })
    : `Approve to run ${tool}?`;
}

export function approvalQuestion(
  request: AgentApprovalRequest,
  t?: ApprovalTranslate,
) {
  const title = request.title.trim();
  if (
    title &&
    !STRUCTURED_APPROVAL_COPY.test(title) &&
    title !== "Approve this tool call?" &&
    (request.metadata?.actionQuestion === true ||
      request.metadata?.input === undefined)
  ) {
    return title;
  }
  return toolApprovalQuestion(request.metadata?.toolName, t);
}

export function approvalDescription(request: AgentApprovalRequest) {
  const description = request.description?.trim();
  const { toolName, toolCallId } = request.metadata ?? {};
  if (
    !description ||
    STRUCTURED_APPROVAL_COPY.test(description) ||
    description === toolName ||
    (typeof toolName === "string" &&
      typeof toolCallId === "string" &&
      description === `${toolName} · ${toolCallId}`)
  ) {
    return undefined;
  }
  return description;
}

export interface ApprovalCardAction {
  id: string;
  label: string;
  intent?: "primary" | "neutral" | "danger";
  disabled?: boolean;
  pending?: boolean;
  onPress: () => void;
}

export interface ApprovalCardMenuItem {
  id: string;
  label: string;
  hint?: string;
}

export interface ApprovalCardProps {
  title: string;
  status: string;
  detail?: string | undefined;
  icon?: ReactNode;
  actions: readonly ApprovalCardAction[];
  /** Extra choices split off the primary action. Items are text only. */
  menu?: {
    label: string;
    items: readonly ApprovalCardMenuItem[];
    onAction: (id: string) => void;
  };
  busy?: boolean;
  error?: ReactNode;
  /** Fields or a choice list above the actions. */
  children?: ReactNode;
  className?: string;
}

export function ApprovalCard({
  title,
  status,
  detail,
  icon,
  actions,
  menu,
  busy = false,
  error,
  children,
  className,
}: ApprovalCardProps) {
  const actionRow = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {actions.map((action) => {
        const button = (
          <ActionButton
            key={action.id}
            size="default"
            intent={action.intent ?? "neutral"}
            emphasis={
              action.intent === "primary" || action.intent === "danger"
                ? "solid"
                : "outline"
            }
            {...(menu && action.intent === "primary"
              ? { className: "rounded-e-none" }
              : {})}
            disabled={busy || action.disabled === true}
            pending={action.pending === true}
            data-approval-action={action.id}
            onPress={action.onPress}
          >
            {action.label}
          </ActionButton>
        );
        if (!menu || action.intent !== "primary") return button;
        return (
          <div key={action.id} className="inline-flex items-stretch">
            {button}
            <Menu
              align="end"
              onAction={(id) => menu.onAction(String(id))}
              items={menu.items.map((item) => ({
                id: item.id,
                // A title attribute never reaches keyboard or touch users.
                label: item.hint ? (
                  <span className="flex min-w-0 flex-col">
                    <span>{item.label}</span>
                    <span className="text-xs text-fg-muted">{item.hint}</span>
                  </span>
                ) : (
                  item.label
                ),
                disabled: busy,
              }))}
              trigger={
                // Same component as the button beside it, so an app that swaps
                // in its own button gets one matching pair.
                <ActionButton
                  size="default"
                  intent="primary"
                  emphasis="solid"
                  aria-label={menu.label}
                  disabled={busy}
                  className="rounded-s-none border-0 border-s border-solid border-current/25 px-2"
                >
                  <IconChevronDown aria-hidden="true" className="size-4" />
                </ActionButton>
              }
            />
          </div>
        );
      })}
    </div>
  );
  return (
    <section
      className={cn(
        "agentkit-approval overflow-hidden rounded-panel border border-line bg-surface-raised text-fg",
        className,
      )}
      aria-label={title}
      aria-busy={busy || undefined}
    >
      <div className="grid gap-2 px-3 py-3">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <ItemMedia framed>
            {icon ?? <IconShieldCheck aria-hidden="true" className="size-4" />}
          </ItemMedia>
          <Badge color="gray" className="max-w-full">
            <span className="truncate whitespace-nowrap" title={status}>
              {status}
            </span>
          </Badge>
        </div>
        <p className="m-0 whitespace-pre-line text-sm font-medium wrap-anywhere">
          {title}
        </p>
        {detail ? (
          <p className="m-0 text-xs text-fg-muted wrap-anywhere">{detail}</p>
        ) : null}
      </div>
      {children ? (
        <div className="agentkit-approval-body grid gap-3 px-3 pb-3">
          {children}
        </div>
      ) : null}
      <div className="agentkit-approval-footer border-t border-line px-3 py-2">
        {actionRow}
      </div>
      {error ? (
        <p
          {...SESSION_REPLAY_MASK_PROPS}
          role="alert"
          className="agentkit-command-error m-0 block px-3 pb-3 text-xs"
        >
          {error}
        </p>
      ) : null}
    </section>
  );
}
