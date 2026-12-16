import type { InboxThreadItem } from "./inbox-threads.js";
import {
  mailSearchCategoryLabelId,
  matchesMailSearchCategory,
} from "./mail-search-categories.js";
import {
  MAIL_SEARCH_DATE_OPERATORS,
  matchesMailSearchMessageDate,
  type MailSearchDateOperator,
} from "./mail-search-dates.js";
import {
  evaluateMailSearchNode,
  parseMailSearchQuery,
  type SearchTerm,
} from "./mail-search-expression.js";
import {
  MAIL_SEARCH_IS_VALUES,
  mailSearchMessageCategoryValues,
  mailSearchMessageLabelValues,
  normalizeLabelSlug,
  threadHasSentMessage,
} from "./mail-search-message-labels.js";
import { matchesMailSearchMessageValues } from "./mail-search-message-values.js";
import {
  MAIL_SEARCH_SIZE_OPERATORS,
  matchesMailSearchSize,
  type MailSearchSizeOperator,
} from "./mail-search-sizes.js";
import {
  containsTokenSequence,
  includesWordBounded,
  stemmedTokens,
} from "./mail-search-tokens.js";

type SearchValueField =
  | "from"
  | "to"
  | "cc"
  | "bcc"
  | "replyto"
  | "deliveredto"
  | "subject"
  | "has"
  | "filename";
type IndexedValues = {
  all: readonly string[];
  readonly allTokens: readonly (readonly string[])[];
  readonly allTokenSet: ReadonlySet<string>;
  from: readonly string[];
  to: readonly string[];
  toComplete: boolean;
  cc: readonly string[] | null;
  bcc: readonly string[] | null;
  replyto: readonly string[] | null;
  deliveredto: readonly string[] | null;
  subject: readonly string[];
  has: readonly string[] | null;
  filename: readonly string[] | null;
};

type IndexedItem = {
  item: InboxThreadItem;
  values: IndexedValues;
};

export type MailSearchIndex = readonly IndexedItem[];

function normalize(value: string) {
  return value.toLocaleLowerCase();
}

function indexItem(
  item: InboxThreadItem,
  tokensFor: (value: string) => readonly string[],
): IndexedItem {
  const from = [item.from, item.fromEmail].map(normalize);
  const toEmails = item.toEmails?.map(normalize) ?? null;
  const cc = item.ccEmails?.map(normalize) ?? null;
  const bcc = item.bccEmails?.map(normalize) ?? null;
  const replyto = item.replyToEmails?.map(normalize) ?? null;
  const deliveredto = item.deliveredToEmails?.map(normalize) ?? null;
  const to = [...(toEmails ?? []), ...(cc ?? []), ...(bcc ?? [])];
  const subject = [normalize(item.subject)];
  const hasValues =
    item.hasAttachments == null
      ? null
      : item.hasAttachments
        ? ["attachment"]
        : [];
  const filenameValues =
    item.attachmentMetadata == null
      ? null
      : item.attachmentMetadata.flatMap((attachment) => [
          normalize(attachment.filename),
          ...(attachment.mimeType ? [normalize(attachment.mimeType)] : []),
        ]);
  const all = [
    ...from,
    ...subject,
    normalize(item.snippet),
    ...item.labels.map(normalize),
  ];
  let allTokens: readonly (readonly string[])[] | undefined;
  let allTokenSet: ReadonlySet<string> | undefined;
  return {
    item,
    values: {
      all,
      get allTokens() {
        allTokens ??= all.map(tokensFor);
        return allTokens;
      },
      get allTokenSet() {
        allTokenSet ??= new Set(all.flatMap((value) => tokensFor(value)));
        return allTokenSet;
      },
      from,
      to,
      toComplete: toEmails !== null && cc !== null && bcc !== null,
      cc,
      bcc,
      replyto,
      deliveredto,
      subject,
      has: hasValues,
      filename: filenameValues,
    },
  };
}

export function createMailSearchIndex(
  items: readonly InboxThreadItem[],
): MailSearchIndex {
  const tokensByValue = new Map<string, readonly string[]>();
  const tokensFor = (value: string) => {
    const existing = tokensByValue.get(value);
    if (existing) return existing;
    const tokens = stemmedTokens(value);
    tokensByValue.set(value, tokens);
    return tokens;
  };
  return items.map((item) => indexItem(item, tokensFor));
}

function parseSearchQuery(query: string) {
  return parseMailSearchQuery(query, {
    isValues: MAIL_SEARCH_IS_VALUES,
    lowercaseValues: true,
  });
}

export function mailSearchRecipientNeedles(
  value: string,
  meAddresses: readonly string[],
): string[] {
  if (value.trim().toLowerCase() !== "me" || meAddresses.length === 0)
    return [value];
  return meAddresses.map((address) => address.toLocaleLowerCase());
}

function valuesFor(
  item: IndexedItem,
  field?: SearchValueField,
): readonly string[] | null {
  return field ? item.values[field] : item.values.all;
}

export function searchMailSearchIndex(
  index: MailSearchIndex,
  query: string,
  referenceTime = Date.now(),
  meAddresses: readonly string[] = [],
): InboxThreadItem[] {
  const root = parseSearchQuery(query);
  if (!root) return index.map(({ item }) => item);

  const tokensByTerm = new Map<SearchTerm, readonly string[]>();
  const termMatches = (indexedItem: IndexedItem, term: SearchTerm): boolean => {
    if (term.unsupported) return false;
    if (
      term.field === "label" ||
      term.field === "l" ||
      term.field === "in" ||
      term.field === "is"
    ) {
      return (
        matchesMailSearchMessageValues(
          mailSearchMessageLabelValues(
            indexedItem.item,
            term.field,
            term.value,
          ),
          term.field === "in" ? normalizeLabelSlug(term.value) : term.value,
          term.excluded,
          term.field === "is" || term.field === "in",
        ) === true
      );
    }
    if (term.field === "list") {
      return (
        matchesMailSearchMessageValues(
          indexedItem.item.listIdsByMessage,
          term.value,
          term.excluded,
        ) === true
      );
    }
    if (term.field === "rfc822msgid") {
      return (
        matchesMailSearchMessageValues(
          indexedItem.item.rfc822MessageIdsByMessage,
          term.value,
          term.excluded,
        ) === true
      );
    }
    if (term.operator && MAIL_SEARCH_DATE_OPERATORS.has(term.operator)) {
      const matches = matchesMailSearchMessageDate(
        indexedItem.item,
        term.operator as MailSearchDateOperator,
        term.value,
        referenceTime,
        term.excluded,
      );
      return matches === true;
    }
    if (term.operator && MAIL_SEARCH_SIZE_OPERATORS.has(term.operator)) {
      const matches = matchesMailSearchSize(
        indexedItem.item.messageSizeEstimatesBytes ??
          indexedItem.item.sizeBytes,
        term.operator as MailSearchSizeOperator,
        term.value,
        term.excluded,
      );
      return matches === true;
    }
    if (term.field === "category") {
      const categoryLabelId = mailSearchCategoryLabelId(term.value);
      if (categoryLabelId && indexedItem.item.categories == null) {
        return (
          matchesMailSearchMessageValues(
            mailSearchMessageCategoryValues(indexedItem.item),
            term.value,
            term.excluded,
          ) === true
        );
      }
      const matches = matchesMailSearchCategory(
        indexedItem.item.labels,
        indexedItem.item.categories,
        term.value,
      );
      return matches !== null && matches !== term.excluded;
    }
    if (term.field === "from" && term.value.trim() === "me") {
      if (indexedItem.item.messageLabelIdsByMessage == null) return false;
      return threadHasSentMessage(indexedItem.item) !== term.excluded;
    }
    if (term.field === "to") {
      const needles = mailSearchRecipientNeedles(term.value, meAddresses);
      const matches = indexedItem.values.to.some((candidate) =>
        needles.some((needle) => candidate.includes(needle)),
      );
      if (matches) return !term.excluded;
      if (!indexedItem.values.toComplete) return false;
      return term.excluded;
    }
    if (term.field === "has" && term.value !== "attachment") {
      return false;
    }
    if (!term.field && !term.operator) {
      let termTokens = tokensByTerm.get(term);
      if (!termTokens) {
        termTokens = stemmedTokens(term.value);
        tokensByTerm.set(term, termTokens);
      }
      if (termTokens.length > 0) {
        const [firstToken] = termTokens;
        const matches =
          termTokens.length === 1 && firstToken !== undefined
            ? indexedItem.values.allTokenSet.has(firstToken)
            : indexedItem.values.allTokens.some((candidate) =>
                containsTokenSequence(candidate, termTokens),
              );
        return matches !== term.excluded;
      }
    }
    const values = valuesFor(
      indexedItem,
      term.field as SearchValueField | undefined,
    );
    if (values === null) return false;
    const needles =
      term.field === "cc" || term.field === "bcc"
        ? mailSearchRecipientNeedles(term.value, meAddresses)
        : [term.value];
    const matches = values.some((candidate) =>
      term.field === "subject"
        ? includesWordBounded(candidate, term.value)
        : needles.some((needle) => candidate.includes(needle)),
    );
    return matches !== term.excluded;
  };

  return index
    .filter(
      (indexedItem) =>
        evaluateMailSearchNode(root, (term) =>
          term.unsupported
            ? "unknown"
            : termMatches(indexedItem, term)
              ? "true"
              : "false",
        ) === "true",
    )
    .map(({ item }) => item);
}
