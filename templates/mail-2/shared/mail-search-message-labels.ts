import type { InboxThreadItem } from "./inbox-threads.js";
import { mailSearchLabelCategories } from "./mail-search-categories.js";

export type MailSearchMessageLabelField = "label" | "l" | "in" | "is";

const GMAIL_SYSTEM_LABEL_IDS = new Set([
  "CHAT",
  "DRAFT",
  "INBOX",
  "IMPORTANT",
  "SENT",
  "SPAM",
  "STARRED",
  "TRASH",
  "UNREAD",
  "CATEGORY_FORUMS",
  "CATEGORY_PERSONAL",
  "CATEGORY_PROMOTIONS",
  "CATEGORY_SOCIAL",
  "CATEGORY_UPDATES",
]);

const SAMPLE_MARKER_LABEL = /^SAMPLE_(?:ONLY|VIP|SNOOZED)$/;

export const MAIL_SEARCH_IS_VALUES: ReadonlySet<string> = new Set([
  "read",
  "unread",
  "starred",
  "important",
  "muted",
]);

export function normalizeLabelSlug(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function labelName(value: string) {
  return /^label:"([^"]+)"$/i.exec(value)?.[1] ?? value;
}

function messageLabels(item: InboxThreadItem): Array<string[] | null> | null {
  if (Array.isArray(item.messageLabelIdsByMessage)) {
    return item.messageLabelIdsByMessage.length > 0
      ? item.messageLabelIdsByMessage
      : null;
  }
  return item.messageCount === 1 ? [item.labels] : null;
}

export function threadHasSentMessage(item: InboxThreadItem) {
  return (item.messageLabelIdsByMessage ?? []).some((labels) =>
    (labels ?? []).some((label) => label.toUpperCase() === "SENT"),
  );
}

function isValues(labels: readonly string[]) {
  const normalized = new Set(labels.map((label) => label.toUpperCase()));
  return [
    ...(normalized.has("UNREAD") ? ["unread"] : ["read"]),
    ...(normalized.has("STARRED") ? ["starred"] : []),
    ...(normalized.has("MUTE") ? ["muted"] : []),
    ...(normalized.has("IMPORTANT") || normalized.has("SPLIT_IMPORTANT")
      ? ["important"]
      : []),
  ];
}

export function mailSearchMessageLabelValues(
  item: InboxThreadItem,
  field: MailSearchMessageLabelField,
  query?: string,
): Array<string[] | null> | null {
  if (field === "in" && query !== undefined) {
    const normalizedQuery = normalizeLabelSlug(query);
    if (normalizedQuery === "anywhere" || normalizedQuery === "all") {
      return [[normalizedQuery]];
    }
  }
  const labelsByMessage = messageLabels(item);
  if (labelsByMessage === null) return null;

  return labelsByMessage.map((rawLabels) => {
    if (rawLabels === null) return null;
    const labels = rawLabels.filter(
      (label) => !SAMPLE_MARKER_LABEL.test(label),
    );
    if (field === "in") {
      const values = labels.flatMap((label) => {
        const slug = normalizeLabelSlug(labelName(label));
        return slug === "draft" ? ["draft", "drafts"] : [slug];
      });
      return hasUnresolvedCustomLabel(labels, values, field, query)
        ? null
        : values;
    }
    if (field === "is") return isValues(labels);
    const values = labels.flatMap((label) =>
      label.toUpperCase() === "DRAFT" ? [label, "drafts"] : [label],
    );
    return hasUnresolvedCustomLabel(labels, values, field, query)
      ? null
      : values;
  });
}

function hasUnresolvedCustomLabel(
  labels: readonly string[],
  values: readonly string[],
  field: MailSearchMessageLabelField,
  query: string | undefined,
): boolean {
  if (query === undefined || !labels.some((label) => /^Label_/i.test(label))) {
    return false;
  }

  const normalizedQuery =
    field === "in" ? normalizeLabelSlug(query) : query.toLocaleLowerCase();
  const knownLabelQuery =
    ((field === "in" || field === "label" || field === "l") &&
      normalizedQuery === "drafts") ||
    [...GMAIL_SYSTEM_LABEL_IDS].some((labelId) => {
      const normalizedLabel =
        field === "in"
          ? normalizeLabelSlug(labelId)
          : labelId.toLocaleLowerCase();
      return normalizedLabel === normalizedQuery;
    });
  const explicitGmailLabelId = /^Label_\d+$/i.test(query);
  if (knownLabelQuery || explicitGmailLabelId) return false;

  return !values.some((value) =>
    value.toLocaleLowerCase().includes(normalizedQuery),
  );
}

export function mailSearchMessageCategoryValues(
  item: InboxThreadItem,
): Array<string[] | null> | null {
  const labelsByMessage = mailSearchMessageLabelValues(item, "label");
  if (labelsByMessage === null) return null;

  return labelsByMessage.map((labels) => {
    if (labels === null) return null;
    const categories = mailSearchLabelCategories(labels);
    return categories.length > 0 ? categories : null;
  });
}
