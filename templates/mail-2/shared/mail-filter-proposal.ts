import { z } from "zod";

export const MailFilterProposalSchema = z
  .object({
    label: z.string(),
    prompt: z.string(),
    split: z
      .object({ name: z.string(), query: z.string(), aiPrompt: z.string() })
      .strict(),
  })
  .strict();

export type MailFilterProposal = z.infer<typeof MailFilterProposalSchema>;

export interface MailFilterProposalThread {
  from: { name: string; email: string };
  labels: string[];
}

export interface MailFilterProposalInput {
  query?: string | null;
  threads: MailFilterProposalThread[];
}

export function isHumanGithubMailQuestion(text: string): boolean {
  return (
    /\bgithub\b/i.test(text) &&
    /\b(?:mail|emails?|notifications?)\b/i.test(text) &&
    /\b(?:humans?|people|persons?|real\s+people)\b/i.test(text) &&
    !/\b(?:make|create|add|remove|delete|set\s?up|build|save|generate|write|want|need|give)\b[^.!?]*\b(?:filter|split)\b/i.test(
      text,
    )
  );
}

const FREE_MAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "hotmail.com",
  "yahoo.com",
  "icloud.com",
  "me.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "pm.me",
  "ymail.com",
  "live.com",
  "msn.com",
  "mail.com",
  "gmx.com",
  "gmx.net",
  "gmx.de",
  "web.de",
  "hey.com",
  "fastmail.com",
  "zoho.com",
  "yandex.com",
  "yandex.ru",
  "mail.ru",
  "qq.com",
  "163.com",
  "126.com",
]);
const FREE_MAIL_STEMS = new Set([
  "gmail",
  "googlemail",
  "hotmail",
  "yahoo",
  "outlook",
  "icloud",
  "protonmail",
  "gmx",
]);

const AUTOMATED_LOCAL =
  /^(no-?reply|do-?not-?reply|notifications?|notify|alerts?|mailer|bounce|bot|automated|updates?|news(letter)?|digest|support)([._+-].*)?$/i;
const AUTOMATED_LABELS = new Set([
  "automated notifications",
  "automated notification",
  "category_updates",
  "category_promotions",
  "category_forums",
  "category_social",
]);
const KNOWN_NAMES = new Map([
  ["github", "GitHub"],
  ["gitlab", "GitLab"],
  ["linkedin", "LinkedIn"],
  ["youtube", "YouTube"],
]);
const SPLIT_NAME_SUFFIX = " people";
const NOTIFICATIONS_SPLIT_SUFFIX = " notifications";
const MIN_TRIAGE_AUTOMATED_COUNT = 3;
const SECOND_LEVEL_LABEL =
  /^(co|com|org|net|gov|gob|go|ac|edu|ne|or|mil|sch|ltd|plc)$/;

function isDomain(value: string): boolean {
  const labels = value.split(".");
  const tld = labels[labels.length - 1] ?? "";
  return (
    labels.length >= 2 &&
    labels.every((label) => /^[\p{L}\p{N}_-]+$/u.test(label)) &&
    /^(?:\p{L}{2,}|xn--[a-z0-9-]+)$/u.test(tld)
  );
}

function domainOf(email: string): string | null {
  const at = email.lastIndexOf("@");
  if (at < 0) return null;
  const d = email
    .slice(at + 1)
    .trim()
    .toLowerCase();
  return isDomain(d) ? d : null;
}

function baseDomain(domain: string): string {
  const parts = domain.split(".");
  if (parts.length <= 2) return domain;
  const twoLevel =
    (parts[parts.length - 1] ?? "").length === 2 &&
    SECOND_LEVEL_LABEL.test(parts[parts.length - 2] ?? "");
  return parts.slice(twoLevel ? -3 : -2).join(".");
}

function isFreeMailDomain(domain: string): boolean {
  return (
    FREE_MAIL_DOMAINS.has(domain) ||
    FREE_MAIL_STEMS.has(domain.split(".")[0] ?? "")
  );
}

export function isAutomatedThread(thread: MailFilterProposalThread): boolean {
  const email = thread.from.email.trim().toLowerCase();
  const local = email.split("@")[0] ?? "";
  if (AUTOMATED_LOCAL.test(local)) return true;
  if (/\[bot\]/i.test(thread.from.name) || /\bbot$/i.test(local)) return true;
  return thread.labels.some((l) =>
    AUTOMATED_LABELS.has(l.trim().toLowerCase()),
  );
}

function scopedSender(
  query: string,
): { domain: string; isAddress: boolean } | null {
  const match = /(?:^|\s)from:\(?"?([^\s")]+)/i.exec(query);
  if (!match) return null;
  const value = (match[1] ?? "").replace(/^@/, "").toLowerCase();
  const isAddress = value.includes("@");
  const domain = isAddress ? domainOf(value) : value;
  if (!domain || !isDomain(domain)) return null;
  return { domain: baseDomain(domain), isAddress };
}

export function displaySourceName(domain: string): string {
  const stem = baseDomain(domain).split(".")[0] ?? domain;
  return (
    KNOWN_NAMES.get(stem) ?? stem.charAt(0).toUpperCase() + stem.slice(1)
  ).slice(0, 40);
}

function buildTriageAutomatedProposal(
  threads: readonly MailFilterProposalThread[],
): MailFilterProposal | undefined {
  if (threads.length < MIN_TRIAGE_AUTOMATED_COUNT) return undefined;
  const automatedByDomain = new Map<string, number>();
  let totalAutomated = 0;
  for (const thread of threads) {
    if (!isAutomatedThread(thread)) continue;
    totalAutomated += 1;
    const d = domainOf(thread.from.email);
    if (!d) continue;
    const base = baseDomain(d);
    if (isFreeMailDomain(base)) continue;
    automatedByDomain.set(base, (automatedByDomain.get(base) ?? 0) + 1);
  }
  const ranked = [...automatedByDomain.entries()].sort((a, b) => b[1] - a[1]);
  const top = ranked[0];
  if (!top) return undefined;
  const [domain, topCount] = top;
  const secondCount = ranked[1]?.[1] ?? 0;
  if (topCount < MIN_TRIAGE_AUTOMATED_COUNT) return undefined;
  if (topCount / totalAutomated < 0.4) return undefined;
  if (secondCount > 0 && topCount < Math.ceil(secondCount * 1.5)) {
    return undefined;
  }
  if (topCount < 5 && topCount / threads.length < 0.15) return undefined;

  const name = displaySourceName(domain);
  return {
    label: "Separate recurring automated mail",
    prompt: `Make me a split for recurring automated mail from ${name}`,
    split: {
      name: `${name.slice(0, 40 - NOTIFICATIONS_SPLIT_SUFFIX.length)}${NOTIFICATIONS_SPLIT_SUFFIX}`,
      query: `from:${domain}`,
      aiPrompt: `Automated notifications, alerts, or bot emails from ${name}`,
    },
  };
}

export function buildMailFilterProposal(
  input: MailFilterProposalInput,
): MailFilterProposal | undefined {
  const query = input.query?.trim();
  if (!query) return buildTriageAutomatedProposal(input.threads);

  const scoped = scopedSender(query);
  let domain: string | null = null;
  if (scoped) {
    domain = scoped.domain;
    if (scoped.isAddress) {
      const sender = /(?:^|\s)from:\(?"?([^\s")]+)/i.exec(query)?.[1] ?? "";
      const local = sender.split("@")[0] ?? "";
      if (
        !AUTOMATED_LOCAL.test(local) &&
        !input.threads.some(isAutomatedThread)
      )
        return undefined;
    }
  } else {
    if (input.threads.length === 0) return undefined;
    const counts = new Map<string, number>();
    for (const t of input.threads) {
      const d = domainOf(t.from.email);
      if (d) counts.set(baseDomain(d), (counts.get(baseDomain(d)) ?? 0) + 1);
    }
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (!top || input.threads.length < 3 || top[1] / input.threads.length < 0.7)
      return undefined;
    const topThreads = input.threads.filter((thread) => {
      const d = domainOf(thread.from.email);
      return d !== null && baseDomain(d) === top[0];
    });
    const automated = topThreads.filter(isAutomatedThread).length;
    if (automated === 0 || automated === topThreads.length) return undefined;
    domain = top[0];
  }
  if (!domain || isFreeMailDomain(domain)) return undefined;

  const name = displaySourceName(domain);
  return {
    label: `Make a filter for human ${name} emails`.slice(0, 80),
    prompt: `Make me a filter for ${name} emails written by people, not bots`,
    split: {
      name: `${name.slice(0, 40 - SPLIT_NAME_SUFFIX.length)}${SPLIT_NAME_SUFFIX}`,
      query: `from:${domain}`,
      aiPrompt: "Written by a real person, not a bot or automated notification",
    },
  };
}

export interface ProposalSplitCandidate {
  externalId: string;
  type: string;
  name: string;
  query: string;
  isDisabled?: boolean;
  aiPrompt?: string | undefined;
}

function senderDomainsOf(query: string): string[] {
  const domains: string[] = [];
  for (const match of query.matchAll(/(?:^|[\s(])from:\(?"?([^\s")]+)/gi)) {
    const value = (match[1] ?? "").replace(/^@/, "").toLowerCase();
    const domain = value.includes("@") ? domainOf(value) : value;
    if (domain && isDomain(domain)) domains.push(baseDomain(domain));
  }
  return domains;
}

export function findSplitCoveringProposal(
  proposal: MailFilterProposal,
  splits: readonly ProposalSplitCandidate[],
): ProposalSplitCandidate | undefined {
  const wantedName = proposal.split.name.trim().toLowerCase();
  const wantedDomains = senderDomainsOf(proposal.split.query);
  const wantedSources = new Set(
    wantedDomains.map((domain) => domain.split(".")[0] ?? domain),
  );
  return splits.find((split) => {
    if (split.isDisabled) return false;
    if (split.type !== "custom" && split.type !== "reminders") return false;
    if (split.name.trim().toLowerCase() === wantedName) return true;
    const nameTokens = split.name.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
    if (nameTokens.some((token) => wantedSources.has(token))) return true;
    return senderDomainsOf(split.query).some((domain) =>
      wantedDomains.includes(domain),
    );
  });
}
