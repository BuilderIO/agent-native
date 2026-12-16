import { useEffect, useRef } from "react";

import {
  isInsideKeyOverlay,
  registerKeyHandler,
} from "../../lib/key-dispatcher";
import { isMailEditableTarget } from "./mail-workflow-keyboard";

// Holding a bare G for this long shows the go menu; it hides itself after
// GO_MENU_VISIBLE_MS or on any other key.
export const GO_MENU_DELAY_MS = 200;
export const GO_MENU_VISIBLE_MS = 2400;

// Two-key "go to" sequences: G then the folder key.
const GO_TO_FOLDERS: Record<string, string> = {
  i: "inbox",
  s: "starred",
  t: "sent",
  e: "done",
  a: "all",
  h: "reminders",
  b: "snoozed",
  m: "muted",
  ";": "snippets",
  "!": "spam",
  "#": "trash",
};

// G U returns to the list with the conversation it was reading still
// highlighted; with no conversation open the highlight is left alone.
export function goToListParams(
  threadId: string | null,
): Record<string, string | null> {
  return threadId ? { thread: null, selected: threadId } : { thread: null };
}

// U on a read conversation in the reader marks it unread and returns to the
// list, where it stays highlighted.
export function shouldCloseReaderOnUnread(thread: {
  isUnread: boolean;
}): boolean {
  return !thread.isUnread;
}

// Opening a conversation marks it read, so U in the open conversation means
// "mark unread and leave" even while the open-read write is still pending and
// the row still shows unread.
export function resolveUnreadToggle(
  thread: { isUnread: boolean },
  open: boolean,
): { isUnread: boolean; closeReader: boolean } {
  if (open) return { isUnread: true, closeReader: true };
  return { isUnread: !thread.isUnread, closeReader: false };
}

export function shouldJumpToTopOnGoHome(view: {
  destination: string;
  folderId: string | null;
  searchOpen: boolean;
  threadId: string | null;
  composeOpen: boolean;
  draftsFolderOpen: boolean;
  activeSplitId: string;
  home: string;
}): boolean {
  return (
    view.destination === "mail" &&
    !view.folderId &&
    !view.searchOpen &&
    !view.threadId &&
    !view.composeOpen &&
    !view.draftsFolderOpen &&
    view.activeSplitId === view.home
  );
}

const SHIFTED_NUMBER_KEYS: Partial<Record<string, string>> = {
  Digit1: "!",
  Digit3: "#",
};

let pendingGoToFolder: string | null = null;
let earlyCaptureInstalled = false;
let earlyLastGo: number | null = null;

function earlyGoToHandler(event: KeyboardEvent) {
  if (
    event.defaultPrevented ||
    event.altKey ||
    event.metaKey ||
    event.ctrlKey ||
    isMailEditableTarget(event.target) ||
    isInsideKeyOverlay(event.target)
  ) {
    earlyLastGo = null;
    return;
  }
  const key = event.shiftKey
    ? (SHIFTED_NUMBER_KEYS[event.code] ?? event.key)
    : event.key;
  const lower = key.toLowerCase();
  const shiftAllowed = key === "!" || key === "#" || lower === "m";
  if (event.shiftKey && !shiftAllowed) {
    earlyLastGo = null;
    return;
  }
  const now = Date.now();
  const pending = earlyLastGo !== null && now - earlyLastGo <= 1000;
  earlyLastGo = null;
  if (!pending) {
    if (!event.shiftKey && lower === "g") earlyLastGo = now;
    return;
  }
  if (!event.shiftKey && lower === "g") {
    earlyLastGo = now;
    return;
  }
  const folder = GO_TO_FOLDERS[lower];
  if (folder && (!event.shiftKey || shiftAllowed)) pendingGoToFolder = folder;
}

export function installEarlyGoToCapture(): void {
  if (earlyCaptureInstalled || typeof document === "undefined") return;
  earlyCaptureInstalled = true;
  document.addEventListener("keydown", earlyGoToHandler, true);
}

function stopEarlyGoToCapture(): void {
  if (!earlyCaptureInstalled || typeof document === "undefined") return;
  earlyCaptureInstalled = false;
  earlyLastGo = null;
  document.removeEventListener("keydown", earlyGoToHandler, true);
}

export function consumePendingGoToFolder(): string | null {
  const folder = pendingGoToFolder;
  pendingGoToFolder = null;
  return folder;
}

function isInOtherLayer(target: EventTarget | null, allowInLabelPane = false) {
  const element = target as Element | null;
  if (allowInLabelPane && element?.closest(".mail-label-pane-content"))
    return false;
  return (
    isInsideKeyOverlay(target) &&
    !(target as Element).closest("[data-mail-go-menu]")
  );
}

export function useGoToShortcut({
  blocked,
  threadOpen,
  listAllowed,
  openList,
  openDrafts,
  openFolder,
  openImportantSplit,
  openOtherSplit,
  onJumpToTop,
  openGoToPalette,
  onGoMenuChange,
  immediateMenu = false,
  allowInLabelPane = false,
}: {
  blocked: boolean;
  threadOpen: boolean;
  listAllowed: boolean;
  openList: () => void;
  openDrafts: () => void;
  openFolder: (folder: string) => void;
  openImportantSplit?: () => void;
  openOtherSplit?: () => void;
  onJumpToTop?: (event: KeyboardEvent) => boolean;
  openGoToPalette?: () => void;
  onGoMenuChange?: (visible: boolean) => void;
  immediateMenu?: boolean;
  allowInLabelPane?: boolean;
}) {
  const lastGo = useRef<number | null>(null);
  const menuVisible = useRef(false);
  const showTimer = useRef<number | undefined>(undefined);
  const hideTimer = useRef<number | undefined>(undefined);
  // The handler is re-registered on most renders, so its cleanup must not end
  // the menu timers; they only stop when the host unmounts.
  useEffect(
    () => () => {
      window.clearTimeout(showTimer.current);
      window.clearTimeout(hideTimer.current);
    },
    [],
  );
  // The shortcut drawer stays open until dismissed, unlike the timed legend.
  useEffect(() => {
    if (!allowInLabelPane) return;
    window.clearTimeout(hideTimer.current);
    return () => {
      lastGo.current = null;
      menuVisible.current = false;
    };
  }, [allowInLabelPane]);
  useEffect(() => {
    stopEarlyGoToCapture();
    const openInboxDestination = () => {
      if (openImportantSplit) openImportantSplit();
      else if (threadOpen) openList();
      else openFolder("inbox");
    };
    const bootFolder = consumePendingGoToFolder();
    if (bootFolder === "inbox") {
      // The split navigation flushes synchronously once the mount effect ends.
      if (!blocked && listAllowed) queueMicrotask(openInboxDestination);
    } else if (bootFolder) {
      openFolder(bootFolder);
    }
    const hideMenu = () => {
      window.clearTimeout(showTimer.current);
      window.clearTimeout(hideTimer.current);
      if (!menuVisible.current) return;
      menuVisible.current = false;
      onGoMenuChange?.(false);
    };
    const armMenu = () => {
      window.clearTimeout(showTimer.current);
      const showMenu = () => {
        menuVisible.current = true;
        onGoMenuChange?.(true);
        hideTimer.current = window.setTimeout(hideMenu, GO_MENU_VISIBLE_MS);
      };
      if (immediateMenu) showMenu();
      else showTimer.current = window.setTimeout(showMenu, GO_MENU_DELAY_MS);
    };
    const handle = (event: KeyboardEvent) => {
      // Pressing Shift to type "!" or "#" must not end the pending G.
      if (event.key === "Shift") {
        if (menuVisible.current && lastGo.current !== null)
          lastGo.current = Date.now();
        hideMenu();
        return;
      }
      const key = event.shiftKey
        ? (SHIFTED_NUMBER_KEYS[event.code] ?? event.key)
        : event.key;
      const lower = key.toLowerCase();
      const shiftAllowed = key === "!" || key === "#" || lower === "m";
      if (
        event.defaultPrevented ||
        blocked ||
        isMailEditableTarget(event.target) ||
        isInOtherLayer(event.target, allowInLabelPane) ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        (event.shiftKey && !shiftAllowed)
      ) {
        lastGo.current = null;
        hideMenu();
        return;
      }
      const now = Date.now();
      const pending =
        lastGo.current !== null &&
        (menuVisible.current || now - lastGo.current <= 1000);
      const menuWasVisible = menuVisible.current;
      lastGo.current = null;
      hideMenu();
      if (!pending) {
        if (!event.shiftKey && lower === "g") {
          lastGo.current = now;
          armMenu();
        }
        return;
      }
      if (!event.shiftKey && lower === "g") {
        if (!menuWasVisible) armMenu();
        if (onJumpToTop?.(event)) event.preventDefault();
        else lastGo.current = now;
        return;
      }
      if (!event.shiftKey && (lower === "l" || lower === "f")) {
        if (openGoToPalette) {
          event.preventDefault();
          openGoToPalette();
        }
        return;
      }
      if (!event.shiftKey && lower === "u" && listAllowed) {
        event.preventDefault();
        if (threadOpen) openList();
        return;
      }
      if (!event.shiftKey && lower === "i" && listAllowed) {
        event.preventDefault();
        openInboxDestination();
        return;
      }
      if (!event.shiftKey && lower === "o") {
        if (openOtherSplit) {
          event.preventDefault();
          openOtherSplit();
        }
        return;
      }
      if (!event.shiftKey && lower === "d") {
        event.preventDefault();
        openDrafts();
        return;
      }
      const folder = GO_TO_FOLDERS[lower];
      if (folder && (!event.shiftKey || shiftAllowed)) {
        event.preventDefault();
        openFolder(folder);
      }
    };
    // A pending sequence takes priority over single-key workspace commands.
    return registerKeyHandler(handle, { editable: true, priority: 10 });
  }, [
    blocked,
    threadOpen,
    listAllowed,
    openList,
    openDrafts,
    openFolder,
    openImportantSplit,
    openOtherSplit,
    onJumpToTop,
    openGoToPalette,
    onGoMenuChange,
    immediateMenu,
    allowInLabelPane,
  ]);
}
