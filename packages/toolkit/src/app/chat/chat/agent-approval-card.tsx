import { useT } from "@agent-native/core/client/i18n";
import { cn } from "@agent-native/toolkit/utils";
import { IconCheck } from "@tabler/icons-react";
import React from "react";

import { Button } from "../../../ui/base-ui/button.js";
import { Card } from "../../../ui/base-ui/card.js";
import {
  ApprovalCard,
  toolApprovalQuestion,
  type ApprovalCardAction,
} from "../../agentkit/react/approval-card.js";
import { AgentChoiceOptionButton } from "./agent-choice-option.js";

export interface AgentInputCardProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function AgentInputCard({
  title,
  subtitle,
  icon,
  children,
  footer,
  className,
}: AgentInputCardProps) {
  return (
    <Card
      className={cn(
        "agent-input-card mt-2 w-full max-w-[30rem] overflow-hidden",
        className,
      )}
    >
      <div className="flex items-start gap-3 px-3.5 py-3">
        {icon ? (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-fill-neutral text-fg-muted">
            {icon}
          </span>
        ) : null}
        <div className="min-w-0 pt-0.5">
          <div className="text-sm font-semibold leading-5 text-fg">{title}</div>
          {subtitle ? (
            <div className="mt-0.5 truncate text-xs text-fg-muted">
              {subtitle}
            </div>
          ) : null}
        </div>
      </div>
      {children ? (
        <div className="border-t border-line/70 px-3.5 py-3">{children}</div>
      ) : null}
      {footer ? (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line/70 bg-fill-neutral/25 px-3.5 py-2.5">
          {footer}
        </div>
      ) : null}
    </Card>
  );
}

export interface AgentApprovalCardProps {
  toolName: string;
  question: string;
  approveLabel: string;
  denyLabel: string;
  moreOptionsLabel: string;
  alwaysAllowLabel: string;
  alwaysAllowHint?: string;
  saveFailedLabel?: string;
  statusLabel?: string;
  isAlwaysAllowing?: boolean;
  onApprove?: () => void;
  onDeny: () => void;
  onAlwaysAllow?: () => void | Promise<void>;
}

export function AgentApprovalCard({
  toolName,
  question,
  approveLabel,
  denyLabel,
  moreOptionsLabel,
  alwaysAllowLabel,
  alwaysAllowHint,
  saveFailedLabel,
  statusLabel,
  isAlwaysAllowing = false,
  onApprove,
  onDeny,
  onAlwaysAllow,
}: AgentApprovalCardProps) {
  const t = useT();
  const actions: ApprovalCardAction[] = [
    ...(onApprove
      ? [
          {
            id: "approve",
            label: approveLabel,
            intent: "primary" as const,
            onPress: onApprove,
          },
        ]
      : []),
    { id: "deny", label: denyLabel, onPress: onDeny },
  ];
  return (
    <ApprovalCard
      title={question || toolApprovalQuestion(toolName, t)}
      status={statusLabel ?? t("agentChat.approval.pending")}
      className="agent-approval-card mt-2 mb-0 w-full max-w-[30rem]"
      actions={actions}
      {...(onApprove && onAlwaysAllow
        ? {
            menu: {
              label: moreOptionsLabel,
              items: [
                {
                  id: "always-allow",
                  label: alwaysAllowLabel,
                  ...(alwaysAllowHint === undefined
                    ? {}
                    : { hint: alwaysAllowHint }),
                },
              ],
              onAction: () => void onAlwaysAllow(),
            },
          }
        : {})}
      busy={isAlwaysAllowing}
      error={saveFailedLabel}
    />
  );
}

export interface AgentChoiceOption {
  value: string;
  label: string;
  description?: string;
  recommended?: boolean;
}

export interface AgentChoiceCardProps {
  question: string;
  options: AgentChoiceOption[];
  multiSelect?: boolean;
  submitLabel: string;
  skipLabel?: string;
  onSubmit: (values: string[]) => void;
  onSkip?: () => void;
}

export function AgentChoiceCard({
  question,
  options,
  multiSelect = false,
  submitLabel,
  skipLabel,
  onSubmit,
  onSkip,
}: AgentChoiceCardProps) {
  const [selected, setSelected] = React.useState<string[]>([]);

  const toggle = (value: string) => {
    setSelected((current) => {
      if (multiSelect) {
        return current.includes(value)
          ? current.filter((item) => item !== value)
          : [...current, value];
      }
      return [value];
    });
  };

  return (
    <AgentInputCard
      title={question}
      icon={<IconCheck className="size-4" />}
      className="agent-choice-card"
      footer={
        <>
          {skipLabel && onSkip ? (
            <Button
              size="sm"
              type="button"
              onClick={onSkip}
              color="gray"
              variant="ghost"
            >
              {skipLabel}
            </Button>
          ) : null}
          <Button
            size="sm"
            type="button"
            disabled={selected.length === 0}
            onClick={() => onSubmit(selected)}
            color="accent"
            variant="solid"
          >
            <IconCheck className="size-3.5" />
            {submitLabel}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-1.5">
        {options.map((option) => {
          const isSelected = selected.includes(option.value);
          return (
            <AgentChoiceOptionButton
              key={option.value}
              option={option}
              selected={isSelected}
              multiSelect={multiSelect}
              onClick={() => toggle(option.value)}
            />
          );
        })}
      </div>
    </AgentInputCard>
  );
}
