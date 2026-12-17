import { useT } from "@agent-native/core/client/i18n";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";

import "./CalendarInitialSkeleton.css";

const WEEK_COLUMNS = 7;
const HOUR_ROWS = 12;
const MINI_WEEKS = 5;

const SKELETON_EVENTS: ReadonlyArray<{
  column: number;
  top: number;
  height: number;
  titleWidth: string;
  timeWidth?: string;
}> = [
  { column: 0, top: 62, height: 42, titleWidth: "68%" },
  { column: 1, top: 24, height: 64, titleWidth: "74%", timeWidth: "46%" },
  { column: 1, top: 172, height: 44, titleWidth: "60%" },
  { column: 2, top: 96, height: 88, titleWidth: "80%", timeWidth: "52%" },
  { column: 2, top: 256, height: 42, titleWidth: "56%" },
  { column: 3, top: 48, height: 44, titleWidth: "72%" },
  { column: 3, top: 148, height: 66, titleWidth: "64%", timeWidth: "44%" },
  { column: 4, top: 102, height: 44, titleWidth: "76%" },
  { column: 4, top: 214, height: 84, titleWidth: "66%", timeWidth: "48%" },
  { column: 5, top: 68, height: 52, titleWidth: "58%" },
];

export function CalendarInitialSidebar({
  inShell = false,
}: { inShell?: boolean } = {}) {
  const className = inShell
    ? "calendar-initial-rail calendar-left-rail"
    : "calendar-initial-rail";
  return (
    <aside className={className} aria-hidden="true">
      <div className="calendar-initial-mini">
        <div className="calendar-initial-mini-head">
          <span className="calendar-initial-block calendar-initial-pulse w-20" />
          <div className="calendar-initial-mini-nav">
            <span className="calendar-initial-mini-nav-icon calendar-initial-pulse">
              <IconChevronLeft size={14} aria-hidden="true" />
            </span>
            <span className="calendar-initial-mini-nav-icon calendar-initial-pulse">
              <IconChevronRight size={14} aria-hidden="true" />
            </span>
          </div>
        </div>
        <div className="calendar-initial-mini-grid">
          {Array.from({ length: MINI_WEEKS * WEEK_COLUMNS }, (_, index) => (
            <span
              className="calendar-initial-mini-cell calendar-initial-pulse"
              key={index}
            />
          ))}
        </div>
      </div>
      <div className="calendar-initial-list">
        {Array.from({ length: 6 }, (_, index) => (
          <div className="calendar-initial-list-row" key={index}>
            <span className="calendar-initial-checkbox calendar-initial-pulse" />
            <span
              className="calendar-initial-block calendar-initial-pulse"
              style={{ width: `${56 + ((index * 17) % 34)}%` }}
            />
          </div>
        ))}
      </div>
    </aside>
  );
}

export function CalendarInitialSkeleton() {
  const t = useT();
  const label = t("calendarStudio.loadingCalendar", {
    defaultValue: "Loading calendar",
  });
  return (
    <div
      className="calendar-initial-skeleton"
      role="status"
      aria-live="polite"
      aria-label={label}
      data-testid="calendar-initial-skeleton"
    >
      <CalendarInitialSidebar />

      <main className="calendar-initial-main calendar-main">
        <div className="calendar-initial-toolbar">
          <div className="calendar-initial-toolbar-left">
            <span className="calendar-initial-icon-box calendar-initial-pulse" />
            <span className="calendar-initial-icon-box calendar-initial-mobile-only calendar-initial-pulse" />
            <span className="calendar-initial-icon-box calendar-initial-mobile-only calendar-initial-pulse" />
          </div>
          <div className="calendar-initial-toolbar-right">
            <span className="calendar-initial-pill calendar-initial-pulse w-14" />
            <span className="calendar-initial-pill calendar-initial-pulse w-12" />
            <span className="calendar-initial-pill calendar-initial-pulse w-11" />
            <span className="calendar-initial-icon-box calendar-initial-pulse" />
          </div>
        </div>
        <div className="calendar-initial-title-row calendar-initial-desktop-only">
          <span className="calendar-initial-title-bar calendar-initial-pulse" />
        </div>
        <div className="calendar-initial-mobile-heading">
          <span className="calendar-initial-title-bar calendar-initial-pulse" />
        </div>
        <div className="calendar-initial-week-head">
          <span className="calendar-initial-tz-bar calendar-initial-pulse" />
          {Array.from({ length: WEEK_COLUMNS }, (_, index) => (
            <div
              className="calendar-initial-day-head"
              data-today={index === 3 ? "true" : undefined}
              key={index}
            >
              <span className="calendar-initial-block calendar-initial-pulse w-6" />
              <span className="calendar-initial-day-num calendar-initial-pulse" />
            </div>
          ))}
        </div>
        <div className="calendar-initial-allday">
          <span className="calendar-initial-block calendar-initial-pulse w-7 justify-self-end me-2" />
          {Array.from({ length: WEEK_COLUMNS }, (_, index) => (
            <div className="calendar-initial-allday-cell" key={index}>
              {index === 1 || index === 4 ? (
                <span className="calendar-initial-allday-pill calendar-initial-pulse" />
              ) : null}
            </div>
          ))}
        </div>
        <div className="calendar-initial-hours">
          <div className="calendar-initial-gutter">
            {Array.from({ length: HOUR_ROWS }, (_, index) => (
              <span
                className="calendar-initial-hour-label calendar-initial-pulse"
                key={index}
              />
            ))}
          </div>
          {Array.from({ length: WEEK_COLUMNS }, (_, columnIndex) => (
            <div className="calendar-initial-column" key={columnIndex}>
              {columnIndex === 3 ? (
                <span className="calendar-initial-now-line" />
              ) : null}
              {SKELETON_EVENTS.filter(
                (item) => item.column === columnIndex,
              ).map((item) => (
                <div
                  className="calendar-initial-event-card calendar-initial-pulse"
                  key={`${item.column}-${item.top}`}
                  style={{
                    top: `${item.top}px`,
                    height: `${item.height}px`,
                  }}
                >
                  <span
                    className="calendar-initial-event-line"
                    style={{ width: item.titleWidth }}
                  />
                  {item.timeWidth ? (
                    <span
                      className="calendar-initial-event-line subtle"
                      style={{ width: item.timeWidth }}
                    />
                  ) : null}
                </div>
              ))}
            </div>
          ))}
        </div>
      </main>

      <aside
        className="calendar-initial-rail calendar-initial-rail-right"
        aria-hidden="true"
      >
        <div className="calendar-initial-tabs">
          <span className="calendar-initial-block calendar-initial-pulse w-14" />
          <span className="calendar-initial-block calendar-initial-pulse w-12" />
        </div>
        <span className="calendar-initial-block calendar-initial-pulse w-4/5" />
        <span className="calendar-initial-block calendar-initial-pulse w-3/5" />
        <div className="calendar-initial-rail-card calendar-initial-pulse" />
        <div className="calendar-initial-rail-card short calendar-initial-pulse" />
      </aside>
    </div>
  );
}
