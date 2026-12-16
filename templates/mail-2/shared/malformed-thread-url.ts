export function isMalformedThreadUrl(pathname: string): boolean {
  return /^\/thread\/[^/]*%(?![\da-f]{2})/i.test(pathname);
}

export function escapeMalformedThreadUrl(pathname: string): string {
  return pathname.replace(/%(?![\da-f]{2})/gi, "%25");
}
