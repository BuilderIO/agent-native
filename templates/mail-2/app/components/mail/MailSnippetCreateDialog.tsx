import { useT } from "@agent-native/core/client/i18n";

import type { InboxThreadMessage } from "../../../shared/thread-detail";
import {
  SnippetEditorDialog,
  type SnippetDraft,
  SNIPPET_NAME_LIMIT,
} from "../snippets/SnippetEditorDialog";
import { useMailSnippetMutations } from "../snippets/use-mail-snippet-mutations";
import { isPlainQuoteBoundary, isQuoteAttribution } from "./quote-boundaries";

/** Which command opened the form: a blank one, the composer, or a message. */
export type SnippetCreateSource = "blank" | "draft" | "message";

/**
 * A reply keeps the conversation it answers underneath its attribution or its
 * original-message header. A snippet saved from a message holds only what the
 * sender wrote, so that conversation is cut along with the line that introduces
 * it. The quoted body does not always carry `>` prefixes (HTML-only mail is
 * converted to text without them), so the cut follows the boundary lines
 * themselves, and a message that opens with one is left whole.
 */
export function unquotedSnippetBody(text: string): string {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let end = lines.length;

  // A '>' quoted block that trails the reply ends where its first line begins.
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index]!.trim();
    if (!line) continue;
    if (!line.startsWith(">")) break;
    end = index;
  }

  // The conversation can also arrive without '>' markers: cut at the first
  // line that introduces it, once the sender has written something above it.
  for (let index = 0; index < end; index += 1) {
    const line = lines[index]!;
    if (!line.trim()) continue;
    const hasContentAbove = lines.slice(0, index).some((above) => above.trim());
    const nextLine = index + 1 < end ? lines[index + 1] : undefined;
    const wrappedAttribution =
      Boolean(nextLine?.trim()) &&
      isQuoteAttribution(`${line.trim()} ${(nextLine ?? "").trim()}`);
    if (isPlainQuoteBoundary(line) || wrappedAttribution) {
      if (hasContentAbove) {
        end = index;
        break;
      }
    }
  }

  return lines.slice(0, end).join("\n").trim();
}

function trimmedName(value: string | null | undefined): string {
  return (value ?? "")
    .replace(/^\s*(re|fwd)\s*:\s*/i, "")
    .trim()
    .slice(0, SNIPPET_NAME_LIMIT);
}

export function snippetPrefill({
  source,
  composeDraft,
  message,
  subject,
}: {
  source: SnippetCreateSource;
  composeDraft?: { subject: string; body: string } | null | undefined;
  message?: InboxThreadMessage | null | undefined;
  subject?: string | null | undefined;
}): SnippetDraft {
  if (source === "draft" && composeDraft) {
    return {
      name: trimmedName(composeDraft.subject),
      // editor's own error so the user shortens it on purpose instead of
      // saving a copy that lost text nobody was told about.
      body: composeDraft.body.trim(),
    };
  }
  if (source === "message" && message) {
    return {
      name: trimmedName(message.subject) || trimmedName(subject),
      body: unquotedSnippetBody(message.bodyText),
    };
  }
  return { name: "", body: "" };
}

/**
 * The snippet form opened from the command palette (Create Snippet, Create
 * Snippet from Draft, Create Snippet from Message). It reuses the library's own
 * editor and save action, so a snippet created here is the same item the
 * library lists.
 */
export function MailSnippetCreateDialog({
  source,
  composeDraft,
  message,
  subject,
  onClose,
}: {
  source: SnippetCreateSource | null;
  composeDraft?: { subject: string; body: string } | null | undefined;
  message?: InboxThreadMessage | null | undefined;
  subject?: string | null | undefined;
  onClose: () => void;
}) {
  const t = useT();
  const { saveMailSnippet } = useMailSnippetMutations();
  const labels = {
    create: t("mail.workspace.paletteCandidateCreateSnippet"),
    edit: t("mail.workspace.snippetLibrary.edit"),
    name: t("mail.workspace.snippetLibrary.name"),
    body: t("mail.workspace.snippetLibrary.body"),
    save: t("mail.workspace.snippetLibrary.save"),
    cancel: t("common.cancel"),
    invalid: t("mail.workspace.snippetLibrary.invalid"),
    tooLong: t("mail.workspace.snippetLibrary.tooLong"),
    saveFailed: t("mail.workspace.snippetLibrary.saveFailed"),
    libraryFull: t("mail.workspace.snippetLibrary.limitReached"),
    unsaved: {
      title: t("mail.workspace.snippetSurface.unsavedTitle"),
      description: t("mail.workspace.snippetSurface.unsavedPrompt"),
      save: t("mail-settings.snippets.save"),
      dontSave: t("mail.workspace.snippetSurface.unsavedDiscard"),
    },
  };
  const initialDraft = source
    ? snippetPrefill({ source, composeDraft, message, subject })
    : null;
  return (
    <SnippetEditorDialog
      initialDraft={initialDraft}
      labels={labels}
      onClose={onClose}
      onSave={saveMailSnippet}
      open={source !== null}
    />
  );
}
