import { AccountNavigationSeparator } from "@agent-native/toolkit/app/house/account-navigation";

import "./CalendarToolbar.css";
import { useT } from "@agent-native/core/client/i18n";
import {
  Button as DSButton,
  IconButton as DSIconButton,
} from "@/components/ui/base-ui/button";
import { Kbd } from "@/components/ui/kbd";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  calendarWeekendSettingsPatch,
  type CalendarViewSettings,
  type CalendarWeekStartsOn,
} from "@shared/calendar-view-settings";
import {
  IconAlertTriangle,
  IconArrowBackUp,
  IconArrowsUpDown,
  IconBrandGoogle,
  IconCheck,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconCloudOff,
  IconCloudUpload,
  IconEdit,
  IconListDetails,
  IconLoader2,
  IconMenu2,
  IconMessageCircle,
  IconSearch,
} from "@tabler/icons-react";
import {
  forwardRef,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentPropsWithoutRef,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";

import { MiniMonth, shiftMonth } from "@/components/CalendarMiniMonth";
import { CalendarUpdateRequiredBanner } from "@/components/calendars/CalendarRemoteConfig";
import { preloadCalendarAgentPanel } from "@/components/calendars/LazyCalendarAgentPanel";
import { useFormDialog } from "@/components/house/dialogs";
import { Button as ProviderButton } from "@/components/house/forms";
import { useHousePart, useIsHouseSkin } from "@/components/house/kit";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { calendarMaintenanceStore } from "@/lib/api-maintenance";
import { cachedDateTimeFormat } from "@/lib/cached-intl";
import {
  formatCalendarDateQuerySuggestion,
  parseCalendarDateQuery,
} from "@/lib/calendar-date-query";
import {
  calendarDayCountViewMode,
  parseDateKey,
  toCalendarStandardViewMode,
  visibleDays,
  type CalendarDayCount,
  type CalendarViewMode,
  calendarPreferredLocale,
} from "@/lib/calendar-dates";
import {
  googleConnectFailureCopy,
  type GoogleConnectUnavailable,
} from "@/lib/calendar-google-connect";
import {
  calendarShortcutKeyCaps,
  calendarShortcutMenuLabel,
} from "@/lib/calendar-keyboard-shortcuts";
import {
  isCalendarMobilePortraitViewport,
  isCalendarPhoneViewport,
  isCalendarWideTouchPaneViewport,
  subscribeCalendarViewport,
} from "@/lib/calendar-phone-viewport";
import { calendarSaveIndicatorStore } from "@/lib/calendar-save-indicator";

import {
  CalendarAccountMenu,
  calendarShortcutLabel,
} from "./CalendarAccountMenu";
import { houseToolbarMenu, defaultToolbarMenu } from "./CalendarToolbarMenu";

function subscribePhoneWidth(onChange: () => void) {
  return subscribeCalendarViewport(onChange);
}

function subscribeOnlineStatus(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export function CalendarSaveIndicator() {
  const showing = useSyncExternalStore(
    calendarSaveIndicatorStore.subscribe,
    calendarSaveIndicatorStore.isShowing,
    () => false,
  );
  if (!showing) return null;
  return (
    <div className="calendar-save-indicator" role="status">
      <IconCloudUpload aria-hidden="true" size={20} />
    </div>
  );
}

function CalendarOfflinePill() {
  const t = useT();
  const offline = useSyncExternalStore(
    subscribeOnlineStatus,
    () => !navigator.onLine,
    () => false,
  );
  if (!offline) return null;
  return (
    <div className="calendar-offline-pill" role="status">
      <IconCloudOff aria-hidden="true" size={16} />
      <span>{t("calendarStudio.offline")}</span>
    </div>
  );
}

export function CalendarMaintenanceBanner() {
  const t = useT();
  const maintenance = useSyncExternalStore(
    calendarMaintenanceStore.subscribe,
    calendarMaintenanceStore.isMaintenance,
    () => false,
  );
  if (!maintenance) return null;
  return (
    <div
      aria-live="assertive"
      className="calendar-maintenance-banner"
      role="alert"
    >
      <IconAlertTriangle aria-hidden="true" size={16} />
      <p className="calendar-maintenance-banner-text">
        <strong className="calendar-maintenance-banner-title">
          {t("calendarStudio.maintenanceTitle")}
        </strong>
        <span>{t("calendarStudio.maintenanceMessage")}</span>
      </p>
    </div>
  );
}

type CalendarToolbarAdapterProps = Omit<
  ComponentPropsWithoutRef<"button">,
  "color"
> & {
  isHouse: boolean;
};

const CalendarToolbarIconButton = forwardRef<
  HTMLButtonElement,
  CalendarToolbarAdapterProps & {
    icon: ReactNode;
    referenceIcon?: ReactNode;
  }
>(function CalendarToolbarIconButton(
  { isHouse, icon, referenceIcon, className, ...props },
  ref,
) {
  if (isHouse) {
    return (
      <DSIconButton
        ref={ref}
        className={className}
        color="gray"
        size="md"
        type="button"
        variant="ghost"
        {...props}
      >
        {icon}
      </DSIconButton>
    );
  }
  return (
    <Button
      ref={ref}
      className={className}
      type="button"
      variant="ghost"
      size="icon-sm"
      {...props}
    >
      {referenceIcon ?? icon}
    </Button>
  );
});

const CalendarToolbarActionButton = forwardRef<
  HTMLButtonElement,
  CalendarToolbarAdapterProps
>(function CalendarToolbarActionButton(
  { isHouse, className, children, ...props },
  ref,
) {
  if (isHouse) {
    return (
      <DSButton
        highContrast
        ref={ref}
        className={className}
        color="gray"
        size="md"
        type="button"
        variant="surface"
        {...props}
      >
        {children}
      </DSButton>
    );
  }
  return (
    <Button
      ref={ref}
      className={className}
      type="button"
      variant="outline"
      size="sm"
      {...props}
    >
      {children}
    </Button>
  );
});

export function CalendarToolbar({
  profileName,
  profileEmail,
  profileImageUrl,
  connectedAccounts,
  referenceTheme,
  leftRailHidden,
  onOpenProfileSettings,
  onOpenCommandMenu,
  focusBlocksControl,
  onOpenAgent,
  onOpenSettings,
  onOpenCalendarList,
  onOpenShortcutHelp,
  onOpenPrint,
  onOpenTimeInsights,
  onPrefetchSettings,
  onOpenCalendarAccounts,
  onAddCalendarAccount,
  title,
  yearOverviewOpen = false,
  onOpenYearOverview,
  onOpenTasks,
  onCreateTask,
  eventsLoading = false,
  connectDialogOpen = false,
  customViewChip,
  weekNumber,
  mode,
  dayCount,
  date,
  todayDateKey,
  todayHour,
  locale,
  datePickerOpen,
  canCreate,
  compactSchedule,
  viewSettings,
  onPrevious,
  onNext,
  onToday,
  onViewChange,
  onOpenOtherDayCounts,
  onDatePickerOpenChange,
  onDateSelect,
  onNewEvent,
  onCreateAppointment,
  onOpenSearch,
  onOpenCompactSupport,
  onViewSettingsChange,
  onOpenViewSettings,
}: {
  profileName: string;
  profileEmail: string;
  profileImageUrl: string | null;
  connectedAccounts?: readonly { id: string; label: string }[] | undefined;
  referenceTheme: boolean;
  onOpenProfileSettings: () => void;
  onOpenCommandMenu: () => void;
  focusBlocksControl?: React.ReactNode;
  onOpenAgent?: (() => void) | undefined;
  onOpenSettings: () => void;
  onOpenCalendarList?: (() => void) | undefined;
  onOpenShortcutHelp?: (() => void) | undefined;
  onOpenPrint?: ((trigger: "account" | "view") => void) | undefined;
  onOpenTimeInsights?: (() => void) | undefined;
  onPrefetchSettings?: (() => void) | undefined;
  onOpenCalendarAccounts: () => void;
  onAddCalendarAccount?: (() => void) | undefined;
  title: string;
  yearOverviewOpen?: boolean;
  onOpenYearOverview?: (() => void) | undefined;
  onOpenTasks?: (() => void) | undefined;
  onCreateTask?: (() => void) | undefined;
  eventsLoading?: boolean;
  connectDialogOpen?: boolean;
  customViewChip?: React.ReactNode;
  weekNumber?: number | null;
  mode: CalendarViewMode;
  dayCount: CalendarDayCount | null;
  date: string;
  todayDateKey: string;
  /** Wall-clock hour in `todayDateKey`'s time zone; drives the shared
 * grammar's early-morning cutoff. Defaults to 0 when omitted. */
  todayHour?: number;
  locale: string;
  datePickerOpen: boolean;
  canCreate: boolean;
  leftRailHidden: boolean;
  compactSchedule?: { open: boolean; onToggle: () => void } | undefined;
  viewSettings: CalendarViewSettings;
  onPrevious: (alternate?: boolean) => void;
  onNext: (alternate?: boolean) => void;
  onToday: (alternate?: boolean) => void;
  onViewChange: (view: CalendarViewMode) => void;
  onOpenOtherDayCounts: () => void;
  onDatePickerOpenChange: (open: boolean) => void;
  onDateSelect: (date: Date) => void;
  onNewEvent: () => void;
  onCreateAppointment?: (() => void) | undefined;
  onOpenSearch: () => void;
  onOpenCompactSupport?: (() => void) | undefined;
  onViewSettingsChange: (patch: Partial<CalendarViewSettings>) => void;
  onOpenViewSettings: () => void;
}) {
  const warmAgentPanel = () => {
    void preloadCalendarAgentPanel().catch(() => undefined);
  };
  const t = useT();
  const titleAnchorRef = useRef<HTMLHeadingElement>(null);
  const isHouse = useIsHouseSkin();
  const houseTopbar = useHousePart("shell.topbar");
  const houseToolbar = useHousePart("shell.toolbar");
  const phone = useSyncExternalStore(
    subscribePhoneWidth,
    isCalendarPhoneViewport,
    () => false,
  );
  const mobilePortrait = useSyncExternalStore(
    subscribeCalendarViewport,
    isCalendarMobilePortraitViewport,
    () => false,
  );
  const wideTouchPane = useSyncExternalStore(
    subscribeCalendarViewport,
    isCalendarWideTouchPaneViewport,
    () => false,
  );
  const mobileTitle = (() => {
    if (!mobilePortrait) return title;
    const activeDate = parseDateKey(date);
    const todayDate = parseDateKey(todayDateKey);
    if (
      activeDate &&
      todayDate &&
      activeDate.getFullYear() === todayDate.getFullYear()
    ) {
      return cachedDateTimeFormat(locale, { month: "long" }).format(activeDate);
    }
    return title;
  })();
  const canOpenMobileMonth = !yearOverviewOpen && (phone || mobilePortrait);
  const [phoneMonthOpen, setPhoneMonthOpen] = useState(false);
  const [phoneMonthDate, setPhoneMonthDate] = useState(
    () => new Date(`${date}T12:00:00`),
  );
  useEffect(() => {
    setPhoneMonthDate(new Date(`${date}T12:00:00`));
  }, [date]);
  useEffect(() => {
    if (!canOpenMobileMonth) setPhoneMonthOpen(false);
  }, [canOpenMobileMonth]);
  const viewMenuKey = `${mode}:${date}:${dayCount}`;
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  useEffect(() => {
    setViewMenuOpen(false);
  }, [viewMenuKey]);
  useEffect(() => {
    setViewMenuOpen(false);
  }, [connectDialogOpen]);
  const viewMenuVisible = viewMenuOpen && !connectDialogOpen;
  const handleViewMenuOpenChange = (open: boolean) => {
    setViewMenuOpen(open);
  };
  const parsedDayDate = mode === "day" ? parseDateKey(date) : null;
  const dayTitleDate = parsedDayDate
    ? (visibleDays(
        "day",
        parsedDayDate,
        viewSettings.weekStartsOn,
        false,
        viewSettings.showWeekends,
        viewSettings.hiddenWeekdays,
      )[0] ?? parsedDayDate)
    : null;
  const dayChrome = referenceTheme && mode === "day";
  const alternateHeld = useAlternateKeyHeld();
  const todayAligns =
    (viewSettings.todayAction === "align-today") !== alternateHeld;
  const profileMenuAvailable = Boolean(
    profileName || profileEmail || profileImageUrl,
  );
  const selectedStandardView =
    dayCount === 1
      ? "day"
      : dayCount === (viewSettings.showWeekends ? 7 : 5)
        ? "week"
        : dayCount === null
          ? toCalendarStandardViewMode(mode)
          : null;
  const viewLabel = yearOverviewOpen
    ? t("calendarStudio.yearView")
    : selectedStandardView
      ? t(`calendarStudio.${selectedStandardView}`)
      : t("calendarStudio.dayCountView", { count: dayCount });
  const showMobileWeekToolbar =
    !isHouse && referenceTheme && mobilePortrait && mode !== "month";
  const showMobileMonthToolbar = !isHouse && referenceTheme && mode === "month";
  const mobileViewTrigger =
    (showMobileWeekToolbar || showMobileMonthToolbar) &&
    phone &&
    !wideTouchPane;
  const showMobileTitleActions =
    showMobileWeekToolbar ||
    (!isHouse &&
      referenceTheme &&
      (wideTouchPane || phone) &&
      mode === "month");
  const scheduleButton =
    compactSchedule && !referenceTheme ? (
      <CalendarToolbarIconButton
        isHouse={isHouse}
        className="calendar-icon-button calendar-agenda-toggle"
        aria-label={t("calendarStudio.scheduleView")}
        aria-pressed={compactSchedule.open}
        aria-controls={
          compactSchedule.open ? "calendar-compact-schedule" : undefined
        }
        onClick={compactSchedule.onToggle}
        icon={<IconListDetails size={20} aria-hidden="true" />}
      />
    ) : null;
  const todayButton = (
    <Tooltip>
      <TooltipTrigger asChild>
        <CalendarToolbarActionButton
          isHouse={isHouse}
          className="calendar-toolbar-button"
          aria-label={
            phone || showMobileTitleActions
              ? t("calendarStudio.today")
              : undefined
          }
          onClick={(event) => onToday(event.altKey)}
        >
          {phone || showMobileTitleActions ? (
            <span className="calendar-toolbar-today-badge" aria-hidden="true">
              {parseDateKey(todayDateKey)?.getDate()}
            </span>
          ) : (
            <span className="calendar-toolbar-button-label">
              {t("calendarStudio.today")}
            </span>
          )}
        </CalendarToolbarActionButton>
      </TooltipTrigger>
      <TooltipContent className="calendar-toolbar-tooltip">
        <span>
          {t(
            todayAligns
              ? mode === "month"
                ? "calendarStudio.alignTodayTop"
                : "calendarStudio.alignTodayLeft"
              : "calendarStudio.goToToday",
          )}
        </span>
        <ToolbarKeys keys={alternateHeld ? ["⌥", "T"] : ["T"]} />
      </TooltipContent>
    </Tooltip>
  );
  const desktopHouse = isHouse && !phone;
  const Menu = isHouse ? houseToolbarMenu : defaultToolbarMenu;
  const viewMenu = (
    <Menu.Root open={viewMenuVisible} onOpenChange={handleViewMenuOpenChange}>
      <Menu.Trigger>
        {isHouse ? (
          <DSButton
            highContrast
            className="calendar-view-trigger"
            color="gray"
            size="md"
            type="button"
            variant="surface"
            aria-label={t("calendarStudio.calendarView")}
          >
            <span className="calendar-view-trigger-label">{viewLabel}</span>
            <IconChevronDown size={14} aria-hidden="true" />
          </DSButton>
        ) : (
          <Button
            className="calendar-view-trigger"
            variant="outline"
            size="sm"
            aria-label={t("calendarStudio.calendarView")}
          >
            {mobileViewTrigger ? (
              <>
                <IconMenu2 size={20} aria-hidden="true" />
                <span className="sr-only">{viewLabel}</span>
              </>
            ) : (
              <>
                <span className="calendar-view-trigger-label">{viewLabel}</span>
                <IconChevronDown size={14} />
              </>
            )}
          </Button>
        )}
      </Menu.Trigger>
      <Menu.Popup
        align="start"
        sideOffset={8}
        className="calendar-view-menu-content"
        data-calendar-view-mode={mode}
      >
        {onCreateAppointment ? (
          <>
            <Menu.Item onSelect={onCreateAppointment}>
              {t("calendarStudio.appointmentSchedule")}
            </Menu.Item>
            <Menu.Separator />
          </>
        ) : null}
        <Menu.RadioGroup
          value={
            yearOverviewOpen
              ? "year"
              : phone && mode === "days-3"
                ? mode
                : selectedStandardView
          }
        >
          {(phone
            ? ([
                ["day", null],
                ["days-3", null],
                ["week", null],
                ["month", null],
              ] as const)
            : ([
                ["day", "dayViewShortcutHint"],
                ["week", "weekViewShortcutHint"],
                ["month", "monthViewShortcutHint"],
              ] as const)
          ).map(([view, shortcut]) => {
            const selected =
              !yearOverviewOpen &&
              (view === "days-3"
                ? mode === view
                : selectedStandardView === view);
            return (
              <Menu.Radio
                key={view}
                value={view}
                checked={selected}
                onSelect={() => onViewChange(view)}
                trailing={
                  shortcut ? (
                    <Menu.Shortcut className="calendar-view-menu-shortcut">
                      {t(`calendarStudio.${shortcut}`)}
                    </Menu.Shortcut>
                  ) : null
                }
              >
                <span className="min-w-0 flex-1">
                  {view === "days-3"
                    ? t("calendarStudio.dayCountView", { count: 3 })
                    : t(`calendarStudio.${view}`)}
                </span>
              </Menu.Radio>
            );
          })}
          {onOpenYearOverview ? (
            <Menu.Radio
              value="year"
              checked={yearOverviewOpen}
              onSelect={onOpenYearOverview}
            >
              <span className="min-w-0 flex-1">
                {t("calendarStudio.yearView")}
              </span>
            </Menu.Radio>
          ) : null}
        </Menu.RadioGroup>
        <Menu.Item onSelect={onOpenOtherDayCounts}>
          {t("calendarStudio.customRange")}
        </Menu.Item>
        {referenceTheme && compactSchedule ? (
          <Menu.Checkbox
            checked={compactSchedule.open}
            onCheckedChange={compactSchedule.onToggle}
          >
            {t("calendarStudio.scheduleView")}
          </Menu.Checkbox>
        ) : null}
        {onOpenTasks && onCreateTask ? (
          <>
            <Menu.Separator />
            <Menu.Item onSelect={onOpenTasks}>
              {t("calendarTasks.title")}
            </Menu.Item>
            <Menu.Item onSelect={onCreateTask}>
              {t("calendarTasks.newTask")}
            </Menu.Item>
          </>
        ) : null}
        {phone ? (
          <>
            <Menu.Separator />
            {onOpenCalendarList ? (
              <Menu.Item onSelect={onOpenCalendarList}>
                {t("calendarStudio.myCalendars")}
              </Menu.Item>
            ) : null}
            <Menu.Item onSelect={onOpenSettings}>
              {t("calendarStudio.settingsMenu")}
            </Menu.Item>
            {onOpenShortcutHelp ? (
              <Menu.Item onSelect={onOpenShortcutHelp}>
                {t("calendarStudio.keyboardShortcuts")}
              </Menu.Item>
            ) : null}
          </>
        ) : null}
        {(phone || mobilePortrait || wideTouchPane) && onOpenPrint ? (
          <>
            <Menu.Separator />
            <Menu.Item onSelect={() => onOpenPrint("view")}>
              {t("calendarStudio.print")}
            </Menu.Item>
          </>
        ) : null}
        {!phone ? (
          <>
            <Menu.Separator />
            <Menu.Group>
              <Menu.Sub>
                <Menu.SubTrigger>
                  {!desktopHouse && (
                    <span className="size-4 shrink-0" aria-hidden="true" />
                  )}
                  <span className="min-w-0 flex-1">
                    {t("calendarStudio.numberOfDays")}
                  </span>
                </Menu.SubTrigger>
                <Menu.SubPopup>
                  <Menu.Group>
                    {([2, 3, 4, 5, 6, 7, 8, 9] as CalendarDayCount[]).map(
                      (count) => (
                        <Menu.Item
                          trailing={<Menu.Shortcut>{count}</Menu.Shortcut>}
                          leading={
                            <span
                              className={
                                desktopHouse
                                  ? undefined
                                  : "flex size-4 shrink-0 items-center justify-center"
                              }
                              aria-hidden="true"
                            >
                              {dayCount === count && !selectedStandardView ? (
                                <IconCheck size={16} />
                              ) : null}
                            </span>
                          }
                          key={count}
                          onSelect={() =>
                            onViewChange(calendarDayCountViewMode(count))
                          }
                        >
                          <span className="min-w-0 flex-1">
                            {t("calendarStudio.dayCountView", { count })}
                          </span>
                        </Menu.Item>
                      ),
                    )}
                  </Menu.Group>
                  <Menu.Separator />
                  <Menu.Group>
                    <Menu.Item
                      leading={
                        <span
                          className={
                            desktopHouse
                              ? undefined
                              : "flex size-4 shrink-0 items-center justify-center"
                          }
                          aria-hidden="true"
                        >
                          {dayCount !== null && dayCount > 9 ? (
                            <IconCheck size={16} />
                          ) : null}
                        </span>
                      }
                      onSelect={onOpenOtherDayCounts}
                    >
                      {t("calendarStudio.otherDayCounts")}
                    </Menu.Item>
                  </Menu.Group>
                </Menu.SubPopup>
              </Menu.Sub>
            </Menu.Group>
            <Menu.Separator />
            <Menu.Group>
              <Menu.Sub>
                <Menu.SubTrigger>
                  {!desktopHouse && (
                    <span className="size-4 shrink-0" aria-hidden="true" />
                  )}
                  <span className="min-w-0 flex-1">
                    {t("calendarStudio.viewSettings")}
                  </span>
                </Menu.SubTrigger>
                <Menu.SubPopup>
                  <Menu.Checkbox
                    trailing={
                      <Menu.Shortcut>
                        {calendarShortcutMenuLabel("E", true)}
                      </Menu.Shortcut>
                    }
                    checked={viewSettings.showWeekends}
                    onCheckedChange={(checked) =>
                      onViewSettingsChange(
                        calendarWeekendSettingsPatch(
                          viewSettings,
                          checked === true,
                        ),
                      )
                    }
                  >
                    {t("calendarStudio.weekends")}
                  </Menu.Checkbox>
                  <Menu.Checkbox
                    trailing={
                      <Menu.Shortcut>
                        {calendarShortcutMenuLabel("D", true)}
                      </Menu.Shortcut>
                    }
                    checked={viewSettings.showDeclinedEvents}
                    onCheckedChange={(checked) =>
                      onViewSettingsChange({
                        showDeclinedEvents: checked === true,
                      })
                    }
                  >
                    {t("calendarStudio.declinedEvents")}
                  </Menu.Checkbox>
                  <Menu.Checkbox
                    checked={viewSettings.showWeekNumbers}
                    onCheckedChange={(checked) =>
                      onViewSettingsChange({
                        showWeekNumbers: checked === true,
                      })
                    }
                  >
                    {t("calendarStudio.weekNumbers")}
                  </Menu.Checkbox>
                  <Menu.Separator />
                  <Menu.Item
                    trailing={
                      <Menu.Shortcut>
                        {calendarShortcutMenuLabel(",")}
                      </Menu.Shortcut>
                    }
                    onSelect={onOpenViewSettings}
                  >
                    {!desktopHouse && (
                      <span className="size-4 shrink-0" aria-hidden="true" />
                    )}
                    {t("calendarStudio.generalSettings")}
                  </Menu.Item>
                </Menu.SubPopup>
              </Menu.Sub>
            </Menu.Group>
          </>
        ) : null}
        {onOpenCompactSupport ? (
          <>
            <Menu.Separator />
            <Menu.Item onSelect={onOpenCompactSupport}>
              {t("calendarStudio.supportAndFeedback")}
            </Menu.Item>
          </>
        ) : null}
      </Menu.Popup>
    </Menu.Root>
  );

  return (
    <div
      className="calendar-view-header"
      data-mobile-week={showMobileWeekToolbar || undefined}
      data-mode={mode}
      data-phone-month-open={canOpenMobileMonth && phoneMonthOpen}
    >
      <header
        className="calendar-toolbar"
        data-house-desktop={desktopHouse || undefined}
        data-app-theme={isHouse ? "design" : undefined}
        {...houseTopbar}
      >
        {leftRailHidden && !showMobileWeekToolbar ? (
          <div className="calendar-toolbar-actions">
            {showMobileTitleActions ? null : (
              <TooltipProvider delayDuration={500}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <CalendarToolbarIconButton
                      isHouse={isHouse}
                      className="calendar-icon-button calendar-toolbar-icon"
                      onClick={onOpenCommandMenu}
                      aria-label={t("calendarStudio.openCommandMenu")}
                      icon={<IconSearch size={16} aria-hidden="true" />}
                      referenceIcon={
                        <IconSearch
                          size={dayChrome ? 18 : 16}
                          strokeWidth={dayChrome ? 1.5 : 2}
                          aria-hidden="true"
                        />
                      }
                    />
                  </TooltipTrigger>
                  <TooltipContent className="calendar-toolbar-tooltip">
                    <span>{t("calendarStudio.openCommandMenu")}</span>
                    <ToolbarKeys
                      keys={calendarShortcutKeyCaps(
                        calendarShortcutLabel("commandMenu"),
                      )}
                    />
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
            <TooltipProvider delayDuration={500}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <CalendarToolbarIconButton
                    isHouse={isHouse}
                    className="calendar-icon-button calendar-toolbar-icon"
                    onClick={onNewEvent}
                    data-calendar-create-entry
                    disabled={!canCreate}
                    aria-label={t("calendarStudio.newEventShortcut")}
                    icon={<IconEdit size={16} aria-hidden="true" />}
                    referenceIcon={
                      <IconEdit size={dayChrome ? 18 : 16} aria-hidden="true" />
                    }
                  />
                </TooltipTrigger>
                <TooltipContent className="calendar-toolbar-tooltip">
                  <span>{t("calendarStudio.createEvent")}</span>
                  <ToolbarKeys
                    keys={calendarShortcutKeyCaps(
                      calendarShortcutLabel("createEvent"),
                    )}
                  />
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        ) : null}
        <CalendarOfflinePill />
        <CalendarSaveIndicator />
        <div className="calendar-toolbar-controls" {...houseToolbar}>
          {focusBlocksControl}
          {onOpenAgent ? (
            <TooltipProvider delayDuration={500}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <CalendarToolbarIconButton
                    isHouse={isHouse}
                    className="calendar-icon-button calendar-toolbar-icon"
                    onClick={onOpenAgent}
                    onFocus={warmAgentPanel}
                    onPointerEnter={warmAgentPanel}
                    data-calendar-agent-entry=""
                    aria-label={t("calendarStudio.agentEntryLabel", {
                      defaultValue: "Ask AI",
                    })}
                    icon={<IconMessageCircle size={16} aria-hidden="true" />}
                    referenceIcon={
                      <IconMessageCircle
                        size={dayChrome ? 18 : 16}
                        aria-hidden="true"
                      />
                    }
                  />
                </TooltipTrigger>
                <TooltipContent className="calendar-toolbar-tooltip">
                  {t("calendarStudio.agentEntryTooltip", {
                    defaultValue: "Chat with the assistant about your calendar",
                  })}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          ) : null}
          {profileMenuAvailable ? (
            <CalendarAccountMenu
              profileName={profileName}
              profileEmail={profileEmail}
              profileImageUrl={profileImageUrl}
              onOpenProfileSettings={onOpenProfileSettings}
              onOpenCommandMenu={onOpenCommandMenu}
              onOpenSettings={onOpenSettings}
              onOpenPrint={
                onOpenPrint ? () => onOpenPrint("account") : undefined
              }
              onOpenTimeInsights={onOpenTimeInsights}
              onPrefetchSettings={onPrefetchSettings}
              onOpenCalendarAccounts={onOpenCalendarAccounts}
              onAddCalendarAccount={onAddCalendarAccount}
              connectedAccounts={connectedAccounts}
              triggerClassName="calendar-toolbar-account-trigger"
            />
          ) : null}
          {desktopHouse && profileMenuAvailable && !mobileViewTrigger ? (
            <AccountNavigationSeparator />
          ) : null}
          {mobileViewTrigger ? null : viewMenu}
          {showMobileTitleActions ? null : scheduleButton}
          <div className="calendar-toolbar-group">
            <TooltipProvider delayDuration={500}>
              {showMobileTitleActions ? null : todayButton}
              {yearOverviewOpen ||
              showMobileWeekToolbar ||
              (phone && mode === "week") ? null : (
                <>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <CalendarToolbarIconButton
                        isHouse={isHouse}
                        className="calendar-icon-button"
                        onClick={(event) =>
                          onPrevious(mode !== "month" && event.altKey)
                        }
                        aria-label={t("calendarStudio.previous")}
                        icon={<IconChevronLeft size={16} />}
                        referenceIcon={<IconChevronLeft size={18} />}
                      />
                    </TooltipTrigger>
                    <TooltipContent className="calendar-toolbar-tooltip">
                      <span>
                        {t(
                          mode === "month"
                            ? "calendarStudio.goToPreviousMonth"
                            : alternateHeld
                              ? "calendarStudio.goToPreviousWeek"
                              : "calendarStudio.moveViewLeft",
                        )}
                      </span>
                      <ToolbarKeys
                        keys={[
                          mode === "month" ? "↑" : alternateHeld ? "K" : "←",
                        ]}
                      />
                    </TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <CalendarToolbarIconButton
                        isHouse={isHouse}
                        className="calendar-icon-button"
                        onClick={(event) =>
                          onNext(mode !== "month" && event.altKey)
                        }
                        aria-label={t("calendarStudio.next")}
                        icon={<IconChevronRight size={16} />}
                        referenceIcon={<IconChevronRight size={18} />}
                      />
                    </TooltipTrigger>
                    <TooltipContent className="calendar-toolbar-tooltip">
                      <span>
                        {t(
                          mode === "month"
                            ? "calendarStudio.goToNextMonth"
                            : alternateHeld
                              ? "calendarStudio.goToNextWeek"
                              : "calendarStudio.moveViewRight",
                        )}
                      </span>
                      <ToolbarKeys
                        keys={[
                          mode === "month" ? "↓" : alternateHeld ? "J" : "→",
                        ]}
                      />
                    </TooltipContent>
                  </Tooltip>
                </>
              )}
            </TooltipProvider>
          </div>
        </div>
      </header>
      {mobileViewTrigger ? (
        <div className="calendar-mobile-view-trigger">{viewMenu}</div>
      ) : null}
      <CalendarMaintenanceBanner />
      <CalendarUpdateRequiredBanner />
      <div className="calendar-title-row">
        <h1
          className={
            phone && mode === "month"
              ? "calendar-toolbar-title calendar-toolbar-title-month"
              : "calendar-toolbar-title"
          }
          ref={titleAnchorRef}
        >
          {canOpenMobileMonth ? (
            <Button
              className="calendar-phone-month-trigger"
              variant="ghost"
              type="button"
              aria-label={t("calendarStudio.miniMonth")}
              aria-expanded={phoneMonthOpen}
              aria-controls="calendar-phone-month"
              onClick={() => setPhoneMonthOpen((open) => !open)}
            >
              {mobileTitle}
              <IconChevronDown aria-hidden="true" size={16} />
            </Button>
          ) : dayTitleDate ? (
            <>
              {cachedDateTimeFormat(locale, { month: "long", year: "numeric" })
                .formatToParts(dayTitleDate)
                .map((part, index) =>
                  part.type === "month" ? (
                    <strong className="calendar-day-title-month" key={index}>
                      {part.value}
                    </strong>
                  ) : (
                    part.value
                  ),
                )}
            </>
          ) : desktopHouse && mode === "week" ? (
            title.split(/(\p{Nd}{4})/u).map((part, index) =>
              index % 2 ? (
                <span className="calendar-week-title-year" key={index}>
                  {part}
                </span>
              ) : (
                part
              ),
            )
          ) : (
            title
          )}
          {eventsLoading ? (
            <span
              role="status"
              aria-label="Syncing calendar events"
              className="pointer-events-none ms-2 inline-flex align-middle text-muted-foreground"
            >
              <IconLoader2
                size={14}
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            </span>
          ) : null}
          <GoToDatePopover
            open={datePickerOpen}
            date={date}
            todayDateKey={todayDateKey}
            todayHour={todayHour}
            locale={locale}
            anchorRef={titleAnchorRef}
            onOpenChange={onDatePickerOpenChange}
            onSelect={onDateSelect}
          />
        </h1>
        {customViewChip}
        {weekNumber != null ? (
          <span className="calendar-toolbar-week-number">
            {t("calendarStudio.weekNumberIndicator", { week: weekNumber })}
          </span>
        ) : null}
        {showMobileTitleActions ? (
          <div className="calendar-mobile-title-actions">
            {scheduleButton}
            <CalendarToolbarIconButton
              isHouse={isHouse}
              className="calendar-icon-button"
              aria-label={t("calendarStudio.searchEvents")}
              onClick={onOpenSearch}
              icon={
                <IconSearch size={22} strokeWidth={1.75} aria-hidden="true" />
              }
            />
            <TooltipProvider delayDuration={500}>{todayButton}</TooltipProvider>
          </div>
        ) : null}
      </div>
      {canOpenMobileMonth && phoneMonthOpen ? (
        <div className="calendar-phone-month" id="calendar-phone-month">
          <MiniMonth
            date={phoneMonthDate}
            selectedDate={new Date(`${date}T12:00:00`)}
            todayDateKey={todayDateKey}
            mode={mode}
            weekStartsOn={viewSettings.weekStartsOn}
            showWeekends={viewSettings.showWeekends}
            hiddenWeekdays={viewSettings.hiddenWeekdays}
            showWeekNumbers={viewSettings.showWeekNumbers}
            arrows="horizontal"
            onPrevious={() =>
              setPhoneMonthDate((current) => shiftMonth(current, -1))
            }
            onNext={() =>
              setPhoneMonthDate((current) => shiftMonth(current, 1))
            }
            onSelectDate={(selected) => {
              onDateSelect(selected);
              setPhoneMonthOpen(false);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

export function CalendarAccountDialog({
  open,
  onOpenChange,
  onAddGoogle,
  connectFailure = null,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddGoogle: () => void;
  connectFailure?: GoogleConnectUnavailable | null;
}) {
  const t = useT();
  const house = useIsHouseSkin();
  const {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
  } = useFormDialog();
  const ProviderActions = house ? DialogFooter : "div";
  const connectFailureCopy = googleConnectFailureCopy(t, connectFailure);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-modal="true"
        {...(house
          ? {
              motion: "instant" as const,
              className: "calendar-add-account-popup",
            }
          : { className: "calendar-account-dialog" })}
      >
        <DialogHeader className={house ? undefined : "calendar-account-header"}>
          <DialogTitle className={house ? undefined : "calendar-account-title"}>
            {t("calendarStudio.addCalendarAccountTitle")}
          </DialogTitle>
          <DialogDescription
            className={house ? undefined : "calendar-account-description"}
          >
            {t("calendarStudio.connectCalendarsDescription")}
          </DialogDescription>
        </DialogHeader>
        <ProviderActions
          className={house ? undefined : "calendar-provider-options"}
        >
          <ProviderButton
            type="button"
            variant={house ? "default" : "secondary"}
            className={house ? undefined : "calendar-provider-option"}
            onClick={onAddGoogle}
          >
            {house ? (
              <IconBrandGoogle size={16} aria-hidden="true" />
            ) : (
              <div className="calendar-provider-icon">
                <IconBrandGoogle size={18} />
              </div>
            )}
            {t("calendarStudio.connectGoogleCalendar")}
          </ProviderButton>
          {connectFailureCopy ? (
            <div
              className="calendar-account-connect-failure"
              data-connect-failure={connectFailure}
              role="alert"
            >
              <p>{connectFailureCopy.title}</p>
              <p>{connectFailureCopy.hint}</p>
            </div>
          ) : null}
          {/*
 * Only the provider we can complete is offered. Apple and Outlook used to render as
 * disabled "Coming soon" rows; Steve 11/6 rules that a disabled coming-soon control is
 * never an answer to a tester report, so an unbacked provider does not ship at all. Their
 * integrations (CalDAV for iCloud, Microsoft Graph for Outlook) are a NEED for the
 * orchestrator.
 */}
          {/*
 * The dialog ends after the one provider row that can run: the Outlook disclaimer belongs to
 * onboarding, not to this dialog.
 */}
        </ProviderActions>
      </DialogContent>
    </Dialog>
  );
}

export function ShortcutsDialog({
  open,
  onOpenChange,
  searchRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  searchRef: RefObject<HTMLInputElement | null>;
}) {
  const t = useT();
  const [query, setQuery] = useState("");
  const sections: { label: string; rows: [string, string][] }[] = [
    {
      label: t("calendarStudio.shortcutHelpGeneralSection"),
      rows: [
        [t("calendarStudio.commandMenu"), "⌘K"],
        [t("calendarStudio.toggleSidebar"), "`"],
        [t("calendarStudio.dismissSelection"), "Esc"],
      ],
    },
    {
      label: t("calendarStudio.shortcutHelpWorkflowsSection"),
      rows: [
        [t("calendarStudio.newEventShortcut"), "C"],
        [t("calendarStudio.scheduling.openShortcut"), "S"],
        [t("calendarStudio.searchShortcut"), "/"],
      ],
    },
    {
      label: t("calendarStudio.calendarView"),
      rows: [
        [t("calendarStudio.dayShortcut"), "1 or D"],
        [t("calendarStudio.weekShortcut"), "0 or W"],
        [t("calendarStudio.monthShortcut"), "M"],
        [t("calendarStudio.display2to9DaysShortcut"), "2–4,6–9"],
        [t("calendarStudio.showHideWeekendsShortcut"), "Shift+⌘E"],
        [t("calendarStudio.showHideDeclinedEventsShortcut"), "Shift+⌘D"],
      ],
    },
    {
      label: t("calendarStudio.calendarNavigation"),
      rows: [
        [t("calendarStudio.goToDateShortcut"), "."],
        [t("calendarStudio.today"), "T"],
        [t("calendarStudio.goToPreviousPeriodShortcut"), "K or ←"],
        [t("calendarStudio.goToNextPeriodShortcut"), "J or →"],
      ],
    },
  ];
  const normalizedQuery = query.trim().toLowerCase();
  const filteredSections = sections
    .map(({ label, rows }) => ({
      label,
      rows: rows.filter(([rowLabel, key]) =>
        `${label} ${rowLabel} ${key}`.toLowerCase().includes(normalizedQuery),
      ),
    }))
    .filter(({ rows }) => rows.length > 0);

  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== searchRef.current
        ? document.activeElement
        : null;
    searchRef.current?.focus();
    return () => {
      const prior = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prior && prior.isConnected) {
        prior.focus();
      }
    };
  }, [open, searchRef]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.key !== "Escape") return;
      event.preventDefault();
      onOpenChange(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onOpenChange, open]);

  if (!open) return null;

  return (
    <div className="calendar-shortcut-help-layer">
      <aside
        role="dialog"
        aria-label={t("calendarStudio.keyboardShortcuts")}
        className="calendar-shortcut-help-panel"
      >
        <Input
          aria-label={t("calendarStudio.shortcutHelpSearchPlaceholder")}
          className="calendar-shortcut-help-search-field"
          placeholder={t("calendarStudio.shortcutHelpSearchPlaceholder")}
          ref={searchRef}
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {filteredSections.length > 0 ? (
          filteredSections.map(({ label, rows }) => (
            <section key={label}>
              <h2 className="calendar-shortcut-help-section-label">{label}</h2>
              <div className="calendar-shortcut-help-rows">
                {rows.map(([rowLabel, key]) => (
                  <div
                    className={`calendar-shortcut-row${
                      key === "⌘K"
                        ? " calendar-shortcut-row-command-menu"
                        : key === "2–4,6–9"
                          ? " calendar-shortcut-row-display-2-9-days"
                          : key === "Shift+⌘E"
                            ? " calendar-shortcut-row-show-hide-weekends"
                            : ""
                    }`}
                    key={rowLabel}
                  >
                    <span>{rowLabel}</span>
                    {key === "⌘K" ? (
                      <span
                        className="calendar-shortcut-keycap-command-menu"
                        role="group"
                        aria-label={key}
                      >
                        <kbd className="calendar-shortcut-key">⌘</kbd>{" "}
                        <kbd className="calendar-shortcut-key">K</kbd>
                      </span>
                    ) : key === "2–4,6–9" ? (
                      <kbd
                        className="calendar-shortcut-key"
                        aria-label={t("calendarStudio.dayCountShortcutKeys")}
                      >
                        {key}
                      </kbd>
                    ) : (
                      <kbd className="calendar-shortcut-key">{key}</kbd>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))
        ) : (
          <div className="calendar-shortcut-help-rows" role="status">
            {t("calendarStudio.noShortcutFound")}
          </div>
        )}
      </aside>
    </div>
  );
}

export function GoToDatePopover({
  open,
  date,
  todayDateKey,
  todayHour,
  locale,
  anchorRef,
  onOpenChange,
  onSelect,
}: {
  open: boolean;
  date: string;
  todayDateKey: string;
  todayHour?: number | undefined;
  locale: string;
  anchorRef: RefObject<HTMLHeadingElement | null>;
  onOpenChange: (open: boolean) => void;
  onSelect: (date: Date) => void;
}) {
  const t = useT();
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(false);
  const suggestedDate =
    open && value.trim()
      ? parseCalendarDateQuery(value, todayDateKey, locale, todayHour)
      : null;
  const suggestionLabel = suggestedDate
    ? formatCalendarDateQuerySuggestion(suggestedDate, locale, todayDateKey)
    : null;
  const virtualAnchorRef = useRef({
    getBoundingClientRect: () =>
      anchorRef.current?.getBoundingClientRect() ?? new DOMRect(),
  });

  useEffect(() => {
    if (open) {
      setValue("");
      setInvalid(false);
      setActiveSuggestion(false);
    }
  }, [open]);

  const selectDate = (candidate: Date | null) => {
    if (!candidate) return;
    onSelect(candidate);
    onOpenChange(false);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    selectDate(suggestedDate);
  };
  const handleQueryKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "ArrowDown" && suggestedDate) {
      event.preventDefault();
      setActiveSuggestion(true);
      return;
    }
    if (event.key === "ArrowUp" && activeSuggestion) {
      event.preventDefault();
      setActiveSuggestion(false);
      return;
    }
    if (event.key === "Enter" && !suggestedDate && value.trim()) {
      event.preventDefault();
      setInvalid(true);
      return;
    }
    if (event.key === "Enter" && activeSuggestion && suggestedDate) {
      event.preventDefault();
      selectDate(suggestedDate);
    }
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverAnchor virtualRef={virtualAnchorRef} />
      <PopoverContent
        align="start"
        className="calendar-date-picker-popover"
        role="dialog"
        aria-label={t("calendarStudio.goToDate")}
      >
        <form className="calendar-date-picker-form" onSubmit={submit}>
          <label className="calendar-dialog-field">
            <span>{t("calendarStudio.goToDate")}</span>
            <Input
              type="text"
              autoComplete="off"
              autoFocus
              value={value}
              placeholder={t(
                "calendarStudio.commandLabels.goToDatePlaceholder",
              )}
              role="combobox"
              aria-autocomplete="list"
              aria-haspopup="listbox"
              aria-controls={
                suggestedDate ? "calendar-date-query-options" : undefined
              }
              aria-activedescendant={
                suggestedDate && activeSuggestion
                  ? "calendar-date-query-option"
                  : undefined
              }
              aria-invalid={invalid || undefined}
              aria-expanded={Boolean(suggestedDate)}
              onChange={(event) => {
                setValue(event.target.value);
                setInvalid(false);
                setActiveSuggestion(false);
              }}
              onKeyDown={handleQueryKeyDown}
            />
          </label>
          {suggestedDate && suggestionLabel ? (
            <div
              className="calendar-date-picker-suggestions"
              id="calendar-date-query-options"
              role="listbox"
            >
              <button
                id="calendar-date-query-option"
                className="calendar-date-picker-suggestion"
                type="button"
                role="option"
                aria-selected={activeSuggestion}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectDate(suggestedDate)}
              >
                {suggestionLabel}
              </button>
            </div>
          ) : null}
          {invalid ? (
            <span role="alert" className="text-destructive">
              {t("calendarStudio.invalidDate")}
            </span>
          ) : null}
          <Button type="submit" size="sm" disabled={!suggestedDate}>
            {t("calendarStudio.goToDate")}
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}

export function CalendarViewSettingsDialog({
  open,
  onOpenChange,
  settings,
  onChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: CalendarViewSettings;
  onChange: (patch: Partial<CalendarViewSettings>) => void;
}) {
  const { Dialog, DialogContent, DialogHeader, DialogTitle } = useFormDialog();
  const t = useT();
  const rows = [
    {
      key: "showWeekends",
      label: t("calendarStudio.weekends"),
      checked: settings.showWeekends,
    },
    {
      key: "showDeclinedEvents",
      label: t("calendarStudio.declinedEvents"),
      checked: settings.showDeclinedEvents,
    },
    {
      key: "showWeekNumbers",
      label: t("calendarStudio.weekNumbers"),
      checked: settings.showWeekNumbers,
    },
  ] as const;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("calendarStudio.calendarViewSettings")}</DialogTitle>
        </DialogHeader>
        <div className="divide-y divide-border">
          {rows.map((row) => (
            <div
              className="flex min-h-12 items-center justify-between gap-4 py-3"
              key={row.key}
            >
              <span id={`calendar-view-setting-${row.key}`}>{row.label}</span>
              <Switch
                aria-labelledby={`calendar-view-setting-${row.key}`}
                checked={row.checked}
                onCheckedChange={(checked) =>
                  onChange(
                    row.key === "showWeekends"
                      ? calendarWeekendSettingsPatch(settings, checked)
                      : { [row.key]: checked },
                  )
                }
              />
            </div>
          ))}
        </div>
        <div className="border-t py-3">
          <div className="mb-2" id="calendar-view-setting-weekStartsOn">
            {t("calendarStudio.startWeekOn")}
          </div>
          <Select
            value={String(settings.weekStartsOn)}
            onValueChange={(value) =>
              onChange({ weekStartsOn: Number(value) as CalendarWeekStartsOn })
            }
          >
            <SelectTrigger
              className="w-[190px] max-w-full focus-visible:ring-2 focus-visible:ring-primary"
              aria-labelledby="calendar-view-setting-weekStartsOn"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 7 }, (_, value) => ({
                value,
                label: cachedDateTimeFormat(calendarPreferredLocale(), {
                  weekday: "long",
                }).format(new Date(2000, 0, 2 + value)),
              })).map((day) => (
                <SelectItem value={String(day.value)} key={day.value}>
                  {day.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function DayCountPickerDialog({
  open,
  onOpenChange,
  onSelect,
  initialDayCount,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (count: CalendarDayCount) => void;
  initialDayCount?: CalendarDayCount | undefined;
}) {
  const { Dialog, DialogContent, DialogFooter, DialogTitle } = useFormDialog();
  const t = useT();
  const [query, setQuery] = useState("");
  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);
  const counts = Array.from(
    { length: 31 },
    (_, index) => (index + 1) as CalendarDayCount,
  ).filter(
    (count) =>
      !query.trim() || (/^\d+$/.test(query.trim()) && Number(query) === count),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="calendar-day-count-picker max-h-[calc(100vh-32px)] gap-0 overflow-hidden p-0 sm:max-w-[680px]"
        hideClose
      >
        <DialogTitle className="sr-only">
          {t("calendarStudio.dayCountPickerTitle")}
        </DialogTitle>
        <Command
          className="rounded-lg"
          shouldFilter={false}
          {...(initialDayCount === undefined
            ? {}
            : { defaultValue: String(initialDayCount) })}
        >
          <CommandInput
            autoFocus
            value={query}
            onValueChange={setQuery}
            placeholder={t("calendarStudio.dayCountPickerTitle")}
          />
          <CommandList className="max-h-[400px]">
            {counts.length > 0 ? (
              <CommandGroup>
                {counts.map((count) => (
                  <CommandItem
                    key={count}
                    value={String(count)}
                    onSelect={() => onSelect(count)}
                  >
                    {count}
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : (
              <p
                role="status"
                className="px-4 py-6 text-center text-sm text-muted-foreground"
              >
                {
                  // i18n-key-ignore
                  t(/* i18n-key-ignore */ "calendarStudio.dayCountPickerEmpty", {
                    defaultValue: "Enter a number of days from 1 to 31.",
                  })
                }
              </p>
            )}
          </CommandList>
          {counts.length > 0 ? (
            <DialogFooter className="flex-row flex-wrap items-center justify-start gap-x-4 gap-y-1.5 border-t px-4 py-2 text-xs text-muted-foreground sm:justify-start sm:space-x-0">
              {counts.length > 1 ? (
                <span className="inline-flex items-center gap-1.5">
                  <IconArrowsUpDown
                    aria-hidden="true"
                    className="calendar-day-count-picker-footer-icon"
                    size={14}
                  />
                  <Kbd className="calendar-day-count-picker-footer-key">↑↓</Kbd>
                  {t("calendarStudio.dayCountPickerNavigate")}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5">
                <IconArrowBackUp
                  aria-hidden="true"
                  className="calendar-day-count-picker-footer-icon"
                  size={14}
                />
                <Kbd className="calendar-day-count-picker-footer-key">↵</Kbd>
                {t("calendarStudio.dayCountPickerSelect")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Kbd>esc</Kbd>
                {t("calendarStudio.close")}
              </span>
            </DialogFooter>
          ) : null}
        </Command>
      </DialogContent>
    </Dialog>
  );
}

function useAlternateKeyHeld() {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    const sync = (event: KeyboardEvent) => setHeld(event.altKey);
    const release = () => setHeld(false);
    window.addEventListener("keydown", sync);
    window.addEventListener("keyup", sync);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", sync);
      window.removeEventListener("keyup", sync);
      window.removeEventListener("blur", release);
    };
  }, []);
  return held;
}

function ToolbarKeys({ keys }: { keys: string[] }) {
  return (
    <span className="calendar-toolbar-tooltip-keys">
      {keys.map((key) => (
        <Kbd key={key}>{key}</Kbd>
      ))}
    </span>
  );
}
