import { createHash } from "node:crypto";

import { getAppConfig } from "../app-config/index.js";
import { captureError } from "../server/capture-error.js";
import { createMemoryCacheDriver } from "./memory-driver.js";
import { createPostgresCacheDriver } from "./postgres-driver.js";
import type { CacheDriver, MaybePromise } from "./types.js";

export interface CacheOptions {
  /** Key namespace, unique per cache; also tags reported driver failures. */
  name: string;
  ttlMs: number;
  /** Bound on this process's entries; the oldest-written is evicted first. */
  maxEntries: number;
  /**
   * Store entries in the configured `cache.driver`, or the app's database when
   * none is configured, so every instance shares them. Values must survive a JSON round trip, keys are hashed before they
   * reach the driver, and an ownable value's key must carry its owner's scope.
   * Never set it for secrets or credentials.
   */
  shared?: boolean;
}

export interface Cache<V> {
  get(key: string): Promise<V | undefined>;
  /**
   * With `generation` from before the load, a value read before a `delete` or
   * `clear` on this instance is dropped instead of re-cached.
   */
  set(key: string, value: V, options?: { generation?: number }): Promise<void>;
  /**
   * Hit, or `load`. A rejected load is never cached, and neither is a value
   * `cacheIf` declines. `shareInFlight` makes concurrent callers for the key
   * wait on one load, which then runs in the first caller's request context:
   * set it only for a load that reads nothing from that context.
   */
  getOrLoad(
    key: string,
    load: () => Promise<V>,
    options?: { cacheIf?: (value: V) => boolean; shareInFlight?: boolean },
  ): Promise<V>;
  /** Takes effect on this instance before it returns; the promise covers the driver. */
  delete(key: string): Promise<void>;
  /** Takes effect on this instance before it returns; the promise covers the driver. */
  clear(): Promise<void>;
  /** Advances on every `delete` and `clear` on this instance. */
  readonly generation: number;
}

/**
 * Process-scoped cache with a TTL, for an answer every request re-reads and
 * that may be stale for up to `ttlMs`. Wire `delete` or `clear` into every
 * write that changes the answer; the TTL is a backstop. Cache only successful
 * reads: a cached "could not read" is indistinguishable from "absent" to every
 * later caller. For repeats within one request, use `requestScopedMap`.
 */
export function defineCache<V>(options: CacheOptions): Cache<V> {
  const { name, ttlMs, maxEntries, shared = false } = options;
  if (!(ttlMs > 0)) {
    throw new Error(
      `defineCache(${name}): ttlMs must be positive, got ${ttlMs}`,
    );
  }
  const local = createMemoryCacheDriver({ maxEntries });
  const inFlight = new Map<string, Promise<V>>();
  let generation = 0;

  const target = (key: string): { driver: CacheDriver; key: string } => {
    if (!shared) return { driver: local, key };
    return {
      driver: getAppConfig().cache.driver ?? databaseDriver(),
      key: createHash("sha256").update(key).digest("base64url"),
    };
  };

  const invalidated = () => {
    generation += 1;
  };

  const read = (key: string): MaybePromise<V | undefined> => {
    const { driver, key: storedKey } = target(key);
    const miss = (error: unknown) => {
      reportDriverFailure(name, driver.id, "get", error);
      return undefined;
    };
    try {
      const result = driver.get(name, storedKey);
      return isPromiseLike(result)
        ? Promise.resolve(result).then((value) => value as V | undefined, miss)
        : (result as V | undefined);
    } catch (error) {
      return miss(error);
    }
  };

  const set = async (
    key: string,
    value: V,
    setOptions?: { generation?: number },
  ): Promise<void> => {
    if (value === undefined) {
      throw new TypeError(`defineCache(${name}): cannot store undefined`);
    }
    if (
      setOptions?.generation !== undefined &&
      setOptions.generation !== generation
    ) {
      return;
    }
    const { driver, key: storedKey } = target(key);
    try {
      await driver.set(name, storedKey, value, ttlMs);
    } catch (error) {
      reportDriverFailure(name, driver.id, "set", error);
    }
  };

  return {
    get: async (key) => read(key),
    set,
    getOrLoad(key, load, loadOptions) {
      const share = loadOptions?.shareInFlight === true;
      const pending = share ? inFlight.get(key) : undefined;
      if (pending) return pending;
      const startedAt = generation;
      const loadAndStore = async (): Promise<V> => {
        const value = await load();
        if (value !== undefined && (loadOptions?.cacheIf?.(value) ?? true)) {
          await set(key, value, { generation: startedAt });
        }
        return value;
      };
      const hit = read(key);
      const loaded = isPromiseLike(hit)
        ? Promise.resolve(hit).then((value) =>
            value !== undefined ? value : loadAndStore(),
          )
        : hit !== undefined
          ? Promise.resolve(hit)
          : loadAndStore();
      if (!share) return loaded;
      const tracked = loaded.finally(() => {
        if (inFlight.get(key) === tracked) inFlight.delete(key);
      });
      inFlight.set(key, tracked);
      return tracked;
    },
    async delete(key) {
      invalidated();
      inFlight.delete(key);
      const { driver, key: storedKey } = target(key);
      await driver.delete(name, storedKey);
    },
    async clear() {
      invalidated();
      inFlight.clear();
      await target("").driver.clear(name);
    },
    get generation() {
      return generation;
    },
  };
}

let defaultSharedDriver: CacheDriver | undefined;
function databaseDriver(): CacheDriver {
  defaultSharedDriver ??= createPostgresCacheDriver();
  return defaultSharedDriver;
}

function isPromiseLike<T>(value: MaybePromise<T>): value is Promise<T> {
  return typeof (value as { then?: unknown } | null)?.then === "function";
}

function reportDriverFailure(
  name: string,
  driver: string,
  operation: "get" | "set",
  error: unknown,
): void {
  console.error(`[cache] ${driver} ${operation} failed for ${name}:`, error);
  captureError(error, {
    tags: { cache: name, cacheDriver: driver, operation },
  });
}
