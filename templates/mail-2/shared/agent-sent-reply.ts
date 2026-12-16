import { withoutAutomaticBcc } from "./mail-auto-bcc.js";
import {
  normalizeRecipientAddress,
  splitRecipientList,
} from "./mail-recipient.js";

export const AGENT_SENDS_KEY = "mail-agent-sends";

const AGENT_SENDS_LIMIT = 5;
const AGENT_SEND_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export interface SentMailContent {
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  bodyText: string;
  attachments: string[];
}

export interface AgentSend extends SentMailContent {
  mutationId: string;
  at: number;
  outcome: "sent" | "unknown";
  accountEmail: string;
  threadId?: string | undefined;
  draftId?: string | undefined;
}

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

function isAgentSend(value: unknown): value is AgentSend {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.mutationId === "string" &&
    typeof v.at === "number" &&
    (v.outcome === "sent" || v.outcome === "unknown") &&
    typeof v.accountEmail === "string" &&
    typeof v.subject === "string" &&
    typeof v.bodyText === "string" &&
    isStringList(v.attachments) &&
    isStringList(v.to) &&
    isStringList(v.cc) &&
    isStringList(v.bcc) &&
    (v.threadId === undefined || typeof v.threadId === "string") &&
    (v.draftId === undefined || typeof v.draftId === "string")
  );
}

export function readAgentSends(value: unknown, now: number): AgentSend[] {
  const sends = (value as { sends?: unknown } | null | undefined)?.sends;
  return Array.isArray(sends)
    ? sends
        .filter(isAgentSend)
        .filter((send) => now - send.at < AGENT_SEND_MAX_AGE_MS)
    : [];
}

export function appendAgentSend(
  value: unknown,
  send: AgentSend,
): { sends: AgentSend[] } {
  return {
    sends: [
      ...readAgentSends(value, send.at).filter(
        (item) => item.mutationId !== send.mutationId,
      ),
      send,
    ].slice(-AGENT_SENDS_LIMIT),
  };
}

export const plainMailText = (value: string) =>
  value
    .replace(/[​﻿]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const recipientKey = (recipients: readonly string[]) =>
  [...new Set(recipients.map((value) => value.trim().toLowerCase()))]
    .filter(Boolean)
    .sort()
    .join(",");

export const sameRecipients = (
  left: readonly string[],
  right: readonly string[],
) => recipientKey(left) === recipientKey(right);

interface AddressedMail {
  to: string | readonly string[];
  cc: readonly string[];
  draftId?: string | null | undefined;
}

export function isSameAddressedMail(
  left: AddressedMail & { threadId?: string | null | undefined },
  right: AddressedMail,
  accountEmail: string | undefined,
): boolean {
  if (left.draftId && right.draftId) {
    if (left.draftId === right.draftId) return true;
    if (!left.threadId) return false;
  }
  const people = ({ to, cc }: AddressedMail) =>
    [...(typeof to === "string" ? splitRecipientList(to) : to), ...cc]
      .map((value) => normalizeRecipientAddress(value).toLowerCase())
      .filter((value) => value && value !== accountEmail?.toLowerCase());
  const others = new Set(people(right));
  return people(left).some((value) => others.has(value));
}

export function isSentComposeRequest(
  sent: AgentSend,
  request: Record<string, unknown>,
): boolean {
  const { path, compose, body, subject } = request;
  if (typeof path !== "string") return false;
  const params = new URL(path, "http://mail.local").searchParams;
  if (sent.draftId && params.get("draftId") === sent.draftId) return true;
  if (
    typeof body !== "string" ||
    plainMailText(body) !== plainMailText(sent.bodyText)
  )
    return false;
  if (
    (isStringList(request.to) && !sameRecipients(request.to, sent.to)) ||
    (isStringList(request.cc) && !sameRecipients(request.cc, sent.cc))
  )
    return false;
  return sent.threadId
    ? (compose === "reply" || compose === "reply-all") &&
        (params.get("thread") ?? params.get("threadId")) === sent.threadId
    : compose === "new" &&
        typeof subject === "string" &&
        subject.trim() === sent.subject.trim();
}

export const attachmentKey = (name: string, size: number) => `${size}:${name}`;

const attachmentsKey = (attachments: readonly string[]) =>
  JSON.stringify([...attachments].sort());

export function sameSentMail(
  sent: SentMailContent & { threadId?: string | undefined },
  held: SentMailContent,
  account: {
    autoBccAddresses: readonly string[];
    signatures: readonly string[];
  },
): boolean {
  const bccKey = (recipients: readonly string[]) =>
    recipientKey(withoutAutomaticBcc(recipients, account.autoBccAddresses));
  const heldText = plainMailText(held.bodyText);
  return (
    sameRecipients(sent.to, held.to) &&
    sameRecipients(sent.cc, held.cc) &&
    bccKey(sent.bcc) === bccKey(held.bcc) &&
    attachmentsKey(sent.attachments) === attachmentsKey(held.attachments) &&
    (sent.threadId !== undefined ||
      sent.subject.trim() === held.subject.trim()) &&
    ["", ...account.signatures].some(
      (signature) =>
        heldText === plainMailText(`${sent.bodyText} ${signature}`),
    )
  );
}
