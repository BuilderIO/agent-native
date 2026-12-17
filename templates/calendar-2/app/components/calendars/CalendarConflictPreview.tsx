import { useT } from "@agent-native/core/client/i18n";
import type { CalendarHourCycle } from "@shared/calendar-view-settings";
import { IconAlertTriangle, IconArrowBackUp, IconCheck } from "@tabler/icons-react";
import type { KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { cachedDateTimeFormat, resolveValidTimeZone } from "@/lib/cached-intl";
import { calendarPreferredLocale } from "@/lib/calendar-dates";
import type {
  ConflictPreviewAlternative,
  EventConflictPreviewAnalysis,
} from "@/lib/conflict-preview";
import "./conflict-preview.css";

export interface CalendarConflictPreviewProps {
  analysis: EventConflictPreviewAnalysis;
  timeZone: string;
  hourCycle?: CalendarHourCycle | undefined;
  activeOptionId: string | null;
  canUndo: boolean;
  isSaving: boolean;
  onPreviewOption: (option: ConflictPreviewAlternative) => void;
  onHoverOption?: ((option: ConflictPreviewAlternative | null) => void) | undefined;
  onUndo: () => void;
  onCancelPreview: () => void;
  onSavePreview: () => void;
}

function formatTimeRange(
  startIso: string,
  endIso: string,
  timeZone: string,
  hourCycle?: CalendarHourCycle,
  includeWeekday = false,
): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return `${startIso} - ${endIso}`;
  }
  const locale = calendarPreferredLocale();
  const resolvedZone = resolveValidTimeZone(timeZone);
  const timeFmt = cachedDateTimeFormat(locale, {
    timeZone: resolvedZone,
    hour: "numeric",
    minute: "2-digit",
    ...(hourCycle ? { hourCycle } : {}),
  });
  if (!includeWeekday) {
    return `${timeFmt.format(start)} - ${timeFmt.format(end)}`;
  }
  const dayFmt = cachedDateTimeFormat(locale, {
    timeZone: resolvedZone,
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  return `${dayFmt.format(start)}, ${timeFmt.format(start)} - ${timeFmt.format(end)}`;
}

export function CalendarConflictPreview({
  analysis,
  timeZone,
  hourCycle,
  activeOptionId,
  canUndo,
  isSaving,
  onPreviewOption,
  onHoverOption,
  onUndo,
  onCancelPreview,
  onSavePreview,
}: CalendarConflictPreviewProps) {
  const t = useT();
  const activeOption =
    analysis.alternatives.find((option) => option.id === activeOptionId) ??
    null;

  const handleOptionKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (event.key === "Escape" && activeOptionId) {
      event.preventDefault();
      event.stopPropagation();
      onCancelPreview();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const container = event.currentTarget.closest(
        '[data-testid="calendar-conflict-preview-options"]',
      );
      if (!container) return;
      const buttons = Array.from(
        container.querySelectorAll<HTMLButtonElement>(
          "button:not(:disabled)",
        ),
      );
      if (buttons.length < 2) return;
      event.preventDefault();
      const delta = event.key === "ArrowDown" ? 1 : -1;
      const next = buttons[(index + delta + buttons.length) % buttons.length];
      next?.focus();
    }
  };

  return (
    <section
      aria-label={t("calendarConflictPreview.title")}
      className="calendar-conflict-preview"
      data-testid="calendar-conflict-preview"
    >
      <div className="calendar-conflict-preview-header">
        <span className="calendar-conflict-preview-title">
          <IconAlertTriangle aria-hidden="true" size={14} />
          <span>{t("calendarConflictPreview.title")}</span>
        </span>
        <span
          className="calendar-conflict-preview-badge"
          data-testid="conflict-preview-overlap-count"
        >
          {analysis.overlappingEvents.length === 1
            ? t("calendarConflictPreview.overlapCountOne")
            : t("calendarConflictPreview.overlapCountMany", {
                count: analysis.overlappingEvents.length,
              })}
        </span>
      </div>

      <div className="calendar-conflict-preview-section">
        <span className="calendar-conflict-preview-label">
          {t("calendarConflictPreview.overlappingEventsLabel")}
        </span>
        <ul
          className="calendar-conflict-preview-overlaps"
          data-testid="conflict-preview-overlaps"
        >
          {analysis.overlappingEvents.map((overlap) => (
            <li
              key={overlap.id}
              className="calendar-conflict-preview-overlap-item"
            >
              <span
                className="calendar-conflict-preview-overlap-title"
                data-user-content=""
              >
                {overlap.title}
              </span>
              <span className="calendar-conflict-preview-overlap-time">
                {formatTimeRange(
                  overlap.startAt,
                  overlap.endAt,
                  timeZone,
                  hourCycle,
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div
        className="calendar-conflict-preview-meta-row"
        data-testid="conflict-preview-organizer"
      >
        <span className="calendar-conflict-preview-label">
          {t("calendarConflictPreview.organizerAccountLabel")}
        </span>
        <span
          className="calendar-conflict-preview-meta-value"
          data-user-content=""
        >
          {[analysis.organizerLabel, analysis.calendarName]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </div>

      {analysis.affectedAttendees.length > 0 ? (
        <div className="calendar-conflict-preview-section">
          <span className="calendar-conflict-preview-label">
            {t("calendarConflictPreview.affectedAttendeesLabel", {
              count: analysis.affectedAttendees.length,
            })}
          </span>
          <ul
            className="calendar-conflict-preview-attendees"
            data-testid="conflict-preview-attendees"
          >
            {analysis.affectedAttendees.map((attendee) => (
              <li
                key={attendee.email}
                className="calendar-conflict-preview-attendee-item"
              >
                <span data-user-content="">
                  {attendee.displayName
                    ? `${attendee.displayName} (${attendee.email})`
                    : attendee.email}
                </span>
                <span className="calendar-conflict-preview-attendee-status">
                  {attendee.self
                    ? t("calendarConflictPreview.youLabel")
                    : attendee.responseStatus === "accepted"
                      ? t("calendarStudio.responseaccepted")
                      : attendee.responseStatus === "declined"
                        ? t("calendarStudio.responsedeclined")
                        : attendee.responseStatus === "tentative"
                          ? t("calendarStudio.responsetentative")
                          : t("calendarStudio.responseneedsAction")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p
        className="calendar-conflict-preview-availability-note"
        data-testid="conflict-preview-availability-note"
      >
        {analysis.unknownAvailabilityCount > 0
          ? analysis.unknownAvailabilityCount === 1
            ? t("calendarConflictPreview.unknownAvailabilityNoteOne")
            : t("calendarConflictPreview.unknownAvailabilityNoteMany", {
                count: analysis.unknownAvailabilityCount,
              })
          : t("calendarConflictPreview.localOnlyNote")}
      </p>

      {analysis.alternatives.length > 0 ? (
        <div
          className="calendar-conflict-preview-options"
          data-testid="calendar-conflict-preview-options"
          role="group"
          aria-label={t("calendarConflictPreview.alternativesLabel")}
        >
          <span className="calendar-conflict-preview-label">
            {t("calendarConflictPreview.alternativesLabel")}
          </span>
          {analysis.alternatives.map((option, idx) => {
            const isActive = option.id === activeOptionId;
            return (
              <button
                key={option.id}
                type="button"
                className="calendar-conflict-preview-option"
                data-testid={`conflict-preview-option-${option.index}`}
                data-active={isActive ? "true" : undefined}
                aria-pressed={isActive}
                disabled={!analysis.canEdit || isSaving}
                onClick={() => onPreviewOption(option)}
                onMouseEnter={() => onHoverOption?.(option)}
                onMouseLeave={() => onHoverOption?.(null)}
                onFocus={() => onHoverOption?.(option)}
                onBlur={() => onHoverOption?.(null)}
                onKeyDown={(event) => handleOptionKeyDown(event, idx)}
              >
                <span className="calendar-conflict-preview-option-main">
                  <span className="calendar-conflict-preview-option-index">
                    {option.index}
                  </span>
                  <span className="calendar-conflict-preview-option-time">
                    {formatTimeRange(
                      option.startAt,
                      option.endAt,
                      timeZone,
                      hourCycle,
                      option.dayOffset !== 0,
                    )}
                  </span>
                </span>
                <span className="calendar-conflict-preview-option-tag">
                  {isActive ? (
                    <>
                      <IconCheck aria-hidden="true" size={12} />
                      {t("calendarConflictPreview.previewing")}
                    </>
                  ) : (
                    t("calendarConflictPreview.previewOption")
                  )}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="calendar-conflict-preview-availability-note">
          {t("calendarConflictPreview.noAlternatives")}
        </p>
      )}

      {activeOption ? (
        <div
          className="calendar-conflict-preview-draft-bar"
          data-testid="conflict-preview-draft-bar"
        >
          <p
            className="calendar-conflict-preview-draft-status"
            data-testid="conflict-preview-draft-status"
            role="status"
          >
            {t("calendarConflictPreview.unsentDraftNotice", {
              option: activeOption.index,
            })}
          </p>
          <div className="calendar-conflict-preview-actions">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              data-testid="conflict-preview-undo"
              disabled={!canUndo || isSaving}
              onClick={onUndo}
            >
              <IconArrowBackUp aria-hidden="true" size={12} className="me-1" />
              {t("calendarConflictPreview.undo")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              data-testid="conflict-preview-cancel"
              disabled={isSaving}
              onClick={onCancelPreview}
            >
              {t("calendarStudio.cancel")}
            </Button>
            <Button
              type="button"
              variant="default"
              size="xs"
              data-testid="conflict-preview-save"
              disabled={!analysis.canEdit || isSaving}
              onClick={onSavePreview}
            >
              {isSaving ? t("calendarStudio.saving") : t("calendarStudio.save")}
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
