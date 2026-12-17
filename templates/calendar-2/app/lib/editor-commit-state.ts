export type EditorCommitIntent = "autosave" | "explicit";

export type EditorCommitState =
  | { kind: "clean"; revision: number }
  | { kind: "dirty"; revision: number }
  | { kind: "autosave-scheduled"; revision: number; dueAt: number }
  | { kind: "saving"; revision: number; intent: EditorCommitIntent }
  | {
      kind: "save-failed";
      revision: number;
      intent: EditorCommitIntent;
      cause: unknown;
    }
  | { kind: "saved"; revision: number };

export type EditorCommitEvent =
  | { type: "EDIT" }
  | { type: "SCHEDULE_AUTOSAVE"; revision: number; dueAt: number }
  | { type: "CANCEL_AUTOSAVE"; revision?: number }
  | { type: "AUTOSAVE_DUE"; revision: number }
  | { type: "SAVE_START"; intent: EditorCommitIntent; revision?: number }
  | { type: "SAVE_OK"; revision: number }
  | { type: "SAVE_FAILED"; revision: number; cause: unknown }
  | { type: "RETRY"; intent?: EditorCommitIntent }
  | { type: "RESET" };

export const INITIAL_EDITOR_COMMIT_STATE: EditorCommitState = {
  kind: "clean",
  revision: 0,
};

function assertNever(value: never): never {
  throw new Error(`Unhandled editor commit variant: ${JSON.stringify(value)}`);
}

export function createInitialEditorCommitState(): EditorCommitState {
  return INITIAL_EDITOR_COMMIT_STATE;
}

export function isEditorCommitDirty(state: EditorCommitState): boolean {
  switch (state.kind) {
    case "clean":
    case "saved":
      return false;
    case "dirty":
    case "autosave-scheduled":
    case "saving":
    case "save-failed":
      return true;
    default:
      return assertNever(state);
  }
}

export function isEditorCommitSaving(state: EditorCommitState): boolean {
  switch (state.kind) {
    case "saving":
      return true;
    case "clean":
    case "dirty":
    case "autosave-scheduled":
    case "save-failed":
    case "saved":
      return false;
    default:
      return assertNever(state);
  }
}

export function canScheduleEditorAutosave(state: EditorCommitState): boolean {
  switch (state.kind) {
    case "dirty":
      return true;
    case "clean":
    case "autosave-scheduled":
    case "saving":
    case "save-failed":
    case "saved":
      return false;
    default:
      return assertNever(state);
  }
}

export function canStartEditorCommit(
  state: EditorCommitState,
  intent: EditorCommitIntent,
): boolean {
  switch (state.kind) {
    case "saving":
    case "saved":
      return false;
    case "clean":
      return intent === "explicit";
    case "dirty":
    case "autosave-scheduled":
      return true;
    case "save-failed":
      return intent === "explicit";
    default:
      return assertNever(state);
  }
}

export function getEditorCommitFailure(state: EditorCommitState): {
  revision: number;
  intent: EditorCommitIntent;
  cause: unknown;
} | null {
  switch (state.kind) {
    case "save-failed":
      return {
        revision: state.revision,
        intent: state.intent,
        cause: state.cause,
      };
    case "clean":
    case "dirty":
    case "autosave-scheduled":
    case "saving":
    case "saved":
      return null;
    default:
      return assertNever(state);
  }
}

export function editorCommitReducer(
  state: EditorCommitState,
  event: EditorCommitEvent,
): EditorCommitState {
  switch (event.type) {
    case "RESET":
      return INITIAL_EDITOR_COMMIT_STATE;

    case "EDIT": {
      const nextRevision = state.revision + 1;
      switch (state.kind) {
        case "clean":
        case "dirty":
        case "autosave-scheduled":
        case "saving":
        case "save-failed":
        case "saved":
          return { kind: "dirty", revision: nextRevision };
        default:
          return assertNever(state);
      }
    }

    case "SCHEDULE_AUTOSAVE": {
      if (event.revision !== state.revision) return state;
      switch (state.kind) {
        case "dirty":
          return {
            kind: "autosave-scheduled",
            revision: state.revision,
            dueAt: event.dueAt,
          };
        case "autosave-scheduled":
          return state.dueAt === event.dueAt
            ? state
            : {
                kind: "autosave-scheduled",
                revision: state.revision,
                dueAt: event.dueAt,
              };
        case "clean":
        case "saving":
        case "save-failed":
        case "saved":
          return state;
        default:
          return assertNever(state);
      }
    }

    case "CANCEL_AUTOSAVE": {
      if (event.revision !== undefined && event.revision !== state.revision) {
        return state;
      }
      switch (state.kind) {
        case "autosave-scheduled":
          return { kind: "dirty", revision: state.revision };
        case "clean":
        case "dirty":
        case "saving":
        case "save-failed":
        case "saved":
          return state;
        default:
          return assertNever(state);
      }
    }

    case "AUTOSAVE_DUE": {
      if (event.revision !== state.revision) return state;
      switch (state.kind) {
        case "dirty":
        case "autosave-scheduled":
          return {
            kind: "saving",
            revision: state.revision,
            intent: "autosave",
          };
        case "clean":
        case "saving":
        case "save-failed":
        case "saved":
          return state;
        default:
          return assertNever(state);
      }
    }

    case "SAVE_START": {
      if (event.revision !== undefined && event.revision !== state.revision) {
        return state;
      }
      switch (state.kind) {
        case "saving":
        case "saved":
          return state;
        case "clean":
          return event.intent === "explicit"
            ? {
                kind: "saving",
                revision: state.revision,
                intent: "explicit",
              }
            : state;
        case "dirty":
        case "autosave-scheduled":
          return {
            kind: "saving",
            revision: state.revision,
            intent: event.intent,
          };
        case "save-failed":
          return event.intent === "explicit"
            ? {
                kind: "saving",
                revision: state.revision,
                intent: "explicit",
              }
            : state;
        default:
          return assertNever(state);
      }
    }

    case "SAVE_OK": {
      if (event.revision !== state.revision) return state;
      switch (state.kind) {
        case "saving":
        case "dirty":
        case "autosave-scheduled":
        case "save-failed":
          return { kind: "saved", revision: state.revision };
        case "clean":
        case "saved":
          return state;
        default:
          return assertNever(state);
      }
    }

    case "SAVE_FAILED": {
      if (event.revision !== state.revision) return state;
      switch (state.kind) {
        case "saving":
          return {
            kind: "save-failed",
            revision: state.revision,
            intent: state.intent,
            cause: event.cause,
          };
        case "clean":
        case "dirty":
        case "autosave-scheduled":
        case "save-failed":
        case "saved":
          return state;
        default:
          return assertNever(state);
      }
    }

    case "RETRY": {
      switch (state.kind) {
        case "save-failed":
          return {
            kind: "saving",
            revision: state.revision,
            intent: event.intent ?? state.intent,
          };
        case "clean":
        case "dirty":
        case "autosave-scheduled":
        case "saving":
        case "saved":
          return state;
        default:
          return assertNever(state);
      }
    }

    default:
      return assertNever(event);
  }
}
