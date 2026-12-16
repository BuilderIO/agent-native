import { useEffect } from "react";

import type { InboxThreadMessage } from "../../../shared/thread-detail";
import { isMailEditableTarget } from "./mail-workflow-keyboard";
import { parseAddressList } from "./message-participants";

const DRAFT_ATTRIBUTE = "data-mail-message-draft";

export type PastedDraft = {
  to: string;
  cc: string[];
  subject: string;
  body: string;
};

function emails(value: string | undefined): string[] {
  return parseAddressList(value).map((participant) => participant.email);
}

function escapeAttribute(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function withPastableDraft(
  html: string,
  message: InboxThreadMessage,
  subject: string,
): string {
  const draft: PastedDraft = {
    to: emails(message.to).join(", "),
    cc: emails(message.cc),
    subject,
    body: message.bodyText,
  };
  return `<div ${DRAFT_ATTRIBUTE}="${escapeAttribute(JSON.stringify(draft))}">${html}</div>`;
}

function copiedDraft(html: string): PastedDraft | null {
  const payload = new DOMParser()
    .parseFromString(html, "text/html")
    .querySelector(`[${DRAFT_ATTRIBUTE}]`)
    ?.getAttribute(DRAFT_ATTRIBUTE);
  if (!payload) return null;
  let draft: unknown;
  try {
    draft = JSON.parse(payload);
  } catch {
    // coercion-ok: a malformed copied-draft attribute pastes as ordinary content
    return null;
  }
  if (
    typeof draft !== "object" ||
    draft === null ||
    !("to" in draft && typeof draft.to === "string") ||
    !(
      "cc" in draft &&
      Array.isArray(draft.cc) &&
      draft.cc.every((value) => typeof value === "string")
    ) ||
    !("subject" in draft && typeof draft.subject === "string") ||
    !("body" in draft && typeof draft.body === "string")
  )
    return null;
  return {
    to: draft.to,
    cc: draft.cc.map(String),
    subject: draft.subject,
    body: draft.body,
  };
}

export function draftFromClipboard(
  data: Pick<DataTransfer, "getData">,
): PastedDraft | null {
  const html = data.getData("text/html");
  const copied = html ? copiedDraft(html) : null;
  if (copied) return copied;
  const text =
    data.getData("text/plain") ||
    (html
      ? new DOMParser().parseFromString(html, "text/html").body.textContent
      : "");
  return text.trim() ? { to: "", cc: [], subject: "", body: text } : null;
}

export function usePasteToDraft(
  onDraft: ((draft: PastedDraft) => void) | null,
) {
  useEffect(() => {
    if (!onDraft) return;
    const handler = (event: ClipboardEvent) => {
      if (
        !event.clipboardData ||
        isMailEditableTarget(event.target) ||
        window.getSelection()?.isCollapsed === false ||
        document.querySelector("[role='dialog'], [role='alertdialog']")
      )
        return;
      const draft = draftFromClipboard(event.clipboardData);
      if (!draft) return;
      event.preventDefault();
      onDraft(draft);
    };
    window.addEventListener("paste", handler);
    return () => window.removeEventListener("paste", handler);
  }, [onDraft]);
}
