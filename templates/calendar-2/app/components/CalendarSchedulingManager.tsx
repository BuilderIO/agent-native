import { useT } from "@agent-native/core/client/i18n";
import { sonnerToast } from "@/components/ui/sonner";
import type { CalendarSchedulingLink } from "@shared/calendar-scheduling";
import { schedulingLinkAcceptsBookings } from "@shared/scheduling-link-availability";
import {
  IconChevronsLeft,
  IconChevronRight,
  IconDots,
  IconLink,
  IconPin,
  IconPinnedOff,
  IconTrash,
} from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/house/ActionMenu";
import { Button } from "@/components/house/forms";
import { calendarPreferredLocale } from "@/lib/calendar-dates";
import type { CalendarTimeRangeHourCycle } from "@/lib/calendar-time-range";

import { CalendarSchedulingManagerIntro } from "./CalendarSchedulingManagerIntro";
import {
  schedulingLinkPublicUrl,
  schedulingLinkSnippetText,
} from "./scheduling/scheduling-link-actions";
import { useSchedulingAvailabilityTime } from "./scheduling/use-scheduling-availability-time";

import "./CalendarSchedulingManager.css";

export interface CalendarSchedulingManagerProps {
  sidebarVisible: boolean;
  pinned: boolean;
  hourCycle?: CalendarTimeRangeHourCycle | undefined;
  links: CalendarSchedulingLink[];
  loading?: boolean;
  error?: string | null;
  onRetry?: (() => void) | undefined;
  onPinnedChange: (pinned: boolean) => void;
  onCreate: (type: "one_off" | "recurring") => void;
  onSelect: (id: string) => void;
  /** Edit opens the link's editor; delete opens its confirmation, both in the links panel. */
  onRowAction: (id: string, action: "edit" | "delete") => void;
  onClose: () => void;
}

export function CalendarSchedulingManager({
  sidebarVisible,
  pinned,
  hourCycle,
  links,
  loading = false,
  error,
  onRetry,
  onPinnedChange,
  onCreate,
  onSelect,
  onRowAction,
  onClose,
}: CalendarSchedulingManagerProps) {
  const t = useT();
  const availabilityNow = useSchedulingAvailabilityTime(links);
  const [unavailableExpanded, setUnavailableExpanded] = useState(false);
  const unavailable = links.filter(
    (link) => !schedulingLinkAcceptsBookings(link, availabilityNow),
  );
  const paneRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229)
        return;
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest(
          '[role="dialog"],[role="alertdialog"],[role="menu"],[role="combobox"],[role="listbox"],input,textarea,select,[contenteditable="true"]',
        )
      )
        return;
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (
        event.key.toLowerCase() === "s" &&
        !event.repeat &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey
      ) {
        event.preventDefault();
        event.stopPropagation();
        onCreate("one_off");
      }
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [onClose, onCreate]);
  return (
    <aside
      ref={paneRef}
      className="calendar-scheduling-manager"
      data-sidebar-visible={sidebarVisible}
      data-pinned={pinned}
      aria-label={t("calendarStudio.scheduling.title")}
      aria-busy={loading}
    >
      <header className="calendar-scheduling-manager-header">
        <h2>{t("calendarStudio.scheduling.title")}</h2>
        <div className="calendar-scheduling-manager-controls">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t(
              pinned
                ? "calendarStudio.scheduling.unpin"
                : "calendarStudio.scheduling.pin",
            )}
            title={t(
              pinned
                ? "calendarStudio.scheduling.unpin"
                : "calendarStudio.scheduling.pin",
            )}
            aria-pressed={pinned}
            onClick={() => onPinnedChange(!pinned)}
          >
            {pinned ? <IconPinnedOff size={18} /> : <IconPin size={18} />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("calendarStudio.close")}
            title={t("calendarStudio.close")}
            onClick={onClose}
          >
            <IconChevronsLeft size={18} />
          </Button>
        </div>
      </header>
      <CalendarSchedulingManagerIntro onCreate={onCreate} />
      {error ? (
        <div className="calendar-scheduling-manager-error" role="alert">
          <p>{error}</p>
          {onRetry ? (
            <Button type="button" variant="ghost" onClick={onRetry}>
              {t("calendarStudio.retry")}
            </Button>
          ) : null}
        </div>
      ) : null}
      <div className="calendar-scheduling-manager-groups">
        {(["recurring", "one_off"] as const).map((type) => {
          const rows = links.filter(
            (link) =>
              link.availabilityType === type &&
              schedulingLinkAcceptsBookings(link, availabilityNow),
          );
          return rows.length ? (
            <section key={type}>
              <h3>
                {t(
                  type === "recurring"
                    ? "calendarStudio.scheduling.recurringLinks"
                    : "calendarStudio.scheduling.oneOffLinks",
                )}
              </h3>
              {rows.map((link) => (
                <SchedulingManagerRow
                  key={link.id}
                  link={link}
                  active
                  hourCycle={hourCycle}
                  onSelect={onSelect}
                  onRowAction={onRowAction}
                />
              ))}
            </section>
          ) : null;
        })}
        {unavailable.length > 0 && (
          <section>
            <h3>
              <button
                type="button"
                className="calendar-scheduling-manager-unavailable-toggle"
                aria-expanded={unavailableExpanded}
                aria-controls="calendar-scheduling-unavailable-links"
                onClick={() => setUnavailableExpanded((value) => !value)}
              >
                <IconChevronRight
                  size={14}
                  aria-hidden="true"
                  style={{
                    transform: unavailableExpanded
                      ? "rotate(90deg)"
                      : undefined,
                  }}
                />
                {t("calendarStudio.scheduling.unavailableLinks")}
              </button>
            </h3>
            {unavailableExpanded && (
              <div id="calendar-scheduling-unavailable-links">
                {unavailable.map((link) => (
                  <SchedulingManagerRow
                    key={link.id}
                    link={link}
                    active={false}
                    hourCycle={hourCycle}
                    unavailable
                    onSelect={onSelect}
                    onRowAction={onRowAction}
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </aside>
  );
}

function SchedulingManagerRow({
  link,
  active = true,
  unavailable = false,
  hourCycle,
  onSelect,
  onRowAction,
}: {
  link: CalendarSchedulingLink;
  active?: boolean;
  unavailable?: boolean;
  hourCycle?: CalendarTimeRangeHourCycle | undefined;
  onSelect: (id: string) => void;
  onRowAction: (id: string, action: "edit" | "delete") => void;
}) {
  const t = useT();
  const [menuOpen, setMenuOpen] = useState(false);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const copy = async (text: string, doneKey: string) => {
    try {
      if (!navigator.clipboard?.writeText) {
        sonnerToast.error(t("calendarStudio.scheduling.copyLinkFailed"));
        return;
      }
      await navigator.clipboard.writeText(text);
      if (!mountedRef.current) return;
      sonnerToast.success(t(doneKey));
    } catch {
      if (!mountedRef.current) return;
      sonnerToast.error(t("calendarStudio.scheduling.copyLinkFailed"));
    }
  };
  const copyLink = () =>
    void copy(
      schedulingLinkPublicUrl(link),
      "calendarStudio.scheduling.bookingLinkCopied",
    );
  const snippet = schedulingLinkSnippetText(link, hourCycle, {
    locale: calendarPreferredLocale(),
    translate: t,
  });
  const bookingUrl = schedulingLinkPublicUrl(link);
  return (
    <div
      className="calendar-scheduling-manager-row"
      data-menu-open={menuOpen || undefined}
    >
      <button
        type="button"
        className="calendar-scheduling-manager-link"
        onClick={() => onSelect(link.id)}
      >
        <span className="calendar-scheduling-manager-link-title">
          {link.title}
        </span>
        <span className="calendar-scheduling-manager-link-meta">
          <SchedulingLinkDuration minutes={link.durationMinutes} />
          <span
            className={`calendar-scheduling-manager-link-status${active ? " is-active" : ""}`}
          >
            {t(
              active
                ? "calendarStudio.scheduling.active"
                : "calendarStudio.scheduling.inactive",
            )}
          </span>
        </span>
      </button>
      <a className="calendar-scheduling-manager-link-url" href={bookingUrl}>
        {bookingUrl}
      </a>
      <div className="calendar-scheduling-manager-row-actions">
        {unavailable ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("calendarStudio.scheduling.delete")}
            title={t("calendarStudio.scheduling.delete")}
            onClick={() => onRowAction(link.id, "delete")}
          >
            <IconTrash size={16} aria-hidden="true" />
          </Button>
        ) : (
          <>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("calendarStudio.scheduling.copySchedulingLink")}
              title={t("calendarStudio.scheduling.copySchedulingLink")}
              onClick={copyLink}
            >
              <IconLink size={16} aria-hidden="true" />
            </Button>
            <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("calendarStudio.scheduling.moreActions")}
                >
                  <IconDots size={16} aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" side="right">
                <DropdownMenuItem onSelect={copyLink}>
                  {t("calendarStudio.scheduling.copySchedulingLink")}
                </DropdownMenuItem>
                {snippet ? (
                  <DropdownMenuItem
                    onSelect={() =>
                      void copy(
                        snippet,
                        "calendarStudio.scheduling.snippetCopied",
                      )
                    }
                  >
                    {t("calendarStudio.scheduling.copySnippet")}
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => onRowAction(link.id, "edit")}>
                  {t("calendarStudio.scheduling.editTitle")}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive"
                  onSelect={() => onRowAction(link.id, "delete")}
                >
                  {t("calendarStudio.scheduling.delete")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </div>
    </div>
  );
}

function SchedulingLinkDuration({ minutes }: { minutes: number }) {
  const t = useT();
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  const label =
    minutes == null || minutes === -1
      ? t("calendarStudio.scheduling.timeRangeDuration")
      : hours === 0
        ? t("calendarStudio.durationMinutes", { minutes })
        : remaining === 0
          ? t(
              hours === 1
                ? "calendarStudio.scheduling.durationHour"
                : "calendarStudio.scheduling.durationHours",
              { hours },
            )
          : t("calendarStudio.scheduling.durationHoursMinutes", {
              hours,
              minutes: remaining,
            });
  return (
    <span className="calendar-scheduling-manager-link-duration">{label}</span>
  );
}
