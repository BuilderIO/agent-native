const SUPPORTED_VARIABLES = new Set([
  "first_name",
  "last_name",
  "full_name",
  "sender_first_name",
  "sender_last_name",
  "sender_full_name",
]);

const UPPER_SNAKE_TOKEN = /^[A-Z][A-Z0-9_]*$/;
const BRACED_TOKEN = /\{([A-Za-z][A-Za-z0-9_]*)\}/g;

export function normalizeDraftSnippetText(snippet: string): string {
  return snippet.replace(BRACED_TOKEN, (match, token: string) =>
    UPPER_SNAKE_TOKEN.test(token) ||
    SUPPORTED_VARIABLES.has(token.toLowerCase())
      ? token
      : match,
  );
}
