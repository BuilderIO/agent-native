import { useT } from "@agent-native/core/client/i18n";
import { DialogTitle as DesignTitle } from "@/components/ui/base-ui/dialog";

import { DialogTitle as OriginalTitle } from "@/components/ui/dialog";

import { CALENDAR_SETTINGS_DEFAULT_TITLE_KEY } from "./calendar-settings-paths";

/**
 * The settings dialog's accessible name.
 *
 * The dialog has no visible title of its own (each page renders its own
 * heading), so the hidden title carries the name for assistive technology. It
 * names the page that is actually open, using the same title the page gives the
 * window, instead of one fixed page's title for every settings page.
 */
export function CalendarSettingsDialogTitle({
  pageTitle,
  design = false,
}: {
  design?: boolean;
  pageTitle?: string | undefined;
}) {
  const DialogTitle = design ? DesignTitle : OriginalTitle;
  const t = useT();
  return (
    <DialogTitle className="sr-only">
      {pageTitle ??
        t(CALENDAR_SETTINGS_DEFAULT_TITLE_KEY, { defaultValue: "Settings" })}
    </DialogTitle>
  );
}

// Radix listens during capture. Give an expanded Base UI list the first Escape.
export function handleSettingsEscape(
  event: KeyboardEvent,
  agentOpen: boolean,
  closeAgent: () => void,
) {
  if (
    event.target instanceof Element &&
    event.target
      .closest('[data-house-calendar="settings"]')
      ?.querySelector('.select-trigger[aria-expanded="true"]')
  ) {
    event.preventDefault();
    return;
  }
  if (!agentOpen) return;
  event.preventDefault();
  closeAgent();
}
