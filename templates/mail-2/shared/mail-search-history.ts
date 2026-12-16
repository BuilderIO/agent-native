export function mailSearchHistoryKey(accountScope: string): string {
  const bytes = new TextEncoder().encode(accountScope.toLowerCase());
  const encoded = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return `mail-search-history:${encoded}`;
}
