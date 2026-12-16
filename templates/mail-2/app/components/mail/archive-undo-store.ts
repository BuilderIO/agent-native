import { useMemo, useSyncExternalStore } from "react";
import type { Dispatch, SetStateAction } from "react";

import type { WorkspaceArchiveUndo } from "./use-workspace-bulk-actions";

export type ArchiveUndoState = {
  offer: WorkspaceArchiveUndo | null;
  error: string;
};

export type ArchiveUndoStore = {
  getState: () => ArchiveUndoState;
  subscribe: (listener: () => void) => () => void;
  setOffer: Dispatch<SetStateAction<WorkspaceArchiveUndo | null>>;
  setError: Dispatch<SetStateAction<string>>;
};

export function createArchiveUndoStore(): ArchiveUndoStore {
  let state: ArchiveUndoState = { offer: null, error: "" };
  const listeners = new Set<() => void>();
  const update = (next: ArchiveUndoState) => {
    if (next.offer === state.offer && next.error === state.error) return;
    state = next;
    for (const listener of [...listeners]) listener();
  };
  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setOffer: (next) =>
      update({
        ...state,
        offer: typeof next === "function" ? next(state.offer) : next,
      }),
    setError: (next) =>
      update({
        ...state,
        error: typeof next === "function" ? next(state.error) : next,
      }),
  };
}

export function useArchiveUndoStore(): ArchiveUndoStore {
  return useMemo(createArchiveUndoStore, []);
}

export function useArchiveUndoState(store: ArchiveUndoStore): ArchiveUndoState {
  return useSyncExternalStore(store.subscribe, store.getState, store.getState);
}
