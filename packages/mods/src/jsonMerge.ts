import { oid, repoName } from "./runtime.ts";

// Semantic three-way merge for translation-style JSON catalogs: nested plain
// objects with string leaves only. Anything else refuses, so the caller keeps
// the manual conflict path instead of guessing.
export interface JsonCatalog {
  [key: string]: string | JsonCatalog;
}

const limit = 2 * 1024 * 1024;
const absent = Symbol("absent");
const conflict = Symbol("conflict");
type Value = string | JsonCatalog | typeof absent;

const isObject = (value: unknown): value is JsonCatalog =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function countKeys(value: string | JsonCatalog): number {
  if (typeof value === "string") return 0;
  return Object.values(value).reduce<number>(
    (sum, child) => sum + 1 + countKeys(child),
    0,
  );
}

function parseCatalog(text: string): JsonCatalog | undefined {
  if (text.length > limit) return undefined;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    if (error instanceof SyntaxError) return undefined;
    throw error;
  }
  if (!isObject(value)) return undefined;
  const walk = (node: unknown): boolean =>
    typeof node === "string" ||
    (isObject(node) && Object.values(node).every(walk));
  if (!walk(value)) return undefined;
  // JSON.parse silently keeps the last duplicate key. Refuse when the text
  // names more keys than the parsed value holds; a refusal is the safe side.
  const named = text.match(/"(?:\\.|[^"\\])+"\s*:/g)?.length ?? 0;
  if (named !== countKeys(value)) return undefined;
  return value;
}

function equal(a: Value, b: Value): boolean {
  if (a === absent || b === absent) return a === b;
  if (typeof a !== typeof b) return false;
  if (typeof a === "string") return a === b;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every(
      (key) =>
        Object.prototype.hasOwnProperty.call(b, key) &&
        equal(a[key] as Value, (b as JsonCatalog)[key] as Value),
    )
  );
}

function mergeValue(
  base: Value,
  ours: Value,
  theirs: Value,
): Value | typeof conflict {
  if (equal(ours, theirs)) return ours;
  if (equal(base, ours)) return theirs;
  if (equal(base, theirs)) return ours;
  if (!isObject(base) || !isObject(ours) || !isObject(theirs)) return conflict;
  const result: JsonCatalog = {};
  // Target key order first, then keys only the mod added, in mod order.
  const keys = [
    ...Object.keys(ours),
    ...Object.keys(theirs).filter(
      (key) => !Object.prototype.hasOwnProperty.call(ours, key),
    ),
  ];
  for (const key of keys) {
    const has = (obj: JsonCatalog) =>
      Object.prototype.hasOwnProperty.call(obj, key);
    const pick = (obj: JsonCatalog): Value =>
      has(obj) ? (obj[key] as Value) : absent;
    const b: Value = pick(base),
      o: Value = pick(ours),
      t: Value = pick(theirs);
    if (b === absent) {
      if (o === absent) result[key] = t as string | JsonCatalog;
      else if (t === absent) result[key] = o as string | JsonCatalog;
      else if (equal(o, t)) result[key] = o as string | JsonCatalog;
      else return conflict;
      continue;
    }
    if (o === absent || t === absent) {
      // One side deleted the key. Keep the deletion only when the other
      // side left the value untouched.
      if (o === absent && equal(t, b)) continue;
      if (t === absent && equal(o, b)) continue;
      return conflict;
    }
    const merged = mergeValue(b, o, t);
    if (merged === conflict || merged === absent) return conflict;
    result[key] = merged;
  }
  return result;
}

function indentOf(text: string): string | undefined {
  return /\n([ \t]+)"/.exec(text)?.[1];
}

export function mergeJson(
  baseText: string,
  oursText: string,
  theirsText: string,
): string | undefined {
  const [base, ours, theirs] = [baseText, oursText, theirsText].map(
    parseCatalog,
  );
  if (!base || !ours || !theirs) return undefined;
  const merged = mergeValue(base, ours, theirs);
  if (merged === conflict || merged === absent || !isObject(merged))
    return undefined;
  return (
    JSON.stringify(merged, null, indentOf(oursText)) +
    (oursText.endsWith("\n") ? "\n" : "")
  );
}

// The only URL a missing-base fetch may use: an https://github.com URL built
// from a bundled-catalog repository that matches the mod's target exactly.
export function fetchUrlForBase(
  apps: { repo: string }[],
  modRepo: string,
  base: string,
): string | undefined {
  if (!oid(base) || !repoName(modRepo)) return undefined;
  const repo = apps.find(
    (app) => app.repo.toLowerCase() === modRepo.toLowerCase(),
  )?.repo;
  if (!repo || !repoName(repo)) return undefined;
  return "https://github.com/" + repo + ".git";
}
