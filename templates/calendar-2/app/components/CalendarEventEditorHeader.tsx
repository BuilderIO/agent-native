import { useT } from "@agent-native/core/client/i18n";
import {
  MenuRadioGroup,
  MenuRadioItem,
} from "@/components/ui/base-ui/menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { CalendarWeekStartsOn } from "@shared/calendar-view-settings";
import type { CalendarEvent } from "@shared/types";
import {
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconCopyPlus,
  IconDots,
  IconEye,
  IconEyeOff,
  IconHelpCircle,
  IconMail,
  IconScissors,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import { Fragment, useSyncExternalStore } from "react";

import type { EventEditorType } from "@/components/calendar-event-helpers";
import { EventHeaderGoToButton } from "@/components/CalendarEventGoToButton";
import {
  overlayParticipantsOf,
  useParticipantOverlayControls,
} from "@/components/calendars/participant-overlay-context";
import {
  EditorMenu,
  EditorCommand,
  EditorMenuSeparator,
} from "@/components/house/EditorMenu";
import { Button } from "@/components/house/forms";
import { useIsHouseSkin } from "@/components/house/kit";
import { ButtonBase } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { calendarPlatformShortcutText } from "@/lib/calendar-keyboard-shortcuts";
import {
  isCalendarPhoneViewport,
  subscribeCalendarViewport,
} from "@/lib/calendar-phone-viewport";

import {
  canEmailSelectedEvent,
  emailSelectedEvent,
} from "./shortcuts/calendar-event-email";

import "./CalendarEventEditorHeader.css";

function subscribePhone(callback: () => void) {
  return subscribeCalendarViewport(callback);
}

// The editor lives in a side panel on a phone with no Escape key and no outside click to
// cancel with, so it carries its own Close there.
function usePhoneWidth() {
  return useSyncExternalStore(
    subscribePhone,
    isCalendarPhoneViewport,
    () => false,
  );
}

export type EventEditorEventActions = {
  copy: () => void;
  cut: () => void;
  duplicate: () => void;
};

const eventTypeGroups: EventEditorType[][] = [
  ["event"],
  ["focusTime", "outOfOffice", "birthday"],
  ["availabilityHold"],
];

const eventTypeTooltipKeys: Partial<Record<EventEditorType, string>> = {
  focusTime: "calendarStudio.focusTimeTooltip",
  outOfOffice: "calendarStudio.outOfOfficeTooltip",
  birthday: "calendarStudio.birthdayTooltip",
};

export function EventTypeMenu({
  value,
  labels,
  canChange,
  onSelect,
}: {
  value: EventEditorType;
  labels: Record<EventEditorType, string>;
  canChange: boolean;
  onSelect: (type: EventEditorType) => void;
}) {
  const house = useIsHouseSkin();
  const Trigger = house ? Button : ButtonBase;
  const t = useT();
  const items = (
    <TooltipProvider delayDuration={0}>
      {eventTypeGroups.map((group, groupIndex) => (
        <Fragment key={group.join("-")}>
          {groupIndex > 0 ? <EditorMenuSeparator /> : null}
          {group.map((type) => {
            const tooltipKey = eventTypeTooltipKeys[type];
            const unavailable = type === value ? false : !canChange;
            const help = tooltipKey ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    className="calendar-event-editor-menu-info"
                    aria-label={t(tooltipKey)}
                  >
                    <IconHelpCircle size={12} aria-hidden="true" />
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top">{t(tooltipKey)}</TooltipContent>
              </Tooltip>
            ) : null;
            const choose = () => onSelect(type);
            if (house) {
              const choice = (
                <MenuRadioItem
                  key={type}
                  indicator="check"
                  value={type}
                  closeOnClick
                  disabled={unavailable}
                  aria-description={tooltipKey ? t(tooltipKey) : undefined}
                  onClick={choose}
                >
                  {labels[type]}
                </MenuRadioItem>
              );
              return tooltipKey ? (
                <Tooltip key={type}>
                  <TooltipTrigger asChild>{choice}</TooltipTrigger>
                  <TooltipContent side="top">{t(tooltipKey)}</TooltipContent>
                </Tooltip>
              ) : (
                choice
              );
            }
            return (
              <DropdownMenuItem
                key={type}
                className="calendar-event-editor-type-item"
                disabled={unavailable}
                onSelect={choose}
              >
                <span>{labels[type]}</span>
                {help}{" "}
                {value === type ? (
                  <IconCheck
                    size={14}
                    className="calendar-event-editor-type-check"
                    aria-hidden="true"
                  />
                ) : null}
              </DropdownMenuItem>
            );
          })}
        </Fragment>
      ))}
    </TooltipProvider>
  );
  return (
    <EditorMenu
      width={200}
      trigger={
        <Trigger
          className="calendar-event-editor-kind calendar-event-editor-kind-button"
          type="button"
          variant="ghost"
          size="sm"
          aria-label={t("calendarStudio.eventType")}
        >
          <div>{labels[value]}</div>
          <IconChevronDown size={12} aria-hidden="true" />
        </Trigger>
      }
      align="start"
      className="calendar-event-editor-type-menu"
    >
      {house ? <MenuRadioGroup value={value}>{items}</MenuRadioGroup> : items}
    </EditorMenu>
  );
}

export function EventEditorHeaderActions({
  event,
  canModify,
  saving,
  actions,
  onDelete,
  onClose,
  onGoToEvent,
  timeZone,
  weekStartsOn,
  hiddenWeekdays,
  showClose = false,
  showDone = false,
  doneLabel,
  autoFocusDone = true,
  draftCommit,
}: {
  event: CalendarEvent | null;
  canModify: boolean;
  saving: boolean;
  actions?: EventEditorEventActions;
  onDelete: () => void;
  onClose: () => void;
  onGoToEvent?: (() => void) | undefined;
  timeZone?: string | undefined;
  weekStartsOn?: CalendarWeekStartsOn | undefined;
  hiddenWeekdays?: readonly number[] | undefined;
  showClose?: boolean;
  showDone?: boolean;
  doneLabel?: string | undefined;
  autoFocusDone?: boolean;
  draftCommit?:
    | {
        create: boolean;
        submit: () => void;
        cancel: () => void;
      }
    | undefined;
}) {
  const t = useT();
  const phone = usePhoneWidth();
  const participantOverlays = useParticipantOverlayControls();
  const nonSelfAttendeeCount =
    event?.attendees?.filter(
      (attendee) =>
        !attendee.self &&
        !attendee.resource &&
        typeof attendee.email === "string",
    ).length ?? 0;
  const canEmail = event ? canEmailSelectedEvent([event]) : false;
  const selfAttendee = event?.attendees?.find((attendee) => attendee.self);
  const removeOnly = Boolean(
    selfAttendee && !selfAttendee.organizer && event?.organizerSelf !== true,
  );
  const canDelete = event !== null && canModify;
  const hasMenuActions = draftCommit || canEmail || canDelete;
  return (
    <div className="calendar-event-editor-header-actions">
      <EventHeaderGoToButton
        event={event}
        onGoToEvent={onGoToEvent}
        timeZone={timeZone}
        weekStartsOn={weekStartsOn}
        hiddenWeekdays={hiddenWeekdays}
      />
      {hasMenuActions ? (
        <EditorMenu
          width={200}
          align="end"
          className="calendar-event-editor-more-menu"
          trigger={
            <Button
              className="calendar-icon-button"
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("calendarStudio.moreEventActions")}
            >
              <IconDots size={15} aria-hidden="true" />
            </Button>
          }
        >
          {draftCommit ? (
            <>
              <EditorCommand onSelect={draftCommit.submit} disabled={saving}>
                {t(
                  draftCommit.create
                    ? "calendarStudio.create"
                    : "calendarStudio.save",
                )}
              </EditorCommand>
              <EditorCommand onSelect={draftCommit.cancel} disabled={saving}>
                {t("calendarStudio.cancel")}
              </EditorCommand>
              {canEmail || canDelete ? <EditorMenuSeparator /> : null}
            </>
          ) : null}
          {canEmail && event ? (
            <>
              <EditorCommand
                onSelect={() => emailSelectedEvent(event)}
                icon={<IconMail size={14} aria-hidden="true" />}
                shortcut={t("calendarStudio.emailParticipantsShortcut")}
              >
                {t("calendarStudio.emailParticipants", {
                  count: nonSelfAttendeeCount,
                })}
              </EditorCommand>
              {participantOverlays ? (
                <EditorCommand
                  onSelect={() => participantOverlays.toggle(event)}
                  icon={
                    participantOverlays.isShowingAll(event) ? (
                      <IconEyeOff size={14} aria-hidden="true" />
                    ) : (
                      <IconEye size={14} aria-hidden="true" />
                    )
                  }
                  shortcut={t("calendarStudio.overlayParticipantsShortcut")}
                >
                  {t(
                    participantOverlays.isShowingAll(event)
                      ? "calendarStudio.hideParticipantOverlays"
                      : "calendarStudio.showParticipantOverlays",
                    { count: overlayParticipantsOf(event).length },
                  )}
                </EditorCommand>
              ) : null}
            </>
          ) : null}
          {canDelete && actions ? (
            <>
              {canEmail ? <EditorMenuSeparator /> : null}
              <EditorCommand
                onSelect={actions.cut}
                icon={<IconScissors size={14} aria-hidden="true" />}
                shortcut={calendarPlatformShortcutText(
                  t("calendarStudio.cutShortcut"),
                )}
              >
                {t("calendarStudio.cut")}
              </EditorCommand>
              <EditorCommand
                onSelect={actions.copy}
                icon={<IconCopy size={14} aria-hidden="true" />}
                shortcut={calendarPlatformShortcutText(
                  t("calendarStudio.copyShortcut"),
                )}
              >
                {t("calendarStudio.copy")}
              </EditorCommand>
              <EditorCommand
                onSelect={actions.duplicate}
                icon={<IconCopyPlus size={14} aria-hidden="true" />}
                shortcut={calendarPlatformShortcutText(
                  t("calendarStudio.duplicateShortcut"),
                )}
              >
                {t("calendarStudio.duplicate")}
              </EditorCommand>
            </>
          ) : null}
          {canDelete ? (
            <>
              {canEmail || actions ? <EditorMenuSeparator /> : null}
              <EditorCommand
                danger
                onSelect={onDelete}
                icon={<IconTrash size={14} aria-hidden="true" />}
                shortcut={t("calendarStudio.deleteKey")}
              >
                {removeOnly
                  ? t("calendarStudio.removeEvent")
                  : t("calendarStudio.deleteEventMenuItem")}
              </EditorCommand>
            </>
          ) : null}
        </EditorMenu>
      ) : null}
      {phone && canDelete ? (
        <Button
          className="calendar-icon-button calendar-event-editor-header-delete"
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={
            removeOnly
              ? t("calendarStudio.removeEvent")
              : t("calendarStudio.deleteEventMenuItem")
          }
          disabled={saving}
          onClick={onDelete}
        >
          <IconTrash size={15} aria-hidden="true" />
        </Button>
      ) : null}
      {showDone ? (
        <Button
          type="button"
          autoFocus={autoFocusDone}
          variant="ghost"
          size="sm"
          disabled={saving}
          onClick={draftCommit?.create ? draftCommit.submit : onClose}
        >
          {doneLabel ?? t("calendarStudio.done")}
        </Button>
      ) : showClose || phone ? (
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                className="calendar-icon-button calendar-event-editor-header-close"
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t("calendarStudio.close")}
                disabled={saving}
                onClick={onClose}
              >
                <IconX size={15} aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">
              {t("calendarStudio.close")}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : null}
    </div>
  );
}
