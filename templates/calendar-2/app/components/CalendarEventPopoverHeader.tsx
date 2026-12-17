import { useT } from "@agent-native/core/client/i18n";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { GoogleEventColorId } from "@shared/event-colors";
import type { CalendarEvent } from "@shared/types";
import {
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconCopyPlus,
  IconDots,
  IconEye,
  IconEyeOff,
  IconLayoutSidebarRight,
  IconMail,
  IconScissors,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import type { ReactElement } from "react";

import { EventHeaderGoToButton } from "@/components/CalendarEventGoToButton";
import { useCalendarEventPopoverDrag } from "@/components/calendars/calendar-event-popover-drag";
import {
  overlayParticipantsOf,
  useParticipantOverlayControls,
} from "@/components/calendars/participant-overlay-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/house/ActionMenu";
import { Button } from "@/components/house/forms";
import { useIsHouseSkin } from "@/components/house/kit";
import { ButtonBase } from "@/components/ui/button";

// The colour rows reuse the context menu's swatch rules, so its stylesheet has to come with the
// header: the popover is its own lazily loaded chunk and never mounts the context menu.
import "./context-menu/CalendarEventContextMenu.css";
// The menus below sit on the editor layer so the phone event panel cannot cover them.
import "./CalendarEventEditorLayer.css";
import { calendarPlatformShortcutText } from "@/lib/calendar-keyboard-shortcuts";

type PopoverEventKind = "event" | "focusTime" | "outOfOffice" | "birthday";

const KIND_BY_EVENT_TYPE: Partial<
  Record<NonNullable<CalendarEvent["eventType"]>, PopoverEventKind>
> = {
  default: "event",
  focusTime: "focusTime",
  outOfOffice: "outOfOffice",
  birthday: "birthday",
};

function HeaderTip({
  label,
  children,
}: {
  label: string;
  children: ReactElement;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}

export function participantEmailUrl(event: CalendarEvent) {
  const recipients = Array.from(
    new Set(
      (event.attendees ?? [])
        .filter((attendee) => attendee.self !== true && !attendee.resource)
        .map((attendee) => attendee.email.trim())
        .filter((email) => /^[^@\s,;?&]+@[^@\s,;?&]+$/u.test(email)),
    ),
  );
  if (recipients.length === 0) return null;
  const subject = event.title
    ? `?subject=${encodeURIComponent(event.title)}`
    : "";
  return {
    href: `mailto:${recipients.join(",")}${subject}`,
    count: recipients.length,
  };
}

export function CalendarEventPopoverHeader({
  event,
  canEdit = false,
  canDelete,
  canCopy = canEdit,
  canChangeKind = false,
  onDelete,
  onCut,
  onCopy,
  onDuplicate,
  onEmailParticipants,
  onGoToEvent,
  onOpenInSidePanel,
  onClose,
  variant = "full",
}: {
  event?: CalendarEvent;
  canEdit?: boolean;
  canDelete: boolean;
  canCopy?: boolean;
  canChangeKind?: boolean;
  onDelete: () => void;
  onCut?: () => void;
  onCopy?: () => void;
  onDuplicate?: () => void;
  onEmailParticipants?: (href: string) => void;
  onSetEventColor?: (event: CalendarEvent, colorId: GoogleEventColorId) => void;
  /** Puts the event back on its calendar's colour. */
  onUseCalendarColor?: (event: CalendarEvent) => void;
  onGoToEvent?: () => void;
  onOpenInSidePanel?: (() => void) | undefined;
  onClose: () => void;
  variant?: "full" | "label";
}) {
  const t = useT();
  const house = useIsHouseSkin();
  const Trigger = house ? Button : ButtonBase;
  const participantOverlays = useParticipantOverlayControls();
  const drag = useCalendarEventPopoverDrag();
  const kind: PopoverEventKind =
    (event?.eventType && KIND_BY_EVENT_TYPE[event.eventType]) || "event";
  const kindLabels: Record<PopoverEventKind, string> = {
    event: t("calendarStudio.event"),
    focusTime: t("calendarStudio.focusTime"),
    outOfOffice: t("calendarStudio.outOfOffice"),
    birthday: t("calendarStudio.birthday"),
  };
  const showKindPicker = canEdit && canChangeKind && event?.eventType != null;
  if (variant === "label") {
    return (
      <div className="calendar-event-popover-header-frame">
        <div className="calendar-event-popover-header calendar-event-popover-header-row">
          <div className="calendar-event-popover-kind" data-static="true">
            {kindLabels[kind]}
          </div>
          <EventHeaderGoToButton event={event} onGoToEvent={onGoToEvent} />
        </div>
      </div>
    );
  }

  const participants = event ? participantEmailUrl(event) : null;
  const overlayCount = event ? overlayParticipantsOf(event).length : 0;
  const responder = event?.attendees?.find((attendee) => attendee.self);
  const removeOnly = Boolean(
    responder && !(event?.organizerSelf ?? responder.organizer),
  );
  const hasEmailItem = Boolean(participants && onEmailParticipants);
  const hasOverlayItem = Boolean(
    participantOverlays && event && overlayCount > 0,
  );
  const hasParticipantsGroup = hasEmailItem || hasOverlayItem;
  const hasCutItem = Boolean(canCopy && canDelete && onCut);
  const hasCopyItem = Boolean(canCopy && onCopy);
  const hasDuplicateItem = Boolean(canCopy && onDuplicate);
  const hasClipboardGroup = hasCutItem || hasCopyItem || hasDuplicateItem;
  const hasDeleteItem = canDelete;
  const showMenu = hasParticipantsGroup || hasClipboardGroup || hasDeleteItem;
  return (
    <TooltipProvider>
      <div className="calendar-event-popover-header-frame">
        <div
          className="calendar-event-popover-header calendar-event-popover-header-row"
          data-dragging={drag.dragging ? "true" : undefined}
          onPointerDown={drag.onHeaderPointerDown}
        >
          {showKindPicker ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Trigger
                  className="calendar-event-popover-kind calendar-event-popover-kind-button"
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={t("calendarStudio.eventType")}
                >
                  {kindLabels[kind]}
                  <span
                    className="calendar-event-popover-kind-icon"
                    aria-hidden="true"
                  >
                    <IconChevronDown size={12} />
                  </span>
                </Trigger>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="calendar-editor-layer"
              >
                {(Object.keys(kindLabels) as PopoverEventKind[]).map(
                  (option) => (
                    <DropdownMenuItem
                      key={option}
                      disabled={option !== kind}
                      title={
                        option !== kind
                          ? t("calendarStudio.savedEventTypeLocked")
                          : undefined
                      }
                    >
                      {kindLabels[option]}
                      {option === kind ? (
                        <IconCheck size={14} className="ml-auto" />
                      ) : null}
                    </DropdownMenuItem>
                  ),
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="calendar-event-popover-kind">
              {kindLabels[kind]}
            </div>
          )}
          <div className="calendar-event-popover-actions">
            <EventHeaderGoToButton event={event} onGoToEvent={onGoToEvent} />
            {showMenu ? (
              <DropdownMenu>
                <HeaderTip label={t("calendarStudio.moreEventActions")}>
                  <DropdownMenuTrigger asChild>
                    <Button
                      className="calendar-icon-button"
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("calendarStudio.moreEventActions")}
                    >
                      <IconDots
                        className="calendar-event-popover-more-icon"
                        size={15}
                      />
                    </Button>
                  </DropdownMenuTrigger>
                </HeaderTip>
                <DropdownMenuContent
                  align="end"
                  className="calendar-editor-layer"
                >
                  {hasParticipantsGroup ? (
                    <>
                      <DropdownMenuGroup>
                        {participants && onEmailParticipants ? (
                          <DropdownMenuItem
                            onSelect={() =>
                              onEmailParticipants(participants.href)
                            }
                          >
                            {!house && <IconMail size={14} />}
                            {t(
                              "calendarStudio.commandLabels.emailParticipants",
                              {
                                count: participants.count,
                              },
                            )}
                            <DropdownMenuShortcut>
                              {t("calendarStudio.emailParticipantsShortcut")}
                            </DropdownMenuShortcut>
                          </DropdownMenuItem>
                        ) : null}
                        {hasOverlayItem && participantOverlays && event ? (
                          <DropdownMenuItem
                            onSelect={() => participantOverlays.toggle(event)}
                          >
                            {!house &&
                              (participantOverlays.isShowingAll(event) ? (
                                <IconEyeOff size={14} />
                              ) : (
                                <IconEye size={14} />
                              ))}
                            {t(
                              participantOverlays.isShowingAll(event)
                                ? "calendarStudio.hideParticipantOverlays"
                                : "calendarStudio.showParticipantOverlays",
                              { count: overlayCount },
                            )}
                            <DropdownMenuShortcut>
                              {t("calendarStudio.overlayParticipantsShortcut")}
                            </DropdownMenuShortcut>
                          </DropdownMenuItem>
                        ) : null}
                      </DropdownMenuGroup>
                      {hasClipboardGroup || hasDeleteItem ? (
                        <DropdownMenuSeparator />
                      ) : null}
                    </>
                  ) : null}
                  {hasClipboardGroup ? (
                    <>
                      <DropdownMenuGroup>
                        {hasCutItem && onCut ? (
                          <DropdownMenuItem onSelect={onCut}>
                            {!house && <IconScissors size={14} />}
                            {t("calendarStudio.cut")}
                            <DropdownMenuShortcut>
                              {calendarPlatformShortcutText(
                                t("calendarStudio.cutShortcut"),
                              )}
                            </DropdownMenuShortcut>
                          </DropdownMenuItem>
                        ) : null}
                        {hasCopyItem && onCopy ? (
                          <DropdownMenuItem onSelect={onCopy}>
                            {!house && <IconCopy size={14} />}
                            {t("calendarStudio.copy")}
                            <DropdownMenuShortcut>
                              {calendarPlatformShortcutText(
                                t("calendarStudio.copyShortcut"),
                              )}
                            </DropdownMenuShortcut>
                          </DropdownMenuItem>
                        ) : null}
                        {hasDuplicateItem && onDuplicate ? (
                          <DropdownMenuItem onSelect={onDuplicate}>
                            {!house && <IconCopyPlus size={14} />}
                            {t("calendarStudio.duplicate")}
                            <DropdownMenuShortcut>
                              {calendarPlatformShortcutText(
                                t("calendarStudio.duplicateShortcut"),
                              )}
                            </DropdownMenuShortcut>
                          </DropdownMenuItem>
                        ) : null}
                      </DropdownMenuGroup>
                      {hasDeleteItem ? <DropdownMenuSeparator /> : null}
                    </>
                  ) : null}
                  {hasDeleteItem ? (
                    <DropdownMenuItem onSelect={onDelete}>
                      {!house && <IconTrash size={14} />}
                      {removeOnly
                        ? t("calendarStudio.removeFromCalendar")
                        : t("calendarStudio.deleteEventMenuItem")}
                      <DropdownMenuShortcut>
                        {t("calendarStudio.deleteKey")}
                      </DropdownMenuShortcut>
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
            {/* Only when the shell supplies the action: in the detail panel the
 event is already in the side panel, so the control would do nothing. */}
            {onOpenInSidePanel ? (
              <HeaderTip label={t("calendarStudio.openEventInSidePanel")}>
                <Button
                  className="calendar-icon-button"
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={onOpenInSidePanel}
                  aria-label={t("calendarStudio.openEventInSidePanel")}
                >
                  <IconLayoutSidebarRight
                    className="calendar-event-popover-open-panel-icon"
                    size={15}
                    stroke={1.25}
                  />
                </Button>
              </HeaderTip>
            ) : null}
            <HeaderTip label={t("calendarStudio.close")}>
              <Button
                className="calendar-icon-button"
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={onClose}
                aria-label={t("calendarStudio.close")}
              >
                <IconX
                  className="calendar-event-popover-close-icon"
                  size={15}
                  stroke={1.5}
                />
              </Button>
            </HeaderTip>
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
