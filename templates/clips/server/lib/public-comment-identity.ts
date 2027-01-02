import { isEmailDerivedName } from "@agent-native/core/user-profile";

const EMAIL_LIKE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function sameCommentEmail(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
  const left = a?.trim().toLowerCase();
  const right = b?.trim().toLowerCase();
  return Boolean(left && right && left === right);
}

/**
 * A public reader may see a person's display name, never an email address or
 * a name that merely restates one.
 */
export function publicCommentDisplayName(
  name: string | null | undefined,
  email?: string | null,
): string | null {
  const trimmed = name?.trim();
  if (!trimmed || EMAIL_LIKE.test(trimmed)) return null;
  if (email && isEmailDerivedName(trimmed, email)) return null;
  return trimmed;
}

/**
 * Comment reactions are stored as emoji -> reactor emails. A public reader may
 * see how many people reacted, never who: keep only the reader's own address
 * and mask the rest while preserving the array length the UI counts.
 */
export function redactCommentReactionEmails(
  raw: string,
  viewerEmail?: string | null,
): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return "{}";
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return "{}";
  }
  const redacted: Record<string, string[]> = {};
  for (const [emoji, actors] of Object.entries(parsed)) {
    if (!Array.isArray(actors)) continue;
    redacted[emoji] = actors.map((actor) =>
      typeof actor === "string" && sameCommentEmail(actor, viewerEmail)
        ? actor
        : "",
    );
  }
  return JSON.stringify(redacted);
}
