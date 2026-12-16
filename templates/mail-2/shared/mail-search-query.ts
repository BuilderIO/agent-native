/**
 * Removes only the legacy `?q=` search text so legacy links cannot leave query
 * text in the address bar. Committed searches are addressable in the canonical
 * `/search/<encoded query>` path and are deliberately not stripped.
 */
export function stripMailSearchQueryFromPath(path: string): string {
  const hashIndex = path.indexOf("#");
  const route = hashIndex === -1 ? path : path.slice(0, hashIndex);
  const hash = hashIndex === -1 ? "" : path.slice(hashIndex);
  const queryIndex = route.indexOf("?");
  if (queryIndex === -1) return path;

  const params = new URLSearchParams(route.slice(queryIndex + 1));
  params.delete("q");
  const search = params.toString();
  return `${route.slice(0, queryIndex)}${search ? `?${search}` : ""}${hash}`;
}
