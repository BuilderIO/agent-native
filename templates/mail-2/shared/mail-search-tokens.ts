import { stemmer } from "stemmer";

const STEM_CACHE_LIMIT = 20_000;
const STEM_TOKEN_CACHE_LIMIT = 20_000;
const stemCache = new Map<string, string>();
const stemmedTokenCache = new Map<string, string[]>();

function stem(token: string) {
  const cached = stemCache.get(token);
  if (cached !== undefined) return cached;
  const stemmed = stemmer(token);
  if (stemCache.size >= STEM_CACHE_LIMIT) stemCache.clear();
  stemCache.set(token, stemmed);
  return stemmed;
}

export function stemmedTokens(value: string): string[] {
  const cached = stemmedTokenCache.get(value);
  if (cached) return cached;
  const folded = value
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLocaleLowerCase();
  const tokens = (folded.match(/[\p{L}\p{N}]+/gu) ?? []).map(stem);
  if (stemmedTokenCache.size >= STEM_TOKEN_CACHE_LIMIT)
    stemmedTokenCache.clear();
  stemmedTokenCache.set(value, tokens);
  return tokens;
}

export function containsTokenSequence(
  candidate: readonly string[],
  term: readonly string[],
) {
  for (let start = 0; start + term.length <= candidate.length; start += 1) {
    if (term.every((token, offset) => candidate[start + offset] === token)) {
      return true;
    }
  }
  return false;
}

const WORD_CHARACTER = /[\p{L}\p{N}]/u;

export function includesWordBounded(candidate: string, value: string) {
  if (!value) return candidate.includes(value);
  for (
    let start = candidate.indexOf(value);
    start !== -1;
    start = candidate.indexOf(value, start + 1)
  ) {
    const end = start + value.length;
    const before = candidate[start - 1];
    const after = candidate[end];
    const startsWord =
      !WORD_CHARACTER.test(value[0] ?? "") ||
      before === undefined ||
      !WORD_CHARACTER.test(before);
    const endsWord =
      !WORD_CHARACTER.test(value[value.length - 1] ?? "") ||
      after === undefined ||
      !WORD_CHARACTER.test(after);
    if (startsWord && endsWord) return true;
  }
  return false;
}
