/**
 * Pull the address out of a "Display Name <address>" token.
 *
 * Returns the text between the angle brackets (not trimmed, so callers keep
 * their own trimming rules) or null when the token has no bracketed address.
 * A bracketed address is `<`, optional blanks, then text that holds an `@`
 * with something on both sides of it, then `>`. The display name in front may
 * be quoted; a backslash escapes the character after it, and an unescaped
 * double quote can only open or close the name, never sit inside it.
 */
export function angleBracketAddress(value: string): string | null {
  const open = bracketedAddressOpenings(value);
  if (open.size === 0) return null;
  for (let start = 0; start < value.length; start += 1) {
    // Prefer reading a leading quote as the opening of a quoted name.
    if (value[start] === '"') {
      const quotedHit = lastReachable(value, start + 1, open);
      if (quotedHit !== null) return open.get(quotedHit) ?? null;
    }
    const plainHit = lastReachable(value, start, open);
    if (plainHit !== null) return open.get(plainHit) ?? null;
  }
  return null;
}

function isBlank(character: string | undefined): boolean {
  return character !== undefined && character.trim() === "";
}

function isLineBreak(character: string): boolean {
  return (
    character === "\n" ||
    character === "\r" ||
    character === " " ||
    character === " "
  );
}

/**
 * Map each `<` that opens a usable bracketed address to the address text that
 * follows it. The address runs up to the next angle bracket, which must be a
 * closing one.
 */
function bracketedAddressOpenings(value: string): Map<number, string> {
  const found = new Map<number, string>();
  for (
    let at = value.indexOf("<");
    at !== -1;
    at = value.indexOf("<", at + 1)
  ) {
    let end = at + 1;
    while (end < value.length && value[end] !== "<" && value[end] !== ">") {
      end += 1;
    }
    if (value[end] !== ">") continue;
    const inside = value.slice(at + 1, end);
    const lastAt = inside.lastIndexOf("@");
    if (lastAt < 1 || lastAt === inside.length - 1) continue;
    let leading = 0;
    while (isBlank(inside[leading])) leading += 1;
    found.set(at, inside.slice(Math.min(leading, lastAt - 1)));
  }
  return found;
}

/**
 * Scan the name part that starts at `from` and return the right-most opening
 * bracket reachable from there, or null.
 */
function lastReachable(
  value: string,
  from: number,
  open: ReadonlyMap<number, string>,
): number | null {
  let best: number | null = null;
  let pos = from;
  for (;;) {
    if (open.has(pos)) best = pos;
    if (pos >= value.length) break;
    const character = value[pos]!;
    if (character === '"') {
      // A closing quote may be followed by blanks and then the bracket.
      let after = pos + 1;
      while (isBlank(value[after])) after += 1;
      if (open.has(after)) best = after;
      break;
    }
    if (character === "\\") {
      const next = value[pos + 1];
      if (next === undefined || isLineBreak(next)) break;
      pos += 2;
    } else {
      pos += 1;
    }
  }
  return best;
}
