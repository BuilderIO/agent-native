/** A join cannot inherit a source's password, expiration or access list. */
export function needsPrivateStitch(
  sources: readonly {
    visibility?: string | null;
    password?: string | null;
    hasPassword?: boolean;
    expiresAt?: string | null;
  }[],
) {
  return sources.some(
    (source) =>
      source.visibility !== "public" ||
      source.password ||
      source.hasPassword ||
      source.expiresAt,
  );
}
