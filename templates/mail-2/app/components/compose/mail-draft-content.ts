import { NOTE_TO_SELF_SUBJECT } from "../../../shared/mail-draft-collaboration.js";
import {
  forwardedMessageLabelsFor,
  isForwardedMessageMarker,
} from "../../i18n/messages/forwarded-message-labels.js";
import { sanitizeClipboardBodyHtml } from "../mail/command-palette/message-copy.js";

export function normalizeMailBody(value: string): string {
  return value.replace(/[\u200b\ufeff]/g, "").trim();
}

export interface MailDraftContentFields {
  to: string;
  subject: string;
  body: string;
}

export function hasMailComposeContent(
  draft: MailDraftContentFields,
  automaticSignature = "",
  additionalRecipients: readonly string[] = [],
): boolean {
  const body = normalizeMailBody(draft.body);
  const signature = normalizeMailBody(automaticSignature);

  return Boolean(
    draft.to.trim() ||
    additionalRecipients.some((recipient) => recipient.trim()) ||
    draft.subject.trim() ||
    (body && body !== signature),
  );
}

function beforeForwardedMarker(body: string): string {
  const lines = body.split(/\r?\n/);
  const index = lines.findIndex((line) => isForwardedMessageMarker(line));
  return index < 0 ? body : lines.slice(0, index).join("\n");
}

/**
 * Whether a reply or forward holds anything the user wrote. Prefilled
 * recipients, the prefilled subject, the signature and the quoted forwarded
 * message are not user content, so an untouched reply is never worth a draft.
 */
export function hasUserTypedReplyContent(
  draft: Pick<MailDraftContentFields, "body">,
  automaticSignature = "",
): boolean {
  const typed = normalizeMailBody(beforeForwardedMarker(draft.body));
  return Boolean(typed && typed !== normalizeMailBody(automaticSignature));
}

export function isDiscardableCompose({
  mode,
  draft,
  signature,
  extraRecipients,
  hasAttachments,
  hasReminder,
}: {
  mode: "new" | "reply" | "forward";
  draft: MailDraftContentFields;
  signature: string;
  extraRecipients: readonly string[];
  hasAttachments: boolean;
  hasReminder: boolean;
}): boolean {
  if (hasAttachments || hasReminder) return false;
  return mode === "new"
    ? !hasMailComposeContent(draft, signature, extraRecipients)
    : !hasUserTypedReplyContent(draft, signature);
}

export function hasEmptyMailSubject(subject: string): boolean {
  return !subject.trim();
}

export interface MailDraftRecipientFields {
  to: readonly string[];
  cc?: readonly string[];
  bcc?: readonly string[];
}

/**
 * A note to self is addressed to exactly the account itself, with no Cc or
 * Bcc, and the exact note-to-self subject. The composer surfaces it with
 * different body placeholder copy. The flattened recipient list form is kept
 * for callers that only have the combined addresses; it still requires exactly
 * one self recipient and the exact subject.
 */
export function isNoteToSelfDraft(
  recipients: MailDraftRecipientFields | readonly string[],
  accountEmail: string | undefined,
  subject: string | undefined,
): boolean {
  const own = accountEmail?.trim().toLowerCase();
  if (!own || subject !== NOTE_TO_SELF_SUBJECT) return false;
  const normalize = (values: readonly string[] | undefined) =>
    (values ?? [])
      .map((email) => email.trim().toLowerCase())
      .filter((email) => email.length > 0);

  const fields =
    !Array.isArray(recipients) &&
    typeof recipients === "object" &&
    recipients !== null &&
    "to" in recipients
      ? (recipients as MailDraftRecipientFields)
      : null;
  if (fields) {
    const to = normalize(fields.to);
    const cc = normalize(fields.cc);
    const bcc = normalize(fields.bcc);
    return (
      to.length === 1 && to[0] === own && cc.length === 0 && bcc.length === 0
    );
  }

  const addressed = normalize(recipients as readonly string[]);
  return addressed.length === 1 && addressed[0] === own;
}

export function findUnreplacedVariable(
  subject: string,
  body: string,
): string | null {
  const variable = /\{(?!#)\S+\}/i;
  return subject.match(variable)?.[0] ?? body.match(variable)?.[0] ?? null;
}

export function findMissingAttachmentMention(
  subject: string,
  body: string,
  signature: string,
  isReply: boolean,
): string | null {
  const nouns = [
    "deck",
    "doc",
    "document",
    "excel",
    "file",
    "gif",
    "image",
    "memo",
    "nda",
    "pdf",
    "pic",
    "picture",
    "ppt",
    "presentation",
    "proposal",
    "recording",
    "report",
    "screenshot",
    "sheet",
    "spreadsheet",
    "video",
  ].join("|");
  const patterns = [
    `see (?:the )?(?:attachments?|included|attached)`,
    `(?:are|is) attached`,
    `attached,? (?:\\w+ ){0,4}(?:find|are|is)`,
    `attached to this (?:message|email)`,
    `i(?: am|'m) attaching`,
    `i(?: have|'ve) attached`,
    `i attach(?:ed){0,1}`,
    `find (?:\\w+ ){0,4}(?:included|attached)`,
    `attached (?:${nouns})s?`,
    `(?:${nouns})s? attached`,
    `the attached`,
    `\\(attached\\)`,
  ];
  const content = beforeForwardedMarker(body).replace(signature, "");
  for (const pattern of patterns) {
    const expression = new RegExp(`(?:\\b|\\s)(${pattern})(?:\\b|\\s)`, "im");
    const match =
      (!isReply && subject.match(expression)) || content.match(expression);
    if (match?.[1] !== undefined) return match[1];
  }
  return null;
}

export function composeSubject(subject: string, mode: "reply" | "forward") {
  const trimmed = subject.trim();
  if (mode === "forward") return `Fwd: ${trimmed}`;
  return trimmed.toLowerCase().startsWith("re:") ? trimmed : `Re: ${trimmed}`;
}

export function forwardSenderLabel(from: string, fromEmail: string) {
  if (!fromEmail || from.toLowerCase().includes(fromEmail.toLowerCase()))
    return from;
  return from ? `${from} <${fromEmail}>` : fromEmail;
}

export function replyFallbackSubject(
  draftSubject: string,
  threadSubject: string | undefined,
) {
  return (
    draftSubject ||
    (threadSubject ? composeSubject(threadSubject, "reply") : "")
  );
}

export function messageComposeSubject(
  message: { subject?: string },
  threadSubject: string,
) {
  return message.subject?.trim() ? message.subject : threadSubject;
}

export function nextWeekend(from: Date): Date {
  const date = new Date(from);
  const distance = (6 - date.getDay() + 7) % 7 || 7;
  date.setDate(date.getDate() + distance);
  return date;
}

export function visibleReplyRecipients(
  to: readonly string[],
  cc: readonly string[],
  bcc: readonly string[],
) {
  const primary = [...to, ...cc].slice(0, 15);
  return {
    primary,
    bcc: bcc.slice(0, Math.max(0, 15 - primary.length)),
    truncated: to.length + cc.length + bcc.length > 15,
  };
}

const MAX_FORWARD_FORMATTER_CACHE = 32;
const forwardDateFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getForwardDateFormatter(
  locale: string,
  kind: "day" | "time" | "zone",
): Intl.DateTimeFormat {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const key = `${locale}\u0000${timeZone}\u0000${kind}`;
  const cached = forwardDateFormatterCache.get(key);
  if (cached) return cached;
  const options: Intl.DateTimeFormatOptions =
    kind === "day"
      ? { weekday: "long", month: "long", day: "numeric", year: "numeric" }
      : kind === "time"
        ? { hour: "numeric", minute: "2-digit" }
        : { timeZoneName: "short" };
  const formatter = new Intl.DateTimeFormat(locale, options);
  if (forwardDateFormatterCache.size >= MAX_FORWARD_FORMATTER_CACHE) {
    forwardDateFormatterCache.clear();
  }
  forwardDateFormatterCache.set(key, formatter);
  return formatter;
}

// The forwarded-header date follows the reader's locale rather than a pinned
// en-US: the sweep flagged the three hardcoded "en-US" sites here, and the
// original formats dates in the account's own language. The default stays
// en-US so a pure caller without a locale keeps a deterministic string.
export function formatForwardDate(value: string, locale = "en-US"): string {
  if (!value.trim()) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  const labels = forwardedMessageLabelsFor(locale);
  const day = getForwardDateFormatter(locale, "day")
    .format(date)
    .replace(/, (?=\d{4}$)/, " ");
  const time = getForwardDateFormatter(locale, "time")
    .format(date)
    .replace(/[\u00a0\u202f]/g, " ");
  const zone = getForwardDateFormatter(locale, "zone")
    .formatToParts(date)
    .find((part) => part.type === "timeZoneName")?.value;
  const connector = labels.at ? ` ${labels.at}` : "";
  return `${day}${connector} ${time}${zone ? ` ${zone}` : ""}`;
}

export function forwardMessageText(
  message: {
    from: string;
    date: string;
    to: string;
    cc?: string;
    bodyText: string;
  },
  subject: string,
  locale = "en-US",
): string {
  const labels = forwardedMessageLabelsFor(locale);
  const line = (value: string) => value.replace(/\s*[\r\n]+\s*/g, " ");
  const header = [
    labels.marker,
    `${labels.from}: ${line(message.from)}`,
    `${labels.date}: ${formatForwardDate(message.date, locale)}`,
    `${labels.subject}: ${line(subject)}`,
    `${labels.to}: ${line(message.to)}`,
    ...(message.cc ? [`${labels.cc}: ${line(message.cc)}`] : []),
  ];
  return `\n\n${header.join("\n")}\n\n${message.bodyText}`;
}

export function forwardMessageHtml(
  message: Parameters<typeof forwardMessageText>[0] & {
    untrustedBodyHtml?: string;
  },
  subject: string,
  locale?: string,
): string | undefined {
  const body = sanitizeClipboardBodyHtml(message.untrustedBodyHtml ?? "");
  if (!body) return undefined;
  const header = forwardMessageText(
    { ...message, bodyText: "" },
    subject,
    locale,
  )
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("\n", "<br>")
    .replace(/<br>$/, "");
  return `<div>${header}</div><div>${body}</div>`;
}

export function introductionRecipients(
  recipients: {
    to: readonly string[];
    cc: readonly string[];
    bcc: readonly string[];
  },
  index: number,
) {
  let to = [...recipients.to];
  let cc = [...recipients.cc];
  let bcc = [...recipients.bcc];
  if (index < 0 || index >= to.length + cc.length) return { to, cc, bcc };
  if (index < to.length) {
    const [selected] = to.splice(index, 1);
    if (!to.length) {
      to = cc;
      cc = [];
      if (!to.length) {
        to = bcc;
        bcc = [];
      }
    }
    bcc.push(selected!);
  } else {
    const [selected] = cc.splice(index - to.length, 1);
    bcc.push(selected!);
  }
  return { to, cc, bcc };
}
