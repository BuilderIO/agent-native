import { sanitizeClipboardBodyHtml } from "../components/mail/command-palette/message-copy.js";

// Structural on purpose: importing the composer's types would pull the
// composer into the workspace controller's static import graph.
interface ComposeBody {
  body: string;
  bodyHtml?: string;
}

/** Keep the editable rich body and its plain alternative together at boundaries. */
export function composeBodyPayload(draft: ComposeBody) {
  return {
    bodyText: draft.body,
    ...(draft.bodyHtml !== undefined ? { bodyHtml: draft.bodyHtml } : {}),
  };
}

export function restoreComposeDraft(saved: {
  to: string[];
  toText?: string;
  subject: string;
  bodyText: string;
  bodyHtml?: string;
}): ComposeBody & { to: string; subject: string } {
  return {
    to: saved.toText ?? saved.to.join(", "),
    subject: saved.subject,
    body: saved.bodyText,
    ...(saved.bodyHtml !== undefined ? { bodyHtml: saved.bodyHtml } : {}),
  };
}

/**
 * A provider draft as compose state. The draft's own markup is the editable
 * body, reduced by the reader's sanitiser; a draft with no usable HTML part
 * keeps only its plain text, which the editor turns into paragraphs.
 */
export function remoteComposeDraft(draft: {
  to: string[];
  subject: string;
  bodyText: string;
  bodyHtml?: string;
}): ComposeBody & { to: string; subject: string } {
  const bodyHtml = sanitizeClipboardBodyHtml(draft.bodyHtml ?? "");
  return restoreComposeDraft({
    to: draft.to,
    subject: draft.subject,
    bodyText: draft.bodyText,
    ...(bodyHtml ? { bodyHtml } : {}),
  });
}

export function sameComposeBody(
  left: ComposeBody,
  right: ComposeBody,
): boolean {
  return left.body === right.body && left.bodyHtml === right.bodyHtml;
}

// Editor paragraphs are single lines; a mail client gives a bare <p> a blank
// line of margin and collapses an empty one, so outgoing HTML pins both.
const OUTGOING_PARAGRAPH = '<p style="margin:0">';
const TRAILING_BLANK_PARAGRAPHS = /(?:<p style="margin:0"><br><\/p>\s*)+$/;

const BLOCK_TAGS = new Set([
  "UL",
  "OL",
  "P",
  "DIV",
  "BLOCKQUOTE",
  "PRE",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
]);

function itemLines(item: Element, depth: number, pad: string): string[] {
  const segments: { lines: string[]; nested: boolean }[] = [];
  let run = "";
  const flush = () => {
    if (run.trim())
      segments.push({
        lines: run.replace(/^\n+|\n+$/g, "").split("\n"),
        nested: false,
      });
    run = "";
  };
  for (const child of item.childNodes) {
    if (child instanceof Element && BLOCK_TAGS.has(child.tagName)) {
      flush();
      segments.push({
        lines: blockLines(child, depth + 1),
        nested: child.tagName === "UL" || child.tagName === "OL",
      });
    } else if (child instanceof Element && child.tagName === "BR") {
      run += "\n";
    } else {
      run += child.textContent ?? "";
    }
  }
  flush();
  return segments.flatMap((segment, segmentIndex) =>
    segment.lines.map((line, lineIndex) =>
      segment.nested || (segmentIndex === 0 && lineIndex === 0)
        ? line
        : `${pad}${line}`,
    ),
  );
}

function blockLines(node: Element, depth: number): string[] {
  const tag = node.tagName;
  if (tag === "UL" || tag === "OL") {
    const indent = "  ".repeat(depth);
    return [...node.children].flatMap((item, index) => {
      const marker = tag === "OL" ? `${index + 1}. ` : "- ";
      const [first = "", ...rest] = itemLines(
        item,
        depth,
        indent + " ".repeat(marker.length),
      );
      return [`${indent}${marker}${first.trimStart()}`, ...rest];
    });
  }
  if (tag === "BLOCKQUOTE") {
    return [...node.children]
      .flatMap((child) => blockLines(child, depth))
      .map((line) => `> ${line}`);
  }
  node.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
  const text = node.textContent ?? "";
  return text === "\n" ? [""] : text.split("\n");
}

/** The plain alternative of a rich body, with list and quote markers. */
function plainTextWithMarkers(html: string): string | null {
  if (!/<(ul|ol|blockquote)[\s>]/i.test(html)) return null;
  const doc = new DOMParser().parseFromString(html, "text/html");
  return [...doc.body.children]
    .flatMap((node) => blockLines(node, 0))
    .join("\n");
}

/** The body a recipient receives: the plain part plus the formatted part. */
function withoutNul(value: string): string {
  return value.replaceAll("\u0000", "");
}

export function outgoingComposeBody(draft: ComposeBody) {
  const raw = composeBodyPayload(draft);
  const payload = {
    ...raw,
    bodyText: withoutNul(raw.bodyText),
    ...(raw.bodyHtml === undefined
      ? {}
      : { bodyHtml: withoutNul(raw.bodyHtml) }),
  };
  if (payload.bodyHtml === undefined)
    return { ...payload, bodyText: payload.bodyText.trim() };
  return {
    ...payload,
    bodyText: (
      plainTextWithMarkers(payload.bodyHtml) ?? payload.bodyText
    ).trim(),
    bodyHtml: payload.bodyHtml
      .replaceAll("<p></p>", `${OUTGOING_PARAGRAPH}<br></p>`)
      .replaceAll("<p>", OUTGOING_PARAGRAPH)
      .trim()
      .replace(TRAILING_BLANK_PARAGRAPHS, "")
      .trim(),
  };
}
