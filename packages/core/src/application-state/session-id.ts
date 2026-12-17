const SCOPED_SESSION_PREFIX = "scope:v1:";

/**
 * The `application_state` session for an identity inside one organization. A
 * null org is the personal scope. The pair is a JSON tuple, so an org id or
 * identity containing ":" can never merge two distinct pairs, and the result
 * never equals a bare email, which is what unscoped legacy rows hold.
 */
export function scopeAppStateSessionId(
  identity: string,
  orgId: string | null | undefined,
): string {
  return `${SCOPED_SESSION_PREFIX}${encodeURIComponent(
    JSON.stringify([orgId || null, identity]),
  )}`;
}

/** The identity and org behind a scoped session id; null for any other id. */
export function parseScopedAppStateSessionId(
  sessionId: string,
): { identity: string; orgId: string | null } | null {
  if (!sessionId.startsWith(SCOPED_SESSION_PREFIX)) return null;
  try {
    const tuple: unknown = JSON.parse(
      decodeURIComponent(sessionId.slice(SCOPED_SESSION_PREFIX.length)),
    );
    if (!Array.isArray(tuple) || tuple.length !== 2) return null;
    const [orgId, identity] = tuple;
    if (typeof identity !== "string") return null;
    if (orgId !== null && typeof orgId !== "string") return null;
    return { identity, orgId };
  } catch {
    // coercion-ok: malformed or legacy IDs are not scoped session IDs.
    return null;
  }
}
