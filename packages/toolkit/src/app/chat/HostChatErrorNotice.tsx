import {
  HOST_CHAT_ERROR_EVENT,
  type HostChatError,
} from "@agent-native/core/client/host-chat";
import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Callout,
  CalloutActions,
  CalloutIcon,
  CalloutText,
} from "@agent-native/toolkit/ui/base-ui/callout";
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
    <div className="fixed inset-x-3 bottom-3 z-[1000] mx-auto max-w-md">
      <Callout role="alert" color="warning" data-host-chat-error={error.reason}>
        <CalloutIcon>
          <IconAlertTriangle />
        </CalloutIcon>
        <CalloutText>{t(messageKey(error))}</CalloutText>
        <CalloutActions>
          <IconButton
            size="sm"
            color="gray"
            variant="ghost"
            aria-label={t("agentChat.common.dismiss")}
            onClick={() => setError(null)}
          >
            <IconX aria-hidden />
          </IconButton>
        </CalloutActions>
      </Callout>
    </div>
  );
}
