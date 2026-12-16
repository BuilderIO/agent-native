import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import { useState } from "react";

import { CommandGroup, CommandItem } from "../../ui/command";

export async function copySubject(subject: string): Promise<boolean> {
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/plain": new Blob([subject], { type: "text/plain" }),
          "application/x-mail-search-query": new Blob(
            [`subject:"${subject}"`],
            { type: "application/x-mail-search-query" },
          ),
        }),
      ]);
      return true;
    } catch {
      return writeClipboardText(subject);
    }
  }
  return writeClipboardText(subject);
}

export function CopySubject({
  subject,
  label,
  errorLabel,
  onCopied,
}: {
  subject: string | undefined;
  label: string;
  errorLabel: string;
  onCopied: () => void;
}) {
  const [failed, setFailed] = useState(false);
  if (!subject) return null;
  return (
    <CommandGroup>
      <CommandItem
        className="mail-command-result-item rounded-none"
        value={label}
        onSelect={() => {
          setFailed(false);
          void copySubject(subject).then(
            (copied) => {
              if (copied) {
                setFailed(false);
                onCopied();
              } else {
                setFailed(true);
              }
            },
            () => setFailed(true),
          );
        }}
      >
        {label}
      </CommandItem>
      {failed ? <div role="alert">{errorLabel}</div> : null}
    </CommandGroup>
  );
}
