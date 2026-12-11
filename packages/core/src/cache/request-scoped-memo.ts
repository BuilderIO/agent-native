import { requestScopedMap } from "./request-scoped-map.js";

export interface RequestScopedMemo {
  read<T>(key: string, load: () => Promise<T>): Promise<T>;
  forget(): void;
  invalidatedBy<A extends unknown[], R>(
    write: (...args: A) => Promise<R>,
  ): (...args: A) => Promise<R>;
}

export function requestScopedMemo(): RequestScopedMemo {
  const requestMap = requestScopedMap<Promise<unknown>>();
  const forget = () => requestMap()?.clear();
  return {
    async read<T>(key: string, load: () => Promise<T>): Promise<T> {
      const map = requestMap();
      if (!map) return load();
      let pending = map.get(key) as Promise<T> | undefined;
      if (!pending) {
        const loading = load();
        pending = loading;
        map.set(key, loading);
        loading.catch(() => {
          if (map.get(key) === loading) map.delete(key);
        });
      }
      return structuredClone(await pending);
    },
    forget,
    invalidatedBy(write) {
      return async (...args) => {
        try {
          return await write(...args);
        } finally {
          forget();
        }
      };
    },
  };
}
