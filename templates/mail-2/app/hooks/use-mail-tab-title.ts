import { useEffect } from "react";

export interface MailTabTitleInput {
  account?: string | null | undefined;
  /** Subject of the open conversation, if any. */
  subject?: string | null | undefined;
  searching?: boolean;
  query?: string;
  /** Split or label name of the list on screen. */
  listName?: string | null | undefined;
}

/** Tab title for the current view: conversation, search, or list. */
export function mailTabTitle(input: MailTabTitleInput): string {
  const account = input.account || "Mail";
  if (input.subject) return `${input.subject} • ${account}`;
  if (input.searching) return `${input.query?.trim() || "Search"} • ${account}`;
  if (input.listName) return `${input.listName} • ${account}`;
  return account;
}

export function mailListTabName(input: {
  folderId: string | null;
  folderTitle: string | null | undefined;
  activeSplitName: string | null | undefined;
  inboxName: string;
  allMailBrowserTitle: string;
}): string {
  if (input.folderId === "all") return input.allMailBrowserTitle;
  if (input.folderId) {
    if (input.folderTitle) return input.folderTitle;
    if (input.folderId.startsWith("label:")) return "Label";
    return input.folderId.charAt(0).toUpperCase() + input.folderId.slice(1);
  }
  return input.activeSplitName || input.inboxName;
}

export function useMailTabTitle(input: MailTabTitleInput): void {
  const title = mailTabTitle(input);
  useEffect(() => {
    // A route-level <title> re-renders on navigation; write after it settles.
    const timer = window.setTimeout(() => {
      if (document.title !== title) document.title = title;
    }, 0);
    return () => window.clearTimeout(timer);
  }, [title]);
}
