import { useT } from "@agent-native/core/client/i18n";
import * as Design from "@/components/ui/base-ui/dialog";
import { createContext, useContext, type ReactNode } from "react";

import {
  useCalendarHouseSurface,
  useIsHouseSkin,
} from "@/components/house/kit";
import { useHouseScope } from "@/components/house/surface";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { CALENDAR_MODAL_LAYER } from "@/components/ui/modal-layer";

import { CalendarSettingsDialogTitle } from "./CalendarSettingsDialogTitle";

type State = { open: boolean; onOpenChange: (next: boolean) => void };
const SettingsState = createContext<State | null>(null);

// Scope Base UI to the settings window. Other dialogs in CalendarStudio
// are siblings and should not register as nested settings dialogs.
export function CalendarSettingsRoot({
  children,
  ...state
}: State & { children: ReactNode }) {
  return useIsHouseSkin() ? (
    <SettingsState.Provider value={state}>{children}</SettingsState.Provider>
  ) : (
    <Dialog {...state}>{children}</Dialog>
  );
}

export function CalendarSettingsDialogFrame({
  settingsPageTitle,
  onEscapeKeyDown,
  children,
}: {
  settingsPageTitle?: string | undefined;
  onEscapeKeyDown?: ((event: KeyboardEvent) => void) | undefined;
  children: ReactNode;
}) {
  const state = useContext(SettingsState);
  const houseSettings = useHouseScope("settings");
  const surface = useCalendarHouseSurface("dialog", "dialog.surface");
  const t = useT();
  const closeLabel = t("calendarStudio.close");
  if (state)
    return (
      <Design.Dialog
        open={state.open}
        onOpenChange={(next, details) => {
          if (details.reason === "escape-key") {
            onEscapeKeyDown?.(details.event);
            if (details.event.defaultPrevented) {
              details.cancel();
              return;
            }
          }
          state.onOpenChange(next);
        }}
      >
        <Design.DialogPopup
          {...surface}
          {...houseSettings}
          data-app-theme="design"
          className="calendar-settings-dialog"
          closeLabel={closeLabel}
          style={{ zIndex: CALENDAR_MODAL_LAYER }}
          backdropStyle={{ zIndex: CALENDAR_MODAL_LAYER }}
          initialFocus={(interaction) => interaction === "keyboard"}
        >
          <CalendarSettingsDialogTitle design pageTitle={settingsPageTitle} />
          {children}
        </Design.DialogPopup>
      </Design.Dialog>
    );
  return (
    <DialogContent
      {...houseSettings}
      className="calendar-settings-dialog h-[650px] max-h-[100dvh] w-[min(954px,calc(100vw-100px))] max-w-none overflow-hidden rounded-xl p-0 max-[500px]:w-[calc(100vw-50px)]"
      closeLabel={closeLabel}
      overlayClassName="backdrop-blur-none"
      {...(onEscapeKeyDown ? { onEscapeKeyDown } : {})}
    >
      <CalendarSettingsDialogTitle pageTitle={settingsPageTitle} />
      {children}
    </DialogContent>
  );
}
