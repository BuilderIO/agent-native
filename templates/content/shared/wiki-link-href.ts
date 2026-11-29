export const PENDING_WIKI_HREF_PREFIX = "/wiki/";

export interface PendingWikiTarget {
  name: string;
  heading: string | null;
}

const PENDING_LINK_RE = /(!?)\[((?:\\.|[^\\[\]\n])*)\]\((\/wiki\/[^()\s]*)\)/g;
const FENCE_OPEN_RE = /^\s*(`{3,}|~{3,})/;
const FENCE_CLOSE_RE = /^\s*(`{3,}|~{3,})\s*$/;
const UNESCAPED_MARKUP_RE = /(?:^|[^\\])(?:\\\\)*[*~`$<>{}^]/;
const WRAPPING_MARKUP_RE = /^(\*\*|\*|~~)(?=\S)([\s\S]*\S)\1$/;

export function pendingWikiHref(name: string, heading: string | null): string {
  const fragment = heading ? `#${encodeWikiPart(heading)}` : "";
  return `${PENDING_WIKI_HREF_PREFIX}${encodeWikiPart(name)}${fragment}`;
}

export function isPendingWikiHref(href: string | null | undefined): boolean {
  return typeof href === "string" && href.startsWith(PENDING_WIKI_HREF_PREFIX);
}

export function pendingWikiTarget(
  href: string | null | undefined,
): PendingWikiTarget | null {
  if (!href || !isPendingWikiHref(href)) return null;
  const rest = href.slice(PENDING_WIKI_HREF_PREFIX.length);
  const hash = rest.indexOf("#");
  const name = safeDecode(hash === -1 ? rest : rest.slice(0, hash)).trim();
  const heading =
    hash === -1 ? null : safeDecode(rest.slice(hash + 1)).trim() || null;
  return name ? { name, heading } : null;
}

export function wikiHeadingSlug(heading: string): string {
  return heading
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
}

export function pendingWikiLinksAsWikiText(markdown: string): string {
  if (!markdown.includes(`](${PENDING_WIKI_HREF_PREFIX}`)) return markdown;
  let fence: string | null = null;
  return markdown
    .split("\n")
    .map((line) => {
      if (fence !== null) {
        const close = FENCE_CLOSE_RE.exec(line)?.[1];
        if (close && close[0] === fence[0] && close.length >= fence.length) {
          fence = null;
        }
        return line;
      }
      const open = FENCE_OPEN_RE.exec(line)?.[1];
      if (open) {
        fence = open;
        return line;
      }
      const inTable = line.trimStart().startsWith("|");
      return outsideCodeSpans(line, (text) =>
        text.replace(
          PENDING_LINK_RE,
          (match, bang: string, label: string, href: string) =>
            bang ? match : (asWikiText(label, href, inTable) ?? match),
        ),
      );
    })
    .join("\n");
}

function asWikiText(
  label: string,
  href: string,
  inTable: boolean,
): string | null {
  const target = pendingWikiTarget(href);
  const { inner, wrappers } = peelWrappingMarkup(label);
  if (!target || UNESCAPED_MARKUP_RE.test(inner)) return null;
  const text = inner.replace(/\\([!-/:-@[-`{-~])/g, "$1");
  const { name, heading } = target;
  if (
    name.includes("#") ||
    text !== text.trim() ||
    [name, heading ?? "", text].some((part) => /[[\]|\n`]/.test(part))
  ) {
    return null;
  }
  const written = heading ? `${name}#${heading}` : name;
  const plain = heading ? `${name} > ${heading}` : name;
  const link =
    !text || text === plain
      ? `[[${written}]]`
      : `[[${written}${inTable ? "\\|" : "|"}${text}]]`;
  return `${wrappers.join("")}${link}${[...wrappers].reverse().join("")}`;
}

function peelWrappingMarkup(label: string): {
  inner: string;
  wrappers: string[];
} {
  const wrappers: string[] = [];
  let inner = label;
  for (
    let match = WRAPPING_MARKUP_RE.exec(inner);
    match;
    match = WRAPPING_MARKUP_RE.exec(inner)
  ) {
    const [, wrapper = "", rest = ""] = match;
    wrappers.push(wrapper);
    inner = rest;
  }
  return { inner, wrappers };
}

function outsideCodeSpans(
  line: string,
  convert: (text: string) => string,
): string {
  let out = "";
  let plain = 0;
  let at = line.indexOf("`");
  while (at !== -1) {
    let run = at;
    while (line[run] === "`") run++;
    const close = escapedAt(line, at) ? -1 : closingRun(line, run, run - at);
    if (close === -1) {
      at = line.indexOf("`", run);
      continue;
    }
    const end = close + (run - at);
    out += convert(line.slice(plain, at)) + line.slice(at, end);
    plain = end;
    at = line.indexOf("`", end);
  }
  return out + convert(line.slice(plain));
}

function closingRun(line: string, from: number, length: number): number {
  for (let at = line.indexOf("`", from); at !== -1; ) {
    let end = at;
    while (line[end] === "`") end++;
    if (end - at === length) return at;
    at = line.indexOf("`", end);
  }
  return -1;
}

function escapedAt(text: string, index: number): boolean {
  let backslashes = 0;
  for (let at = index - 1; at >= 0 && text[at] === "\\"; at--) backslashes++;
  return backslashes % 2 === 1;
}

function encodeWikiPart(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (character) =>
      `%${character.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`,
  );
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
