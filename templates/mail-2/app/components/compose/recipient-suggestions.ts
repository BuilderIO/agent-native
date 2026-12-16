import { matchesRecipientQuery } from "../../../shared/recipient-suggestions";
import type { ComposeRecipientSuggestion } from "./RecipientAutocomplete";

export {
  MAX_RECIPIENT_SUGGESTIONS,
  deriveRecipientSuggestions,
} from "../../../shared/recipient-suggestions";

/** Below this many local matches the server's cached contacts are asked too. */
export const LOCAL_MATCH_SUFFICIENT = 5;
export const MAX_REMOTE_RECIPIENT_QUERY_LENGTH = 200;

export function countLocalMatches(
  suggestions: readonly ComposeRecipientSuggestion[],
  query: string,
): number {
  return suggestions.filter((suggestion) =>
    matchesRecipientQuery(suggestion, query),
  ).length;
}

export function shouldQueryRemoteContacts(
  query: string,
  localSuggestions: readonly ComposeRecipientSuggestion[],
): boolean {
  const trimmed = query.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > MAX_REMOTE_RECIPIENT_QUERY_LENGTH
  )
    return false;
  return countLocalMatches(localSuggestions, trimmed) < LOCAL_MATCH_SUFFICIENT;
}

/** Local suggestions stay first and instant; server ones fill in behind them. */
export function mergeRecipientSuggestions(
  local: readonly ComposeRecipientSuggestion[],
  remote: readonly ComposeRecipientSuggestion[],
  ownAddresses: readonly string[],
): ComposeRecipientSuggestion[] {
  const own = new Set(ownAddresses.map((email) => email.trim().toLowerCase()));
  const merged = new Map<string, ComposeRecipientSuggestion>();
  for (const suggestion of [...local, ...remote]) {
    const key = suggestion.email.trim().toLowerCase();
    if (!key || own.has(key)) continue;
    const existing = merged.get(key);
    if (!existing) merged.set(key, suggestion);
    else if (!existing.name && suggestion.name)
      merged.set(key, { ...existing, name: suggestion.name });
  }
  return [...merged.values()];
}
