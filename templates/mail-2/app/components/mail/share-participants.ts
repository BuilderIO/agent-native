const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DOMAIN_PATTERN = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;
const NAME_PATTERN = /^\p{L}[\p{L}'.-]*(?:\s+\p{L}[\p{L}'.-]*)+$/u;

export const MAX_SHARE_PARTICIPANTS = 50;

export function resolveShareParticipants(query: string): string[] {
  const seen = new Set<string>();
  const participants: string[] = [];
  const add = (raw: string): boolean => {
    const value = raw.trim();
    const email = EMAIL_PATTERN.test(value);
    const domain = !email && DOMAIN_PATTERN.test(value);
    const normalized = email || domain ? value.toLowerCase() : value;
    const key = normalized.toLowerCase();
    if (!normalized || seen.has(key)) return false;
    seen.add(key);
    participants.push(normalized);
    return participants.length >= MAX_SHARE_PARTICIPANTS;
  };
  for (const chunk of query.split(/[,;\n]+/)) {
    const token = chunk.trim();
    if (!token) continue;
    const words = token.split(/\s+/);
    if (words.length > 1 && words.every((word) => EMAIL_PATTERN.test(word))) {
      if (words.some((word) => add(word))) break;
      continue;
    }
    if (EMAIL_PATTERN.test(token) || DOMAIN_PATTERN.test(token)) {
      if (add(token)) break;
      continue;
    }
    if (NAME_PATTERN.test(token)) {
      if (add(token)) break;
    }
  }
  return participants;
}
