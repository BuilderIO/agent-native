export function qaUrlMatchesPattern(
  url: URL,
  appBase: string,
  pattern: string,
): boolean {
  if (!pattern.startsWith("^")) return url.href.includes(pattern);

  const base = new URL(appBase);
  const basePath = base.pathname.replace(/\/$/, "");
  if (
    url.origin !== base.origin ||
    (url.pathname !== basePath && !url.pathname.startsWith(`${basePath}/`))
  ) {
    return false;
  }

  const path = url.pathname.slice(basePath.length) || "/";
  return new RegExp(pattern).test(`${path}${url.search}${url.hash}`);
}
