import type { InboxThreadMessage } from "../../../../shared/thread-detail";

/**
 * The clipboard contents for the focused-message and conversation copy rows:
 * a plain-text form and the HTML form of the same text, so a paste into a rich
 * editor keeps the header block and the line breaks a reader sees.
 *
 * Only the two readable parts are written. The rows that would have needed a
 * part nothing in this app reads yet (attachments, a new draft) are not
 * offered; see RESULT.md for the parked pair.
 *
 * The HTML body is provider-controlled markup, so it is sanitised before it is
 * copied: the clipboard has no iframe to confine an email's stylesheet the way
 * the reader does, and a fragment that carries one can restyle the generated
 * header block or the next message of a copied conversation in the destination
 * editor.
 */

/**
 * The separator placed between two messages in a copied plain-text conversation.
 */
export const CONVERSATION_TEXT_SEPARATOR = "\n\n------\n\n";
/**
 * The separator placed between two messages' HTML in a conversation.
 */
export const CONVERSATION_HTML_SEPARATOR = "<br/><hr/>";

/**
 * The plain-text form of one message: its header lines (From, Reply-To, To, Cc, Bcc, Date, a blank
 * line, Subject, a blank line) followed by the body text. The field labels and their spacing are
 * fixed.
 */
export function messageText(
  message: InboxThreadMessage,
  subject: string,
): string {
  return [
    `From: ${message.from}`,
    ...(message.replyTo ? [`Reply-To: ${message.replyTo}`] : []),
    ...(message.to ? [`To:   ${message.to}`] : []),
    ...(message.cc ? [`Cc:   ${message.cc}`] : []),
    ...(message.bcc ? [`Bcc:  ${message.bcc}`] : []),
    `Date: ${message.date}`,
    "",
    `Subject: ${subject}`,
    "",
    message.bodyText,
  ].join("\n");
}

/**
 * The plain-text form of a whole conversation, with messages joined by the conversation text
 * separator.
 */
export function conversationText(
  messages: readonly InboxThreadMessage[],
  subject: string,
): string {
  return messages
    .map((message) => messageText(message, subject))
    .join(CONVERSATION_TEXT_SEPARATOR);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** The only image source the reader's frame renders: an inline data image. */
const DATA_IMAGE_SOURCE = /^data:image\/(?:png|gif|jpeg|webp);base64,/i;

/**
 * Elements the reader's frame never renders. `style`, `link` and `template` are
 * dropped here as well even though the frame keeps them: the frame owns a
 * document, so an email's rules stay inside it, while a clipboard fragment is
 * pasted into someone else's document where those rules can hide or rewrite
 * anything on the page — including this copy's own header block.
 */
const DROPPED_ELEMENTS =
  "script, iframe, frame, object, embed, base, meta, link, style, template, animate, set, animateMotion, animateTransform, animateColor";

/**
 * Attributes removed from every element of a message body, on top of every `on*` handler.
 */
const REMOVED_ATTRIBUTES = new Set([
  "srcset",
  "action",
  "formaction",
  "contenteditable",
  "autofocus",
  "tabindex",
  "background",
  "poster",
  "xlink:href",
  "srcdoc",
]);

const TRACKING_PIXEL_HOSTS: { host: string; path?: string }[] = [
  { host: "pixel.mailchimp.com" },
  { host: "list-manage.com", path: "/track" },
  { host: "t.sendinblue.com" },
  { host: "t.sidekickopen.com" },
  { host: "track.hubspot.com" },
  { host: "track.customer.io" },
  { host: "ct.sendgrid.net" },
  { host: "sendgrid.net", path: "/wf/open" },
  { host: "mandrillapp.com", path: "/track" },
  { host: "mailgun.org", path: "/track" },
  { host: "go.pardot.com" },
  { host: "google-analytics.com" },
  { host: "bat.bing.com" },
  { host: "facebook.com", path: "/tr" },
  { host: "ad.doubleclick.net" },
  { host: "ml.klaviyo.com" },
  { host: "trk.klaviyo.com" },
];

function isTrackingPixelUrl(url: URL): boolean {
  const hostname = url.hostname.replace(/\.$/, "");
  const pathname = url.pathname.toLowerCase();
  return TRACKING_PIXEL_HOSTS.some(
    ({ host, path }) =>
      (hostname === host || hostname.endsWith(`.${host}`)) &&
      (path === undefined ||
        pathname === path ||
        pathname.startsWith(`${path}/`)),
  );
}

function isSafeImageUrl(value: string, allowRemoteImages: boolean): boolean {
  const trimmed = value.trim();
  if (DATA_IMAGE_SOURCE.test(trimmed)) return true;
  if (!allowRemoteImages) return false;
  try {
    const url = new URL(trimmed);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      !isTrackingPixelUrl(url)
    );
  } catch {
    return false;
  }
}

const CSS_URL_FUNCTION = /url\(\s*(["']?)(.*?)\1\s*\)/gi;
const CSS_INDIRECT_RESOURCE =
  /\\|image\(|image-set\(|fade\(|element\(|paint\(|src\(/i;

function styleLoadsUnsafeResource(
  style: string,
  allowRemoteImages: boolean,
): boolean {
  if (CSS_INDIRECT_RESOURCE.test(style)) return true;
  for (const match of style.matchAll(CSS_URL_FUNCTION))
    if (!isSafeImageUrl(match[2] ?? "", allowRemoteImages)) return true;
  return false;
}

/**
 * The provider's body markup, reduced to what the reader is willing to show:
 * no scripts or embedded documents, no form submission, no event handlers, no
 * remote resources, links only to http, https and mailto, and no stylesheet of
 * its own. Inline `style` attributes stay because they reach nothing outside
 * their own element, and the reader keeps them too.
 *
 * Returns an empty string when no DOM parser is available or the markup has
 * nothing left, so the caller can fall back to the plain-text body instead of
 * ever writing an unsanitised string.
 */
export function sanitizeClipboardBodyHtml(
  html: string,
  options?: { allowRemoteImages?: boolean },
): string {
  if (!html || typeof DOMParser === "undefined") return "";
  const allowRemoteImages = options?.allowRemoteImages ?? false;
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const body = parsed.body;
  if (!body) return "";
  for (const element of Array.from(body.querySelectorAll(DROPPED_ELEMENTS)))
    element.remove();
  for (const form of Array.from(body.querySelectorAll("form")))
    form.replaceWith(...Array.from(form.childNodes));
  for (const element of Array.from(body.querySelectorAll("*"))) {
    if (element.matches("input, button, select, textarea"))
      element.setAttribute("disabled", "");
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      if (
        name === "style" &&
        styleLoadsUnsafeResource(attribute.value, allowRemoteImages)
      ) {
        element.removeAttribute(attribute.name);
        continue;
      }
      if (name === "href" && element.tagName === "A") {
        try {
          const url = new URL(attribute.value);
          if (["http:", "https:", "mailto:"].includes(url.protocol)) {
            element.setAttribute("target", "_blank");
            element.setAttribute("rel", "noopener noreferrer");
            continue;
          }
        } catch {}
      }
      if (
        name === "src" &&
        element.tagName === "IMG" &&
        isSafeImageUrl(attribute.value, allowRemoteImages)
      )
        continue;
      if (
        name.startsWith("on") ||
        name === "href" ||
        name === "src" ||
        REMOVED_ATTRIBUTES.has(name)
      )
        element.removeAttribute(attribute.name);
    }
  }
  return body.innerHTML;
}

function plainBodyToHtml(bodyText: string): string {
  return escapeHtml(bodyText).replace(/\r?\n/g, "<br>");
}

/**
 * The header block placed above a copied message body: From, To, Cc and Bcc only when they carry an
 * address, Date and Subject, each label in bold, then a line break. The field order and labels are
 * fixed.
 */
export function messageHeaderHtml(
  message: InboxThreadMessage,
  subject: string,
): string {
  const rows = [
    `<div><strong>From:</strong> ${escapeHtml(message.from)}</div>`,
    `<div><strong>To:</strong> ${escapeHtml(message.to ?? "")}</div>`,
    ...(message.cc?.trim()
      ? [`<div><strong>Cc:</strong> ${escapeHtml(message.cc)}</div>`]
      : []),
    ...(message.bcc?.trim()
      ? [`<div><strong>Bcc:</strong> ${escapeHtml(message.bcc)}</div>`]
      : []),
    `<div><strong>Date:</strong> ${escapeHtml(message.date)}</div>`,
    `<div><strong>Subject:</strong> ${escapeHtml(subject)}</div>`,
    "<br>",
  ];
  return `<div>${rows.join("")}</div>`;
}

/**
 * The message body as HTML: the sanitised rendered body when the provider gave
 * a non-empty one, the escaped plain text otherwise. The fallback is the same
 * test the reader makes, so a provider that sends an empty HTML part alongside
 * a real plain part copies the body the reader shows rather than a header block
 * with nothing under it.
 */
export function messageBodyHtml(
  message: InboxThreadMessage,
  options?: { allowRemoteImages?: boolean },
): string {
  const sanitized = sanitizeClipboardBodyHtml(
    message.untrustedBodyHtml ?? "",
    options,
  );
  return sanitized || plainBodyToHtml(message.bodyText);
}

/** The `text/html` part for one message: header block plus body. */
export function messageHtml(
  message: InboxThreadMessage,
  subject: string,
  options?: { allowRemoteImages?: boolean },
): string {
  return (
    messageHeaderHtml(message, subject) + messageBodyHtml(message, options)
  );
}

/**
 * The `text/html` part for a whole conversation, with messages joined by the conversation HTML
 * separator.
 */
export function conversationHtml(
  messages: readonly InboxThreadMessage[],
  subject: string,
  options?: { allowRemoteImages?: boolean },
): string {
  return messages
    .map((message) => messageHtml(message, subject, options))
    .join(CONVERSATION_HTML_SEPARATOR);
}
