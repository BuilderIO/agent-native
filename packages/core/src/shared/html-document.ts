type HtmlInjectionTarget = "head" | "body";

// The tokenizer below runs over whole multi-megabyte screens several times
// per mount, so it jumps between tags with sticky patterns instead of
// stepping characters.
const TAG_START = /<(?:(!--)|(\/?)([A-Za-z][\w:-]*))/g;
// A quote opens a value wherever it appears and hides ">" until its twin; an
// unclosed one leaves the tag unterminated.
const TAG_END = /[^>"']*(?:(?:"[^"]*"|'[^']*')[^>"']*)*>/y;
const RAW_TEXT_CLOSE = new Map(
  ["script", "style", "textarea", "title"].map((tag) => [
    tag,
    new RegExp(`<\\/${tag}\\s*>`, "gi"),
  ]),
);

function tagEndIndex(html: string, start: number): number {
  TAG_END.lastIndex = start;
  return TAG_END.test(html) ? TAG_END.lastIndex - 1 : -1;
}

function rawTextCloseIndex(
  html: string,
  pattern: RegExp,
  start: number,
): number {
  pattern.lastIndex = start;
  return pattern.exec(html)?.index ?? -1;
}

function closingTagIndex(
  html: string,
  tag: HtmlInjectionTarget | "html",
  last: boolean,
): number {
  let index = -1;
  let cursor = 0;

  while (cursor < html.length) {
    TAG_START.lastIndex = cursor;
    const match = TAG_START.exec(html);
    if (!match) break;
    const tagStart = match.index;

    if (match[1]) {
      const commentEnd = html.indexOf("-->", tagStart + 4);
      cursor = commentEnd === -1 ? html.length : commentEnd + 3;
      continue;
    }

    const closing = match[2] === "/";
    const tagName = match[3].toLowerCase();
    const nameEnd = tagStart + (closing ? 2 : 1) + tagName.length;

    const tagEnd = tagEndIndex(html, nameEnd);
    if (tagEnd === -1) break;

    if (closing && tagName === tag && !/\S/.test(html.slice(nameEnd, tagEnd))) {
      index = tagStart;
      if (!last) return index;
    }

    const rawTextClose = closing ? undefined : RAW_TEXT_CLOSE.get(tagName);
    if (rawTextClose) {
      const rawTextEnd = rawTextCloseIndex(html, rawTextClose, tagEnd + 1);
      cursor =
        rawTextEnd === -1 ? html.length : rawTextEnd + tagName.length + 3;
      continue;
    }

    cursor = tagEnd + 1;
  }

  return index;
}

export function injectDocumentMarkup(
  html: string,
  markup: string,
  options: { target?: HtmlInjectionTarget } = {},
): string {
  if (!markup) return html;

  const target = options.target ?? "body";
  const targetIndex = closingTagIndex(html, target, target === "body");
  if (targetIndex !== -1) {
    return html.slice(0, targetIndex) + markup + html.slice(targetIndex);
  }

  const bodyIndex = closingTagIndex(html, "body", true);
  if (bodyIndex !== -1) {
    return html.slice(0, bodyIndex) + markup + html.slice(bodyIndex);
  }

  const htmlIndex = closingTagIndex(html, "html", true);
  if (htmlIndex !== -1) {
    return html.slice(0, htmlIndex) + markup + html.slice(htmlIndex);
  }

  return html + markup;
}
