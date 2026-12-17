import { useCallback, useEffect, useRef, useState } from "react";

import {
  createInitialEditorCommitState,
  editorCommitReducer,
  type EditorCommitEvent,
  type EditorCommitState,
} from "./editor-commit-state";

export {
  canScheduleEditorAutosave,
  canStartEditorCommit,
  createInitialEditorCommitState,
  editorCommitReducer,
  getEditorCommitFailure,
  INITIAL_EDITOR_COMMIT_STATE,
  isEditorCommitDirty,
  isEditorCommitSaving,
  type EditorCommitEvent,
  type EditorCommitIntent,
  type EditorCommitState,
} from "./editor-commit-state";

export const DEFAULT_AUTOSAVE_DELAY_MS = 450;

export type EditorCommitMachine = {
  state: EditorCommitState;
  stateRef: { readonly current: EditorCommitState };
  dispatch: (event: EditorCommitEvent) => EditorCommitState;
};

export function useEventEditorCommitState(): EditorCommitMachine {
  const [state, setState] = useState<EditorCommitState>(
    createInitialEditorCommitState,
  );
  const stateRef = useRef<EditorCommitState>(state);

  const dispatch = useCallback(
    (event: EditorCommitEvent): EditorCommitState => {
      const previous = stateRef.current;
      const next = editorCommitReducer(previous, event);
      if (next === previous) return previous;
      stateRef.current = next;
      setState(next);
      return next;
    },
    [],
  );

  return { state, stateRef, dispatch };
}

export type EventEditorAutosaveOptions = {
  commit: EditorCommitMachine;
  enabled: boolean;
  readOnly: boolean;
  externalSaving: boolean;
  lastActivityAt?: (() => number) | undefined;
  delayMs?: number;
  onAutosave: (revision: number) => Promise<boolean>;
};

export type EventEditorAutosaveController = {
  suppressAutosave: () => void;
};

export function useEventEditorAutosave({
  commit,
  enabled,
  readOnly,
  externalSaving,
  lastActivityAt,
  delayMs = DEFAULT_AUTOSAVE_DELAY_MS,
  onAutosave,
}: EventEditorAutosaveOptions): EventEditorAutosaveController {
  const { state, stateRef, dispatch } = commit;
  const [autosaveInFlight, setAutosaveInFlight] = useState(false);
  const onAutosaveRef = useRef(onAutosave);
  const externalSavingRef = useRef(externalSaving);
  const lastActivityAtRef = useRef(lastActivityAt);
  const autosaveInFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const timeoutRef = useRef<number | null>(null);
  const suppressedRevisionRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    onAutosaveRef.current = onAutosave;
    externalSavingRef.current = externalSaving;
    lastActivityAtRef.current = lastActivityAt;
  }, [onAutosave, externalSaving, lastActivityAt]);

  const clearScheduledTimer = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const suppressAutosave = useCallback(() => {
    const current = stateRef.current;
    suppressedRevisionRef.current = current.revision;
    clearScheduledTimer();
    if (current.kind === "autosave-scheduled") {
      dispatch({ type: "CANCEL_AUTOSAVE", revision: current.revision });
    }
  }, [clearScheduledTimer, dispatch, stateRef]);

  const autosaveCandidate =
    state.kind === "dirty" || state.kind === "autosave-scheduled";

  useEffect(() => {
    const current = stateRef.current;
    if (current.kind === "clean") {
      suppressedRevisionRef.current = null;
    }
    if (
      !enabled ||
      readOnly ||
      externalSaving ||
      autosaveInFlight ||
      !autosaveCandidate ||
      suppressedRevisionRef.current === current.revision
    ) {
      clearScheduledTimer();
      if (!autosaveInFlight && current.kind === "autosave-scheduled") {
        dispatch({ type: "CANCEL_AUTOSAVE", revision: current.revision });
      }
      return;
    }

    const revision = current.revision;
    let scheduled = current;
    if (scheduled.kind === "dirty") {
      scheduled = dispatch({
        type: "SCHEDULE_AUTOSAVE",
        revision,
        dueAt: Date.now() + delayMs,
      });
    }
    if (
      scheduled.kind !== "autosave-scheduled" ||
      scheduled.revision !== revision
    ) {
      return;
    }

    const remainingMs = Math.max(0, scheduled.dueAt - Date.now());
    clearScheduledTimer();
    const runAutosave = (flush: boolean) => {
      timeoutRef.current = null;
      const latest = stateRef.current;
      if (
        externalSavingRef.current ||
        autosaveInFlightRef.current ||
        suppressedRevisionRef.current === revision ||
        latest.kind !== "autosave-scheduled" ||
        latest.revision !== revision
      ) {
        return;
      }
      if (
        !flush &&
        Date.now() - (lastActivityAtRef.current?.() ?? 0) < delayMs
      ) {
        timeoutRef.current = window.setTimeout(
          () => runAutosave(false),
          delayMs,
        );
        return;
      }
      autosaveInFlightRef.current = true;
      setAutosaveInFlight(true);
      void new Promise<boolean>((resolve) =>
        resolve(onAutosaveRef.current(revision)),
      )
        .catch((cause: unknown) => {
          dispatch({ type: "SAVE_FAILED", revision, cause });
          console.error("Calendar event editor autosave failed", cause);
        })
        .finally(() => {
          autosaveInFlightRef.current = false;
          if (mountedRef.current) {
            setAutosaveInFlight(false);
          }
        });
    };
    if (delayMs === 0) runAutosave(false);
    else {
      timeoutRef.current = window.setTimeout(
        () => runAutosave(false),
        remainingMs,
      );
    }

    const flushBeforeUnload = () => {
      clearScheduledTimer();
      runAutosave(true);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flushBeforeUnload();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", flushBeforeUnload);

    return () => {
      clearScheduledTimer();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", flushBeforeUnload);
    };
  }, [
    autosaveCandidate,
    autosaveInFlight,
    clearScheduledTimer,
    delayMs,
    dispatch,
    enabled,
    externalSaving,
    readOnly,
    state.kind,
    state.revision,
    stateRef,
  ]);

  return { suppressAutosave };
}
