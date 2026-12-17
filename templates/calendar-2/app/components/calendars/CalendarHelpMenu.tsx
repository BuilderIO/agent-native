import { useT } from "@agent-native/core/client/i18n";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { IconHelpCircle } from "@tabler/icons-react";
import { lazy, Suspense, useCallback, useRef, useState } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/house/ActionMenu";
import { Button } from "@/components/ui/button";
import { useCalendarLab } from "@/hooks/use-calendar-lab";
import { CALENDAR_HELP_LINKS } from "@/lib/calendar-help-links";

const CalendarUpdates = lazy(() => import("./CalendarHelpUpdates"));

interface CalendarHelpMenuProps {
  onOpenShortcutHelp: (opener: HTMLButtonElement | null) => void;
  onFocusShortcutHelp?: (() => void) | undefined;
  onShowWelcomeChecklist?: (() => void) | undefined;
  welcomeChecklistDot?: boolean | undefined;
  onOpenFeedback?: (() => void) | undefined;
}

function focusIfLost(button: HTMLButtonElement | null, until: number) {
  if (!button?.isConnected || Date.now() > until) return;
  const active = document.activeElement;
  if (active === button) return;
  if (active && active !== document.body && active.isConnected) return;
  button.focus();
}

export function CalendarHelpMenu({
  onOpenShortcutHelp,
  onFocusShortcutHelp,
  onShowWelcomeChecklist,
  welcomeChecklistDot,
  onOpenFeedback,
}: CalendarHelpMenuProps) {
  const t = useT();
  const whatsNewAndFeedbackEnabled = useCalendarLab("whatsNewAndFeedback");
  const [updatesOpen, setUpdatesOpen] = useState(false);
  // Once opened, keep the dialog mounted so Radix's close path can run its
  // return-focus handler; unmounting on close tears that handler down first.
  const [updatesMounted, setUpdatesMounted] = useState(false);
  const helpButton = useRef<HTMLButtonElement>(null);
  const openShortcutsAfterClose = useRef(false);
  const menuProps = {
    align: "start" as const,
    onCloseAutoFocus: (event: Event) => {
      if (openShortcutsAfterClose.current) {
        event.preventDefault();
        openShortcutsAfterClose.current = false;
        onFocusShortcutHelp?.();
      }
    },
  };
  // The dialog was opened from a menu item, so Radix has no trigger to restore
  // to. The Help button can also be remounted just after the dialog closes,
  // which drops focus to <body>; while a restore is pending, the stable ref
  // below focuses whichever element now backs the button.
  const restoreFocusUntil = useRef(0);
  const setHelpButton = useCallback((button: HTMLButtonElement | null) => {
    helpButton.current = button;
    focusIfLost(button, restoreFocusUntil.current);
  }, []);
  const returnFocusToHelpButton = () => {
    restoreFocusUntil.current = Date.now() + 1000;
    helpButton.current?.focus();
    requestAnimationFrame(() => {
      const button = helpButton.current;
      if (button?.isConnected && document.activeElement !== button) {
        button.focus();
      }
    });
  };
  const openHelpLink = (key: keyof typeof CALENDAR_HELP_LINKS) => () =>
    window.open(CALENDAR_HELP_LINKS[key], "_blank", "noopener,noreferrer");
  return (
    <>
      <DropdownMenu>
        {/* Announce this control with a styled tooltip, not the platform title bubble. */}
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button
                  ref={setHelpButton}
                  aria-label={t("calendarStudio.helpAndResources")}
                  className="calendar-icon-button calendar-sidebar-help"
                  data-checklist-unread={welcomeChecklistDot || undefined}
                  size="icon-sm"
                  type="button"
                  variant="ghost"
                >
                  <IconHelpCircle
                    aria-hidden="true"
                    size={12}
                    strokeWidth={1}
                  />
                </Button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent>
              {t("calendarStudio.helpAndResources")}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <DropdownMenuContent side="top" className="w-64" {...menuProps}>
          {whatsNewAndFeedbackEnabled ? (
            <>
              <DropdownMenuItem
                onSelect={() => {
                  setUpdatesMounted(true);
                  setUpdatesOpen(true);
                }}
              >
                {t("agentChat.settingsShell.page.whatsNew")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          ) : null}
          <DropdownMenuItem onSelect={openHelpLink("social")}>
            {t("calendarStudio.followOnTwitter")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={openHelpLink("terms")}>
            {t("calendarStudio.termsAndPrivacy")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => {
              openShortcutsAfterClose.current = true;
              onOpenShortcutHelp(helpButton.current);
            }}
          >
            {t("calendarStudio.keyboardShortcuts")}
            <DropdownMenuShortcut>
              {t("calendarStudio.keyboardShortcutBadge")}
            </DropdownMenuShortcut>
          </DropdownMenuItem>
          {onShowWelcomeChecklist ? (
            <DropdownMenuItem onSelect={onShowWelcomeChecklist}>
              {t("calendarStudio.welcomeChecklistMenuItem")}
              {welcomeChecklistDot ? (
                <span
                  aria-hidden="true"
                  className="ms-auto h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60"
                />
              ) : null}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator />
          {onOpenFeedback ? (
            <DropdownMenuItem onSelect={onOpenFeedback}>
              {t("calendarStudio.supportAndFeedback")}
              <DropdownMenuShortcut>
                {t("calendarStudio.feedbackShortcut")}
              </DropdownMenuShortcut>
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onSelect={openHelpLink("helpCenter")}>
            {t("calendarStudio.helpCenter")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {updatesMounted ? (
        <Suspense fallback={null}>
          <CalendarUpdates
            open={updatesOpen}
            onReturnFocus={returnFocusToHelpButton}
            onOpenChange={setUpdatesOpen}
          />
        </Suspense>
      ) : null}
    </>
  );
}
