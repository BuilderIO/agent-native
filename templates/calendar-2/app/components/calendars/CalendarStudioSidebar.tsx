import { appPath } from "@agent-native/core/client/api-path";
import { useT } from "@agent-native/core/client/i18n";
import {
  AppSidebar,
  AppSidebarHeader,
  AppSidebarNavItem,
  AppSidebarSection,
} from "@agent-native/toolkit/app-shell";
import {
  Button as HouseButton,
  IconButton as DSIconButton,
} from "@/components/ui/base-ui/button";
import {
  Input as DesignInput,
  InputSlot,
} from "@/components/ui/base-ui/input";
import { Kbd as DesignKbd } from "@/components/ui/base-ui/kbd";
import { Separator } from "@/components/ui/base-ui/separator";
import { Kbd } from "@/components/ui/kbd";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { CalendarEvent, CalendarEventAttendeeInput } from "@shared/types";
import {
  IconBrandNotion,
  IconCalendar,
  IconEye,
  IconEyeOff,
  IconLink,
  IconPlus,
  IconSearch,
  IconTableExport,
  IconUser,
} from "@tabler/icons-react";
import {
  forwardRef,
  useMemo,
  useState,
  type ComponentProps,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { Link, useInRouterContext } from "react-router";

import { MiniMonth } from "@/components/CalendarMiniMonth";
import { CalendarSidebarList } from "@/components/calendars/CalendarSidebarList";
import { recentParticipants } from "@/components/event-recents";
import {} from "@/components/house/ActionMenu";
import { Button as HouseAction } from "@/components/house/forms";
import {
  housePartProps,
  useHousePart,
  useIsHouseSkin,
} from "@/components/house/kit";
import { calendarSettingsPathForSection } from "@/components/settings/calendar-settings-paths";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import { CalendarAccountMenu } from "@/components/views/CalendarAccountMenu";
import { useCalendarLab } from "@/hooks/use-calendar-lab";
import { calendarShortcutKeyCaps } from "@/lib/calendar-keyboard-shortcuts";
import {
  mergePeople,
  searchPeople,
  type DirectoryPerson,
} from "@/lib/people-directory";

import { CalendarHelpMenu } from "./CalendarHelpMenu";
import { CalendarNewEventButton } from "./CalendarNewEventButton";

const notionProviderName = "Notion";

function MeetWithField({
  showShortcut,
  ...props
}: Omit<
  ComponentPropsWithoutRef<"input">,
  "color" | "size" | "defaultValue" | "value" | "children"
> & {
  showShortcut: boolean;
  value: string;
}) {
  const house = useIsHouseSkin();
  return (
    <PopoverAnchor asChild>
      {house ? (
        <div className="calendar-sidebar-meet-with">
          <DesignInput size="lg" variant="soft" color="gray" {...props}>
            <InputSlot side="left">
              <IconUser aria-hidden="true" />
            </InputSlot>
            {showShortcut && (
              <InputSlot
                side="right"
                className="calendar-sidebar-meet-with-key"
              >
                <DesignKbd>F</DesignKbd>
              </InputSlot>
            )}
          </DesignInput>
        </div>
      ) : (
        <label className="calendar-sidebar-meet-with">
          <IconUser aria-hidden="true" size={17} strokeWidth={1.5} />
          <Input {...props} />
          {showShortcut && (
            <kbd className="calendar-sidebar-meet-with-key">F</kbd>
          )}
        </label>
      )}
    </PopoverAnchor>
  );
}

const SidebarCommandMenuButton = forwardRef<
  HTMLButtonElement,
  {
    isHouse: boolean;
    label: string;
    onClick: () => void;
  } & ComponentPropsWithoutRef<"button">
>(function SidebarCommandMenuButton({ isHouse, label, onClick, ...rest }, ref) {
  if (isHouse) {
    return (
      <DSIconButton
        ref={ref}
        {...rest}
        aria-label={label}
        className="calendar-icon-button calendar-reference-header-action"
        color="gray"
        onClick={onClick}
        size="md"
        type="button"
        variant="ghost"
      >
        <IconSearch aria-hidden="true" size={16} />
      </DSIconButton>
    );
  }
  return (
    <Button
      ref={ref}
      {...rest}
      aria-label={label}
      className="calendar-icon-button calendar-reference-header-action"
      onClick={onClick}
      size="icon-sm"
      type="button"
      variant="ghost"
    >
      <IconSearch aria-hidden="true" size={16} />
    </Button>
  );
});

function SidebarDatabaseLink({
  to,
  children,
}: {
  to: string;
  children: ReactNode;
}) {
  const inRouter = useInRouterContext();
  if (!inRouter) {
    return (
      <a href={appPath(to)} className="calendar-sidebar-database-link">
        {children}
      </a>
    );
  }
  return (
    <Link to={to} className="calendar-sidebar-database-link">
      {children}
    </Link>
  );
}

interface CalendarStudioSidebarProps {
  miniMonthProps: ComponentProps<typeof MiniMonth>;
  worldClock?: ReactNode;
  calendarListProps: ComponentProps<typeof CalendarSidebarList>;
  canCreateEvent: boolean;
  createPending?: boolean;
  isSchedulingPanelOpen: boolean;
  needsGoogleAttention: boolean | undefined;
  needsGoogleGrant: boolean | undefined;
  needsGoogleReconnect: boolean | undefined;
  canGrantGoogle: boolean | undefined;
  onOpenShortcutHelp: (opener: HTMLButtonElement | null) => void;
  onFocusShortcutHelp?: (() => void) | undefined;
  onShowWelcomeChecklist?: (() => void) | undefined;
  welcomeChecklistDot?: boolean | undefined;
  welcomeChecklist?: ReactNode;
  onOpenFeedback?: (() => void) | undefined;
  onOpenTimeInsights?: (() => void) | undefined;
  onOpenCommandMenu: () => void;
  onOpenSearch: () => void;
  onCreateEvent: () => void;
  onOpenSchedulingPanel: () => void;
  onCloseSchedulingPanel: () => void;
  showAvailabilities: boolean;
  onShowAvailabilitiesChange: (show: boolean) => void;
  meetWithEvents: CalendarEvent[];
  /** The cached people directory shared with the teammate picker. */
  people?: readonly DirectoryPerson[];
  contactsUnavailable?: boolean;
  onMeetWith: (attendee: CalendarEventAttendeeInput) => void;
  onRequestMeetWith?: (() => void) | undefined;
  onAddCalendarAccount: () => void;
  /**
 * The signed-in profile. On a phone the toolbar avatar is hidden, so the footer carries the
 * account menu instead; the row is hidden above the phone breakpoint.
 */
  account?:
    | {
        profileName: string;
        profileEmail: string;
        profileImageUrl: string | null;
        connectedAccounts?:
          | readonly { id: string; label: string }[]
          | undefined;
        onOpenProfileSettings: () => void;
        onOpenSettings: () => void;
        onPrefetchSettings?: (() => void) | undefined;
        onOpenCalendarAccounts: () => void;
      }
    | undefined;
  onOpenGooglePermissions: () => void;
}

export function CalendarStudioSidebar({
  miniMonthProps,
  worldClock,
  calendarListProps,
  canCreateEvent,
  createPending,
  isSchedulingPanelOpen,
  needsGoogleAttention,
  needsGoogleGrant,
  needsGoogleReconnect,
  canGrantGoogle,
  onOpenShortcutHelp,
  onFocusShortcutHelp,
  onShowWelcomeChecklist,
  welcomeChecklistDot = false,
  welcomeChecklist,
  onOpenFeedback,
  onOpenTimeInsights,
  onOpenCommandMenu,
  onOpenSearch,
  onCreateEvent,
  onOpenSchedulingPanel,
  onCloseSchedulingPanel,
  showAvailabilities,
  onShowAvailabilitiesChange,
  onMeetWith,
  onRequestMeetWith,
  people = [],
  contactsUnavailable = false,
  onAddCalendarAccount,
  account,
  onOpenGooglePermissions,
}: CalendarStudioSidebarProps) {
  const t = useT();
  const isHouse = useIsHouseSkin();
  const SchedulingButton = isHouse ? HouseButton : "button";
  const VisibilityButton = isHouse ? HouseAction : Button;
  const AddAccount = isHouse ? HouseButton : Button;
  const SchedulingIcon = isHouse ? IconCalendar : IconLink;
  const houseSidebar = useHousePart("shell.sidebar");
  const houseSidebarHeader = useHousePart("shell.sidebar-header");
  const availabilityToggleLabel = t(
    showAvailabilities
      ? "calendarStudio.scheduling.hideAvailabilities"
      : "calendarStudio.scheduling.showAvailabilities",
  );
  const [meetQuery, setMeetQuery] = useState("");
  const [meetFocused, setMeetFocused] = useState(false);
  const [activeMeetIndex, setActiveMeetIndex] = useState<number | null>(null);
  const [meetRecents, setMeetRecents] = useState<DirectoryPerson[]>([]);
  const suggestions = useMemo(() => {
    const query = meetQuery.trim().toLocaleLowerCase();
    if (!query) {
      const visibleTeammates = (calendarListProps.teammates ?? [])
        .filter((teammate) => teammate.visible)
        .map((teammate) => ({
          email: teammate.email ?? teammate.id.replace(/^teammate:/, ""),
          displayName: teammate.name,
        }))
        .filter((teammate) => teammate.email.trim().length > 0);
      return mergePeople(
        [visibleTeammates, meetRecents],
        account?.profileEmail ? [account.profileEmail] : [],
      )
        .slice(0, 5)
        .map(
          ({ email, displayName }): CalendarEventAttendeeInput => ({
            email,
            ...(displayName !== undefined ? { displayName } : {}),
          }),
        );
    }
    const matches = searchPeople(people, query, 10).map(
      ({ email, displayName }): CalendarEventAttendeeInput => ({
        email,
        ...(displayName !== undefined ? { displayName } : {}),
      }),
    );
    if (
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(query) &&
      !matches.some((match) => match.email.toLocaleLowerCase() === query)
    ) {
      return [{ email: query }, ...matches].slice(0, 10);
    }
    return matches;
  }, [
    meetQuery,
    people,
    calendarListProps.teammates,
    meetRecents,
    account?.profileEmail,
  ]);
  const schedulingLinksEnabled = useCalendarLab("schedulingLinks");
  return (
    <AppSidebar
      aria-label={t("calendarStudio.calendarNavigation")}
      className="calendar-left-rail"
      {...houseSidebar}
      collapsed={false}
      collapsible={false}
      footerContent={
        <>
          {welcomeChecklist}
          <CalendarHelpMenu
            onOpenShortcutHelp={onOpenShortcutHelp}
            onFocusShortcutHelp={onFocusShortcutHelp}
            onShowWelcomeChecklist={onShowWelcomeChecklist}
            welcomeChecklistDot={welcomeChecklistDot}
            onOpenFeedback={onOpenFeedback}
          />
          {account &&
          (account.profileName ||
            account.profileEmail ||
            account.profileImageUrl) ? (
            <CalendarAccountMenu
              {...account}
              onOpenCommandMenu={onOpenCommandMenu}
              onOpenTimeInsights={onOpenTimeInsights}
              onAddCalendarAccount={onAddCalendarAccount}
              onPrefetchSettings={account.onPrefetchSettings}
              triggerClassName="calendar-sidebar-account"
              side="top"
              showLabel
            />
          ) : null}
        </>
      }
      // The sidebar header carries the panel toggle and the two header icon buttons only: no
      // product glyph and no wordmark sit between them. The empty, hidden brand slot keeps the
      // shared header's default brand link from rendering the default logo there.
      headerContent={
        <AppSidebarHeader
          className="calendar-left-rail-header"
          {...houseSidebarHeader}
          badge={
            <div className="ml-auto flex items-center gap-1">
              <div className="calendar-reference-header-actions">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <SidebarCommandMenuButton
                        isHouse={isHouse}
                        label={t("calendarStudio.openCommandMenu")}
                        onClick={() => onOpenCommandMenu()}
                      />
                    </TooltipTrigger>
                    <TooltipContent className="calendar-toolbar-tooltip">
                      <span>{t("calendarStudio.openCommandMenu")}</span>
                      <span className="calendar-toolbar-tooltip-keys">
                        {calendarShortcutKeyCaps("\u2318K").map((key) => (
                          <Kbd key={key}>{key}</Kbd>
                        ))}
                      </span>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
                {/*
 * The header create control is labelled "New event"; its tooltip is not rendered in
 * this state.
 */}
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <CalendarNewEventButton
                        data-calendar-create-entry
                        aria-label={t("calendarStudio.createEvent")}
                        className="calendar-icon-button calendar-reference-header-action"
                        label={t("calendarStudio.createEvent")}
                        aria-busy={createPending || undefined}
                        disabled={!canCreateEvent}
                        onCreate={onCreateEvent}
                      />
                    </TooltipTrigger>
                    <TooltipContent className="calendar-toolbar-tooltip">
                      <span>{t("calendarStudio.createEvent")}</span>
                      <span className="calendar-toolbar-tooltip-keys">
                        <Kbd>C</Kbd>
                      </span>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            </div>
          }
          brandLink={<span aria-hidden="true" />}
        />
      }
    >
      <div className="calendar-left-rail-content">
        <MiniMonth {...miniMonthProps} />
        {worldClock}
        {schedulingLinksEnabled ? (
          <TooltipProvider>
            <AppSidebarNavItem
              asChild
              className="calendar-nav calendar-scheduling-nav"
              {...housePartProps(isHouse, "shell.sidebar-item", {
                active: isSchedulingPanelOpen,
              })}
              label={t("calendarStudio.scheduling.title")}
              active={isSchedulingPanelOpen}
              actions={
                <Tooltip>
                  <TooltipTrigger asChild>
                    <VisibilityButton
                      aria-label={availabilityToggleLabel}
                      aria-pressed={showAvailabilities}
                      className="calendar-sidebar-scheduling-toggle"
                      data-availabilities-visible={showAvailabilities}
                      onClick={() =>
                        onShowAvailabilitiesChange(!showAvailabilities)
                      }
                      size={isHouse ? "icon-xs" : "icon-sm"}
                      type="button"
                      variant="ghost"
                    >
                      {showAvailabilities ? (
                        <IconEye
                          aria-hidden="true"
                          size={16}
                          strokeWidth={1.5}
                        />
                      ) : (
                        <IconEyeOff
                          aria-hidden="true"
                          size={16}
                          strokeWidth={1.5}
                        />
                      )}
                    </VisibilityButton>
                  </TooltipTrigger>
                  <TooltipContent side="right">
                    {availabilityToggleLabel}
                  </TooltipContent>
                </Tooltip>
              }
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <SchedulingButton
                    {...(isHouse
                      ? {
                          size: "lg" as const,
                          color: "gray" as const,
                          variant: "ghost" as const,
                        }
                      : {})}
                    type="button"
                    className={
                      isHouse
                        ? "calendar-sidebar-scheduling-open"
                        : "calendar-sidebar-scheduling-open flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-xs text-primary"
                    }
                    onClick={() =>
                      isSchedulingPanelOpen
                        ? onCloseSchedulingPanel()
                        : onOpenSchedulingPanel()
                    }
                  >
                    <SchedulingIcon
                      size={18}
                      strokeWidth={isHouse ? 1.25 : 1.5}
                      aria-hidden="true"
                    />
                    {isHouse ? (
                      t("calendarStudio.scheduling.title")
                    ) : (
                      <div className="min-w-0 flex-1 truncate text-primary">
                        {t("calendarStudio.scheduling.title")}
                      </div>
                    )}
                  </SchedulingButton>
                </TooltipTrigger>
                <TooltipContent side="right">
                  {t("calendarStudio.scheduling.viewLinksTooltipLabel")}
                  <span className="calendar-tooltip-keys">
                    <kbd className="calendar-shortcut-key">
                      {t("calendarStudio.scheduling.viewLinksShortcutHint")}
                    </kbd>
                  </span>
                </TooltipContent>
              </Tooltip>
            </AppSidebarNavItem>
          </TooltipProvider>
        ) : null}
        {miniMonthProps.mode !== "month" ? (
          <Popover
            open={
              !isSchedulingPanelOpen &&
              meetFocused &&
              (suggestions.length > 0 || contactsUnavailable)
            }
            onOpenChange={(open) => {
              if (!isSchedulingPanelOpen) setMeetFocused(open);
            }}
          >
            <MeetWithField
              showShortcut={!isSchedulingPanelOpen}
              aria-label={t("calendarStudio.commandMeetWith")}
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={
                !isSchedulingPanelOpen &&
                meetFocused &&
                (suggestions.length > 0 || contactsUnavailable)
              }
              aria-controls="meet-with-suggestions"
              aria-activedescendant={
                meetFocused &&
                activeMeetIndex !== null &&
                suggestions[activeMeetIndex]
                  ? `meet-with-option-${activeMeetIndex}`
                  : undefined
              }
              value={meetQuery}
              onChange={(event) => {
                if (isSchedulingPanelOpen) onRequestMeetWith?.();
                setMeetQuery(event.target.value);
                setMeetFocused(true);
                setActiveMeetIndex(null);
              }}
              onFocus={() => {
                if (isSchedulingPanelOpen) {
                  onRequestMeetWith?.();
                  return;
                }
                setMeetRecents(
                  recentParticipants(account?.profileEmail ?? null),
                );
                setMeetFocused(true);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setMeetFocused(false);
                  setActiveMeetIndex(null);
                }
                if (
                  (event.key === "ArrowDown" || event.key === "ArrowUp") &&
                  suggestions.length
                ) {
                  event.preventDefault();
                  setMeetFocused(true);
                  setActiveMeetIndex((current) => {
                    if (current === null || current >= suggestions.length)
                      return event.key === "ArrowDown"
                        ? 0
                        : suggestions.length - 1;
                    return (
                      (current +
                        (event.key === "ArrowDown" ? 1 : -1) +
                        suggestions.length) %
                      suggestions.length
                    );
                  });
                }
                const selected =
                  suggestions[activeMeetIndex ?? 0] ?? suggestions[0];
                if (event.key === "Enter" && meetFocused && selected) {
                  event.preventDefault();
                  onMeetWith(selected);
                  setMeetQuery("");
                  setMeetFocused(false);
                  setActiveMeetIndex(null);
                }
              }}
              placeholder={t("calendarStudio.commandMeetWith")}
            />
            <PopoverContent
              id="meet-with-suggestions"
              role="listbox"
              align="start"
              className="w-56 p-1"
              onOpenAutoFocus={(event) => event.preventDefault()}
            >
              {contactsUnavailable ? (
                <p className="px-2 py-1 text-xs text-muted-foreground">
                  {t("calendarStudio.contactsUnavailable")}
                </p>
              ) : null}
              {suggestions.map((attendee, index) => (
                <button
                  key={attendee.email}
                  id={`meet-with-option-${index}`}
                  type="button"
                  role="option"
                  aria-selected={activeMeetIndex === index}
                  className="flex w-full flex-col rounded px-2 py-1 text-left text-sm hover:bg-accent focus:bg-accent aria-selected:bg-accent"
                  onClick={() => {
                    onMeetWith(attendee);
                    setMeetQuery("");
                    setMeetFocused(false);
                    setActiveMeetIndex(null);
                  }}
                >
                  <span>{attendee.displayName || attendee.email}</span>
                  {attendee.displayName && (
                    <span className="text-xs text-muted-foreground">
                      {attendee.email}
                    </span>
                  )}
                </button>
              ))}
            </PopoverContent>
          </Popover>
        ) : null}
        <AppSidebarSection className="mt-0 pt-0 space-y-0" divider={false}>
          <CalendarSidebarList
            {...calendarListProps}
            showLocalAccountName={!isHouse}
          />
          {isHouse && <Separator className="calendar-add-separator" />}
          <AddAccount
            className="calendar-add calendar-sidebar-add-calendar-account"
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onAddCalendarAccount()}
          >
            <IconPlus size={16} />
            <div>{t("calendarStudio.addCalendarAccount")}</div>
          </AddAccount>
          {needsGoogleAttention ? (
            <div className="calendar-list">
              <Button
                className="calendar-connection-alert text-destructive hover:bg-destructive/10"
                type="button"
                variant="ghost"
                size="sm"
                onClick={onOpenGooglePermissions}
              >
                <span className="calendar-connection-alert-dot" />
                {needsGoogleGrant && canGrantGoogle
                  ? t("calendarStudio.googlePermissionsContinue")
                  : needsGoogleGrant && needsGoogleReconnect
                    ? t("calendarStudio.connectionNeedsAttention")
                    : needsGoogleGrant
                      ? t("calendarStudio.connectionGrantNeeded")
                      : t("calendarStudio.reconnectGoogleCalendar")}
              </Button>
            </div>
          ) : null}
        </AppSidebarSection>
        {!isHouse ? (
          <div className="calendar-sidebar-database-links">
            <SidebarDatabaseLink
              to={`${calendarSettingsPathForSection("meeting-notes")}#calendar-settings-meeting-notes-database`}
            >
              <IconTableExport size={18} strokeWidth={1.5} aria-hidden="true" />
              {t("calendarStudio.addDatabase", {
                provider: notionProviderName,
              })}
            </SidebarDatabaseLink>
            <SidebarDatabaseLink
              to={calendarSettingsPathForSection("calendar-workspaces")}
            >
              <IconBrandNotion size={18} strokeWidth={1.5} aria-hidden="true" />
              {notionProviderName}
            </SidebarDatabaseLink>
          </div>
        ) : null}
      </div>
    </AppSidebar>
  );
}
