import type {
  AutoArchiveDecider,
  AutoArchiveMatchMode,
  AutoArchiveReason,
} from "../../shared/mail-auto-archive.js";

export const AUTO_ARCHIVE_METADATA_HEADERS = [
  "From",
  "Subject",
  "Date",
  "List-Id",
  "List-Unsubscribe",
  "Precedence",
  "Auto-Submitted",
  "X-GitHub-Sender",
  "X-GitHub-Reason",
] as const;

export type AutoArchiveMessage = {
  id: string;
  labelIds: readonly string[];
  fromName: string;
  fromEmail: string;
  subject: string;
  snippet: string;
  headers: Readonly<Record<string, string>>;
};

export type AutoArchiveThread = {
  threadId: string;
  historyId: string;
  messages: readonly AutoArchiveMessage[];
};

export type AutoArchiveCriteria = {
  senders: readonly string[];
  matchMode: AutoArchiveMatchMode;
  prompt?: string;
};

type MessageSignal =
  | { signal: "automated"; reason: AutoArchiveReason }
  | { signal: "human" }
  | { signal: "unclear" };

export type AutoArchiveThreadCheck =
  | { outcome: "out_of_scope" }
  | {
      outcome: "archive" | "keep";
      reason: AutoArchiveReason;
      decidedBy: AutoArchiveDecider;
    }
  | { outcome: "ask_ai" };

const GITHUB_DOMAIN = "github.com";
// These services deliver what a person wrote from a no-reply address, so the
// sender alone never proves a message is automated.
const HUMAN_RELAY_DOMAINS = [
  "asana.com",
  "atlassian.net",
  "docs.google.com",
  "figma.com",
  "gitlab.com",
  "linear.app",
  "notion.so",
  "slack.com",
];
const NOREPLY_LOCAL_PART =
  /^(?:no-?reply|do-?not-?reply|notifications?|alerts?|mailer-daemon|postmaster|bounces?|builds?)(?:[+._-]|$)/i;
const BOT_NAME = /\[bot\]$/i;
const GITHUB_CI_SUBJECT =
  /^(?:(?:re|fwd?):\s*)?\[[^\]]+\]\s+(?:pr\s+)?run\s+(?:failed|cancell?ed|succeeded|completed)\b/i;
const GITHUB_FOOTER =
  /(?:\s*[—–-]{1,2}\s|\s*reply to this email|\s*you are receiving|\s*$)/i;
const GITHUB_EVENT_LINES = [
  /^@?[\w-]+(?:\[bot\])? approved this pull request\.?/i,
  /^merged #\d+ into \S+\.?/i,
  /^(?:closed|reopened) #\d+\.?/i,
  /^@?[\w-]+(?:\[bot\])? pushed \d+ commits?\b[^.]*\.?/i,
  /^@?[\w-]+(?:\[bot\])? deleted the \S+ branch\.?/i,
];

function senderLabel(sender: string): string {
  const domain = sender.includes("@") ? domainOf(sender) : sender;
  return domain.split(".")[0] ?? domain;
}

/** The prompt Auto Archive writes for a rule that only asks for automated mail. */
export function standardAutoArchivePrompt(senders: readonly string[]): string {
  const names = [...new Set(senders.map(senderLabel))];
  return `auto archive all ${names.length ? names.join(" and ") : "mail"} notifications that are not a message from a human`;
}

const normalizePrompt = (prompt: string) =>
  prompt.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * A header signal may archive without the AI only when the owner's prompt is
 * exactly the standard generated one. A bag of known words cannot show that a
 * prompt means the whole sender scope, so any edit is consulted instead.
 */
export function autoArchivePromptIsStandard(
  prompt: string | undefined,
  senders: readonly string[],
): boolean {
  if (prompt === undefined) return true;
  return (
    normalizePrompt(prompt) ===
    normalizePrompt(standardAutoArchivePrompt(senders))
  );
}

function domainOf(email: string): string {
  return email.slice(email.lastIndexOf("@") + 1).toLowerCase();
}

function isDomainOrSubdomain(domain: string, parent: string): boolean {
  return domain === parent || domain.endsWith(`.${parent}`);
}

export function matchesAutoArchiveSender(
  fromEmail: string,
  senders: readonly string[],
): boolean {
  const email = fromEmail.trim().toLowerCase();
  return senders.some((sender) =>
    sender.includes("@")
      ? email === sender
      : isDomainOrSubdomain(domainOf(email), sender),
  );
}

function isGithubEventLine(snippet: string): boolean {
  const text = snippet.trim();
  return GITHUB_EVENT_LINES.some((line) => {
    const match = line.exec(text);
    if (!match) return false;
    const rest = text.slice(match[0].length);
    const footer = GITHUB_FOOTER.exec(rest);
    return footer?.index === 0;
  });
}

function classifyGithubMessage(message: AutoArchiveMessage): MessageSignal {
  const actor = message.headers["x-github-sender"]?.trim() ?? "";
  const reason = message.headers["x-github-reason"]?.trim().toLowerCase() ?? "";
  if (reason === "ci_activity" || GITHUB_CI_SUBJECT.test(message.subject)) {
    return { signal: "automated", reason: "github_ci" };
  }
  if (BOT_NAME.test(actor) || BOT_NAME.test(message.fromName)) {
    return { signal: "automated", reason: "github_bot" };
  }
  if (isGithubEventLine(message.snippet)) {
    return { signal: "automated", reason: "github_event" };
  }
  if (reason === "review_requested" || !actor || !reason) {
    return { signal: "unclear" };
  }
  return { signal: "human" };
}

export function classifyAutoArchiveMessage(
  message: AutoArchiveMessage,
): MessageSignal {
  const email = message.fromEmail.trim().toLowerCase();
  const domain = domainOf(email);
  if (isDomainOrSubdomain(domain, GITHUB_DOMAIN)) {
    return classifyGithubMessage(message);
  }
  if (BOT_NAME.test(message.fromName) || BOT_NAME.test(email.split("@")[0]!)) {
    return { signal: "automated", reason: "bot_sender" };
  }
  if (HUMAN_RELAY_DOMAINS.some((relay) => isDomainOrSubdomain(domain, relay))) {
    return { signal: "unclear" };
  }
  const autoSubmitted = message.headers["auto-submitted"]?.trim().toLowerCase();
  if (autoSubmitted && autoSubmitted !== "no") {
    return { signal: "automated", reason: "auto_submitted" };
  }
  const precedence = message.headers.precedence?.trim().toLowerCase();
  if (precedence === "bulk" || precedence === "junk") {
    return { signal: "automated", reason: "bulk_precedence" };
  }
  if (NOREPLY_LOCAL_PART.test(email.split("@")[0]!)) {
    return { signal: "automated", reason: "noreply_sender" };
  }
  const isList = Boolean(
    message.headers["list-id"] || message.headers["list-unsubscribe"],
  );
  if (!isList && message.labelIds.includes("CATEGORY_PERSONAL")) {
    return { signal: "human" };
  }
  return { signal: "unclear" };
}

export function checkAutoArchiveThread(
  thread: AutoArchiveThread,
  criteria: AutoArchiveCriteria,
): AutoArchiveThreadCheck {
  const inboxMessages = thread.messages.filter((message) =>
    message.labelIds.includes("INBOX"),
  );
  if (inboxMessages.length === 0) return { outcome: "out_of_scope" };
  const scoped = criteria.senders.length
    ? inboxMessages.filter((message) =>
        matchesAutoArchiveSender(message.fromEmail, criteria.senders),
      )
    : inboxMessages;
  if (scoped.length === 0) return { outcome: "out_of_scope" };

  const anyLabel = (label: string) =>
    thread.messages.some((message) => message.labelIds.includes(label));
  if (anyLabel("SENT")) {
    return { outcome: "keep", reason: "you_replied", decidedBy: "safety" };
  }
  if (anyLabel("DRAFT")) {
    return { outcome: "keep", reason: "draft", decidedBy: "safety" };
  }
  if (anyLabel("STARRED")) {
    return { outcome: "keep", reason: "starred", decidedBy: "safety" };
  }
  if (scoped.length !== inboxMessages.length) {
    return { outcome: "keep", reason: "human_message", decidedBy: "safety" };
  }

  if (criteria.matchMode === "described") return { outcome: "ask_ai" };

  const signals = inboxMessages.map(classifyAutoArchiveMessage);
  if (signals.some(({ signal }) => signal === "human")) {
    return { outcome: "keep", reason: "human_message", decidedBy: "header" };
  }
  if (signals.some(({ signal }) => signal === "unclear")) {
    return { outcome: "ask_ai" };
  }
  if (!autoArchivePromptIsStandard(criteria.prompt, criteria.senders)) {
    return { outcome: "ask_ai" };
  }
  const latest = signals.at(-1);
  return {
    outcome: "archive",
    reason: latest?.signal === "automated" ? latest.reason : "noreply_sender",
    decidedBy: "header",
  };
}
