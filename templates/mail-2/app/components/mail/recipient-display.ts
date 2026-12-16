// Pure display-only recipient parser for the expanded message header.
//
// The identity/lookup helper for participants lowercases addresses and drops
// anything without `@`. That is correct for comparison but wrong for display.
// This module is intentionally separate and lossless: it keeps order, case,
// and duplicates, and never discards input.
//
// Supported comma-separated recipients become display entries. Unsupported
// syntax keeps the entire header value as verbatim text.

export interface NamedRecipientDisplay {
  /** Display name, quote-unescaped but never case-folded or abbreviated. */
  name: string;
  /** Address exactly as written between the angle brackets. */
  email: string;
  kind: "named";
}

export interface EmailRecipientDisplay {
  /** Bare address shown as the full name. */
  email: string;
  kind: "email";
}

export interface TextRecipientDisplay {
  /** Unsupported or malformed segment kept verbatim. */
  kind: "text";
  text: string;
}

export type RecipientDisplay =
  | NamedRecipientDisplay
  | EmailRecipientDisplay
  | TextRecipientDisplay;

const NAMED_SEGMENT = /^(.*?)\s*<([^<>]*)>$/;

/**
 * Split on commas that sit outside quoted strings and angle brackets. A
 * backslash-escaped quote is a literal character and does not toggle quoting.
 */
function splitSegments(value: string): string[] {
  const segments: string[] = [];
  let current = "";
  let quoted = false;
  let angle = false;
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (character === "\\" && value[index + 1] === '"') {
      current += character + '"';
      index += 1;
      continue;
    }
    if (character === '"') quoted = !quoted;
    else if (!quoted && character === "<") angle = true;
    else if (!quoted && character === ">") angle = false;
    if (character === "," && !quoted && !angle) {
      segments.push(current);
      current = "";
    } else {
      current += character;
    }
  }
  segments.push(current);
  return segments;
}

/** True when the value is a plain single address with no display decoration. */
function looksLikeEmail(value: string): boolean {
  if (/[\s<>,";:]/.test(value)) return false;
  const at = value.indexOf("@");
  return at > 0 && at === value.lastIndexOf("@") && at < value.length - 1;
}

/** Remove one surrounding quote pair and unescape `\"` / `\\`. */
function unquoteName(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replace(/\\([\\"])/g, "$1");
  }
  return trimmed;
}

/**
 * Conservatively detect structures this lossless display tokenizer does not
 * model: group/label colons and unbalanced quotes or angle brackets.
 * A hit converts the whole value
 * into one verbatim fallback entry so no spaces or punctuation are normalized.
 */
function hasUnsupportedStructure(value: string): boolean {
  let quoted = false;
  let angle = false;
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (character === "\\" && value[index + 1] === '"') {
      index += 1;
      continue;
    }
    if (character === '"') {
      quoted = !quoted;
      continue;
    }
    if (quoted) continue;
    if (character === "<") {
      if (angle) return true;
      angle = true;
      continue;
    }
    if (character === ">") {
      if (!angle) return true;
      angle = false;
      continue;
    }
    if (character === ":" && !angle) return true;
  }
  return quoted || angle;
}

/**
 * Tokenize a header value into lossless display entries. Empty and
 * whitespace-only segments are the only input that produces no entry.
 */
export function parseRecipientDisplay(
  value: string | undefined,
): RecipientDisplay[] {
  if (!value) return [];
  if (hasUnsupportedStructure(value)) return [{ kind: "text", text: value }];
  const segments = splitSegments(value);
  const unsupported = segments.some((raw) => {
    const segment = raw.trim();
    if (!segment) return false;
    const named = segment.match(NAMED_SEGMENT);
    if (!named) return !looksLikeEmail(segment);
    const name = (named[1] ?? "").trim();
    const validName = name.includes('"')
      ? /^"(?:[^"\\]|\\.)*"$/.test(name)
      : !/[<>]/.test(name);
    return !validName || !looksLikeEmail((named[2] ?? "").trim());
  });
  if (unsupported) return [{ kind: "text", text: value }];
  const entries: RecipientDisplay[] = [];
  for (const rawSegment of segments) {
    const segment = rawSegment.trim();
    if (!segment) continue;
    const named = segment.match(NAMED_SEGMENT);
    if (named) {
      const name = unquoteName(named[1] ?? "");
      const email = (named[2] ?? "").trim();
      if (email && looksLikeEmail(email)) {
        entries.push(
          name ? { kind: "named", name, email } : { kind: "email", email },
        );
      } else {
        entries.push({ kind: "text", text: segment });
      }
      continue;
    }
    if (looksLikeEmail(segment)) {
      entries.push({ kind: "email", email: segment });
      continue;
    }
    entries.push({ kind: "text", text: segment });
  }
  return entries;
}

/**
 * Build the display entry for a message's structured sender fields. Our sender
 * parser fills an absent name with the email, so that fallback is shown once.
 */
export function displayRecipientFrom(
  from: string | undefined,
  fromEmail: string | undefined,
): RecipientDisplay[] {
  const email = (fromEmail ?? "").trim();
  if (!email) return [];
  const name = (from ?? "").trim();
  if (!name || name === email) return [{ kind: "email", email }];
  return [{ kind: "named", name, email }];
}
