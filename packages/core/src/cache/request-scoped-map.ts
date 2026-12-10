import { getRequestContext } from "../server/request-context.js";

/**
 * A map that lives for one request: keyed on the active `RequestContext`
 * through a `WeakMap`, so it is freed with the request and no answer outlives
 * it. The returned function gives this request's map, or `null` outside a
 * request. Use it to collapse repeated reads within one request; for an answer
 * every request re-reads, use `defineCache`.
 */
export function requestScopedMap<V>(): () => Map<string, V> | null {
  const byRequest = new WeakMap<object, Map<string, V>>();
  return () => {
    const ctx = getRequestContext();
    if (!ctx || typeof ctx !== "object") return null;
    let map = byRequest.get(ctx);
    if (!map) {
      map = new Map();
      byRequest.set(ctx, map);
    }
    return map;
  };
}
