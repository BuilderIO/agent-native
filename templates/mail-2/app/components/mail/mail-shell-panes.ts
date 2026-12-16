export const FOLDER_PANE_WIDTH_PX = 388;

export function folderPaneOpen({
  overlayOpen,
}: {
  overlayOpen: boolean;
}): boolean {
  return overlayOpen;
}

export function hideContextPaneForCompose({
  composeOpen,
  composeInThread,
  keyboardHelpOpen,
  goMenuOpen,
  panel,
}: {
  composeOpen: boolean;
  composeInThread: boolean;
  keyboardHelpOpen: boolean;
  goMenuOpen: boolean;
  panel: string | null;
}): boolean {
  return (
    composeOpen &&
    !composeInThread &&
    !keyboardHelpOpen &&
    !goMenuOpen &&
    (panel === null || panel === "settings")
  );
}
