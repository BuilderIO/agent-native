export function qaUrlMatchesPattern(
  url: URL,
  app: string,
  pattern: string | RegExp,
): boolean {
  if (typeof pattern === "string" && !pattern.startsWith("^"))
    return url.href.includes(pattern);

  const appPath = `/${app}`;
  const path =
    url.pathname === appPath
      ? "/"
      : url.pathname.startsWith(`${appPath}/`)
        ? url.pathname.slice(appPath.length)
        : null;
  if (path === null) return false;

  const regex = typeof pattern === "string" ? new RegExp(pattern) : pattern;
  return regex.test(`${path}${url.search}`);
}
