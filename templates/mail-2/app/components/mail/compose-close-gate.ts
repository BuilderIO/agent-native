export function createComposeCloseGate() {
  const active = new Set<Promise<void>>();
  let pending: Promise<void> | null = null;
  return {
    track(closing: Promise<unknown>) {
      const tracked: Promise<void> = closing.then(
        () => {},
        () => {},
      );
      active.add(tracked);
      void tracked.then(() => {
        active.delete(tracked);
      });
      const all = Promise.all([...active]).then(() => {
        if (pending === all) pending = null;
      });
      pending = all;
    },
    afterClose(run: () => void): boolean {
      if (!pending) return false;
      void pending.then(run);
      return true;
    },
    deferOpen<A>(latest: () => (arg: A) => void): (arg: A) => void {
      return (arg) => {
        if (pending) void pending.then(() => latest()(arg));
        else latest()(arg);
      };
    },
  };
}
