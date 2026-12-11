import { requestMemoKey } from "../server/request-memo.js";

/**
 * A map that lives for one request: keyed on `requestMemoKey()` through a
 * `WeakMap`, so nested request contexts share it, it is freed with the
 * request, and no answer outlives it. The returned function gives this
 * request's map, or `null` outside a request. Key each entry on its full
 * identity, never on "the current user". Use it to collapse repeated reads
 * within one request; for an answer every request re-reads, use `defineCache`.
 */
export function requestScopedMap<V>(): () => Map<string, V> | null {
  const byRequest = new WeakMap<object, Map<string, V>>();
  return () => {
    const memoKey = requestMemoKey();
    if (!memoKey) return null;
    let map = byRequest.get(memoKey);
    if (!map) {
      map = new Map();
      byRequest.set(memoKey, map);
    }
    return map;
  };
}
