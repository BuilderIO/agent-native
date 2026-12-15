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

import { useRunFrameBuild } from "./BuildMenu";

export type RefreshChoice = "keep" | "replace" | "new";

export function FrameChangeMenu({
  unknown,
  pending,
  onView,
  onRefresh,
}: {
  unknown: boolean;
  pending?: { count: number; designId: string; frameId: string } | undefined;
  onView: () => void;
  onRefresh?: ((choice: RefreshChoice) => void) | undefined;
}) {
  const t = useT();
  const [confirmingReplace, setConfirmingReplace] = useState(false);
  const { run, isPending: buildPending } = useRunFrameBuild(
    pending?.designId ?? "",
  );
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
              data-frame-pending-badge={pending ? "" : undefined}
              data-frame-code-changed-badge={
                pending || unknown ? undefined : ""
              }
              data-frame-status-unknown-badge={
                !pending && unknown ? "" : undefined
              }
              className="shrink-0"
              title={t(
                pending
                  ? "designEditor.interactCapture.pendingHint"
                  : unknown
                    ? "designEditor.interactCapture.statusUnknownHint"
                    : "designEditor.interactCapture.codeChangedHint",
              )}
              onClick={stop}
              onMouseDown={stop}
            />
          }
        >
          {pending || !unknown ? (
            <span className="size-1.5 rounded-full bg-primary" />
          ) : null}
          {pending
            ? t("designEditor.interactCapture.pending", {
                count: pending.count,
              })
            : t(
                unknown
                  ? "designEditor.interactCapture.statusUnknown"
                  : "designEditor.interactCapture.codeChanged",
              )}
        </MenuTrigger>
        <MenuPopup size="sm" align="start" className="z-[100010]">
          {pending ? (
            <MenuItem
              disabled={buildPending}
              onClick={() => run([pending.frameId])}
            >
              {t("designEditor.interactCapture.buildFrame")}
            </MenuItem>
          ) : null}
          <MenuItem onClick={onView}>
            {t("designEditor.interactCapture.openInInteract")}
          </MenuItem>
          {onRefresh && !pending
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
