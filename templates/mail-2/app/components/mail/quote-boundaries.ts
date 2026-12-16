/**
 * Where a reply ends and the conversation it answers begins.
 *
 * Mail arrives with the quote marked in several ways: `>` prefixes, an
 * attribution line ("On … wrote:", and its localized forms), or a forwarded /
 * original-message header block. The boundary helpers here are pure string
 * functions so both the thread view and the snippet form can read the same
 * boundary; nothing in this module touches the DOM or the app state.
 */

import { isLocalizedReplyAttribution } from "../../i18n/messages/forwarded-message-labels";

export function isQuoteAttribution(value: string) {
  const text = value.trim().replace(/\s*([:：])$/, "$1");
  const hasParts = (value: string, separators: string[]) => {
    let rest = value;
    for (const separator of separators) {
      const index = rest.indexOf(separator);
      if (index < 0 || !rest.slice(0, index).trim()) return false;
      rest = rest.slice(index + separator.length);
    }
    return Boolean(rest.trim());
  };
  const between = (prefix: string, suffix: string, separators: string[]) =>
    text.startsWith(prefix) &&
    text.endsWith(suffix) &&
    hasParts(text.slice(prefix.length, -suffix.length), separators);

  return (
    between("On ", " wrote:", [", "]) ||
    between("Le ", " a écrit:", [", "]) ||
    between("El ", " escribió:", [", ", ", "]) ||
    between("Am ", ":", [" um ", " schrieb "]) ||
    between("W dniu ", " napisał:", [", "]) ||
    between("W dniu ", " napisał(a):", [", "]) ||
    between("Op ", ">", [" om ", " schreef ", " <"]) ||
    (text.endsWith(":") &&
      hasParts(text.slice(0, -1), [" escreveu em ", ", ", " às "])) ||
    (text.endsWith("写道：") && hasParts(text.slice(0, -3), [" 于"])) ||
    (text.endsWith(":") && hasParts(text.slice(0, -1), [" skrev "])) ||
    /^-{3,4} Reply -{3,4}$/.test(text) ||
    isLocalizedReplyAttribution(text)
  );
}

const quoteFromLabels = new Set([
  "from",
  "von",
  "de",
  "da",
  "van",
  "od",
  "från",
  "发件人",
]);
const quoteDetailLabels = new Set([
  "sent",
  "date",
  "to",
  "cc",
  "bcc",
  "gesendet",
  "enviado",
  "enviado el",
  "envoyé",
  "verzonden",
  "wysłano",
  "skickat",
  "datum",
  "data",
  "an",
  "para",
  "à",
  "aan",
  "do",
  "till",
  "发送时间",
  "收件人",
]);
const quoteSubjectLabels = new Set([
  "subject",
  "betreff",
  "asunto",
  "objet",
  "oggetto",
  "assunto",
  "onderwerp",
  "temat",
  "ämne",
  "主题",
]);

export function splitPlainQuotedReply(
  text: string,
  previousSender: string,
  previousName = "",
) {
  const senders = [previousSender, previousName]
    .map((value) => value.trim().toLowerCase())
    .filter((value) => value && value !== "unknown sender");
  if (!senders.length) return null;
  const label = (line: string) =>
    /^\s*([^:]+?)\s*:/.exec(line)?.[1]?.replace(/\s+/g, " ").toLowerCase();
  const lines = text.split(/\r\n?|\n/);
  let hasContent = false;
  for (let start = 0; start < lines.length; start++) {
    const startLine = lines[start];
    if (startLine === undefined) continue;
    const previousLine = lines[start - 1];
    if (previousLine !== undefined && !hasContent) {
      const visible = previousLine.replace(/\p{Cf}/gu, "").trim();
      hasContent =
        /[^\p{Cc}\p{Pc}\p{Pd}\p{Sm}\p{Z}*]/u.test(visible) &&
        !/^-*\s*forwarded message\s*-*$/i.test(visible);
    }
    if (!quoteFromLabels.has(label(startLine) ?? "")) continue;
    let headers = 0;
    for (let end = start + 1; end < lines.length && headers < 12; end++) {
      const endLine = lines[end];
      if (endLine === undefined || !endLine.trim()) continue;
      if (quoteSubjectLabels.has(label(endLine) ?? "")) {
        if (headers === 0) break;
        if (
          !hasContent ||
          !senders.some((sender) => startLine.toLowerCase().includes(sender))
        )
          return null;
        let quoteStart = start;
        for (let index = start - 1; index >= 0; index--) {
          const line = lines[index];
          if (line === undefined || !line.trim()) continue;
          if (/^\s*-*\s*forwarded message\s*-*\s*$/i.test(line))
            quoteStart = index;
          break;
        }
        return {
          body: lines.slice(0, quoteStart).join("\n"),
          quoted: lines.slice(quoteStart).join("\n"),
        };
      }
      if (!quoteDetailLabels.has(label(endLine) ?? "")) break;
      headers++;
    }
  }
  return null;
}

/**
 * An attribution line ("On … wrote:", possibly wrapped onto a second line)
 * followed by `>`-prefixed lines: the quote a mail client appends to a reply.
 */
export function splitAttributedQuote(text: string) {
  const lines = text.split(/\r\n?|\n/);
  for (let start = 1; start < lines.length; start++) {
    const first = lines[start] ?? "";
    const attributionEnd = isQuoteAttribution(first)
      ? start
      : start + 1 < lines.length &&
          isQuoteAttribution(
            `${first.trim()} ${(lines[start + 1] ?? "").trim()}`,
          )
        ? start + 1
        : -1;
    if (attributionEnd < 0) continue;
    let next = attributionEnd + 1;
    while (next < lines.length && !lines[next]?.trim()) next++;
    if (!lines[next]?.trimStart().startsWith(">")) continue;
    const body = lines.slice(0, start).join("\n");
    if (!body.trim()) return null;
    return { body, quoted: lines.slice(start).join("\n") };
  }
  return null;
}

export function splitQuotedReplyTail(text: string) {
  const lines = text.split(/\r\n?|\n/);
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index] ?? "";
    const candidates = [...line.matchAll(/\s+On\s+/g)];
    for (const candidate of candidates) {
      const offset = candidate.index;
      if (!line.slice(0, offset).trim()) continue;
      const attributionEnd = [...line.slice(offset).matchAll(/:/g)]
        .map((match) => offset + match.index + 1)
        .find((end) => isQuoteAttribution(line.slice(offset, end).trim()));
      if (attributionEnd !== undefined)
        return {
          body: [...lines.slice(0, index), line.slice(0, offset)]
            .join("\n")
            .trimEnd(),
          quoted: [line.slice(offset), ...lines.slice(index + 1)]
            .join("\n")
            .trimStart(),
        };
    }
    if (index > 0 && isQuoteAttribution(line)) {
      const body = lines.slice(0, index).join("\n").trimEnd();
      if (body.trim())
        return { body, quoted: lines.slice(index).join("\n").trimStart() };
    }
    if (index > 0 && line.trimStart().startsWith(">")) {
      const body = lines.slice(0, index).join("\n").trimEnd();
      if (body.trim())
        return { body, quoted: lines.slice(index).join("\n").trimStart() };
    }
  }
  return null;
}

/**
 * A line that introduces the quoted conversation in a message whose quote is
 * not marked with `>` prefixes: a localized attribution ("On … wrote:"), an
 * Outlook-style `-----Original Message-----` / forwarded header, or the
 * `From:` line that opens such a header block.
 */
export function isPlainQuoteBoundary(value: string) {
  const text = value.trim();
  return (
    isQuoteAttribution(text) ||
    /^-{2,}\s*(?:original|forwarded)\s+message\s*-{2,}$/i.test(text) ||
    /^from:\s/i.test(text)
  );
}
