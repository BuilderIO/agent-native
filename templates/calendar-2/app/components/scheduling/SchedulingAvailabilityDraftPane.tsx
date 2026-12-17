import { useT } from "@agent-native/core/client/i18n";
import { Field, FieldLabel } from "@/components/ui/base-ui/field";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type {
  SchedulingLinkInput,
  SchedulingWindow,
} from "@shared/calendar-scheduling";
import type { CalendarHourCycle } from "@shared/calendar-view-settings";
import type { CalendarSource } from "@shared/types";
import {
  IconArrowBarRight,
  IconArrowRight,
  IconChevronDown,
  IconClock,
  IconClockHour9,
  IconDots,
  IconExternalLink,
  IconHelpCircle,
  IconLink,
  IconMapPin,
  IconVideo,
  IconWorld,
} from "@tabler/icons-react";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import { CalendarTimeCombobox } from "@/components/CalendarTimeCombobox";
import { CalendarTimeZoneCombobox } from "@/components/CalendarTimeZoneCombobox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/house/ActionMenu";
import { Button, Input, Switch, Textarea } from "@/components/house/forms";
import { useIsHouseSkin } from "@/components/house/kit";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cachedDateTimeFormat } from "@/lib/cached-intl";
import { calendarPreferredLocale } from "@/lib/calendar-dates";
import { formatDuration } from "@/lib/duration-format";

import { invalidAvailabilityWeekdays } from "./availability-windows";
import {
  recurringDurationTitle,
  type SchedulingDurationUnit,
} from "./booking-window-duration";
import { BookingWindowDurationInput } from "./BookingWindowDurationInput";
import { buildOneOffHoldsSnippet } from "./holds-snippet";
import { SchedulingProviderCalendarFields } from "./SchedulingProviderCalendarFields";
import {
  formatAvailabilityTime,
  WeeklyAvailabilityEditor,
  type WeeklyAvailabilityEditorDay,
  type WeeklyAvailabilityEditorLabels,
} from "./WeeklyAvailabilityEditor";

import "./SchedulingAvailabilityDraftPane.css";
import "./SchedulingDraftExpiration.css";
import "./SchedulingExpirationPanelFixture.css";

/** The zone label keeps the fixed `GMT±h City` shape the label code splits and matches on. */
const OFFSET_LABEL_LOCALE = "en-US";

export interface SchedulingAvailabilityDraft {
  providerDestination?: SchedulingLinkInput["providerDestination"];
  availabilityType: "one_off" | "recurring";
  singleUse: boolean;
  expirationDateEnabled: boolean;
  expirationDate: string;
  expirationTime?: string;
  timeZone?: string;
  weeklyAvailability: SchedulingWindow[];
  oneOffDate: string;
  oneOffStart: string;
  oneOffEnd: string;
  location: string;
  phoneCall: boolean;
  avoidConflicts?: boolean;
  minimumNoticeMinutes: number | null;
  maximumWindowDays: number | null;
  bookingWindowExpanded?: boolean;
  // guard:allow-required-description - scheduling availability draft description field, not UI chrome
  description: string;
}

interface SchedulingAvailabilityDraftPaneProps {
  hourCycle?: CalendarHourCycle | undefined;
  calendars?: CalendarSource[];
  conflictPreferences?: Record<string, string[]> | undefined;
  destinationLocked?: boolean;
  draft: SchedulingAvailabilityDraft;
  calendar?:
    | (Pick<CalendarSource, "id" | "name" | "color"> & {
        calendarColorValue?: string | null;
      })
    | null;
  onChange: (patch: Partial<SchedulingAvailabilityDraft>) => void;
  title?: string;
  onTitleChange?: (title: string) => void;
  durationLabel?: string;
  durationMinutes?: number;
  onDurationChange?: (minutes: number) => void;
  linkPreview?: { href: string; text: string } | null;
  showCustomizeLink?: boolean;
  onCancel: () => void;
  onCreate: () => void;
  savedLink?: string | null;
  onEditLink?: () => void;
  onDeleteLink?: () => void;
  closeAction?: ReactNode;
  headerAction?: "create" | "cancel";
  initialOneOffAvailabilityMarked?: boolean;
  maximumWindowPlaceholder?: boolean;
  errorMessage?: string | null;
  saving?: boolean;
}

const weekdayKeyEntries = [
  {
    weekday: 0,
    labelKey: "calendarStudio.scheduling.weekdays.sunday",
    shortLabelKey: "calendarStudio.scheduling.weekdays.sundayInitial",
  },
  {
    weekday: 1,
    labelKey: "calendarStudio.scheduling.weekdays.monday",
    shortLabelKey: "calendarStudio.scheduling.weekdays.mondayInitial",
  },
  {
    weekday: 2,
    labelKey: "calendarStudio.scheduling.weekdays.tuesday",
    shortLabelKey: "calendarStudio.scheduling.weekdays.tuesdayInitial",
  },
  {
    weekday: 3,
    labelKey: "calendarStudio.scheduling.weekdays.wednesday",
    shortLabelKey: "calendarStudio.scheduling.weekdays.wednesdayInitial",
  },
  {
    weekday: 4,
    labelKey: "calendarStudio.scheduling.weekdays.thursday",
    shortLabelKey: "calendarStudio.scheduling.weekdays.thursdayInitial",
  },
  {
    weekday: 5,
    labelKey: "calendarStudio.scheduling.weekdays.friday",
    shortLabelKey: "calendarStudio.scheduling.weekdays.fridayInitial",
  },
  {
    weekday: 6,
    labelKey: "calendarStudio.scheduling.weekdays.saturday",
    shortLabelKey: "calendarStudio.scheduling.weekdays.saturdayInitial",
  },
] as const;

const minimumNoticeOptions = [
  { minutes: 15, labelKey: "calendarStudio.scheduling.minimumNotice15" },
  { minutes: 30, labelKey: "calendarStudio.scheduling.minimumNotice30" },
  { minutes: 60, labelKey: "calendarStudio.scheduling.minimumNotice60" },
  { minutes: 240, labelKey: "calendarStudio.scheduling.minimumNotice240" },
  { minutes: 1440, labelKey: "calendarStudio.scheduling.minimumNotice1440" },
] as const;

const maximumWindowOptions = {
  one_off: [3, 7, 14, 30, 60],
  recurring: [7, 14, 30, 60, 90],
} as const;

const minimumNoticeUnits: readonly SchedulingDurationUnit[] = [
  "minutes",
  "hours",
  "days",
];
const maximumWindowUnits: readonly SchedulingDurationUnit[] = ["days"];
const durationOptions = [15, 20, 30, 45, 60] as const;
const durationPresets = [...durationOptions, 90, 120] as const;
const durationUnits: readonly SchedulingDurationUnit[] = ["minutes", "hours"];
// A single snippet line is 18px of line-height plus 6px of bottom padding.
const SNIPPET_PARAGRAPH_ONE_LINE = 24;

function UnavailableCopyItem({
  label,
  explanation,
}: {
  label: string;
  explanation: string;
}) {
  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuItem
            className="opacity-50 data-[disabled]:pointer-events-auto"
            disabled
          >
            {label}
          </DropdownMenuItem>
        </TooltipTrigger>
        <TooltipContent side="top">{explanation}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function SchedulingAvailabilityDraftPane({
  draft,
  hourCycle,
  calendars = [],
  conflictPreferences,
  destinationLocked = false,
  calendar,
  onChange,
  title,
  onTitleChange,
  durationLabel,
  durationMinutes,
  onDurationChange,
  linkPreview,
  showCustomizeLink = true,
  onCancel,
  onCreate,
  savedLink,
  onEditLink,
  onDeleteLink,
  closeAction,
  headerAction = "create",
  initialOneOffAvailabilityMarked = false,
  maximumWindowPlaceholder = false,
  errorMessage = null,
  saving = false,
}: SchedulingAvailabilityDraftPaneProps) {
  const [copyStatus, setCopyStatus] = useState("");
  const [invalidNotice, setInvalidNotice] = useState(false);
  const [invalidStart, setInvalidStart] = useState(false);
  const [invalidExpiration, setInvalidExpiration] = useState(false);
  const [invalidEnd, setInvalidEnd] = useState(false);
  const [oneOffAvailabilityMarked, setOneOffAvailabilityMarked] = useState(
    initialOneOffAvailabilityMarked,
  );
  const [oneOffDate, setOneOffDate] = useState(draft.oneOffDate);
  const oneOffTimeParts = useRef({
    start: draft.oneOffStart,
    end: draft.oneOffEnd,
  });
  const [localBookingWindowExpanded, setLocalBookingWindowExpanded] =
    useState(true);
  const expirationDateInputRef = useRef<HTMLInputElement>(null);
  const initializedRecurringTitle = useRef(false);
  const [expirationDatePickerOpen, setExpirationDatePickerOpen] =
    useState(false);
  const [expirationPickerMonth, setExpirationPickerMonth] = useState<
    Date | undefined
  >();
  const [oneOffDatePickerOpen, setOneOffDatePickerOpen] = useState(false);
  const [oneOffPickerMonth, setOneOffPickerMonth] = useState<
    Date | undefined
  >();
  const wasExpirationDateEnabled = useRef(draft.expirationDateEnabled);
  const bookingWindowFieldsId = `scheduling-booking-window-fields-${useId().replace(/:/g, "")}`;
  const t = useT();
  const house = useIsHouseSkin();
  const datePickerOverlay = house
    ? { side: "bottom" as const, sideOffset: 4, collisionPadding: 8 }
    : { side: "left" as const, sideOffset: 38 };
  const toggleClass = house
    ? "calendar-availability-switch"
    : "scheduling-draft-toggle";
  const weekdays: WeeklyAvailabilityEditorDay[] = weekdayKeyEntries.map(
    ({ weekday, labelKey, shortLabelKey }) => ({
      weekday,
      label: t(labelKey),
      shortLabel: t(shortLabelKey),
    }),
  );
  const timeZone = formatTimeZone(draft.timeZone);
  const availabilityLabels: WeeklyAvailabilityEditorLabels = {
    availableDays: t("calendarStudio.scheduling.availableDays"),
    startTime: t("calendarStudio.scheduling.startTime"),
    endTime: t("calendarStudio.scheduling.endTime"),
    addTime: t("calendarStudio.scheduling.addTime"),
    removeTime: t("calendarStudio.scheduling.removeTime"),
    timeOptions: t("calendarStudio.scheduling.timeOptions"),
    addRange: t("calendarStudio.scheduling.addRange"),
    removeFirstRange: t("calendarStudio.scheduling.removeFirstRange"),
    clearDay: t("calendarStudio.scheduling.clearDay"),
    invalidSchedule: t("calendarStudio.scheduling.invalidSchedule"),
  };
  const exactCalendarColor = calendar?.calendarColorValue?.trim();
  const calendarColorValue =
    exactCalendarColor && /^#[\da-f]{6}$/i.test(exactCalendarColor)
      ? exactCalendarColor
      : undefined;
  const calendarSwatchStyle = calendarColorValue
    ? ({
        "--calendar-sidebar-exact-color": calendarColorValue,
      } as CSSProperties)
    : undefined;
  const maximumWindowLabel = t("calendarStudio.scheduling.maximumWindow");
  const maximumWindowPlaceholderText = maximumWindowPlaceholder
    ? `${maximumWindowLabel.charAt(0).toLocaleUpperCase()}${maximumWindowLabel.slice(1)}`
    : undefined;
  const recurring = draft.availabilityType === "recurring";
  const generatedRecurringTitle =
    durationMinutes === undefined
      ? null
      : recurringDurationTitle(durationMinutes, (minutes) =>
          t("calendarStudio.durationMinutes", { minutes }),
        );
  const selectedExpirationDate = parseCalendarDate(draft.expirationDate);
  const selectedOneOffDate = parseCalendarDate(oneOffDate);
  const displayedOneOffPickerMonth =
    oneOffPickerMonth ?? selectedOneOffDate ?? new Date();
  const earliestExpirationDate = localCalendarDate(new Date());
  const earliestExpirationMonth =
    parseCalendarDate(earliestExpirationDate) ?? new Date();
  const firstExpirationPickerMonth = new Date(
    earliestExpirationMonth.getFullYear(),
    earliestExpirationMonth.getMonth() - 1,
    1,
  );
  const defaultExpirationPickerMonth =
    selectedExpirationDate &&
    localCalendarDate(selectedExpirationDate) >= earliestExpirationDate
      ? selectedExpirationDate
      : earliestExpirationMonth;
  const displayedExpirationPickerMonth =
    expirationPickerMonth ?? defaultExpirationPickerMonth;
  const expirationPickerAtStartMonth =
    displayedExpirationPickerMonth.getFullYear() ===
      earliestExpirationMonth.getFullYear() &&
    displayedExpirationPickerMonth.getMonth() ===
      earliestExpirationMonth.getMonth();
  useEffect(() => {
    const wasEnabled = wasExpirationDateEnabled.current;
    wasExpirationDateEnabled.current = draft.expirationDateEnabled;
    if (!wasEnabled && draft.expirationDateEnabled) {
      expirationDateInputRef.current?.focus();
      expirationDateInputRef.current?.select();
      setExpirationDatePickerOpen(true);
    } else if (!draft.expirationDateEnabled) {
      setExpirationDatePickerOpen(false);
      setInvalidExpiration(false);
      setExpirationPickerMonth(undefined);
    }
  }, [draft.expirationDateEnabled]);
  useEffect(() => {
    if (initialOneOffAvailabilityMarked) setOneOffAvailabilityMarked(true);
  }, [initialOneOffAvailabilityMarked]);
  useEffect(() => {
    if (draft.oneOffDate) setOneOffDate(draft.oneOffDate);
  }, [draft.oneOffDate]);
  useEffect(() => {
    if (draft.oneOffDate) {
      oneOffTimeParts.current = {
        start: draft.oneOffStart,
        end: draft.oneOffEnd,
      };
    }
  }, [draft.oneOffDate, draft.oneOffEnd, draft.oneOffStart]);
  useLayoutEffect(() => {
    if (
      recurring ||
      initialOneOffAvailabilityMarked ||
      oneOffAvailabilityMarked
    ) {
      return;
    }
    if (draft.oneOffStart || draft.oneOffEnd) {
      onChange({ oneOffDate, oneOffStart: "", oneOffEnd: "" });
    }
  }, [
    draft.oneOffEnd,
    draft.oneOffStart,
    initialOneOffAvailabilityMarked,
    onChange,
    oneOffAvailabilityMarked,
    oneOffDate,
    recurring,
  ]);
  useLayoutEffect(() => {
    if (
      initializedRecurringTitle.current ||
      !recurring ||
      title === undefined ||
      !onTitleChange ||
      !generatedRecurringTitle ||
      savedLink ||
      headerAction !== "create"
    ) {
      return;
    }
    initializedRecurringTitle.current = true;
    if (!title.trim()) onTitleChange(generatedRecurringTitle);
  }, [
    generatedRecurringTitle,
    headerAction,
    onTitleChange,
    recurring,
    savedLink,
    title,
  ]);
  const bookingWindowExpanded =
    draft.bookingWindowExpanded ?? localBookingWindowExpanded;
  const defaultRecurringWindow = useRef(
    recurring && draft.maximumWindowDays === null,
  );
  useEffect(() => {
    if (!defaultRecurringWindow.current) return;
    defaultRecurringWindow.current = false;
    onChange({ maximumWindowDays: 30 });
  }, [onChange]);
  const maximumWindowChoices: readonly number[] = recurring
    ? maximumWindowOptions.recurring
    : maximumWindowOptions.one_off;
  const toggleBookingWindow = () => {
    const expanded = !bookingWindowExpanded;
    if (draft.bookingWindowExpanded === undefined) {
      setLocalBookingWindowExpanded(expanded);
    }
    onChange({ bookingWindowExpanded: expanded });
  };
  const oneOffStart = oneOffAvailabilityMarked ? draft.oneOffStart : "";
  const oneOffEnd = oneOffAvailabilityMarked ? draft.oneOffEnd : "";
  const oneOffStartDate = selectedOneOffDate ? oneOffDate : "2026-01-05";
  const oneOffStartValue = oneOffStart
    ? `${oneOffStartDate}T${oneOffStart}`
    : "";
  const oneOffEndValue = oneOffEnd ? `${oneOffStartDate}T${oneOffEnd}` : "";
  const oneOffStartSuggestionAnchor = `${oneOffStartDate}T${oneOffStart || "09:00"}`;
  const changeOneOffDate = (date: string) => {
    setOneOffDate(date);
    if (
      parseCalendarDate(date) &&
      !draft.oneOffDate &&
      oneOffAvailabilityMarked
    ) {
      onChange({
        oneOffDate: date,
        oneOffStart: oneOffTimeParts.current.start,
        oneOffEnd: oneOffTimeParts.current.end,
      });
    } else {
      onChange({ oneOffDate: date });
    }
  };
  const snippet = buildOneOffHoldsSnippet({
    date: draft.oneOffDate,
    start: oneOffStart,
    end: oneOffEnd,
    timeZone: draft.timeZone,
    durationMinutes,
    now: new Date(),
    locale: calendarPreferredLocale(),
    hourCycle,
    translate: t,
  });
  const availabilitySummary =
    oneOffStart && oneOffEnd
      ? snippet.text
      : t("calendarStudio.scheduling.noUpcomingAvailableTimes");
  const snippetParagraphRef = useRef<HTMLParagraphElement>(null);
  const [snippetExtraHeight, setSnippetExtraHeight] = useState(0);
  useLayoutEffect(() => {
    const element = snippetParagraphRef.current;
    if (!element) return;
    const measure = () => {
      setSnippetExtraHeight(
        Math.max(0, element.offsetHeight - SNIPPET_PARAGRAPH_ONE_LINE),
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [availabilitySummary]);
  const hasUsableAvailability = recurring
    ? invalidAvailabilityWeekdays(draft.weeklyAvailability).size === 0 &&
      draft.weeklyAvailability.some(({ startTime, endTime }) =>
        Boolean(startTime && endTime && startTime < endTime),
      )
    : Boolean(
        oneOffAvailabilityMarked &&
        selectedOneOffDate &&
        oneOffStart &&
        oneOffEnd &&
        oneOffStart < oneOffEnd,
      );
  const hasRequiredTitle = title === undefined || Boolean(title.trim());
  const hasInvalidText =
    invalidNotice ||
    (draft.expirationDateEnabled && invalidExpiration) ||
    (!recurring && (invalidStart || invalidEnd));
  const saveError =
    errorMessage ??
    (hasInvalidText ? t("calendarStudio.scheduling.fieldError") : null);

  const copyText = async (value: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopyStatus(successMessage);
    } catch {
      setCopyStatus(t("calendarStudio.scheduling.copyFailed"));
    }
  };

  const copyShortcutRef = useRef<(snippetChord: boolean) => boolean>(
    () => false,
  );
  copyShortcutRef.current = (snippetChord) => {
    if (!savedLink) return false;
    if (!snippetChord) {
      void copyText(
        savedLink,
        t("calendarStudio.scheduling.bookingLinkCopied"),
      );
      return true;
    }
    if (recurring || !hasUsableAvailability) return false;
    void copyText(
      snippet.text + "\n" + snippet.confirmation + " " + savedLink,
      t("calendarStudio.scheduling.snippetCopied"),
    );
    return true;
  };
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.shiftKey ||
        event.metaKey === event.ctrlKey ||
        (event.code !== "Period" && event.key !== ".")
      )
        return;
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest(
          'input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"]',
        )
      )
        return;
      if (copyShortcutRef.current(event.altKey)) event.preventDefault();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const descriptionLabel = t("calendarStudio.scheduling.description");
  const descriptionInput = (
    <Textarea
      aria-label={house ? undefined : descriptionLabel}
      className={house ? undefined : "scheduling-draft-description-input"}
      onChange={(event) => onChange({ description: event.currentTarget.value })}
      placeholder={t("calendarStudio.scheduling.descriptionPlaceholder")}
      rows={house ? 4 : 1}
      value={draft.description}
    />
  );

  return (
    <section
      aria-label={
        recurring
          ? t("calendarStudio.scheduling.recurringLink")
          : t("calendarStudio.scheduling.oneOffLink")
      }
      className="scheduling-availability-draft-pane"
      data-mode={draft.availabilityType}
      data-one-off-empty={
        !recurring && (!oneOffStart || !oneOffEnd) ? "true" : "false"
      }
      data-expiration-enabled={draft.expirationDateEnabled}
      style={
        {
          "--scheduling-snippet-extra": `${snippetExtraHeight}px`,
        } as CSSProperties
      }
    >
      <header className="scheduling-availability-draft-header">
        {house && recurring && !savedLink ? (
          <h2>{t("calendarStudio.scheduling.recurringLink")}</h2>
        ) : recurring ? (
          <div className="scheduling-availability-draft-header-value">
            <span>{t("calendarStudio.scheduling.recurringLink")}</span>
            <TooltipProvider delayDuration={0}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    tabIndex={savedLink ? -1 : 0}
                    role="group"
                    aria-label={t("calendarStudio.scheduling.copyBookingLink")}
                  >
                    <Button
                      aria-label={t("calendarStudio.scheduling.copyLink")}
                      className="scheduling-draft-icon-button"
                      disabled={!savedLink}
                      onClick={() => {
                        if (savedLink)
                          void copyText(
                            savedLink,
                            t("calendarStudio.scheduling.bookingLinkCopied"),
                          );
                      }}
                      size="icon-sm"
                      type="button"
                      variant="ghost"
                    >
                      <IconLink size={16} aria-hidden="true" />
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top">
                  {savedLink
                    ? t("calendarStudio.scheduling.copyLink")
                    : t("calendarStudio.scheduling.copyAvailableAfterCreate")}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        ) : (
          <h2>{t("calendarStudio.scheduling.oneOffLink")}</h2>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              aria-label={t("calendarStudio.scheduling.moreActions")}
              className="scheduling-draft-icon-button"
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <IconDots size={16} aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {savedLink ? (
              <DropdownMenuItem
                onSelect={() => {
                  if (savedLink)
                    void copyText(
                      savedLink,
                      t("calendarStudio.scheduling.bookingLinkCopied"),
                    );
                }}
              >
                {t("calendarStudio.scheduling.copySchedulingLink")}
              </DropdownMenuItem>
            ) : (
              <UnavailableCopyItem
                label={t("calendarStudio.scheduling.copySchedulingLink")}
                explanation={t(
                  "calendarStudio.scheduling.copyAvailableAfterCreate",
                )}
              />
            )}
            {!recurring ? (
              savedLink ? (
                <DropdownMenuItem
                  disabled={!hasUsableAvailability}
                  onSelect={() => {
                    if (savedLink && hasUsableAvailability) {
                      void copyText(
                        snippet.text +
                          "\n" +
                          snippet.confirmation +
                          " " +
                          savedLink,
                        t("calendarStudio.scheduling.snippetCopied"),
                      );
                    }
                  }}
                >
                  {t("calendarStudio.scheduling.copySnippet")}
                </DropdownMenuItem>
              ) : (
                <UnavailableCopyItem
                  label={t("calendarStudio.scheduling.copySnippet")}
                  explanation={t(
                    "calendarStudio.scheduling.copyAvailableAfterCreate",
                  )}
                />
              )
            ) : null}
            <DropdownMenuSeparator />
            {savedLink ? (
              <>
                <DropdownMenuItem
                  disabled={!onEditLink}
                  onSelect={() => onEditLink?.()}
                >
                  {t("calendarStudio.scheduling.editTitle")}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  disabled={!onDeleteLink}
                  onSelect={() => onDeleteLink?.()}
                >
                  {t("calendarStudio.scheduling.delete")}
                </DropdownMenuItem>
              </>
            ) : (
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onSelect={onCancel}
              >
                {t("calendarStudio.discard")}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        {(() => {
          const headerButton = (
            <Button
              className="scheduling-draft-create"
              data-action={headerAction}
              disabled={
                saving ||
                (headerAction === "create" &&
                  (!hasUsableAvailability ||
                    !hasRequiredTitle ||
                    hasInvalidText))
              }
              onClick={headerAction === "cancel" ? onCancel : onCreate}
              size="sm"
              type="button"
              variant={headerAction === "cancel" ? "outline" : "default"}
            >
              {headerAction === "cancel"
                ? t("calendarStudio.scheduling.cancel")
                : t("calendarStudio.scheduling.create")}
            </Button>
          );
          if (headerAction !== "create" || hasRequiredTitle)
            return headerButton;
          return (
            <TooltipProvider delayDuration={0}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    className="scheduling-draft-create-tooltip"
                    tabIndex={0}
                  >
                    {headerButton}
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  {t("calendarStudio.scheduling.titleRequired")}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          );
        })()}
        {closeAction}
      </header>
      {saveError ? (
        <div className="scheduling-draft-save-error" role="alert">
          {saveError}
        </div>
      ) : null}

      <div className="scheduling-availability-draft-content">
        {title !== undefined ? (
          <div className="scheduling-draft-title-control">
            <Input
              aria-label={t("calendarStudio.scheduling.schedulingTitle")}
              className="scheduling-draft-title-input"
              onChange={(event) => onTitleChange?.(event.currentTarget.value)}
              placeholder={t("calendarStudio.scheduling.titlePlaceholder")}
              readOnly={!onTitleChange}
              value={title}
            />
          </div>
        ) : null}
        {durationLabel !== undefined ? (
          <div className="scheduling-draft-duration-control">
            <IconClock size={12} aria-hidden="true" />
            {durationMinutes !== undefined && onDurationChange ? (
              <BookingWindowDurationInput
                allowEmpty={false}
                ariaLabel={t("calendarStudio.scheduling.duration")}
                defaultUnit="minutes"
                emptyValueLabel={durationLabel}
                formatValue={(minutes) =>
                  minutes === null
                    ? ""
                    : t("calendarStudio.durationMinutes", { minutes })
                }
                inputClassName="scheduling-draft-duration-input"
                isValid={(minutes) =>
                  minutes !== null &&
                  Number.isInteger(minutes) &&
                  minutes >= 5 &&
                  minutes <= 240
                }
                normalizeOnCommit
                onChange={(minutes) => {
                  if (minutes !== null) onDurationChange(minutes);
                }}
                placeholder={t("calendarStudio.scheduling.duration")}
                suggestions={house ? durationPresets : durationOptions}
                units={durationUnits}
                valueMinutes={durationMinutes}
                visualSuffix={durationLabel}
              />
            ) : (
              <span className="scheduling-draft-duration-caption">
                {durationLabel}
              </span>
            )}
          </div>
        ) : null}
        {linkPreview || (showCustomizeLink && onEditLink) ? (
          <div className="scheduling-draft-link-preview">
            <pre>
              {linkPreview ? (
                <a href={linkPreview.href}>{linkPreview.text}</a>
              ) : null}
              {showCustomizeLink ? (
                <Button
                  aria-label={t("calendarStudio.scheduling.customizeLink")}
                  className="scheduling-draft-customize-link"
                  disabled={!onEditLink}
                  onClick={onEditLink}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  {t("calendarStudio.scheduling.customizeLink")}
                  <IconExternalLink size={16} aria-hidden="true" />
                </Button>
              ) : null}
            </pre>
          </div>
        ) : null}

        <div className="scheduling-draft-expiration">
          <Switch
            aria-label={t("calendarStudio.scheduling.linkExpirationDate")}
            checked={draft.expirationDateEnabled}
            className={toggleClass}
            onCheckedChange={(expirationDateEnabled) => {
              const now = new Date();
              onChange({
                expirationDateEnabled,
                expirationDate: expirationDateEnabled
                  ? draft.expirationDate || localCalendarDate(now)
                  : "",
                expirationTime: expirationDateEnabled
                  ? draft.expirationTime || localCalendarTime(now)
                  : "",
              });
            }}
          />
          <span>{t("calendarStudio.scheduling.linkExpirationDate")}</span>
          <Button
            aria-label={t("calendarStudio.scheduling.linkExpirationHelp")}
            className="scheduling-draft-help-button"
            size="icon-sm"
            title={t("calendarStudio.scheduling.linkExpirationTooltip")}
            type="button"
            variant="ghost"
          >
            <IconHelpCircle size={12} aria-hidden="true" />
          </Button>
        </div>

        {draft.expirationDateEnabled && (
          <div className="scheduling-draft-expiration-fields">
            <Popover
              open={expirationDatePickerOpen}
              onOpenChange={(open) => {
                if (open)
                  setExpirationPickerMonth(defaultExpirationPickerMonth);
                setExpirationDatePickerOpen(open);
              }}
            >
              <PopoverTrigger asChild>
                <Input
                  aria-label={t("calendarStudio.scheduling.expirationDate")}
                  className="scheduling-draft-expiration-input"
                  readOnly
                  ref={expirationDateInputRef}
                  type="text"
                  value={formatCalendarDate(draft.expirationDate)}
                />
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="scheduling-draft-expiration-picker h-[237px] w-[230px] rounded-[10px] p-2"
                onOpenAutoFocus={(event) => event.preventDefault()}
                {...datePickerOverlay}
              >
                <Calendar
                  className={`${house ? "w-full p-0" : "h-full w-full p-0 scheduling-draft-expiration-calendar"}${
                    expirationPickerAtStartMonth
                      ? " scheduling-draft-expiration-calendar-at-start"
                      : ""
                  }`}
                  disabled={(date) =>
                    localCalendarDate(date) < earliestExpirationDate
                  }
                  fixedWeeks
                  mode="single"
                  month={displayedExpirationPickerMonth}
                  onMonthChange={(month) => {
                    if (
                      month.getFullYear() <
                        earliestExpirationMonth.getFullYear() ||
                      (month.getFullYear() ===
                        earliestExpirationMonth.getFullYear() &&
                        month.getMonth() < earliestExpirationMonth.getMonth())
                    ) {
                      return;
                    }
                    setExpirationPickerMonth(month);
                  }}
                  onSelect={(date) => {
                    if (!date) return;
                    onChange({ expirationDate: localCalendarDate(date) });
                    setExpirationDatePickerOpen(false);
                  }}
                  selected={selectedExpirationDate}
                  startMonth={firstExpirationPickerMonth}
                />
              </PopoverContent>
            </Popover>
            {house ? (
              <CalendarTimeCombobox
                ariaLabel={t("calendarStudio.scheduling.expiresAt")}
                className="scheduling-expiration-time"
                icon={null}
                hourCycle={hourCycle}
                includeEndOfDay
                slotMinutes={durationMinutes ?? 30}
                value={`${draft.expirationDate}T${draft.expirationTime || "23:59"}`}
                idleText={formatAvailabilityTime(
                  draft.expirationTime || "23:59",
                  hourCycle,
                )}
                invalid={invalidExpiration}
                onInvalidChange={setInvalidExpiration}
                onCommit={(next) =>
                  onChange({ expirationTime: next.slice(11, 16) })
                }
              />
            ) : (
              <Input
                aria-label={t("calendarStudio.scheduling.expiresAt")}
                className="scheduling-draft-expiration-input"
                data-time={draft.expirationTime ?? ""}
                disabled
                type="text"
                value={formatCalendarTime(draft.expirationTime ?? "")}
              />
            )}
            <div className="scheduling-draft-expiration-timezone">
              <Input
                aria-label={t("calendarStudio.scheduling.timeZone", {
                  timeZone: timeZone.label,
                })}
                className="scheduling-draft-expiration-timezone-input"
                disabled
                type="text"
                value={timeZone.name}
              />
              <span aria-hidden="true">{timeZone.offset}</span>
            </div>
          </div>
        )}

        {!recurring && (
          <div className="scheduling-draft-single-use">
            <Switch
              aria-label={t("calendarStudio.scheduling.singleUseLink")}
              checked={draft.singleUse}
              className={toggleClass}
              onCheckedChange={(singleUse) => onChange({ singleUse })}
            />
            <span>{t("calendarStudio.scheduling.singleUseLink")}</span>
            <Button
              aria-label={t("calendarStudio.scheduling.singleUseLinkHelp")}
              className="scheduling-draft-help-button"
              size="icon-sm"
              title={
                draft.singleUse
                  ? t("calendarStudio.scheduling.singleUseOnHelp")
                  : t("calendarStudio.scheduling.singleUseOffHelp")
              }
              type="button"
              variant="ghost"
            >
              <IconHelpCircle size={12} aria-hidden="true" />
            </Button>
          </div>
        )}

        {recurring ? (
          <div className="scheduling-draft-weekly">
            <div className="scheduling-draft-section-title">
              {t("calendarStudio.scheduling.times")}
            </div>
            <WeeklyAvailabilityEditor
              slotMinutes={house ? durationMinutes : undefined}
              hourCycle={hourCycle}
              labels={availabilityLabels}
              onChange={(weeklyAvailability) =>
                onChange({ weeklyAvailability })
              }
              value={draft.weeklyAvailability}
              weekdays={weekdays}
            />
          </div>
        ) : (
          <>
            <div className="scheduling-draft-snippet">
              <h3>{t("calendarStudio.scheduling.snippet")}</h3>
              <p ref={snippetParagraphRef}>{availabilitySummary}</p>
              <div className="scheduling-draft-timezone">
                <IconWorld aria-hidden="true" size={18} strokeWidth={1} />
                <CalendarTimeZoneCombobox
                  ariaLabel={t("calendarStudio.timeZone")}
                  onSelect={(next) => onChange({ timeZone: next })}
                  placeholder={t("calendarStudio.timeZone")}
                  removeLabel={t("calendarStudio.removeRecentTimeZone")}
                  removeAction={
                    house
                      ? t("calendarStudio.removeRecentTimeZoneAction")
                      : undefined
                  }
                  value={timeZone.id}
                />
              </div>
            </div>
            <div className="scheduling-draft-one-off-times">
              <h3>{t("calendarStudio.scheduling.times")}</h3>
              <div className="scheduling-draft-one-off-row">
                <label
                  className="scheduling-draft-date-control"
                  data-has-value={oneOffStart ? "true" : undefined}
                >
                  <IconClockHour9
                    size={18}
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>{t("calendarStudio.scheduling.start")}</span>
                  <CalendarTimeCombobox
                    ariaLabel={t("calendarStudio.scheduling.startTime")}
                    className="scheduling-draft-one-off-time"
                    slotMinutes={house ? durationMinutes : undefined}
                    hourCycle={hourCycle}
                    icon={null}
                    idleText={formatAvailabilityTime(oneOffStart, hourCycle)}
                    invalid={invalidStart}
                    onInvalidChange={setInvalidStart}
                    onCommit={(next) => {
                      const value = next.slice(11, 16);
                      oneOffTimeParts.current = {
                        start: value,
                        end: oneOffDate
                          ? oneOffEnd
                          : oneOffTimeParts.current.end,
                      };
                      if (!oneOffAvailabilityMarked) {
                        setOneOffAvailabilityMarked(true);
                        onChange({
                          oneOffDate,
                          oneOffStart: value,
                          oneOffEnd: "",
                        });
                      } else {
                        onChange({ oneOffStart: value });
                      }
                    }}
                    suggestionAnchor={oneOffStartSuggestionAnchor}
                    value={oneOffStartValue}
                  />
                </label>
                <label
                  className="scheduling-draft-date-control"
                  data-has-value={oneOffEnd ? "true" : undefined}
                >
                  <IconArrowRight
                    size={16}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>{t("calendarStudio.scheduling.end")}</span>
                  <CalendarTimeCombobox
                    ariaLabel={t("calendarStudio.scheduling.endTime")}
                    className="scheduling-draft-one-off-time"
                    slotMinutes={house ? durationMinutes : undefined}
                    hourCycle={hourCycle}
                    icon={null}
                    idleText={formatAvailabilityTime(oneOffEnd, hourCycle)}
                    invalid={invalidEnd}
                    onInvalidChange={setInvalidEnd}
                    onCommit={(next) => {
                      const value = next.slice(11, 16);
                      oneOffTimeParts.current = {
                        start: oneOffDate
                          ? oneOffStart
                          : oneOffTimeParts.current.start,
                        end: value,
                      };
                      if (!oneOffAvailabilityMarked) {
                        setOneOffAvailabilityMarked(true);
                        onChange({
                          oneOffDate,
                          oneOffStart: "",
                          oneOffEnd: value,
                        });
                      } else {
                        onChange({ oneOffEnd: value });
                      }
                    }}
                    preferSameDayEnd={Boolean(oneOffStart)}
                    slotStart={oneOffStartValue}
                    relativeTo={oneOffStartSuggestionAnchor}
                    suggestionAnchor={oneOffStartSuggestionAnchor}
                    value={oneOffEndValue}
                  />
                </label>
              </div>
              <div className="scheduling-draft-day-control">
                <Popover
                  open={oneOffDatePickerOpen}
                  onOpenChange={(open) => {
                    if (open)
                      setOneOffPickerMonth(selectedOneOffDate ?? new Date());
                    setOneOffDatePickerOpen(open);
                  }}
                >
                  <PopoverTrigger asChild>
                    <Input
                      aria-label={t("calendarStudio.scheduling.day")}
                      aria-invalid={Boolean(oneOffDate && !selectedOneOffDate)}
                      className="scheduling-draft-one-off-date-input"
                      onChange={(event) => {
                        changeOneOffDate(event.currentTarget.value);
                      }}
                      type="text"
                      value={oneOffDate}
                    />
                  </PopoverTrigger>
                  <PopoverContent
                    align="start"
                    className="scheduling-draft-one-off-date-picker h-[237px] w-[230px] rounded-[10px] p-2"
                    onOpenAutoFocus={(event) => event.preventDefault()}
                    {...datePickerOverlay}
                  >
                    <Calendar
                      className="h-full w-full p-0 scheduling-draft-one-off-date-calendar"
                      fixedWeeks
                      mode="single"
                      month={displayedOneOffPickerMonth}
                      onMonthChange={setOneOffPickerMonth}
                      onSelect={(date) => {
                        if (!date) return;
                        changeOneOffDate(localCalendarDate(date));
                        setOneOffDatePickerOpen(false);
                      }}
                      selected={selectedOneOffDate}
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          </>
        )}

        <section className="scheduling-draft-location">
          <div className="scheduling-draft-section-heading">
            <h3>{t("calendarStudio.scheduling.location")}</h3>
            <Button
              aria-label={t("calendarStudio.scheduling.locationHelp")}
              className="scheduling-draft-icon-button"
              size="icon-sm"
              title={t("calendarStudio.scheduling.locationTooltip")}
              type="button"
              variant="ghost"
            >
              <IconHelpCircle
                className="scheduling-draft-location-help-icon"
                size={12}
                aria-hidden="true"
              />
            </Button>
          </div>
          <div className="scheduling-draft-location-row scheduling-draft-location-meeting">
            <IconVideo
              className="scheduling-draft-video-icon"
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span className="scheduling-draft-location-value">
              {t("calendarStudio.settings.navigation.conferencing")}
            </span>
          </div>
          <label className="scheduling-draft-location-row scheduling-draft-location-input">
            <IconMapPin
              className="scheduling-draft-location-pin"
              size={16}
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <Input
              aria-label={t("calendarStudio.scheduling.location")}
              onChange={(event) =>
                onChange({ location: event.currentTarget.value })
              }
              placeholder={t("calendarStudio.scheduling.location")}
              value={draft.location}
            />
          </label>
          <div className="scheduling-draft-phone-call">
            <Switch
              aria-label={t("calendarStudio.scheduling.phoneCall")}
              checked={draft.phoneCall}
              className={toggleClass}
              onCheckedChange={(phoneCall) => onChange({ phoneCall })}
            />
            <span>{t("calendarStudio.scheduling.phoneCall")}</span>
            {!draft.providerDestination ? (
              <>
                <Switch
                  aria-label={t("calendarStudio.scheduling.avoidConflicts")}
                  checked={draft.avoidConflicts ?? true}
                  className={`${toggleClass} scheduling-draft-avoid-conflicts-toggle`}
                  onCheckedChange={(avoidConflicts) =>
                    onChange({ avoidConflicts })
                  }
                />
                <span className="scheduling-draft-avoid-conflicts-label">
                  {t("calendarStudio.scheduling.avoidConflicts")}
                </span>
                <Button
                  aria-label={t("calendarStudio.scheduling.avoidConflictsHelp")}
                  className="scheduling-draft-help-button"
                  size="icon-sm"
                  title={
                    draft.avoidConflicts
                      ? t("calendarStudio.scheduling.avoidConflictsOnHelp")
                      : t("calendarStudio.scheduling.avoidConflictsOffHelp")
                  }
                  type="button"
                  variant="ghost"
                >
                  <IconHelpCircle size={12} aria-hidden="true" />
                </Button>
              </>
            ) : null}
          </div>
        </section>

        <section className="scheduling-draft-booking-window">
          <Button
            aria-controls={bookingWindowFieldsId}
            aria-expanded={bookingWindowExpanded}
            className="scheduling-draft-booking-window-toggle"
            onClick={toggleBookingWindow}
            type="button"
            variant="ghost"
          >
            <span>{t("calendarStudio.scheduling.bookingWindow")}</span>
            {house ? <IconChevronDown size={14} aria-hidden="true" /> : null}
          </Button>
          <div
            className="scheduling-draft-booking-window-fields"
            hidden={!bookingWindowExpanded}
            id={bookingWindowFieldsId}
          >
            <div className="scheduling-draft-window-field">
              <IconArrowBarRight
                size={18}
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <BookingWindowDurationInput
                ariaLabel={t("calendarStudio.scheduling.minimumNotice")}
                clearLabel={t("calendarStudio.scheduling.clearMinimumNotice")}
                defaultUnit="minutes"
                emptyValueLabel={t("calendarStudio.scheduling.noMinimumNotice")}
                invalid={invalidNotice}
                onInvalidChange={setInvalidNotice}
                formatValue={(minutes) => {
                  if (minutes === null) {
                    return t("calendarStudio.scheduling.noMinimumNotice");
                  }
                  const option = minimumNoticeOptions.find(
                    (candidate) => candidate.minutes === minutes,
                  );
                  if (option) return t(option.labelKey);
                  return formatDuration(minutes, t);
                }}
                onChange={(minimumNoticeMinutes) =>
                  onChange({ minimumNoticeMinutes })
                }
                placeholder={t("calendarStudio.scheduling.minimumNotice")}
                visualSuffix={t("calendarStudio.scheduling.minimumNotice")}
                suggestions={minimumNoticeOptions.map(
                  (option) => option.minutes,
                )}
                units={minimumNoticeUnits}
                valueMinutes={draft.minimumNoticeMinutes}
              />
            </div>
            <div className="scheduling-draft-window-field">
              <span
                aria-hidden="true"
                className="scheduling-draft-window-glyph"
              >
                <IconArrowRight size={18} strokeWidth={1.5} />
              </span>
              <BookingWindowDurationInput
                ariaLabel={maximumWindowLabel}
                clearLabel={t("calendarStudio.scheduling.clearMaximumWindow")}
                defaultUnit="days"
                emptyValueLabel={t("calendarStudio.scheduling.noMaximumWindow")}
                formatValue={(minutes) => {
                  if (minutes === null) {
                    return maximumWindowPlaceholder
                      ? ""
                      : t("calendarStudio.scheduling.noMaximumWindow");
                  }
                  return formatDuration(minutes, t);
                }}
                onChange={(minutes) =>
                  onChange({
                    maximumWindowDays: minutes === null ? null : minutes / 1440,
                  })
                }
                placeholder={maximumWindowPlaceholderText ?? maximumWindowLabel}
                suggestions={maximumWindowChoices.map((days) => days * 1440)}
                units={maximumWindowUnits}
                visualSuffix={maximumWindowLabel}
                valueMinutes={
                  draft.maximumWindowDays === null
                    ? null
                    : draft.maximumWindowDays * 1440
                }
              />
            </div>
          </div>
        </section>

        <section className="scheduling-draft-description">
          {house ? (
            <Field>
              <FieldLabel className="scheduling-draft-section-title">
                {descriptionLabel}
              </FieldLabel>
              {descriptionInput}
            </Field>
          ) : (
            descriptionInput
          )}
        </section>
      </div>
      {calendars.some((choice) => choice.provider === "google_calendar") ? (
        <SchedulingProviderCalendarFields
          calendars={calendars}
          value={draft.providerDestination}
          preferences={conflictPreferences}
          locked={destinationLocked}
          onChange={(destination) =>
            onChange({
              providerDestination: destination,
              avoidConflicts: destination.conflictCalendarIds.length > 0,
            })
          }
        />
      ) : calendar ? (
        <button
          aria-label={calendar.name}
          className="scheduling-draft-calendar-summary"
          disabled
          title={`${t("calendarStudio.calendars")}: ${calendar.name}`}
          type="button"
        >
          <span
            aria-hidden="true"
            className="calendar-event-editor-calendar-swatch"
            data-color={calendar.color}
            data-color-value={calendarColorValue ? "true" : undefined}
            style={calendarSwatchStyle}
          />
          <span>{calendar.name}</span>
        </button>
      ) : null}
      <div aria-live="polite" className="sr-only" role="status">
        {copyStatus}
      </div>
    </section>
  );
}

function localCalendarDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function localCalendarTime(date: Date) {
  const hour = String(date.getHours()).padStart(2, "0");
  const minute = String(date.getMinutes()).padStart(2, "0");
  return `${hour}:${minute}`;
}

function parseCalendarDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
    ? date
    : undefined;
}

function formatCalendarDate(value: string) {
  const date = parseCalendarDate(value);
  if (!date) return value;

  return cachedDateTimeFormat(calendarPreferredLocale(), {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function formatCalendarTime(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return value;

  const [, hour, minute] = match;
  const date = new Date(2000, 0, 1, Number(hour), Number(minute));
  return cachedDateTimeFormat(calendarPreferredLocale(), {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatTimeZone(value?: string) {
  const timeZone =
    value || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  if (timeZone === "UTC" || timeZone === "Etc/UTC") {
    return {
      id: "UTC",
      offset: "GMT+0",
      name: "UTC",
      label: "GMT+0 UTC",
      isUtc: true,
    };
  }

  const offset = cachedDateTimeFormat(OFFSET_LABEL_LOCALE, {
    timeZone,
    timeZoneName: "shortOffset",
  })
    .formatToParts(new Date())
    .find((part) => part.type === "timeZoneName")?.value;
  const name = timeZone.split("/").pop()?.replace(/_/g, " ") || timeZone;
  const offsetLabel = offset?.startsWith("GMT") ? offset : "GMT";

  return {
    id: timeZone,
    offset: offsetLabel,
    name,
    label: `${offsetLabel} ${name}`,
    isUtc: false,
  };
}
