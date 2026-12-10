import { sendToAgentChat } from "@agent-native/core/client/agent-chat";
import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { type ReactNode, useCallback } from "react";

import { PromptBar } from "./composer/index.js";

export interface AgentAskPopoverProps {
  prompt: string;
  title?: string;
  label?: string;
  placeholder?: string;
  context?: string;
  className?: string;
  icon?: ReactNode;
  draftScope?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The trigger's look: `default` as a page action, `outline` in a row or group. */
  variant?: "default" | "secondary" | "outline";
  size?: "xs" | "sm";
}

export function AgentAskPopover({
  prompt,
  title,
  label,
  placeholder,
  context,
  className,
  icon,
  draftScope,
  open,
  onOpenChange,
  variant = "outline",
  size = "sm",
}: AgentAskPopoverProps) {
  const t = useT();
  const handleSubmit = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      sendToAgentChat({
        message: trimmed,
        context,
        submit: true,
        newTab: true,
      });
    },
    [context],
  );

  return (
    <PromptBar
      open={open}
      onOpenChange={onOpenChange}
      autoFocus
      requireAgentEngine
      attachmentsEnabled={false}
      draftScope={draftScope}
      initialText={prompt}
      initialTextKey={prompt}
      placeholder={
        placeholder ??
        t("agentPanel.askAgentPlaceholder", {
          defaultValue: "Tell the agent what you want to do…",
        })
      }
      showModelSelector={false}
      voiceEnabled={false}
      onSubmit={handleSubmit}
      className={className ?? "cursor-pointer"}
      trigger={
        <Button
          type="button"
          variant={
            variant === "default"
              ? "solid"
              : variant === "secondary"
                ? "soft"
                : "outline"
          }
          color={variant === "default" ? "accent" : "gray"}
          size={size === "xs" ? "sm" : "md"}
          className={className ?? "cursor-pointer"}
        >
          {icon}
          {label ?? t("agentPanel.askAgent", { defaultValue: "Ask the agent" })}
        </Button>
      }
    >
      {title ? (
        <div className="px-2 py-1 text-xs font-medium text-fg-muted">
          {title}
        </div>
      ) : null}
    </PromptBar>
  );
}
