export type MaybePromise<T> = T | Promise<T>;

/**
 * Storage behind `defineCache`. A driver may answer synchronously (the memory
 * driver does) or with a promise (a network store such as Redis or Valkey);
 * callers of `defineCache` always await, so a driver can be swapped without
 * touching a call site.
 *
 * `undefined` from `get` means a miss, so no stored value is ever `undefined`.
 * Throw on failure: `defineCache` reports a failed read and serves it as a
 * miss, and rethrows a failed `delete` or `clear` so an invalidation that did
 * not land is never mistaken for one that did.
 */
export interface CacheDriver {
  readonly id: string;
  get(namespace: string, key: string): MaybePromise<unknown>;
  set(
    namespace: string,
    key: string,
    value: unknown,
    ttlMs: number,
  ): MaybePromise<void>;
  delete(namespace: string, key: string): MaybePromise<void>;
  clear(namespace: string): MaybePromise<void>;
}

/** A driver that answers every call synchronously, such as the memory driver. */
export interface SyncCacheDriver extends CacheDriver {
  get(namespace: string, key: string): unknown;
  set(namespace: string, key: string, value: unknown, ttlMs: number): void;
  delete(namespace: string, key: string): void;
  clear(namespace: string): void;
}
