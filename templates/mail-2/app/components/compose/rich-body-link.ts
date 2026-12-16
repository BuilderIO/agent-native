const HOST_WITH_PORT = /^[^\s:/@]+:\d+(?:[/?#]|$)/;
const EXPLICIT_SCHEME = /^[a-z][a-z\d+.-]*:/i;

export function normalizeLinkHref(input: string): string {
  const href = input.trim();
  if (!href) return "";
  return EXPLICIT_SCHEME.test(href) && !HOST_WITH_PORT.test(href)
    ? href
    : `http://${href}`;
}
