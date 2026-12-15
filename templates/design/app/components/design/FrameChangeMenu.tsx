import { useT } from "@agent-native/core/client/i18n";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "@agent-native/toolkit/ui/base-ui/alert-dialog";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { useState } from "react";

export type RefreshChoice = "keep" | "replace" | "new";

export function FrameChangeMenu({
  unknown,
  onView,
  onRefresh,
}: {
  unknown: boolean;
  onView: () => void;
  onRefresh?: ((choice: RefreshChoice) => void) | undefined;
}) {
  const t = useT();
  const [confirmingReplace, setConfirmingReplace] = useState(false);
  const stop = (event: { preventDefault(): void; stopPropagation(): void }) => {
    event.preventDefault();
    event.stopPropagation();
  };
  return (
    <>
      <Menu>
        <MenuTrigger
          render={
            <Button
              type="button"
              size="sm"
              variant="outline"
              radius="full"
              data-frame-code-changed-badge={unknown ? undefined : ""}
              data-frame-status-unknown-badge={unknown ? "" : undefined}
              className="shrink-0"
              title={t(
                unknown
                  ? "designEditor.interactCapture.statusUnknownHint"
                  : "designEditor.interactCapture.codeChangedHint",
              )}
              onClick={stop}
              onMouseDown={stop}
            />
          }
        >
          {unknown ? null : (
            <span className="size-1.5 rounded-full bg-primary" />
          )}
          {t(
            unknown
              ? "designEditor.interactCapture.statusUnknown"
              : "designEditor.interactCapture.codeChanged",
          )}
        </MenuTrigger>
        <MenuPopup size="sm" align="start" className="z-[100010]">
          <MenuItem onClick={onView}>
            {t("designEditor.interactCapture.openInInteract")}
          </MenuItem>
          {onRefresh
            ? [
                <MenuItem key="keep" onClick={() => onRefresh("keep")}>
                  {t("designEditor.interactCapture.refreshKeep")}
                </MenuItem>,
                <MenuItem
                  key="replace"
                  onClick={() => setConfirmingReplace(true)}
                >
                  {t("designEditor.interactCapture.refreshReplace")}
                </MenuItem>,
                <MenuItem key="new" onClick={() => onRefresh("new")}>
                  {t("designEditor.interactCapture.refreshNew")}
                </MenuItem>,
              ]
            : null}
        </MenuPopup>
      </Menu>
      <AlertDialog open={confirmingReplace} onOpenChange={setConfirmingReplace}>
        <AlertDialogPopup>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("designEditor.interactCapture.replaceConfirmTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("designEditor.interactCapture.replaceConfirmDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("home.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmingReplace(false);
                onRefresh?.("replace");
              }}
            >
              {t("designEditor.interactCapture.refreshReplaceAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </>
  );
}
