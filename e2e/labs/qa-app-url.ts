/** Joins an app base URL with a target path, dropping a duplicated leading `/<app>` segment. */
export function qaAppUrl(appBase: string, app: string, route: string): string {
  const rooted = route.startsWith("/") ? route : `/${route}`;
  const prefix = `/${app}`;
  const rest = rooted.slice(prefix.length);
  const isAppPrefixed =
    rooted.startsWith(prefix) && (rest === "" || /^[/?#]/.test(rest));
  if (!isAppPrefixed) return `${appBase}${rooted}`;
  return `${appBase}${rest.startsWith("/") ? rest : `/${rest}`}`;
}
