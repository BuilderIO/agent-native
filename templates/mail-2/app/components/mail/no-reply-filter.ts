import { replyAccountEmail } from "../../../shared/reply-recipients";
import { SAMPLE_MAIL_ACCOUNT } from "../../../shared/sample-mail";
import type { InboxThreadItem } from "./types";

export interface NoReplyMessage {
  hidden: boolean;
  provider: boolean;
  draft: boolean;
  readOnlyDraft: boolean;
  fromMe: boolean;
}

export function lastEligibleSenderIsMe(
  messages: readonly NoReplyMessage[],
): boolean {
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index];
    if (message === undefined) continue;
    if (
      !message.hidden &&
      ((message.provider && !message.draft) || message.readOnlyDraft)
    ) {
      return message.fromMe;
    }
  }
  return false;
}

/**
 * The "No reply" list filter.
 *
 * A conversation is tagged `SH_NO_REPLY` when the last message that can carry a reply came from the
 * reader, and the provider list query is narrowed with a "from me" clause. Here the list scope is
 * decided locally from the row's own latest message (see `isLastMessageFromMe`). An open search
 * writes the search term `is:sh_no_reply`, which the provider request translates into that same
 * "from me" clause.
 */
export const NO_REPLY_FILTER_ID = "SH_NO_REPLY";

/**
 * The search term for this filter (`is:` + the label id).
 */
export const NO_REPLY_SEARCH_TERM = "is:sh_no_reply";

/**
 * The provider operator the list query adds for this filter.
 */
export const NO_REPLY_PROVIDER_TERM = "from:me";

type NoReplyCandidate = Pick<InboxThreadItem, "fromEmail"> &
  Partial<
    Pick<InboxThreadItem, "messageLabelIdsByMessage" | "messageDatesByMessage">
  >;

function normalizedAddress(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

// The provider hands the per-message signals in send order, but the row does
// not guarantee it, and the newest message is picked by timestamp everywhere
// else. Order the messages the same way when the dates are all present.
function messageOrder(item: NoReplyCandidate, count: number): number[] {
  const order = Array.from({ length: count }, (_, index) => index);
  const dates = item.messageDatesByMessage ?? [];
  if (dates.length !== count) return order;
  const times = dates.map((date) =>
    typeof date === "string" ? Date.parse(date) : Number.NaN,
  );
  if (times.some((time) => !Number.isFinite(time))) return order;
  order.sort((left, right) => times[left]! - times[right]!);
  return order;
}

// `isLastMessageFromMe` walks the message list from the end and takes the first message that can
// carry a reply: provider messages that are not drafts, plus read-only (shared) drafts. Hidden
// messages and the reader's own unsent drafts are skipped, so a draft is never a reply. A row
// cannot tell a shared read-only draft from an unsent one (both carry `DRAFT`), so a draft is
// skipped here; the answer then comes from the message before it.
function noReplyMessages(
  item: NoReplyCandidate,
  meAddresses: readonly string[],
): NoReplyMessage[] | null {
  const labels = item.messageLabelIdsByMessage;
  if (!labels || labels.length === 0) return null;
  const order = messageOrder(item, labels.length);
  const newest = order[order.length - 1];
  const from = normalizedAddress(item.fromEmail);
  const newestFromMe =
    from.length > 0 &&
    meAddresses.some((address) => normalizedAddress(address) === from);
  return order.map((index) => {
    const ids = (labels[index] ?? []).map((label) => label.toUpperCase());
    const draft = ids.includes("DRAFT");
    return {
      hidden: false,
      provider: !draft,
      draft,
      readOnlyDraft: false,
      // `SENT` is the provider's own "this message went out from me", which
      // also covers a send through an alias the account list does not carry.
      // The row's sender covers a synthetic row that carries no labels.
      fromMe: ids.includes("SENT") || (index === newest && newestFromMe),
    };
  });
}

/**
 * True when the last message of the conversation that can carry a reply was
 * sent by the reader.
 *
 * `meAddresses` only decides a row whose newest message carries no per-message
 * labels (a synthetic or partially cached page); a provider row is answered by
 * its `SENT` label, which is why the search path can ask this without knowing
 * the reader's addresses.
 */
export function isLastMessageFromMe(
  item: NoReplyCandidate,
  meAddresses: readonly string[] = [],
): boolean {
  const messages = noReplyMessages(item, meAddresses);
  if (messages) return lastEligibleSenderIsMe(messages);
  const from = normalizedAddress(item.fromEmail);
  if (!from) return false;
  return meAddresses.some((address) => normalizedAddress(address) === from);
}

export function noReplyMeAddresses(input: {
  selectedAccountEmail: string;
  dataSource: string | undefined;
  sampleMode: boolean;
}): string[] {
  if (input.sampleMode) return [SAMPLE_MAIL_ACCOUNT];
  const address = replyAccountEmail(
    input.dataSource,
    input.selectedAccountEmail,
  );
  return address ? [address] : [];
}

export function canUseNoReplyShortcut(options: {
  microsoft: boolean;
  editable: boolean;
  blocked: boolean;
  region: "list" | "thread-messages" | "invite" | "auto-response";
}): boolean {
  return (
    !options.microsoft &&
    !options.editable &&
    !options.blocked &&
    options.region === "list"
  );
}

/**
 * Same eligibility shape as the other list filters: never inside a thread, a
 * snippet list or the knowledge base.
 */
export function canToggleNoReplyFilter(options: {
  threadPane: boolean;
  snippets: boolean;
  knowledgeBase: boolean;
  hasMatcher: boolean;
}) {
  return (
    !options.threadPane &&
    !options.snippets &&
    !options.knowledgeBase &&
    options.hasMatcher
  );
}

export function toggleNoReplyListFilter(filters: readonly string[]): string[] {
  return filters.includes(NO_REPLY_FILTER_ID) ? [] : [NO_REPLY_FILTER_ID];
}

// The term is matched as a whole token: `is:sh_no_reply_extra` or a reader's
// own text that merely starts with the term is never treated as the operator.
const NO_REPLY_SEARCH_TOKEN = new RegExp(
  `(^|[\\s({])${NO_REPLY_SEARCH_TERM}(?=$|[\\s)}])\\s*`,
  "i",
);

/**
 * In an open search the filter toggle writes its search term (`is:sh_no_reply`, from `is:` + the
 * label id) and re-runs the search.
 */
export function toggleNoReplySearchFilter(query: string): string {
  const value = query.trim();
  return NO_REPLY_SEARCH_TOKEN.test(value)
    ? value.replace(NO_REPLY_SEARCH_TOKEN, "$1").trim()
    : [value, NO_REPLY_SEARCH_TERM].filter(Boolean).join(" ");
}

/** True when a search query asks for this filter. */
export function queryHasNoReplyFilter(query: string): boolean {
  return NO_REPLY_SEARCH_TOKEN.test(query.trim());
}

/**
 * Shift+R toggles this filter outside the reading pane, which is where the
 * original registers it.
 */
export function isNoReplyFilterShortcut(
  event: Pick<
    KeyboardEvent,
    "key" | "shiftKey" | "altKey" | "metaKey" | "ctrlKey"
  >,
  editable: boolean,
  eligible: boolean,
): boolean {
  return (
    eligible &&
    !editable &&
    event.shiftKey &&
    !event.altKey &&
    !event.metaKey &&
    !event.ctrlKey &&
    event.key.toLowerCase() === "r"
  );
}
