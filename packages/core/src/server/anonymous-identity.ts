export function isAnonymousWaitlistSessionEmail(
  email: string | null | undefined,
): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (
    normalized.startsWith("anon-") && normalized.endsWith("@agent-native.com")
  );
}

/**
 * The per-browser identities public Content and Plan pages give a visitor who
 * has not signed in (`public-<uuid>@agent-native.local`), and the older guest
 * authors (`guest-<uuid>@agent-native.guest`). A cookie names them, so any
 * visitor can claim one.
 */
export function isAnonymousPublicViewerEmail(
  email: string | null | undefined,
): boolean {
  if (!email) return false;
  return /^(public-[0-9a-f-]{36}@agent-native\.local|guest-[0-9a-f-]{36}@agent-native\.guest)$/.test(
    email.trim().toLowerCase(),
  );
}
