import { useT } from "@agent-native/core/client/i18n";
import { IconShare } from "@tabler/icons-react";

import { SHARE_CONVERSATION_EVENT } from "./MailShareLayer";
import { ThreadActionKeycapTooltip } from "./ThreadActionKeycapTooltip";
import { useMailShare } from "./use-mail-share";

/**
 * The Share button beside the conversation subject. It opens the same dialog
 * as Cmd/Ctrl+S, by the event the share layer listens for.
 */
export function ThreadShareButton({
  accountEmail,
  threadId,
}: {
  accountEmail: string;
  threadId: string;
}) {
  const t = useT();
  const { state } = useMailShare({ kind: "thread", accountEmail, threadId });
  const shared = state.status === "shared";
  const label = t("mail.workspace.sharing.shareConversation");
  const name = shared ? t("mail.workspace.sharing.sharedByYou") : label;
  const mac =
    typeof navigator !== "undefined" && navigator.platform.includes("Mac");
  return (
    <ThreadActionKeycapTooltip
      label={name}
      {...(shared
        ? {}
        : {
            keycaps: [mac ? "⌘" : "Ctrl", "S"],
            clearance: (
              <span>{t("mail.workspace.sharing.shareTooltipBody")}</span>
            ),
          })}
      side="bottom"
    >
      <button
        type="button"
        aria-label={name}
        data-shared={shared ? "true" : undefined}
        className="mail-thread-subject-copy-icon mail-thread-share-button"
        onClick={() =>
          window.dispatchEvent(
            new CustomEvent(SHARE_CONVERSATION_EVENT, { detail: { threadId } }),
          )
        }
      >
        <IconShare aria-hidden="true" size={16} strokeWidth={1.5} />
      </button>
    </ThreadActionKeycapTooltip>
  );
}
