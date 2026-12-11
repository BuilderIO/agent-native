import { trackEvent } from "@agent-native/core/client/analytics";
import { appPath } from "@agent-native/core/client/api-path";
import { useT } from "@agent-native/core/client/i18n";
import { useActionMutation } from "@agent-native/core/client/use-action";
import {
  agentLinkExpiresAt,
  isAgentLinkExpiring,
} from "@agent-native/toolkit/app/sharing/agent-link-expiry";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import {
  buildAgentShareDeepLink,
  type AgentShareDestination,
} from "@agent-native/toolkit/sharing";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { CheckIcon, ChevronDownIcon, Link2Icon } from "@radix-ui/react-icons";
import { useEffect, useRef, useState, type ReactNode } from "react";

export interface ShareSendToItem {
  id: string;
  label: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
}

export interface ShareSendTo {
  openInAgent?: (destination: AgentShareDestination) => void;
  items?: ShareSendToItem[];
  copyAgentPrompt?: () => unknown;
  openMcpSettings?: () => void;
}

export interface AgentReadInfo {
  actions: string[];
  idParam: string;
  label: string;
}

export function CopyLinkButton({
  value,
  title,
  resourceType,
  resourceId,
}: {
  value: string;
  title?: string | undefined;
  resourceType: string;
  resourceId: string;
}) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    },
    [],
  );
  const copy = async () => {
    if (!(await writeClipboardText(value))) {
      toast.add({
        type: "error",
        title: t("agentChat.share.copyLinkFailed"),
      });
      return;
    }
    trackEvent("share_link_copied", {
      resource_type: resourceType,
      resource_id: resourceId,
      link_type: "share",
    });
    setCopied(true);
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setCopied(false), 1600);
  };
  return (
    <Button
      variant="outline"
      color="gray"
      size="lg"
      title={title}
      onClick={() => void copy()}
    >
      {copied ? (
        <CheckIcon aria-hidden="true" />
      ) : (
        <Link2Icon aria-hidden="true" />
      )}
      {copied ? t("agentChat.share.copied") : t("agentChat.share.copyLink")}
    </Button>
  );
}

export function useAgentReadSendTo({
  sendTo,
  agentRead,
  resourceType,
  resourceId,
  shareUrl,
}: {
  sendTo: ShareSendTo | undefined;
  agentRead: AgentReadInfo | undefined;
  resourceType: string;
  resourceId: string;
  shareUrl: string | undefined;
}): ShareSendTo | undefined {
  const t = useT();
  if (!agentRead || (sendTo?.openInAgent && sendTo.copyAgentPrompt)) {
    return sendTo;
  }
  const prompt = () => {
    const origin = window.location.origin;
    return t("agentChat.share.agentReadPrompt", {
      label: agentRead.label,
      url: shareUrl ?? window.location.href,
      mcpUrl: new URL(appPath("/mcp"), origin).href,
      connectUrl: new URL(appPath("/mcp/connect"), origin).href,
      actions: agentRead.actions.join(", "),
      idParam: agentRead.idParam,
      id: resourceId,
    });
  };
  return {
    ...sendTo,
    openInAgent:
      sendTo?.openInAgent ??
      ((destination) => {
        trackEvent("agent_share_opened", {
          resource_type: resourceType,
          resource_id: resourceId,
          destination,
        });
        window.location.assign(buildAgentShareDeepLink(destination, prompt()));
      }),
    copyAgentPrompt:
      sendTo?.copyAgentPrompt ??
      (async () => {
        if (!(await writeClipboardText(prompt()))) {
          toast.add({
            type: "error",
            title: t("agentChat.share.copyAgentPromptFailed"),
          });
          return false;
        }
        trackEvent("share_link_copied", {
          resource_type: resourceType,
          resource_id: resourceId,
          link_type: "agent_prompt",
        });
        toast.add({
          type: "success",
          title: t("agentChat.share.copiedAgentPrompt"),
        });
        return true;
      }),
  };
}

type AgentLinkState =
  | { status: "idle" }
  | { status: "pending" }
  | { status: "ready"; url: string; expiresAt: number | null }
  | { status: "error" };

function isAgentLinkStale(state: AgentLinkState): boolean {
  return state.status === "ready" && isAgentLinkExpiring(state.expiresAt);
}

export function ShareSendToMenu({
  resourceType,
  resourceId,
  sendTo,
  agentReadable,
  agentLinkLabel,
}: {
  resourceType: string;
  resourceId: string;
  sendTo: ShareSendTo | undefined;
  agentReadable: boolean;
  agentLinkLabel: string;
}) {
  const t = useT();
  const createAgentLink = useActionMutation<
    { contextUrl?: string; expiresAt?: string },
    { resourceType: string; resourceId: string }
  >("create-agent-resource-link");
  const [agentLink, setAgentLink] = useState<AgentLinkState>({
    status: "idle",
  });
  const loadAgentLink = () => {
    setAgentLink({ status: "pending" });
    createAgentLink.mutate(
      { resourceType, resourceId },
      {
        onSuccess: (result) =>
          setAgentLink(
            result.contextUrl
              ? {
                  status: "ready",
                  url: result.contextUrl,
                  expiresAt: agentLinkExpiresAt(result.expiresAt),
                }
              : { status: "error" },
          ),
        onError: () => setAgentLink({ status: "error" }),
      },
    );
  };
  const copyAgentLink = async (url: string) => {
    if (!(await writeClipboardText(url))) {
      toast.add({
        type: "error",
        title: t("agentChat.share.copyAgentLinkFailed"),
      });
      return;
    }
    trackEvent("share_link_copied", {
      resource_type: resourceType,
      resource_id: resourceId,
      link_type: "agent_context",
    });
    toast.add({ type: "success", title: t("agentChat.share.copiedAgentLink") });
  };
  const agentDestinations: Array<{
    destination: AgentShareDestination;
    label: string;
  }> = sendTo?.openInAgent
    ? [
        {
          destination: "claude",
          label: t("agentChat.share.openInClaude"),
        },
        {
          destination: "claude-code",
          label: t("agentChat.share.openInClaudeCode"),
        },
        { destination: "codex", label: t("agentChat.share.openInCodex") },
      ]
    : [];
  const appItems = sendTo?.items ?? [];
  const hasCopyGroup =
    Boolean(sendTo?.copyAgentPrompt) ||
    agentReadable ||
    Boolean(sendTo?.openMcpSettings);
  return (
    <Menu
      onOpenChange={(open) => {
        if (
          open &&
          agentReadable &&
          (agentLink.status === "idle" || isAgentLinkStale(agentLink))
        ) {
          loadAgentLink();
        }
      }}
    >
      <MenuTrigger render={<Button variant="ghost" color="gray" size="lg" />}>
        {t("agentChat.share.sendTo")}
        <ChevronDownIcon aria-hidden="true" />
      </MenuTrigger>
      <MenuPopup align="end">
        {agentDestinations.map(({ destination, label }) => (
          <MenuItem
            key={destination}
            onClick={() => sendTo?.openInAgent?.(destination)}
          >
            {label}
          </MenuItem>
        ))}
        {agentDestinations.length > 0 && appItems.length > 0 ? (
          <MenuSeparator />
        ) : null}
        {appItems.map((item) => (
          <MenuItem
            key={item.id}
            disabled={item.disabled ?? false}
            onClick={item.onSelect}
          >
            {item.label}
          </MenuItem>
        ))}
        {(agentDestinations.length > 0 || appItems.length > 0) &&
        hasCopyGroup ? (
          <MenuSeparator />
        ) : null}
        {sendTo?.copyAgentPrompt ? (
          <MenuItem onClick={() => void sendTo.copyAgentPrompt?.()}>
            {t("agentChat.share.copyAgentPrompt")}
          </MenuItem>
        ) : null}
        {agentReadable ? (
          <MenuItem
            disabled={agentLink.status === "pending"}
            closeOnClick={
              agentLink.status === "ready" && !isAgentLinkStale(agentLink)
            }
            onClick={() => {
              if (
                agentLink.status === "ready" &&
                !isAgentLinkStale(agentLink)
              ) {
                void copyAgentLink(agentLink.url);
                return;
              }
              if (agentLink.status !== "pending") loadAgentLink();
            }}
          >
            {agentLink.status === "pending"
              ? t("agentChat.share.preparingAgentLink")
              : agentLink.status === "error"
                ? t("agentChat.share.retryAgentLinkItem")
                : agentLinkLabel}
          </MenuItem>
        ) : null}
        {sendTo?.openMcpSettings ? (
          <MenuItem onClick={() => sendTo.openMcpSettings?.()}>
            {t("agentChat.share.mcpServerSettings")}
          </MenuItem>
        ) : null}
      </MenuPopup>
    </Menu>
  );
}
