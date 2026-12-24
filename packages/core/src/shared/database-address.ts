export function isPgliteUrl(url: string): boolean {
  return url.toLowerCase().startsWith("pglite:");
}

/**
 * Whether the server can open this database address. The server skips a value
 * that fails here and tries the next variable, so build checks use the same test.
 */
export function isUsableDatabaseUrl(value: string): boolean {
  if (isPgliteUrl(value)) return true;
  if (!/^postgres(?:ql)?:\/\//i.test(value)) return false;
  return URL.canParse(value) && Boolean(new URL(value).hostname);
}
