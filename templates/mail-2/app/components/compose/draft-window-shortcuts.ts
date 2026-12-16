export type DraftWindowMode = "none" | "inline" | "pop-out";
export type DraftWindowFocus = "draft" | "source" | "other";

export interface DraftWindowShortcutContext {
  draftId: string | null;
  sourceThreadId: string | null;
  draftWindow: DraftWindowMode;
  focusedRegion: DraftWindowFocus;
  supportsDraftWindows?: boolean;
  messageEditableOrRespondable?: boolean;
  sourceIsDraftThread?: boolean;
}

export type DraftWindowShortcutRequest =
  | {
      type: "open-compose";
      payload: {
        mode: "new" | "reply" | "reply-all" | "forward";
        sourceThreadId: string | null;
      };
      target: "pop-out";
      focus: "to" | "body";
    }
  | {
      type: "move-draft";
      payload: { draftId: string; sourceThreadId: string | null };
      target: "inline" | "pop-out";
      focus: "body";
    }
  | {
      type: "open-search-with-draft";
      payload: { draftId: string; sourceThreadId: string };
      target: "pop-out";
      focus: "search";
    }
  | {
      type: "focus-region";
      payload: { draftId: string; sourceThreadId: string };
      target: "draft" | "source";
      focus: "draft" | "source";
    };

export interface DraftWindowShortcutActions {
  openCompose: (
    request: Extract<DraftWindowShortcutRequest, { type: "open-compose" }>,
  ) => void;
  moveDraft: (
    request: Extract<DraftWindowShortcutRequest, { type: "move-draft" }>,
  ) => void;
  openSearchWithDraft: (
    request: Extract<
      DraftWindowShortcutRequest,
      { type: "open-search-with-draft" }
    >,
  ) => void;
  focusRegion: (
    request: Extract<DraftWindowShortcutRequest, { type: "focus-region" }>,
  ) => void;
}

type ShortcutKeyEvent = Pick<
  KeyboardEvent,
  | "key"
  | "metaKey"
  | "ctrlKey"
  | "shiftKey"
  | "altKey"
  | "defaultPrevented"
  | "repeat"
  | "isComposing"
  | "preventDefault"
>;

export function getDraftWindowShortcutRequest(
  event: ShortcutKeyEvent,
  context: DraftWindowShortcutContext,
): DraftWindowShortcutRequest | null {
  if (
    event.defaultPrevented ||
    event.repeat ||
    event.isComposing ||
    event.altKey ||
    !context.supportsDraftWindows
  ) {
    return null;
  }

  const key = event.key.toLowerCase();
  const hasCommandModifier = event.metaKey || event.ctrlKey;

  if (!hasCommandModifier && event.shiftKey) {
    if (key === "c") {
      return {
        type: "open-compose",
        payload: { mode: "new", sourceThreadId: null },
        target: "pop-out",
        focus: "to",
      };
    }

    if (
      !context.sourceThreadId ||
      !context.messageEditableOrRespondable ||
      context.sourceIsDraftThread !== false
    )
      return null;

    const mode =
      key === "enter" || key === "a"
        ? "reply-all"
        : key === "r"
          ? "reply"
          : key === "f"
            ? "forward"
            : null;
    if (!mode) return null;

    return {
      type: "open-compose",
      payload: { mode, sourceThreadId: context.sourceThreadId },
      target: "pop-out",
      focus: mode === "forward" ? "to" : "body",
    };
  }

  if (!hasCommandModifier) return null;

  if (event.shiftKey && key === "p" && context.draftId) {
    if (context.draftWindow === "inline") {
      return {
        type: "move-draft",
        payload: {
          draftId: context.draftId,
          sourceThreadId: context.sourceThreadId,
        },
        target: "pop-out",
        focus: "body",
      };
    }

    if (context.draftWindow === "pop-out") {
      return {
        type: "move-draft",
        payload: {
          draftId: context.draftId,
          sourceThreadId: context.sourceThreadId,
        },
        target: "inline",
        focus: "body",
      };
    }
  }

  if (
    key === "/" &&
    context.draftId &&
    context.sourceThreadId &&
    context.draftWindow !== "none"
  ) {
    return {
      type: "open-search-with-draft",
      payload: {
        draftId: context.draftId,
        sourceThreadId: context.sourceThreadId,
      },
      target: "pop-out",
      focus: "search",
    };
  }

  if (
    !event.shiftKey &&
    key === "d" &&
    context.draftId &&
    context.sourceThreadId &&
    context.draftWindow !== "none"
  ) {
    const target = context.focusedRegion === "draft" ? "source" : "draft";
    return {
      type: "focus-region",
      payload: {
        draftId: context.draftId,
        sourceThreadId: context.sourceThreadId,
      },
      target,
      focus: target,
    };
  }

  return null;
}

export function dispatchDraftWindowShortcut(
  event: ShortcutKeyEvent,
  context: DraftWindowShortcutContext,
  dispatch: (request: DraftWindowShortcutRequest) => void,
): boolean {
  const request = getDraftWindowShortcutRequest(event, context);
  if (!request) return false;

  event.preventDefault();
  dispatch(request);
  return true;
}

export function handleDraftWindowShortcut(
  event: ShortcutKeyEvent,
  context: DraftWindowShortcutContext,
  actions: DraftWindowShortcutActions,
): boolean {
  return dispatchDraftWindowShortcut(event, context, (request) => {
    switch (request.type) {
      case "open-compose":
        actions.openCompose(request);
        break;
      case "move-draft":
        actions.moveDraft(request);
        break;
      case "open-search-with-draft":
        actions.openSearchWithDraft(request);
        break;
      case "focus-region":
        actions.focusRegion(request);
        break;
    }
  });
}
