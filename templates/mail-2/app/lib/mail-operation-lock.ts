const fallbackTails = new Map<string, Promise<void>>();

export function withMailOperationLock<T>(
  kind: "stage" | "submit",
  signature: string,
  task: () => Promise<T>,
): Promise<T> {
  const key = `mail-2-operation:${JSON.stringify([kind, signature])}`;
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  if (typeof locks?.request === "function") {
    return locks.request(key, { mode: "exclusive" }, () => task());
  }

  // Without Web Locks, this queue coordinates only callers in the same realm.
  const previous = fallbackTails.get(key) ?? Promise.resolve();
  const result = previous.then(task, task);
  const tail = result.then(
    () => undefined,
    () => undefined,
  );
  fallbackTails.set(key, tail);
  void tail.then(() => {
    if (fallbackTails.get(key) === tail) fallbackTails.delete(key);
  });
  return result;
}
