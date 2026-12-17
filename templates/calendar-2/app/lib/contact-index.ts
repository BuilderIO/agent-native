export interface IndexedContact {
  email: string;
  displayName?: string;
}

const DEFAULT_LIMIT = 5;
const TOKEN_SPLIT = /[^\p{L}\p{N}\p{M}]+/u;
const COMBINING_MARKS = /\p{M}/gu;

function fold(value: string): string {
  return value.normalize("NFKD").replace(COMBINING_MARKS, "").toLowerCase();
}

function tokens(value: string): string[] {
  return value.normalize("NFC").split(TOKEN_SPLIT).map(fold).filter(Boolean);
}

export class ContactIndex {
  private readonly entries: IndexedContact[] = [];
  private readonly byEmail = new Map<string, number>();
  private readonly tokensById: string[][] = [];

  add(contact: IndexedContact): void {
    const email = contact.email.trim();
    if (!email.includes("@")) return;
    const key = email.toLowerCase();
    const name = contact.displayName?.trim();
    const existing = this.byEmail.get(key);
    if (existing !== undefined) {
      const entry = this.entries[existing];
      if (entry && !entry.displayName && name) {
        entry.displayName = name;
        this.tokensById[existing] = searchTokens(entry);
      }
      return;
    }
    const entry: IndexedContact = {
      email,
      ...(name ? { displayName: name } : {}),
    };
    const id = this.entries.push(entry) - 1;
    this.byEmail.set(key, id);
    this.tokensById[id] = searchTokens(entry);
  }

  addAll(contacts: Iterable<IndexedContact>): void {
    for (const contact of contacts) this.add(contact);
  }

  get size(): number {
    return this.entries.length;
  }

  search(query: string, limit = DEFAULT_LIMIT): IndexedContact[] {
    const words = tokens(query);
    if (!words.length) return [];
    const ids = this.entries.flatMap((_, id) => {
      const own = this.tokensById[id] ?? [];
      return words.every((word) => own.some((token) => token.startsWith(word)))
        ? [id]
        : [];
    });
    const first = words[0] ?? "";
    const rank = (id: number): number => {
      const entry = this.entries[id];
      if (!entry) return 5;
      const email = fold(entry.email);
      if (email === fold(query.trim())) return 0;
      const name = tokens(entry.displayName ?? "");
      if (name[0]?.startsWith(first)) return 1;
      if (name.some((token) => token.startsWith(first))) return 2;
      if (email.startsWith(first)) return 3;
      return 4;
    };
    return ids
      .sort((left, right) => rank(left) - rank(right) || left - right)
      .slice(0, Math.max(0, limit))
      .flatMap((id) => {
        const entry = this.entries[id];
        return entry ? [{ ...entry }] : [];
      });
  }
}

function searchTokens(contact: IndexedContact): string[] {
  return [...tokens(contact.displayName ?? ""), ...tokens(contact.email)];
}

export function buildContactIndex(
  ...sources: ReadonlyArray<Iterable<IndexedContact>>
): ContactIndex {
  const index = new ContactIndex();
  for (const source of sources) index.addAll(source);
  return index;
}
