import { useT } from "@agent-native/core/client/i18n";
import {
  Kbd,
  KbdList,
  KbdListItem,
  KbdListKeys,
} from "@/components/ui/base-ui/kbd";
import { sonnerToast } from "@/components/ui/sonner";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  type CalendarHourCycle,
  type CalendarMapProvider,
} from "@shared/calendar-view-settings";
import {
  isQaFixtureAccountEmail,
  isQaFixtureCalendarName,
  isQaFixtureDisplayName,
} from "@shared/qa-fixture-calendar";
import type { CalendarEvent, CalendarEventReminder } from "@shared/types";
import {
  IconArrowBackUp,
  IconArrowRight,
  IconBell,
  IconBrandZoom,
  IconCalendarEvent,
  IconCalendarTime,
  IconCheck,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconClockHour9,
  IconCopy,
  IconDots,
  IconDotsVertical,
  IconEye,
  IconEyeOff,
  IconExternalLink,
  IconLayoutSidebarRight,
  IconLink,
  IconMail,
  IconMapPin,
  IconMessageCircle,
  IconMoodSmile,
  IconPencil,
  IconRefresh,
  IconSquareRotated,
  IconSun,
  IconTrash,
  IconUser,
  IconUserPlus,
  IconUsers,
  IconVideo,
  IconWand,
  IconWorld,
  IconX,
} from "@tabler/icons-react";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import {
  Children,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  createElement,
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { calendarEventFields } from "@/components/calendar-event-fields";
import {
  formatPanelDuration,
  formatEventTime,
  formatPanelTimeZoneLabel,
  getAllDayEventEndDate,
  getEventRecurrenceStart,
  getEventStartDate,
  recurrenceLabelText,
  renderPopoverRecurrenceLabel,
  renderPopoverTimeZoneLabel,
  sortDetailParticipants,
} from "@/components/calendar-event-helpers";
import { formatZonedEventTimeRange } from "@/components/calendar-grid-time-zone";
import { EventAvailabilityFields } from "@/components/CalendarEventAvailabilityFields";
import type {} from "@/components/CalendarEventEditorHeader";
import {
  CalendarEventInlineFields,
  type CommitCalendarEventFields,
} from "@/components/CalendarEventInlineFields";
import { CalendarEventLinkIcon } from "@/components/CalendarEventLinkIcon";
import type { CalendarEventTitleFieldHandle } from "@/components/CalendarEventTitleField";
import { CalendarEventTitleField } from "@/components/CalendarEventTitleField";
import { CalendarGuestInviteInput } from "@/components/CalendarGuestInviteInput";
import {
  calendarProposalLink,
  canGuestProposeNewTime,
} from "@/components/calendars/calendar-proposal-link";
import { CalendarEmojiPicker } from "@/components/calendars/CalendarEmojiPicker";
import { useParticipantOverlayControls } from "@/components/calendars/participant-overlay-context";
import { meetingProviderName } from "@/components/calendars/shortcut-meeting";
import { CalendarSilentPrepBrief } from "@/components/CalendarSilentPrepBrief";
import { getParticipantEmailUrl } from "@/components/context-menu/CalendarEventContextMenu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/house/ActionMenu";
import { RailDisclosure } from "@/components/house/CalendarDayPlan";
import { useFormDialog } from "@/components/house/dialogs";
import { Button, Textarea } from "@/components/house/forms";
import { InvitationResponse } from "@/components/house/InvitationResponse";
import { useHousePart, useIsHouseSkin } from "@/components/house/kit";
import { calendarLocationLinkUrl } from "@/components/settings/settings-behavior";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { formatLocaleWeekdayMonthDay } from "@/lib/calendar-date-label";
import { calendarPreferredLocale } from "@/lib/calendar-dates";
import {
  removeCalendarTitleEmoji,
  setCalendarTitleEmoji,
  splitLeadingEmoji,
} from "@/lib/calendar-emoji";
import { calendarShortcutKeyCaps } from "@/lib/calendar-keyboard-shortcuts";
import { withOrganizerRow } from "@/lib/calendar-organizer-row";
import { formatDuration } from "@/lib/duration-format";

import { formatReminder, formatReminderTitle } from "../lib/format-reminder";
import { PopoverRailRow } from "./CalendarEventPopoverRail";
import { CalendarJoinSplitButton } from "./CalendarJoinSplitButton";
import { CalendarParticipantAvatar } from "./CalendarParticipantAvatar";

import "@/components/CalendarEventDetailsFields.css";

function activateWith(handler: () => void) {
  return {
    onClick: handler,
    onKeyDown: (key: KeyboardEvent<HTMLElement>) => {
      if (key.key === "Enter" || key.key === " ") {
        key.preventDefault();
        handler();
      }
    },
  };
}

function linkDescriptionText(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const links = /https?:\/\/[^\s<>"']+|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
  let offset = 0;
  for (const match of text.matchAll(links)) {
    const start = match.index;
    let url = match[0].replace(/[.,!?;:]+$/, "");
    while (
      url.endsWith(")") &&
      (url.match(/\)/g)?.length ?? 0) > (url.match(/\(/g)?.length ?? 0)
    ) {
      url = url.slice(0, -1);
    }
    parts.push(text.slice(offset, start));
    const href = url.includes("://") ? url : `mailto:${url}`;
    let safe = true;
    try {
      const parsed = new URL(href);
      safe = !parsed.username && !parsed.password;
    } catch {
      safe = false;
    }
    if (!safe) {
      parts.push(url);
      offset = start + url.length;
      continue;
    }
    // A meeting-provider URL is already represented by the panel's own conference row, which
    // carries the provider's icon. Rendering it again as a bare inline anchor left the
    // description with an unadorned link (row 198: 'Zoom' at hasIcon:false) while every other
    // description link is promoted to a row with an icon. Keep the text, drop the anchor.
    let meetingLink = false;
    if (url.includes("://")) {
      try {
        meetingLink = Boolean(meetingProviderName(href));
      } catch {
        meetingLink = false;
      }
    }
    if (meetingLink) {
      parts.push(url);
      offset = start + url.length;
      continue;
    }
    parts.push(
      <a key={start} href={href} target="_blank" rel="noreferrer">
        {url}
      </a>,
    );
    offset = start + url.length;
  }
  parts.push(text.slice(offset));
  return parts;
}

function renderDescription(text: string): ReactNode {
  if (!/<\/?[a-z][^>]*>/i.test(text)) return linkDescriptionText(text);
  const allowed = new Set([
    "p",
    "div",
    "span",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "s",
    "strike",
    "h1",
    "h2",
    "h3",
    "ul",
    "ol",
    "li",
  ]);
  const blocked = new Set([
    "script",
    "style",
    "iframe",
    "object",
    "embed",
    "svg",
    "math",
    "template",
  ]);
  function render(
    node: DefaultTreeAdapterTypes.ChildNode,
    key: string,
    inLink = false,
  ): ReactNode {
    if (node.nodeName === "#text" && "value" in node)
      return inLink ? node.value : linkDescriptionText(node.value);
    if (!("tagName" in node) || blocked.has(node.tagName)) return null;
    if (node.tagName === "br") return <br key={key} />;
    const children = node.childNodes.map((child, index) =>
      render(child, `${key}-${index}`, inLink || node.tagName === "a"),
    );
    if (node.tagName === "a") {
      const href = node.attrs.find((attr) => attr.name === "href")?.value;
      try {
        const url = href ? new URL(href) : null;
        if (
          url &&
          ["http:", "https:", "mailto:"].includes(url.protocol) &&
          !url.username &&
          !url.password
        )
          return (
            <a key={key} href={url.href} target="_blank" rel="noreferrer">
              {children}
            </a>
          );
      } catch {}
      return <Fragment key={key}>{children}</Fragment>;
    }
    return allowed.has(node.tagName) ? (
      createElement(node.tagName, { key }, children)
    ) : (
      <Fragment key={key}>{children}</Fragment>
    );
  }
  return parseFragment(text).childNodes.map((node, index) =>
    render(node, String(index)),
  );
}

function trimSentencePunctuation(url: string): string {
  let unopened = url.split(")").length - url.split("(").length;
  let end = url.length;
  while (end > 0) {
    const last = url.charAt(end - 1);
    if (last === ")" && unopened > 0) unopened -= 1;
    else if (!".,;!?".includes(last)) break;
    end -= 1;
  }
  return url.slice(0, end);
}

export function eventTextLinks(
  event:
    | Pick<CalendarEvent, "description" | "location" | "attachments">
    | undefined,
): string[] {
  if (!event) return [];
  const links = new Set<string>();
  function add(candidate: string) {
    try {
      const url = new URL(candidate);
      if (
        !["http:", "https:"].includes(url.protocol) ||
        url.username ||
        url.password
      )
        return;
      if (
        url.hostname === "schema.org" ||
        url.hostname === "support.google.com" ||
        (url.hostname === "calendar.google.com" &&
          url.pathname.startsWith("/calendar/"))
      )
        return;
      if (meetingProviderName(url.href)) return;
      links.add(url.href);
    } catch {}
  }
  function visit(node: DefaultTreeAdapterTypes.ChildNode) {
    if (node.nodeName === "#text" && "value" in node) {
      for (const match of node.value.matchAll(/https?:\/\/[^\s<>"']+/gi))
        add(trimSentencePunctuation(match[0]));
    } else if (
      "tagName" in node &&
      ![
        "script",
        "style",
        "iframe",
        "object",
        "svg",
        "math",
        "template",
      ].includes(node.tagName)
    ) {
      if (node.tagName === "a") {
        const href = node.attrs.find((attr) => attr.name === "href")?.value;
        if (href) add(href);
      }
      for (const child of node.childNodes) visit(child);
    }
  }
  for (const value of [event.description, event.location]) {
    if (value) for (const node of parseFragment(value).childNodes) visit(node);
  }
  const attached = new Set(
    (event.attachments ?? []).map((attachment) => attachment.url),
  );
  return [...links].filter((link) => !attached.has(link));
}

export function EventDerivedLinks({
  event,
}: {
  event: Pick<CalendarEvent, "description" | "location" | "attachments">;
}) {
  return eventTextLinks(event).map((url) => (
    <section key={url} className="calendar-event-derived-link">
      <a href={url} title={url} target="_blank" rel="noreferrer">
        <CalendarEventLinkIcon url={url} />
        <span>{eventLinkLabel(url)}</span>
      </a>
    </section>
  ));
}

function eventLinkLabel(value: string): string {
  const url = new URL(value);
  let slug = "";
  if (["figma.com", "www.figma.com"].includes(url.hostname)) {
    slug =
      url.pathname.match(/^\/(?:file|design)\/[^/]+\/(?:.*\/)?([^/]+)$/)?.[1] ??
      "";
    try {
      slug = decodeURIComponent(slug);
    } catch {
      return value;
    }
  } else if (url.hostname === "paper.dropbox.com") {
    slug = url.pathname.match(/\/doc\/(.+)--/)?.[1] ?? "";
  } else if (["dropbox.com", "www.dropbox.com"].includes(url.hostname)) {
    slug = url.pathname.match(/\/([^/]+)\.paper/)?.[1] ?? "";
  }
  return slug.replace(/-/g, " ").trim() || value;
}

export function EventAttachments({
  attachments,
}: {
  attachments?: CalendarEvent["attachments"];
}) {
  return attachments?.map((attachment, index) => {
    let url: URL;
    try {
      url = new URL(attachment.url);
    } catch {
      return null;
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return (
      <div
        className="calendar-panel-row calendar-event-attachment-row"
        key={`${url.href}:${index}`}
      >
        <a
          className="calendar-event-popover-property calendar-event-attachment-link"
          href={url.href}
          target="_blank"
          rel="noopener noreferrer"
        >
          <CalendarEventLinkIcon url={url.href} />
          <span>{attachment.title}</span>
        </a>
      </div>
    );
  });
}

/**
 * The detail panel is five section wrappers, each with 8px vertical padding and a 1px top hairline.
 * The first wrapper draws no hairline. Our panel was a flat list of row-level sections, so each row
 * carried the band itself. The floating event popover is a different surface with one section of
 * its own, so it stays flat.
 */
function PanelGroup({
  active,
  children,
}: {
  active: boolean;
  children: ReactNode;
}) {
  const houseSection = useHousePart("shell.inspector-section");
  if (!active) return <>{children}</>;
  if (Children.toArray(children).length === 0) return null;
  return (
    <div className="calendar-panel-group" {...houseSection}>
      {children}
    </div>
  );
}

export function DetailsPanel({
  event,
  hourCycle,
  displayTimeZone,
  mapProvider = "google-maps",
  upcoming = false,
  upcomingNow,
  saving = false,
  canEdit = false,
  canRespond = false,
  showShortcuts = true,
  dayPlan,
  welcomeChecklist,
  inviteSection,
  popoverMode = false,
  compactSheet = false,
  focusTitleRequest = 0,
  titleFieldRef,
  onUpdateTitle,
  onUpdateFields,
  onUpdateAttendees,
  titleEditRevision = 0,
  defaultReminders,
  onEdit = () => {},
  // The detail panel lets people edit the description and location directly. These open the editor
  // for the event.
  onEditDescription,
  onEditTime,
  onEditRecurrence,
  onEditLocation,
  onEditLinks = onEdit,
  onEditReminders = onEdit,
  onAddParticipant = () => {},
  canInviteParticipants = false,
  onInviteParticipant,
  participantInviteResetKey,
  seriesNavigation,
  onRespond = () => {},
  onRespondWithNote,
  onEditResponseNote,
  onJoin = () => {},
  panelHeader,
  panelToolbar,
}: {
  event?: (CalendarEvent & { calendarColorValue?: string | null }) | undefined;
  hourCycle?: CalendarHourCycle | undefined;
  displayTimeZone?: string | undefined;
  mapProvider?: CalendarMapProvider | undefined;
  upcoming?: boolean | undefined;
  upcomingNow?: Date | undefined;
  saving?: boolean | undefined;
  canEdit?: boolean | undefined;
  canRespond?: boolean | undefined;
  showShortcuts?: boolean | undefined;
  dayPlan?: ReactNode;
  welcomeChecklist?: ReactNode;
  inviteSection?: ReactNode;
  popoverMode?: boolean | undefined;
  compactSheet?: boolean | undefined;
  focusTitleRequest?: number | undefined;
  titleFieldRef?: RefObject<CalendarEventTitleFieldHandle | null> | undefined;
  onUpdateTitle?: ((title: string) => Promise<boolean>) | undefined;
  onUpdateFields?: CommitCalendarEventFields | undefined;
  onUpdateAttendees?:
    | ((
        attendees: NonNullable<CalendarEvent["attendees"]>,
      ) => Promise<boolean | "pending" | "discarded">)
    | undefined;
  /**
   * Bumped when a staged title change is thrown away, so the title field remounts and shows the
   * event's own title again instead of the discarded draft. The field keeps a dirty draft on purpose
   * (that is what lets a save survive a re-render), so only a remount can restore it.
   */
  titleEditRevision?: number | undefined;
  /** The calendar's own default reminders, so an event that uses them shows the rows that will
   * actually fire instead of one line naming the setting (reference measure: its reminder block is
   * 94px of reminder rows; ours was a single 44px row). */
  defaultReminders?: CalendarEventReminder[] | undefined;
  onEdit?: (() => void) | undefined;
  onEditDescription?: (() => void) | undefined;
  onEditTime?: (() => void) | undefined;
  onEditRecurrence?: (() => void) | undefined;
  onEditLocation?: (() => void) | undefined;
  onEditLinks?: (() => void) | undefined;
  onEditReminders?: (() => void) | undefined;
  onAddParticipant?: (() => void) | undefined;
  canInviteParticipants?: boolean | undefined;
  onInviteParticipant?: ((email: string) => Promise<void | false>) | undefined;
  participantInviteResetKey?: number | undefined;
  seriesNavigation?:
    | {
        before: boolean | undefined;
        after: boolean | undefined;
        onGo: (direction: "before" | "after") => void;
      }
    | undefined;
  onRespond?:
    | ((status: "accepted" | "declined" | "tentative") => void)
    | undefined;
  onRespondWithNote?:
    | ((
        status: "accepted" | "declined" | "tentative",
        note: string,
      ) => Promise<boolean>)
    | undefined;
  onEditResponseNote?: (() => void) | undefined;
  onJoin?: ((url: string) => void) | undefined;
  /**
   * The detail panel's own header row: kind label, overflow menu, and close button. This header is
   * the same component as the floating popover's, so the shell supplies it rather than the panel
   * duplicating the markup.
   */
  panelHeader?: ReactNode;
  panelToolbar?: ReactNode;
}) {
  const [showEventTimeZone, setShowEventTimeZone] = useState(false);
  const [responseNoteOpen, setResponseNoteOpen] = useState(false);
  const [responseNote, setResponseNote] = useState("");
  const [noteStatus, setNoteStatus] = useState<
    "accepted" | "declined" | "tentative"
  >("accepted");
  const [noteFailed, setNoteFailed] = useState(false);
  const t = useT();
  const { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } =
    useFormDialog();
  const minutesUntilStart =
    upcoming && upcomingNow && event
      ? Math.ceil((Date.parse(event.startAt) - upcomingNow.getTime()) / 60_000)
      : 0;
  const house = useIsHouseSkin();
  const houseRow = useHousePart("shell.inspector-row");
  const AllDayAction = house ? Button : "button";
  const participantOverlayControls = useParticipantOverlayControls();

  // The panel shows times in YOUR primary zone until the time zone row is used, which asks for the
  // event's own zone (see the state above).
  const eventTimeZone = event?.startTimeZone;
  const effectiveTimeZone =
    showEventTimeZone && eventTimeZone ? eventTimeZone : displayTimeZone;
  const panelTimeZone = effectiveTimeZone ?? eventTimeZone ?? displayTimeZone;
  const timeBlockOpensExpanded = Boolean(
    (eventTimeZone && displayTimeZone && eventTimeZone !== displayTimeZone) ||
    event?.recurringEventId ||
    event?.allDay,
  );
  const showingEventTimeZone = Boolean(
    eventTimeZone && effectiveTimeZone === eventTimeZone,
  );
  const timeZoneToggleLabel = showingEventTimeZone
    ? t("calendarStudio.switchToPrimaryTimeZone")
    : canEdit && onEditTime
      ? t("calendarStudio.switchToEventTimeZoneToEdit")
      : t("calendarStudio.switchToEventTimeZone");
  const titleRef = useRef<HTMLDivElement>(null);
  const [showAllAttendees, setShowAllAttendees] = useState(false);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);

  // The title field owns the draft and any save already in flight. Emoji
  // changes are derived from its committed title so choosing one never
  // overwrites an edit that the picker's opening blur just started saving.
  const changeTitleEmoji = async (
    withEmoji: (title: string) => string,
  ): Promise<void> => {
    if (!event) return;
    setEmojiPickerOpen(false);
    const titleField = titleFieldRef?.current;
    const committedTitle = titleField ? await titleField.commit() : event.title;
    // A failed title save must not be followed by a second full-title write.
    if (committedTitle === null) return;
    const nextTitle = withEmoji(committedTitle);
    if (!nextTitle || nextTitle === committedTitle) return;
    try {
      await onUpdateTitle?.(nextTitle);
    } catch {
      // The title field already reports its own save state for this surface.
    }
  };
  const leadingTitleEmoji = event ? splitLeadingEmoji(event.title) : null;
  const [expandedAttendees, setExpandedAttendees] = useState<
    Record<string, boolean>
  >({});
  useEffect(() => setExpandedAttendees({}), [event?.id]);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  useEffect(() => setShowAllAttendees(false), [event?.id]);
  useEffect(() => setResponseNoteOpen(false), [event?.id]);
  const rawEventCalendarColor = event?.calendarColorValue?.trim();
  const eventCalendarSwatchColor =
    rawEventCalendarColor && /^#[\da-f]{6}$/i.test(rawEventCalendarColor)
      ? rawEventCalendarColor.toLowerCase()
      : undefined;
  useEffect(() => {
    if (focusTitleRequest > 0) {
      (popoverMode ? titleFieldRef?.current : titleRef.current)?.focus();
    }
  }, [focusTitleRequest, popoverMode]);
  const fields = calendarEventFields(event, canEdit);
  const canEditRecurrence =
    canEdit &&
    event?.provider === "google_calendar" &&
    event.eventType !== "birthday" &&
    (!event.endTimeUnspecified || event.allDay);
  const conferenceUrl = fields.conferenceUrl;
  const derivedLinks = eventTextLinks(event);
  const meetingProvider = fields.provider;
  const meetingEntry = event?.conferenceData?.entryPoints?.find(
    (entry) => entry.uri === conferenceUrl,
  );
  let meetingCode =
    meetingEntry?.password ||
    meetingEntry?.passcode ||
    meetingEntry?.pin ||
    meetingEntry?.meetingCode;
  if (!meetingCode && conferenceUrl && meetingProvider) {
    try {
      const url = new URL(conferenceUrl);
      if (meetingProvider === "Zoom") {
        meetingCode =
          url.search.match(/[?&]pwd=([^&]*)/i)?.[1] ||
          url.pathname.split("/")[2];
      } else if (meetingProvider === "Google Meet") {
        meetingCode = url.pathname.split("/")[1];
      }
    } catch {
      meetingCode = undefined;
    }
  }
  // The panel labels the join button "Join Zoom" and shows the provider's meeting id beneath it.
  // Provider naming therefore belongs to the panel, not only to the floating popover.
  const joinLabel = t(fields.joinKey, { provider: meetingProvider ?? "" });
  const locationRepeatsMeeting = Boolean(
    conferenceUrl &&
    meetingProvider &&
    event?.location &&
    !/\s/.test(event.location.trim()) &&
    meetingProviderName(event.location.trim()),
  );
  const locationMapHref = event?.location
    ? calendarLocationLinkUrl(event.location, mapProvider)
    : null;
  const proposalUrl = calendarProposalLink(event?.htmlLink);
  const selfAttendee = event?.attendees?.find((attendee) => attendee.self);
  const availabilityLabel =
    event?.transparency === "transparent"
      ? t("calendarStudio.free")
      : t("calendarStudio.busy");
  const visibilityLabel =
    event?.visibility === "public"
      ? t("calendarStudio.publicVisibility")
      : event?.visibility === "private"
        ? t("calendarStudio.privateVisibility")
        : event?.visibility === "confidential"
          ? t("calendarStudio.confidentialVisibility")
          : t("calendarStudio.defaultVisibilityLabel");
  const reminderLabels = (
    event?.remindersUseDefault
      ? (defaultReminders ?? [])
      : (event?.reminders ?? [])
  ).map((reminder) => {
    const title = formatReminderTitle(reminder.minutes, t);
    const fullLabel = formatReminder(reminder.minutes, t);
    const titleOffset = fullLabel.indexOf(title);
    return {
      fullLabel,
      title: titleOffset < 0 ? fullLabel : title,
      detail:
        titleOffset < 0
          ? ""
          : `${fullLabel.slice(0, titleOffset)}${fullLabel.slice(titleOffset + title.length)}`.trim(),
      detailBeforeTitle: titleOffset > 0,
    };
  });
  const remindersEditable =
    !!event &&
    event.readOnly !== true &&
    !event.holdGroupId &&
    event.eventType !== "focusTime" &&
    event.eventType !== "outOfOffice";
  const blockedCalendarsDetail =
    (event?.blockedOnCalendars?.length ?? 0) > 0
      ? t(/* i18n-key-ignore */ "calendarStudio.conflictCalendarsMore", {
          count: event?.blockedOnCalendars?.length,
        })
      : null;
  const attendees = sortDetailParticipants(event?.attendees ?? []);
  const people = attendees.filter((attendee) => !attendee.resource);
  const participantEmailUrl = event ? getParticipantEmailUrl(event) : null;
  const participantsEditable =
    canEdit && event?.readOnly !== true && !!onUpdateAttendees;
  const changeAllParticipants = (
    change: "required" | "optional" | "remove",
  ) => {
    if (!onUpdateAttendees) return;
    const current = event?.attendees ?? [];
    void onUpdateAttendees(
      change === "remove"
        ? current.filter((attendee) => attendee.self)
        : current.map((attendee) =>
            attendee.self || attendee.resource
              ? attendee
              : { ...attendee, optional: change === "optional" },
          ),
    );
  };
  const others = people.filter((attendee) => !attendee.self);
  const optionalParticipants = others.some((attendee) => attendee.optional);
  const requiredParticipants = others.some((attendee) => !attendee.optional);
  const copyableEmails = people.flatMap((attendee) =>
    attendee.email ? [attendee.email] : [],
  );
  const responseSummary = (
    [
      ["accepted", "calendarStudio.participantsYes"],
      ["tentative", "calendarStudio.participantsMaybe"],
      ["declined", "calendarStudio.participantsNo"],
      ["needsAction", "calendarStudio.participantsAwaiting"],
    ] as const
  )
    .flatMap(([status, key]) => {
      const count = people.filter(
        (attendee) => attendee.responseStatus === status,
      ).length;
      return count ? [t(key, { count })] : [];
    })
    .join(", ");
  const collapsedGuestLimit = attendees.some(
    (attendee) => attendee.self && attendee.organizer,
  )
    ? 4
    : 3;
  // The panel collapses a long participant list behind a "See all N participants" row, as the
  // floating popover does. Without this the panel rendered the whole list. The limit below is one
  // lower when the signed-in user is not the organizer.
  const listedAttendees = withOrganizerRow(attendees, event);
  const listedPeopleCount = listedAttendees.filter(
    (attendee) => !attendee.resource,
  ).length;
  const visibleAttendees =
    !showAllAttendees && listedAttendees.length >= 6
      ? listedAttendees.filter(
          (attendee, index) =>
            index < collapsedGuestLimit ||
            attendee.organizer ||
            attendee.self ||
            attendee.resource,
        )
      : listedAttendees;
  const expandParticipants =
    visibleAttendees.length < listedAttendees.length ? (
      <Button
        className="calendar-event-see-all-participants"
        type="button"
        variant="ghost"
        size="xs"
        aria-expanded={false}
        onClick={() => setShowAllAttendees(true)}
      >
        <IconDotsVertical size={16} aria-hidden="true" />
        <span>
          {t("calendarStudio.seeAllParticipants", {
            count: people.length,
          })}
        </span>
      </Button>
    ) : null;
  const rsvpOptions = [
    { label: t("calendarStudio.rsvpYes"), value: "accepted" as const },
    { label: t("calendarStudio.rsvpNo"), value: "declined" as const },
    { label: t("calendarStudio.rsvpMaybe"), value: "tentative" as const },
  ];
  const rsvpLabelId = `${useId()}-rsvp-label`;
  const rsvpControls =
    selfAttendee && canRespond ? (
      <div className="calendar-event-rsvp">
        {house ? (
          <InvitationResponse
            value={selfAttendee.responseStatus}
            onRespond={onRespond}
          />
        ) : (
          <>
            <span id={rsvpLabelId} hidden>
              {t("calendarStudio.respondToInvitation")}
            </span>
            <div
              className="calendar-event-rsvp-options"
              role="group"
              aria-labelledby={rsvpLabelId}
            >
              {rsvpOptions.map((option) => (
                <Button
                  key={option.value}
                  size="sm"
                  variant={
                    selfAttendee.responseStatus === option.value
                      ? "default"
                      : "outline"
                  }
                  aria-pressed={selfAttendee.responseStatus === option.value}
                  onClick={() => onRespond(option.value)}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          </>
        )}
        {onRespondWithNote ? (
          <Button
            className="calendar-event-rsvp-note"
            type="button"
            variant="ghost"
            size="sm"
            aria-label={t("calendarStudio.editResponseNote")}
            onClick={() => {
              // A recurring event's note edit needs the caller's repeat-aware dialog, which
              // carries This event / All events; the local dialog below cannot express a scope.
              if (onEditResponseNote) {
                onEditResponseNote();
                return;
              }
              setResponseNote(selfAttendee.comment ?? "");
              setNoteStatus(
                selfAttendee.responseStatus === "declined" ||
                  selfAttendee.responseStatus === "tentative"
                  ? selfAttendee.responseStatus
                  : "accepted",
              );
              setNoteFailed(false);
              setResponseNoteOpen(true);
            }}
          >
            <IconPencil size={14} aria-hidden="true" />
          </Button>
        ) : null}
      </div>
    ) : null;
  const seriesNavigationControls =
    seriesNavigation && fields.recurring ? (
      <div className="calendar-event-popover-series-nav">
        {(["before", "after"] as const).map((direction) => (
          <Button
            key={direction}
            type="button"
            variant="ghost"
            size={house ? "icon-xs" : "icon"}
            title={t(
              direction === "before"
                ? "calendarStudio.previousInSeries"
                : "calendarStudio.nextInSeries",
            )}
            aria-label={t(
              direction === "before"
                ? "calendarStudio.previousInSeries"
                : "calendarStudio.nextInSeries",
            )}
            disabled={seriesNavigation[direction] !== true}
            onClick={(click) => {
              // The button sits inside the clickable repeat row; the row must not also open.
              click.stopPropagation();
              seriesNavigation.onGo(direction);
            }}
            onKeyDown={(key) => key.stopPropagation()}
          >
            {direction === "before" ? (
              <IconChevronLeft size={16} aria-hidden="true" />
            ) : (
              <IconChevronRight size={16} aria-hidden="true" />
            )}
          </Button>
        ))}
      </div>
    ) : null;
  const renderJoinSection = (conferenceUrl: string, allDay: boolean) => (
    <section className="calendar-panel-section calendar-panel-row calendar-event-join">
      <CalendarJoinSplitButton
        label={joinLabel}
        conferenceUrl={conferenceUrl}
        onJoin={() => onJoin(conferenceUrl)}
        allDay={allDay}
      />
    </section>
  );
  const renderConferenceField = (
    conferenceUrl: string,
    meetingProvider: string,
  ) => (
    <a
      className="calendar-event-field calendar-event-conference-row"
      href={conferenceUrl}
      target="_blank"
      rel="noreferrer"
    >
      {meetingProvider === "Zoom" ? (
        <IconBrandZoom size={16} aria-hidden="true" />
      ) : (
        <IconVideo size={15} aria-hidden="true" />
      )}
      <div className="calendar-event-field-text">
        <div>{meetingProvider}</div>
        {meetingCode ? (
          <label className="calendar-event-field-detail">{meetingCode}</label>
        ) : null}
      </div>
    </a>
  );
  return (
    <div
      className="calendar-details-content"
      data-compact-sheet={compactSheet || undefined}
    >
      <Dialog open={responseNoteOpen} onOpenChange={setResponseNoteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("calendarStudio.editResponseNote")}</DialogTitle>
          </DialogHeader>
          <Textarea
            aria-label={t("calendarStudio.responseNote")}
            maxLength={1024}
            value={responseNote}
            onChange={(event) => setResponseNote(event.target.value)}
          />
          <label>
            {t("calendarStudio.respondToInvitation")}
            <select
              value={noteStatus}
              onChange={(event) =>
                setNoteStatus(
                  event.target.value as "accepted" | "declined" | "tentative",
                )
              }
            >
              {rsvpOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          {noteFailed ? (
            <p role="alert">{t("calendarStudio.changeFailed")}</p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setResponseNoteOpen(false)}
            >
              {t("calendarStudio.cancel")}
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={async () => {
                setNoteFailed(false);
                setResponseNoteOpen(false);
                if (!(await onRespondWithNote?.(noteStatus, responseNote))) {
                  setNoteFailed(true);
                  setResponseNoteOpen(true);
                }
              }}
            >
              {t("calendarStudio.saveChanges")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {event && upcoming && !popoverMode ? (
        <>
          <div className="calendar-panel-heading calendar-panel-heading-upcoming">
            {minutesUntilStart > 0 && Number.isFinite(minutesUntilStart)
              ? t("calendarStudio.upcomingStartsIn", {
                  duration: formatDuration(minutesUntilStart, t, {
                    short: true,
                  }),
                })
              : t("calendarStudio.upcomingEvent")}
          </div>
          <section className="calendar-upcoming-event">
            <div className="calendar-upcoming-event-header">
              <button
                type="button"
                className="calendar-selected-title"
                data-user-content
                onClick={onEdit}
              >
                {event.title}
              </button>
              {participantEmailUrl ? (
                <a
                  className="calendar-event-guest-email"
                  href={participantEmailUrl}
                  aria-label={t(
                    "calendarStudio.commandLabels.emailParticipants",
                    { count: people.length },
                  )}
                >
                  <IconMail size={16} aria-hidden="true" />
                </a>
              ) : null}
            </div>
            <div className="calendar-upcoming-event-time">
              {event.allDay ? (
                t("calendarStudio.allDayEvent")
              ) : (
                <>
                  {event.endTimeUnspecified
                    ? formatEventTime(
                        new Date(event.startAt),
                        effectiveTimeZone ?? event.startTimeZone,
                        hourCycle,
                      )
                    : formatZonedEventTimeRange(
                        new Date(event.startAt),
                        new Date(event.endAt),
                        effectiveTimeZone ??
                          event.startTimeZone ??
                          Intl.DateTimeFormat().resolvedOptions().timeZone,
                        hourCycle,
                      )}
                  {event.endTimeUnspecified ? null : (
                    <span className="calendar-event-duration">
                      {formatPanelDuration(
                        Math.max(
                          0,
                          Math.round(
                            (Date.parse(event.endAt) -
                              Date.parse(event.startAt)) /
                              60_000,
                          ),
                        ),
                      )}
                    </span>
                  )}
                </>
              )}
            </div>
            {event.location && !locationRepeatsMeeting ? (
              <div className="calendar-upcoming-event-location">
                {event.location}
              </div>
            ) : null}
            {conferenceUrl
              ? renderJoinSection(conferenceUrl, event.allDay)
              : null}
          </section>
        </>
      ) : event ? (
        <>
          {!popoverMode && panelHeader ? (
            <div className="calendar-panel-header-slot">
              <div className="calendar-panel-toolbar">{panelToolbar}</div>
              {panelHeader}
            </div>
          ) : null}
          <PanelGroup active={!popoverMode}>
            <section className="calendar-selected-event">
              {canEdit && event.readOnly !== true && onUpdateTitle ? (
                <div className="calendar-selected-title-row">
                  <CalendarEventTitleField
                    key={`${event.id}:${titleEditRevision}`}
                    ref={titleFieldRef}
                    ariaLabel={t("calendarStudio.settings.menuBar.eventTitle")}
                    className="calendar-selected-title"
                    editable={Boolean(onUpdateTitle)}
                    title={event.titleMissing ? "" : event.title}
                    onUpdateTitle={onUpdateTitle}
                  />
                  <Popover
                    open={emojiPickerOpen}
                    onOpenChange={setEmojiPickerOpen}
                  >
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="calendar-selected-emoji-trigger"
                        aria-label={t("calendarStudio.emojiPicker.dialogLabel")}
                      >
                        <IconMoodSmile size={16} aria-hidden="true" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent
                      align="start"
                      className="calendar-selected-emoji-content"
                    >
                      <CalendarEmojiPicker
                        onSelect={(emoji) =>
                          void changeTitleEmoji((title) =>
                            setCalendarTitleEmoji(title, emoji),
                          )
                        }
                        onRemove={() =>
                          void changeTitleEmoji(removeCalendarTitleEmoji)
                        }
                        // Removing the only emoji would leave an empty title,
                        // which the calendar refuses, so Remove is not offered.
                        showRemove={
                          leadingTitleEmoji !== null &&
                          leadingTitleEmoji.emoji !== null &&
                          leadingTitleEmoji.rest !== ""
                        }
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              ) : (
                (() => {
                  const readOnlyTitle = (
                    <div
                      ref={titleRef}
                      className="calendar-selected-title"
                      role="textbox"
                      aria-readonly="true"
                      aria-label={event.title}
                      tabIndex={0}
                      onDoubleClick={onEdit}
                      onKeyDown={(keyEvent) => {
                        if (keyEvent.key === "Enter") onEdit();
                      }}
                    >
                      <span data-user-content>{event.title}</span>
                    </div>
                  );
                  return popoverMode ? (
                    readOnlyTitle
                  ) : (
                    <div className="calendar-selected-title-frame">
                      <div className="calendar-selected-title-highlight">
                        {readOnlyTitle}
                      </div>
                    </div>
                  );
                })()
              )}
            </section>
          </PanelGroup>

          <PanelGroup active={!popoverMode}>
            {/*
             * The when-section is one section with four rows, in this order: the two time fields
             * inside a 62px block, the all-day row, the time-zone row, and the repeat row. Keeping
             * them in one section lets the rows line up with the section's band spacing.
             */}
            <section className="calendar-event-schedule-summary">
              {event.allDay ? (
                popoverMode ? (
                  <PopoverRailRow
                    className="calendar-panel-row calendar-event-when-row"
                    icon={
                      <IconClockHour9
                        className="calendar-event-clock"
                        size={16}
                        stroke={1.6}
                        aria-hidden="true"
                      />
                    }
                    {...houseRow}
                  >
                    <span className="calendar-event-time-range">
                      <span className="calendar-panel-row-value">
                        {t("calendarStudio.allDayEvent")}
                      </span>
                      <span className="calendar-event-duration">
                        {formatLocaleWeekdayMonthDay(
                          getEventStartDate(event, panelTimeZone),
                        )}
                      </span>
                    </span>
                  </PopoverRailRow>
                ) : (
                  <div className="calendar-event-when-times">
                    <div className="calendar-event-when-input-row calendar-event-when-row calendar-event-all-day-date-row">
                      <IconClockHour9
                        className="calendar-event-clock"
                        size={16}
                        stroke={1.6}
                        aria-hidden="true"
                      />
                      <input
                        className="calendar-event-time-input calendar-event-all-day-date-start"
                        readOnly
                        tabIndex={-1}
                        aria-label={t("calendarStudio.date")}
                        value={formatLocaleWeekdayMonthDay(
                          getEventStartDate(event, panelTimeZone),
                        )}
                      />
                      {event.endTimeUnspecified ? null : (
                        <input
                          className="calendar-event-time-input calendar-event-time-input--date calendar-event-all-day-date-end"
                          readOnly
                          tabIndex={-1}
                          aria-label={t("calendarStudio.endDate")}
                          value={formatLocaleWeekdayMonthDay(
                            getAllDayEventEndDate(event) ??
                              getEventStartDate(event, panelTimeZone),
                          )}
                        />
                      )}
                    </div>
                  </div>
                )
              ) : !popoverMode ? (
                <div className="calendar-event-when-times">
                  <div
                    className="calendar-event-when-input-row calendar-event-when-row"
                    {...(canEdit && onEditTime
                      ? {
                          onClick: onEditTime,
                          onKeyDown: (key: KeyboardEvent<HTMLDivElement>) => {
                            if (key.key === "Enter" || key.key === " ") {
                              key.preventDefault();
                              onEditTime();
                            }
                          },
                          role: "button",
                          tabIndex: 0,
                        }
                      : {})}
                  >
                    <div className="calendar-event-time-input-wrap calendar-event-time-input-wrap--start">
                      <IconClockHour9
                        className="calendar-event-clock"
                        size={16}
                        stroke={1.6}
                        aria-hidden="true"
                      />
                      <input
                        className="calendar-event-time-input calendar-event-when-start"
                        readOnly
                        tabIndex={-1}
                        placeholder={t("calendarStudio.startTimePlaceholder")}
                        value={formatEventTime(
                          new Date(event.startAt),
                          effectiveTimeZone ?? event.startTimeZone,
                          hourCycle,
                          compactSheet,
                        )}
                      />
                    </div>
                    {event.endTimeUnspecified ? null : (
                      <div className="calendar-event-time-input-wrap calendar-event-time-input-wrap--end">
                        <IconArrowRight
                          className="calendar-event-time-arrow"
                          size={15}
                          stroke={1.1}
                          aria-hidden="true"
                        />
                        <input
                          className="calendar-event-time-input calendar-event-when-end"
                          readOnly
                          tabIndex={-1}
                          placeholder={t("calendarStudio.endTimePlaceholder")}
                          value={formatEventTime(
                            new Date(event.endAt),
                            effectiveTimeZone ??
                              event.endTimeZone ??
                              event.startTimeZone,
                            hourCycle,
                            compactSheet,
                          )}
                        />
                        <div className="calendar-event-duration">
                          {formatPanelDuration(
                            Math.max(
                              0,
                              Math.round(
                                (Date.parse(event.endAt) -
                                  Date.parse(event.startAt)) /
                                  60_000,
                              ),
                            ),
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  {event.endTimeUnspecified ? null : (
                    <div className="calendar-event-when-input-row calendar-event-when-date-input-row">
                      <div className="calendar-event-time-input-wrap calendar-event-time-input-wrap--date">
                        {house && (
                          <IconCalendarEvent size={16} aria-hidden="true" />
                        )}
                        <input
                          className="calendar-event-time-input calendar-event-time-input--date"
                          readOnly
                          tabIndex={-1}
                          aria-label={t("calendarStudio.date")}
                          value={formatLocaleWeekdayMonthDay(
                            getEventStartDate(event, panelTimeZone),
                          )}
                        />
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="calendar-event-when-times">
                  <PopoverRailRow
                    className="calendar-panel-row calendar-event-when-row"
                    icon={
                      <IconClockHour9
                        className="calendar-event-clock"
                        size={16}
                        stroke={1.6}
                        aria-hidden="true"
                      />
                    }
                    {...houseRow}
                    {...(canEdit && onEditTime
                      ? {
                          onClick: onEditTime,
                          onKeyDown: (key: KeyboardEvent<HTMLDivElement>) => {
                            if (key.key === "Enter" || key.key === " ") {
                              key.preventDefault();
                              onEditTime();
                            }
                          },
                          role: "button",
                          tabIndex: 0,
                        }
                      : {})}
                  >
                    <span className="calendar-event-time-range">
                      <span className="calendar-panel-row-value calendar-event-when-start">
                        {formatEventTime(
                          new Date(event.startAt),
                          effectiveTimeZone ?? event.startTimeZone,
                          hourCycle,
                          compactSheet,
                        )}
                      </span>
                      {event.endTimeUnspecified ? null : (
                        <>
                          <IconArrowRight
                            className="calendar-event-time-arrow"
                            size={15}
                            stroke={1.1}
                            aria-hidden="true"
                          />
                          <span className="calendar-panel-row-value calendar-event-when-end">
                            {formatEventTime(
                              new Date(event.endAt),
                              effectiveTimeZone ??
                                event.endTimeZone ??
                                event.startTimeZone,
                              hourCycle,
                              compactSheet,
                            )}
                          </span>
                          <span className="calendar-event-duration">
                            {formatPanelDuration(
                              Math.max(
                                0,
                                Math.round(
                                  (Date.parse(event.endAt) -
                                    Date.parse(event.startAt)) /
                                    60_000,
                                ),
                              ),
                            )}
                          </span>
                        </>
                      )}
                    </span>
                  </PopoverRailRow>
                  {event.endTimeUnspecified ? null : (
                    <PopoverRailRow
                      className="calendar-panel-row calendar-event-when-row calendar-event-when-date-row"
                      {...houseRow}
                    >
                      <span className="calendar-event-date-value">
                        {formatLocaleWeekdayMonthDay(
                          getEventStartDate(event, panelTimeZone),
                        )}
                      </span>
                    </PopoverRailRow>
                  )}
                </div>
              )}
            </section>

            {!popoverMode && canEdit ? (
              <section
                className={
                  house
                    ? "calendar-all-day-action"
                    : "calendar-panel-row calendar-event-all-day-row"
                }
                {...houseRow}
              >
                {!house && (
                  <>
                    <IconCalendarEvent size={15} aria-hidden="true" />
                    <span className="calendar-panel-row-value">
                      {t("calendarStudio.allDay")}
                    </span>
                  </>
                )}
                {/* This action opens the editor. Only the editable field changes All-day. */}
                <AllDayAction
                  type="button"
                  {...(house ? { variant: "ghost" as const } : {})}
                  className={
                    house
                      ? "calendar-open-all-day"
                      : "calendar-panel-row-switch"
                  }
                  aria-label={t("calendarStudio.allDay")}
                  onClick={onEdit}
                >
                  {house ? (
                    <>
                      <IconSun size={16} aria-hidden="true" />
                      <span>{t("calendarStudio.allDay")}</span>
                      {event.allDay && (
                        <IconCheck size={16} aria-hidden="true" />
                      )}
                      <IconPencil size={16} aria-hidden="true" />
                    </>
                  ) : (
                    <span
                      className="calendar-event-popover-switch"
                      data-state={event.allDay ? "checked" : "unchecked"}
                      aria-hidden="true"
                    >
                      <span />
                    </span>
                  )}
                </AllDayAction>
              </section>
            ) : null}

            {canGuestProposeNewTime(event) ? (
              <a
                className="calendar-propose-time"
                role="button"
                href={proposalUrl}
                target={proposalUrl ? "_blank" : undefined}
                rel={proposalUrl ? "noreferrer" : undefined}
                aria-disabled={!proposalUrl}
                onClick={(click) => {
                  if (!proposalUrl) click.preventDefault();
                }}
              >
                <div className="calendar-propose-time-label">
                  <IconExternalLink size={15} aria-hidden="true" />
                  {t("calendarStudio.proposeNewTime")}
                </div>
              </a>
            ) : null}

            {!popoverMode &&
            !event.allDay &&
            panelTimeZone &&
            (canEdit || timeBlockOpensExpanded) ? (
              <TooltipProvider>
                <Tooltip disableHoverableContent>
                  <TooltipTrigger asChild>
                    <section
                      className="calendar-panel-row calendar-event-timezone"
                      {...houseRow}
                      role="button"
                      tabIndex={0}
                      aria-label={
                        eventTimeZone ? timeZoneToggleLabel : undefined
                      }
                      onPointerDown={(pointer) => pointer.preventDefault()}
                      onClick={(click) => {
                        if (!eventTimeZone) return;
                        click.preventDefault();
                        setShowEventTimeZone((current) => !current);
                      }}
                      onKeyDown={(key) => {
                        if (!eventTimeZone) return;
                        if (key.key === "Enter" || key.key === " ") {
                          key.preventDefault();
                          setShowEventTimeZone((current) => !current);
                        }
                      }}
                    >
                      <span className="calendar-panel-row-field">
                        <IconWorld size={15} />
                        <span className="calendar-panel-row-value">
                          {formatPanelTimeZoneLabel(panelTimeZone)}
                        </span>
                      </span>
                    </section>
                  </TooltipTrigger>
                  {eventTimeZone ? (
                    <TooltipContent
                      side="top"
                      onPointerDownOutside={(outside) => {
                        const target = outside.detail.originalEvent.target;
                        if (
                          target instanceof Element &&
                          target.closest(".calendar-event-timezone")
                        ) {
                          outside.preventDefault();
                        }
                      }}
                    >
                      {timeZoneToggleLabel}
                    </TooltipContent>
                  ) : null}
                </Tooltip>
              </TooltipProvider>
            ) : null}

            {!popoverMode &&
            !fields.recurring &&
            (canEdit || !(event.attendees && event.attendees.length > 0)) ? (
              <section
                className="calendar-panel-row calendar-event-recurrence"
                {...houseRow}
                aria-label={t("calendarStudio.recurrence")}
                {...(canEditRecurrence
                  ? {
                      role: "button",
                      tabIndex: 0,
                      onClick: onEditRecurrence ?? onEdit,
                      onKeyDown: (key: KeyboardEvent<HTMLElement>) => {
                        if (key.key === "Enter" || key.key === " ") {
                          key.preventDefault();
                          (onEditRecurrence ?? onEdit)();
                        }
                      },
                    }
                  : {})}
              >
                <span className="calendar-panel-row-field">
                  {house ? (
                    <IconRefresh size={16} aria-hidden="true" />
                  ) : (
                    <IconCalendarEvent size={15} />
                  )}
                  <span className="calendar-panel-row-value">
                    {t("calendarStudio.recurrence")}
                  </span>
                </span>
              </section>
            ) : null}

            {fields.recurring && !popoverMode ? (
              <section
                className="calendar-panel-row calendar-event-recurrence"
                {...houseRow}
                aria-busy={!event.recurrence?.length}
                {...(canEditRecurrence && onEditRecurrence
                  ? {
                      // Named by its rule alone: the series buttons nested in the row must not
                      // also name it.
                      "aria-label": event.recurrence?.length
                        ? recurrenceLabelText(
                            event.recurrence,
                            getEventRecurrenceStart(event, displayTimeZone),
                            event.startTimeZone ?? displayTimeZone,
                            calendarPreferredLocale(),
                            t,
                          )
                        : t("calendarStudio.recurrence"),
                      onClick: onEditRecurrence,
                      onKeyDown: (key: KeyboardEvent<HTMLElement>) => {
                        if (key.key === "Enter" || key.key === " ") {
                          key.preventDefault();
                          onEditRecurrence();
                        }
                      },
                      role: "button",
                      tabIndex: 0,
                    }
                  : {})}
              >
                <span className="calendar-panel-row-field">
                  {house ? (
                    <IconRefresh size={16} aria-hidden="true" />
                  ) : (
                    <IconCalendarEvent size={15} />
                  )}
                  <span className="calendar-panel-row-value">
                    {event.recurrence?.length
                      ? recurrenceLabelText(
                          event.recurrence,
                          getEventRecurrenceStart(event, displayTimeZone),
                          event.startTimeZone ?? displayTimeZone,
                          calendarPreferredLocale(),
                          t,
                        )
                      : t("calendarStudio.recurrence")}
                  </span>
                </span>
                {seriesNavigationControls}
              </section>
            ) : null}

            {event.provider === "google_calendar" &&
            !event.allDay &&
            canEdit &&
            event.organizerSelf === true ? (
              <a
                className="calendar-propose-time calendar-find-new-time"
                role="button"
                href={proposalUrl}
                target={proposalUrl ? "_blank" : undefined}
                rel={proposalUrl ? "noreferrer" : undefined}
                aria-disabled={!proposalUrl}
                onClick={(click) => {
                  if (!proposalUrl) click.preventDefault();
                }}
              >
                <div className="calendar-propose-time-label">
                  {house ? (
                    <IconWand size={16} aria-hidden="true" />
                  ) : (
                    <IconCalendarEvent size={15} aria-hidden="true" />
                  )}
                  {t("calendarStudio.findNewTime")}
                </div>
              </a>
            ) : null}

            {popoverMode ? (
              <div className="calendar-event-popover-schedule-options">
                {canEdit ? (
                  <PopoverPropertyButton
                    active={event.allDay}
                    className={
                      house
                        ? "calendar-open-all-day-property"
                        : "calendar-event-popover-property--toggle"
                    }
                    trailingIcon={
                      house ? <IconPencil size={16} aria-hidden="true" /> : null
                    }
                    disabled={!canEdit}
                    icon={
                      house ? (
                        <IconSun size={16} aria-hidden="true" />
                      ) : (
                        <span
                          className="calendar-event-popover-switch"
                          data-state={event.allDay ? "checked" : "unchecked"}
                          aria-hidden="true"
                        >
                          <span />
                        </span>
                      )
                    }
                    label={t("calendarStudio.allDay")}
                    onClick={onEdit}
                  />
                ) : null}
                {!event.allDay ? (
                  <PopoverPropertyButton
                    // The property row is a view toggle, not an edit: it flips
                    // the panel between the primary and event zones even when
                    // the event is read-only.
                    {...(event.startTimeZone
                      ? { ariaLabel: timeZoneToggleLabel }
                      : {})}
                    disabled={!event.startTimeZone && !canEdit}
                    className="calendar-event-popover-timezone"
                    icon={
                      <IconWorld
                        className="calendar-event-popover-timezone-icon"
                        size={16}
                        stroke={1.25}
                        aria-hidden="true"
                      />
                    }
                    label={
                      panelTimeZone
                        ? renderPopoverTimeZoneLabel(panelTimeZone)
                        : t("calendarStudio.timeZone")
                    }
                    trailingIcon={
                      <IconArrowBackUp
                        size={16}
                        stroke={1.5}
                        aria-hidden="true"
                      />
                    }
                    onClick={() => {
                      if (event.startTimeZone) {
                        setShowEventTimeZone((current) => !current);
                        return;
                      }
                      onEdit();
                    }}
                  />
                ) : null}
                <div className="calendar-event-popover-recurrence-row">
                  <PopoverPropertyButton
                    active={Boolean(event.recurrence?.length)}
                    disabled={!canEdit}
                    className="calendar-event-popover-property--quiet"
                    icon={
                      <IconRefresh
                        className="calendar-event-popover-repeat-icon"
                        size={16}
                        stroke={1.4}
                        aria-hidden="true"
                      />
                    }
                    label={
                      event.recurrence?.length
                        ? renderPopoverRecurrenceLabel(
                            event.recurrence,
                            getEventRecurrenceStart(event, displayTimeZone),
                            event.startTimeZone ?? displayTimeZone,
                            calendarPreferredLocale(),
                            t,
                          )
                        : t("calendarStudio.recurrence")
                    }
                    onClick={onEdit}
                  />
                  {seriesNavigationControls}
                </div>
              </div>
            ) : null}
          </PanelGroup>

          <PanelGroup active={!popoverMode}>
            {event.attendees?.length ||
            conferenceUrl ||
            event.conferenceData?.conferenceSolution?.name ? (
              <>
                <section className="calendar-panel-section calendar-event-guests">
                  {listedPeopleCount > 2 ? (
                    <h3 className="calendar-panel-heading">
                      {popoverMode ? (
                        <IconUser size={15} />
                      ) : (
                        <IconUsers size={15} />
                      )}
                      {/*
                       * The panel heading is the participants summary, such as "11 participants, 10
                       * yes, 1 no", which the popover already renders. The legacy "Guests (N)"
                       * heading is not used.
                       */}
                      <span className="calendar-event-guest-heading-text">
                        <span>
                          {t("calendarStudio.participantsCount", {
                            count: people.length,
                          })}
                        </span>
                        {responseSummary ? (
                          <span className="calendar-event-guest-summary">
                            {responseSummary}
                          </span>
                        ) : null}
                      </span>
                      {participantEmailUrl ? (
                        <a
                          className="calendar-event-guest-email"
                          href={participantEmailUrl}
                          aria-label={t(
                            "calendarStudio.commandLabels.emailParticipants",
                            { count: people.length },
                          )}
                          title={t(
                            "calendarStudio.commandLabels.emailParticipants",
                            { count: people.length },
                          )}
                        >
                          <IconMail size={16} aria-hidden="true" />
                        </a>
                      ) : null}
                      <ParticipantOptionsMenu
                        emails={copyableEmails}
                        canEdit={participantsEditable}
                        hasOptional={optionalParticipants}
                        hasRequired={requiredParticipants}
                        onChange={changeAllParticipants}
                        onShowRequiredOverlays={
                          participantOverlayControls
                            ? () =>
                                participantOverlayControls.showRequired(event)
                            : undefined
                        }
                      />
                    </h3>
                  ) : null}
                  <div className="calendar-event-guest-list">
                    {visibleAttendees.map((attendee, index) => {
                      const participantName =
                        attendee.displayName || attendee.email;
                      const hasEmailDetail =
                        !attendee.resource &&
                        !!attendee.displayName &&
                        attendee.displayName !== attendee.email;
                      const expandable =
                        hasEmailDetail ||
                        !!attendee.comment ||
                        !!(attendee.self && canRespond);
                      const expanded =
                        expandedAttendees[attendee.email] ??
                        (!!attendee.comment ||
                          !!(
                            attendee.organizer &&
                            event.organizerSelf &&
                            attendee.responseStatus === "needsAction"
                          ));
                      const participantStatusLabel =
                        attendee.responseStatus && !attendee.resource
                          ? t(
                              `calendarStudio.participantStatus${attendee.responseStatus}`,
                              {
                                name: participantName,
                              },
                            )
                          : null;
                      const avatar = (
                        <CalendarParticipantAvatar
                          key={`${attendee.email}:${attendee.participantPhoto?.url ?? ""}`}
                          name={participantName}
                          label={participantStatusLabel ?? participantName}
                          photo={
                            attendee.resource
                              ? undefined
                              : attendee.participantPhoto
                          }
                        >
                          {attendee.responseStatus &&
                          attendee.responseStatus !== "needsAction" &&
                          !attendee.resource ? (
                            <span
                              className="calendar-event-guest-badge"
                              data-response={attendee.responseStatus}
                              aria-hidden="true"
                            >
                              {attendee.responseStatus === "accepted" ? (
                                <IconCheck size={8} stroke={3} />
                              ) : attendee.responseStatus === "declined" ? (
                                <IconX size={8} stroke={3} />
                              ) : (
                                "?"
                              )}
                            </span>
                          ) : null}
                        </CalendarParticipantAvatar>
                      );
                      const content = (
                        <>
                          {participantStatusLabel ? (
                            <TooltipProvider>
                              <Tooltip disableHoverableContent>
                                <TooltipTrigger asChild>
                                  {avatar}
                                </TooltipTrigger>
                                <TooltipContent
                                  side="top"
                                  className="pointer-events-none max-w-[240px]"
                                >
                                  {participantStatusLabel}
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          ) : (
                            avatar
                          )}
                          <span className="calendar-event-guest-name">
                            {isQaFixtureDisplayName(participantName) ||
                            isQaFixtureAccountEmail(participantName) ? null : (
                              <span>{participantName}</span>
                            )}
                            {attendee.organizer ? (
                              <small>{t("calendarStudio.organizer")}</small>
                            ) : null}
                            {attendee.optional ? (
                              <small>{t("calendarStudio.optional")}</small>
                            ) : null}
                          </span>
                          {!attendee.self && !attendee.resource ? (
                            <TooltipProvider delayDuration={0}>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span
                                    className="calendar-event-guest-optional"
                                    data-optional={
                                      attendee.optional ? "true" : undefined
                                    }
                                    role="img"
                                    aria-label={t(
                                      attendee.optional
                                        ? "calendarStudio.optional"
                                        : "calendarStudio.required",
                                    )}
                                  >
                                    <IconSquareRotated
                                      size={16}
                                      stroke={1.25}
                                      aria-hidden="true"
                                    />
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent side="top">
                                  {t(
                                    attendee.optional
                                      ? "calendarStudio.optional"
                                      : "calendarStudio.required",
                                  )}
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          ) : null}
                        </>
                      );
                      return (
                        <Fragment key={attendee.email}>
                          {index === collapsedGuestLimit
                            ? expandParticipants
                            : null}
                          <div className="calendar-event-guest-row">
                            {expandable ? (
                              <button
                                type="button"
                                className="calendar-event-guest calendar-event-guest-toggle"
                                aria-expanded={expanded}
                                onClick={() =>
                                  setExpandedAttendees((current) => ({
                                    ...current,
                                    [attendee.email]: !expanded,
                                  }))
                                }
                              >
                                {content}
                              </button>
                            ) : (
                              <div className="calendar-event-guest">
                                {content}
                              </div>
                            )}
                            {attendee.email && !attendee.resource ? (
                              <div className="calendar-event-guest-row-actions">
                                {participantOverlayControls &&
                                !attendee.self ? (
                                  <Button
                                    className="calendar-event-guest-row-overlay"
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={t(
                                      participantOverlayControls.isShowingPerson(
                                        attendee.email,
                                      )
                                        ? "calendarStudio.hideParticipantOverlays"
                                        : "calendarStudio.showParticipantOverlays",
                                      { count: 1 },
                                    )}
                                    aria-pressed={participantOverlayControls.isShowingPerson(
                                      attendee.email,
                                    )}
                                    title={t(
                                      participantOverlayControls.isShowingPerson(
                                        attendee.email,
                                      )
                                        ? "calendarStudio.hideParticipantOverlays"
                                        : "calendarStudio.showParticipantOverlays",
                                      { count: 1 },
                                    )}
                                    onClick={(clickEvent) => {
                                      clickEvent.stopPropagation();
                                      participantOverlayControls.togglePerson({
                                        email: attendee.email,
                                        ...(attendee.displayName
                                          ? {
                                              displayName: attendee.displayName,
                                            }
                                          : {}),
                                      });
                                    }}
                                  >
                                    {participantOverlayControls.isShowingPerson(
                                      attendee.email,
                                    ) ? (
                                      <IconEyeOff
                                        size={14}
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <IconEye size={14} aria-hidden="true" />
                                    )}
                                  </Button>
                                ) : null}
                                <Button
                                  className="calendar-event-guest-row-copy"
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={t("calendarStudio.copy")}
                                  onClick={() => {
                                    writeTextToClipboard(
                                      attendee.email,
                                      mountedRef,
                                      () =>
                                        sonnerToast(
                                          t("calendarStudio.copiedToClipboard"),
                                          {
                                            description: t(
                                              "calendarStudio.copiedEmailQuote",
                                              { text: attendee.email },
                                            ),
                                          },
                                        ),
                                      () =>
                                        sonnerToast.error(
                                          t("calendarStudio.copyFailed"),
                                        ),
                                    );
                                  }}
                                >
                                  <IconCopy size={14} aria-hidden="true" />
                                </Button>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      className="calendar-event-guest-row-menu"
                                      type="button"
                                      variant="ghost"
                                      size="icon-sm"
                                      aria-label={`${t("calendarStudio.moreParticipantActions")} ${attendee.email}`}
                                    >
                                      <IconDots size={14} aria-hidden="true" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem asChild>
                                      <a href={`mailto:${attendee.email}`}>
                                        <IconMail
                                          size={14}
                                          aria-hidden="true"
                                        />
                                        {t("calendarStudio.participantEmail")}
                                      </a>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      disabled={!participantsEditable}
                                      onSelect={() =>
                                        void onUpdateAttendees?.(
                                          (event.attendees ?? []).map((item) =>
                                            item.email === attendee.email
                                              ? {
                                                  ...item,
                                                  optional: !item.optional,
                                                }
                                              : item,
                                          ),
                                        )
                                      }
                                    >
                                      <IconSquareRotated
                                        size={14}
                                        aria-hidden="true"
                                      />
                                      {attendee.optional
                                        ? t("calendarStudio.markRequired")
                                        : t("calendarStudio.markOptional")}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      disabled={!participantsEditable}
                                      className="text-destructive focus:text-destructive"
                                      onSelect={() =>
                                        void onUpdateAttendees?.(
                                          (event.attendees ?? []).filter(
                                            (item) =>
                                              item.email !== attendee.email,
                                          ),
                                        )
                                      }
                                    >
                                      <IconTrash size={14} aria-hidden="true" />
                                      {t("calendarStudio.removeParticipant")}
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            ) : null}
                            {expanded && expandable ? (
                              <div className="calendar-event-guest-details">
                                {hasEmailDetail ? (
                                  <div>{attendee.email}</div>
                                ) : null}
                                {attendee.comment ? (
                                  <div>{`“${attendee.comment}”`}</div>
                                ) : null}
                              </div>
                            ) : null}
                            {attendee.self && (!attendee.organizer || expanded)
                              ? rsvpControls
                              : null}
                          </div>
                        </Fragment>
                      );
                    })}
                    {visibleAttendees.length <= collapsedGuestLimit
                      ? expandParticipants
                      : null}
                  </div>
                  {popoverMode &&
                  event.createdBy &&
                  Boolean(event.attendees?.length) ? (
                    <PopoverRailRow
                      className="calendar-event-popover-property calendar-event-creator"
                      icon={<IconUser size={15} aria-hidden="true" />}
                    >
                      <span>
                        {t(/* i18n-key-ignore */ "calendarStudio.createdBy")} {event.createdBy}
                      </span>
                    </PopoverRailRow>
                  ) : null}
                  {popoverMode ? (
                    !canEdit && canInviteParticipants && onInviteParticipant ? (
                      <PopoverRailRow className="calendar-event-guest-invite-row">
                        <CalendarGuestInviteInput
                          key={event.id}
                          selectedEmails={attendees.map(
                            (attendee) => attendee.email,
                          )}
                          onInvite={onInviteParticipant}
                          resetKey={participantInviteResetKey}
                        />
                      </PopoverRailRow>
                    ) : event.provider === "google_calendar" && canEdit ? (
                      <PopoverRailRow className="calendar-event-add-participant-row">
                        <input
                          className="calendar-event-add-participant"
                          type="text"
                          readOnly
                          aria-label={t("calendarStudio.addParticipantOrRoom")}
                          placeholder={t("calendarStudio.addParticipantOrRoom")}
                          onClick={onAddParticipant}
                        />
                      </PopoverRailRow>
                    ) : null
                  ) : null}
                </section>
                {/* Meeting actions are sibling rows, so participant padding does not inset them. */}
                {conferenceUrl ||
                event.conferenceData?.conferenceSolution?.name ? (
                  <div className="calendar-panel-divider" aria-hidden="true" />
                ) : null}
                {conferenceUrl ? (
                  popoverMode ? (
                    renderJoinSection(conferenceUrl, event.allDay)
                  ) : (
                    <div className="calendar-event-conferencing">
                      {renderJoinSection(conferenceUrl, event.allDay)}
                      {meetingProvider
                        ? renderConferenceField(conferenceUrl, meetingProvider)
                        : null}
                    </div>
                  )
                ) : null}
                {conferenceUrl && meetingProvider ? (
                  !popoverMode ? null : (
                    <PopoverRailRow
                      as="section"
                      className="calendar-panel-section calendar-event-conference-row"
                      icon={
                        meetingProvider === "Zoom" ? (
                          <IconBrandZoom size={16} aria-hidden="true" />
                        ) : (
                          <IconVideo size={15} aria-hidden="true" />
                        )
                      }
                    >
                      <div className="calendar-event-conference-content">
                        <a
                          href={conferenceUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <span>{meetingProvider}</span>
                        </a>
                        {meetingCode ? <span>{meetingCode}</span> : null}
                      </div>
                    </PopoverRailRow>
                  )
                ) : event.conferenceData?.conferenceSolution?.name ? (
                  <section className="calendar-panel-section calendar-event-conference">
                    <h3 className="calendar-panel-heading">
                      {event.conferenceData.conferenceSolution.name}
                    </h3>
                    {conferenceUrl ? (
                      <a
                        className="calendar-event-link"
                        href={conferenceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t("calendarStudio.meetingLink")}
                        <IconExternalLink size={13} />
                      </a>
                    ) : null}
                  </section>
                ) : null}
              </>
            ) : popoverMode ? (
              event.provider === "google_calendar" ? (
                <div className="calendar-event-popover-participant-rows">
                  {event.createdBy ? (
                    <PopoverRailRow
                      className="calendar-event-popover-property calendar-event-creator"
                      icon={<IconUser size={15} aria-hidden="true" />}
                    >
                      <span>
                        {t(/* i18n-key-ignore */ "calendarStudio.createdBy")} {event.createdBy}
                      </span>
                    </PopoverRailRow>
                  ) : null}
                  <PopoverPropertyButton
                    disabled={!canEdit}
                    icon={
                      event.createdBy ? (
                        <IconUserPlus size={15} aria-hidden="true" />
                      ) : (
                        <IconUser size={15} aria-hidden="true" />
                      )
                    }
                    label={t("calendarStudio.participantsAndRooms")}
                    onClick={onAddParticipant}
                  />
                </div>
              ) : (
                <PopoverPropertyButton
                  className="calendar-event-popover-property--section"
                  disabled={!canEdit}
                  icon={<IconUsers size={15} aria-hidden="true" />}
                  label={t("calendarStudio.participantsAndRooms")}
                  onClick={onEdit}
                />
              )
            ) : null}

            {!popoverMode && event.createdBy ? (
              <div className="calendar-event-popover-property calendar-event-creator">
                <IconUser size={15} aria-hidden="true" />
                <span>
                  {t(/* i18n-key-ignore */ "calendarStudio.createdBy")} {event.createdBy}
                </span>
              </div>
            ) : null}

            {!popoverMode ? (
              !canEdit && canInviteParticipants && onInviteParticipant ? (
                <CalendarGuestInviteInput
                  key={event.id}
                  selectedEmails={attendees.map((attendee) => attendee.email)}
                  onInvite={onInviteParticipant}
                  resetKey={participantInviteResetKey}
                />
              ) : !canEdit &&
                event.provider === "google_calendar" &&
                Boolean(selfAttendee) &&
                Boolean(event.recurringEventId || event.originalStartAt) &&
                event.guestsCanInviteOthers !== false &&
                event.status !== "cancelled" ? (
                <div className="calendar-event-guest-invite">
                  <input
                    type="text"
                    disabled
                    tabIndex={-1}
                    aria-label={t("calendarStudio.addParticipantOrRoom")}
                  />
                </div>
              ) : event.provider === "google_calendar" && canEdit ? (
                <ParticipantAction
                  label={t("calendarStudio.addParticipantOrRoom")}
                  onClick={onAddParticipant}
                />
              ) : null
            ) : null}

            {canEdit &&
            !conferenceUrl &&
            !event.conferenceData?.conferenceSolution?.name ? (
              <PopoverPropertyButton
                className="calendar-event-popover-property--section calendar-event-popover-conferencing"
                disabled={!canEdit}
                icon={<IconVideo size={15} aria-hidden="true" />}
                label={t("calendarStudio.conferencing")}
                onClick={onEdit}
              />
            ) : null}

            {locationRepeatsMeeting ? null : event.location ? (
              popoverMode ? (
                <PopoverRailRow
                  as="section"
                  align="start"
                  className="calendar-panel-section calendar-event-location"
                  icon={<IconMapPin size={15} aria-hidden="true" />}
                  aria-label={`${t("calendarStudio.location")}: ${event.location}`}
                  {...(canEdit && onEditLocation
                    ? {
                        onClick: onEditLocation,
                        onKeyDown: (key: KeyboardEvent<HTMLElement>) => {
                          if (key.key === "Enter" || key.key === " ") {
                            key.preventDefault();
                            onEditLocation();
                          }
                        },
                        role: "button",
                        tabIndex: 0,
                      }
                    : {})}
                >
                  {locationMapHref ? (
                    <a
                      className="text-inherit hover:underline"
                      href={locationMapHref}
                      onClick={(click) => click.stopPropagation()}
                      rel="noreferrer"
                      target="_blank"
                    >
                      {event.location}
                    </a>
                  ) : (
                    <span>{event.location}</span>
                  )}
                </PopoverRailRow>
              ) : (
                <section
                  className="calendar-panel-section calendar-event-location"
                  aria-label={`${t("calendarStudio.location")}: ${event.location}`}
                  {...(canEdit && onEditLocation
                    ? {
                        onClick: onEditLocation,
                        onKeyDown: (key: KeyboardEvent<HTMLElement>) => {
                          if (key.key === "Enter" || key.key === " ") {
                            key.preventDefault();
                            onEditLocation();
                          }
                        },
                        role: "button",
                        tabIndex: 0,
                      }
                    : {})}
                >
                  <IconMapPin size={15} />
                  {locationMapHref ? (
                    <a
                      className="text-inherit hover:underline"
                      href={locationMapHref}
                      onClick={(click) => click.stopPropagation()}
                      rel="noreferrer"
                      target="_blank"
                    >
                      {event.location}
                    </a>
                  ) : (
                    <span>{event.location}</span>
                  )}
                </section>
              )
            ) : canEdit ? (
              <PopoverPropertyButton
                className="calendar-event-popover-property--section"
                disabled={!canEdit}
                icon={<IconMapPin size={15} aria-hidden="true" />}
                label={t("calendarStudio.locationPlaceholder")}
                onClick={onEditLocation ?? onEdit}
              />
            ) : null}
            {derivedLinks.map((url) => (
              <section key={url} className="calendar-event-derived-link">
                <a href={url} title={url} target="_blank" rel="noreferrer">
                  <CalendarEventLinkIcon url={url} />
                  <span>{eventLinkLabel(url)}</span>
                </a>
              </section>
            ))}
            {fields.editable &&
            onUpdateFields &&
            event.provider === "google_calendar" ? (
              <CalendarEventInlineFields
                key={`${event.id}:attachments:${titleEditRevision}`}
                event={event}
                field="attachments"
                readOnly={!fields.editable}
                onCommit={onUpdateFields}
              />
            ) : (
              <EventAttachments attachments={event.attachments} />
            )}
            {canEdit && !onUpdateFields && !derivedLinks.length ? (
              <PopoverPropertyButton
                className="calendar-event-popover-property--section calendar-event-attachments-placeholder"
                icon={<IconLink size={15} aria-hidden="true" />}
                label={t("calendarStudio.addLinksAndAttachments")}
                onClick={onEditLinks}
              />
            ) : null}
          </PanelGroup>

          <PanelGroup active={!popoverMode}>
            {fields.editable && onUpdateFields ? (
              popoverMode ? (
                <PopoverRailRow
                  as="section"
                  align="start"
                  className="calendar-panel-section calendar-event-description-section"
                >
                  <CalendarEventInlineFields
                    key={`${event.id}:description:${titleEditRevision}`}
                    event={event}
                    field="description"
                    readOnly={!fields.editable}
                    onCommit={onUpdateFields}
                  />
                </PopoverRailRow>
              ) : (
                <CalendarEventInlineFields
                  key={`${event.id}:description:${titleEditRevision}`}
                  event={event}
                  field="description"
                  readOnly={!fields.editable}
                  onCommit={onUpdateFields}
                />
              )
            ) : event.description ? (
              popoverMode ? (
                <PopoverRailRow
                  as="section"
                  align="start"
                  className="calendar-panel-section calendar-event-description-section"
                >
                  <div
                    className="calendar-event-description"
                    {...(canEdit && onEditDescription
                      ? {
                          onClick: (click: MouseEvent<HTMLDivElement>) => {
                            if (
                              click.target instanceof Element &&
                              click.target.closest("a[href]")
                            )
                              return;
                            onEditDescription();
                          },
                          onKeyDown: (key: KeyboardEvent<HTMLDivElement>) => {
                            if (key.target !== key.currentTarget) return;
                            if (key.key === "Enter" || key.key === " ") {
                              key.preventDefault();
                              onEditDescription();
                            }
                          },
                          role: "button",
                          tabIndex: 0,
                        }
                      : {})}
                  >
                    {renderDescription(event.description)}
                  </div>
                </PopoverRailRow>
              ) : (
                <section className="calendar-panel-section calendar-event-description-section">
                  <div
                    className="calendar-event-description"
                    {...(canEdit && onEditDescription
                      ? {
                          onClick: (click: MouseEvent<HTMLDivElement>) => {
                            if (
                              click.target instanceof Element &&
                              click.target.closest("a[href]")
                            )
                              return;
                            onEditDescription();
                          },
                          onKeyDown: (key: KeyboardEvent<HTMLDivElement>) => {
                            if (key.target !== key.currentTarget) return;
                            if (key.key === "Enter" || key.key === " ") {
                              key.preventDefault();
                              onEditDescription();
                            }
                          },
                          role: "button",
                          tabIndex: 0,
                        }
                      : {})}
                  >
                    {renderDescription(event.description)}
                  </div>
                </section>
              )
            ) : !popoverMode && canEdit ? (
              /*
               * The docked panel always renders a 30px Description row, even when the event has no
               * description, so there is a control to add one. The section is 47px (8px padding,
               * 30px row, 8px); without the row it collapses to 17px. That row is the edit
               * affordance. The popover renders the same idea in its own shape below.
               */
              <section
                className="calendar-panel-row calendar-event-description-row"
                {...houseRow}
                {...(onEditDescription
                  ? {
                      onClick: onEditDescription,
                      onKeyDown: (key: KeyboardEvent<HTMLDivElement>) => {
                        if (key.key === "Enter" || key.key === " ") {
                          key.preventDefault();
                          onEditDescription();
                        }
                      },
                      role: "button",
                      tabIndex: 0,
                    }
                  : {})}
              >
                <IconMessageCircle size={15} aria-hidden="true" />
                <span className="calendar-panel-row-value">
                  {t("calendarStudio.description")}
                </span>
              </section>
            ) : popoverMode && canEdit ? (
              <PopoverPropertyButton
                className="calendar-event-popover-property--section"
                disabled={!canEdit}
                icon={<IconMessageCircle size={15} aria-hidden="true" />}
                label={t("calendarStudio.descriptionPlaceholder")}
                onClick={onEdit}
              />
            ) : null}
          </PanelGroup>

          <PanelGroup active={!popoverMode}>
            {!popoverMode ? (
              <>
                {!isQaFixtureCalendarName(event.calendarName) ? (
                  <div
                    className="calendar-event-field calendar-event-calendar-field"
                    role="button"
                    aria-disabled={canEdit ? undefined : "true"}
                    tabIndex={canEdit ? 0 : -1}
                    {...(canEdit ? activateWith(onEdit) : {})}
                  >
                    <span
                      className="calendar-event-calendar-swatch"
                      aria-hidden="true"
                      style={{
                        backgroundColor:
                          eventCalendarSwatchColor ??
                          `hsl(var(--calendar-${event.calendarColor}))`,
                      }}
                    />
                    <div className="calendar-event-field-text">
                      <div>{event.calendarName}</div>
                      {blockedCalendarsDetail ? (
                        <div className="calendar-event-field-detail">
                          {blockedCalendarsDetail}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}
                {event.eventType !== "birthday" && !event.holdGroupId ? (
                  canEdit && event.readOnly !== true && onUpdateFields ? (
                    <EventAvailabilityFields
                      className="calendar-event-availability-editable"
                      transparency={event.transparency ?? "opaque"}
                      visibility={event.visibility ?? "default"}
                      availabilityDisabled={
                        event.eventType === "focusTime" ||
                        event.eventType === "outOfOffice"
                      }
                      visibilityDisabled={false}
                      onTransparencyChange={(value) => {
                        void onUpdateFields({ transparency: value });
                      }}
                      onVisibilityChange={(value) => {
                        void onUpdateFields({ visibility: value });
                      }}
                    />
                  ) : (
                    <div className="calendar-event-availability-row calendar-event-availability">
                      {[availabilityLabel, visibilityLabel].map(
                        (label, index) => (
                          <div key={label} className="calendar-event-field">
                            {house &&
                              (index === 0 ? (
                                <IconCalendarTime
                                  size={16}
                                  aria-hidden="true"
                                />
                              ) : (
                                <IconEye size={16} aria-hidden="true" />
                              ))}
                            <div>{label}</div>
                          </div>
                        ),
                      )}
                    </div>
                  )
                ) : null}
              </>
            ) : (
              <>
                <PopoverRailRow
                  as="section"
                  className="calendar-panel-section calendar-event-calendar"
                  icon={
                    <span
                      className="calendar-color-dot"
                      data-color={event.calendarColor}
                      data-exact-color={
                        eventCalendarSwatchColor ? "true" : undefined
                      }
                      data-visible="true"
                      style={
                        eventCalendarSwatchColor
                          ? { color: eventCalendarSwatchColor }
                          : undefined
                      }
                    />
                  }
                >
                  <div className="calendar-event-calendar-content">
                    <span>{event.calendarName}</span>
                    {blockedCalendarsDetail ? (
                      <span className="calendar-event-field-detail">
                        {blockedCalendarsDetail}
                      </span>
                    ) : null}
                  </div>
                </PopoverRailRow>

                {event.eventType !== "birthday" && !event.holdGroupId ? (
                  <PopoverRailRow
                    as="section"
                    className="calendar-panel-section calendar-event-availability"
                  >
                    <div className="calendar-event-availability-items">
                      <span>{availabilityLabel}</span>
                      <span>{visibilityLabel}</span>
                    </div>
                  </PopoverRailRow>
                ) : null}
              </>
            )}

            {popoverMode && remindersEditable && reminderLabels.length === 0 ? (
              <PopoverPropertyButton
                className="calendar-event-popover-property--section calendar-event-reminder-placeholder"
                icon={<IconBell size={15} aria-hidden="true" />}
                label={t("calendarStudio.reminders")}
                onClick={onEditReminders}
              />
            ) : remindersEditable && reminderLabels.length > 0 ? (
              <div className="calendar-event-reminders">
                {popoverMode ? (
                  <PopoverRailRow
                    className="calendar-event-reminders-field"
                    icon={<IconBell size={15} aria-hidden="true" />}
                  >
                    <input
                      className="calendar-event-reminder-input"
                      type="text"
                      autoComplete="off"
                      readOnly
                      placeholder={t("calendarStudio.addNotification")}
                      {...activateWith(onEditReminders)}
                    />
                  </PopoverRailRow>
                ) : (
                  <div className="calendar-event-reminders-field">
                    <IconBell size={15} aria-hidden="true" />
                    <input
                      className="calendar-event-reminder-input"
                      type="text"
                      autoComplete="off"
                      readOnly
                      placeholder={t("calendarStudio.addNotification")}
                      {...activateWith(onEditReminders)}
                    />
                  </div>
                )}
                <ul className="calendar-event-reminder-list">
                  {reminderLabels.map((label, index) => (
                    <li
                      className="calendar-event-reminder calendar-event-reminder-chip"
                      key={`${label.fullLabel}-${index}`}
                    >
                      <span>
                        {label.detail && label.detailBeforeTitle ? (
                          <>
                            <div className="calendar-event-reminder-detail">
                              {label.detail}
                            </div>{" "}
                          </>
                        ) : null}
                        {label.title}
                        {label.detail && !label.detailBeforeTitle ? (
                          <>
                            {" "}
                            <div className="calendar-event-reminder-detail">
                              {label.detail}
                            </div>
                          </>
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </PanelGroup>
          <CalendarSilentPrepBrief eventId={event.id} />
        </>
      ) : null}
      {dayPlan}
      {welcomeChecklist}
      {inviteSection}
      {showShortcuts && house ? (
        <RailDisclosure title={t("calendarStudio.usefulShortcuts")}>
          <CalendarShortcutHints />
        </RailDisclosure>
      ) : showShortcuts ? (
        <section className="calendar-panel-section calendar-panel-section-shortcuts">
          <h2 className="calendar-panel-heading">
            {t("calendarStudio.usefulShortcuts")}
          </h2>
          <CalendarShortcutHints />
        </section>
      ) : null}
    </div>
  );
}

export function EventPopoverHeader({
  canEdit = false,
  canDelete,
  onEdit = () => {},
  onDelete,
  onOpenInSidePanel,
  onClose,
}: {
  canEdit?: boolean;
  canDelete: boolean;
  onEdit?: () => void;
  onDelete: () => void;
  onOpenInSidePanel: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const KindLabel = canEdit ? "span" : "div";
  return (
    <div className="calendar-event-popover-header-frame">
      <div className="calendar-event-popover-header calendar-event-popover-header-row">
        <KindLabel
          className="calendar-event-popover-kind"
          data-static={canEdit ? undefined : "true"}
        >
          {t("calendarStudio.event")}
          {canEdit ? (
            <span
              className="calendar-event-popover-kind-icon"
              aria-hidden="true"
            >
              <IconChevronDown size={12} />
            </span>
          ) : null}
        </KindLabel>
        <div className="calendar-event-popover-actions">
          {canEdit || canDelete ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  className="calendar-icon-button"
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("calendarStudio.moreEventActions")}
                  title={t("calendarStudio.moreEventActions")}
                >
                  <IconDots
                    className="calendar-event-popover-more-icon"
                    size={15}
                  />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canEdit ? (
                  <DropdownMenuItem onSelect={onEdit}>
                    <IconPencil size={14} />
                    {t("calendarStudio.editEvent")}
                  </DropdownMenuItem>
                ) : null}
                {canDelete ? (
                  <DropdownMenuItem onSelect={onDelete}>
                    <IconTrash size={14} />
                    {canEdit
                      ? t("calendarStudio.deleteEventMenuItem")
                      : t("calendarStudio.removeEvent")}
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
          <Button
            className="calendar-icon-button"
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onOpenInSidePanel}
            aria-label={t("calendarStudio.openEventInSidePanel")}
            title={t("calendarStudio.openEventInSidePanel")}
          >
            <IconLayoutSidebarRight
              className="calendar-event-popover-open-panel-icon"
              size={15}
              stroke={1.25}
            />
          </Button>
          <Button
            className="calendar-icon-button"
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label={t("calendarStudio.close")}
            title={t("calendarStudio.close")}
          >
            <IconX
              className="calendar-event-popover-close-icon"
              size={15}
              stroke={1.5}
            />
          </Button>
        </div>
      </div>
    </div>
  );
}

function writeTextToClipboard(
  text: string,
  mountedRef: RefObject<boolean>,
  onSuccess: () => void,
  onError: () => void,
) {
  const writeText = navigator.clipboard?.writeText;
  if (typeof writeText !== "function") {
    if (mountedRef.current) onError();
    return;
  }
  void writeText.call(navigator.clipboard, text).then(
    () => {
      if (mountedRef.current) onSuccess();
    },
    () => {
      if (mountedRef.current) onError();
    },
  );
}

export function ParticipantOptionsMenu({
  emails,
  canEdit,
  hasOptional,
  hasRequired,
  onChange,
  onShowRequiredOverlays,
}: {
  emails: string[];
  canEdit: boolean;
  hasOptional: boolean;
  hasRequired: boolean;
  onChange?: (change: "required" | "optional" | "remove") => void;
  onShowRequiredOverlays?: (() => void) | undefined;
}) {
  const t = useT();
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const editable = canEdit && !!onChange;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          className="calendar-event-guest-menu"
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("calendarStudio.participantOptions")}
        >
          <IconDots size={16} aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {onShowRequiredOverlays ? (
          <DropdownMenuItem
            disabled={!hasRequired}
            onSelect={onShowRequiredOverlays}
          >
            <IconEye size={14} aria-hidden="true" />
            {t("calendarStudio.showRequiredParticipantOverlays")}
          </DropdownMenuItem>
        ) : null}
        {emails.length ? (
          <DropdownMenuItem
            onSelect={() => {
              writeTextToClipboard(
                emails.join(", "),
                mountedRef,
                () =>
                  sonnerToast(t("calendarStudio.copiedToClipboard"), {
                    description: t("calendarStudio.copiedParticipantEmails", {
                      count: emails.length,
                    }),
                  }),
                () => sonnerToast.error(t("calendarStudio.copyFailed")),
              );
            }}
          >
            <IconCopy size={14} aria-hidden="true" />
            {t("calendarStudio.copyParticipantEmails")}
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={!editable || !hasOptional}
          onSelect={() => onChange?.("required")}
        >
          <IconUser size={14} aria-hidden="true" />
          {t("calendarStudio.markAllRequired")}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={!editable || !hasRequired}
          onSelect={() => onChange?.("optional")}
        >
          <IconSquareRotated size={14} aria-hidden="true" />
          {t("calendarStudio.markAllOptional")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={!editable}
          onSelect={() => onChange?.("remove")}
          className="text-destructive focus:text-destructive"
        >
          <IconTrash size={14} aria-hidden="true" />
          {t("calendarStudio.removeAllParticipants")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ParticipantAction({
  label,
  ...trigger
}: {
  label: string;
  onClick: () => void;
}) {
  if (useIsHouseSkin()) {
    return (
      <PopoverPropertyButton
        className="calendar-event-popover-property--section"
        icon={<IconUsers size={16} aria-hidden="true" />}
        label={label}
        {...trigger}
      />
    );
  }
  return (
    <input
      className="calendar-event-add-participant"
      type="text"
      readOnly
      aria-label={label}
      placeholder={label}
      {...trigger}
    />
  );
}

function PopoverPropertyButton({
  active = false,
  ariaLabel,
  className,
  disabled = false,
  icon,
  label,
  onClick,
  trailingIcon,
}: {
  active?: boolean;
  ariaLabel?: string | undefined;
  className?: string;
  disabled?: boolean;
  icon?: ReactNode;
  label: ReactNode;
  onClick?: () => void;
  trailingIcon?: ReactNode;
}) {
  return (
    <Button
      className={[
        "calendar-event-popover-property",
        className,
        active ? "calendar-event-popover-property--active" : null,
      ]
        .filter(Boolean)
        .join(" ")}
      type="button"
      variant="ghost"
      size="sm"
      disabled={disabled}
      {...(ariaLabel === undefined ? {} : { "aria-label": ariaLabel })}
      data-popover-rail-row=""
      onClick={onClick}
    >
      <span className="calendar-popover-rail-icon" data-popover-rail-gutter="">
        {icon}
      </span>
      <span
        className="calendar-popover-rail-content"
        data-popover-rail-content=""
      >
        {label}
      </span>
      {trailingIcon ? (
        <span className="calendar-event-popover-property-trailing-icon">
          {trailingIcon}
        </span>
      ) : null}
    </Button>
  );
}

function CalendarShortcutHints() {
  const t = useT();
  const house = useIsHouseSkin();
  const rows = [
    {
      label: t("calendarStudio.commandMenu"),
      keys: calendarShortcutKeyCaps("\u2318K"),
    },
    { label: t("calendarStudio.zeroStateToggleSidebar"), keys: ["`"] },
    { label: t("calendarStudio.zeroStateShowTeammateCalendar"), keys: ["P"] },
    { label: t("calendarStudio.goToDate"), keys: ["."] },
    {
      label: t("calendarStudio.allKeyboardShortcuts"),
      keys: ["?"],
      emphasized: true,
    },
  ];
  if (house)
    return (
      <KbdList>
        {rows.map(({ label, keys }) => (
          <KbdListItem label={label} key={label}>
            <KbdListKeys>
              <Kbd>{keys.join("")}</Kbd>
            </KbdListKeys>
          </KbdListItem>
        ))}
      </KbdList>
    );
  return (
    <ul className="calendar-shortcut-list">
      {rows.map(({ label, keys, emphasized }) => (
        <ShortcutRow
          key={label}
          label={label}
          emphasized={!!emphasized}
          keys={keys.map((key) => (
            <kbd className="calendar-shortcut-key" key={key}>
              {key}
            </kbd>
          ))}
        />
      ))}
    </ul>
  );
}

function ShortcutRow({
  label,
  keys,
  emphasized,
}: {
  label: string;
  keys: ReactNode[];
  emphasized?: boolean;
}) {
  return (
    <li
      aria-disabled="true"
      className={
        emphasized
          ? "calendar-shortcut-row calendar-shortcut-row-emphasized"
          : "calendar-shortcut-row"
      }
    >
      <div className="calendar-shortcut-label">{label}</div>
      <span className="calendar-shortcut-key-group">{keys}</span>
    </li>
  );
}
