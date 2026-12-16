import { appPath } from "@agent-native/core/client/api-path";

import type { InboxThreadItem } from "./types";

const TRANSIENT_DRAG_PARAMS = [
  "q",
  "compose",
  "draftId",
  "selectedDraft",
  "threadId",
  "search",
  "askAi",
  "panel",
] as const;

export function buildInboxRowDragUrl(input: {
  threadId: string;
  origin: string;
  search: string;
  activeSplitId?: string | undefined;
  selectedAccount?: string | undefined;
  resolvePath?: ((path: string) => string) | undefined;
}): string {
  const params = new URLSearchParams(input.search);
  for (const key of TRANSIENT_DRAG_PARAMS) params.delete(key);
  params.set("destination", "mail");
  if (!params.has("folder") && input.activeSplitId) {
    params.set("split", input.activeSplitId);
  }
  if (input.selectedAccount && !params.has("account")) {
    params.set("account", input.selectedAccount);
  }
  params.set("thread", input.threadId);
  params.set("selected", input.threadId);
  const resolve = input.resolvePath ?? appPath;
  return new URL(
    resolve(`/home?${params.toString()}`),
    input.origin,
  ).toString();
}

export function buildInboxRowDragTitle(
  item: Pick<InboxThreadItem, "subject" | "from" | "copyableSubject">,
): string {
  const cleaned = item.subject.replace(/\uFEFF/g, "").trim();
  if (!cleaned || (cleaned === "(no subject)" && item.copyableSubject === "")) {
    return item.from.trim() || "(no subject)";
  }
  return cleaned;
}

export function populateInboxRowDragData(
  dataTransfer:
    | Pick<DataTransfer, "setData" | "effectAllowed">
    | null
    | undefined,
  input: {
    item: Pick<
      InboxThreadItem,
      "threadId" | "subject" | "from" | "copyableSubject"
    >;
    origin: string;
    search: string;
    activeSplitId?: string | undefined;
    selectedAccount?: string | undefined;
    resolvePath?: ((path: string) => string) | undefined;
  },
): { url: string; title: string } | null {
  if (!dataTransfer) return null;
  const url = buildInboxRowDragUrl({
    threadId: input.item.threadId,
    origin: input.origin,
    search: input.search,
    activeSplitId: input.activeSplitId,
    selectedAccount: input.selectedAccount,
    resolvePath: input.resolvePath,
  });
  const title = buildInboxRowDragTitle(input.item);
  dataTransfer.effectAllowed = "copyLink";
  dataTransfer.setData("text/uri-list", url);
  dataTransfer.setData("text/plain", title);
  return { url, title };
}
