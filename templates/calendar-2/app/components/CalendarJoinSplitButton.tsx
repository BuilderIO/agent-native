import { useT } from "@agent-native/core/client/i18n";
import { sonnerToast } from "@/components/ui/sonner";
import { IconChevronDown, IconCopy } from "@tabler/icons-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/house/ActionMenu";
import { Button } from "@/components/house/forms";

import { useIsHouseSkin } from "./house/kit";

function isApplePlatform() {
  return typeof navigator !== "undefined"
    ? /Mac|iPod|iPhone|iPad/.test(navigator.platform)
    : false;
}

/**
 * The shared "Join <provider>" split button used by the event popover, the
 * docked rail and the event editor: one accent-filled primary segment with the
 * centered label and the join shortcut keycaps, plus the chevron menu segment.
 * Anything editor-specific (for example "Remove meeting link") is passed in as
 * `menuExtra` so the markup lives in exactly one place.
 */
export function CalendarJoinSplitButton({
  label,
  menuLabel,
  conferenceUrl,
  onJoin,
  className,
  allDay = false,
  menuExtra,
}: {
  label: ReactNode;
  menuLabel?: ReactNode;
  conferenceUrl: string | undefined;
  onJoin: () => void;
  className?: string;
  /** All-day events join without the shortcut keys or the options menu. */
  allDay?: boolean;
  menuExtra?: ReactNode;
}) {
  const t = useT();
  const house = useIsHouseSkin();
  const [menuOpen, setMenuOpen] = useState(false);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const copyLink = () => {
    const notify = (ok: boolean) => {
      if (!mountedRef.current) return;
      if (ok) sonnerToast(t("calendarStudio.copiedToClipboard"));
      else sonnerToast.error(t("calendarStudio.copyConferencingLinkFailed"));
    };
    const clipboard = (navigator as { clipboard?: Clipboard }).clipboard;
    if (typeof clipboard?.writeText !== "function") return notify(false);
    void clipboard.writeText(conferenceUrl ?? "").then(
      () => notify(true),
      () => notify(false),
    );
  };

  return (
    <div className="calendar-join-split" data-all-day={allDay || undefined}>
      <div className="calendar-join-primary">
        <Button
          className={`calendar-join-button${className ? ` ${className}` : ""}`}
          type="button"
          disabled={!conferenceUrl}
          onClick={onJoin}
        >
          <span className="calendar-join-label">{label}</span>
        </Button>
        {!allDay ? (
          <span className="calendar-join-keys" aria-hidden="true">
            <kbd>{isApplePlatform() ? "⌘" : "Ctrl"}</kbd>
            <kbd>J</kbd>
          </span>
        ) : null}
      </div>
      {!allDay ? (
        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownMenuTrigger asChild>
            <Button
              className="calendar-join-menu-trigger"
              type="button"
              aria-label={t("calendarStudio.meetingOptions")}
            >
              <IconChevronDown size={15} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              className="calendar-join-menu-item"
              onSelect={onJoin}
            >
              {menuLabel ?? label}
              {!house && (
                <button
                  type="button"
                  className="calendar-join-menu-copy"
                  title={t("calendarStudio.copyConferencingLink")}
                  aria-label={t("calendarStudio.copyConferencingLink")}
                  onPointerDown={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                  onPointerUp={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    setMenuOpen(false);
                    if (conferenceUrl) copyLink();
                  }}
                >
                  <IconCopy size={14} aria-hidden="true" />
                </button>
              )}
            </DropdownMenuItem>
            {house && (
              <DropdownMenuItem disabled={!conferenceUrl} onSelect={copyLink}>
                {t("calendarStudio.copyConferencingLink")}
              </DropdownMenuItem>
            )}
            {menuExtra}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
}
