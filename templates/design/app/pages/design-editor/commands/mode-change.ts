import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import type { Dispatch, RefObject, SetStateAction } from "react";

import type { ElementInfo } from "@/components/design/types";
import { resolveInteractEntry } from "@/pages/design-editor/interact-entry";
import type {
  PendingLiveNonStyleEdit,
  PendingVisualStyleEdit,
} from "@/pages/design-editor/pending-edits";
import { resolveModeChangeView } from "@/pages/design-editor/tool-state";
import type {
  DesignFile,
  DesignTool,
  EditorMode,
} from "@/pages/design-editor/types";

export interface ModeChangeArgs {
  activeFile: DesignFile | undefined;
  canEditDesign: boolean;
  hasPendingVisualEdits?: boolean;
  onPendingVisualEditsBlocked: () => void;
  clearPendingLiveEditState: () => void;
  enterOverviewFromZoom: (nextMode?: EditorMode) => void;
  enterSingleScreen: (
    fileId?: string | null,
    options?: { keepInteractDevice?: boolean },
  ) => boolean | void;
  files: DesignFile[];
  pendingLiveNonStyleEdits: PendingLiveNonStyleEdit[];
  pendingVisualStyleEdits: PendingVisualStyleEdit[];
  requestPendingLiveNonStyleRevert: (
    edits: readonly PendingLiveNonStyleEdit[],
  ) => void;
  requestPendingVisualStyleRevert: (
    edits: readonly PendingVisualStyleEdit[],
  ) => void;
  setActiveFileId: Dispatch<SetStateAction<string | null>>;
  setActiveTool: Dispatch<SetStateAction<DesignTool>>;
  setMode: Dispatch<SetStateAction<EditorMode>>;
  setPinMode: Dispatch<SetStateAction<boolean>>;
  setSelectedElement: Dispatch<SetStateAction<ElementInfo | null>>;
  rememberOverviewScreenSelection: (screenId: string) => void;
  /** The design's pages in canvas order: the only screens Interact can open. */
  overviewScreens: readonly { id: string }[];
  overviewSelectedScreenIds: readonly string[];
  hiddenScreenIds: ReadonlySet<string>;
  /** The page an element is selected in; null with no element selected. */
  selectionScreenId: string | null;
  overviewInteractScreenId: string | null;
  setOverviewInteractScreenId: Dispatch<SetStateAction<string | null>>;
  t: (key: string, options?: Record<string, unknown>) => string;
  viewModeRef: RefObject<"single" | "overview">;
}

export function runModeChange(
  {
    activeFile,
    canEditDesign,
    clearPendingLiveEditState,
    onPendingVisualEditsBlocked,
    enterOverviewFromZoom,
    enterSingleScreen,
    files,
    hasPendingVisualEdits = false,
    pendingLiveNonStyleEdits,
    pendingVisualStyleEdits,
    requestPendingLiveNonStyleRevert,
    requestPendingVisualStyleRevert,
    setActiveFileId,
    setActiveTool,
    setMode,
    setPinMode,
    setSelectedElement,
    rememberOverviewScreenSelection,
    overviewScreens,
    overviewSelectedScreenIds,
    hiddenScreenIds,
    selectionScreenId,
    overviewInteractScreenId,
    setOverviewInteractScreenId,
    t,
    viewModeRef,
  }: ModeChangeArgs,
  requested: EditorMode,
  options?: {
    discardPendingLiveEdits?: boolean;
    pendingLiveEditsAlreadyHandled?: boolean;
    targetFileId?: string;
    /** A screen change made from inside Interact keeps the chosen device. */
    keepInteractDevice?: boolean;
  },
): boolean {
  const next = requested;
  const interactEntry =
    next === "interact"
      ? resolveInteractEntry({
          requestedScreenId: options?.targetFileId,
          // A focused screen is the one in view, whatever the overview kept selected.
          selectedScreenIds:
            viewModeRef.current === "single" && activeFile
              ? [activeFile.id]
              : overviewSelectedScreenIds,
          selectionScreenId,
          screens: overviewScreens,
          hiddenScreenIds,
        })
      : null;
  const nextActiveFile = interactEntry
    ? interactEntry.kind === "screen"
      ? files.find((file) => file.id === interactEntry.screenId)
      : undefined
    : options?.targetFileId
      ? files.find((file) => file.id === options.targetFileId)
      : activeFile;
  if (interactEntry && !nextActiveFile) {
    toast.add({
      type: "error",
      title: t(
        interactEntry.kind === "none" && interactEntry.reason === "no-pages"
          ? "designEditor.responsiveInteract.noScreens"
          : "designEditor.responsiveInteract.unknownScreen",
      ),
    });
    return false;
  }
  if (
    next === "interact" &&
    hasPendingVisualEdits &&
    !options?.discardPendingLiveEdits &&
    !options?.pendingLiveEditsAlreadyHandled
  ) {
    onPendingVisualEditsBlocked();
    toast.add({
      type: "error",
      title: t("designEditor.pendingVisualStyles.interactBlocked"),
    });
    return false;
  }
  if (options?.discardPendingLiveEdits) {
    requestPendingVisualStyleRevert(pendingVisualStyleEdits);
    requestPendingLiveNonStyleRevert(pendingLiveNonStyleEdits);
    clearPendingLiveEditState();
  }

  const routing = resolveModeChangeView({
    next,
    viewMode: viewModeRef.current,
  });
  if (routing === "enter-single-interact") {
    if (!nextActiveFile) return false;
    const entered = options?.keepInteractDevice
      ? enterSingleScreen(nextActiveFile.id, { keepInteractDevice: true })
      : enterSingleScreen(nextActiveFile.id);
    if (entered === false) return false;
    rememberOverviewScreenSelection(nextActiveFile.id);
    setOverviewInteractScreenId(nextActiveFile.id);
    return true;
  }
  if (routing === "enter-overview") {
    if (options?.targetFileId) setActiveFileId(options.targetFileId);
    enterOverviewFromZoom(next);
    return true;
  }
  if (next === "interact" && overviewInteractScreenId) {
    if (!nextActiveFile) return false;
    if (
      options?.targetFileId &&
      nextActiveFile.id !== overviewInteractScreenId
    ) {
      const entered = options.keepInteractDevice
        ? enterSingleScreen(nextActiveFile.id, { keepInteractDevice: true })
        : enterSingleScreen(nextActiveFile.id);
      if (entered === false) return false;
      rememberOverviewScreenSelection(nextActiveFile.id);
      setOverviewInteractScreenId(nextActiveFile.id);
      return true;
    }
    setOverviewInteractScreenId(nextActiveFile.id);
  }
  if (options?.targetFileId) setActiveFileId(options.targetFileId);
  else if (
    next === "interact" &&
    nextActiveFile &&
    nextActiveFile.id !== activeFile?.id
  ) {
    setActiveFileId(nextActiveFile.id);
  }
  setMode(next);
  setSelectedElement(null);

  setActiveTool("move");
  setPinMode(false);
  return true;
}
