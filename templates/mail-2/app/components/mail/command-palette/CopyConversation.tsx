import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import { useState } from "react";

import type { InboxThreadMessage } from "../../../../shared/thread-detail";
import { useMailSettings } from "../../settings/mail-settings-store";
import { CommandGroup, CommandItem } from "../../ui/command";
import {
  conversationHtml,
  conversationText,
  messageText,
} from "./message-copy";

// The text builders live beside the message copy helpers; re-exported here
// because the thread-message keys and the conversation spec import them from
// this module.
export { conversationText, messageText };

export function CopyConversation({
  messages,
  subject,
  errorLabel,
  onCopied,
}: {
  messages: InboxThreadMessage[];
  subject: string;
  errorLabel: string;
  onCopied: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const { remoteImagePolicy } = useMailSettings();
  return (
    <CommandGroup>
      <CommandItem
        className="mail-command-result-item"
        value="Copy Conversation Contents"
        onSelect={() => {
          void writeClipboardText(conversationText(messages, subject), {
            html: conversationHtml(messages, subject, {
              allowRemoteImages: remoteImagePolicy !== "block-all",
            }),
          }).then((copied) => {
            if (copied) onCopied();
            else setFailed(true);
          });
        }}
      >
        Copy Conversation Contents
      </CommandItem>
      {failed ? <div role="alert">{errorLabel}</div> : null}
    </CommandGroup>
  );
}
