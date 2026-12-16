// Neutral tokenizer for contact biography text.
//
// It turns a biography string into an ordered list of literal text runs and
// safe link runs. It never parses HTML: markup stays literal text and only
// `http(s)` web addresses and basic email addresses become links. Web links
// drop trailing sentence punctuation (keeping balanced delimiters that belong
// to the address) and keep the full validated address as the target. Email
// links carry the bare address only, never headers, and a literal percent in
// the address is percent-encoded once for the URI target while the visible
// label stays exact (RFC 6068).

export type ContactBioToken =
  | { readonly kind: "text"; readonly value: string }
  | { readonly kind: "link"; readonly href: string; readonly label: string };

export interface ContactBioCollapse {
  readonly tokens: readonly ContactBioToken[];
  readonly truncated: boolean;
}

// Basic ASCII mailbox: dot-separated local atoms, dot-separated host labels,
// and an alphabetic top-level label. Underscores are intentionally excluded
// from the domain so a token like `foo@bar_baz` stays plain text.
const EMAIL_LOCAL = "[A-Za-z0-9%+_-]+(?:\\.[A-Za-z0-9%+_-]+)*";
const EMAIL_HOST =
  "(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\\.)+[A-Za-z]{2,}";
const EMAIL_CORE = `${EMAIL_LOCAL}@${EMAIL_HOST}`;
const EMAIL_SEARCH = new RegExp(EMAIL_CORE, "g");
const EMAIL_ANCHORED = new RegExp(`^${EMAIL_CORE}$`);
const TAG_PATTERN = /<\/?[A-Za-z][^<>]*>/g;

const TRAILING_PUNCTUATION = `"'!?.,:;`;
const BRACKET_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ["(", ")"],
  ["[", "]"],
  ["{", "}"],
  ["<", ">"],
];

export function tokenizeContactBio(text: string): ContactBioToken[] {
  const tokens: ContactBioToken[] = [];
  let last = 0;
  TAG_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TAG_PATTERN.exec(text))) {
    if (match.index > last) {
      pushAll(tokens, tokenizePlainRun(text.slice(last, match.index)));
    }
    tokens.push({ kind: "text", value: match[0] });
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    pushAll(tokens, tokenizePlainRun(text.slice(last)));
  }
  return mergeText(tokens);
}

/**
 * Build the collapsed preview with the same character budget the panel has
 * always used. A link that would cross the budget is shown as literal text
 * instead of a partial (and therefore wrong) target; expanding still shows
 * every byte of the biography with its links.
 */
export function collapseContactBio(
  text: string,
  budget: number,
): ContactBioCollapse {
  if (text.length <= budget) {
    return { tokens: tokenizeContactBio(text), truncated: false };
  }
  const tokens = tokenizeContactBio(text);
  const out: ContactBioToken[] = [];
  let used = 0;
  for (const token of tokens) {
    const value = tokenValue(token);
    if (used + value.length <= budget) {
      out.push(token);
      used += value.length;
      continue;
    }
    const remaining = budget - used;
    if (remaining > 0) {
      out.push({ kind: "text", value: value.slice(0, remaining) });
    }
    break;
  }
  return { tokens: trimTrailingText(out), truncated: true };
}

function tokenValue(token: ContactBioToken): string {
  return token.kind === "text" ? token.value : token.label;
}

function tokenizePlainRun(text: string): ContactBioToken[] {
  const tokens: ContactBioToken[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    const urlAt = findUrlStart(text, cursor);
    const email = findEmailMatch(text, cursor);
    if (urlAt < 0 && !email) break;
    const useUrl = urlAt >= 0 && (!email || urlAt <= email.index);
    const start = useUrl ? urlAt : email!.index;
    if (start > cursor) {
      tokens.push({ kind: "text", value: text.slice(cursor, start) });
    }
    if (useUrl) {
      const raw = readUrlRun(text, start);
      const { url, trailing } = trimTrailingUrl(raw);
      const href = safeWebHref(url);
      if (href) {
        tokens.push({ kind: "link", href, label: url });
        if (trailing) tokens.push({ kind: "text", value: trailing });
      } else {
        tokens.push({ kind: "text", value: raw });
      }
      cursor = start + raw.length;
      continue;
    }
    const address = email!.value;
    const href = safeMailtoHref(address);
    if (href) {
      tokens.push({ kind: "link", href, label: address });
    } else {
      tokens.push({ kind: "text", value: address });
    }
    cursor = start + address.length;
  }
  if (cursor < text.length) {
    tokens.push({ kind: "text", value: text.slice(cursor) });
  }
  return tokens;
}

function findUrlStart(text: string, from: number): number {
  // A scheme only starts a URL at a token boundary; `xhttp://` and
  // `prefixhttps://` are prose, not an invented partial protocol target.
  const scheme = /https?:\/\//gi;
  scheme.lastIndex = from;
  let match: RegExpExecArray | null;
  while ((match = scheme.exec(text))) {
    if (
      match.index === 0 ||
      !isAddressWord(codePointBefore(text, match.index))
    ) {
      return match.index;
    }
    scheme.lastIndex = match.index + 1;
  }
  return -1;
}

function findEmailMatch(
  text: string,
  from: number,
): { index: number; value: string } | null {
  EMAIL_SEARCH.lastIndex = from;
  let match: RegExpExecArray | null;
  while ((match = EMAIL_SEARCH.exec(text))) {
    const index = match.index;
    const value = match[0];
    if (isCompleteMailbox(text, index, value)) return { index, value };
    // The match is a fragment of a longer unsupported run; never activate it.
    EMAIL_SEARCH.lastIndex = index + value.length;
  }
  return null;
}

/**
 * A mailbox is complete only when it is not a prefix or suffix of a longer
 * address-like run. This keeps `o'person@example.test`,
 * `qa@example.test_more` or `first@example.test@second.test` as plain text
 * instead of silently inventing a shortened recipient. A sentence-final dot is
 * still allowed when nothing continues the address after it.
 */
function isCompleteMailbox(
  text: string,
  index: number,
  value: string,
): boolean {
  if (index > 0 && isLocalPartCharacter(codePointBefore(text, index)))
    return false;
  const afterIndex = index + value.length;
  if (afterIndex >= text.length) return true;
  const after = codePointAt(text, afterIndex);
  if (after === ".") {
    const following = codePointAt(text, afterIndex + 1);
    return !following || !/[\p{L}\p{N}\p{M}]/u.test(following);
  }
  return !isMailboxCharacter(after);
}

function codePointAt(text: string, index: number): string {
  const value = text.codePointAt(index);
  return value === undefined ? "" : String.fromCodePoint(value);
}

function codePointBefore(text: string, index: number): string {
  if (index <= 0) return "";
  const last = text.charCodeAt(index - 1);
  const previous = text.charCodeAt(index - 2);
  const start =
    last >= 0xdc00 && last <= 0xdfff && previous >= 0xd800 && previous <= 0xdbff
      ? index - 2
      : index - 1;
  return codePointAt(text, start);
}

// Unsupported local-part characters still belong to the same mailbox. Reject
// a partial suffix rather than inventing a different recipient. Domain endings
// use the narrower guard so sentence punctuation can follow a complete address.
function isLocalPartCharacter(char: string): boolean {
  return /[\p{L}\p{N}\p{M}.!#$%&'*+\/=?^_`{|}~@-]/u.test(char);
}

function isMailboxCharacter(char: string): boolean {
  return /[\p{L}\p{N}\p{M}._%+@'-]/u.test(char);
}

function isAddressWord(char: string): boolean {
  return /[\p{L}\p{N}_]/u.test(char);
}

function readUrlRun(text: string, start: number): string {
  let end = start;
  while (end < text.length && !isUrlTerminator(text.charAt(end))) end += 1;
  return text.slice(start, end);
}

function isUrlTerminator(char: string): boolean {
  return (
    /\s/.test(char) ||
    char === "<" ||
    char === ">" ||
    char === '"' ||
    char.charCodeAt(0) < 0x20
  );
}

function trimTrailingUrl(raw: string): { url: string; trailing: string } {
  let url = raw;
  let trailing = "";
  for (;;) {
    const last = url.charAt(url.length - 1);
    if (!last) break;
    if (TRAILING_PUNCTUATION.includes(last)) {
      trailing = last + trailing;
      url = url.slice(0, -1);
      continue;
    }
    const pair = BRACKET_PAIRS.find(([, close]) => close === last);
    if (pair) {
      const [open, close] = pair;
      let balance = 0;
      for (const char of url) {
        if (char === open) balance += 1;
        else if (char === close) balance -= 1;
      }
      if (balance < 0) {
        trailing = last + trailing;
        url = url.slice(0, -1);
        continue;
      }
    }
    break;
  }
  return { url, trailing };
}

function safeWebHref(raw: string): string | null {
  if (!raw || hasControlCharacter(raw)) return null;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (!parsed.hostname) return null;
  if (parsed.username || parsed.password) return null;
  return raw;
}

function safeMailtoHref(address: string): string | null {
  if (!address || hasControlCharacter(address)) return null;
  if (!EMAIL_ANCHORED.test(address)) return null;
  if (address.includes("?") || address.includes("#")) return null;
  // RFC 6068 section 2: a literal percent in the addr-spec is escaped once so
  // the URI does not reinterpret it as an encoded byte. The label stays exact.
  return `mailto:${address.replaceAll("%", "%25")}`;
}

function hasControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

function trimTrailingText(
  tokens: readonly ContactBioToken[],
): ContactBioToken[] {
  const out = [...tokens];
  const last = out[out.length - 1];
  if (last && last.kind === "text") {
    const trimmed = last.value.replace(/\s+$/, "");
    if (trimmed) out[out.length - 1] = { kind: "text", value: trimmed };
    else out.pop();
  }
  return out;
}

function mergeText(tokens: readonly ContactBioToken[]): ContactBioToken[] {
  const merged: ContactBioToken[] = [];
  for (const token of tokens) {
    const previous = merged[merged.length - 1];
    if (token.kind === "text" && previous?.kind === "text") {
      merged[merged.length - 1] = {
        kind: "text",
        value: previous.value + token.value,
      };
      continue;
    }
    merged.push(token);
  }
  return merged;
}

function pushAll(target: ContactBioToken[], source: ContactBioToken[]): void {
  for (const token of source) target.push(token);
}
