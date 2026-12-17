import { appPath } from "@agent-native/core/client/api-path";
import { useT } from "@agent-native/core/client/i18n";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { sonnerToast } from "@/components/ui/sonner";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  SCHEDULING_ALIAS_MAX_LENGTH,
  schedulingLinkCreateSchema,
  schedulingLinkPatchSchema,
  schedulingLinkUpdateSchema,
} from "@shared/calendar-scheduling";
import type {
  CalendarSchedulingLink,
  SchedulingBookingQuestion,
  SchedulingLinkInput,
  SchedulingLinkPatch,
  SchedulingWindow,
} from "@shared/calendar-scheduling";
import { schedulingLinkAcceptsBookings } from "@shared/scheduling-link-availability";
import type { CalendarSource } from "@shared/types";
import { isKnownTimeZone, wallTimeToIso } from "@shared/zoned-wall-time";
import {
  IconCalendarPlus,
  IconChevronDown,
  IconClock,
  IconCopy,
  IconDots,
  IconExternalLink,
  IconLink,
  IconPencil,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  dateKeyAtTimeZone,
  wallTimeAt,
} from "@/components/calendar-grid-time-zone";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/house/ActionMenu";
import { CalendarChoice } from "@/components/house/CalendarChoice";
import { useConfirmation } from "@/components/house/dialogs";
import { useFormDialog } from "@/components/house/dialogs";
import { Button, Input, Switch, Textarea } from "@/components/house/forms";
import { useIsHouseSkin } from "@/components/house/kit";
import { conflictCalendarsForDestination } from "@/components/scheduling/calendar-destination-preferences";
import { SchedulingProviderCalendarFields } from "@/components/scheduling/SchedulingProviderCalendarFields";
import { cachedDateTimeFormat } from "@/lib/cached-intl";
import { calendarPreferredLocale } from "@/lib/calendar-dates";
import {
  type CalendarTimeRangeHourCycle,
  formatDateTimeRange,
} from "@/lib/calendar-time-range";
import { formatDurationUnderDay } from "@/lib/duration-format";
import {
  claimSchedulingDraftGuard,
  confirmLeaveSchedulingDraft,
} from "@/lib/scheduling-draft-guard";
import { claimSchedulingTimeMarks } from "@/lib/scheduling-time-marks";

import { schedulingFieldError } from "./calendar-scheduling-field-error";
import { updateRecurringDurationTitle } from "./scheduling/booking-window-duration";
import { buildOneOffHoldsSnippetFromInstants } from "./scheduling/holds-snippet";
import {
  SchedulingAvailabilityDraftPane,
  type SchedulingAvailabilityDraft,
} from "./scheduling/SchedulingAvailabilityDraftPane";

import "@/components/CalendarSchedulingPanel.css";
import { useSchedulingAvailabilityTime } from "./scheduling/use-scheduling-availability-time";
import { WeeklyAvailabilityEditor } from "./scheduling/WeeklyAvailabilityEditor";

const WEEKDAYS = [
  {
    value: 0,
    labelKey: "calendarStudio.scheduling.weekdays.sunday",
    shortKey: "calendarStudio.scheduling.weekdays.sundayShort",
  },
  {
    value: 1,
    labelKey: "calendarStudio.scheduling.weekdays.monday",
    shortKey: "calendarStudio.scheduling.weekdays.mondayShort",
  },
  {
    value: 2,
    labelKey: "calendarStudio.scheduling.weekdays.tuesday",
    shortKey: "calendarStudio.scheduling.weekdays.tuesdayShort",
  },
  {
    value: 3,
    labelKey: "calendarStudio.scheduling.weekdays.wednesday",
    shortKey: "calendarStudio.scheduling.weekdays.wednesdayShort",
  },
  {
    value: 4,
    labelKey: "calendarStudio.scheduling.weekdays.thursday",
    shortKey: "calendarStudio.scheduling.weekdays.thursdayShort",
  },
  {
    value: 5,
    labelKey: "calendarStudio.scheduling.weekdays.friday",
    shortKey: "calendarStudio.scheduling.weekdays.fridayShort",
  },
  {
    value: 6,
    labelKey: "calendarStudio.scheduling.weekdays.saturday",
    shortKey: "calendarStudio.scheduling.weekdays.saturdayShort",
  },
] as const;

const MINIMUM_NOTICE_OPTIONS = [
  { minutes: 15, labelKey: "calendarStudio.scheduling.minimumNotice15" },
  { minutes: 30, labelKey: "calendarStudio.scheduling.minimumNotice30" },
  { minutes: 60, labelKey: "calendarStudio.scheduling.minimumNotice60" },
  { minutes: 240, labelKey: "calendarStudio.scheduling.minimumNotice240" },
  { minutes: 1440, labelKey: "calendarStudio.scheduling.minimumNotice1440" },
] as const;

type Draft = {
  providerDestination?: SchedulingLinkInput["providerDestination"];
  title: string;
  slug: string;
  availabilityType: "one_off" | "recurring";
  durationMinutes: number;
  minimumNoticeMinutes: number | null;
  maximumWindowDays: number | null;
  bookingWindowExpanded: boolean;
  singleUse: boolean;
  singleUseLocked: boolean;
  timeZone: string;
  oneOffStart: string;
  oneOffEnd: string;
  expiresAt: string;
  weeklyAvailability: SchedulingWindow[];
  // guard:allow-required-description - scheduling link event description field, not UI chrome
  description: string;
  location: string;
  phoneCall: boolean;
  avoidConflicts?: boolean;
  bookingQuestions: SchedulingBookingQuestion[];
  meetingUrl: string;
};

export interface CalendarSchedulingPanelProps {
  /** Pin the zone this panel renders and drafts in; defaults to the reader's own zone. */
  timeZone?: string;
  userName?: string | null;
  hourCycle?: CalendarTimeRangeHourCycle;
  links: CalendarSchedulingLink[];
  calendars?: CalendarSource[];
  conflictPreferences?: Record<string, string[]> | undefined;
  onConflictPreferencesChange?:
    | ((preferences: Record<string, string[]>) => void)
    | undefined;
  calendar?: Pick<CalendarSource, "id" | "name" | "color"> | null;
  loading?: boolean;
  error?: string | null;
  saving?: boolean;
  selectedLinkId?: string | null;
  /** An action a links-pane row asked for; each new `nonce` runs once, when the link is loaded. */
  linkIntent?: {
    id: string;
    action: "edit" | "delete";
    nonce: number;
  } | null;
  createRequest?: number;
  createType?: "one_off" | "recurring";
  onCreateDraftOpened?: () => void;
  /** Returning false blocks opening the create draft (month-view roadblock). */
  onBeforeCreate?: () => boolean;
  /** True while the grid is in month view, where creates are roadblocked. */
  monthView?: boolean;
  onCreate: (input: SchedulingLinkInput) => Promise<string | void>;
  onUpdate: (id: string, patch: SchedulingLinkPatch) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSelectLink: (id: string | null) => void;
  onClose: () => void;
}

export function CalendarSchedulingPanel({
  links,
  // A caller can pin the zone it renders in; without one the reader's own zone is used.
  timeZone: timeZoneProp,
  userName = null,
  hourCycle,
  calendars = [],
  conflictPreferences,
  onConflictPreferencesChange,
  calendar,
  loading = false,
  error = null,
  saving = false,
  selectedLinkId = null,
  linkIntent = null,
  createRequest = 0,
  createType = "one_off",
  onCreateDraftOpened,
  onBeforeCreate,
  monthView = false,
  onCreate,
  onUpdate,
  onDelete,
  onSelectLink,
  onClose,
}: CalendarSchedulingPanelProps) {
  const t = useT();
  const weekdayLabel = (index: number) => {
    const day = WEEKDAYS[index];
    return day ? t(day.labelKey) : "";
  };
  const house = useIsHouseSkin();
  const {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
  } = useConfirmation();
  const {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
  } = useFormDialog();
  const availabilityNow = useSchedulingAvailabilityTime(links);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [initialDraft, setInitialDraft] = useState<string | null>(null);
  const draftPaneOpen = initialDraft !== null;
  const [gridMarked, setGridMarked] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const deleteInFlightRef = useRef(false);
  const [draft, setDraft] = useState<Draft>(() => emptyDraft());
  const [formError, setFormError] = useState<string | null>(null);
  const markingTimes = draftPaneOpen && draft.availabilityType === "one_off";
  useEffect(() => {
    if (!markingTimes) {
      setGridMarked(false);
      return;
    }
    return claimSchedulingTimeMarks((mark) => {
      setGridMarked(true);
      setDraft((current) => ({
        ...applyAvailabilityDraftPatch(current, {
          oneOffDate: mark.date,
          oneOffStart: mark.start,
          oneOffEnd: mark.end,
        }),
        ...(mark.timeZone ? { timeZone: mark.timeZone } : {}),
      }));
    });
  }, [markingTimes]);
  const exitSchedulingResolveRef = useRef<((discard: boolean) => void) | null>(
    null,
  );
  const [exitSchedulingOpen, setExitSchedulingOpen] = useState(false);
  const schedulingDraftDirty =
    draftPaneOpen && (gridMarked || JSON.stringify(draft) !== initialDraft);
  useEffect(() => {
    if (!schedulingDraftDirty) return;
    return claimSchedulingDraftGuard(
      () =>
        new Promise<boolean>((resolve) => {
          exitSchedulingResolveRef.current = resolve;
          setExitSchedulingOpen(true);
        }),
    );
  }, [schedulingDraftDirty]);
  const [panelError, setPanelError] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [copiedSnippetId, setCopiedSnippetId] = useState<string | null>(null);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [customAlias, setCustomAlias] = useState("");
  const handledCreateRequestRef = useRef(0);
  // A create the month-view roadblock deferred. It keeps the exact panel-button
  // draft (type and singleUse) so "Show week view" resumes the same draft,
  // rather than the last studio command's type.
  const deferredCreateDraftRef = useRef<Draft | null>(null);
  const selectedLink = links.find((link) => link.id === selectedLinkId) ?? null;

  const aliasValidation =
    schedulingLinkPatchSchema.shape.slug.safeParse(customAlias);
  // Never surface zod's own issue text; map the failed rule to its catalog line.
  const aliasError = !aliasValidation.success
    ? aliasValidation.error.issues.some(
        (issue) => issue.code === "too_small" || issue.code === "too_big",
      )
      ? t("calendarStudio.scheduling.aliasInvalidLength", {
          minLength: 1,
          maxLength: SCHEDULING_ALIAS_MAX_LENGTH,
        })
      : t("calendarStudio.scheduling.aliasInvalidCharacters")
    : links.some((link) => link.id !== editingId && link.slug === customAlias)
      ? t("calendarStudio.scheduling.aliasUnavailable")
      : null;
  const openCustomize = () => {
    setCustomAlias(draft.slug);
    setCustomizeOpen(true);
  };

  const preferredDestination = useCallback(() => {
    const preferred = calendars.find(
      (choice) =>
        choice.id === calendar?.id &&
        choice.provider === "google_calendar" &&
        choice.readOnly !== true &&
        (choice.accessRole === "owner" || choice.accessRole === "writer"),
    );
    return preferred
      ? {
          calendarId: preferred.id,
          conflictCalendarIds: conflictCalendarsForDestination(
            preferred.id,
            conflictPreferences,
          ),
          consent: true as const,
        }
      : undefined;
  }, [calendar?.id, calendars, conflictPreferences]);
  const makeDraft = useCallback(
    (type?: Draft["availabilityType"]) => {
      const next = emptyDraft(type);
      if (next.availabilityType === "one_off") {
        const name = userName?.trim();
        next.title = name
          ? t("calendarStudio.meetingWithTitle", { name })
          : t("calendarStudio.scheduling.defaultMeetingTitle");
      }
      const preferred = preferredDestination();
      if (preferred) {
        next.providerDestination = preferred;
        next.avoidConflicts = preferred.conflictCalendarIds.length > 0;
      }
      return next;
    },
    [preferredDestination, t, userName],
  );
  const displayedProviderDestination =
    draft.providerDestination ??
    (!editingId ? preferredDestination() : undefined);
  const rememberDestination = (
    destination: NonNullable<SchedulingLinkInput["providerDestination"]>,
  ) => {
    onConflictPreferencesChange?.({
      ...conflictPreferences,
      [destination.calendarId]: [...destination.conflictCalendarIds],
    });
  };
  const changeProviderDestination = (
    destination: NonNullable<SchedulingLinkInput["providerDestination"]>,
  ) => {
    setDraft((current) => ({
      ...current,
      providerDestination: destination,
      avoidConflicts: destination.conflictCalendarIds.length > 0,
    }));
    rememberDestination(destination);
  };

  const startDraft = (next: Draft) => {
    // The pane clears placeholder times until a range is marked and defaults
    // recurring links to a 30-day window. Neither is a user edit.
    setInitialDraft(
      JSON.stringify(
        next.availabilityType === "one_off"
          ? { ...next, oneOffStart: "", oneOffEnd: "" }
          : { ...next, maximumWindowDays: next.maximumWindowDays ?? 30 },
      ),
    );
    setEditingId(null);
    setGridMarked(false);
    setDraft(next);
    setFormError(null);
    setDialogOpen(false);
  };

  const openCreate = () => {
    const lastLink = links[links.length - 1];
    const nextDraft = makeDraft(lastLink?.availabilityType);
    if (lastLink && lastLink.availabilityType === "one_off") {
      nextDraft.singleUse = lastLink.singleUse;
    }
    if (onBeforeCreate && !onBeforeCreate()) {
      deferredCreateDraftRef.current = nextDraft;
      return;
    }
    deferredCreateDraftRef.current = null;
    startDraft(nextDraft);
  };

  useEffect(() => {
    if (createRequest <= handledCreateRequestRef.current) return;
    handledCreateRequestRef.current = createRequest;
    if (monthView) return;
    startDraft(makeDraft(createType));
    onCreateDraftOpened?.();
  }, [createRequest, createType, monthView, makeDraft, onCreateDraftOpened]);

  // Resume the deferred panel-button create once the grid leaves month view.
  useEffect(() => {
    if (monthView) return;
    const deferred = deferredCreateDraftRef.current;
    if (!deferred) return;
    deferredCreateDraftRef.current = null;
    startDraft(deferred);
  }, [monthView]);

  const openEdit = (link: CalendarSchedulingLink) => {
    setInitialDraft(null);
    setEditingId(link.id);
    setDraft({
      ...(link.providerDestination
        ? { providerDestination: link.providerDestination }
        : {}),
      title: link.title,
      slug: link.slug,
      availabilityType: link.availabilityType,
      durationMinutes: link.durationMinutes,
      minimumNoticeMinutes: link.minimumNoticeMinutes,
      maximumWindowDays: link.maximumWindowDays,
      bookingWindowExpanded: link.bookingWindowExpanded,
      singleUse: link.singleUse,
      singleUseLocked: link.firstBookedAt !== null,
      timeZone: link.timeZone,
      oneOffStart: toDateTimeLocal(link.oneOffStartAt, link.timeZone),
      oneOffEnd: toDateTimeLocal(link.oneOffEndAt, link.timeZone),
      expiresAt: toDateTimeLocal(link.expiresAt, link.timeZone),
      weeklyAvailability: link.weeklyAvailability.map((window) => ({
        ...window,
      })),
      description: link.description,
      location: link.location,
      phoneCall: link.phoneCall,
      avoidConflicts: link.avoidConflicts ?? true,
      bookingQuestions: link.bookingQuestions,
      meetingUrl: link.meetingUrl,
    });
    setFormError(null);
    setDialogOpen(true);
  };

  const saveDraft = async () => {
    const candidate = {
      ...(displayedProviderDestination === undefined
        ? {}
        : { providerDestination: displayedProviderDestination }),
      title: draft.title,
      // A typed alias is validated as typed; only an empty one is derived from the title.
      slug: draft.slug.trim() || slugify(draft.title),
      availabilityType: draft.availabilityType,
      durationMinutes: draft.durationMinutes,
      minimumNoticeMinutes: draft.minimumNoticeMinutes,
      maximumWindowDays: draft.maximumWindowDays,
      bookingWindowExpanded: draft.bookingWindowExpanded,
      singleUse: draft.availabilityType === "one_off" && draft.singleUse,
      timeZone: draft.timeZone,
      oneOffStartAt:
        draft.availabilityType === "one_off"
          ? dateTimeLocalToIso(draft.oneOffStart, draft.timeZone)
          : null,
      oneOffEndAt:
        draft.availabilityType === "one_off"
          ? dateTimeLocalToIso(draft.oneOffEnd, draft.timeZone)
          : null,
      expiresAt: draft.expiresAt
        ? dateTimeLocalToIso(draft.expiresAt, draft.timeZone)
        : null,
      weeklyAvailability:
        draft.availabilityType === "recurring" ? draft.weeklyAvailability : [],
      description: draft.description,
      location: draft.location,
      phoneCall: draft.phoneCall,
      avoidConflicts: displayedProviderDestination
        ? displayedProviderDestination.conflictCalendarIds.length > 0
        : (draft.avoidConflicts ?? true),
      ...(draft.bookingQuestions.length
        ? { bookingQuestions: draft.bookingQuestions }
        : {}),
      meetingUrl: draft.meetingUrl,
      isActive: true,
    };
    const parsed = (
      editingId ? schedulingLinkUpdateSchema : schedulingLinkCreateSchema
    ).safeParse(candidate);
    if (!parsed.success) {
      setFormError(schedulingFieldError(parsed.error, t));
      return;
    }

    setFormError(null);
    try {
      if (editingId) {
        const { isActive: _isActive, ...patch } = parsed.data;
        await onUpdate(editingId, patch);
        onSelectLink(editingId);
      } else {
        const createdId = await onCreate(parsed.data);
        if (createdId) onSelectLink(createdId);
      }
      setDialogOpen(false);
      setInitialDraft(null);
    } catch (saveError) {
      setFormError(
        saveError instanceof Error
          ? saveError.message
          : t("calendarStudio.scheduling.saveError"),
      );
      sonnerToast.error(
        t(
          editingId
            ? "calendarStudio.availabilityUpdateFailed"
            : "calendarStudio.availabilityCreationFailed",
        ),
        {
          description: t(
            editingId
              ? "calendarStudio.availabilityCouldNotBeUpdated"
              : "calendarStudio.availabilityCouldNotBeCreated",
          ),
        },
      );
    }
  };

  const selectedDeleteLink = links.find((link) => link.id === deleteId);
  const titleMissing = !draft.title.trim();
  const saveButton = (
    <Button type="submit" disabled={saving || titleMissing}>
      {saving
        ? t("calendarStudio.scheduling.saving")
        : t("calendarStudio.scheduling.saveLink")}
    </Button>
  );
  const selectedDetail =
    selectedLink ?? (selectedLinkId ? null : (links[0] ?? null));
  const publicLinkPath = selectedDetail
    ? appPath(
        `/schedule/${encodeURIComponent(selectedDetail.id)}/${encodeURIComponent(selectedDetail.slug)}`,
      )
    : null;

  const copyLink = async () => {
    if (!selectedDetail || !publicLinkPath) return;
    const url = new URL(publicLinkPath, window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLinkId(selectedDetail.id);
      setPanelError(null);
      sonnerToast.info(
        t("calendarStudio.scheduling.schedulingLinkCopiedToastTitle"),
        {
          description: url,
        },
      );
    } catch {
      setPanelError(t("calendarStudio.scheduling.copyLinkFailed"));
    }
  };

  const copySnippet = async () => {
    if (
      !selectedDetail ||
      !publicLinkPath ||
      selectedDetail.availabilityType !== "one_off"
    )
      return;
    const snippet = buildOneOffHoldsSnippetFromInstants({
      startAt: selectedDetail.oneOffStartAt,
      endAt: selectedDetail.oneOffEndAt,
      timeZone: selectedDetail.timeZone,
      durationMinutes: selectedDetail.durationMinutes,
      hourCycle,
      locale: calendarPreferredLocale(),
      translate: t,
    });
    const availability = snippet
      ? `${snippet.text}\n${snippet.confirmation}`
      : formatDateTimeRange(
          selectedDetail.oneOffStartAt,
          selectedDetail.oneOffEndAt,
          calendarPreferredLocale(),
          hourCycle,
        );
    try {
      await navigator.clipboard.writeText(
        `${availability}\n${new URL(publicLinkPath, window.location.origin).toString()}`,
      );
      setCopiedSnippetId(selectedDetail.id);
      setPanelError(null);
    } catch {
      setPanelError(t("calendarStudio.scheduling.copyLinkFailed"));
    }
  };

  const openEditRef = useRef(openEdit);
  openEditRef.current = openEdit;
  // A links-pane row's Edit or Delete lands here once; wait for the link to be loaded.
  const handledLinkIntentRef = useRef(0);
  useEffect(() => {
    if (!linkIntent || linkIntent.nonce <= handledLinkIntentRef.current) return;
    const target = links.find((link) => link.id === linkIntent.id);
    if (!target) return;
    handledLinkIntentRef.current = linkIntent.nonce;
    if (linkIntent.action === "edit") openEditRef.current(target);
    else setDeleteId(target.id);
  }, [linkIntent, links]);

  useEffect(() => {
    if (!selectedDetail || dialogOpen || draftPaneOpen || deleteId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        !(target instanceof Element) ||
        !target.closest(".calendar-scheduling")
      )
        return;
      if (
        target.closest(
          'input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"]',
        )
      )
        return;
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        (event.key === "." || event.code === "Period")
      ) {
        if (event.altKey && selectedDetail.availabilityType !== "one_off")
          return;
        event.preventDefault();
        void (event.altKey ? copySnippet() : copyLink());
      } else if (
        event.key === "Enter" &&
        !target.closest('button, a, [role="button"], [role="switch"]') &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey
      ) {
        event.preventDefault();
        openEdit(selectedDetail);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  });

  // The list starts a new draft. Once drafting, only the draft header owns
  // creation and dismissal, including the existing unsaved-changes check.
  const panelAlert =
    error || panelError ? (
      <Alert variant="destructive" role="alert">
        <AlertDescription>{error ?? panelError}</AlertDescription>
      </Alert>
    ) : null;
  const closeAction = (
    <Button
      type="button"
      variant="ghost"
      size={house ? "icon-xs" : "icon"}
      aria-label={t("calendarStudio.scheduling.close")}
      onClick={() => {
        void confirmLeaveSchedulingDraft().then((leave) => {
          if (leave) onClose();
        });
      }}
    >
      {house ? <IconX size={16} aria-hidden="true" /> : <IconLink size={16} />}
    </Button>
  );
  return (
    <section
      className="calendar-scheduling"
      tabIndex={0}
      aria-label={t("calendarStudio.scheduling.title")}
    >
      {house && draftPaneOpen ? (
        panelAlert
      ) : (
        <>
          <header className="calendar-scheduling-header">
            <div className="calendar-scheduling-heading-row">
              {!house && closeAction}
              <h2>{t("calendarStudio.scheduling.title")}</h2>
              <Button type="button" size="sm" onClick={openCreate}>
                <IconCalendarPlus size={15} />
                {t("calendarStudio.scheduling.createLink")}
              </Button>
              {house && closeAction}
            </div>
          </header>

          {panelAlert}
          {loading ? (
            <div
              className="calendar-scheduling-empty"
              aria-label={t("calendarStudio.scheduling.loading")}
            />
          ) : null}
          {!loading && links.length === 0 ? (
            <div className="calendar-scheduling-empty-state">
              <IconClock size={20} aria-hidden="true" />
              <span>{t("calendarStudio.scheduling.noLinks")}</span>
              {!house && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={openCreate}
                >
                  {t("calendarStudio.scheduling.createLinkAction")}
                </Button>
              )}
            </div>
          ) : null}

          {links.length > 0 ? (
            <div className="calendar-scheduling-layout">
              <div
                className="calendar-scheduling-list"
                aria-label={t("calendarStudio.scheduling.savedSchedules")}
              >
                {links.map((link) => (
                  <button
                    type="button"
                    key={link.id}
                    className="calendar-scheduling-list-item"
                    aria-current={
                      selectedDetail?.id === link.id ? "true" : undefined
                    }
                    onClick={() => onSelectLink(link.id)}
                  >
                    <span className="calendar-scheduling-list-title">
                      {link.title}
                    </span>
                    <span className="calendar-scheduling-list-meta">
                      {link.availabilityType === "one_off"
                        ? t("calendarStudio.scheduling.oneOff")
                        : t("calendarStudio.scheduling.weekly")}{" "}
                      · {formatDurationUnderDay(link.durationMinutes, t)}
                    </span>
                    <span
                      className={`calendar-scheduling-status${schedulingLinkAcceptsBookings(link, availabilityNow) ? " is-active" : ""}`}
                    >
                      {schedulingLinkAcceptsBookings(link, availabilityNow)
                        ? t("calendarStudio.scheduling.active")
                        : t("calendarStudio.scheduling.inactive")}
                    </span>
                  </button>
                ))}
              </div>

              {selectedDetail ? (
                <article
                  className="calendar-scheduling-detail"
                  aria-label={t("calendarStudio.scheduling.detailLabel", {
                    title: selectedDetail.title,
                  })}
                >
                  <div className="calendar-scheduling-detail-top">
                    <div>
                      <h3>{selectedDetail.title}</h3>
                      <div className="calendar-scheduling-slug">
                        /{selectedDetail.slug}
                      </div>
                    </div>
                    <TooltipProvider delayDuration={0}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t(
                              copiedLinkId === selectedDetail.id
                                ? "calendarStudio.scheduling.bookingLinkCopied"
                                : "calendarStudio.scheduling.copyBookingLink",
                            )}
                            aria-keyshortcuts="Control+. Meta+."
                            onClick={() => void copyLink()}
                          >
                            <IconCopy size={15} aria-hidden="true" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="top">
                          {t("calendarStudio.scheduling.copyBookingLink")}{" "}
                          {t("calendarStudio.scheduling.copyLinkShortcut")}
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                    <TooltipProvider delayDuration={0}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("calendarStudio.scheduling.edit")}
                            aria-keyshortcuts="Enter"
                            onClick={() => openEdit(selectedDetail)}
                          >
                            <IconPencil size={15} aria-hidden="true" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="top">
                          {t("calendarStudio.scheduling.edit")} Enter
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                    <Switch
                      checked={selectedDetail.isActive}
                      aria-label={t(
                        selectedDetail.isActive
                          ? "calendarStudio.scheduling.deactivate"
                          : "calendarStudio.scheduling.activate",
                        { title: selectedDetail.title },
                      )}
                      onCheckedChange={(checked) => {
                        setPanelError(null);
                        void onUpdate(selectedDetail.id, {
                          isActive: checked,
                        }).catch((updateError: unknown) => {
                          setPanelError(
                            updateError instanceof Error
                              ? updateError.message
                              : t("calendarStudio.scheduling.updateError"),
                          );
                          sonnerToast.error(
                            t("calendarStudio.availabilityUpdateFailed"),
                            {
                              description: t(
                                "calendarStudio.availabilityCouldNotBeUpdated",
                              ),
                            },
                          );
                        });
                      }}
                    />
                  </div>
                  <p className="calendar-scheduling-summary">
                    {selectedDetail.availabilityType === "one_off"
                      ? t("calendarStudio.scheduling.oneOffAvailability")
                      : t("calendarStudio.scheduling.weeklyAvailability")}
                    {" · "}
                    {formatDurationUnderDay(selectedDetail.durationMinutes, t)}
                  </p>
                  {selectedDetail.expiresAt ? (
                    <p className="calendar-scheduling-summary">
                      {t("calendarStudio.scheduling.expiresAtSummary", {
                        dateTime: formatDateTime(selectedDetail.expiresAt),
                      })}
                    </p>
                  ) : null}
                  {selectedDetail.availabilityType === "one_off" ? (
                    <p className="calendar-scheduling-summary">
                      {formatDateTimeRange(
                        selectedDetail.oneOffStartAt,
                        selectedDetail.oneOffEndAt,
                        calendarPreferredLocale(),
                        hourCycle,
                      )}
                    </p>
                  ) : (
                    <ul className="calendar-scheduling-windows">
                      {selectedDetail.weeklyAvailability.map((window) => (
                        <li key={`${window.weekday}-${window.startTime}`}>
                          {weekdayLabel(window.weekday)}: {window.startTime}
                          {"\u2013"}
                          {window.endTime}
                        </li>
                      ))}
                    </ul>
                  )}
                  {selectedDetail.location ? (
                    <p className="calendar-scheduling-summary">
                      {selectedDetail.location}
                    </p>
                  ) : null}
                  {selectedDetail.phoneCall ? (
                    <p className="calendar-scheduling-summary">
                      {t("calendarStudio.scheduling.phoneCall")}
                    </p>
                  ) : null}
                  <p className="calendar-scheduling-summary">
                    {t("calendarStudio.scheduling.bookingWindow")}
                    {": "}
                    {minimumNoticeLabel(selectedDetail.minimumNoticeMinutes, t)}
                    {" – "}
                    {selectedDetail.maximumWindowDays === null
                      ? t("calendarStudio.scheduling.noMaximumWindow")
                      : t("calendarStudio.scheduling.days", {
                          days: selectedDetail.maximumWindowDays,
                        })}
                  </p>
                  {selectedDetail.description ? (
                    <p className="calendar-scheduling-description">
                      {selectedDetail.description}
                    </p>
                  ) : null}
                  <div className="calendar-scheduling-public-actions">
                    {publicLinkPath ? (
                      <a
                        className="calendar-scheduling-public-link"
                        href={publicLinkPath}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <IconExternalLink size={14} aria-hidden="true" />
                        {t("calendarStudio.scheduling.openBookingPage")}
                      </a>
                    ) : null}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t(
                            "calendarStudio.scheduling.moreActions",
                          )}
                        >
                          <IconDots size={15} aria-hidden="true" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => void copyLink()}>
                          {t("calendarStudio.scheduling.copySchedulingLink")}
                        </DropdownMenuItem>
                        {selectedDetail.availabilityType === "one_off" ? (
                          <DropdownMenuItem onSelect={() => void copySnippet()}>
                            {t(
                              copiedSnippetId === selectedDetail.id
                                ? "calendarStudio.scheduling.snippetCopied"
                                : "calendarStudio.scheduling.copySnippet",
                            )}
                            <DropdownMenuShortcut aria-hidden="true">
                              {t("calendarStudio.scheduling.snippetShortcut")}
                            </DropdownMenuShortcut>
                          </DropdownMenuItem>
                        ) : null}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onSelect={() => openEdit(selectedDetail)}
                        >
                          {t("calendarStudio.scheduling.editTitle")}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive"
                          onSelect={() => setDeleteId(selectedDetail.id)}
                        >
                          {t("calendarStudio.scheduling.delete")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <span className="sr-only" role="status" aria-live="polite">
                      {copiedSnippetId === selectedDetail.id
                        ? t("calendarStudio.scheduling.snippetCopied")
                        : ""}
                    </span>
                  </div>
                  <div className="calendar-scheduling-detail-actions">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`${t("calendarStudio.scheduling.delete")} ${selectedDetail.title}`}
                      onClick={() => setDeleteId(selectedDetail.id)}
                    >
                      <IconTrash size={15} />
                    </Button>
                  </div>
                </article>
              ) : null}
            </div>
          ) : null}
        </>
      )}
      {draftPaneOpen ? (
        <SchedulingAvailabilityDraftPane
          closeAction={house ? closeAction : null}
          hourCycle={hourCycle}
          draft={toAvailabilityDraft({
            ...draft,
            ...(displayedProviderDestination
              ? { providerDestination: displayedProviderDestination }
              : {}),
          })}
          calendars={calendars}
          conflictPreferences={conflictPreferences}
          destinationLocked={draft.singleUseLocked}
          initialOneOffAvailabilityMarked={gridMarked}
          {...(calendar === undefined ? {} : { calendar })}
          durationLabel={t("calendarStudio.holdPanel.durationDetail")}
          durationMinutes={draft.durationMinutes}
          showCustomizeLink={draft.availabilityType === "recurring"}
          onEditLink={openCustomize}
          onDurationChange={(minutes) => {
            setDraft((current) =>
              updateRecurringDurationTitle(current, minutes, (value) =>
                t("calendarStudio.durationMinutes", { minutes: value }),
              ),
            );
          }}
          errorMessage={formError}
          onCancel={() => setInitialDraft(null)}
          onChange={(patch) => {
            setDraft((current) => applyAvailabilityDraftPatch(current, patch));
            if (patch.providerDestination)
              rememberDestination(patch.providerDestination);
          }}
          onCreate={() => void saveDraft()}
          onTitleChange={(title) => setDraftValue("title", title)}
          saving={saving}
          title={draft.title}
        />
      ) : null}

      <Dialog open={customizeOpen} onOpenChange={setCustomizeOpen}>
        <DialogContent className="calendar-scheduling-dialog">
          <DialogHeader>
            <DialogTitle>
              {t("calendarStudio.scheduling.customizeTitle")}
            </DialogTitle>
            <DialogDescription>
              {t("calendarStudio.scheduling.customizeDescription")}
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (aliasError || customAlias === draft.slug) return;
              setDraftValue("slug", customAlias);
              setCustomizeOpen(false);
            }}
          >
            <Input
              aria-label={t("calendarStudio.scheduling.linkName")}
              aria-invalid={Boolean(aliasError)}
              autoFocus
              onFocus={(event) => event.currentTarget.select()}
              value={customAlias}
              onChange={(event) => setCustomAlias(event.target.value)}
              maxLength={SCHEDULING_ALIAS_MAX_LENGTH}
              autoComplete="off"
              spellCheck={false}
            />
            {aliasError ? <p role="alert">{aliasError}</p> : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCustomizeOpen(false)}
              >
                {t("calendarStudio.scheduling.cancel")}
              </Button>
              <Button
                type="submit"
                disabled={Boolean(aliasError) || customAlias === draft.slug}
              >
                {t("calendarStudio.scheduling.updateAlias")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="calendar-scheduling-dialog">
          <DialogHeader>
            <DialogTitle>
              {editingId
                ? t("calendarStudio.scheduling.editTitle")
                : t("calendarStudio.scheduling.createTitle")}
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void saveDraft();
            }}
            className="calendar-scheduling-form"
          >
            <label className="calendar-scheduling-field">
              <span>{t("calendarStudio.scheduling.titleField")}</span>
              <Input
                value={draft.title}
                onChange={(event) => setDraftValue("title", event.target.value)}
                autoFocus
              />
            </label>
            <label className="calendar-scheduling-field">
              <span>{t("calendarStudio.scheduling.linkName")}</span>
              <Input
                value={draft.slug}
                onChange={(event) => setDraftValue("slug", event.target.value)}
                placeholder={
                  slugify(draft.title) ||
                  t("calendarStudio.scheduling.slugPlaceholder")
                }
              />
            </label>
            <div className="calendar-scheduling-form-row">
              <label className="calendar-scheduling-field">
                <span>{t("calendarStudio.scheduling.availability")}</span>
                <CalendarChoice
                  value={draft.availabilityType}
                  onValueChange={(value) =>
                    setDraft((current) => ({
                      ...current,
                      availabilityType: value as Draft["availabilityType"],
                      singleUse:
                        value === "one_off" &&
                        current.availabilityType === "one_off"
                          ? current.singleUse
                          : false,
                      maximumWindowDays: editingId
                        ? current.maximumWindowDays
                        : value === "recurring"
                          ? 30
                          : null,
                    }))
                  }
                  label={t("calendarStudio.scheduling.availability")}
                  items={[
                    {
                      value: "one_off",
                      label: t("calendarStudio.scheduling.oneOffChoice"),
                    },
                    {
                      value: "recurring",
                      label: t("calendarStudio.scheduling.weeklyChoice"),
                    },
                  ]}
                />
              </label>
              <label className="calendar-scheduling-field">
                <span>{t("calendarStudio.scheduling.duration")}</span>
                <CalendarChoice
                  value={String(draft.durationMinutes)}
                  onValueChange={(value) =>
                    setDraft((current) => ({
                      ...current,
                      durationMinutes: Number(value),
                    }))
                  }
                  label={t("calendarStudio.scheduling.duration")}
                  items={[15, 20, 30, 45, 60].map((minutes) => ({
                    value: String(minutes),
                    label: t("calendarStudio.durationMinutes", { minutes }),
                  }))}
                />
              </label>
            </div>
            {draft.availabilityType === "one_off" ? (
              <>
                <div className="calendar-scheduling-form-row">
                  <label className="calendar-scheduling-field">
                    <span>{t("calendarStudio.scheduling.starts")}</span>
                    <Input
                      type="datetime-local"
                      value={draft.oneOffStart}
                      onChange={(event) =>
                        setDraftValue("oneOffStart", event.target.value)
                      }
                    />
                  </label>
                  <label className="calendar-scheduling-field">
                    <span>{t("calendarStudio.scheduling.ends")}</span>
                    <Input
                      type="datetime-local"
                      value={draft.oneOffEnd}
                      onChange={(event) =>
                        setDraftValue("oneOffEnd", event.target.value)
                      }
                    />
                  </label>
                </div>
                <div className="calendar-scheduling-single-use">
                  <div className="calendar-scheduling-single-use-control">
                    <span id="calendar-scheduling-single-use-label">
                      {t("calendarStudio.scheduling.singleUseLink")}
                    </span>
                    <Switch
                      checked={draft.singleUse}
                      disabled={draft.singleUseLocked}
                      aria-labelledby="calendar-scheduling-single-use-label"
                      aria-describedby="calendar-scheduling-single-use-help"
                      onCheckedChange={(checked) =>
                        setDraftValue("singleUse", checked)
                      }
                    />
                  </div>
                  <p
                    id="calendar-scheduling-single-use-help"
                    className="calendar-scheduling-context"
                  >
                    {t(
                      draft.singleUseLocked
                        ? "calendarStudio.scheduling.singleUseLocked"
                        : "calendarStudio.scheduling.singleUseHelp",
                    )}
                  </p>
                </div>
              </>
            ) : (
              <WeeklyAvailabilityEditor
                slotMinutes={house ? draft.durationMinutes : undefined}
                hourCycle={hourCycle}
                value={draft.weeklyAvailability}
                weekdays={WEEKDAYS.map((day) => ({
                  weekday: day.value,
                  label: t(day.labelKey),
                  shortLabel: t(day.shortKey),
                }))}
                labels={{
                  availableDays: t("calendarStudio.scheduling.availableDays"),
                  startTime: t("calendarStudio.scheduling.from"),
                  endTime: t("calendarStudio.scheduling.until"),
                  addTime: t("calendarStudio.scheduling.addTime"),
                  removeTime: t("calendarStudio.scheduling.removeTime"),
                  timeOptions: t("calendarStudio.scheduling.timeOptions"),
                  addRange: t("calendarStudio.scheduling.addRange"),
                  removeFirstRange: t(
                    "calendarStudio.scheduling.removeFirstRange",
                  ),
                  clearDay: t("calendarStudio.scheduling.clearDay"),
                  invalidSchedule: t("calendarStudio.scheduling.fieldError"),
                }}
                disabled={saving}
                onChange={(weeklyAvailability) =>
                  setDraftValue("weeklyAvailability", weeklyAvailability)
                }
              />
            )}
            {!displayedProviderDestination ? (
              <div className="calendar-scheduling-avoid-conflicts">
                <div className="calendar-scheduling-single-use-control">
                  <span id="calendar-scheduling-avoid-conflicts-label">
                    {t("calendarStudio.scheduling.avoidConflicts")}
                  </span>
                  <Switch
                    checked={draft.avoidConflicts ?? true}
                    aria-labelledby="calendar-scheduling-avoid-conflicts-label"
                    aria-describedby="calendar-scheduling-avoid-conflicts-help"
                    onCheckedChange={(checked) =>
                      setDraftValue("avoidConflicts", checked)
                    }
                  />
                </div>
                <p
                  id="calendar-scheduling-avoid-conflicts-help"
                  className="calendar-scheduling-context"
                >
                  {t(
                    draft.avoidConflicts
                      ? "calendarStudio.scheduling.avoidConflictsOnHelp"
                      : "calendarStudio.scheduling.avoidConflictsOffHelp",
                  )}
                </p>
              </div>
            ) : null}
            <div className="calendar-scheduling-context">
              {t("calendarStudio.scheduling.timeZone", {
                timeZone: draft.timeZone,
              })}
            </div>
            <label className="calendar-scheduling-field">
              <span>{t("calendarStudio.scheduling.expiresAt")}</span>
              <Input
                type="datetime-local"
                value={draft.expiresAt}
                onChange={(event) =>
                  setDraftValue("expiresAt", event.target.value)
                }
              />
            </label>
            <label className="calendar-scheduling-field">
              <span>{t("calendarStudio.scheduling.location")}</span>
              <Input
                value={draft.location}
                onChange={(event) =>
                  setDraftValue("location", event.target.value)
                }
                placeholder={t("calendarStudio.scheduling.locationPlaceholder")}
              />
            </label>
            <label className="calendar-scheduling-field">
              <span>{t("calendarStudio.scheduling.meetingLink")}</span>
              <Input
                type="url"
                value={draft.meetingUrl}
                onChange={(event) =>
                  setDraftValue("meetingUrl", event.target.value)
                }
                placeholder={t(
                  "calendarStudio.scheduling.meetingLinkPlaceholder",
                )}
              />
            </label>
            <section className="calendar-scheduling-booking-window">
              <Button
                type="button"
                variant="ghost"
                className="calendar-scheduling-booking-window-toggle"
                aria-expanded={draft.bookingWindowExpanded}
                aria-controls="calendar-scheduling-booking-window-fields"
                onClick={() =>
                  setDraftValue(
                    "bookingWindowExpanded",
                    !draft.bookingWindowExpanded,
                  )
                }
              >
                <IconChevronDown
                  size={14}
                  aria-hidden="true"
                  className={
                    draft.bookingWindowExpanded ? undefined : "is-collapsed"
                  }
                />
                {t("calendarStudio.scheduling.bookingWindow")}
              </Button>
              <div
                id="calendar-scheduling-booking-window-fields"
                className="calendar-scheduling-booking-window-fields"
                hidden={!draft.bookingWindowExpanded}
              >
                <label className="calendar-scheduling-field">
                  <span>{t("calendarStudio.scheduling.minimumNotice")}</span>
                  <span
                    id="calendar-scheduling-minimum-notice-help"
                    className="sr-only"
                  >
                    {t("calendarStudio.scheduling.minimumNoticeHelp")}
                  </span>
                  <CalendarChoice
                    value={
                      draft.minimumNoticeMinutes === null
                        ? "none"
                        : String(draft.minimumNoticeMinutes)
                    }
                    onValueChange={(value) =>
                      setDraftValue(
                        "minimumNoticeMinutes",
                        value === "none" ? null : Number(value),
                      )
                    }
                    label={t("calendarStudio.scheduling.minimumNotice")}
                    description="calendar-scheduling-minimum-notice-help"
                    items={[
                      {
                        value: "none",
                        label: t("calendarStudio.scheduling.noMinimumNotice"),
                      },
                      ...MINIMUM_NOTICE_OPTIONS.map(
                        ({ minutes, labelKey }) => ({
                          value: String(minutes),
                          label: t(labelKey),
                        }),
                      ),
                    ]}
                  />
                </label>
                <label className="calendar-scheduling-field">
                  <span>{t("calendarStudio.scheduling.maximumWindow")}</span>
                  <span
                    id="calendar-scheduling-maximum-window-help"
                    className="sr-only"
                  >
                    {t("calendarStudio.scheduling.maximumWindowHelp")}
                  </span>
                  <CalendarChoice
                    value={
                      draft.maximumWindowDays === null
                        ? "none"
                        : String(draft.maximumWindowDays)
                    }
                    onValueChange={(value) =>
                      setDraftValue(
                        "maximumWindowDays",
                        value === "none" ? null : Number(value),
                      )
                    }
                    label={t("calendarStudio.scheduling.maximumWindow")}
                    description="calendar-scheduling-maximum-window-help"
                    items={[
                      {
                        value: "none",
                        label: t("calendarStudio.scheduling.noMaximumWindow"),
                      },
                      ...Array.from(
                        new Set([
                          ...maximumWindowOptions(draft.availabilityType),
                          ...(draft.maximumWindowDays === null
                            ? []
                            : [draft.maximumWindowDays]),
                        ]),
                        (days) => ({
                          value: String(days),
                          label: t("calendarStudio.scheduling.days", { days }),
                        }),
                      ),
                    ]}
                  />
                </label>
              </div>
            </section>
            <label className="calendar-scheduling-field">
              <span>{t("calendarStudio.scheduling.description")}</span>
              <Textarea
                value={draft.description}
                onChange={(event) =>
                  setDraftValue("description", event.target.value)
                }
                rows={3}
                placeholder={t(
                  "calendarStudio.scheduling.descriptionPlaceholder",
                )}
              />
            </label>
            {formError ? (
              <p role="alert" className="calendar-scheduling-error">
                {formError}
              </p>
            ) : null}
            <SchedulingProviderCalendarFields
              calendars={calendars}
              value={displayedProviderDestination}
              preferences={conflictPreferences}
              locked={draft.singleUseLocked}
              onChange={changeProviderDestination}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setDialogOpen(false)}
              >
                {t("calendarStudio.scheduling.cancel")}
              </Button>
              {titleMissing ? (
                <TooltipProvider delayDuration={0}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      {/* A disabled button takes no pointer events, so the tooltip hangs off a wrapper. */}
                      <span tabIndex={0}>{saveButton}</span>
                    </TooltipTrigger>
                    <TooltipContent>Title is required</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              ) : (
                saveButton
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleteId !== null}
        onOpenChange={(open) => {
          if (!open && !deleting && !deleteInFlightRef.current) {
            setDeleteId(null);
            setDeleteError(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("calendarStudio.scheduling.deleteTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {selectedDeleteLink?.title
                ? t("calendarStudio.scheduling.deleteDescription", {
                    title: selectedDeleteLink.title,
                  })
                : t("calendarStudio.scheduling.deleteGeneric")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{deleteError}</AlertDescription>
            </Alert>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>
              {t("calendarStudio.scheduling.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              aria-busy={deleting}
              onClick={(event) => {
                event.preventDefault();
                if (!deleteId || deleteInFlightRef.current) return;
                const targetId = deleteId;
                deleteInFlightRef.current = true;
                setDeleting(true);
                setDeleteError(null);
                void onDelete(targetId)
                  .then(() => {
                    setDeleteId(null);
                    onSelectLink(null);
                  })
                  .catch((error: unknown) => {
                    setDeleteError(
                      error instanceof Error
                        ? error.message
                        : t("calendarStudio.scheduling.deleteError"),
                    );
                  })
                  .finally(() => {
                    deleteInFlightRef.current = false;
                    setDeleting(false);
                  });
              }}
            >
              {t("calendarStudio.scheduling.deleteLink")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={exitSchedulingOpen}
        onOpenChange={(open) => {
          if (open) return;
          exitSchedulingResolveRef.current?.(false);
          exitSchedulingResolveRef.current = null;
          setExitSchedulingOpen(false);
        }}
      >
        <AlertDialogContent aria-describedby={undefined}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("calendarStudio.exitSchedulingTitle")}
            </AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {t("calendarStudio.continueEditing")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                exitSchedulingResolveRef.current?.(true);
                exitSchedulingResolveRef.current = null;
                setExitSchedulingOpen(false);
                setInitialDraft(null);
              }}
            >
              {t("calendarStudio.exitMeetWithDiscard")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );

  function setDraftValue<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }
}

function emptyDraft(
  availabilityType: Draft["availabilityType"] = "one_off",
  timeZone?: string,
): Draft {
  const now = new Date();
  const start = new Date(now);
  start.setDate(start.getDate() + 1);
  start.setHours(9, 0, 0, 0);
  const end = new Date(start);
  end.setHours(10, 0, 0, 0);
  const zone = timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  return {
    title: availabilityType === "recurring" ? "30min Meeting" : "",
    slug: generateSchedulingAlias(),
    availabilityType,
    durationMinutes: 30,
    minimumNoticeMinutes: 60,
    maximumWindowDays: null,
    bookingWindowExpanded: true,
    singleUse: availabilityType === "one_off",
    singleUseLocked: false,
    timeZone: zone,
    oneOffStart: toDateTimeLocal(start.toISOString(), zone),
    oneOffEnd: toDateTimeLocal(end.toISOString(), zone),
    expiresAt: "",
    weeklyAvailability: [1, 2, 3, 4, 5].map((weekday) => ({
      weekday,
      startTime: "09:00",
      endTime: "17:00",
    })),
    description: "",
    location: "",
    phoneCall: false,
    avoidConflicts: true,
    bookingQuestions: [],
    meetingUrl: "",
  };
}

export function toAvailabilityDraft(draft: Draft): SchedulingAvailabilityDraft {
  return {
    ...(draft.providerDestination === undefined
      ? {}
      : { providerDestination: draft.providerDestination }),
    availabilityType: draft.availabilityType,
    singleUse: draft.singleUse,
    expirationDateEnabled: Boolean(draft.expiresAt),
    expirationDate: datePart(draft.expiresAt),
    expirationTime: timePart(draft.expiresAt),
    timeZone: draft.timeZone,
    weeklyAvailability: draft.weeklyAvailability,
    oneOffDate: datePart(draft.oneOffStart),
    oneOffStart: timePart(draft.oneOffStart),
    oneOffEnd: timePart(draft.oneOffEnd),
    location: draft.location,
    phoneCall: draft.phoneCall,
    ...(draft.avoidConflicts !== undefined
      ? { avoidConflicts: draft.avoidConflicts }
      : {}),
    minimumNoticeMinutes: draft.minimumNoticeMinutes,
    maximumWindowDays: draft.maximumWindowDays,
    bookingWindowExpanded: draft.bookingWindowExpanded,
    description: draft.description,
  };
}

export function applyAvailabilityDraftPatch(
  current: Draft,
  patch: Partial<SchedulingAvailabilityDraft>,
): Draft {
  const date = patch.oneOffDate ?? datePart(current.oneOffStart);
  const location = patch.location ?? current.location;
  const phoneCall = patch.phoneCall ?? current.phoneCall;
  const avoidConflicts = patch.avoidConflicts ?? current.avoidConflicts;

  let expiresAt = current.expiresAt;
  if (patch.expirationDateEnabled === false) {
    expiresAt = "";
  } else if (patch.expirationDate !== undefined) {
    expiresAt = patch.expirationDate
      ? `${patch.expirationDate}T${timePart(current.expiresAt) || "23:59"}`
      : "";
  } else if (patch.expirationTime && current.expiresAt) {
    expiresAt = joinDateAndTime(
      datePart(current.expiresAt),
      patch.expirationTime,
    );
  }

  return {
    ...current,
    ...(patch.providerDestination === undefined
      ? {}
      : { providerDestination: patch.providerDestination }),
    ...(patch.singleUse !== undefined ? { singleUse: patch.singleUse } : {}),
    ...(patch.timeZone !== undefined && isKnownTimeZone(patch.timeZone)
      ? { timeZone: patch.timeZone }
      : {}),
    ...(patch.weeklyAvailability !== undefined
      ? { weeklyAvailability: patch.weeklyAvailability }
      : {}),
    ...(patch.minimumNoticeMinutes !== undefined
      ? { minimumNoticeMinutes: patch.minimumNoticeMinutes }
      : {}),
    ...(patch.maximumWindowDays !== undefined
      ? { maximumWindowDays: patch.maximumWindowDays }
      : {}),
    ...(patch.bookingWindowExpanded !== undefined
      ? { bookingWindowExpanded: patch.bookingWindowExpanded }
      : {}),
    ...(patch.description !== undefined
      ? { description: patch.description }
      : {}),
    phoneCall,
    ...(avoidConflicts !== undefined ? { avoidConflicts } : {}),
    location,
    expiresAt,
    ...(patch.oneOffDate !== undefined || patch.oneOffStart !== undefined
      ? {
          oneOffStart: joinDateAndTime(
            date,
            patch.oneOffStart ?? timePart(current.oneOffStart),
          ),
        }
      : {}),
    ...(patch.oneOffDate !== undefined || patch.oneOffEnd !== undefined
      ? {
          oneOffEnd: joinDateAndTime(
            date,
            patch.oneOffEnd ?? timePart(current.oneOffEnd),
          ),
        }
      : {}),
  };
}

function datePart(value: string) {
  return value.slice(0, 10);
}

function timePart(value: string) {
  return value.slice(11, 16);
}

function joinDateAndTime(date: string, time: string) {
  return date && time ? `${date}T${time}` : "";
}

/** The saved-link panel shows the same minimum-notice wording its editor lists. */
function minimumNoticeLabel(
  minutes: number | null,
  t: (key: string) => string,
): string {
  if (minutes === null) return t("calendarStudio.scheduling.noMinimumNotice");
  const option = MINIMUM_NOTICE_OPTIONS.find(
    (candidate) => candidate.minutes === minutes,
  );
  return option ? t(option.labelKey) : `${minutes} min`;
}

function maximumWindowOptions(availabilityType: Draft["availabilityType"]) {
  return availabilityType === "one_off"
    ? [3, 7, 14, 30, 60]
    : [7, 14, 30, 60, 90];
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, SCHEDULING_ALIAS_MAX_LENGTH)
    .replace(/-$/, "");
}

let schedulingAliasCounter = Math.floor(Math.random() * 36 ** 4);

export function generateSchedulingAlias() {
  const time = Date.now().toString(36);
  schedulingAliasCounter = (schedulingAliasCounter + 1) % 36 ** 4;
  const counter = schedulingAliasCounter
    .toString(36)
    .padStart(4, "0")
    .slice(-4);
  const random = () => Math.floor(Math.random() * 36).toString(36);
  return `${time.slice(-2)}${counter}${random()}${random()}${random()}${random()}`;
}

const DATE_TIME_LOCAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/;

function dateTimeLocalToIso(value: string, timeZone: string) {
  if (!DATE_TIME_LOCAL.test(value) || !isKnownTimeZone(timeZone)) return null;
  return wallTimeToIso(value, timeZone);
}

function toDateTimeLocal(value: string | null | undefined, timeZone: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const { hour, minute } = wallTimeAt(date, timeZone);
  const clock = [hour, minute].map((part) => String(part).padStart(2, "0"));
  return `${dateKeyAtTimeZone(date, timeZone)}T${clock.join(":")}`;
}

function formatDateTime(value: string | null) {
  if (!value) return "";
  return cachedDateTimeFormat(calendarPreferredLocale(), {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
