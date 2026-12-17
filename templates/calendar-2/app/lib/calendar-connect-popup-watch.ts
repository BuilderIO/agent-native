export type ConnectPopupHandle = { closed?: boolean };

export function watchConnectPopupLifetime(input: {
  popup: ConnectPopupHandle;
  teardown: () => void;
  onAbandoned: () => void;
  pollMs?: number;
  graceMs?: number;
  isCurrent?: () => boolean;
}): () => void {
  const pollMs = input.pollMs ?? 500;
  const graceMs = input.graceMs ?? 3000;
  let graceTimer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  const stop = () => {
    stopped = true;
    clearInterval(poll);
    if (graceTimer) clearTimeout(graceTimer);
  };
  const poll = setInterval(() => {
    if (stopped || !input.popup.closed || graceTimer) return;
    clearInterval(poll);
    graceTimer = setTimeout(() => {
      if (stopped) return;
      stopped = true;
      if (input.isCurrent && !input.isCurrent()) return;
      input.teardown();
      input.onAbandoned();
    }, graceMs);
  }, pollMs);
  return stop;
}
