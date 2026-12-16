import { useEffect, useState } from "react";

export const DOCKED_FOLDER_PANE_QUERY =
  "(min-width: 1200px), (min-width: 1024px) and (hover: hover)";

export const FOLDER_PANE_COLLAPSED_STORAGE_KEY = "mail-2.folder-pane-collapsed";

export function folderPaneDocksFor({
  dockable,
  native,
  destination,
  threadId,
  composeOpen,
  askAiOpen,
  collapsed,
}: {
  dockable: boolean;
  native: boolean;
  destination: string;
  threadId: string | null | undefined;
  composeOpen: boolean;
  askAiOpen: boolean;
  collapsed: boolean;
}): boolean {
  return (
    dockable &&
    !native &&
    destination === "mail" &&
    !threadId &&
    !composeOpen &&
    !askAiOpen &&
    !collapsed
  );
}

function matchesDockable() {
  return (
    typeof window !== "undefined" &&
    (window.matchMedia?.(DOCKED_FOLDER_PANE_QUERY).matches ?? false)
  );
}

export function folderPaneDockableNow(): boolean {
  return matchesDockable();
}

export function shouldDockFolderPaneOverlay({
  labelPaneOpen,
  listMode,
  dockableNow,
}: {
  labelPaneOpen: boolean;
  listMode: boolean;
  dockableNow: boolean;
}): boolean {
  return labelPaneOpen && listMode && dockableNow;
}

export function folderPaneKeepsOpenOnNarrow({
  wasDocked,
  docked,
  dockable,
  collapsed,
  typing = editableFieldFocused(),
  modalOpen = modalDialogOpen(),
  panelOpen = contextPanelOpen(),
  phone = false,
}: {
  wasDocked: boolean;
  docked: boolean;
  dockable: boolean;
  collapsed: boolean;
  typing?: boolean;
  modalOpen?: boolean;
  panelOpen?: boolean;
  phone?: boolean;
}): boolean {
  return (
    wasDocked &&
    !docked &&
    !dockable &&
    !collapsed &&
    !typing &&
    !modalOpen &&
    !panelOpen &&
    !phone
  );
}

export function advanceFolderPaneHandoff({
  settingsOpen,
  suppressed,
  keepsOpen,
}: {
  settingsOpen: boolean;
  suppressed: boolean;
  keepsOpen: boolean;
}): { open: boolean; suppressed: boolean } {
  if (settingsOpen) return { open: false, suppressed: true };
  if (!keepsOpen) return { open: false, suppressed };
  if (suppressed) return { open: false, suppressed: false };
  return { open: true, suppressed: false };
}

export function editableFieldFocused(): boolean {
  if (typeof document === "undefined") return false;
  const active = document.activeElement;
  return (
    active instanceof HTMLElement &&
    (active.isContentEditable ||
      active instanceof HTMLTextAreaElement ||
      active instanceof HTMLInputElement)
  );
}

export function contextPanelOpen(): boolean {
  if (typeof document === "undefined") return false;
  return (
    document.querySelector('[data-mail-context-panel="settings"]') !== null
  );
}

export function modalDialogOpen(): boolean {
  if (typeof document === "undefined") return false;
  return (
    document.querySelector(
      '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]',
    ) !== null
  );
}

export function drawerClosesOnWiden({
  open,
  dockable,
  openedDockable,
}: {
  open: boolean;
  dockable: boolean;
  openedDockable: boolean;
}): boolean {
  return open && dockable && !openedDockable;
}

export function useFolderPaneDockable(): boolean {
  const [dockable, setDockable] = useState(matchesDockable);
  useEffect(() => {
    const query = window.matchMedia?.(DOCKED_FOLDER_PANE_QUERY);
    if (!query) return;
    const update = () => setDockable(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return dockable;
}

const FOLDER_ROW_SELECTOR = "[data-mail-label-row]";

let lastFocusedRowIndex = 0;

function folderRowIndexFrom(
  target: EventTarget | null | undefined,
): number | null {
  if (!(target instanceof Element)) return null;
  const row = target.closest<HTMLElement>(FOLDER_ROW_SELECTOR);
  const index = Number(row?.dataset.rowIndex);
  return row && Number.isInteger(index) && index >= 0 ? index : null;
}

export function rememberFolderRowFocus(
  target: EventTarget | null | undefined,
): void {
  const index = folderRowIndexFrom(target);
  if (index !== null) lastFocusedRowIndex = index;
}

export function rememberedFolderRowIndex(): number {
  return lastFocusedRowIndex;
}

export function resetRememberedFolderRowFocus(): void {
  lastFocusedRowIndex = 0;
}

export function focusDockedFolderPane(
  index = rememberedFolderRowIndex(),
): boolean {
  const rows = Array.from(
    document.querySelectorAll<HTMLElement>(
      `.mail-label-pane-docked ${FOLDER_ROW_SELECTOR}`,
    ),
  );
  if (!rows.length) return false;
  const clamped = Math.max(0, Math.min(index, rows.length - 1));
  const row =
    rows.find((candidate) => Number(candidate.dataset.rowIndex) === clamped) ??
    rows[clamped];
  if (!row) return false;
  row.focus({ preventScroll: true });
  return true;
}
