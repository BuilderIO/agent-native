import {
  HOST_CHAT_ERROR_EVENT,
  type HostChatError,
} from "@agent-native/core/client/agent-chat";
import { useT } from "@agent-native/core/client/i18n";
import { IconAlertTriangle, IconX } from "@tabler/icons-react";
import { useEffect, useState } from "react";

function messageKey(error: HostChatError) {
  if (error.reason === "draft-unsupported")
    return "agentChat.agentPanel.hostChatDraft";
  if (error.reason === "attachments-unsupported") {
    return error.partial
      ? "agentChat.agentPanel.hostChatTextOnly"
      : "agentChat.agentPanel.hostChatAttachments";
  }
  return "agentChat.agentPanel.hostChatFailed";
}

/** The visible end of a prompt the surrounding host chat did not take. */
export function HostChatErrorNotice() {
  const t = useT();
  const [error, setError] = useState<HostChatError | null>(null);

  useEffect(() => {
    const onError = (event: Event) => {
      setError((event as CustomEvent<HostChatError>).detail);
    };
    window.addEventListener(HOST_CHAT_ERROR_EVENT, onError);
    return () => window.removeEventListener(HOST_CHAT_ERROR_EVENT, onError);
  }, []);

  if (!error) return null;
  return (
    <div
      role="alert"
      data-host-chat-error={error.reason}
      className="fixed inset-x-3 bottom-3 z-[1000] mx-auto flex max-w-md items-start gap-2 rounded-md border border-border bg-background p-3 text-sm text-foreground shadow-sm"
    >
      <IconAlertTriangle
        size={16}
        aria-hidden
        className="mt-0.5 shrink-0 text-destructive"
      />
      <p className="min-w-0 flex-1">{t(messageKey(error))}</p>
      <button
        type="button"
        aria-label={t("agentChat.common.dismiss")}
        onClick={() => setError(null)}
        className="inline-flex size-5 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <IconX size={14} aria-hidden />
      </button>
    </div>
  );
}
