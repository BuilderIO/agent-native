// Anchored (`^`) expectations are regexes over route path + query; anything
// else keeps the substring semantics against the full URL.
export function qaUrlMatches(url: URL, expected: string): boolean {
  if (expected.startsWith("^"))
    return new RegExp(expected).test(url.pathname + url.search);
  return url.href.includes(expected);
}
