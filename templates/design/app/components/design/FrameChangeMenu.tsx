import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";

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
                <MenuItem key="replace" onClick={() => onRefresh("replace")}>
                  {t("designEditor.interactCapture.refreshReplace")}
                </MenuItem>,
                <MenuItem key="new" onClick={() => onRefresh("new")}>
                  {t("designEditor.interactCapture.refreshNew")}
                </MenuItem>,
              ]
            : null}
        </MenuPopup>
      </Menu>
    </>
  );
}
