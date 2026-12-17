import type { InboxThreadItem } from "./inbox-threads.js";
import { isMailIdentity } from "./mail-identity.js";
import { isImportantThreadWithIdentity } from "./mail-important-split.js";
import type {
  LocalMailThread,
  MailAutoLabelMapping,
  MailCacheModifier,
  MailCacheScope,
  MailRoutingContext,
  MailSplitSettings,
  MailSyncThread,
} from "./mail-local-types.js";
import {
  assessMessageSplit,
  evaluateCalendarSplit,
} from "./mail-message-split-query.js";
import {
  createMailSearchIndex,
  searchMailSearchIndex,
} from "./mail-search-index.js";
import { compareThreadOrder, uniqueByThreadId } from "./mail-thread-order.js";
import { visibleSplitOrder } from "./mail-visible-split-order.js";

export function createDefaultMailSplitSettings(): MailSplitSettings {
  return {
    version: 1,
    revision: 0,
    unifiedInbox: false,
    onboardingComplete: false,
    order: ["important", "other"],
    splits: [
      {
        id: "important",
        externalId: "important",
        type: "important",
        name: "Important",
        query: "",
        isDisabled: false,
        leaveThreadsInImportantOther: true,
        hideWhenEmpty: false,
        templateId: null,
        labelIds: [],
      },
      {
        id: "other",
        externalId: "other",
        type: "other",
        name: "Other",
        query: "",
        isDisabled: false,
        leaveThreadsInImportantOther: true,
        hideWhenEmpty: false,
        templateId: null,
        labelIds: [],
      },
      {
        id: "inbox",
        externalId: "inbox",
        type: "inbox",
        name: "Inbox",
        query: "in:inbox",
        isDisabled: false,
        leaveThreadsInImportantOther: true,
        hideWhenEmpty: false,
        templateId: null,
        labelIds: [],
      },
    ],
  };
}

export function enabledMailSplitIds(settings: MailSplitSettings): string[] {
  return visibleSplitOrder(settings);
}

export function getMailCacheScopeKey(scope: MailCacheScope): string {
  const owner = scope.ownerId.trim();
  const account = scope.accountEmail.trim().toLowerCase();
  const connection = scope.connectionId.trim();
  if (!owner || !account || !connection)
    throw new Error(
      "Mail cache requires an owner, mailbox, and granted connection.",
    );
  return JSON.stringify([owner, scope.orgId, account, connection]);
}

export function localThreadFromSync(thread: MailSyncThread): LocalMailThread {
  const sort = Date.parse(thread.item.date);
  if (!Number.isFinite(sort) || !thread.item.threadId)
    throw new Error("Mail metadata has no valid thread identity or sort date.");
  return { ...thread, id: thread.item.threadId, sort };
}

export function applyMailModifiers(
  thread: LocalMailThread,
  modifiers: readonly MailCacheModifier[],
): LocalMailThread {
  let result = thread;
  for (const modifier of [...modifiers].sort(
    (a, b) => a.sequence - b.sequence,
  )) {
    if (modifier.threadId !== thread.id || modifier.status === "rejected")
      continue;
    const { patch } = modifier;
    const updateLabels = (labels: readonly string[]) => [
      ...new Set([
        ...labels.filter((label) => !patch.removeLabelIds?.includes(label)),
        ...(patch.addLabelIds ?? []),
      ]),
    ];
    const selected = patch.messageIds && new Set(patch.messageIds);
    const messages = result.messages.map((message) => ({
      ...message,
      labelIds:
        !selected || selected.has(message.id)
          ? updateLabels(message.labelIds)
          : message.labelIds,
    }));
    const complete =
      messages.length === result.item.messageCount &&
      messages.length > 0 &&
      Array.from(messages).every(
        (message) =>
          message && typeof message.id === "string" && message.id.length > 0,
      ) &&
      new Set(messages.map((message) => message.id)).size === messages.length;
    const hasUnread = messages.some((message) =>
      message.labelIds.includes("UNREAD"),
    );
    const labels = selected
      ? hasUnread
        ? [...new Set([...result.item.labels, "UNREAD"])]
        : complete && messages.some((message) => selected.has(message.id))
          ? result.item.labels.filter((label) => label !== "UNREAD")
          : result.item.labels
      : updateLabels(result.item.labels);
    const affectsClassification = [
      ...(patch.addLabelIds ?? []),
      ...(patch.removeLabelIds ?? []),
    ].some(
      (label) =>
        label === "INBOX" ||
        label === "TRASH" ||
        label === "SPAM" ||
        label === "DRAFT" ||
        label.startsWith("CATEGORY_"),
    );
    const { classification: currentClassification, ...resultWithoutClass } =
      result;
    result = {
      ...resultWithoutClass,
      ...(!affectsClassification && currentClassification !== undefined
        ? { classification: currentClassification }
        : {}),
      ...(patch.removeLabelIds?.includes("INBOX")
        ? { inboxPageMatch: false }
        : {}),
      messages,
      item: {
        ...result.item,
        labels,
        isUnread: labels.includes("UNREAD"),
        isStarred: labels.includes("STARRED"),
        ...(result.item.messageLabelIdsByMessage
          ? {
              messageLabelIdsByMessage:
                result.item.messageLabelIdsByMessage.map((value, index) =>
                  value === null ||
                  (selected &&
                    (result.item.messageLabelIdsByMessage?.length !==
                      result.messages.length ||
                      !selected.has(result.messages[index]?.id ?? "")))
                    ? value
                    : updateLabels(value),
                ),
            }
          : {}),
        ...(Object.prototype.hasOwnProperty.call(patch, "reminder")
          ? {
              reminder: patch.reminder,
              reminderAt:
                patch.reminder?.kind === "scheduled"
                  ? patch.reminder.scheduledAt
                  : null,
            }
          : {}),
      },
    };
  }
  return result;
}

export type MailLocalQueryNode =
  | { kind: "term"; value: string }
  | { kind: "not"; child: MailLocalQueryNode }
  | { kind: "and"; children: MailLocalQueryNode[] }
  | { kind: "or"; children: MailLocalQueryNode[] };
const LOCAL_QUERY_FIELDS = new Set([
  "autolabel",
  "splitlabel",
  "aimatch",
  "from",
  "to",
  "cc",
  "bcc",
  "replyto",
  "deliveredto",
  "subject",
  "label",
  "l",
  "in",
  "is",
  "has",
  "filename",
  "list",
  "rfc822msgid",
  "category",
  "size",
  "larger",
  "smaller",
  "before",
  "after",
  "older",
  "newer",
  "older_than",
  "newer_than",
]);

export type MailSplitQueryErrorReason =
  | "closeQuotedValue"
  | "unmatchedGroup"
  | "missingValue"
  | "unsupportedOperator"
  | "invalidAiFilter"
  | "invalidAutoLabelFilter"
  | "unavailableIsFilter"
  | "unavailableHasFilter"
  | "unclosedGroup"
  | "autoLabelUnavailable";

export class MailSplitQueryError extends Error {
  readonly code = "mail_split_query_unsupported";

  constructor(
    message: string,
    readonly reason: MailSplitQueryErrorReason,
    readonly operator?: string,
  ) {
    super(message);
  }
}

function tokenizeQuery(query: string): string[] {
  const tokens: string[] = [];
  let token = "";
  let quoted = false;
  const flush = () => {
    if (token) tokens.push(token);
    token = "";
  };
  for (const character of query.trim().replace(/[“”]/g, '"')) {
    if (character === '"') {
      quoted = !quoted;
      token += character;
    } else if (!quoted && /[(){}!]/.test(character)) {
      flush();
      tokens.push(character);
    } else if (!quoted && /[\s,;]/.test(character)) flush();
    else token += character;
  }
  if (quoted)
    throw new MailSplitQueryError(
      "Close the quoted split query value.",
      "closeQuotedValue",
    );
  flush();
  return tokens;
}

const MAX_PARSED_QUERIES = 200;
const parsedLocalQueries = new Map<string, MailLocalQueryNode | null>();

export function parseLocalMailQuery(query: string): MailLocalQueryNode | null {
  const cached = parsedLocalQueries.get(query);
  if (cached !== undefined) return cached;
  const parsed = parseMailQueryStructure(query, true);
  if (parsedLocalQueries.size >= MAX_PARSED_QUERIES) parsedLocalQueries.clear();
  parsedLocalQueries.set(query, parsed);
  return parsed;
}

// Provider search supports operators beyond locally evaluable split filters.
export function parseProviderMailQuery(
  query: string,
): MailLocalQueryNode | null {
  return parseMailQueryStructure(query, false);
}

function parseMailQueryStructure(
  query: string,
  validateLocalTerms: boolean,
): MailLocalQueryNode | null {
  const tokens = tokenizeQuery(query);
  let position = 0;
  const parseGroup = (
    end?: string,
    inheritedField = "",
    defaultOr = false,
  ): MailLocalQueryNode => {
    const conjunction: MailLocalQueryNode[] = [];
    let alternatives: MailLocalQueryNode[] = [];
    let joinNext = false;
    const flush = () => {
      if (alternatives.length)
        conjunction.push(
          alternatives.length === 1
            ? alternatives[0]!
            : { kind: "or", children: alternatives },
        );
      alternatives = [];
    };
    while (position < tokens.length) {
      let token = tokens[position++]!;
      if (token === end) {
        flush();
        return conjunction.length === 1
          ? conjunction[0]!
          : { kind: "and", children: conjunction };
      }
      if (token === ")" || token === "}")
        throw new MailSplitQueryError(
          "The split query has an unmatched group.",
          "unmatchedGroup",
        );
      if (token.toUpperCase() === "OR") {
        joinNext = true;
        continue;
      }
      if (token.toUpperCase() === "AND") {
        flush();
        joinNext = false;
        continue;
      }
      let excluded = false;
      while (
        token === "!" ||
        token.toUpperCase() === "NOT" ||
        token.startsWith("-")
      ) {
        excluded = !excluded;
        token =
          token.startsWith("-") && token.length > 1
            ? token.slice(1)
            : (tokens[position++] ?? "");
        if (
          !token ||
          token === ")" ||
          token === "}" ||
          token.toUpperCase() === "OR" ||
          token.toUpperCase() === "AND"
        )
          throw new MailSplitQueryError(
            "The split query is missing a value.",
            "missingValue",
          );
      }
      let field = inheritedField;
      if (token.endsWith(":")) {
        field = token;
        token = tokens[position++] ?? "";
      }
      let node: MailLocalQueryNode;
      if (token === "(" || token === "{")
        node = parseGroup(token === "(" ? ")" : "}", field, token === "{");
      else {
        if (!token)
          throw new MailSplitQueryError(
            "The split query is missing a value.",
            "missingValue",
          );
        const value = /^[a-z][a-z0-9_-]*:/i.test(token) ? token : field + token;
        const operator = /^([a-z][a-z0-9_-]*):/i
          .exec(value)?.[1]
          ?.toLowerCase();
        if (validateLocalTerms && operator && !LOCAL_QUERY_FIELDS.has(operator))
          throw new MailSplitQueryError(
            `The split query operator ${operator} is not available locally.`,
            "unsupportedOperator",
            operator,
          );
        if (
          validateLocalTerms &&
          /^aimatch:/i.test(value) &&
          !/^aimatch:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
        )
          throw new MailSplitQueryError(
            "This AI split filter is invalid.",
            "invalidAiFilter",
          );
        if (
          validateLocalTerms &&
          /^(?:splitlabel|autolabel):/i.test(value) &&
          !/^(?:splitlabel|autolabel):[a-z0-9_]+$/i.test(value)
        )
          throw new MailSplitQueryError(
            "This Auto Label split filter is invalid.",
            "invalidAutoLabelFilter",
          );
        if (
          validateLocalTerms &&
          /^is:/i.test(value) &&
          !/^is:(?:read|unread|starred|important)$/i.test(value)
        )
          throw new MailSplitQueryError(
            "This is: split filter is not available locally.",
            "unavailableIsFilter",
          );
        if (
          validateLocalTerms &&
          /^has:/i.test(value) &&
          !/^has:attachment$/i.test(value)
        )
          throw new MailSplitQueryError(
            "This has: split filter is not available locally.",
            "unavailableHasFilter",
          );
        const unquoted = value.replace(/^"([\s\S]*)"$/, "$1");
        if (
          !operator &&
          /[^\s@<>]+@(?:[a-z0-9-]+\.)+[a-z0-9-]+/i.test(unquoted)
        ) {
          node = {
            kind: "or",
            children: [
              { kind: "term", value: `from:${unquoted}` },
              { kind: "term", value: `to:${unquoted}` },
            ],
          };
          // Keep negated bare addresses compatible with existing split filters.
          excluded = false;
        } else {
          node = { kind: "term", value };
        }
      }
      if (alternatives.length && !joinNext && !defaultOr) flush();
      alternatives.push(excluded ? { kind: "not", child: node } : node);
      joinNext = false;
    }
    if (end)
      throw new MailSplitQueryError(
        "The split query has an unclosed group.",
        "unclosedGroup",
      );
    flush();
    return conjunction.length === 1
      ? conjunction[0]!
      : { kind: "and", children: conjunction };
  };
  return tokens.length ? parseGroup() : null;
}

export function assertValidMailSplitQuery(query: string): void {
  parseLocalMailQuery(query);
}

const BRACKETED_AI_AUTO_LABEL_PATTERN = /^\[[^\]]+\]\/ai\/(.+)$/i;
const DIRECT_BRACKETED_AUTO_LABEL_PATTERN = /^\[[^\]]+\]\/([^/]+)$/i;

const AUTO_LABEL_TEMPLATE_ALIASES: Readonly<Record<string, string>> = {
  "automated notifications": "autoLabelTemplate_notifications",
  notifications: "autoLabelTemplate_notifications",
  pitch: "autoLabelTemplate_pitch",
  pitches: "autoLabelTemplate_pitch",
  respond: "autoLabelTemplate_respond",
  "to respond": "autoLabelTemplate_respond",
  calendar: "autoLabelTemplate_calendar",
  "calendar management": "autoLabelTemplate_calendar_management",
  marketing: "autoLabelTemplate_marketing",
  news: "autoLabelTemplate_news",
  newsletters: "autoLabelTemplate_news",
  fyi: "autoLabelTemplate_fyi",
  waiting: "autoLabelTemplate_waiting",
  "awaiting reply": "autoLabelTemplate_waiting",
  social: "autoLabelTemplate_social",
};

export function extractBracketedAiLabelLeaves(name: string): {
  leaf: string;
  leafSpaces: string;
} | null {
  const trimmed = name.trim();
  const match = BRACKETED_AI_AUTO_LABEL_PATTERN.exec(trimmed);
  const rawLeaf = match?.[1]?.trim();
  if (rawLeaf) {
    return {
      leaf: rawLeaf,
      leafSpaces: rawLeaf.replace(/_/g, " ").trim(),
    };
  }
  const direct = DIRECT_BRACKETED_AUTO_LABEL_PATTERN.exec(trimmed);
  const directLeaf = direct?.[1]?.trim();
  if (!directLeaf) return null;
  const leafSpaces = directLeaf.replace(/_/g, " ").trim();
  if (!AUTO_LABEL_TEMPLATE_ALIASES[leafSpaces.toLowerCase()]) return null;
  return { leaf: directLeaf, leafSpaces };
}

export function discoverBracketedAutoLabelMappings(
  labels: ReadonlyArray<{
    id: string;
    name: string;
    type?: "system" | "user" | undefined;
  }>,
  configured: ReadonlyArray<{
    id?: string | undefined;
    name: string;
    providerId: string | null;
  }>,
): Array<{ id: string; name: string; providerId: string | null }> {
  const result: Array<{ id: string; name: string; providerId: string | null }> =
    configured.flatMap((entry) =>
      entry.id
        ? [{ id: entry.id, name: entry.name, providerId: entry.providerId }]
        : [],
    );
  const existingIds = new Set(result.map((entry) => entry.id));
  const existingProviderIds = new Set(
    result.flatMap((entry) => (entry.providerId ? [entry.providerId] : [])),
  );
  const existingNames = new Set(
    result.map((entry) => entry.name.trim().toLowerCase()),
  );
  for (const label of labels) {
    if (label.type !== undefined && label.type !== "user") continue;
    const leaves = extractBracketedAiLabelLeaves(label.name);
    if (!leaves) continue;
    const templateId =
      AUTO_LABEL_TEMPLATE_ALIASES[leaves.leafSpaces.toLowerCase()];
    if (!templateId) continue;
    if (
      existingIds.has(templateId) ||
      existingProviderIds.has(label.id) ||
      existingNames.has(leaves.leafSpaces.trim().toLowerCase())
    ) {
      continue;
    }
    existingIds.add(templateId);
    existingNames.add(leaves.leafSpaces.trim().toLowerCase());
    existingProviderIds.add(label.id);
    result.push({
      id: templateId,
      name: leaves.leafSpaces,
      providerId: label.id,
    });
  }
  return result;
}

export function mailLabelSlug(value: string): string {
  return value
    .replace(/"/g, "")
    .replace(/([&()]|\s)/g, "-")
    .toLowerCase();
}

export function buildMailLabelsBySlug(
  labels: ReadonlyArray<{ id: string; name: string }>,
): Map<string, string> {
  const labelsBySlug = new Map<string, string>();
  for (const label of labels) {
    labelsBySlug.set(mailLabelSlug(label.name), label.id);
    labelsBySlug.set(mailLabelSlug(label.id), label.id);
  }
  for (const label of labels) {
    const leaves = extractBracketedAiLabelLeaves(label.name);
    if (!leaves) continue;
    const leafSlug = mailLabelSlug(leaves.leaf);
    if (!labelsBySlug.has(leafSlug)) {
      labelsBySlug.set(leafSlug, label.id);
    }
    const leafSpacesSlug = mailLabelSlug(leaves.leafSpaces);
    if (!labelsBySlug.has(leafSpacesSlug)) {
      labelsBySlug.set(leafSpacesSlug, label.id);
    }
  }
  return labelsBySlug;
}

function expandedLabelValues(id: string, name: string | undefined): string[] {
  if (!name) return [id];
  const values = [id, name];
  const leaves = extractBracketedAiLabelLeaves(name);
  if (leaves) {
    values.push(leaves.leaf, leaves.leafSpaces);
    const hyphenated = leaves.leafSpaces.replace(/\s+/g, "-");
    if (hyphenated !== leaves.leafSpaces) values.push(hyphenated);
  }
  return values;
}

const labelNameMaps = new WeakMap<object, Map<string, string>>();

function labelNamesById(context: MailRoutingContext): Map<string, string> {
  if (!context.labels) return new Map();
  let names = labelNameMaps.get(context.labels);
  if (!names) {
    names = new Map(context.labels.map((label) => [label.id, label.name]));
    labelNameMaps.set(context.labels, names);
  }
  return names;
}

function itemWithLabelNames(
  item: InboxThreadItem,
  context: MailRoutingContext,
): InboxThreadItem {
  const names = labelNamesById(context);
  const expand = (labels: readonly string[]) => [
    ...new Set(labels.flatMap((id) => expandedLabelValues(id, names.get(id)))),
  ];
  return {
    ...item,
    labels: expand(item.labels),
    ...(item.messageLabelIdsByMessage
      ? {
          messageLabelIdsByMessage: item.messageLabelIdsByMessage.map(
            (labels) => (labels === null ? null : expand(labels)),
          ),
        }
      : {}),
  };
}

function resolveMailQueryAutoLabels(
  expression: MailLocalQueryNode | null,
  mappings: readonly MailAutoLabelMapping[] | undefined,
): Map<string, string> {
  const autoLabelIds = new Map<string, string>();
  const collect = (node: MailLocalQueryNode): void => {
    if (node.kind === "not") return collect(node.child);
    if (node.kind === "and" || node.kind === "or") {
      node.children.forEach(collect);
      return;
    }
    const match = /^(?:splitlabel|autolabel):([a-z0-9_]+)$/i.exec(node.value);
    if (!match) return;
    const mapping = mappings?.find((entry) => entry.id === match[1]);
    if (!mapping?.providerId)
      throw new MailSplitQueryError(
        "A split Auto Label mapping is unavailable.",
        "autoLabelUnavailable",
      );
    autoLabelIds.set(node.value, mapping.providerId);
  };
  if (expression) collect(expression);
  return autoLabelIds;
}

export function assertMailQueryAutoLabelsMapped(
  query: string,
  mappings: readonly MailAutoLabelMapping[],
): void {
  resolveMailQueryAutoLabels(parseLocalMailQuery(query), mappings);
}

export function matchesLocalMailQuery(
  thread: LocalMailThread,
  query: string,
  context: MailRoutingContext,
): boolean {
  const expression = parseLocalMailQuery(query);
  if (!expression) return false;
  if (thread.messages.length) {
    const assessment = assessMessageSplit(thread.messages, query, context);
    if (assessment.status === "complete") return assessment.matches;
  }
  const index = createMailSearchIndex([
    itemWithLabelNames(thread.item, context),
  ]);
  const autoLabelIds = resolveMailQueryAutoLabels(
    expression,
    context.autoLabels,
  );
  const evaluate = (node: MailLocalQueryNode): boolean => {
    if (node.kind === "term") {
      const id = autoLabelIds.get(node.value);
      if (id)
        return (
          thread.item.labels.includes(id) ||
          thread.messages.some((message) => message.labelIds.includes(id))
        );
      return searchMailSearchIndex(index, node.value).length === 1;
    }
    if (node.kind === "not") return !evaluate(node.child);
    return node.kind === "and"
      ? node.children.every(evaluate)
      : node.children.some(evaluate);
  };
  return evaluate(expression);
}

export function filterLocalMailQuery(
  threads: readonly LocalMailThread[],
  query: string,
  context: MailRoutingContext,
): LocalMailThread[] {
  const expression = parseLocalMailQuery(query);
  if (!expression) return [];
  const resolved = threads.map((thread) =>
    itemWithLabelNames(thread.item, context),
  );
  const index = createMailSearchIndex(resolved);
  const positionByItem = new Map<InboxThreadItem, number>();
  resolved.forEach((item, position) => positionByItem.set(item, position));
  const termPositions = new Map<string, ReadonlySet<number>>();
  const positionsFor = (value: string) => {
    let positions = termPositions.get(value);
    if (!positions) {
      positions = new Set(
        searchMailSearchIndex(index, value).map(
          (item) => positionByItem.get(item) ?? -1,
        ),
      );
      termPositions.set(value, positions);
    }
    return positions;
  };
  const autoLabelIds = resolveMailQueryAutoLabels(
    expression,
    context.autoLabels,
  );
  const evaluate = (node: MailLocalQueryNode, position: number): boolean => {
    if (node.kind === "term") {
      const id = autoLabelIds.get(node.value);
      if (id) {
        const thread = threads[position];
        return thread
          ? thread.item.labels.includes(id) ||
              thread.messages.some((message) => message.labelIds.includes(id))
          : false;
      }
      return positionsFor(node.value).has(position);
    }
    if (node.kind === "not") return !evaluate(node.child, position);
    return node.kind === "and"
      ? node.children.every((child) => evaluate(child, position))
      : node.children.some((child) => evaluate(child, position));
  };
  return threads.filter((thread, position) => {
    if (thread.messages.length) {
      const assessment = assessMessageSplit(thread.messages, query, context);
      if (assessment.status === "complete") return assessment.matches;
    }
    return evaluate(expression, position);
  });
}

export type DraftRowLifecycle =
  | "eligible"
  | "archived"
  | "discarded"
  | "sending"
  | "none";

const DRAFT_ROW_ANNOTATIONS = new Set([
  "DRAFT",
  "AI_AGENT_DRAFT",
  "AI_AGENT_DRAFT_EDITED",
]);

/**
 * A standalone draft is a thread whose only labels are DRAFT plus the agent
 * markers, so it never carries INBOX. Archived, discarded and still-sending
 * drafts stay out of the inbox list (A:106462-106490). Any label outside the
 * known set means the thread is not a standalone draft row, never an eligible one.
 */
export function draftRowLifecycle(
  labelIds: readonly string[],
): DraftRowLifecycle {
  const labels = new Set(labelIds);
  if (!labels.has("DRAFT")) return "none";
  const lifecycleMarkers = new Set<string>();
  for (const label of labels) {
    if (DRAFT_ROW_ANNOTATIONS.has(label)) continue;
    if (label === "TRASH" || label === "SH_SENDING" || label === "SH_ARCHIVED")
      lifecycleMarkers.add(label);
    else return "none";
  }
  if (lifecycleMarkers.has("TRASH")) return "discarded";
  if (lifecycleMarkers.has("SH_SENDING")) return "sending";
  if (lifecycleMarkers.has("SH_ARCHIVED")) return "archived";
  return "eligible";
}

export function isLocalMailImportant(
  thread: LocalMailThread,
  context: MailRoutingContext,
): boolean {
  if (thread.item.sortingImportant !== undefined)
    return thread.item.sortingImportant;
  if (
    thread.classification === null ||
    thread.classification === "unclassified" ||
    (thread.classification === "automated" && thread.messages.length === 0)
  )
    return false;
  const isIdentity = (email: string) =>
    context.aliases !== undefined && isMailIdentity(context.aliases, email);
  const messages = thread.messages.length
    ? thread.messages
    : [
        {
          from: thread.item.from,
          fromEmail: thread.item.fromEmail,
          rawFrom: undefined,
          toEmails: thread.item.toEmails ?? [],
          ccEmails: thread.item.ccEmails ?? [],
          bccEmails: thread.item.bccEmails ?? [],
          labelIds: thread.item.labels,
        },
      ];
  return isImportantThreadWithIdentity(
    messages.map((message) => {
      return {
        labelIds: message.labelIds,
        splitEvidence:
          "splitEvidence" in message ? message.splitEvidence : undefined,
        fromEmail: message.fromEmail,
        toEmails: message.toEmails,
        ccEmails: message.ccEmails,
        bccEmails: message.bccEmails,
      };
    }),
    isIdentity,
  );
}

// Checking All only needs Gmail label visibility, even with custom splits.
export function localMailVisibility(thread: LocalMailThread) {
  const labels = new Set(thread.item.labels);
  const messageLabels = thread.messages.length
    ? thread.messages.map((message) => message.labelIds)
    : thread.item.messageLabelIdsByMessage?.length
      ? thread.item.messageLabelIdsByMessage.map(
          // Unknown per-message labels fall back to the thread labels, not to
          // "no labels", so a spam or trash thread stays out of other lists.
          (message) => message ?? thread.item.labels,
        )
      : [thread.item.labels];
  const allSpam =
    labels.has("SPAM") &&
    messageLabels.every((message) => message?.includes("SPAM"));
  const allTrash =
    labels.has("TRASH") &&
    messageLabels.every((message) => message?.includes("TRASH"));
  const hidden = allTrash;
  // Gmail ignores trashed and spam messages when deciding inbox membership, so
  // a thread whose only INBOX messages are trashed or spam is not in the inbox.
  // Search membership can lag an archive; hydrated labels are authoritative.
  const inboxMessages = messageLabels.filter((message) =>
    message?.includes("INBOX"),
  );
  const inInbox =
    !allSpam &&
    !hidden &&
    labels.has("INBOX") &&
    (inboxMessages.length === 0 ||
      inboxMessages.some(
        (message) => !message.includes("TRASH") && !message.includes("SPAM"),
      ));
  return { labels, allSpam, hidden, inInbox };
}

function prepareInboxSplits(settings: MailSplitSettings) {
  const enabledIds = new Set(enabledMailSplitIds(settings));
  const enabled = settings.splits.filter(
    (split) => enabledIds.has(split.externalId) && !split.isDisabled,
  );
  return {
    calendarSplit: enabled.find((split) => split.calendarClassification),
    customSplits: enabled.filter(
      (split) =>
        (split.type === "custom" || split.type === "reminders") &&
        split.query.trim(),
    ),
  };
}

export function createThreadRouter(settings: MailSplitSettings) {
  const splits = prepareInboxSplits(settings);
  return (thread: LocalMailThread, context: MailRoutingContext) =>
    routeLocalThread(thread, settings, context, splits);
}

export function routeThreadToLists(
  thread: LocalMailThread,
  settings: MailSplitSettings,
  context: MailRoutingContext,
): string[] {
  return routeLocalThread(thread, settings, context);
}

function routeLocalThread(
  thread: LocalMailThread,
  settings: MailSplitSettings,
  context: MailRoutingContext,
  prepared?: ReturnType<typeof prepareInboxSplits>,
): string[] {
  const { labels, allSpam, hidden, inInbox } = localMailVisibility(thread);
  if (allSpam) return ["folder:spam"];
  const lists: string[] = [];
  if (inInbox) {
    const { calendarSplit, customSplits } =
      prepared ?? prepareInboxSplits(settings);
    const calendarOutcome = calendarSplit
      ? evaluateCalendarSplit(thread, calendarSplit.query, context)
      : "unknown";
    const calendarLabel = isCalendarLabelledThread(thread, context);
    const calendarLike = Boolean(
      calendarSplit &&
      (calendarLabel ||
        calendarOutcome === "classified" ||
        (calendarOutcome === "unknown" &&
          isCalendarLikeThread(thread, context))),
    );
    const custom = customSplits.filter((split) =>
      split.calendarClassification
        ? calendarLike ||
          evaluateCalendarSplit(thread, split.query, context) === "classified"
        : matchesLocalMailQuery(thread, split.query, context),
    );
    custom.sort(
      (a, b) =>
        settings.order.indexOf(a.externalId) -
        settings.order.indexOf(b.externalId),
    );
    const routedCustom = calendarLike
      ? custom.find((split) => split.calendarClassification)
      : custom[0];
    lists.push(
      routedCustom?.externalId ??
        (isLocalMailImportant(thread, context) ? "important" : "other"),
      "inbox",
    );
  }
  if (labels.has("STARRED") && !hidden) lists.push("folder:starred");
  if (labels.has("SENT") && !hidden) lists.push("folder:sent");
  if (!inInbox && !hidden && !labels.has("DRAFT")) lists.push("folder:done");
  if (labels.has("SPAM")) lists.push("folder:spam");
  if (labels.has("TRASH")) lists.push("folder:trash");
  if (thread.item.reminder) lists.push("folder:reminders");
  return lists;
}

function isCalendarLikeThread(
  thread: LocalMailThread,
  context: MailRoutingContext,
): boolean {
  const messages = thread.messages;
  const attachments = thread.item.attachmentMetadata ?? [];
  if (
    attachments.some(
      (attachment) =>
        attachment.filename.toLowerCase().endsWith(".ics") ||
        /^(text\/calendar|application\/ics)$/i.test(attachment.mimeType ?? ""),
    )
  )
    return true;
  if (/^(updated\s+)?invitation\s*:/i.test(thread.item.subject.trim()))
    return true;
  return messages.some((message) =>
    /(?:^|[._+-])(?:calendar|calendly|meeting)(?:[._+-]|@|$)/i.test(
      message.fromEmail,
    ),
  );
}

function isCalendarLabelledThread(
  thread: LocalMailThread,
  context: MailRoutingContext,
): boolean {
  const labelNames = labelNamesById(context);
  return [
    ...thread.item.labels,
    ...thread.messages.flatMap((message) => message.labelIds),
  ].some(
    (id) =>
      labelNames.get(id)?.toLowerCase() === "calendar" ||
      id.toLowerCase() === "calendar",
  );
}

export interface MailPageCursor {
  sort: number;
  id: string;
}

export function compareLocalMailThreads(
  a: Pick<LocalMailThread, "sort" | "id">,
  b: Pick<LocalMailThread, "sort" | "id">,
): number {
  return compareThreadOrder(a, b);
}

export function localMailListSort(
  listId: string,
  thread: Pick<LocalMailThread, "sort" | "messages">,
): number {
  if (listId !== "folder:sent") return thread.sort;
  let newest = Number.NEGATIVE_INFINITY;
  for (const message of thread.messages) {
    if (!message.labelIds?.includes("SENT")) continue;
    const date = Date.parse(message.date);
    if (Number.isFinite(date) && date > newest) newest = date;
  }
  return Number.isFinite(newest) ? newest : thread.sort;
}

export function compareLocalMailThreadsForList(
  listId: string,
  a: Pick<LocalMailThread, "sort" | "id" | "messages">,
  b: Pick<LocalMailThread, "sort" | "id" | "messages">,
): number {
  return compareThreadOrder(
    { sort: localMailListSort(listId, a), id: a.id },
    { sort: localMailListSort(listId, b), id: b.id },
  );
}

export function selectLocalMailPage(
  threads: readonly LocalMailThread[],
  options: {
    limit: number;
    minSort: number | null;
    after?: MailPageCursor | null;
  },
) {
  const sorted = uniqueByThreadId(
    threads
      .filter(
        (thread) =>
          (options.minSort === null || thread.sort >= options.minSort) &&
          (!options.after ||
            compareLocalMailThreads(thread, options.after) > 0),
      )
      .sort(compareLocalMailThreads),
    (thread) => thread.id,
  );
  const items = sorted.slice(0, options.limit);
  const last = items[items.length - 1];
  return {
    items,
    hasMore: sorted.length > items.length,
    nextCursor: last ? { sort: last.sort, id: last.id } : null,
  };
}
