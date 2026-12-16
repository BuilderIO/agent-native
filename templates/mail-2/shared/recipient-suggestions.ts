export const MAX_RECIPIENT_SUGGESTIONS = 500;

const DIACRITICS = /\p{Diacritic}/gu;

export function foldRecipientSearch(text: string): string {
  return text.normalize("NFD").replace(DIACRITICS, "").toLowerCase();
}

export interface RecipientSuggestion {
  email: string;
  name?: string;
}

export function matchesRecipientQuery(
  suggestion: RecipientSuggestion,
  query: string,
): boolean {
  const needle = foldRecipientSearch(query.trim());
  if (!needle) return false;
  const email = foldRecipientSearch(suggestion.email.trim());
  const name = foldRecipientSearch(suggestion.name?.trim() ?? "");
  return (
    email.startsWith(needle) ||
    email.slice(email.indexOf("@") + 1).startsWith(needle) ||
    ` ${name}`.includes(` ${needle}`)
  );
}

interface SuggestionSource {
  from: string;
  fromEmail: string;
  senders?: ReadonlyArray<{ name: string; email: string }>;
  toEmails?: readonly string[];
  ccEmails?: readonly string[];
}

/**
 * People already in the loaded conversations, most frequent first and
 * newest first among ties, so the autocomplete works without a contacts
 * service. The viewer's own addresses are left out.
 */
export function deriveRecipientSuggestions(
  items: readonly SuggestionSource[] | undefined,
  ownAddresses: readonly string[],
): RecipientSuggestion[] {
  if (!items?.length) return [];
  const own = new Set(ownAddresses.map((email) => email.trim().toLowerCase()));
  const seen = new Map<
    string,
    { name?: string; count: number; first: number }
  >();
  let order = 0;
  const note = (email: string | undefined, name: string | undefined) => {
    const key = email?.trim().toLowerCase();
    if (!key || !key.includes("@") || own.has(key)) return;
    const cleanName = name?.trim();
    const entry = seen.get(key);
    if (entry) {
      entry.count += 1;
      if (!entry.name && cleanName && cleanName.toLowerCase() !== key)
        entry.name = cleanName;
      return;
    }
    seen.set(key, {
      count: 1,
      first: order++,
      ...(cleanName && cleanName.toLowerCase() !== key
        ? { name: cleanName }
        : {}),
    });
  };
  for (const item of items) {
    if (item.senders?.length)
      for (const sender of item.senders) note(sender.email, sender.name);
    else note(item.fromEmail, item.from);
    for (const email of item.toEmails ?? []) note(email, undefined);
    for (const email of item.ccEmails ?? []) note(email, undefined);
  }
  return [...seen.entries()]
    .sort(([, a], [, b]) => b.count - a.count || a.first - b.first)
    .slice(0, MAX_RECIPIENT_SUGGESTIONS)
    .map(([email, { name }]) => ({ email, ...(name ? { name } : {}) }));
}
