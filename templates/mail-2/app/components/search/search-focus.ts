export function shouldAutoFocusSearchField(queryText: string): boolean {
  return queryText.trim().length === 0;
}
