import type { InboxThreadItem } from "./inbox-threads";

export interface SelectedGmailThreadMetadataResult {
  accountEmail: string;
  connectionId: string;
  threadId: string;
  requestId: string;
  item: InboxThreadItem;
}
