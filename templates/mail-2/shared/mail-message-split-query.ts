import {
  classifyCalendarSplit,
  type MailCalendarOutcome,
} from "./mail-calendar-classification.js";
import {
  buildMailLabelsBySlug,
  mailLabelSlug,
  parseLocalMailQuery,
  MailSplitQueryError,
  type MailLocalQueryNode,
} from "./mail-local-model.js";
export { discoverBracketedAutoLabelMappings } from "./mail-local-model.js";
import type {
  MailMessageMetadata,
  MailRoutingContext,
} from "./mail-local-types.js";
import { mailSearchCategoryLabelId } from "./mail-search-categories.js";

interface SplitMessage {
  id: string;
  from: string;
  fromEmail: string;
  sender?: { name: string | null; email: string } | null | undefined;
  labelIds: readonly string[];
  toEmails?: readonly string[] | undefined;
  ccEmails?: readonly string[] | undefined;
  bccEmails?: readonly string[] | undefined;
  recipientContacts?:
    | ReadonlyArray<{ name: string | null; email: string }>
    | undefined;
}
interface SplitMessageEvidence {
  messageId: string;
  eligible: boolean;
  aiMatches?: readonly string[] | undefined;
  attachments?:
    | ReadonlyArray<{ filename: string; mimeType: string }>
    | undefined;
}
function isLocalDraftMessageId(id: string): boolean {
  if (id.length !== 21 || !id.startsWith("draft")) return false;
  for (let i = 5; i < 21; i++) {
    const code = id.charCodeAt(i);
    const isHex = (code >= 48 && code <= 57) || (code >= 97 && code <= 102);
    if (!isHex) return false;
  }
  return true;
}

function splitTermField(value: string): { field: string; raw: string } {
  const colon = value.indexOf(":");
  if (colon <= 0) return { field: "", raw: "" };
  for (let i = 0; i < colon; i++) {
    const code = value.charCodeAt(i);
    const isLetter = (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
    if (!isLetter) return { field: "", raw: "" };
  }
  return {
    field: value.slice(0, colon).toLowerCase(),
    raw: value.slice(colon + 1),
  };
}

function unwrapDoubleQuotes(raw: string): string {
  if (raw.length >= 2 && raw.startsWith('"') && raw.endsWith('"')) {
    return raw.slice(1, -1);
  }
  return raw;
}

function isReservedSplitAddress(value: string): boolean {
  const lower = value.toLowerCase();
  return lower.startsWith("reminder@") || lower.startsWith("public@");
}

function isThreadLabelTerm(term: string): boolean {
  const lower = term.toLowerCase();
  return (
    lower.startsWith("label:") ||
    lower.startsWith("category:") ||
    lower.startsWith("autolabel:") ||
    lower.startsWith("splitlabel:")
  );
}

export function messageSplitEvidence(
  messages: ReadonlyArray<
    Pick<MailMessageMetadata, "id" | "calendar" | "splitEvidence">
  >,
): SplitMessageEvidence[] | null {
  const evidence: SplitMessageEvidence[] = [];
  for (const message of messages) {
    const calendar = message.calendar;
    if (calendar && calendar.messageId !== message.id) return null;
    const visibility = message.splitEvidence ?? calendar;
    if (
      !visibility ||
      typeof visibility.hidden !== "boolean" ||
      typeof visibility.triggeredReminder !== "boolean" ||
      isLocalDraftMessageId(message.id)
    )
      return null;
    if (
      message.splitEvidence &&
      calendar &&
      typeof calendar.hidden === "boolean" &&
      typeof calendar.triggeredReminder === "boolean" &&
      (calendar.hidden !== visibility.hidden ||
        calendar.triggeredReminder !== visibility.triggeredReminder)
    )
      return null;
    evidence.push({
      messageId: message.id,
      eligible: !visibility.hidden && !visibility.triggeredReminder,
      ...(message.splitEvidence?.aiMatches
        ? { aiMatches: message.splitEvidence.aiMatches }
        : {}),
      ...(calendar ? { attachments: calendar.attachments } : {}),
    });
  }
  return evidence;
}

export const calendarMessageEvidence = messageSplitEvidence;

type Result =
  | { status: "complete"; matchedIds: string[] }
  | { status: "incomplete" };
const IGNORED_LEADING_CONTACT_MARKS = new Set([
  "#",
  "$",
  "%",
  "*",
  ",",
  ".",
  "/",
  ";",
  "@",
  "\\",
  "^",
  "|",
]);

function isAsciiWordSeparator(code: number): boolean {
  return (
    (code >= 9 && code <= 13) ||
    (code >= 32 && code <= 47) ||
    (code >= 58 && code <= 64) ||
    (code >= 91 && code <= 96) ||
    (code >= 123 && code <= 126)
  );
}

function splitContactWords(value: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let cursor = 0;
  while (cursor < value.length) {
    if (isAsciiWordSeparator(value.charCodeAt(cursor))) {
      parts.push(value.slice(start, cursor));
      while (
        cursor < value.length &&
        isAsciiWordSeparator(value.charCodeAt(cursor))
      ) {
        cursor++;
      }
      start = cursor;
    } else {
      cursor++;
    }
  }
  parts.push(value.slice(start));
  return parts;
}

function normalizeContactTerm(value: string): string {
  let offset = 0;
  while (
    offset < value.length &&
    IGNORED_LEADING_CONTACT_MARKS.has(value.charAt(offset))
  ) {
    offset++;
  }
  return value.slice(offset).toLowerCase();
}

function canonicalAddress(value: string): string {
  const parts = value.split("@");
  parts[0] = (parts[0] ?? "").replace(/\+.*/, "").replace(/\./g, "");
  return parts.join("@").toLowerCase();
}

function contactEmailMatches(value: string, address: string): boolean {
  const term = normalizeContactTerm(value);
  const email = address.toLowerCase();
  const canonical = canonicalAddress(email);
  return (
    (email.includes(term) || canonical.includes(term)) &&
    (email === term ||
      canonical === term ||
      (!term.includes("@") && email.endsWith(`.${term}`)) ||
      email.split("@").includes(term) ||
      email.split(/[.@]/).includes(term))
  );
}

function contactMatches(value: string, message: SplitMessage): boolean {
  const term = normalizeContactTerm(value);
  const name = message.from.toLowerCase();
  const email = message.fromEmail.toLowerCase();
  const canonical = canonicalAddress(email);
  if (![name, email, canonical].some((part) => part.includes(term)))
    return false;
  return (
    name === term ||
    email === term ||
    canonical === term ||
    (!term.includes("@") && email.endsWith(`.${term}`)) ||
    email.split("@").includes(term) ||
    email.split(/[.@]/).includes(term) ||
    splitContactWords(term).every((part) =>
      splitContactWords(name).includes(part),
    )
  );
}

function filenameMatches(
  value: string,
  attachment: { filename: string; mimeType: string },
): boolean {
  const term = value.toLowerCase();
  const name = attachment.filename.toLowerCase();
  const mime = attachment.mimeType.toLowerCase();
  return (
    name === term ||
    mime === term ||
    splitContactWords(term).every(
      (part) =>
        splitContactWords(name).includes(part) ||
        splitContactWords(mime).includes(part),
    )
  );
}

function categoryLabel(value: string): string | null {
  return value.toLowerCase() === "personal"
    ? "CATEGORY_PERSONAL"
    : mailSearchCategoryLabelId(value);
}

const NO_LABELS: NonNullable<MailRoutingContext["labels"]> = [];
const splitLabelMaps = new WeakMap<object, Map<string, string>>();

function splitLabelsBySlug(context: MailRoutingContext): Map<string, string> {
  const labels = context.labels ?? NO_LABELS;
  let labelsBySlug = splitLabelMaps.get(labels);
  if (!labelsBySlug) {
    labelsBySlug = buildMailLabelsBySlug([
      ...labels,
      { id: "INBOX", name: "Inbox" },
      { id: "STARRED", name: "Starred" },
      { id: "CATEGORY_PERSONAL", name: "category_personal" },
    ]);
    splitLabelMaps.set(labels, labelsBySlug);
  }
  return labelsBySlug;
}

export function evaluateMessageSplitQuery(
  messages: readonly SplitMessage[],
  query: string,
  context: MailRoutingContext,
  evidence: readonly SplitMessageEvidence[],
): Result {
  const expression = parseLocalMailQuery(query);
  if (!expression) return { status: "complete", matchedIds: [] };
  const byId = new Map(evidence.map((entry) => [entry.messageId, entry]));
  if (
    byId.size !== evidence.length ||
    byId.size !== messages.length ||
    new Set(messages.map((message) => message.id)).size !== messages.length ||
    messages.some((message) => !byId.has(message.id)) ||
    evidence.some((entry) => typeof entry.eligible !== "boolean")
  )
    return { status: "incomplete" };
  const leaves: Array<{
    node: MailLocalQueryNode & { kind: "term" };
    field: string;
    value: string;
    quoted: boolean;
  }> = [];
  const collect = (node: MailLocalQueryNode): void => {
    if (node.kind === "not") return collect(node.child);
    if (node.kind === "and" || node.kind === "or") {
      node.children.forEach(collect);
      return;
    }
    const { field, raw } = splitTermField(node.value);
    leaves.push({
      node,
      field,
      value: unwrapDoubleQuotes(raw),
      quoted: raw.startsWith('"'),
    });
  };
  collect(expression);
  if (
    leaves.some(
      ({ field, value, quoted }) =>
        ![
          "from",
          "to",
          "autolabel",
          "splitlabel",
          "filename",
          "label",
          "category",
          "aimatch",
        ].includes(field) ||
        (field === "category" && !categoryLabel(value)) ||
        (field === "to" &&
          (isReservedSplitAddress(value) ||
            (!quoted &&
              value.toLowerCase() === "me" &&
              !context.aliases?.some((alias) => alias.active)) ||
            messages.some(
              (message) =>
                !Array.isArray(message.toEmails) ||
                !Array.isArray(message.ccEmails) ||
                !Array.isArray(message.bccEmails),
            ))) ||
        (field === "label" && !context.labels) ||
        (field === "from" &&
          !quoted &&
          value.toLowerCase() === "me" &&
          !context.aliases?.some((alias) => alias.active)) ||
        (field === "from" && isReservedSplitAddress(value)) ||
        ((field === "autolabel" || field === "splitlabel") &&
          !context.autoLabels?.find((entry) => entry.id === value)
            ?.providerId) ||
        (field === "filename" &&
          evidence.some((entry) => entry.eligible && !entry.attachments)),
    )
  )
    return { status: "incomplete" };
  const eligibleLabels = new Set(
    messages.flatMap((message) =>
      byId.get(message.id)!.eligible ? message.labelIds : [],
    ),
  );
  const slug = mailLabelSlug;
  const labelsBySlug = splitLabelsBySlug(context);
  const evaluate = (
    node: MailLocalQueryNode,
    message: SplitMessage,
    proof: SplitMessageEvidence,
  ): boolean | null => {
    if (node.kind === "not") {
      const result = evaluate(node.child, message, proof);
      return result === null ? null : !result;
    }
    if (node.kind === "and" || node.kind === "or") {
      const results = node.children.map((child) =>
        evaluate(child, message, proof),
      );
      if (node.kind === "and" && results.includes(false)) return false;
      if (node.kind === "or" && results.includes(true)) return true;
      return results.includes(null) ? null : node.kind === "and";
    }
    const leaf = leaves.find((entry) => entry.node === node)!;
    if (leaf.field === "category") {
      const label = categoryLabel(leaf.value);
      return label === null ? null : eligibleLabels.has(label);
    }
    if (leaf.field === "label") {
      const id = labelsBySlug.get(slug(leaf.value)) ?? leaf.value;
      return [...eligibleLabels].some((label) => slug(label) === slug(id));
    }
    if (leaf.field === "aimatch")
      return proof.aiMatches ? proof.aiMatches.includes(leaf.value) : null;
    if (leaf.field === "autolabel" || leaf.field === "splitlabel") {
      const providerId = context.autoLabels!.find(
        (entry) => entry.id === leaf.value,
      )!.providerId!;
      const id = labelsBySlug.get(slug(providerId)) ?? providerId;
      return [...eligibleLabels].some((label) => slug(label) === slug(id));
    }
    if (leaf.field === "filename")
      return proof.attachments!.some((attachment) =>
        filenameMatches(leaf.value, attachment),
      );
    if (leaf.field === "to") {
      const recipients = [
        ...message.toEmails!,
        ...message.ccEmails!,
        ...message.bccEmails!,
      ];
      const terms =
        !leaf.quoted && leaf.value.toLowerCase() === "me"
          ? context
              .aliases!.filter((alias) => alias.active)
              .map((alias) => alias.email)
          : [leaf.value];
      if (
        recipients.some((email) =>
          terms.some((term) => contactEmailMatches(term, email)),
        )
      )
        return true;
      const contacts = message.recipientContacts;
      if (contacts !== undefined && !Array.isArray(contacts)) return null;
      if (!recipients.length) return contacts && contacts.length ? null : false;
      if (
        !Array.isArray(contacts) ||
        contacts.some(
          (contact) =>
            !contact ||
            typeof contact !== "object" ||
            typeof contact.email !== "string" ||
            (contact.name !== null && typeof contact.name !== "string"),
        )
      )
        return null;
      const addresses = new Set(
        contacts.map((contact) => contact.email.toLowerCase()),
      );
      const recipientAddresses = new Set(
        recipients.map((email) => email.toLowerCase()),
      );
      if (
        addresses.size !== recipientAddresses.size ||
        [...recipientAddresses].some((email) => !addresses.has(email))
      )
        return null;
      if (
        contacts.some(
          (contact) =>
            contact.name !== null &&
            terms.some((term) =>
              contactMatches(term, {
                ...message,
                from: contact.name!,
                fromEmail: contact.email,
              }),
            ),
        )
      )
        return true;
      return contacts.some((contact) => contact.name === null) ? null : false;
    }
    const terms =
      !leaf.quoted && leaf.value.toLowerCase() === "me"
        ? context
            .aliases!.filter((alias) => alias.active)
            .map((alias) => alias.email)
        : [leaf.value];
    if (terms.some((term) => contactMatches(term, message))) return true;
    if (message.sender === undefined) return null;
    if (
      message.sender !== null &&
      (typeof message.sender !== "object" ||
        (message.sender.name !== null &&
          typeof message.sender.name !== "string") ||
        typeof message.sender.email !== "string")
    )
      return null;
    if (!message.sender) return false;
    if (message.sender.name === null)
      return terms.some((term) =>
        contactEmailMatches(term, message.sender!.email),
      )
        ? true
        : null;
    if (
      terms.some((term) =>
        contactMatches(term, {
          ...message,
          from: message.sender!.name!,
          fromEmail: message.sender!.email,
        }),
      )
    )
      return true;
    return false;
  };
  const matchedIds: string[] = [];
  for (const message of messages) {
    const proof = byId.get(message.id)!;
    // INBOX is a thread-level label; every caller evaluates a thread that is
    // already known to be in the inbox, and real messages often carry only
    // their own labels with no INBOX. Requiring it per message skipped every
    // message and made custom splits match nothing, so only eligibility gates
    // the message now.
    if (!proof.eligible) continue;
    const result = evaluate(expression, message, proof);
    if (result === null) return { status: "incomplete" };
    if (result) matchedIds.push(message.id);
  }
  return { status: "complete", matchedIds };
}

export function evaluateCalendarSplit(
  thread: {
    messages: ReadonlyArray<
      SplitMessage & Pick<MailMessageMetadata, "calendar" | "splitEvidence">
    >;
  },
  query: string,
  context: MailRoutingContext,
): MailCalendarOutcome {
  if (
    !thread.messages.length ||
    thread.messages.some((message) => !message.calendar)
  )
    return "unknown";
  const evidence = calendarMessageEvidence(thread.messages);
  if (!evidence) return "unknown";
  try {
    const result = evaluateMessageSplitQuery(
      thread.messages,
      query,
      context,
      evidence,
    );
    if (result.status !== "complete") return "unknown";
    const evidenceById = new Map(
      evidence.map((entry) => [entry.messageId, entry]),
    );
    const eligibleCalendarMessages = thread.messages.flatMap((message) =>
      evidenceById.get(message.id)?.eligible === true &&
      !message.labelIds.includes("DRAFT") &&
      message.calendar
        ? [message.calendar]
        : [],
    );
    const eligibleIds = new Set(
      eligibleCalendarMessages.map((message) => message.messageId),
    );
    const matchedEligibleIds = result.matchedIds.filter((id) =>
      eligibleIds.has(id),
    );
    return classifyCalendarSplit(eligibleCalendarMessages, matchedEligibleIds);
  } catch (error) {
    if (error instanceof MailSplitQueryError) return "unknown";
    throw error;
  }
}

export function assessMessageSplit(
  messages: readonly (SplitMessage &
    Pick<MailMessageMetadata, "calendar" | "splitEvidence">)[],
  query: string,
  context: MailRoutingContext,
):
  | { status: "complete"; matches: boolean }
  | { status: "needs-refresh" | "incomplete" } {
  if (!messages.length) return { status: "incomplete" };
  const potentialEvidence = messages.map((message) => ({
    messageId: message.id,
    eligible: true,
    ...(message.calendar ? { attachments: message.calendar.attachments } : {}),
  }));
  const potential = evaluateMessageSplitQuery(
    messages,
    query,
    context,
    potentialEvidence,
  );
  if (potential.status !== "complete") {
    const hasField = (node: MailLocalQueryNode, field: string): boolean =>
      node.kind === "not"
        ? hasField(node.child, field)
        : node.kind === "term"
          ? node.value.toLowerCase().startsWith(`${field}:`)
          : node.children.some((child) => hasField(child, field));
    const expression = parseLocalMailQuery(query);
    return expression &&
      ((hasField(expression, "from") &&
        messages.some((m) => m.sender === undefined)) ||
        (hasField(expression, "to") &&
          messages.some((m) => m.recipientContacts === undefined)))
      ? { status: "needs-refresh" }
      : { status: "incomplete" };
  }
  const evidence = messageSplitEvidence(messages);
  if (!evidence) {
    const expression = parseLocalMailQuery(query);
    const hasNegatedThreadLabel = (
      node: MailLocalQueryNode,
      negated = false,
    ): boolean => {
      if (node.kind === "not")
        return hasNegatedThreadLabel(node.child, !negated);
      if (node.kind === "and" || node.kind === "or")
        return node.children.some((child) =>
          hasNegatedThreadLabel(child, negated),
        );
      return negated && isThreadLabelTerm(node.value);
    };
    if (
      potential.matchedIds.length ||
      (expression && hasNegatedThreadLabel(expression))
    )
      return { status: "needs-refresh" };
    return { status: "complete", matches: false };
  }
  const result = evaluateMessageSplitQuery(messages, query, context, evidence);
  return result.status === "complete"
    ? { status: "complete", matches: result.matchedIds.length > 0 }
    : { status: "incomplete" };
}
