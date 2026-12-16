import type { DefaultInboxSplitId } from "../../shared/inbox-threads.js";

export const mail2TriageCategories = [
  "person",
  "team",
  "pitch",
  "news",
  "marketing",
  "receipt",
  "notification",
  "calendar",
  "social",
  "other",
] as const;

export type Mail2TriageCategory = (typeof mail2TriageCategories)[number];
export type Mail2PriorityBucket = "high" | "normal" | "low";
export type Mail2SplitId = DefaultInboxSplitId;

export type MailHeader = { name: string; value: string };
export type AttachmentMetadata = {
  filename?: string | null;
  mimeType?: string | null;
};

export type PrecedenceValue =
  | "bulk"
  | "list"
  | "junk"
  | "normal"
  | "unknown"
  | null;
export type AutoSubmittedValue =
  | "no"
  | "auto-generated"
  | "auto-replied"
  | "auto-forwarded"
  | "unknown"
  | null;

export type Mail2HeaderSignals = {
  hasListUnsubscribe: boolean;
  isBulk: boolean;
  isAutoSubmitted: boolean;
  listId: string | null;
  listIdStatus: "absent" | "present" | "invalid";
  precedence: PrecedenceValue;
  autoSubmitted: AutoSubmittedValue;
  hasIcs: boolean;
  hasGithubReason: boolean;
};

export type SenderRule = {
  id: string;
  scope: "sender" | "domain";
  value: string;
  category?: Mail2TriageCategory;
  priorityFloor?: "normal" | "high";
};

export type ModelQuestion = {
  kind: "category" | "needs_action" | "urgency" | "custom_tag";
  key?: string;
};

export type HardRuleResult = {
  source: "calendar_attachment" | "github_header" | "sender_rule" | null;
  forcedCategory: Mail2TriageCategory | null;
  priorityFloor: "normal" | "high" | null;
  matchedSenderRuleId: string | null;
  reasonCodes: string[];
  unansweredQuestions: ModelQuestion[];
  requiresModel: boolean;
};

function valuesFor(headers: readonly MailHeader[], name: string): string[] {
  const normalized = name.toLowerCase();
  return headers
    .filter((header) => header.name.trim().toLowerCase() === normalized)
    .map((header) => header.value.trim());
}

function hasHeader(headers: readonly MailHeader[], name: string): boolean {
  const normalized = name.toLowerCase();
  return headers.some(
    (header) => header.name.trim().toLowerCase() === normalized,
  );
}

function normalizePrecedence(value: string | undefined): PrecedenceValue {
  if (value === undefined) return null;
  const normalized = value.toLowerCase();
  if (
    normalized === "bulk" ||
    normalized === "list" ||
    normalized === "junk" ||
    normalized === "normal"
  ) {
    return normalized;
  }
  return "unknown";
}

function normalizeAutoSubmitted(value: string | undefined): AutoSubmittedValue {
  if (value === undefined) return null;
  const normalized = value.split(";", 1)[0]!.trim().toLowerCase();
  if (
    normalized === "no" ||
    normalized === "auto-generated" ||
    normalized === "auto-replied" ||
    normalized === "auto-forwarded"
  ) {
    return normalized;
  }
  return "unknown";
}

function normalizeListId(
  value: string | undefined,
): Pick<Mail2HeaderSignals, "listId" | "listIdStatus"> {
  if (value === undefined) return { listId: null, listIdStatus: "absent" };
  const trimmed = value.trim();
  const bracketed = trimmed.match(/<([^<>]*)>/);
  const listId = (bracketed?.[1] ?? trimmed).trim();
  if (
    !listId ||
    /[<>]/.test(listId) ||
    listId.length > 120 ||
    /[\r\n\u0000-\u001f]/.test(listId)
  ) {
    return { listId: null, listIdStatus: "invalid" };
  }
  return { listId, listIdStatus: "present" };
}

function isCalendarAttachment(
  attachments: readonly AttachmentMetadata[],
): boolean {
  return attachments.some((attachment) => {
    const filename = attachment.filename?.trim().toLowerCase() ?? "";
    const mimeType =
      attachment.mimeType?.split(";")[0]?.trim().toLowerCase() ?? "";
    return (
      filename.endsWith(".ics") ||
      mimeType === "text/calendar" ||
      mimeType === "application/ics"
    );
  });
}

export function deriveMail2HeaderSignals(
  headers: readonly MailHeader[],
  attachments: readonly AttachmentMetadata[],
): Mail2HeaderSignals {
  const listIdResult = normalizeListId(valuesFor(headers, "List-Id")[0]);
  const precedence = normalizePrecedence(valuesFor(headers, "Precedence")[0]);
  const autoSubmitted = normalizeAutoSubmitted(
    valuesFor(headers, "Auto-Submitted")[0],
  );
  const hasListUnsubscribe = hasHeader(headers, "List-Unsubscribe");
  const hasIcs =
    isCalendarAttachment(attachments) ||
    valuesFor(headers, "Content-Type").some((value) => {
      const mimeType = value.split(";")[0]?.trim().toLowerCase() ?? "";
      return mimeType === "text/calendar" || mimeType === "application/ics";
    });

  return {
    hasListUnsubscribe,
    isBulk:
      hasListUnsubscribe ||
      hasHeader(headers, "List-Id") ||
      precedence === "bulk" ||
      precedence === "list" ||
      precedence === "junk",
    isAutoSubmitted: autoSubmitted !== null && autoSubmitted !== "no",
    ...listIdResult,
    precedence,
    autoSubmitted,
    hasIcs,
    hasGithubReason: hasHeader(headers, "X-GitHub-Reason"),
  };
}

function containsAddress(
  value: string | null | undefined,
  address: string,
): boolean {
  if (!value) return false;
  let current = "";
  let quoted = false;
  let escaped = false;
  let angle = false;
  let commentDepth = 0;
  const mailboxes: string[] = [];
  for (const character of value) {
    if (commentDepth) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === "(") commentDepth++;
      else if (character === ")") commentDepth--;
      continue;
    }
    if (escaped) {
      escaped = false;
    } else if (character === "\\" && quoted) {
      escaped = true;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (!quoted && character === "(") {
      commentDepth = 1;
      continue;
    } else if (!quoted && character === "<") {
      angle = true;
    } else if (!quoted && character === ">") {
      angle = false;
    }
    if (!quoted && !angle && (character === "," || character === ";")) {
      mailboxes.push(current);
      current = "";
    } else if (
      !quoted &&
      !angle &&
      character === ":" &&
      !current.includes("@")
    ) {
      current = "";
    } else {
      current += character;
    }
  }
  mailboxes.push(current);
  return mailboxes.some((mailbox) => senderAddress(mailbox) === address);
}

export function deriveRecipientSignals(input: {
  to: string | null | undefined;
  cc: string | null | undefined;
  userEmail: string;
}): { toMe: boolean; ccMe: boolean } {
  const userEmail = input.userEmail.trim().toLowerCase();
  if (!userEmail)
    throw new Error("userEmail is required to derive recipient signals");
  return {
    toMe: containsAddress(input.to, userEmail),
    ccMe: containsAddress(input.cc, userEmail),
  };
}

function senderAddress(from: string): string | null {
  const trimmed = from.trim();
  const mailbox = trimmed.match(/<([^<>]+)>\s*$/)?.[1] ?? trimmed;
  if (!mailbox || /[\s<>(),"]/.test(mailbox)) return null;

  const at = mailbox.lastIndexOf("@");
  if (at < 1 || at === mailbox.length - 1 || mailbox.indexOf("@") !== at)
    return null;
  return mailbox.toLowerCase();
}

function normalizedDomain(value: string): string | null {
  const domain = value
    .trim()
    .replace(/^@/, "")
    .replace(/\.$/, "")
    .toLowerCase();
  if (!domain || domain.includes("@") || /[\s<>]/.test(domain)) return null;
  return domain;
}

function ruleMatchesSender(rule: SenderRule, address: string): boolean {
  if (rule.scope === "sender")
    return rule.value.trim().toLowerCase() === address;
  const domain = normalizedDomain(rule.value);
  const senderDomain = address.split("@")[1];
  return Boolean(
    domain &&
    senderDomain &&
    (senderDomain === domain || senderDomain.endsWith("." + domain)),
  );
}

export function matchSenderRule(
  from: string,
  senderRules: readonly SenderRule[],
): SenderRule | null {
  const address = senderAddress(from);
  if (!address) return null;

  return (
    senderRules
      .filter((rule) => ruleMatchesSender(rule, address))
      .sort((left, right) => {
        if (left.scope !== right.scope) return left.scope === "sender" ? -1 : 1;
        if (left.scope === "domain" && right.scope === "domain") {
          const leftLength = normalizedDomain(left.value)?.length ?? 0;
          const rightLength = normalizedDomain(right.value)?.length ?? 0;
          return rightLength - leftLength;
        }
        return 0;
      })[0] ?? null
  );
}

export function resolveHardHeaderRule(input: {
  signals: Mail2HeaderSignals;
  from: string;
  senderRules: readonly SenderRule[];
  questions: readonly ModelQuestion[];
}): HardRuleResult {
  let source: HardRuleResult["source"] = null;
  let forcedCategory: Mail2TriageCategory | null = null;
  let priorityFloor: HardRuleResult["priorityFloor"] = null;
  let matchedSenderRuleId: string | null = null;

  // Calendar payload metadata takes precedence over sender identity.
  if (input.signals.hasIcs) {
    source = "calendar_attachment";
    forcedCategory = "calendar";
  } else if (input.signals.hasGithubReason) {
    source = "github_header";
    forcedCategory = "notification";
  } else {
    const senderRule = matchSenderRule(input.from, input.senderRules);
    if (senderRule) {
      source = "sender_rule";
      forcedCategory = senderRule.category ?? null;
      priorityFloor = senderRule.priorityFloor ?? null;
      matchedSenderRuleId = senderRule.id;
    }
  }

  const unansweredQuestions = input.questions.filter(
    (question) => question.kind !== "category" || forcedCategory === null,
  );

  const reasonCodes = source === "sender_rule" ? ["you_corrected_this"] : [];

  return {
    source,
    forcedCategory,
    priorityFloor,
    matchedSenderRuleId,
    reasonCodes,
    unansweredQuestions,
    requiresModel: unansweredQuestions.length > 0,
  };
}

export function resolveMail2Split(input: {
  category: Mail2TriageCategory;
  priorityBucket?: Mail2PriorityBucket | null;
}): Mail2SplitId {
  if (
    input.priorityBucket === "high" ||
    input.category === "person" ||
    input.category === "team"
  ) {
    return "important";
  }
  return "other";
}
