import { useT } from "@agent-native/core/client/i18n";
import {
  GOOGLE_EVENT_COLORS,
  type GoogleEventColorId,
} from "@shared/event-colors";
import type { CalendarEvent } from "@shared/types";
import {
  IconCheck,
  IconEye,
  IconEyeOff,
  IconExternalLink,
  IconInfoCircle,
  IconLock,
  IconLockOpen,
  IconMail,
  IconMinus,
  IconPaperclip,
  IconRectangle,
  IconTrash,
  IconVideo,
} from "@tabler/icons-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";

import {
  calendarEventMeetingUrl,
  meetingProviderName,
} from "@/components/calendars/shortcut-meeting";
import {
  DropdownMenu as ContextMenu,
  DropdownMenuCheckboxItem as ContextMenuCheckboxItem,
  DropdownMenuContent as ContextMenuContent,
  DropdownMenuItem as ContextMenuItem,
  DropdownMenuShortcut as ContextMenuShortcut,
  DropdownMenuSub as ContextMenuSub,
  DropdownMenuSubContent as ContextMenuSubContent,
  DropdownMenuSubTrigger as ContextMenuSubTrigger,
  DropdownMenuTrigger as ContextMenuTrigger,
} from "@/components/house/ActionMenu";
import { canOfferCalendarColorReset } from "@/lib/calendar-color-reset-offer";
import { joinMeetingMenuCopy } from "@/lib/calendar-context-menu-meeting-label";
import { applyEventAttachmentsFallback } from "@/lib/calendar-event-attachments";
import { calendarPlatformShortcutText } from "@/lib/calendar-keyboard-shortcuts";
import { isOptimisticCopyEvent } from "@/lib/calendar-optimistic-copy";
import {
  isCalendarPhoneViewport,
  subscribeCalendarViewport,
} from "@/lib/calendar-phone-viewport";

import "../CalendarColorPickerMenu.css";
import "./CalendarEventContextMenu.css";
import { CalendarHoldContextMenu } from "./CalendarHoldContextMenu";

export type CalendarEventContextResponse =
  | "accepted"
  | "declined"
  | "tentative";

/**
 * "this-event" blocks the chosen event. "all-events" records a calendar-pair
 * rule that mirrors every event on the chosen event's own calendar onto the
 * destination.
 */
export type CalendarEventBlockScope = "this-event" | "all-events";

export interface CalendarEventBlockingDestination {
  id: string;
  name: string;
  blocked: boolean;
  details?: "include-details" | "busy-only";
  color?: string;
}

export interface CalendarEventContextAttachment {
  label: string;
  url: string;
}

export interface CalendarEventContextLinkedRecordActions {
  url?: string | null;
  readOnly: boolean;
  writableCollectionDate: boolean;
  labels: {
    view: string;
    manage: string;
    removeDate: string;
  };
  onOpen?: (event: CalendarEvent, url: string) => void;
  onRemoveDate?: (event: CalendarEvent) => void;
}

export interface CalendarEventContextMenuProps {
  event: CalendarEvent;
  selectedEvents?: CalendarEvent[];
  meetingWithMode?: boolean;
  eventInspectionOpen?: boolean;
  blockingDestinations?: CalendarEventBlockingDestination[];
  onBlockOnCalendar?: (
    event: CalendarEvent,
    destinationCalendarId: string,
    scope: CalendarEventBlockScope,
    details: "include-details" | "busy-only",
  ) => void;
  onRemoveBlock?: (event: CalendarEvent, destinationCalendarId: string) => void;
  onSetEventColor?: (event: CalendarEvent, colorId: GoogleEventColorId) => void;
  onSetEventColorForSelection?: (
    events: CalendarEvent[],
    colorId: GoogleEventColorId,
  ) => void;
  calendarDefaultColorLabel?: string;
  onUseCalendarColor?: (event: CalendarEvent) => void;
  onUseCalendarColorForSelection?: (events: CalendarEvent[]) => void;
  onRespond?: (
    event: CalendarEvent,
    response: CalendarEventContextResponse,
  ) => void;
  onRespondToSelection?: (
    events: CalendarEvent[],
    response: CalendarEventContextResponse,
  ) => void;
  onRequestResponseNote?: (
    event: CalendarEvent,
    response: CalendarEventContextResponse,
    initialNote: string,
  ) => void;
  onJoinMeeting?: (event: CalendarEvent, url: string) => void;
  onEmailParticipants?: (event: CalendarEvent) => void;
  emailParticipantsLabel?: string;
  emailParticipantsShortcut?: string;
  onToggleParticipantOverlays?: (event: CalendarEvent) => void;
  participantOverlaysVisible?: boolean;
  participantOverlaysLabel?: string;
  participantOverlaysShortcut?: string;
  attachments?: CalendarEventContextAttachment[];
  linkedRecordActions?: CalendarEventContextLinkedRecordActions;
  onOpenAttachment?: (
    event: CalendarEvent,
    attachment: CalendarEventContextAttachment,
  ) => void;
  onCut?: (event: CalendarEvent) => void;
  onCutSelection?: (events: CalendarEvent[]) => void;
  onCopy?: (event: CalendarEvent) => void;
  onCopySelection?: (events: CalendarEvent[]) => void;
  onDuplicate?: (event: CalendarEvent) => void;
  onDuplicateSelection?: (events: CalendarEvent[]) => void;
  onRemove?: (event: CalendarEvent) => void;
  onDeleteSelection?: (events: CalendarEvent[]) => void;
  onRemoveFromCalendar?: (event: CalendarEvent) => void;
  onRemoveFromCalendarSelection?: (events: CalendarEvent[]) => void;
  children: ReactElement;
}

type CalendarEventContextMenuAnchor = { x: number; y: number };

type CalendarEventContextMenuRequest = {
  props: CalendarEventContextMenuProps;
  anchor: CalendarEventContextMenuAnchor;
  returnFocus: HTMLElement | null;
};

type CalendarEventContextMenuHost = {
  anchor: CalendarEventContextMenuAnchor;
  returnFocus: HTMLElement | null;
  close: () => void;
};

type CalendarEventContextMenuScope = {
  open: (
    props: CalendarEventContextMenuProps,
    anchor: CalendarEventContextMenuAnchor,
    returnFocus: HTMLElement | null,
  ) => void;
};

const CalendarEventContextMenuScopeContext =
  createContext<CalendarEventContextMenuScope | null>(null);

export function CalendarEventContextMenuProvider({
  children,
  selectedEventId,
  getEventMenuProps,
}: {
  children: ReactNode;
  selectedEventId?: string | undefined;
  getEventMenuProps?:
    | ((eventId: string) => CalendarEventContextMenuProps | null)
    | undefined;
}) {
  const [request, setRequest] =
    useState<CalendarEventContextMenuRequest | null>(null);
  const closeMenu = useCallback(() => setRequest(null), []);
  const previousSelectedEventIdRef = useRef(selectedEventId);
  useEffect(() => {
    const previous = previousSelectedEventIdRef.current;
    previousSelectedEventIdRef.current = selectedEventId;
    if (previous && previous !== selectedEventId) {
      setRequest((current) =>
        current?.props.event.id === previous ? null : current,
      );
    }
  }, [selectedEventId]);
  const openMenu = useCallback(
    (
      props: CalendarEventContextMenuProps,
      anchor: CalendarEventContextMenuAnchor,
      returnFocus: HTMLElement | null,
    ) => setRequest({ props, anchor, returnFocus }),
    [],
  );
  const scope = useMemo(() => ({ open: openMenu }), [openMenu]);
  const handleContextMenu = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented) return;
    const target =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>(".calendar-event[data-event-id]")
        : null;
    const eventId = target?.dataset.eventId;
    const props = eventId ? getEventMenuProps?.(eventId) : null;
    if (!target || !props) return;
    event.preventDefault();
    event.stopPropagation();
    const returnFocus =
      event.target instanceof HTMLElement
        ? (event.target.closest<HTMLElement>("button, [role='button']") ??
          event.target)
        : target;
    openMenu(props, { x: event.clientX, y: event.clientY }, returnFocus);
  };
  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (
      event.key !== "ContextMenu" &&
      !(event.key === "F10" && event.shiftKey)
    ) {
      return;
    }
    const target =
      event.target instanceof HTMLElement
        ? event.target.closest<HTMLElement>(".calendar-event[data-event-id]")
        : null;
    const eventId = target?.dataset.eventId;
    const props = eventId ? getEventMenuProps?.(eventId) : null;
    if (!target || !props) return;
    const bounds = target.getBoundingClientRect();
    event.preventDefault();
    openMenu(props, { x: bounds.left, y: bounds.bottom }, target);
  };

  return (
    <CalendarEventContextMenuScopeContext.Provider value={scope}>
      <div
        style={{ display: "contents" }}
        onContextMenu={handleContextMenu}
        onKeyDown={handleKeyDown}
      >
        {children}
      </div>
      {request ? (
        <CalendarEventContextMenu
          {...request.props}
          __menuHost={{
            anchor: request.anchor,
            returnFocus: request.returnFocus,
            close: closeMenu,
          }}
        />
      ) : null}
    </CalendarEventContextMenuScopeContext.Provider>
  );
}

function CalendarContextMenuItem(
  props: ComponentProps<typeof ContextMenuItem>,
) {
  return (
    <ContextMenuItem
      {...props}
      onPointerUp={(event) => {
        props.onPointerUp?.(event);
        if (!event.defaultPrevented && event.button !== 0) {
          event.preventDefault();
        }
      }}
    />
  );
}

function getMeetingLink(event: CalendarEvent) {
  const url = calendarEventMeetingUrl(event);
  return url ? { url, provider: meetingProviderName(url) } : null;
}

function getSafeAttachmentUrl(value: string) {
  try {
    const url = new URL(value);
    if (
      (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username &&
      !url.password
    ) {
      return url.toString();
    }
  } catch {
    // An unreadable attachment URL is not a usable menu action.
  }

  return null;
}

export function getParticipantEmailUrl(event: CalendarEvent) {
  const recipients = Array.from(
    new Set(
      (event.attendees ?? [])
        .filter((attendee) => {
          const isResource =
            "resource" in attendee && attendee.resource === true;
          return attendee.self !== true && !isResource;
        })
        .map((attendee) => attendee.email.trim())
        .filter((email) => /^[^@\s,;?&]+@[^@\s,;?&]+$/u.test(email)),
    ),
  );
  if (recipients.length === 0) return null;

  const subject = event.title
    ? `?subject=${encodeURIComponent(event.title)}`
    : "";
  return `mailto:${recipients.join(",")}${subject}`;
}

export function CalendarEventContextMenu(
  props: CalendarEventContextMenuProps & {
    __menuHost?: CalendarEventContextMenuHost;
  },
) {
  const menuScope = useContext(CalendarEventContextMenuScopeContext);
  if (menuScope && !props.__menuHost) {
    return (
      <CalendarEventContextMenuTrigger props={props} menuScope={menuScope} />
    );
  }
  return <CalendarEventContextMenuContent {...props} />;
}

function CalendarEventContextMenuTrigger({
  props,
  menuScope,
}: {
  props: CalendarEventContextMenuProps;
  menuScope: CalendarEventContextMenuScope;
}) {
  const handleContextMenu = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    const returnFocus =
      event.target instanceof HTMLElement
        ? (event.target.closest<HTMLElement>("button, [role='button']") ??
          event.target)
        : null;
    menuScope.open(props, { x: event.clientX, y: event.clientY }, returnFocus);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (
      event.key !== "ContextMenu" &&
      !(event.key === "F10" && event.shiftKey)
    ) {
      return;
    }
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (!target) return;
    const trigger =
      target.closest<HTMLElement>("button, [role='button']") ?? target;
    const bounds = trigger.getBoundingClientRect();
    event.preventDefault();
    menuScope.open(props, { x: bounds.left, y: bounds.bottom }, trigger);
  };

  return (
    <div
      style={{ display: "contents" }}
      onContextMenu={handleContextMenu}
      onKeyDown={handleKeyDown}
    >
      {props.children}
    </div>
  );
}

function CalendarEventContextMenuContent(
  props: CalendarEventContextMenuProps & {
    __menuHost?: CalendarEventContextMenuHost;
  },
) {
  const {
    event,
    selectedEvents,
    meetingWithMode = false,
    eventInspectionOpen = false,
    blockingDestinations = [],
    onBlockOnCalendar,
    onRemoveBlock,
    onSetEventColor,
    onSetEventColorForSelection,
    calendarDefaultColorLabel,
    onUseCalendarColor,
    onUseCalendarColorForSelection,
    onRespond,
    onRespondToSelection,
    onRequestResponseNote,
    onJoinMeeting,
    onEmailParticipants,
    emailParticipantsLabel,
    emailParticipantsShortcut,
    onToggleParticipantOverlays,
    participantOverlaysVisible = false,
    participantOverlaysLabel,
    participantOverlaysShortcut,
    attachments = [],
    linkedRecordActions,
    onOpenAttachment,
    onCut,
    onCutSelection,
    onCopy,
    onCopySelection,
    onDuplicate,
    onDuplicateSelection,
    onRemove,
    onDeleteSelection,
    onRemoveFromCalendar,
    onRemoveFromCalendarSelection,
    children,
    __menuHost,
  } = props;
  const t = useT();
  const menuScope = useContext(CalendarEventContextMenuScopeContext);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState({ x: 0, y: 0 });
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const removedRef = useRef(false);
  const responseSequenceDeadlineRef = useRef<number | null>(null);
  if (__menuHost) returnFocusRef.current = __menuHost.returnFocus;
  const closeMenu = () => {
    responseSequenceDeadlineRef.current = null;
    if (__menuHost) __menuHost.close();
    else setOpen(false);
  };
  const requestOpenMenu = (
    nextAnchor: CalendarEventContextMenuAnchor,
    returnFocus: HTMLElement | null,
  ) => {
    if (menuScope && !__menuHost) {
      menuScope.open(props, nextAnchor, returnFocus);
      return;
    }
    returnFocusRef.current = returnFocus;
    setAnchor(nextAnchor);
    setOpen(true);
  };
  const selection = selectedEvents?.length ? selectedEvents : [event];
  const targetEvents = selection.some((selected) => selected.id === event.id)
    ? [
        ...new Map(
          selection.map((selected) => [selected.id, selected]),
        ).values(),
      ]
    : [event];
  const isMultiSelection = targetEvents.length > 1;
  const selfAttendees = targetEvents.map((target) =>
    target.attendees?.find((attendee) => attendee.self),
  );
  const meeting = getMeetingLink(event);
  // The product grids never pass the separate `attachments` prop; they hand over the EVENT, whose saved web
  // attachments the server already maps onto `event.attachments`, so the menu's attachment items never rendered
  // (CEN-calendar-2-042). The event's own attachments are the fallback, and they go through the same URL check.
  const attachmentSources = applyEventAttachmentsFallback(
    attachments,
    event.attachments ?? [],
  );
  const availableAttachments = attachmentSources.flatMap((attachment) => {
    const url = getSafeAttachmentUrl(attachment.url);
    if (!url) return [];

    const label = attachment.label.trim() || new URL(url).hostname;
    return [{ label, url }];
  });
  const singleAttachment =
    availableAttachments.length === 1 ? availableAttachments[0] : undefined;
  const linkedRecordUrl = linkedRecordActions?.url
    ? getSafeAttachmentUrl(linkedRecordActions.url)
    : null;
  const showLinkedRecordActions =
    Boolean(linkedRecordActions) && !isMultiSelection;
  const showRemoveLinkedRecordDate =
    linkedRecordActions?.writableCollectionDate === true &&
    linkedRecordActions.readOnly !== true;
  const responseOptions = [
    {
      label: t("calendarStudio.rsvpYes"),
      shortcut: t("calendarStudio.rsvpYesShortcut"),
      value: "accepted",
    },
    {
      label: t("calendarStudio.rsvpNo"),
      shortcut: t("calendarStudio.rsvpNoShortcut"),
      value: "declined",
    },
    {
      label: t("calendarStudio.rsvpMaybe"),
      shortcut: t("calendarStudio.rsvpMaybeShortcut"),
      value: "tentative",
    },
  ] as const;
  const canSetEventColor = targetEvents.every(
    (target) =>
      target.provider === "google_calendar" && target.readOnly !== true,
  );
  const canSetEventColorForTarget =
    Boolean(onSetEventColorForSelection) ||
    (Boolean(onSetEventColor) && !isMultiSelection);
  // Reachability decides this, not whether the event already differs from its calendar (CEN-calendar-2-041):
  // the reset used to disappear exactly for an event that carried a custom colour.
  const targetsShareCalendar = targetEvents.every(
    (target) => target.calendarId === targetEvents[0]?.calendarId,
  );
  const canUseCalendarColorForTarget =
    targetsShareCalendar &&
    canOfferCalendarColorReset({
      hasDefaultLabel: Boolean(calendarDefaultColorLabel),
      hasSelectionHandler: Boolean(onUseCalendarColorForSelection),
      hasSingleHandler: Boolean(onUseCalendarColor),
      isMultiSelection,
    });
  const calendarColorLabel = t("calendarStudio.calendarDefaultColor", {
    name: event.calendarName,
  });
  const calendarColorIsSelected = targetEvents.some(
    (target) => !target.colorId,
  );
  const calendarColorIsMixed = false;
  const canRespond =
    !meetingWithMode &&
    !eventInspectionOpen &&
    targetEvents.every(
      (target, index) =>
        target.provider === "google_calendar" &&
        target.readOnly !== true &&
        Boolean(selfAttendees[index]),
    ) &&
    (Boolean(onRespondToSelection) ||
      (Boolean(onRespond) && !isMultiSelection));
  const hasOtherParticipants =
    event.attendees?.some((attendee) => !attendee.self) === true;
  const hasEmailParticipants = Boolean(getParticipantEmailUrl(event));
  const canEmailParticipants =
    event.provider === "google_calendar" &&
    event.readOnly !== true &&
    hasEmailParticipants;
  const canEmailParticipantsForEvent =
    canEmailParticipants && !isMultiSelection && !meetingWithMode;
  const canToggleParticipantOverlays =
    Boolean(onToggleParticipantOverlays) &&
    hasOtherParticipants &&
    !isMultiSelection &&
    !meetingWithMode;
  const showEmailParticipants =
    canEmailParticipants && Boolean(emailParticipantsLabel);
  const showParticipantOverlays =
    canToggleParticipantOverlays && Boolean(participantOverlaysLabel);
  const canBlockOnCalendar =
    !isMultiSelection &&
    blockingDestinations.some((destination) =>
      destination.blocked ? Boolean(onRemoveBlock) : Boolean(onBlockOnCalendar),
    );
  const showUnavailableBlockOption =
    !meetingWithMode &&
    !isMultiSelection &&
    blockingDestinations.length === 0 &&
    event.provider === "google_calendar" &&
    event.readOnly !== true &&
    Boolean(onBlockOnCalendar);
  const ownership = targetEvents.map((target, index) => {
    const attendee = selfAttendees[index];
    // The event's own organizerSelf is the provider's answer for the signed-in user, and it is
    // carried even when the attendee entry omits the provider's organizer flag (Google marks that
    // flag only on the organizer's own entry). Classify on it FIRST: a self attendee with no flag
    // but a real organizer object is an attendee (row 606), while an event you organize keeps the
    // owner wording and Delete (audit 22:22).
    //
    // `organizerPresent` answers only the ambiguous case where the signed-in attendee's own entry
    // carries no organizer flag, so it is consulted at the FALLBACK, not before the attendee-less
    // branch (audit 22:54): an event with an organizer object and no attendee list has invited
    // nobody, so it is the reader's own event and keeps Delete.
    if (target.organizerSelf === true) return "owner";
    if (!attendee) {
      return target.provider === "google_calendar" && target.attendees?.length
        ? "unknown"
        : "owner";
    }
    if (attendee.organizer === true) return "owner";
    if (attendee.organizer === false) return "attendee";
    return target.organizerPresent === true ? "attendee" : "unknown";
  });
  const removeAsAttendee = ownership.every((owner) => owner === "attendee");
  const canRemoveSelection =
    !meetingWithMode &&
    !targetEvents.some(isOptimisticCopyEvent) &&
    targetEvents.every((target) => target.readOnly !== true) &&
    (removeAsAttendee || ownership.every((owner) => owner === "owner")) &&
    // An attendee's "Remove" is the same removal the product grids already
    // supply as onRemove; requiring the attendee-specific callback disabled the
    // item on every real mount. The dedicated callbacks still win when present,
    // and multi-selection still needs the selection form.
    (removeAsAttendee
      ? Boolean(onRemoveFromCalendarSelection) ||
        (Boolean(onRemoveFromCalendar) && !isMultiSelection) ||
        (Boolean(onRemove) && !isMultiSelection)
      : Boolean(onDeleteSelection) || (Boolean(onRemove) && !isMultiSelection));
  const allTargetsEditable = targetEvents.every(
    (target) => target.readOnly !== true && !isOptimisticCopyEvent(target),
  );
  const allTargetsWritableCalendar = targetEvents.every(
    (target) =>
      target.accessRole === "owner" ||
      target.accessRole === "writer" ||
      (target.accessRole === undefined && target.readOnly !== true),
  );
  const canCutSelection =
    !meetingWithMode &&
    allTargetsEditable &&
    (Boolean(onCutSelection) || (Boolean(onCut) && !isMultiSelection));
  const canCopySelection =
    !meetingWithMode &&
    (Boolean(onCopySelection) || (Boolean(onCopy) && !isMultiSelection));
  const canDuplicateSelection =
    !meetingWithMode &&
    allTargetsWritableCalendar &&
    (Boolean(onDuplicateSelection) ||
      (Boolean(onDuplicate) && !isMultiSelection));
  const canShowClipboard =
    !meetingWithMode &&
    (allTargetsEditable
      ? !isMultiSelection ||
        Boolean(onCutSelection || onCopySelection || onDuplicateSelection)
      : canCopySelection || canDuplicateSelection);

  const colorIsSelected = (colorId: GoogleEventColorId) =>
    targetEvents.some((target) => target.colorId === colorId);
  const colorIsMixed = (_colorId: GoogleEventColorId) => false;
  const responseIsSelected = (response: CalendarEventContextResponse) =>
    selfAttendees.every((attendee) => attendee?.responseStatus === response);
  const responseIsMixed = (response: CalendarEventContextResponse) =>
    selfAttendees.some((attendee) => attendee?.responseStatus === response) &&
    !responseIsSelected(response);

  const setEventColor = (colorId: GoogleEventColorId) => {
    if (onSetEventColorForSelection) {
      onSetEventColorForSelection(targetEvents, colorId);
    } else if (!isMultiSelection) {
      onSetEventColor?.(event, colorId);
    }
  };
  const useCalendarColor = () => {
    if (onUseCalendarColorForSelection) {
      onUseCalendarColorForSelection(targetEvents);
    } else if (!isMultiSelection) {
      onUseCalendarColor?.(event);
    }
  };
  const respondToEvent = (response: CalendarEventContextResponse) => {
    if (onRespondToSelection) onRespondToSelection(targetEvents, response);
    else if (!isMultiSelection) onRespond?.(event, response);
  };
  const runCut = () => {
    if (onCutSelection) onCutSelection(targetEvents);
    else if (!isMultiSelection) onCut?.(event);
  };
  const runCopy = () => {
    if (onCopySelection) onCopySelection(targetEvents);
    else if (!isMultiSelection) onCopy?.(event);
  };
  const runDuplicate = () => {
    if (onDuplicateSelection) onDuplicateSelection(targetEvents);
    else if (!isMultiSelection) onDuplicate?.(event);
  };
  const runRemove = () => {
    removedRef.current = true;
    if (removeAsAttendee) {
      if (onRemoveFromCalendarSelection) {
        onRemoveFromCalendarSelection(targetEvents);
      } else if (!isMultiSelection) {
        if (onRemoveFromCalendar) onRemoveFromCalendar(event);
        else onRemove?.(event);
      }
    } else if (onDeleteSelection) {
      onDeleteSelection(targetEvents);
    } else if (!isMultiSelection) {
      onRemove?.(event);
    }
  };

  const openMeeting = () => {
    if (!meeting) return;
    if (onJoinMeeting) {
      onJoinMeeting(event, meeting.url);
      return;
    }
    window.open(meeting.url, "_blank", "noopener,noreferrer");
  };

  const openAttachment = (attachment: CalendarEventContextAttachment) => {
    if (onOpenAttachment) {
      onOpenAttachment(event, attachment);
      return;
    }

    window.open(attachment.url, "_blank", "noopener,noreferrer");
  };

  const openLinkedRecord = () => {
    if (!linkedRecordActions || !linkedRecordUrl) return;
    if (linkedRecordActions.onOpen) {
      linkedRecordActions.onOpen(event, linkedRecordUrl);
      return;
    }

    window.open(linkedRecordUrl, "_blank", "noopener,noreferrer");
  };

  const emailParticipants = () => {
    if (onEmailParticipants) {
      onEmailParticipants(event);
      return;
    }

    const url = getParticipantEmailUrl(event);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleMenuKeyDown = (input: ReactKeyboardEvent<HTMLDivElement>) => {
    if (
      input.defaultPrevented ||
      input.nativeEvent.isComposing ||
      input.keyCode === 229
    )
      return;
    const key = input.key.toLowerCase();
    const command =
      (input.metaKey || input.ctrlKey) && !input.altKey && !input.shiftKey;

    if (
      (key === "arrowleft" || key === "arrowright") &&
      !input.metaKey &&
      !input.ctrlKey &&
      !input.altKey
    ) {
      const current = (input.target as HTMLElement).closest<HTMLElement>(
        ".calendar-event-context-menu-color-item",
      );
      const row = current?.closest(".calendar-event-context-menu-colors");
      if (current && row) {
        const swatches = Array.from(
          row.querySelectorAll<HTMLElement>(
            ".calendar-event-context-menu-color-item",
          ),
        );
        const step = key === "arrowright" ? 1 : -1;
        input.preventDefault();
        input.stopPropagation();
        swatches[swatches.indexOf(current) + step]?.focus();
        return;
      }
    }

    if (
      command &&
      key === "j" &&
      meeting &&
      !meetingWithMode &&
      !isMultiSelection
    ) {
      input.preventDefault();
      input.stopPropagation();
      openMeeting();
      closeMenu();
      return;
    }

    if (command && key === "x" && canShowClipboard && canCutSelection) {
      input.preventDefault();
      input.stopPropagation();
      runCut();
      closeMenu();
      return;
    }

    if (command && key === "c" && canShowClipboard && canCopySelection) {
      input.preventDefault();
      input.stopPropagation();
      runCopy();
      closeMenu();
      return;
    }

    if (command && key === "d" && canShowClipboard && canDuplicateSelection) {
      input.preventDefault();
      input.stopPropagation();
      runDuplicate();
      closeMenu();
      return;
    }

    if (
      (input.key === "Delete" || input.key === "Backspace") &&
      canRemoveSelection
    ) {
      input.preventDefault();
      input.stopPropagation();
      runRemove();
      closeMenu();
      return;
    }

    if (
      input.shiftKey &&
      !input.metaKey &&
      !input.ctrlKey &&
      !input.altKey &&
      canRespond &&
      !isMultiSelection &&
      onRequestResponseNote
    ) {
      const response =
        key === "y"
          ? "accepted"
          : key === "n"
            ? "declined"
            : key === "m"
              ? "tentative"
              : null;

      if (response) {
        input.preventDefault();
        input.stopPropagation();
        onRequestResponseNote(event, response, selfAttendees[0]?.comment ?? "");
        closeMenu();
        return;
      }
    }

    if (input.metaKey || input.ctrlKey || input.altKey || input.shiftKey) {
      responseSequenceDeadlineRef.current = null;
      return;
    }

    const deadline = responseSequenceDeadlineRef.current;
    if (deadline !== null && Date.now() <= deadline) {
      responseSequenceDeadlineRef.current = null;
      const response =
        key === "y"
          ? "accepted"
          : key === "n"
            ? "declined"
            : key === "m"
              ? "tentative"
              : null;
      if (response && canRespond) {
        input.preventDefault();
        input.stopPropagation();
        respondToEvent(response);
        closeMenu();
        return;
      }
      if (key === "e" && canEmailParticipantsForEvent) {
        input.preventDefault();
        input.stopPropagation();
        emailParticipants();
        closeMenu();
        return;
      }
      if (key === "f" && canToggleParticipantOverlays) {
        input.preventDefault();
        input.stopPropagation();
        onToggleParticipantOverlays?.(event);
        closeMenu();
        return;
      }
    } else {
      responseSequenceDeadlineRef.current = null;
    }

    if (
      key === "e" &&
      (canRespond ||
        canEmailParticipantsForEvent ||
        canToggleParticipantOverlays)
    ) {
      responseSequenceDeadlineRef.current = Date.now() + 1000;
      input.preventDefault();
      input.stopPropagation();
    }
  };

  const handleContextMenu = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    const returnFocus =
      event.target instanceof HTMLElement
        ? (event.target.closest<HTMLElement>("button, [role='button']") ??
          event.target)
        : null;
    requestOpenMenu({ x: event.clientX, y: event.clientY }, returnFocus);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (
      event.key !== "ContextMenu" &&
      !(event.key === "F10" && event.shiftKey)
    ) {
      return;
    }
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (!target) return;
    const trigger =
      target.closest<HTMLElement>("button, [role='button']") ?? target;
    const bounds = trigger.getBoundingClientRect();
    event.preventDefault();
    requestOpenMenu({ x: bounds.left, y: bounds.bottom }, trigger);
  };

  const menuOpen = __menuHost ? true : open;
  const contentRef = useRef<HTMLDivElement>(null);
  const closeMenuRef = useRef(closeMenu);
  closeMenuRef.current = closeMenu;

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnPhone = () => {
      if (isCalendarPhoneViewport()) closeMenuRef.current();
    };
    return subscribeCalendarViewport(closeOnPhone);
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const frame = requestAnimationFrame(() => {
      contentRef.current
        ?.querySelector<HTMLElement>('[role^="menuitem"]')
        ?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [menuOpen]);

  if (menuScope && !__menuHost) {
    return (
      <div
        style={{ display: "contents" }}
        onContextMenu={handleContextMenu}
        onKeyDown={handleKeyDown}
      >
        {children}
      </div>
    );
  }

  const menuAnchor = __menuHost?.anchor ?? anchor;

  return (
    <ContextMenu
      open={menuOpen}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) responseSequenceDeadlineRef.current = null;
        if (__menuHost) {
          if (!nextOpen) __menuHost.close();
        } else {
          setOpen(nextOpen);
        }
      }}
    >
      <ContextMenuTrigger
        aria-hidden="true"
        aria-label={event.title || t("calendarStudio.untitledEvent")}
        tabIndex={-1}
        style={{
          position: "fixed",
          left: menuAnchor.x,
          top: menuAnchor.y,
          width: 0,
          height: 0,
          padding: 0,
          border: 0,
          opacity: 0,
          pointerEvents: "none",
        }}
      />
      {__menuHost ? null : (
        <div
          style={{ display: "contents" }}
          onContextMenu={handleContextMenu}
          onKeyDown={handleKeyDown}
        >
          {children}
        </div>
      )}
      <ContextMenuContent
        ref={contentRef}
        className="calendar-event-context-menu"
        loop
        side="bottom"
        align="start"
        sideOffset={1}
        collisionPadding={8}
        onPointerDown={(event) => event.stopPropagation()}
        onPointerUp={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
        onKeyDownCapture={handleMenuKeyDown}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const returnFocus = removedRef.current
            ? null
            : returnFocusRef.current;
          removedRef.current = false;
          if (returnFocus?.isConnected) {
            returnFocus.focus({ preventScroll: true });
            if (document.activeElement === returnFocus) return;
          }
          document
            .querySelector<HTMLElement>(
              ".calendar-grid-surface, .calendar-month-scroll",
            )
            ?.focus({ preventScroll: true });
        }}
      >
        {canSetEventColor &&
        (canSetEventColorForTarget || canUseCalendarColorForTarget) ? (
          <div
            className="calendar-event-context-menu-colors"
            role="group"
            aria-label={t("calendarStudio.eventColorLabel")}
          >
            {canUseCalendarColorForTarget ? (
              <>
                <CalendarContextMenuItem
                  key="calendar-default"
                  className="calendar-event-context-menu-color-item"
                  role="menuitemradio"
                  aria-label={calendarColorLabel}
                  aria-checked={calendarColorIsSelected}
                  data-mixed={calendarColorIsMixed || undefined}
                  data-calendar-default="true"
                  title={calendarColorLabel}
                  onSelect={useCalendarColor}
                >
                  <span
                    className="calendar-event-context-menu-color-swatch calendar-color-picker-swatch"
                    data-color="calendar-default"
                  >
                    <span
                      className="calendar-event-context-menu-color-dot"
                      aria-hidden="true"
                      style={{
                        backgroundColor: `hsl(var(--calendar-${event.calendarColor}))`,
                      }}
                    />
                    {calendarColorIsSelected ? (
                      <IconCheck
                        className="calendar-event-context-menu-color-check"
                        size={12}
                        aria-hidden="true"
                      />
                    ) : calendarColorIsMixed ? (
                      <IconMinus size={9} aria-hidden="true" />
                    ) : null}
                  </span>
                </CalendarContextMenuItem>
                {canSetEventColorForTarget ? (
                  <span
                    className="calendar-event-context-menu-color-separator"
                    aria-hidden="true"
                  />
                ) : null}
              </>
            ) : null}
            {canSetEventColorForTarget
              ? GOOGLE_EVENT_COLORS.map((color) => {
                  const colorName = t(
                    `calendarStudio.eventColor${color.name.charAt(0).toUpperCase()}${color.name.slice(1)}`,
                  );
                  const label = t("calendarStudio.setEventColor", {
                    colorName,
                  });

                  return (
                    <CalendarContextMenuItem
                      key={color.id}
                      className="calendar-event-context-menu-color-item"
                      role="menuitemradio"
                      aria-label={label}
                      aria-checked={colorIsSelected(color.id)}
                      data-mixed={colorIsMixed(color.id) || undefined}
                      title={label}
                      onSelect={() => setEventColor(color.id)}
                    >
                      <span
                        className="calendar-event-context-menu-color-swatch calendar-color-picker-swatch"
                        data-color={color.displayToken}
                        style={{ color: color.foreground }}
                      >
                        <span
                          className="calendar-event-context-menu-color-dot"
                          aria-hidden="true"
                        />
                        {colorIsSelected(color.id) ? (
                          <IconCheck
                            className="calendar-event-context-menu-color-check"
                            size={12}
                            aria-hidden="true"
                          />
                        ) : colorIsMixed(color.id) ? (
                          <IconMinus size={9} aria-hidden="true" />
                        ) : null}
                      </span>
                    </CalendarContextMenuItem>
                  );
                })
              : null}
          </div>
        ) : null}

        {canRespond ? (
          <div
            className="calendar-event-context-menu-group calendar-event-context-menu-responses"
            role="group"
            aria-label={t("calendarStudio.respondToInvitation")}
          >
            {responseOptions.map((option) => (
              <CalendarContextMenuItem
                key={option.value}
                className="calendar-event-context-menu-item"
                role="menuitemradio"
                aria-checked={responseIsSelected(option.value)}
                data-mixed={responseIsMixed(option.value) || undefined}
                onSelect={() => respondToEvent(option.value)}
              >
                <span className="calendar-event-context-menu-icon calendar-event-context-menu-response-icon">
                  {responseIsSelected(option.value) ? (
                    <IconCheck size={16} aria-hidden="true" />
                  ) : responseIsMixed(option.value) ? (
                    <IconMinus size={11} aria-hidden="true" />
                  ) : null}
                </span>
                <span>{option.label}</span>
                <ContextMenuShortcut className="calendar-event-context-menu-shortcut">
                  {option.shortcut}
                </ContextMenuShortcut>
              </CalendarContextMenuItem>
            ))}
          </div>
        ) : null}

        {meeting ||
        availableAttachments.length > 0 ||
        showEmailParticipants ||
        showParticipantOverlays ? (
          <div className="calendar-event-context-menu-group" role="group">
            {showEmailParticipants ? (
              <CalendarContextMenuItem
                className="calendar-event-context-menu-item"
                disabled={isMultiSelection || meetingWithMode}
                onSelect={emailParticipants}
              >
                <IconMail size={15} aria-hidden="true" />
                <span>{emailParticipantsLabel}</span>
                {emailParticipantsShortcut ? (
                  <ContextMenuShortcut className="calendar-event-context-menu-shortcut">
                    {emailParticipantsShortcut}
                  </ContextMenuShortcut>
                ) : null}
              </CalendarContextMenuItem>
            ) : null}
            {showParticipantOverlays ? (
              <CalendarContextMenuItem
                className="calendar-event-context-menu-item"
                onSelect={() => onToggleParticipantOverlays?.(event)}
              >
                {participantOverlaysVisible ? (
                  <IconEyeOff size={18} aria-hidden="true" />
                ) : (
                  <IconEye size={18} aria-hidden="true" />
                )}
                <span>{participantOverlaysLabel}</span>
                {participantOverlaysShortcut ? (
                  <ContextMenuShortcut className="calendar-event-context-menu-shortcut">
                    {participantOverlaysShortcut}
                  </ContextMenuShortcut>
                ) : null}
              </CalendarContextMenuItem>
            ) : null}
            {meeting ? (
              <CalendarContextMenuItem
                className="calendar-event-context-menu-item"
                disabled={isMultiSelection || meetingWithMode}
                onSelect={openMeeting}
              >
                <IconVideo
                  className="calendar-event-context-menu-meeting-icon size-[18px]"
                  size={18}
                  aria-hidden="true"
                />
                <span>
                  {(() => {
                    const copy = joinMeetingMenuCopy(meeting.provider);
                    return t(copy.key, copy.values);
                  })()}
                </span>
                <ContextMenuShortcut className="calendar-event-context-menu-shortcut">
                  {calendarPlatformShortcutText(
                    t("calendarStudio.joinMeetingShortcut"),
                  )}
                </ContextMenuShortcut>
              </CalendarContextMenuItem>
            ) : null}
            {singleAttachment ? (
              <CalendarContextMenuItem
                className="calendar-event-context-menu-item"
                disabled={isMultiSelection || meetingWithMode}
                onSelect={() => openAttachment(singleAttachment)}
              >
                <IconPaperclip size={18} aria-hidden="true" />
                <span>{t("calendarStudio.openAttachment")}</span>
              </CalendarContextMenuItem>
            ) : availableAttachments.length > 1 ? (
              <ContextMenuSub>
                <ContextMenuSubTrigger
                  className="calendar-event-context-menu-item"
                  disabled={isMultiSelection || meetingWithMode}
                >
                  <IconPaperclip size={18} aria-hidden="true" />
                  <span>{t("calendarStudio.openAttachments")}</span>
                </ContextMenuSubTrigger>
                <ContextMenuSubContent
                  className="calendar-event-context-menu"
                  collisionPadding={8}
                  onPointerDown={(event) => event.stopPropagation()}
                  onPointerUp={(event) => event.stopPropagation()}
                  onClick={(event) => event.stopPropagation()}
                >
                  {availableAttachments.map((attachment) => (
                    <CalendarContextMenuItem
                      key={`${attachment.url}:${attachment.label}`}
                      className="calendar-event-context-menu-item"
                      onSelect={() => openAttachment(attachment)}
                    >
                      <span>{attachment.label}</span>
                    </CalendarContextMenuItem>
                  ))}
                </ContextMenuSubContent>
              </ContextMenuSub>
            ) : null}
          </div>
        ) : null}

        {canBlockOnCalendar ? (
          <div className="calendar-event-context-menu-group" role="group">
            <ContextMenuSub>
              <ContextMenuSubTrigger className="calendar-event-context-menu-item">
                <span
                  className="calendar-event-context-menu-icon calendar-event-context-menu-block-icon"
                  aria-hidden="true"
                >
                  <IconRectangle size={18} />
                </span>
                <span>{t("calendarStudio.blockOnCalendar")}</span>
              </ContextMenuSubTrigger>
              <ContextMenuSubContent
                className="calendar-event-context-menu"
                collisionPadding={8}
                onPointerDown={(event) => event.stopPropagation()}
                onPointerUp={(event) => event.stopPropagation()}
                onClick={(event) => event.stopPropagation()}
              >
                {blockingDestinations.map((destination) =>
                  destination.blocked ? (
                    <ContextMenuCheckboxItem
                      key={destination.id}
                      className="calendar-event-context-menu-item calendar-event-context-menu-blocked"
                      checked
                      disabled={!onRemoveBlock}
                      onSelect={() => onRemoveBlock?.(event, destination.id)}
                    >
                      <span>{destination.name}</span>
                      {destination.details ? (
                        <>
                          {destination.details === "include-details" ? (
                            <IconLockOpen
                              className="calendar-event-context-menu-block-details"
                              size={14}
                              aria-hidden="true"
                            />
                          ) : (
                            <IconLock
                              className="calendar-event-context-menu-block-details"
                              size={14}
                              aria-hidden="true"
                            />
                          )}
                          <span className="sr-only">
                            {destination.details === "include-details"
                              ? t("calendarStudio.includeDetails")
                              : t("calendarStudio.showAsBusy")}
                          </span>
                        </>
                      ) : null}
                    </ContextMenuCheckboxItem>
                  ) : (
                    <ContextMenuSub key={destination.id}>
                      <ContextMenuSubTrigger
                        className="calendar-event-context-menu-item"
                        disabled={!onBlockOnCalendar}
                      >
                        <span>{destination.name}</span>
                      </ContextMenuSubTrigger>
                      <ContextMenuSubContent
                        className="calendar-event-context-menu"
                        collisionPadding={8}
                        onPointerDown={(event) => event.stopPropagation()}
                        onPointerUp={(event) => event.stopPropagation()}
                        onClick={(event) => event.stopPropagation()}
                      >
                        <ContextMenuSub>
                          <ContextMenuSubTrigger
                            className="calendar-event-context-menu-item"
                            disabled={!onBlockOnCalendar}
                          >
                            <span>{t("calendarStudio.blockThisEvent")}</span>
                          </ContextMenuSubTrigger>
                          <ContextMenuSubContent
                            className="calendar-event-context-menu"
                            collisionPadding={8}
                            onPointerDown={(event) => event.stopPropagation()}
                            onPointerUp={(event) => event.stopPropagation()}
                            onClick={(event) => event.stopPropagation()}
                          >
                            <CalendarContextMenuItem
                              className="calendar-event-context-menu-item"
                              disabled={!onBlockOnCalendar}
                              onSelect={() =>
                                onBlockOnCalendar?.(
                                  event,
                                  destination.id,
                                  "this-event",
                                  "include-details",
                                )
                              }
                            >
                              <span>{t("calendarStudio.includeDetails")}</span>
                            </CalendarContextMenuItem>
                            <CalendarContextMenuItem
                              className="calendar-event-context-menu-item"
                              disabled={!onBlockOnCalendar}
                              onSelect={() =>
                                onBlockOnCalendar?.(
                                  event,
                                  destination.id,
                                  "this-event",
                                  "busy-only",
                                )
                              }
                            >
                              <span>{t("calendarStudio.showAsBusy")}</span>
                            </CalendarContextMenuItem>
                          </ContextMenuSubContent>
                        </ContextMenuSub>
                        <ContextMenuSub>
                          <ContextMenuSubTrigger
                            className="calendar-event-context-menu-item"
                            disabled={!onBlockOnCalendar}
                          >
                            <span>
                              {t(
                                "calendarStudio.blockAllSourceCalendarEvents",
                                { calendarName: event.calendarName },
                              )}
                            </span>
                          </ContextMenuSubTrigger>
                          <ContextMenuSubContent
                            className="calendar-event-context-menu"
                            collisionPadding={8}
                            onPointerDown={(event) => event.stopPropagation()}
                            onPointerUp={(event) => event.stopPropagation()}
                            onClick={(event) => event.stopPropagation()}
                          >
                            <CalendarContextMenuItem
                              className="calendar-event-context-menu-item"
                              disabled={!onBlockOnCalendar}
                              onSelect={() =>
                                onBlockOnCalendar?.(
                                  event,
                                  destination.id,
                                  "all-events",
                                  "include-details",
                                )
                              }
                            >
                              <span>{t("calendarStudio.includeDetails")}</span>
                            </CalendarContextMenuItem>
                            <CalendarContextMenuItem
                              className="calendar-event-context-menu-item"
                              disabled={!onBlockOnCalendar}
                              onSelect={() =>
                                onBlockOnCalendar?.(
                                  event,
                                  destination.id,
                                  "all-events",
                                  "busy-only",
                                )
                              }
                            >
                              <span>{t("calendarStudio.showAsBusy")}</span>
                            </CalendarContextMenuItem>
                          </ContextMenuSubContent>
                        </ContextMenuSub>
                      </ContextMenuSubContent>
                    </ContextMenuSub>
                  ),
                )}
              </ContextMenuSubContent>
            </ContextMenuSub>
          </div>
        ) : null}

        {showUnavailableBlockOption ? (
          <div className="calendar-event-context-menu-group" role="group">
            <CalendarContextMenuItem
              className="calendar-event-context-menu-item"
              disabled // placeholder-row: UB-calendar-2-9 owner=sprint-calendar-2 eta=11/16
              title={t("calendarStudio.moreCalendarAccountsTooltip")}
            >
              <span
                className="calendar-event-context-menu-icon calendar-event-context-menu-block-icon"
                aria-hidden="true"
              >
                <IconRectangle size={18} />
              </span>
              <span>{t("calendarStudio.blockOnCalendar")}</span>
              <IconInfoCircle
                className="calendar-event-context-menu-block-help-icon"
                size={14}
                aria-hidden="true"
              />
            </CalendarContextMenuItem>
          </div>
        ) : null}

        {canShowClipboard ? (
          <div className="calendar-event-context-menu-group" role="group">
            <CalendarContextMenuItem
              className="calendar-event-context-menu-item calendar-event-context-menu-cut"
              disabled={!canCutSelection}
              aria-label={t("calendarStudio.cut")}
              onSelect={runCut}
            >
              <span
                className="calendar-event-context-menu-icon calendar-event-context-menu-cut-icon"
                aria-hidden="true"
              >
                <IconRectangle
                  className="size-[18px]"
                  size={18}
                  strokeWidth={1.2}
                  strokeDasharray="2.8 1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </span>
              <span>{t("calendarStudio.cut")}</span>
              <ContextMenuShortcut className="calendar-event-context-menu-shortcut">
                {calendarPlatformShortcutText(t("calendarStudio.cutShortcut"))}
              </ContextMenuShortcut>
            </CalendarContextMenuItem>
            <CalendarContextMenuItem
              className="calendar-event-context-menu-item"
              disabled={!canCopySelection}
              aria-label={t("calendarStudio.copy")}
              onSelect={runCopy}
            >
              <span
                className="calendar-event-context-menu-icon calendar-event-context-menu-copy-icon"
                aria-hidden="true"
              />
              <span>{t("calendarStudio.copy")}</span>
              <ContextMenuShortcut className="calendar-event-context-menu-shortcut">
                {calendarPlatformShortcutText(t("calendarStudio.copyShortcut"))}
              </ContextMenuShortcut>
            </CalendarContextMenuItem>
            <CalendarContextMenuItem
              className="calendar-event-context-menu-item"
              disabled={!canDuplicateSelection}
              aria-label={t("calendarStudio.duplicate")}
              onSelect={runDuplicate}
            >
              <span
                className="calendar-event-context-menu-duplicate-icon"
                aria-hidden="true"
              >
                <span className="calendar-event-context-menu-duplicate-plus" />
              </span>
              <span>{t("calendarStudio.duplicate")}</span>
              <ContextMenuShortcut className="calendar-event-context-menu-shortcut">
                {calendarPlatformShortcutText(
                  t("calendarStudio.duplicateShortcut"),
                )}
              </ContextMenuShortcut>
            </CalendarContextMenuItem>
          </div>
        ) : null}

        {showLinkedRecordActions && linkedRecordActions ? (
          <div className="calendar-event-context-menu-group" role="group">
            {showRemoveLinkedRecordDate ? (
              <CalendarContextMenuItem
                className="calendar-event-context-menu-item"
                disabled={!linkedRecordActions.onRemoveDate}
                onSelect={() => linkedRecordActions.onRemoveDate?.(event)}
              >
                <IconMinus size={16} aria-hidden="true" />
                <span>{linkedRecordActions.labels.removeDate}</span>
              </CalendarContextMenuItem>
            ) : null}
            <CalendarContextMenuItem
              className="calendar-event-context-menu-item"
              disabled={!linkedRecordUrl}
              onSelect={openLinkedRecord}
            >
              <IconExternalLink size={16} aria-hidden="true" />
              <span>
                {linkedRecordActions.readOnly
                  ? linkedRecordActions.labels.view
                  : linkedRecordActions.labels.manage}
              </span>
            </CalendarContextMenuItem>
          </div>
        ) : null}

        <div className="calendar-event-context-menu-group" role="group">
          <CalendarContextMenuItem
            className="calendar-event-context-menu-item calendar-event-context-menu-delete"
            disabled={!canRemoveSelection}
            aria-label={
              removeAsAttendee
                ? t("calendarStudio.removeFromCalendar")
                : t("calendarStudio.scheduling.delete")
            }
            onSelect={runRemove}
          >
            <IconTrash
              className="calendar-event-context-menu-delete-icon size-[18px]"
              size={18}
              aria-hidden="true"
            />
            <span>
              {removeAsAttendee
                ? t("calendarStudio.removeFromCalendar")
                : t("calendarStudio.scheduling.delete")}
            </span>
            <ContextMenuShortcut className="calendar-event-context-menu-shortcut">
              {t("calendarStudio.deleteKey")}
            </ContextMenuShortcut>
          </CalendarContextMenuItem>
        </div>
      </ContextMenuContent>
    </ContextMenu>
  );
}

export function CalendarEventOrHoldContextMenu(
  props: CalendarEventContextMenuProps,
) {
  if (props.event.holdGroupId) {
    return (
      <CalendarHoldContextMenu event={props.event}>
        {props.children}
      </CalendarHoldContextMenu>
    );
  }
  return <CalendarEventContextMenu {...props} />;
}
