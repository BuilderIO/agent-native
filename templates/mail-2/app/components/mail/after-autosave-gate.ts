export type SendGate = "queue" | "refuse" | "proceed";

export type AfterAutosaveAction = { current: (() => void) | null };

export function deferAfterAutosave(
  afterAutosaveRef: AfterAutosaveAction,
  action: () => void,
): boolean {
  if (afterAutosaveRef.current) return false;
  afterAutosaveRef.current = action;
  return true;
}

// `autosaving` must be read from a ref set in the same tick the save starts:
// the matching React state lags a render behind, and a send pressed in that gap
// would otherwise hit the "provider write in flight" refusal and vanish.
export function sendGate(state: {
  autosaving: boolean;
  sending: boolean;
  saving: boolean;
  pendingSend: boolean;
}): SendGate {
  if (state.sending || state.pendingSend) return "refuse";
  if (state.autosaving || state.saving) return "queue";
  return "proceed";
}

export function discardGate(
  pendingDiscard: boolean,
  state: Parameters<typeof sendGate>[0],
): SendGate {
  if (pendingDiscard) return "refuse";
  return sendGate(state);
}
