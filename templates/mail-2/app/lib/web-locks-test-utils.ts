type LockGrant<T> = (lock: { name: string } | null) => Promise<T> | T;
type LockOptions = { ifAvailable?: boolean; signal?: AbortSignal };

/**
 * Exclusive Web Locks for Node specs. A request without ifAvailable waits in
 * a FIFO queue until the holder releases or its signal aborts, as browsers do;
 * granting null to a waiting request would hide multi-tab leadership bugs.
 */
export function createWebLocksFake() {
  const held = new Set<string>();
  const queues = new Map<string, Array<() => void>>();
  const run = async <T>(name: string, grant: LockGrant<T>): Promise<T> => {
    held.add(name);
    try {
      return await grant({ name });
    } finally {
      held.delete(name);
      queues.get(name)?.shift()?.();
    }
  };
  const request = <T>(
    name: string,
    optionsOrGrant: LockOptions | LockGrant<T>,
    maybeGrant?: LockGrant<T>,
  ): Promise<T> => {
    const grant =
      typeof optionsOrGrant === "function" ? optionsOrGrant : maybeGrant;
    const options = typeof optionsOrGrant === "function" ? {} : optionsOrGrant;
    if (!grant) throw new Error("A Web Lock request needs a grant callback.");
    if (!held.has(name)) return run(name, grant);
    if (options.ifAvailable) return Promise.resolve(grant(null));
    return new Promise<T>((resolve, reject) => {
      const queue = queues.get(name) ?? [];
      queues.set(name, queue);
      const start = () => {
        options.signal?.removeEventListener("abort", abort);
        run(name, grant).then(resolve, reject);
      };
      const abort = () => {
        const index = queue.indexOf(start);
        if (index !== -1) queue.splice(index, 1);
        reject(new DOMException("The lock request was aborted.", "AbortError"));
      };
      if (options.signal?.aborted) return abort();
      options.signal?.addEventListener("abort", abort, { once: true });
      queue.push(start);
    });
  };
  /** Holds a lock as another tab would, until the returned release runs. */
  const holdElsewhere = (name: string): (() => void) => {
    let release!: () => void;
    void request(name, () => new Promise<void>((done) => (release = done)));
    return () => release();
  };
  return {
    request,
    holdElsewhere,
    waiting: (name: string) => queues.get(name)?.length ?? 0,
  };
}
