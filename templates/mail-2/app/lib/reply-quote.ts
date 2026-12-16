import { OUTGOING_BODY_MAX_CHARS } from "../../shared/gmail-outbox.js";
import { sanitizeClipboardBodyHtml } from "../components/mail/command-palette/message-copy.js";
import { forwardedMessageLabelsFor } from "../i18n/messages/forwarded-message-labels.js";

export interface ReplyQuote {
  html: string;
  text: string;
}

interface QuotedMessage {
  from: string;
  fromEmail: string;
  date: string;
  bodyText: string;
  untrustedBodyHtml?: string;
}

const QUOTE_BLOCKQUOTE_STYLE =
  "margin:0 0 0 .8ex;border-left:1px #ccc solid;padding-left:1ex;";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function textToHtml(text: string): string {
  return `<div dir="ltr">${escapeHtml(text).replaceAll("\n", "<br>")}</div>`;
}

function senderName(message: QuotedMessage): string {
  const name = message.from
    .replace(/<[^>]*>/g, "")
    .replace(/^\s*"|"\s*$/g, "")
    .trim();
  return name && name !== message.fromEmail ? name : "";
}

const MAX_ATTRIBUTION_FORMATTER_CACHE = 32;
const attributionDayFormatters = new Map<string, Intl.DateTimeFormat>();
const attributionTimeFormatters = new Map<string, Intl.DateTimeFormat>();

function attributionFormatterKey(locale: string, timeZone?: string): string {
  return `${locale}\u0000${timeZone ?? ""}`;
}

function getAttributionDayFormatter(
  locale: string,
  timeZone?: string,
): Intl.DateTimeFormat {
  const key = attributionFormatterKey(locale, timeZone);
  const existing = attributionDayFormatters.get(key);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    ...(timeZone ? { timeZone } : {}),
  });
  if (attributionDayFormatters.size >= MAX_ATTRIBUTION_FORMATTER_CACHE) {
    attributionDayFormatters.clear();
  }
  attributionDayFormatters.set(key, formatter);
  return formatter;
}

function getAttributionTimeFormatter(
  locale: string,
  timeZone?: string,
): Intl.DateTimeFormat {
  const key = attributionFormatterKey(locale, timeZone);
  const existing = attributionTimeFormatters.get(key);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    ...(timeZone ? { timeZone } : {}),
  });
  if (attributionTimeFormatters.size >= MAX_ATTRIBUTION_FORMATTER_CACHE) {
    attributionTimeFormatters.clear();
  }
  attributionTimeFormatters.set(key, formatter);
  return formatter;
}

/** "Mon, Sep 25, 2017 at 3:11 PM": the date Gmail puts in its attribution line. */
function attributionDate(
  value: string,
  locale: string,
  timeZone?: string,
): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  const day = getAttributionDayFormatter(locale, timeZone).format(date);
  const time = getAttributionTimeFormatter(locale, timeZone)
    .format(date)
    .replace(/[  ]/g, " ");
  const at = forwardedMessageLabelsFor(locale).at;
  return at ? `${day} ${at} ${time}` : `${day} ${time}`;
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<br\s*\/?>|<\/(div|p|li|tr|h[1-6]|blockquote)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replaceAll("&nbsp;", " ")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&")
    .trim();
}

/** The quoted history of the message a reply answers, as Gmail writes it. */
export function buildReplyQuote(
  message: QuotedMessage,
  locale = "en-US",
  timeZone?: string,
): ReplyQuote {
  const name = senderName(message);
  const date = attributionDate(message.date, locale, timeZone);
  const email = escapeHtml(message.fromEmail);
  const sender = `${name ? `${escapeHtml(name)} ` : ""}<span dir="ltr">&lt;<a href="mailto:${email}" target="_blank">${email}</a>&gt;</span>`;
  const sanitizedHtml = sanitizeClipboardBodyHtml(
    message.untrustedBodyHtml ?? "",
  );
  const body = sanitizedHtml || textToHtml(message.bodyText);
  const quotedText = message.bodyText.trim()
    ? message.bodyText
    : htmlToPlainText(sanitizedHtml);
  const attribution = forwardedMessageLabelsFor(locale).attribution;
  const fill = (dateValue: string, senderValue: string) =>
    attribution
      .replace("{date}", () => dateValue)
      .replace("{sender}", () => senderValue);
  const html = `<div class="gmail_quote">${fill(escapeHtml(date), sender)}<br/><blockquote class="gmail_quote" style="${QUOTE_BLOCKQUOTE_STYLE}">${body}</blockquote></div>`;
  const text = [
    fill(date, `${name ? `${name} ` : ""}<${message.fromEmail}>`),
    ...quotedText.split(/\r\n|\r|\n/).map((line) => `> ${line}`),
  ].join("\n");
  return { html, text };
}

/**
 * Append the quote to a reply's outgoing body. A body that already carries a
 * gmail_quote block is left alone so a draft is never quoted twice.
 */
export function appendReplyQuote<
  T extends { bodyText: string; bodyHtml?: string },
>(body: T, quote: ReplyQuote): T & { bodyText: string; bodyHtml: string } {
  const html = body.bodyHtml ?? textToHtml(body.bodyText);
  if (/class=["']gmail_quote["']/.test(html)) {
    return { ...body, bodyHtml: html };
  }
  const attribution = quote.text.split("\n", 1)[0] ?? "";
  const fits = (value: string) => value.length <= OUTGOING_BODY_MAX_CHARS;
  const plainQuote = (text: string) =>
    `<div class="gmail_quote">${textToHtml(text)}</div>`;
  const bodyText =
    [quote.text, attribution]
      .map((text) => `${body.bodyText}\n\n${text}`)
      .find(fits) ?? body.bodyText;
  const bodyHtml =
    [quote.html, plainQuote(quote.text), plainQuote(attribution)]
      .map((quoted) => `${html}<br>${quoted}`)
      .find(fits) ?? html;
  return { ...body, bodyText, bodyHtml };
}

export function replyQuoteMessage<T extends { messageId?: string }>(
  messages: readonly T[] | undefined,
  threading: { inReplyToRfc822Id: string } | null,
): T | undefined {
  return threading
    ? messages?.find(
        (message) => message.messageId === threading.inReplyToRfc822Id,
      )
    : undefined;
}

/** The outgoing body of a reply, quoting the message its threading answers. */
export function withReplyQuote<
  T extends { bodyText: string; bodyHtml?: string },
>(
  body: T,
  messages: readonly (QuotedMessage & { messageId?: string })[] | undefined,
  threading: { inReplyToRfc822Id: string } | null,
  locale = "en-US",
  timeZone?: string,
) {
  const previous = replyQuoteMessage(messages, threading);
  return previous
    ? appendReplyQuote(body, buildReplyQuote(previous, locale, timeZone))
    : body;
}
