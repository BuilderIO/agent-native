import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import { useState } from "react";

import type { InboxThreadMessage } from "../../../../shared/thread-detail";
import { useMailSettings } from "../../settings/mail-settings-store";
import { CommandGroup, CommandItem } from "../../ui/command";
import { withPastableDraft } from "../message-paste";
import { messageHtml, messageText } from "./message-copy";

function addressOf(value: string): string {
  const angle = value.match(/<([^>]+)>/);
  return (angle?.[1] ?? value).trim().toLowerCase();
}

export function recipientText(
  message: InboxThreadMessage,
  accountEmail?: string | undefined,
) {
  const own = accountEmail?.trim().toLowerCase();
  return [message.to, message.cc, message.bcc]
    .flatMap((value) => (value ? value.split(",") : []))
    .map((value) => value.trim())
    .filter((value) => value && (!own || addressOf(value) !== own))
    .join(", ");
}

/**
 * The focused-message copy actions from the command palette: copy the single
 * message (headers + body) and copy its recipients. The message copy writes the
 * plain text and the HTML form of the same text so a rich editor keeps the
 * header block; both rows report a failure inline, matching the copy-subject
 * and copy-conversation rows.
 */
export function CopyMessage({
  message,
  subject,
  accountEmail,
  contentsLabel,
  recipientsLabel,
  errorLabel,
  onCopied,
}: {
  message: InboxThreadMessage;
  subject: string;
  accountEmail?: string | undefined;
  contentsLabel: string;
  recipientsLabel: string;
  errorLabel: string;
  onCopied: (what: "message" | "recipients") => void;
}) {
  const [failed, setFailed] = useState(false);
  const { remoteImagePolicy } = useMailSettings();
  const copy = (
    what: "message" | "recipients",
    write: () => Promise<boolean>,
  ) => {
    setFailed(false);
    void write().then(
      (copied) => {
        if (copied) {
          setFailed(false);
          onCopied(what);
        } else {
          setFailed(true);
        }
      },
      () => setFailed(true),
    );
  };
  const recipients = recipientText(message, accountEmail);
  return (
    <CommandGroup>
      <CommandItem
        className="mail-command-result-item rounded-none"
        value={contentsLabel}
        onSelect={() =>
          copy("message", () =>
            writeClipboardText(messageText(message, subject), {
              html: withPastableDraft(
                messageHtml(message, subject, {
                  allowRemoteImages: remoteImagePolicy !== "block-all",
                }),
                message,
                subject,
              ),
            }),
          )
        }
      >
        {contentsLabel}
      </CommandItem>
      {recipients ? (
        <CommandItem
          className="mail-command-result-item rounded-none"
          value={recipientsLabel}
          onSelect={() =>
            copy("recipients", () => writeClipboardText(recipients))
          }
        >
          {recipientsLabel}
        </CommandItem>
      ) : null}
      {failed ? <div role="alert">{errorLabel}</div> : null}
    </CommandGroup>
  );
}
