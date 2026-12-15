export interface LatestWinsQueue<K, V> {
  push: (key: K, value: V) => void;
  settled: (key: K) => Promise<void>;
  pending: (key: K) => boolean;
}

interface Lane<V> {
  running: Promise<void>;
  next: { value: V } | null;
}

export function createLatestWinsQueue<K, V>(
  send: (key: K, value: V) => Promise<void>,
  onError: (key: K, value: V, error: unknown) => void,
): LatestWinsQueue<K, V> {
  const lanes = new Map<K, Lane<V>>();

  function run(key: K, value: V): Promise<void> {
    return send(key, value).then(
      () => undefined,
      (error: unknown) => onError(key, value, error),
    );
  }

  function drain(key: K, lane: Lane<V>): Promise<void> {
    const queued = lane.next;
    if (!queued) {
      lanes.delete(key);
      return Promise.resolve();
    }
    lane.next = null;
    return run(key, queued.value).then(() => drain(key, lane));
  }

  return {
    push(key, value) {
      const lane = lanes.get(key);
      if (lane) {
        lane.next = { value };
        return;
      }
      const started: Lane<V> = { running: Promise.resolve(), next: null };
      lanes.set(key, started);
      started.running = run(key, value).then(() => drain(key, started));
    },
    settled(key) {
      return lanes.get(key)?.running ?? Promise.resolve();
    },
    pending(key) {
      return lanes.has(key);
    },
  };
}
