import { useModsOn } from "@agent-native/toolkit/app/house/mods-provider";
import { actionErrorMessage } from "@agent-native/core/client/hooks";
import {
  localeMetadataFor,
  useLocale,
  useT,
} from "@agent-native/core/client/i18n";
import { ProfileEmailSettings } from "@agent-native/toolkit/app/settings/account/ProfileSettings";
import {
  defineSettingsPage,
  SettingsShell,
  SettingsShellSkeleton,
  useSettingsShell,
} from "@agent-native/toolkit/app/settings/shell";
import type {
  SettingsPageDefinition,
  SettingsPageProps,
  SettingsShellProps,
} from "@agent-native/toolkit/app/settings/shell";
import { Checkbox as HouseCheckbox } from "@/components/ui/base-ui/checkbox";
import {
  Radio,
  RadioGroup,
} from "@/components/ui/base-ui/radio-group";
import { sonnerToast } from "@/components/ui/sonner";
import {
  DEFAULT_CALENDAR_VIEW_SETTINGS,
  calendarWeekendSettingsPatch,
  type CalendarMapProvider as SharedCalendarMapProvider,
  type CalendarTimeFormat as SharedCalendarTimeFormat,
  type CalendarViewSettings,
  type CalendarWeekStartsOn,
} from "@shared/calendar-view-settings";
import {
  IconAlertTriangle,
  IconArrowUpRight,
  IconBell,
  IconBrandGoogle,
  IconBrandZoom,
  IconChevronRight,
  IconCheck,
  IconDeviceDesktop,
  IconDots,
  IconDownload,
  IconExternalLink,
  IconInfoCircle,
  IconLink,
  IconPlus,
  IconRobot,
  IconSettings,
  IconUpload,
  IconUser,
  IconVideo,
} from "@tabler/icons-react";
import { useTheme } from "next-themes";
import {
  createContext,
  Fragment,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ComponentType, FormEvent, ReactNode } from "react";
import { useBlocker, useInRouterContext } from "react-router";

import {
  CalendarRowMenuBody,
  calendarRowDropdownMenuKit,
  type CalendarRowMenuData,
} from "@/components/calendars/CalendarSidebarRowMenu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/house/ActionMenu";
import { CalendarChoice } from "@/components/house/CalendarChoice";
import { useConfirmation } from "@/components/house/dialogs";
import { Button, Switch, Input } from "@/components/house/forms";
import { Checkbox } from "@/components/ui/checkbox";

import {
  getBrowserNotificationStatus,
  type BrowserNotificationPermission,
} from "./browser-notification-status";
import { CalendarCreateSettingsPage } from "./CalendarCreateSettingsPage";
import { CalendarExportSettingsPage } from "./CalendarExportSettingsPage";
import { CalendarImportSettingsPage } from "./CalendarImportSettingsPage";
import { CalendarSubscribeSettingsPage } from "./CalendarSubscribeSettingsPage";
import { CalendarWorkingHoursSettings } from "./CalendarWorkingHoursSettings";
import { CalendarWorldClockSettings } from "./CalendarWorldClockSettings";
import { HouseProfileEmail } from "./HouseProfileEmail";
import { HouseSettingsShell } from "./HouseSettingsShell";
import {
  MeetingNotesSettingsPage,
  type MeetingNotesWorkspaceSettings,
} from "./MeetingNotesSettingsPage";
import { SettingsHint, SettingsLink } from "./SettingsControls";
export type { MeetingNotesWorkspaceSettings };
import {
  CALENDAR_PROFILE_PHOTO_MAX_BYTES,
  CALENDAR_PROFILE_PHOTO_TYPES,
} from "@shared/profile-photo";

import { useIsHouseSkin } from "@/components/house/kit";
import { CALENDAR_HELP_LINKS } from "@/lib/calendar-help-links";
import { initialOf } from "@/lib/calendar-initial";
import { calendarShortcutOptionKeyLabel } from "@/lib/calendar-keyboard-shortcuts";

import {
  CALENDAR_SETTINGS_DEFAULT_PAGE_ID,
  CALENDAR_SETTINGS_PAGE_IDS,
  calendarSettingsPathForSection,
  type CalendarSettingsPageId,
  type CalendarSettingsSection,
} from "./calendar-settings-paths";
import { ConflictPreviewSettingsPage } from "./ConflictPreviewSettingsPage";
import { GlobalShortcutEditor } from "./GlobalShortcutEditor";
import { preloadLazyComponent } from "./preload-lazy";
import {
  canEditSchedulingUsername,
  formatCalendarGlobalShortcut,
  getDefaultCalendarGlobalShortcuts,
  getDefaultCalendarStartupSettings,
  getDisconnectedSelectedProviderId,
  getReservedCalendarShortcutReferences,
  isCalendarStartupSettingDisabled,
  hasSchedulingUsernameChanges,
  normalizeConferenceWebsiteAddress,
  restoreCalendarVisibility,
  saveLocalePreferenceAndReload,
  setCalendarVisibility,
  validateCalendarProfileName,
  validateSchedulingUsername,
} from "./settings-behavior";
import type {
  CalendarGlobalShortcutAction,
  CalendarGlobalShortcuts,
  CalendarGlobalShortcutsByPlatform,
  CalendarReservedShortcutAction,
  CalendarShortcutPlatform,
  CalendarStartupSettings,
} from "./settings-behavior";
import {
  buildCalendarSettingsAppPages,
  buildCalendarSettingsNavigationSections,
} from "./settings-navigation";

import "./calendar-settings-pages.css";
import type {
  CalendarSettingsAccountAccessRecovery,
  CalendarSettingsAppPageDefinition,
  CalendarSettingsNavigationItem,
} from "./settings-navigation";
import { SilentPrepBotSettingsPage } from "./SilentPrepBotSettingsPage";

export {
  CALENDAR_SETTINGS_DEFAULT_PAGE_ID,
  CALENDAR_SETTINGS_PAGE_IDS,
  calendarSettingsPathForSection,
  type CalendarSettingsPageId,
  type CalendarSettingsSection,
};

export type { CalendarGlobalShortcutAction } from "./settings-behavior";

function isApplePlatform() {
  return typeof navigator !== "undefined"
    ? /Mac|iPod|iPhone|iPad/.test(navigator.platform)
    : false;
}

type CalendarSettingsShellNavigationItem =
  | (Omit<
      Extract<CalendarSettingsNavigationItem, { type: "page" }>,
      "label"
    > & {
      label?: ReactNode;
    })
  | Extract<CalendarSettingsNavigationItem, { type: "action" }>;

export type CalendarSettingsShellNavigationSection = {
  id: string;
  label: string;
  items: readonly CalendarSettingsShellNavigationItem[];
};

type CalendarSettingsShellProps = Omit<
  SettingsShellProps,
  "appSettingsPages" | "appNavigationSections"
> & {
  appSettingsPages?: readonly CalendarSettingsAppPageDefinition[];
  appNavigationSections?: readonly CalendarSettingsShellNavigationSection[];
  replaceNavHistory?: boolean;
};

const CalendarSettingsShell =
  SettingsShell as unknown as ComponentType<CalendarSettingsShellProps>;

export function preloadCalendarSettingsShell(): void {
  preloadLazyComponent(SettingsShell);
}

export type CalendarSettingsShortcutTopic =
  | "calendar-view"
  | "calendar-navigation";

export type CalendarTodayAction = "go-to-today" | "align-today";
export type CalendarMeetingThreshold = 30 | 60 | 240 | 480 | 720 | "always";
export type CalendarTimeFormat = SharedCalendarTimeFormat;
export type CalendarMapProvider = SharedCalendarMapProvider;

export type CalendarGeneralSettingsPreferences = {
  todayAction: CalendarTodayAction;
  upcomingMeetingThresholdMinutes: CalendarMeetingThreshold;
  timeFormat?: CalendarTimeFormat;
  locale?: string;
  confirmSystemTimeZoneChange?: boolean;
  mapProvider?: CalendarMapProvider;
};

export type CalendarGeneralSettingsPreferenceKey =
  keyof CalendarGeneralSettingsPreferences;

export type CalendarGeneralSettingsPreferenceValue =
  CalendarGeneralSettingsPreferences[CalendarGeneralSettingsPreferenceKey];

export type CalendarSettingsLocaleOption = {
  id: string;
  label: string;
  featureGated?: boolean;
};

type CalendarAiWorkspaceOption = { id: string; label: string };

export type CalendarMenuBarSettings = {
  enabled: boolean;
  eventHorizonDays: number;
  includeAllDayEvents: boolean;
  includeEventsWithoutParticipants: boolean;
  includeEventsWithoutDetails: boolean;
  previewMinutesBeforeEvent:
    | "start"
    | "15"
    | "30"
    | "60"
    | "240"
    | "480"
    | "720"
    | "1440"
    | "always";
  showEventTitle: boolean;
  showEventTime: boolean;
};

export const DEFAULT_CALENDAR_MENU_BAR_SETTINGS: CalendarMenuBarSettings = {
  enabled: true,
  eventHorizonDays: 3,
  includeAllDayEvents: false,
  includeEventsWithoutParticipants: true,
  includeEventsWithoutDetails: true,
  previewMinutesBeforeEvent: "720",
  showEventTitle: true,
  showEventTime: true,
};

export type CalendarGlobalShortcutPlatform = CalendarShortcutPlatform;
export type CalendarGlobalShortcutSettings = CalendarGlobalShortcuts;
export type CalendarGlobalShortcutSettingsByPlatform =
  CalendarGlobalShortcutsByPlatform;
export type CalendarStartupSettingsState = CalendarStartupSettings;

export type CalendarUpcomingNotificationThreshold =
  | "none"
  | "start"
  | 1
  | 2
  | 3
  | 5;

export type CalendarUpcomingNotificationSound =
  | "none"
  | "blip"
  | "bell"
  | "tap";
export type CalendarNativeNotificationPlatform = "macos" | "windows";

export type CalendarNativeNotificationSettings = {
  eventInvitesEnabled: boolean;
  upcomingMeetingMinutes: CalendarUpcomingNotificationThreshold;
  upcomingMeetingSound: CalendarUpcomingNotificationSound;
};

export const DEFAULT_CALENDAR_NATIVE_NOTIFICATION_SETTINGS: CalendarNativeNotificationSettings =
  {
    eventInvitesEnabled: true,
    upcomingMeetingMinutes: 1,
    upcomingMeetingSound: "blip",
  };

export type CalendarGeneralSettingsPageProps = {
  settings: CalendarViewSettings;
  onSettingsChange: (patch: Partial<CalendarViewSettings>) => void;
  preferences?: Partial<CalendarGeneralSettingsPreferences> | undefined;
  timeFormatSystemLabel?: string | undefined;
  timeFormatCurrentTime?: string | undefined;
  timeFormatExamples?: Partial<Record<CalendarTimeFormat, string>> | undefined;
  openWeekStartOptions?: boolean | undefined;
  onPreferenceChange?:
    | ((
        key: CalendarGeneralSettingsPreferenceKey,
        value: CalendarGeneralSettingsPreferenceValue,
      ) => void)
    | undefined;
  locales?: CalendarSettingsLocaleOption[] | undefined;
  featureGatedLocalesEnabled?: boolean | undefined;
  mapProviders?: Array<{ id: CalendarMapProvider; label: string }> | undefined;
  aiWorkspace?:
    | {
        selectedId: string | null;
        workspaces: CalendarAiWorkspaceOption[];
        disabledWorkspaces?: CalendarAiWorkspaceOption[] | undefined;
        onChange: (workspaceId: string | null) => void | Promise<void>;
        onAddWorkspace?: (() => void) | undefined;
        heading?: string | undefined;
        label?: string | undefined;
        description?: string | undefined;
      }
    | undefined;
  onOpenShortcutHelp?:
    | ((topic: CalendarSettingsShortcutTopic) => void)
    | undefined;
  startupPlatform?: CalendarGlobalShortcutPlatform | undefined;
  startupSettings?: Partial<CalendarStartupSettingsState> | undefined;
  onStartupSettingsChange?:
    | ((patch: Partial<CalendarStartupSettingsState>) => void | Promise<void>)
    | undefined;
  menuBarEnabled?: boolean | undefined;
};

export type CalendarProfileSettings = {
  displayName: string;
  username?: string;
  usernamePlaceholder?: string;
  publicSchedulingUrl?: string;
  avatarUrl?: string | null;
  hasCustomAvatar?: boolean;
  fallbackAvatarUrl?: string | null;
  editProfileUrl?: string;
};

export type CalendarProfileSettingsUpdate = Partial<
  Pick<CalendarProfileSettings, "displayName" | "username">
>;

export type CalendarProfilePhotoUpload = (
  file: File,
  options?: { onUploaded?: (url: string) => void },
) => Promise<string>;

export type CalendarPrimaryAccountOption = {
  id: string;
  label: string;
  available: boolean;
};

export type CalendarProfileSettingsPageProps = {
  profile: CalendarProfileSettings;
  primaryAccountId?: string | null | undefined;
  primaryAccountOptions?: CalendarPrimaryAccountOption[] | undefined;
  onSetPrimaryAccount?: ((accountId: string) => Promise<void>) | undefined;
  onSaveUsername?: ((username: string) => Promise<void>) | undefined;
  onSaveProfile?:
    | ((patch: CalendarProfileSettingsUpdate) => Promise<void>)
    | undefined;
  /** Uploads and saves the chosen photo, resolving to its stored URL. */
  onUploadProfilePhoto?: CalendarProfilePhotoUpload | undefined;
  onRemoveProfilePhoto?: (() => Promise<void>) | undefined;
  onCheckUsernameAvailability?:
    | ((username: string) => Promise<boolean>)
    | undefined;
  onDeleteAccount?: (() => Promise<void>) | undefined;
  onClose: () => void;
  onDirtyChange?: ((dirty: boolean) => void) | undefined;
  closeAttempted?: boolean | undefined;
  onCloseAttemptHandled?: (() => void) | undefined;
  onDiscardChanges?: (() => void) | undefined;
  onKeepEditing?: (() => void) | undefined;
};

type CalendarMeetingNotesShortcutAction = "join-only" | "join-with-notes";
type CalendarMeetingNotesShortcutFilter =
  | "hostedByMe"
  | "hasNote"
  | "previouslyTranscribed"
  | "oneToOne";
type CalendarMeetingNotesShortcutFilters = Partial<
  Record<CalendarMeetingNotesShortcutFilter, boolean>
>;
export type CalendarMeetingNotesShortcutSelection = {
  action: CalendarMeetingNotesShortcutAction;
  filters?: CalendarMeetingNotesShortcutFilters;
};

export type CalendarSettingsCalendarAccount = {
  id: string;
  label: string;
  providerLabel: string;
  providerType?: "local" | "google_calendar" | undefined;
  providerEmail?: string | null;
  statusText?: string;
  accessRecovery?:
    | "reconnect"
    | "grant"
    | { kind: "reconnect" | "grant" }
    | { kind: "restricted"; message: string }
    | undefined;
  synchronizedCalendarCount?: number;
  holdGroupCount?: number;
  defaultMeetingNotesWorkspaceId?: string | null;
  meetingNotesShortcut?: {
    available: boolean;
    selection?: CalendarMeetingNotesShortcutSelection;
  };
  defaultConferencing?: {
    selectedId: string | null;
    options: Array<{ id: string; label: string }>;
  };
  calendars: Array<{
    id: string;
    name: string;
    visible: boolean;
    writeCapable?: boolean;
    color?: string;
    /** Listed here so it can come back, but not in the calendar list. */
    removedFromList?: boolean;
  }>;
};

export type CalendarAccountSettingsPageProps = {
  account: CalendarSettingsCalendarAccount | null;
  isLastCalendarAccount?: boolean | undefined;
  meetingNotesWorkspaces?: MeetingNotesWorkspaceSettings[] | undefined;
  onAccessRecovery?:
    | ((accountId: string, action: "reconnect" | "grant") => Promise<void>)
    | undefined;
  onDisconnectCalendarAccount?:
    | ((accountId: string) => Promise<void>)
    | undefined;
  onDisconnectComplete?: (() => void) | undefined;
  onVisibilityChange?:
    | ((calendarId: string, visible: boolean) => Promise<void>)
    | undefined;
  onDefaultMeetingNotesWorkspaceChange?:
    | ((accountId: string, workspaceId: string) => Promise<void>)
    | undefined;
  onDefaultConferencingChange?:
    | ((accountId: string, providerId: string | null) => Promise<void>)
    | undefined;
  defaultCalendarId?: string | null | undefined;
  onDefaultCalendarChange?: ((calendarId: string) => void) | undefined;
  calendarMenus?: Record<string, CalendarRowMenuData> | undefined;
  onAddWorkspace?: (() => void) | undefined;
  onManageWorkspaces?: (() => void) | undefined;
  onConfigureMeetingNotesWorkspace?:
    | ((workspaceId: string) => void)
    | undefined;
  onMeetingNotesShortcutChange?:
    | ((
        accountId: string,
        selection: CalendarMeetingNotesShortcutSelection,
      ) => Promise<void>)
    | undefined;
};

export type CalendarConferencingProvider = {
  id: string;
  label: string;
  selected: boolean;
  connected: boolean;
  statusText?: string | undefined;
  action?:
    | {
        kind: "connect" | "disconnect";
        label: string;
      }
    | undefined;
  learnMoreUrl?: string | undefined;
  configureUrl?: string | undefined;
  icon?: ReactNode;
};

export type CalendarCustomVideoLink = {
  id: string;
  label: string;
  url: string;
};

export type CalendarCustomVideoLinkInput = Omit<CalendarCustomVideoLink, "id">;

export type CalendarConferencingSettingsPageProps = {
  providers: CalendarConferencingProvider[];
  initialCustomLinkFormOpen?: boolean | undefined;
  onSelectProvider?: ((providerId: string) => void) | undefined;
  onProviderAction?:
    | ((providerId: string, action: "connect" | "disconnect") => Promise<void>)
    | undefined;
  onManageCalendarAccounts?: (() => void) | undefined;
  customVideoLinks: CalendarCustomVideoLink[];
  onCreateCustomVideoLink?:
    | ((input: CalendarCustomVideoLinkInput) => Promise<void>)
    | undefined;
  onUpdateCustomVideoLink?:
    | ((id: string, input: CalendarCustomVideoLinkInput) => Promise<void>)
    | undefined;
  onRemoveCustomVideoLink?: ((id: string) => Promise<void>) | undefined;
  customVideoLinkLearnMoreUrl?: string | undefined;
};

export type CalendarSettingsSidebarEntry = {
  id: string;
  label: string;
  hasDefaultLocalLabel?: boolean;
  icon?: ReactNode;
  /**
 * The signed-in account row, which shows a primary-account hint.
 */
  primary?: boolean;
  accessRecovery?: CalendarSettingsAccountAccessRecovery | undefined;
};

export type CalendarSettingsHostProps = {
  viewSettings: CalendarViewSettings;
  onViewSettingsChange: (patch: Partial<CalendarViewSettings>) => void;
  generalPreferences?: Partial<CalendarGeneralSettingsPreferences> | undefined;
  timeFormatSystemLabel?: string | undefined;
  timeFormatCurrentTime?: string | undefined;
  timeFormatExamples?: Partial<Record<CalendarTimeFormat, string>> | undefined;
  openWeekStartOptions?: boolean | undefined;
  /** Enable settings search; defaults to compact navigation without search. */
  enableSearch?: boolean | undefined;
  menuBarAvailable?: boolean | undefined;
  calendarDefaultCalendarId?: string | null | undefined;
  onCalendarDefaultCalendarChange?: ((calendarId: string) => void) | undefined;
  calendarMenus?: Record<string, CalendarRowMenuData> | undefined;
  /** Closes the whole Settings modal; the profile page leaves through it after Update, Delete or Discard. */
  onCloseSettings?: (() => void) | undefined;
  menuBarSettings?: Partial<CalendarMenuBarSettings> | undefined;
  onMenuBarSettingsChange?:
    | ((patch: Partial<CalendarMenuBarSettings>) => void)
    | undefined;
  startupPlatform?: CalendarGlobalShortcutPlatform | undefined;
  startupSettings?: Partial<CalendarStartupSettingsState> | undefined;
  onStartupSettingsChange?:
    | ((patch: Partial<CalendarStartupSettingsState>) => void | Promise<void>)
    | undefined;
  globalShortcutPlatform?: CalendarGlobalShortcutPlatform | undefined;
  globalShortcutsByPlatform?:
    | CalendarGlobalShortcutSettingsByPlatform
    | undefined;
  onGlobalShortcutChange?:
    | ((
        platform: CalendarGlobalShortcutPlatform,
        action: CalendarGlobalShortcutAction,
        shortcut: string | null,
      ) => void | Promise<void>)
    | undefined;
  onGeneralPreferenceChange?:
    | ((
        key: CalendarGeneralSettingsPreferenceKey,
        value: CalendarGeneralSettingsPreferenceValue,
      ) => void)
    | undefined;
  profile: CalendarProfileSettings;
  primaryAccountId?: string | null | undefined;
  primaryAccountOptions?: CalendarPrimaryAccountOption[] | undefined;
  onSetPrimaryAccount?: ((accountId: string) => Promise<void>) | undefined;
  onSaveUsername?: ((username: string) => Promise<void>) | undefined;
  onSaveProfile?:
    | ((patch: CalendarProfileSettingsUpdate) => Promise<void>)
    | undefined;
  onUploadProfilePhoto?: CalendarProfilePhotoUpload | undefined;
  onRemoveProfilePhoto?: (() => Promise<void>) | undefined;
  onCheckUsernameAvailability?:
    | ((username: string) => Promise<boolean>)
    | undefined;
  onDeleteAccount?: (() => Promise<void>) | undefined;
  conferencingProviders: CalendarConferencingProvider[];
  onSelectConferencingProvider?: ((providerId: string) => void) | undefined;
  onConferencingProviderAction?:
    | ((providerId: string, action: "connect" | "disconnect") => Promise<void>)
    | undefined;
  conferencingCustomVideoLinks: CalendarCustomVideoLink[];
  onManageCalendarAccounts?: (() => void) | undefined;
  onCreateCustomVideoLink?:
    | ((input: CalendarCustomVideoLinkInput) => Promise<void>)
    | undefined;
  onUpdateCustomVideoLink?:
    | ((id: string, input: CalendarCustomVideoLinkInput) => Promise<void>)
    | undefined;
  onRemoveCustomVideoLink?: ((id: string) => Promise<void>) | undefined;
  customVideoLinkLearnMoreUrl?: string | undefined;
  reminderSettings?: { href: string; label: string } | null | undefined;
  notificationPermission?: BrowserNotificationPermission | undefined;
  notificationHost?: string | undefined;
  onRequestNotificationPermission?:
    | (() => Promise<BrowserNotificationPermission>)
    | undefined;
  nativeNotificationPlatform?: CalendarNativeNotificationPlatform | undefined;
  eventInvitesSupported?: boolean | undefined;
  nativeNotificationSettings?: CalendarNativeNotificationSettings | undefined;
  onOpenNativeNotificationSettings?: (() => void) | undefined;
  onNativeNotificationSettingsChange?:
    | ((
        patch: Partial<CalendarNativeNotificationSettings>,
      ) => Promise<void> | void)
    | undefined;
  onPreviewNotificationSound?:
    | ((sound: Exclude<CalendarUpcomingNotificationSound, "none">) => void)
    | undefined;
  initialCustomLinkFormOpen?: boolean | undefined;
  locales?: CalendarSettingsLocaleOption[] | undefined;
  featureGatedLocalesEnabled?: boolean | undefined;
  mapProviders?: Array<{ id: CalendarMapProvider; label: string }> | undefined;
  aiWorkspace?: CalendarGeneralSettingsPageProps["aiWorkspace"];
  agentPanel?: ReactNode;
  agentToggle?: ReactNode;
  meetingNotesWorkspaces?: MeetingNotesWorkspaceSettings[] | undefined;
  onDefaultMeetingDatabaseChange?:
    | ((workspaceId: string, databaseId: string | null) => Promise<void> | void)
    | undefined;
  onReconnectMeetingNotesWorkspace?:
    | ((workspaceId: string) => Promise<void>)
    | undefined;
  onDisconnectMeetingNotesWorkspace?:
    | ((workspaceId: string) => Promise<void>)
    | undefined;
  onMeetingNotesAutoShareChange?:
    | ((workspaceId: string, enabled: boolean) => Promise<void> | void)
    | undefined;
  calendarAccounts?: CalendarSettingsSidebarEntry[] | undefined;
  googleCalendarConnected?: boolean | undefined;
  calendarAccount?: CalendarSettingsCalendarAccount | null | undefined;
  onCalendarAccessRecovery?:
    | ((accountId: string, action: "reconnect" | "grant") => Promise<void>)
    | undefined;
  onDisconnectCalendarAccount?:
    | ((accountId: string) => Promise<void>)
    | undefined;
  onCalendarVisibilityChange?:
    | ((calendarId: string, visible: boolean) => Promise<void>)
    | undefined;
  onCalendarDefaultConferencingChange?:
    | ((accountId: string, providerId: string | null) => Promise<void>)
    | undefined;
  onCalendarDefaultMeetingNotesWorkspaceChange?:
    | ((accountId: string, workspaceId: string) => Promise<void>)
    | undefined;
  onCalendarMeetingNotesShortcutChange?:
    | ((
        accountId: string,
        selection: CalendarMeetingNotesShortcutSelection,
      ) => Promise<void>)
    | undefined;
  workspaces?: CalendarSettingsSidebarEntry[] | undefined;
  onCalendarAccountSelect?: ((accountId: string) => void) | undefined;
  onAddCalendarAccount?: (() => void) | undefined;
  onWorkspaceSelect?: ((workspaceId: string) => void) | undefined;
  onAddWorkspace?: (() => void) | undefined;
  onOpenShortcutHelp?:
    | ((topic: CalendarSettingsShortcutTopic) => void)
    | undefined;
};

const weekDays: Array<{ value: CalendarWeekStartsOn; key: string }> = [
  { value: 0, key: "sunday" },
  { value: 1, key: "monday" },
  { value: 2, key: "tuesday" },
  { value: 3, key: "wednesday" },
  { value: 4, key: "thursday" },
  { value: 5, key: "friday" },
  { value: 6, key: "saturday" },
];

const meetingThresholds: Array<{
  value: CalendarMeetingThreshold;
  label: string;
}> = [
  { value: 30, label: "30 minutes before meeting" },
  { value: 60, label: "1 hour before meeting" },
  { value: 240, label: "4 hours before meeting" },
  { value: 480, label: "8 hours before meeting" },
  { value: 720, label: "12 hours before meeting" },
  { value: "always", label: "Always" },
];

export function CalendarGeneralSettingsPage({
  settings,
  onSettingsChange,
  preferences,
  timeFormatSystemLabel,
  timeFormatCurrentTime,
  timeFormatExamples,
  openWeekStartOptions = false,
  onPreferenceChange,
  locales,
  featureGatedLocalesEnabled = false,
  mapProviders,
  aiWorkspace,
  onOpenShortcutHelp,
  startupPlatform = "macos",
  startupSettings: savedStartupSettings,
  onStartupSettingsChange,
  menuBarEnabled = DEFAULT_CALENDAR_MENU_BAR_SETTINGS.enabled,
}: CalendarGeneralSettingsPageProps) {
  const t = useT();
  const { setTheme, theme } = useTheme();
  const selectedTheme = theme ?? "dark";
  const house = useIsHouseSkin();
  const ThemeGroup = house ? RadioGroup : "fieldset";
  const themeOptions = [
    {
      value: "system",
      label: t("calendarStudio.settings.themeSystem", { defaultValue: "Auto" }),
    },
    {
      value: "light",
      label: t("calendarStudio.settings.themeLight", {
        defaultValue: "Light mode",
      }),
    },
    {
      value: "dark",
      label: t("calendarStudio.settings.themeDark", {
        defaultValue: "Dark mode",
      }),
    },
  ] as const;
  function chooseTheme(value: unknown) {
    if (value !== "system" && value !== "light" && value !== "dark") return;
    setTheme(value);
    onSettingsChange({ interfaceTheme: value });
  }
  const startupSettings = {
    ...getDefaultCalendarStartupSettings(startupPlatform),
    ...savedStartupSettings,
  };
  const startupAvailable = onStartupSettingsChange !== undefined;
  const updateStartupSettings = (
    patch: Partial<CalendarStartupSettingsState>,
  ) => {
    try {
      const result = onStartupSettingsChange?.(patch);
      if (result && typeof result.then === "function") {
        void result.catch(() =>
          sonnerToast.error(
            t("calendarStudio.settings.menuBar.startupSaveFailed", {
              defaultValue: "The startup preference could not be saved.",
            }),
          ),
        );
      }
    } catch {
      sonnerToast.error(
        t("calendarStudio.settings.menuBar.startupSaveFailed", {
          defaultValue: "The startup preference could not be saved.",
        }),
      );
    }
  };
  const aiHeading =
    aiWorkspace?.heading ??
    t("calendarStudio.settings.ai.title", { defaultValue: "AI settings" });
  const aiWorkspaceLabel =
    aiWorkspace?.label ??
    t("calendarStudio.settings.aiWorkspace.title", {
      defaultValue: "AI workspace",
    });
  const aiWorkspaceDescription =
    aiWorkspace?.description ??
    t("calendarStudio.settings.aiWorkspace.description", {
      defaultValue: "Choose the workspace that provides your AI features.",
    });
  const localeOptions = useMemo(() => {
    if (!locales?.length) return [];
    const selectedLocale = preferences?.locale;
    const visible = locales.filter(
      (locale) =>
        !locale.featureGated ||
        featureGatedLocalesEnabled ||
        locale.id === selectedLocale,
    );
    const selected = visible.find((locale) => locale.id === selectedLocale);
    return selected
      ? [selected, ...visible.filter((locale) => locale.id !== selected.id)]
      : visible;
  }, [featureGatedLocalesEnabled, locales, preferences?.locale]);
  const updateAiWorkspace = (workspaceId: string) => {
    try {
      const result = aiWorkspace?.onChange(workspaceId);
      if (result && typeof result.then === "function") {
        void result.catch(() =>
          sonnerToast.error(t("calendarStudio.changeFailed")),
        );
      }
    } catch {
      sonnerToast.error(t("calendarStudio.changeFailed"));
    }
  };
  const aiWorkspaceCount =
    (aiWorkspace?.workspaces.length ?? 0) +
    (aiWorkspace?.disabledWorkspaces?.length ?? 0);

  return (
    <div className="calendar-settings-page" data-settings-page="general">
      <section
        aria-labelledby="calendar-settings-view-title"
        className="calendar-settings-section"
      >
        <h2
          className="calendar-settings-heading"
          id="calendar-settings-view-title"
        >
          {t("calendarStudio.calendarViewSettings")}
        </h2>
        <div className="calendar-settings-switch-list">
          <SettingsSwitchRow
            checked={settings.showWeekends}
            id="calendar-settings-weekends"
            label={t("calendarStudio.weekends")}
            onCheckedChange={(checked) =>
              onSettingsChange(calendarWeekendSettingsPatch(settings, checked))
            }
          />
          <SettingsSwitchRow
            checked={settings.showDeclinedEvents}
            id="calendar-settings-declined-events"
            label={t("calendarStudio.declinedEvents")}
            onCheckedChange={(checked) =>
              onSettingsChange({ showDeclinedEvents: checked })
            }
          />
          <SettingsSwitchRow
            checked={settings.showWeekNumbers}
            id="calendar-settings-week-numbers"
            label={t("calendarStudio.weekNumbers")}
            onCheckedChange={(checked) =>
              onSettingsChange({ showWeekNumbers: checked })
            }
          />
        </div>
        <div className="calendar-settings-field">
          <label
            className="calendar-settings-field-label"
            htmlFor="calendar-settings-week-start"
          >
            {t("calendarStudio.startWeekOn")}
          </label>
          <CalendarChoice
            defaultOpen={openWeekStartOptions}
            onValueChange={(value) =>
              onSettingsChange({
                weekStartsOn: Number(value) as CalendarWeekStartsOn,
                weekStartsOnSystem: false,
              })
            }
            value={String(settings.weekStartsOn)}
            originalLabel
            label={t("calendarStudio.startWeekOn")}
            className="calendar-settings-select"
            id="calendar-settings-week-start"
            originalContent={{
              align: "center",
              className: "calendar-settings-week-start-menu",
              sideOffset: 0,
            }}
            items={weekDays.map(({ key, value }) => ({
              value: String(value),
              label: t(`calendarStudio.scheduling.weekdays.${key}`),
            }))}
          />
        </div>
        <p className="calendar-settings-description calendar-settings-description-spaced">
          {t("calendarStudio.settings.viewDescription", {
            defaultValue:
              "Choose a view and how many days to show from the calendar grid.",
          })}
        </p>
        {onOpenShortcutHelp ? (
          <ShortcutHelpButton
            onClick={() => onOpenShortcutHelp("calendar-view")}
          >
            {t("calendarStudio.settings.viewShortcutList", {
              defaultValue: "List of all calendar view keyboard shortcuts",
            })}
          </ShortcutHelpButton>
        ) : null}
      </section>

      {preferences?.todayAction !== undefined && onPreferenceChange ? (
        <section
          aria-labelledby="calendar-settings-navigation-title"
          className="calendar-settings-section"
        >
          <h2
            className="calendar-settings-heading"
            id="calendar-settings-navigation-title"
          >
            {t("calendarStudio.calendarNavigation")}
          </h2>
          <div className="calendar-settings-field">
            <div className="calendar-settings-field-label">
              {t("calendarStudio.settings.todayActionLabelStart", {
                defaultValue: "Press",
              })}{" "}
              <kbd>T</kbd>{" "}
              {t("calendarStudio.settings.todayActionLabelEnd", {
                defaultValue: "to:",
              })}
            </div>
            <CalendarChoice
              onValueChange={(value) =>
                onPreferenceChange("todayAction", value as CalendarTodayAction)
              }
              value={preferences.todayAction}
              originalLabel
              label={`${t("calendarStudio.settings.todayActionLabelStart", {
                defaultValue: "Press",
              })} t ${t("calendarStudio.settings.todayActionLabelEnd", {
                defaultValue: "to:",
              })}`}
              className="calendar-settings-select"
              items={[
                {
                  value: "go-to-today",
                  label: t("calendarStudio.settings.goToToday", {
                    defaultValue: "Go to today",
                  }),
                },
                {
                  value: "align-today",
                  label: t("calendarStudio.settings.alignToday", {
                    defaultValue: "Align today in view",
                  }),
                },
              ]}
            />
          </div>
          <p
            className="calendar-settings-description calendar-settings-description-spaced"
            data-testid="today-action-hint"
          >
            {renderShortcutHint(
              t(
                preferences.todayAction === "go-to-today"
                  ? "calendarStudio.settings.alignTodayHint"
                  : "calendarStudio.settings.goToTodayHint",
                {
                  shortcut: "\u0000",
                },
              ),
              [calendarShortcutOptionKeyLabel(), "T"],
            )}
          </p>
          {onOpenShortcutHelp ? (
            <ShortcutHelpButton
              onClick={() => onOpenShortcutHelp("calendar-navigation")}
            >
              {t("calendarStudio.settings.navigationShortcutList", {
                defaultValue:
                  "List of all calendar navigation keyboard shortcuts",
              })}
            </ShortcutHelpButton>
          ) : null}
        </section>
      ) : null}

      {preferences?.upcomingMeetingThresholdMinutes !== undefined &&
      onPreferenceChange ? (
        <section
          aria-labelledby="calendar-settings-meetings-title"
          className="calendar-settings-section"
          id="calendar-settings-meetings-section"
        >
          <h2
            className="calendar-settings-heading"
            id="calendar-settings-meetings-title"
          >
            {t("calendarStudio.settings.meetingsTitle", {
              defaultValue: "Meetings",
            })}
          </h2>
          <p className="calendar-settings-description">
            {t("calendarStudio.settings.meetingsDescription", {
              defaultValue: "Events with participants are considered meetings.",
            })}
          </p>
          <div className="calendar-settings-field">
            <label
              className="calendar-settings-field-label"
              htmlFor="calendar-settings-meeting-threshold"
            >
              {t("calendarStudio.settings.meetingThresholdLabel", {
                defaultValue: "Show upcoming meeting in context panel:",
              })}
            </label>
            <CalendarChoice
              onValueChange={(value) =>
                onPreferenceChange(
                  "upcomingMeetingThresholdMinutes",
                  value === "always"
                    ? "always"
                    : (Number(value) as 30 | 60 | 240 | 480 | 720),
                )
              }
              value={String(preferences.upcomingMeetingThresholdMinutes)}
              originalLabel
              label={t("calendarStudio.settings.meetingThresholdLabel", {
                defaultValue: "Show upcoming meeting in context panel:",
              })}
              className="calendar-settings-select"
              id="calendar-settings-meeting-threshold"
              items={meetingThresholds.map(({ value, label }) => ({
                value: String(value),
                label: formatMeetingThresholdOption(
                  t(
                    `calendarStudio.settings.meetingThreshold.${String(value)}`,
                    { defaultValue: label },
                  ),
                ),
              }))}
            />
          </div>
        </section>
      ) : null}

      {aiWorkspace ? (
        <>
          <h2
            className="calendar-settings-heading"
            id="calendar-settings-ai-title"
          >
            {aiHeading}
          </h2>
          <section
            aria-label={aiWorkspaceLabel}
            className="calendar-settings-section calendar-settings-ai-workspace-section"
          >
            <div className="calendar-settings-ai-workspace-row">
              <div className="calendar-settings-ai-workspace-copy">
                <label
                  className="calendar-settings-ai-workspace-label"
                  htmlFor="calendar-settings-ai-workspace"
                >
                  {aiWorkspaceLabel}
                </label>
                <p className="calendar-settings-ai-workspace-description">
                  {aiWorkspaceDescription}
                </p>
              </div>
              {aiWorkspaceCount > 0 ? (
                <CalendarChoice
                  onValueChange={updateAiWorkspace}
                  value={
                    aiWorkspace.workspaces.some(
                      ({ id }) => id === aiWorkspace.selectedId,
                    )
                      ? (aiWorkspace.selectedId ?? "")
                      : ""
                  }
                  label={aiWorkspaceLabel}
                  className="calendar-settings-select"
                  id="calendar-settings-ai-workspace"
                  placeholder={t(
                    "calendarStudio.settings.aiWorkspace.placeholder",
                    { defaultValue: "Select workspace" },
                  )}
                  markWorkspaceOptions
                  items={[
                    ...aiWorkspace.workspaces.map(({ id, label }) => ({
                      value: id,
                      label,
                    })),
                    ...(aiWorkspace.disabledWorkspaces ?? []).map(
                      ({ id, label }) => ({ value: id, label, disabled: true }),
                    ),
                  ]}
                />
              ) : null}
              {aiWorkspace.onAddWorkspace ? (
                <Button
                  onClick={aiWorkspace.onAddWorkspace}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  {t("calendarStudio.settings.addWorkspace", {
                    defaultValue: "Add workspace",
                  })}
                </Button>
              ) : null}
            </div>
          </section>
        </>
      ) : null}

      {preferences?.locale !== undefined &&
      localeOptions.length > 0 &&
      onPreferenceChange ? (
        <SettingsSelectSection
          id="calendar-settings-language"
          label={t("calendarStudio.settings.language", {
            defaultValue: "Language",
          })}
          hideFieldLabel
          markLocaleOptions
          onValueChange={(value) => onPreferenceChange("locale", value)}
          options={localeOptions}
          description={t("calendarStudio.settings.languageDescription", {
            defaultValue: "Changing your language will refresh the app.",
          })}
          title={t("calendarStudio.settings.language", {
            defaultValue: "Language",
          })}
          value={preferences.locale}
        />
      ) : null}

      {preferences?.timeFormat !== undefined && onPreferenceChange ? (
        <SettingsSelectSection
          id="calendar-settings-time-format"
          label={t("calendarStudio.settings.timeFormat", {
            defaultValue: "Time format",
          })}
          hideFieldLabel
          onValueChange={(value) =>
            onPreferenceChange("timeFormat", value as CalendarTimeFormat)
          }
          options={[
            {
              id: "system",
              label: formatTimeFormatOption(
                timeFormatSystemLabel ??
                  t("calendarStudio.settings.timeFormatSystem", {
                    defaultValue: "System",
                  }),
                timeFormatExamples?.system ?? timeFormatCurrentTime,
              ),
            },
            {
              id: "12-hour",
              label: formatTimeFormatOption(
                t("calendarStudio.settings.timeFormatTwelveHour", {
                  defaultValue: "12-hour time",
                }),
                timeFormatExamples?.["12-hour"],
              ),
            },
            {
              id: "24-hour",
              label: formatTimeFormatOption(
                t("calendarStudio.settings.timeFormatTwentyFourHour", {
                  defaultValue: "24-hour time",
                }),
                timeFormatExamples?.["24-hour"],
              ),
            },
          ]}
          title={t("calendarStudio.settings.timeFormat", {
            defaultValue: "Time format",
          })}
          value={preferences.timeFormat}
        />
      ) : null}

      {preferences?.confirmSystemTimeZoneChange !== undefined &&
      onPreferenceChange ? (
        <section
          aria-labelledby="calendar-settings-time-zone-title"
          className="calendar-settings-section"
          id="calendar-settings-time-zone-section"
        >
          <h2
            className="calendar-settings-heading"
            id="calendar-settings-time-zone-title"
          >
            {t("calendarStudio.settings.timeZones", {
              defaultValue: "Time zones",
            })}
          </h2>
          <p className="calendar-settings-description">
            {t("calendarStudio.settings.timeZonesDescription", {
              defaultValue: "Configure your time zones directly on the grid.",
            })}
          </p>
          <p className="calendar-settings-description">
            {t("calendarStudio.settings.timeZonesShortcutHintStart", {
              defaultValue: "Hint: Press",
            })}{" "}
            <kbd>z</kbd>{" "}
            {t("calendarStudio.settings.timeZonesShortcutHintEnd", {
              defaultValue: "to travel to a different time zone.",
            })}
          </p>
          <SettingsSwitchRow
            checked={preferences.confirmSystemTimeZoneChange}
            id="calendar-settings-confirm-zone-change"
            label={t("calendarStudio.settings.askToChangeTimeZone", {
              defaultValue: "Ask to change time zone to new locations",
            })}
            onCheckedChange={(checked) =>
              onPreferenceChange("confirmSystemTimeZoneChange", checked)
            }
            control="checkbox"
          />
        </section>
      ) : null}

      <CalendarWorldClockSettings
        settings={settings}
        onSettingsChange={onSettingsChange}
      />

      <CalendarWorkingHoursSettings
        settings={settings}
        onSettingsChange={onSettingsChange}
      />

      {preferences?.mapProvider !== undefined &&
      mapProviders?.length &&
      onPreferenceChange ? (
        <SettingsSelectSection
          id="calendar-settings-map-provider"
          label={t("calendarStudio.settings.mapProvider", {
            defaultValue: "Open location links in:",
          })}
          onValueChange={(value) =>
            onPreferenceChange("mapProvider", value as CalendarMapProvider)
          }
          options={mapProviders}
          title={t("calendarStudio.settings.location", {
            defaultValue: "Location",
          })}
          value={preferences.mapProvider}
        />
      ) : null}

      <section
        aria-labelledby="calendar-settings-theme-title"
        className={`calendar-settings-section${
          startupAvailable ? "" : " calendar-settings-section-last"
        }`}
      >
        <h2
          className="calendar-settings-heading"
          id="calendar-settings-theme-title"
        >
          {t("calendarStudio.settings.theme", { defaultValue: "Theme" })}
        </h2>
        <ThemeGroup
          aria-labelledby="calendar-settings-theme-title"
          className="calendar-settings-theme-group"
          {...(house
            ? {
                name: "calendar-settings-theme",
                value: selectedTheme,
                onValueChange: chooseTheme,
              }
            : {})}
        >
          {themeOptions.map(({ value, label }) => (
            <label
              key={value}
              className={
                house
                  ? "calendar-settings-theme-choice"
                  : "calendar-settings-theme-option"
              }
            >
              {house ? (
                <Radio
                  value={value}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") event.currentTarget.blur();
                  }}
                />
              ) : (
                <input
                  checked={selectedTheme === value}
                  name="calendar-settings-theme"
                  onChange={() => chooseTheme(value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") event.currentTarget.blur();
                  }}
                  type="radio"
                  value={value}
                />
              )}
              <span>{label}</span>
            </label>
          ))}
        </ThemeGroup>
      </section>

      {startupAvailable ? (
        <section
          aria-labelledby="calendar-settings-startup-title"
          className="calendar-settings-section calendar-settings-section-last"
          id="calendar-settings-startup"
        >
          <h2
            className="calendar-settings-heading"
            id="calendar-settings-startup-title"
          >
            {t("calendarStudio.settings.menuBar.systemStartup", {
              defaultValue: "System startup",
            })}
          </h2>
          <div className="calendar-settings-switch-list">
            <SettingsSwitchRow
              checked={startupSettings.openCalendarAtStartup}
              disabled={isCalendarStartupSettingDisabled(
                "openCalendarAtStartup",
                startupAvailable,
                startupSettings,
                menuBarEnabled,
              )}
              id="calendar-settings-open-calendar-at-startup"
              label={t(
                "calendarStudio.settings.menuBar.openCalendarAtStartup",
                { defaultValue: "Open calendar at startup" },
              )}
              onCheckedChange={(openCalendarAtStartup) =>
                updateStartupSettings({ openCalendarAtStartup })
              }
            />
            <SettingsSwitchRow
              checked={startupSettings.startMenuBarAtStartup}
              disabled={isCalendarStartupSettingDisabled(
                "startMenuBarAtStartup",
                startupAvailable,
                startupSettings,
                menuBarEnabled,
              )}
              id="calendar-settings-menu-bar-at-startup"
              label={t(
                "calendarStudio.settings.menuBar.startMenuBarAtStartup",
                { defaultValue: "Start menu bar calendar at startup" },
              )}
              onCheckedChange={(startMenuBarAtStartup) =>
                updateStartupSettings({ startMenuBarAtStartup })
              }
            />
          </div>
        </section>
      ) : null}
    </div>
  );
}

function SettingsSelectSection({
  description,
  hideFieldLabel = false,
  id,
  label,
  markLocaleOptions = false,
  onValueChange,
  options,
  title,
  value,
}: {
  description?: ReactNode;
  hideFieldLabel?: boolean;
  id: string;
  label: string;
  markLocaleOptions?: boolean;
  onValueChange: (value: string) => void;
  options: Array<{ id: string; label: ReactNode }>;
  title: string;
  value: string;
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="calendar-settings-section"
      id={`${id}-section`}
    >
      <h2 className="calendar-settings-heading" id={`${id}-title`}>
        {title}
      </h2>
      <div className="calendar-settings-field">
        <label
          className={`calendar-settings-field-label${
            hideFieldLabel ? " sr-only" : ""
          }`}
          htmlFor={id}
        >
          {label}
        </label>
        <CalendarChoice
          id={id}
          label={label}
          className="calendar-settings-select"
          onValueChange={onValueChange}
          value={value}
          originalContent={{ className: "calendar-settings-select-menu" }}
          markLocaleOptions={markLocaleOptions}
          items={options.map((option) => ({
            value: option.id,
            label: option.label,
          }))}
        />
      </div>
      {description ? (
        <p className="calendar-settings-description calendar-settings-description-spaced">
          {description}
        </p>
      ) : null}
    </section>
  );
}

function renderShortcutHint(
  template: string,
  keys: readonly string[],
): ReactNode {
  const parts = template.split("\u0000");
  if (parts.length !== 2) return template;
  return (
    <>
      {parts[0]}
      <span className="calendar-settings-shortcut-keys">
        {keys.map((key, index) => (
          <Fragment key={`${key}-${index}`}>
            <kbd>{key}</kbd>
          </Fragment>
        ))}
      </span>
      {parts[1]}
    </>
  );
}

function formatMeetingThresholdOption(label: string): ReactNode {
  const suffix = " before meeting";
  if (!label.endsWith(suffix)) return label;
  const duration = label.slice(0, -suffix.length);
  return (
    <span className="calendar-settings-time-format-value">
      <span>{duration}</span>{" "}
      <span className="calendar-settings-time-format-current">
        before meeting
      </span>
    </span>
  );
}

function formatTimeFormatOption(
  label: string,
  currentTime?: string,
): ReactNode {
  if (!currentTime) return label;
  return (
    <span className="calendar-settings-time-format-value">
      <span>{label}</span>
      <span className="calendar-settings-time-format-current">
        {currentTime}
      </span>
    </span>
  );
}

export function CalendarNotificationsSettingsPage({
  reminderSettings,
  notificationPermission,
  notificationHost,
  onRequestPermission,
  eventInvitesEnabled = true,
  onEventInvitesEnabledChange,
  nativeNotificationPlatform,
  eventInvitesSupported = false,
  menuBarEnabled = false,
  nativeNotificationSettings,
  onOpenNativeNotificationSettings,
  onNativeNotificationSettingsChange,
  onPreviewNotificationSound,
}: {
  reminderSettings?: { href: string; label: string } | null | undefined;
  notificationPermission?: BrowserNotificationPermission | undefined;
  notificationHost?: string | undefined;
  onRequestPermission?:
    | (() => Promise<BrowserNotificationPermission>)
    | undefined;
  eventInvitesEnabled?: boolean | undefined;
  onEventInvitesEnabledChange?: ((enabled: boolean) => void) | undefined;
  nativeNotificationPlatform?: CalendarNativeNotificationPlatform | undefined;
  eventInvitesSupported?: boolean | undefined;
  menuBarEnabled?: boolean | undefined;
  nativeNotificationSettings?: CalendarNativeNotificationSettings | undefined;
  onOpenNativeNotificationSettings?: (() => void) | undefined;
  onNativeNotificationSettingsChange?:
    | ((
        patch: Partial<CalendarNativeNotificationSettings>,
      ) => Promise<void> | void)
    | undefined;
  onPreviewNotificationSound?:
    | ((sound: Exclude<CalendarUpcomingNotificationSound, "none">) => void)
    | undefined;
}) {
  const t = useT();
  const [permission, setPermission] = useState<BrowserNotificationPermission>(
    notificationPermission ?? "default",
  );
  const [isRequestingPermission, setIsRequestingPermission] = useState(false);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [nativeSettings, setNativeSettings] = useState(
    nativeNotificationSettings ?? DEFAULT_CALENDAR_NATIVE_NOTIFICATION_SETTINGS,
  );
  const nativeSettingsRef = useRef(nativeSettings);
  const [isSavingNativeSettings, setIsSavingNativeSettings] = useState(false);
  const [nativeSettingsError, setNativeSettingsError] = useState<string | null>(
    null,
  );
  const showNativeSettings =
    nativeNotificationPlatform !== undefined &&
    nativeNotificationSettings !== undefined &&
    onNativeNotificationSettingsChange !== undefined;

  useEffect(() => {
    if (nativeNotificationSettings) {
      nativeSettingsRef.current = nativeNotificationSettings;
      setNativeSettings(nativeNotificationSettings);
    }
  }, [
    nativeNotificationSettings?.eventInvitesEnabled,
    nativeNotificationSettings?.upcomingMeetingMinutes,
    nativeNotificationSettings?.upcomingMeetingSound,
  ]);

  useEffect(() => {
    if (notificationPermission !== undefined) {
      setPermission(notificationPermission);
      if (notificationPermission !== "default") setPermissionError(null);
      return;
    }
    if (nativeNotificationPlatform !== undefined) {
      return;
    }
    const refreshPermission = () => {
      const nextPermission = readBrowserNotificationPermission();
      setPermission(nextPermission);
      if (nextPermission !== "default") setPermissionError(null);
    };
    refreshPermission();
    window.addEventListener("focus", refreshPermission);
    return () => window.removeEventListener("focus", refreshPermission);
  }, [nativeNotificationPlatform, notificationPermission]);

  const requestBrowserPermission = async () => {
    if (permission !== "default" || !supportsBrowserNotifications()) return;

    setIsRequestingPermission(true);
    setPermissionError(null);
    try {
      setPermission(
        onRequestPermission
          ? await onRequestPermission()
          : await window.Notification.requestPermission(),
      );
    } catch {
      setPermissionError(
        t(/* i18n-key-ignore */ "calendarStudio.settings.notifications.permissionRequestError", {
          defaultValue:
            "Browser notification permission could not be requested.",
        }),
      );
    } finally {
      setIsRequestingPermission(false);
    }
  };

  const notificationStatus = getBrowserNotificationStatus(
    permission,
    notificationHost ?? getCurrentHost(),
  );
  const statusMessage = t(notificationStatus.translationKey, {
    defaultValue: notificationStatus.defaultMessage,
    host: notificationHost ?? getCurrentHost(),
  });
  const nativeStatusMessage =
    nativeNotificationPlatform === "windows"
      ? t("calendarStudio.settings.notifications.windowsGuidance", {
          defaultValue:
            "Allow Calendar notifications in Windows Settings and turn on banners to see alerts on screen.",
        })
      : t("calendarStudio.settings.notifications.macosGuidance", {
          defaultValue:
            "In System Preferences, allow Calendar notifications and choose “Alerts” to keep them visible until you close them.",
        });
  const nativeStatusTooltip =
    nativeNotificationPlatform === "windows"
      ? t("calendarStudio.settings.notifications.windowsStatusTooltip", {
          defaultValue:
            "Calendar alerts appear at the lower right. “Focus assist” hides them, and disabling notifications turns off event reminders.",
        })
      : t("calendarStudio.settings.notifications.macosStatusTooltip", {
          defaultValue:
            "Calendar alerts appear at the upper right. “Do Not Disturb” hides them, and disabling notifications turns off event reminders.",
        });
  const reminderSettingsLink = reminderSettings ?? {
    href: "https://calendar.google.com/calendar/r/settings",
    label: t(/* i18n-key-ignore */ "calendarStudio.settings.notifications.googleSettingsLink", {
      defaultValue: "Google Calendar Settings",
    }),
  };
  const updateNativeSettings = async (
    patch: Partial<CalendarNativeNotificationSettings>,
  ) => {
    if (!nativeNotificationSettings || !onNativeNotificationSettingsChange) {
      return;
    }
    const previous = nativeSettingsRef.current;
    const next = { ...previous, ...patch };
    nativeSettingsRef.current = next;
    setNativeSettings(next);
    setIsSavingNativeSettings(true);
    setNativeSettingsError(null);
    try {
      await onNativeNotificationSettingsChange(patch);
      const sound = patch.upcomingMeetingSound;
      if (
        sound &&
        sound !== "none" &&
        sound !== previous.upcomingMeetingSound
      ) {
        onPreviewNotificationSound?.(sound);
      }
    } catch {
      const reverted = { ...nativeSettingsRef.current };
      for (const key of Object.keys(patch) as Array<
        keyof CalendarNativeNotificationSettings
      >) {
        Object.assign(reverted, { [key]: previous[key] });
      }
      nativeSettingsRef.current = reverted;
      setNativeSettings(reverted);
      setNativeSettingsError(
        t("calendarStudio.settings.notifications.nativeUpdateError", {
          defaultValue:
            "Notification settings could not be updated. Try again.",
        }),
      );
    } finally {
      setIsSavingNativeSettings(false);
    }
  };

  return (
    <div className="calendar-settings-page" data-settings-page="notifications">
      <section
        aria-labelledby="calendar-settings-system-notifications-title"
        className={`calendar-settings-section${showNativeSettings || reminderSettingsLink ? "" : " calendar-settings-section-last"}`}
      >
        <h2
          className="calendar-settings-heading"
          id="calendar-settings-system-notifications-title"
        >
          {nativeNotificationPlatform === undefined
            ? t("calendarStudio.settings.notifications.browserTitle", {
                defaultValue: "Browser notifications",
              })
            : nativeNotificationPlatform === "windows"
              ? t("calendarStudio.settings.notifications.windowsTitle", {
                  defaultValue: "Windows notifications",
                })
              : t("calendarStudio.settings.notifications.macosTitle", {
                  defaultValue: "macOS notifications",
                })}
        </h2>
        <p aria-live="polite" className="calendar-settings-description">
          {nativeNotificationPlatform === undefined
            ? statusMessage
            : nativeStatusMessage}
          {nativeNotificationPlatform !== undefined ? (
            <span
              aria-label={nativeStatusTooltip}
              className="calendar-settings-inline-info"
              role="img"
              title={nativeStatusTooltip}
            >
              <IconInfoCircle aria-hidden="true" size={16} stroke={1.5} />
            </span>
          ) : null}
        </p>
        {nativeNotificationPlatform !== undefined &&
        onOpenNativeNotificationSettings ? (
          <Button
            className="calendar-settings-action-link"
            onClick={onOpenNativeNotificationSettings}
            size="sm"
            type="button"
            variant="link"
          >
            {nativeNotificationPlatform === "windows"
              ? t(
                  "calendarStudio.settings.notifications.windowsSystemSettings",
                  { defaultValue: "System Settings" },
                )
              : t("calendarStudio.settings.notifications.macosSystemSettings", {
                  defaultValue: "System Preferences",
                })}
            <IconChevronRight aria-hidden="true" size={18} stroke={1.8} />
          </Button>
        ) : nativeNotificationPlatform === undefined &&
          notificationStatus.canRequest ? (
          <Button
            className="calendar-settings-action-link"
            disabled={isRequestingPermission}
            onClick={() => void requestBrowserPermission()}
            size="sm"
            type="button"
            variant="link"
          >
            {isRequestingPermission
              ? t(/* i18n-key-ignore */ "calendarStudio.settings.notifications.enabling", {
                  defaultValue: "Enabling notifications…",
                })
              : t(/* i18n-key-ignore */ "calendarStudio.settings.notifications.enable", {
                  defaultValue: "Enable notifications",
                })}
            <IconChevronRight aria-hidden="true" size={18} stroke={1.8} />
          </Button>
        ) : null}
        {}
        {nativeNotificationPlatform === undefined &&
        notificationStatus.outboundHref ? (
          <SettingsLink
            className="calendar-settings-action-link calendar-settings-external-link"
            href={notificationStatus.outboundHref}
            rel="noreferrer"
            target="_blank"
          >
            {t("calendarStudio.settings.notifications.blockedHelpTitle", {
              defaultValue: "Learn how to enable browser notifications",
            })}
            <IconArrowUpRight aria-hidden="true" size={16} stroke={1} />
          </SettingsLink>
        ) : null}
        {permissionError ? (
          <p aria-live="assertive" className="calendar-settings-error">
            {permissionError}
          </p>
        ) : null}
      </section>

      <section
        aria-labelledby="calendar-settings-default-reminders-title"
        className={`calendar-settings-section${showNativeSettings || eventInvitesSupported ? "" : " calendar-settings-section-last"}`}
      >
        <h2
          className="calendar-settings-heading"
          id="calendar-settings-default-reminders-title"
        >
          {t(/* i18n-key-ignore */ "calendarStudio.settings.notifications.remindersTitle", {
            defaultValue: "Default event reminders",
          })}
        </h2>
        <p className="calendar-settings-description">
          {t(/* i18n-key-ignore */ "calendarStudio.settings.notifications.remindersDescription", {
            defaultValue:
              "Each calendar has its own reminders. Open “Settings for my calendars”, then “Event notifications”.",
          })}
        </p>
        <SettingsLink
          className="calendar-settings-external-link calendar-settings-reminder-link"
          href={reminderSettingsLink.href}
          rel="noreferrer"
          target="_blank"
        >
          {reminderSettingsLink.label}
          <IconArrowUpRight aria-hidden="true" size={16} stroke={1} />
        </SettingsLink>
      </section>

      {!showNativeSettings && eventInvitesSupported ? (
        <section
          aria-labelledby="calendar-settings-event-invites-title"
          className="calendar-settings-section calendar-settings-section-last"
        >
          <h2
            className="calendar-settings-heading"
            id="calendar-settings-event-invites-title"
          >
            {t("calendarStudio.settings.notifications.eventInvitesTitle", {
              defaultValue: "Event invite notifications",
            })}
          </h2>
          <SettingsSwitchRow
            checked={eventInvitesEnabled}
            disabled={!onEventInvitesEnabledChange}
            id="calendar-settings-event-invites"
            label={t("calendarStudio.settings.notifications.eventInvites", {
              defaultValue: "Event invites",
            })}
            onCheckedChange={(enabled) =>
              onEventInvitesEnabledChange?.(enabled)
            }
          />
          <p className="calendar-settings-description calendar-settings-description-spaced">
            {t(
              "calendarStudio.settings.notifications.eventInvitesDescription",
              {
                defaultValue:
                  "Get an alert for new invitations and changes to invitations you already answered.",
              },
            )}
          </p>
        </section>
      ) : null}

      {showNativeSettings ? (
        <>
          {eventInvitesSupported ? (
            <section
              aria-labelledby="calendar-settings-event-invites-title"
              className="calendar-settings-section"
            >
              <h2
                className="calendar-settings-heading"
                id="calendar-settings-event-invites-title"
              >
                {t("calendarStudio.settings.notifications.eventInvitesTitle", {
                  defaultValue: "Event invite notifications",
                })}
              </h2>
              <SettingsSwitchRow
                checked={nativeSettings.eventInvitesEnabled}
                disabled={isSavingNativeSettings}
                id="calendar-settings-event-invites"
                label={t("calendarStudio.settings.notifications.eventInvites", {
                  defaultValue: "Event invites",
                })}
                onCheckedChange={(enabled) =>
                  void updateNativeSettings({ eventInvitesEnabled: enabled })
                }
                title={
                  nativeSettings.eventInvitesEnabled
                    ? undefined
                    : nativeNotificationPlatform === "windows"
                      ? t(
                          "calendarStudio.settings.notifications.eventInvitesWindowsTooltip",
                          {
                            defaultValue:
                              "Allow Calendar notifications in Windows to see event invitations.",
                          },
                        )
                      : t(
                          "calendarStudio.settings.notifications.eventInvitesMacosTooltip",
                          {
                            defaultValue:
                              "Allow Calendar notifications in macOS to see event invitations.",
                          },
                        )
                }
              />
              <p className="calendar-settings-description calendar-settings-description-spaced">
                {t(
                  "calendarStudio.settings.notifications.eventInvitesDescription",
                  {
                    defaultValue:
                      "Get an alert for new invitations and changes to invitations you already answered.",
                  },
                )}
              </p>
            </section>
          ) : null}

          <section
            aria-labelledby="calendar-settings-upcoming-meetings-title"
            className="calendar-settings-section calendar-settings-section-last"
          >
            <h2
              className="calendar-settings-heading"
              id="calendar-settings-upcoming-meetings-title"
            >
              {t("calendarStudio.settings.notifications.upcomingMeetings", {
                defaultValue: "Upcoming meeting notifications",
              })}
            </h2>
            <p className="calendar-settings-description">
              {t(
                "calendarStudio.settings.notifications.upcomingMeetingsDescription",
                {
                  defaultValue:
                    "Open a video call from “Join conference” shortly before it starts. This applies to events with guests.",
                },
              )}
            </p>
            <div className="calendar-settings-field">
              <label
                className="calendar-settings-field-label"
                htmlFor="calendar-settings-upcoming-meeting-notification"
              >
                {t(
                  "calendarStudio.settings.notifications.upcomingMeetingTiming",
                  {
                    defaultValue: "Show upcoming meeting notification:",
                  },
                )}
              </label>
              <CalendarChoice
                onValueChange={(value) =>
                  void updateNativeSettings({
                    upcomingMeetingMinutes:
                      value === "none"
                        ? "none"
                        : value === "start"
                          ? "start"
                          : (Number(value) as 1 | 2 | 3 | 5),
                  })
                }
                value={String(nativeSettings.upcomingMeetingMinutes)}
                className="calendar-settings-select"
                disabled={isSavingNativeSettings || !menuBarEnabled}
                id="calendar-settings-upcoming-meeting-notification"
                title={
                  menuBarEnabled
                    ? undefined
                    : t(
                        "calendarStudio.settings.notifications.menuBarDisabledTooltip",
                        {
                          defaultValue:
                            "Menu bar calendar is disabled in settings",
                        },
                      )
                }
                label={t(
                  "calendarStudio.settings.notifications.upcomingMeetingTiming",
                  {
                    defaultValue: "Show upcoming meeting notification:",
                  },
                )}
                items={[
                  {
                    value: "none",
                    label: t(
                      "calendarStudio.settings.notifications.noNotification",
                      {
                        defaultValue: "No notification",
                      },
                    ),
                  },
                  {
                    value: "start",
                    label: t(
                      "calendarStudio.settings.notifications.atMeetingStart",
                      {
                        defaultValue: "At start of meeting",
                      },
                    ),
                  },
                  ...[1, 2, 3, 5].map((minutes) => ({
                    value: String(minutes),
                    label:
                      minutes === 1
                        ? t(
                            "calendarStudio.settings.notifications.oneMinuteBefore",
                            { defaultValue: "1 minute before meeting" },
                          )
                        : t(
                            "calendarStudio.settings.notifications.minutesBefore",
                            {
                              count: minutes,
                              defaultValue: "{{count}} minutes before meeting",
                            },
                          ),
                  })),
                ]}
              />
            </div>
            <div className="calendar-settings-field calendar-settings-field-spaced">
              <label
                className="calendar-settings-field-label"
                htmlFor="calendar-settings-upcoming-meeting-sound"
              >
                {t(
                  "calendarStudio.settings.notifications.upcomingMeetingSound",
                  {
                    defaultValue:
                      "Play sound for upcoming meeting notification:",
                  },
                )}
              </label>
              <CalendarChoice
                onValueChange={(value) =>
                  void updateNativeSettings({
                    upcomingMeetingSound:
                      value as CalendarUpcomingNotificationSound,
                  })
                }
                value={nativeSettings.upcomingMeetingSound}
                className="calendar-settings-select"
                disabled={
                  isSavingNativeSettings ||
                  !menuBarEnabled ||
                  nativeSettings.upcomingMeetingMinutes === "none"
                }
                id="calendar-settings-upcoming-meeting-sound"
                title={
                  menuBarEnabled
                    ? undefined
                    : t(
                        "calendarStudio.settings.notifications.menuBarDisabledTooltip",
                        {
                          defaultValue:
                            "Menu bar calendar is disabled in settings",
                        },
                      )
                }
                label={t(
                  "calendarStudio.settings.notifications.upcomingMeetingSound",
                  {
                    defaultValue:
                      "Play sound for upcoming meeting notification:",
                  },
                )}
                items={[
                  {
                    value: "none",
                    label: t("calendarStudio.settings.notifications.noSound", {
                      defaultValue: "No sound",
                    }),
                  },
                  {
                    value: "blip",
                    label: t("calendarStudio.settings.notifications.blip", {
                      defaultValue: "Blip",
                    }),
                  },
                  {
                    value: "bell",
                    label: t("calendarStudio.settings.notifications.bell", {
                      defaultValue: "Bell",
                    }),
                  },
                  {
                    value: "tap",
                    label: t("calendarStudio.settings.notifications.tap", {
                      defaultValue: "Tap",
                    }),
                  },
                ]}
              />
            </div>
            {nativeSettingsError ? (
              <p aria-live="assertive" className="calendar-settings-error">
                {nativeSettingsError}
              </p>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  );
}

export function CalendarAccountSettingsPage({
  account,
  isLastCalendarAccount = false,
  meetingNotesWorkspaces = [],
  onAccessRecovery,
  onDisconnectCalendarAccount,
  onDisconnectComplete,
  onVisibilityChange,
  onDefaultMeetingNotesWorkspaceChange,
  onDefaultConferencingChange,
  defaultCalendarId,
  onDefaultCalendarChange,
  calendarMenus,
  onAddWorkspace,
  onManageWorkspaces,
  onConfigureMeetingNotesWorkspace,
  onMeetingNotesShortcutChange,
}: CalendarAccountSettingsPageProps) {
  const house = useIsHouseSkin();
  const Check = house ? HouseCheckbox : Checkbox;
  const hasWorkspaceOptions =
    meetingNotesWorkspaces.length > 0 || !!onManageWorkspaces;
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
  const t = useT();
  const defaultCalendarLabel = t(/* i18n-key-ignore */ 
    "calendarStudio.settings.calendarAccount.defaultCalendar",
    {
      defaultValue: "Default calendar",
    },
  );
  const shortcutFieldLabel = t(/* i18n-key-ignore */ 
    "calendarStudio.settings.calendarAccount.meetingNotesShortcut",
    {
      defaultValue: "Use join and transcribe AI meeting notes shortcut",
    },
  );
  const [optimisticVisibility, setOptimisticVisibility] = useState<
    Record<string, boolean>
  >({});
  const [pendingCalendarIds, setPendingCalendarIds] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const [
    defaultMeetingNotesWorkspaceOverride,
    setDefaultMeetingNotesWorkspaceOverride,
  ] = useState<{ accountId: string; workspaceId: string } | null>(null);
  const [
    isUpdatingDefaultMeetingNotesWorkspace,
    setIsUpdatingDefaultMeetingNotesWorkspace,
  ] = useState(false);
  const [defaultConferencingOverride, setDefaultConferencingOverride] =
    useState<{ accountId: string; selectedId: string | null } | null>(null);
  const [isUpdatingDefaultConferencing, setIsUpdatingDefaultConferencing] =
    useState(false);
  const [meetingNotesShortcutOverride, setMeetingNotesShortcutOverride] =
    useState<{
      accountId: string;
      selection: CalendarMeetingNotesShortcutSelection;
    } | null>(null);
  const [isUpdatingMeetingNotesShortcut, setIsUpdatingMeetingNotesShortcut] =
    useState(false);
  const [isMeetingNotesFilterEditorOpen, setIsMeetingNotesFilterEditorOpen] =
    useState(false);
  const [isRecoveringAccess, setIsRecoveringAccess] = useState(false);
  const [isDisconnectingAccount, setIsDisconnectingAccount] = useState(false);
  const [disconnectConfirmationOpen, setDisconnectConfirmationOpen] =
    useState(false);
  const [error, setError] = useState<string | null>(null);
  const selectedMeetingNotesWorkspaceId =
    defaultMeetingNotesWorkspaceOverride &&
    defaultMeetingNotesWorkspaceOverride.accountId === account?.id
      ? defaultMeetingNotesWorkspaceOverride.workspaceId
      : (account?.defaultMeetingNotesWorkspaceId ?? null);
  const selectedMeetingNotesWorkspace = meetingNotesWorkspaces.find(
    (workspace) => workspace.id === selectedMeetingNotesWorkspaceId,
  );
  const meetingNotesShortcutAvailable =
    account?.meetingNotesShortcut?.available === true;
  const savedMeetingNotesShortcut: CalendarMeetingNotesShortcutSelection =
    meetingNotesShortcutAvailable
      ? (account?.meetingNotesShortcut?.selection ?? {
          action: "join-with-notes",
          filters: {},
        })
      : { action: "join-only", filters: {} };
  const meetingNotesShortcutSelection =
    meetingNotesShortcutOverride &&
    meetingNotesShortcutOverride.accountId === account?.id
      ? meetingNotesShortcutOverride.selection
      : savedMeetingNotesShortcut;
  const meetingNotesShortcutFilterCount = Object.values(
    meetingNotesShortcutSelection.filters ?? {},
  ).filter(Boolean).length;
  const hasMeetingNotesShortcutFilters = meetingNotesShortcutFilterCount > 0;
  const meetingNotesShortcutFilterCountLabel =
    meetingNotesShortcutFilterCount === 1
      ? t(/* i18n-key-ignore */ "calendarStudio.settings.calendarAccount.meetingNotesOneFilter", {
          defaultValue: "1 type",
        })
      : t(/* i18n-key-ignore */ "calendarStudio.settings.calendarAccount.meetingNotesFilterCount", {
          count: meetingNotesShortcutFilterCount,
          defaultValue: "{{count}} types",
        });
  const meetingNotesShortcutMode =
    meetingNotesShortcutSelection.action === "join-only"
      ? "no-meetings"
      : hasMeetingNotesShortcutFilters
        ? "selected-meeting-types"
        : "all-meetings";
  const meetingNotesShortcutLabel =
    meetingNotesShortcutMode === "no-meetings"
      ? t(/* i18n-key-ignore */ "calendarStudio.settings.calendarAccount.noMeetings", {
          defaultValue: "No meetings",
        })
      : meetingNotesShortcutMode === "all-meetings"
        ? t(/* i18n-key-ignore */ "calendarStudio.settings.calendarAccount.allMeetings", {
            defaultValue: "All meetings",
          })
        : null;
  const meetingNotesShortcutDisabledReason = !meetingNotesShortcutAvailable
    ? t(/* i18n-key-ignore */ "calendarStudio.settings.calendarAccount.meetingNotesUnavailable", {
        defaultValue:
          "Connect an AI meeting note eligible workspace to configure this setting.",
      })
    : !onMeetingNotesShortcutChange
      ? t(/* i18n-key-ignore */ "calendarStudio.settings.calendarAccount.meetingNotesNotConnected", {
          defaultValue: "Meeting notes settings are unavailable.",
        })
      : undefined;

  useEffect(() => {
    setOptimisticVisibility({});
  }, [account?.id]);

  useEffect(() => {
    setDefaultConferencingOverride(null);
  }, [account?.id, account?.defaultConferencing?.selectedId]);

  useEffect(() => {
    setDefaultMeetingNotesWorkspaceOverride(null);
  }, [account?.id, account?.defaultMeetingNotesWorkspaceId]);

  useEffect(() => {
    setMeetingNotesShortcutOverride(null);
  }, [
    account?.id,
    account?.meetingNotesShortcut?.available,
    account?.meetingNotesShortcut?.selection?.action,
    account?.meetingNotesShortcut?.selection?.filters?.hostedByMe,
    account?.meetingNotesShortcut?.selection?.filters?.hasNote,
    account?.meetingNotesShortcut?.selection?.filters?.previouslyTranscribed,
    account?.meetingNotesShortcut?.selection?.filters?.oneToOne,
  ]);

  useEffect(() => {
    setIsMeetingNotesFilterEditorOpen(false);
  }, [account?.id]);

  const updateVisibility = async (calendarId: string, visible: boolean) => {
    if (!onVisibilityChange || pendingCalendarIds.has(calendarId)) return;
    const calendar = account?.calendars.find(
      (entry) => entry.id === calendarId,
    );
    const previous =
      optimisticVisibility[calendarId] ??
      (calendar
        ? calendar.visible && calendar.removedFromList !== true
        : undefined);
    setOptimisticVisibility((current) =>
      setCalendarVisibility(current, calendarId, visible),
    );
    setPendingCalendarIds((current) => new Set(current).add(calendarId));
    setError(null);
    try {
      await onVisibilityChange(calendarId, visible);
    } catch {
      setOptimisticVisibility((current) =>
        restoreCalendarVisibility(current, calendarId, previous),
      );
      setError(
        t("calendarStudio.settings.calendarAccount.visibilityError", {
          defaultValue: "Calendar visibility could not be updated. Try again.",
        }),
      );
    } finally {
      setPendingCalendarIds((current) => {
        const next = new Set(current);
        next.delete(calendarId);
        return next;
      });
    }
  };

  const updateDefaultMeetingNotesWorkspace = async (workspaceId: string) => {
    if (
      !account ||
      !onDefaultMeetingNotesWorkspaceChange ||
      isUpdatingDefaultMeetingNotesWorkspace
    ) {
      return;
    }
    const previousWorkspaceId = selectedMeetingNotesWorkspaceId;
    setDefaultMeetingNotesWorkspaceOverride({
      accountId: account.id,
      workspaceId,
    });
    setIsUpdatingDefaultMeetingNotesWorkspace(true);
    setError(null);
    try {
      await onDefaultMeetingNotesWorkspaceChange(account.id, workspaceId);
    } catch {
      setDefaultMeetingNotesWorkspaceOverride(
        previousWorkspaceId
          ? { accountId: account.id, workspaceId: previousWorkspaceId }
          : null,
      );
      setError(
        t(/* i18n-key-ignore */ "calendarStudio.settings.calendarAccount.workspaceUpdateError", {
          defaultValue: "Default workspace could not be updated. Try again.",
        }),
      );
    } finally {
      setIsUpdatingDefaultMeetingNotesWorkspace(false);
    }
  };

  const updateDefaultConferencing = async (selectedId: string) => {
    if (
      !account ||
      !account.defaultConferencing ||
      !onDefaultConferencingChange
    ) {
      return;
    }
    const nextId = selectedId === "none" ? null : selectedId;
    const previousId =
      defaultConferencingOverride?.accountId === account.id
        ? defaultConferencingOverride.selectedId
        : account.defaultConferencing.selectedId;
    setDefaultConferencingOverride({
      accountId: account.id,
      selectedId: nextId,
    });
    setIsUpdatingDefaultConferencing(true);
    setError(null);
    try {
      await onDefaultConferencingChange(account.id, nextId);
    } catch {
      setDefaultConferencingOverride({
        accountId: account.id,
        selectedId: previousId,
      });
      setError(
        t("calendarStudio.settings.calendarAccount.conferencingError", {
          defaultValue: "Default conferencing could not be updated. Try again.",
        }),
      );
    } finally {
      setIsUpdatingDefaultConferencing(false);
    }
  };

  const updateMeetingNotesShortcut = async (
    selection: CalendarMeetingNotesShortcutSelection,
    filterEditorOpen?: boolean,
  ) => {
    if (
      !account ||
      !meetingNotesShortcutAvailable ||
      !onMeetingNotesShortcutChange ||
      isUpdatingMeetingNotesShortcut
    ) {
      return;
    }
    const previous = meetingNotesShortcutSelection;
    const previousFilterEditorOpen = isMeetingNotesFilterEditorOpen;
    setMeetingNotesShortcutOverride({ accountId: account.id, selection });
    if (filterEditorOpen !== undefined) {
      setIsMeetingNotesFilterEditorOpen(filterEditorOpen);
    }
    setIsUpdatingMeetingNotesShortcut(true);
    setError(null);
    try {
      await onMeetingNotesShortcutChange(account.id, selection);
    } catch {
      setMeetingNotesShortcutOverride({
        accountId: account.id,
        selection: previous,
      });
      setIsMeetingNotesFilterEditorOpen(previousFilterEditorOpen);
      setError(
        t(/* i18n-key-ignore */ "calendarStudio.settings.calendarAccount.meetingNotesUpdateError", {
          defaultValue:
            "Meeting notes shortcut could not be updated. Try again.",
        }),
      );
    } finally {
      setIsUpdatingMeetingNotesShortcut(false);
    }
  };

  const meetingNotesShortcutFilters: Array<{
    key: CalendarMeetingNotesShortcutFilter;
    id: string;
    label: string;
    // guard:allow-required-description - settings radio option subtitle from i18n catalog
    description: string;
  }> = [
    {
      key: "hostedByMe",
      id: "calendar-settings-meeting-notes-hosted-by-me",
      label: t(/* i18n-key-ignore */ 
        "calendarStudio.settings.calendarAccount.meetingsOrganizedByMe",
        { defaultValue: "Meetings I have organized" },
      ),
      description: t(/* i18n-key-ignore */ 
        "calendarStudio.settings.calendarAccount.meetingsOrganizedByMeHelp",
        {
          defaultValue:
            "Meetings where you are listed as the creator or organizer.",
        },
      ),
    },
    {
      key: "hasNote",
      id: "calendar-settings-meeting-notes-has-note",
      label: t(/* i18n-key-ignore */ 
        "calendarStudio.settings.calendarAccount.meetingsWithExistingNote",
        { defaultValue: "Meetings I created a note for" },
      ),
      description: t(/* i18n-key-ignore */ 
        "calendarStudio.settings.calendarAccount.meetingsWithExistingNoteHelp",
        {
          defaultValue:
            "Meetings linked to a note you created or to its parent document.",
        },
      ),
    },
    {
      key: "previouslyTranscribed",
      id: "calendar-settings-meeting-notes-previously-transcribed",
      label: t(/* i18n-key-ignore */ 
        "calendarStudio.settings.calendarAccount.meetingsPreviouslyTranscribed",
        { defaultValue: "Meetings I transcribed before" },
      ),
      description: t(/* i18n-key-ignore */ 
        "calendarStudio.settings.calendarAccount.meetingsPreviouslyTranscribedHelp",
        {
          defaultValue: "Recurring meetings that you have transcribed before.",
        },
      ),
    },
    {
      key: "oneToOne",
      id: "calendar-settings-meeting-notes-one-to-one",
      label: t(/* i18n-key-ignore */ "calendarStudio.settings.calendarAccount.oneOnOneMeetings", {
        defaultValue: "Meetings with one other person",
      }),
      description: t(/* i18n-key-ignore */ 
        "calendarStudio.settings.calendarAccount.oneOnOneMeetingsHelp",
        {
          defaultValue:
            "Meetings with one other person. Hidden participant lists are excluded.",
        },
      ),
    },
  ];

  const updateMeetingNotesShortcutFilter = async (
    key: CalendarMeetingNotesShortcutFilter,
    checked: boolean,
  ) => {
    await updateMeetingNotesShortcut({
      action: "join-with-notes",
      filters: {
        ...(meetingNotesShortcutSelection.filters ?? {}),
        [key]: checked,
      },
    });
  };

  const recoverAccountAccess = async (action: "reconnect" | "grant") => {
    if (!account || !onAccessRecovery || isRecoveringAccess) return;
    setIsRecoveringAccess(true);
    setError(null);
    try {
      await onAccessRecovery(account.id, action);
    } catch {
      setError(
        t(/* i18n-key-ignore */ "calendarStudio.settings.calendarAccount.accessRecoveryError", {
          defaultValue: "Account access could not be restored. Try again.",
        }),
      );
    } finally {
      setIsRecoveringAccess(false);
    }
  };

  const disconnectAccount = async () => {
    if (!account || !onDisconnectCalendarAccount || isDisconnectingAccount) {
      return;
    }
    setIsDisconnectingAccount(true);
    setError(null);
    try {
      await onDisconnectCalendarAccount(account.id);
      onDisconnectComplete?.();
      sonnerToast(t("calendarStudio.calendarAccountDisconnected"), {
        description: account.label,
      });
    } catch (error) {
      setError(
        t(/* i18n-key-ignore */ "calendarStudio.settings.calendarAccount.disconnectError", {
          defaultValue:
            "Calendar account could not be disconnected. Try again.",
        }),
      );
      sonnerToast.error(t("calendarStudio.unableToRemoveCalendarAccount"), {
        description:
          actionErrorMessage(error) ?? t("calendarStudio.changeFailed"),
      });
    } finally {
      setDisconnectConfirmationOpen(false);
      setIsDisconnectingAccount(false);
    }
  };

  const requestDisconnect = () => {
    if (!onDisconnectCalendarAccount || isLastCalendarAccount) return;
    if (
      (account?.synchronizedCalendarCount ?? 0) > 0 ||
      (account?.holdGroupCount ?? 0) > 0
    ) {
      setDisconnectConfirmationOpen(true);
    } else {
      void disconnectAccount();
    }
  };

  const disconnectRelatedItems = [
    (account?.synchronizedCalendarCount ?? 0) > 0
      ? (account?.synchronizedCalendarCount ?? 0) === 1
        ? t(/* i18n-key-ignore */ "calendarStudio.settings.calendarAccount.oneSynchronizedCalendar", {
            defaultValue: "1 synchronized calendar",
          })
        : t(/* i18n-key-ignore */ 
            "calendarStudio.settings.calendarAccount.synchronizedCalendarsCount",
            {
              count: account?.synchronizedCalendarCount ?? 0,
              defaultValue: "{{count}} synchronized calendars",
            },
          )
      : null,
    (account?.holdGroupCount ?? 0) > 0
      ? (account?.holdGroupCount ?? 0) === 1
        ? t(/* i18n-key-ignore */ "calendarStudio.settings.calendarAccount.oneHoldGroup", {
            defaultValue: "1 hold group",
          })
        : t(/* i18n-key-ignore */ "calendarStudio.settings.calendarAccount.holdGroupsCount", {
            count: account?.holdGroupCount ?? 0,
            defaultValue: "{{count}} hold groups",
          })
      : null,
  ].filter(Boolean);
  const normalizedAccessRecovery =
    typeof account?.accessRecovery === "string"
      ? { kind: account.accessRecovery }
      : account?.accessRecovery;
  const accessRecoveryAction =
    normalizedAccessRecovery?.kind === "reconnect" ||
    normalizedAccessRecovery?.kind === "grant"
      ? normalizedAccessRecovery.kind
      : null;

  return (
    <div
      className="calendar-settings-page"
      data-settings-page="calendar-account"
    >
      {account ? (
        <>
          <section
            aria-labelledby="calendar-settings-account-provider-title"
            className="calendar-settings-section"
          >
            <h2
              className="calendar-settings-heading calendar-settings-heading-muted"
              id="calendar-settings-account-provider-title"
            >
              {account.providerType === "google_calendar"
                ? t("calendarStudio.settings.calendarAccount.googleCalendar", {
                    defaultValue: "Google Calendar",
                  })
                : account.providerLabel}
            </h2>
            {account.providerEmail ? (
              <p
                className="calendar-settings-description"
                data-testid="calendar-account-email"
              >
                {account.providerEmail}
              </p>
            ) : null}
            {account.statusText ? (
              <p className="calendar-settings-description">
                {account.statusText}
              </p>
            ) : null}
            {normalizedAccessRecovery?.kind === "restricted" ? (
              <p
                className="calendar-settings-description"
                data-testid="calendar-account-recovery-restricted"
              >
                {normalizedAccessRecovery.message}
              </p>
            ) : accessRecoveryAction && onAccessRecovery ? (
              <div
                className="calendar-settings-field calendar-settings-field-spaced"
                data-testid="calendar-account-recovery"
              >
                <span className="calendar-settings-field-label">
                  {accessRecoveryAction === "grant"
                    ? t(/* i18n-key-ignore */ 
                        "calendarStudio.settings.calendarAccount.grantAccessLabel",
                        { defaultValue: "Grant access" },
                      )
                    : t(/* i18n-key-ignore */ 
                        "calendarStudio.settings.calendarAccount.reconnectAccountLabel",
                        { defaultValue: "Reconnect account" },
                      )}
                </span>
                <Button
                  disabled={isRecoveringAccess}
                  onClick={() =>
                    void recoverAccountAccess(accessRecoveryAction)
                  }
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  {accessRecoveryAction === "grant"
                    ? t(/* i18n-key-ignore */ "calendarStudio.settings.calendarAccount.grantAccess", {
                        defaultValue: "Grant access",
                      })
                    : t(/* i18n-key-ignore */ 
                        "calendarStudio.settings.calendarAccount.reconnectAccount",
                        // Source settingsView.calendars.action is
                        // {authorized, select, true {Grant access} other {Reconnect}}.
                        { defaultValue: "Reconnect" },
                      )}
                </Button>
                <p className="calendar-settings-description calendar-settings-description-spaced">
                  {accessRecoveryAction === "grant"
                    ? t(/* i18n-key-ignore */ 
                        "calendarStudio.settings.calendarAccount.grantAccessDescription",
                        {
                          defaultValue:
                            "Calendar account requires additional permissions",
                        },
                      )
                    : t(/* i18n-key-ignore */ 
                        "calendarStudio.settings.calendarAccount.reconnectAccountDescription",
                        {
                          defaultValue:
                            "Calendar account requires reconnecting",
                        },
                      )}
                </p>
              </div>
            ) : null}
            {onDefaultMeetingNotesWorkspaceChange || onAddWorkspace ? (
              <div className="calendar-settings-field calendar-settings-field-spaced">
                <label
                  className="calendar-settings-field-label"
                  htmlFor="calendar-settings-default-meeting-notes-workspace"
                >
                  {t(/* i18n-key-ignore */ 
                    "calendarStudio.settings.calendarAccount.defaultMeetingNotesWorkspace",
                    { defaultValue: "Default workspace" },
                  )}
                </label>
                <p className="calendar-settings-description">
                  {t(/* i18n-key-ignore */ 
                    "calendarStudio.settings.calendarAccount.defaultMeetingNotesWorkspaceDescription",
                    {
                      defaultValue:
                        "Where meeting notes and attachments are stored",
                    },
                  )}
                </p>
                <div className="calendar-settings-meeting-notes-database-row">
                  {(!house || hasWorkspaceOptions) && (
                    <CalendarChoice
                      disabled={
                        isUpdatingDefaultMeetingNotesWorkspace ||
                        (meetingNotesWorkspaces.length === 0 &&
                          !onAddWorkspace &&
                          !onManageWorkspaces)
                      }
                      onValueChange={(value) => {
                        if (value === "calendar-settings:add-workspace") {
                          onAddWorkspace?.();
                        } else if (
                          value === "calendar-settings:manage-workspaces"
                        ) {
                          onManageWorkspaces?.();
                        } else {
                          void updateDefaultMeetingNotesWorkspace(value);
                        }
                      }}
                      value={selectedMeetingNotesWorkspace?.id ?? ""}
                      label={t(/* i18n-key-ignore */ 
                        "calendarStudio.settings.calendarAccount.defaultMeetingNotesWorkspace",
                        { defaultValue: "Default workspace" },
                      )}
                      className="calendar-settings-select"
                      id="calendar-settings-default-meeting-notes-workspace"
                      placeholder={t(/* i18n-key-ignore */ 
                        "calendarStudio.settings.calendarAccount.chooseWorkspace",
                        { defaultValue: "Select workspace" },
                      )}
                      items={[
                        ...meetingNotesWorkspaces.map(({ id, label }) => ({
                          value: id,
                          label,
                          disabled: !onDefaultMeetingNotesWorkspaceChange,
                        })),
                        ...(onManageWorkspaces
                          ? [
                              {
                                value: "calendar-settings:manage-workspaces",
                                separatorBefore:
                                  meetingNotesWorkspaces.length > 0,
                                label: t(/* i18n-key-ignore */ 
                                  "calendarStudio.settings.calendarAccount.manageWorkspaces",
                                  { defaultValue: "Manage workspaces" },
                                ),
                              },
                            ]
                          : []),
                        ...(meetingNotesWorkspaces.length > 0 && onAddWorkspace
                          ? [
                              {
                                value: "calendar-settings:add-workspace",
                                separatorBefore: !onManageWorkspaces,
                                label: t(
                                  "calendarStudio.settings.addWorkspace",
                                  {
                                    defaultValue: "Add workspace",
                                  },
                                ),
                              },
                            ]
                          : []),
                      ]}
                    />
                  )}
                  {selectedMeetingNotesWorkspace &&
                  onConfigureMeetingNotesWorkspace ? (
                    <Button
                      disabled={isUpdatingDefaultMeetingNotesWorkspace}
                      onClick={() =>
                        onConfigureMeetingNotesWorkspace(
                          selectedMeetingNotesWorkspace.id,
                        )
                      }
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      {t(/* i18n-key-ignore */ 
                        "calendarStudio.settings.calendarAccount.configureWorkspace",
                        { defaultValue: "Configure" },
                      )}
                    </Button>
                  ) : meetingNotesWorkspaces.length === 0 ? (
                    <Button
                      id={
                        house && !hasWorkspaceOptions
                          ? "calendar-settings-default-meeting-notes-workspace"
                          : undefined
                      }
                      disabled={!onAddWorkspace}
                      onClick={onAddWorkspace}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      {t(/* i18n-key-ignore */ 
                        "calendarStudio.settings.calendarAccount.connectWorkspace",
                        { defaultValue: "Connect workspace" },
                      )}
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}
            {onDefaultCalendarChange &&
            account.calendars.some(
              (calendar) => calendar.writeCapable === true,
            ) ? (
              <div className="calendar-settings-field calendar-settings-field-spaced">
                <label
                  className="calendar-settings-field-label"
                  htmlFor="calendar-settings-default-calendar"
                >
                  {defaultCalendarLabel}
                </label>
                <CalendarChoice
                  onValueChange={onDefaultCalendarChange}
                  value={
                    account.calendars.find(
                      (calendar) => calendar.id === defaultCalendarId,
                    )?.id ?? ""
                  }
                  className="calendar-settings-select"
                  id="calendar-settings-default-calendar"
                  label={defaultCalendarLabel}
                  items={account.calendars
                    .filter((calendar) => calendar.writeCapable === true)
                    .map((calendar) => ({
                      value: calendar.id,
                      label: calendar.name,
                    }))}
                />
                <p className="calendar-settings-description calendar-settings-description-spaced">
                  {t(/* i18n-key-ignore */ 
                    "calendarStudio.settings.calendarAccount.defaultCalendarDescription",
                    {
                      defaultValue:
                        "New events and scheduling links use this calendar. To change the default, choose another calendar in the sidebar.",
                    },
                  )}
                </p>
              </div>
            ) : null}
            {account.defaultConferencing && onDefaultConferencingChange ? (
              <div className="calendar-settings-field calendar-settings-field-spaced">
                <label
                  className="calendar-settings-field-label"
                  htmlFor="calendar-settings-default-conferencing"
                >
                  {t(
                    "calendarStudio.settings.calendarAccount.defaultConferencing",
                    { defaultValue: "Default conferencing" },
                  )}
                </label>
                <CalendarChoice
                  onValueChange={(selectedId) =>
                    void updateDefaultConferencing(selectedId)
                  }
                  value={
                    (defaultConferencingOverride?.accountId === account.id
                      ? defaultConferencingOverride.selectedId
                      : account.defaultConferencing.selectedId) ?? "none"
                  }
                  className="calendar-settings-select"
                  disabled={isUpdatingDefaultConferencing}
                  id="calendar-settings-default-conferencing"
                  label={t(
                    "calendarStudio.settings.calendarAccount.defaultConferencing",
                    { defaultValue: "Default conferencing" },
                  )}
                  items={[
                    {
                      value: "none",
                      label: t(
                        "calendarStudio.settings.calendarAccount.noConferencing",
                        { defaultValue: "No conferencing" },
                      ),
                    },
                    ...account.defaultConferencing.options.map((option) => ({
                      value: option.id,
                      label: option.label,
                    })),
                  ]}
                />
                <p className="calendar-settings-description calendar-settings-description-spaced">
                  {t(
                    "calendarStudio.settings.calendarAccount.defaultConferencingDescription",
                    {
                      defaultValue:
                        "Use this video service for new meetings and booking links.",
                    },
                  )}
                </p>
              </div>
            ) : null}
            {onMeetingNotesShortcutChange ? (
              <div className="calendar-settings-field calendar-settings-field-spaced">
                <label
                  className="calendar-settings-field-label"
                  htmlFor="calendar-settings-meeting-notes-shortcut"
                >
                  {shortcutFieldLabel}
                </label>
                <div title={meetingNotesShortcutDisabledReason}>
                  <CalendarChoice
                    onValueChange={(value) => {
                      if (value === "no-meetings") {
                        void updateMeetingNotesShortcut(
                          { action: "join-only", filters: {} },
                          false,
                        );
                      } else if (value === "all-meetings") {
                        void updateMeetingNotesShortcut(
                          { action: "join-with-notes", filters: {} },
                          false,
                        );
                      } else if (value === "selected-meeting-types") {
                        if (
                          meetingNotesShortcutSelection.action === "join-only"
                        ) {
                          void updateMeetingNotesShortcut(
                            { action: "join-with-notes", filters: {} },
                            true,
                          );
                        } else {
                          setIsMeetingNotesFilterEditorOpen(true);
                        }
                      }
                    }}
                    value={meetingNotesShortcutMode}
                    description={
                      meetingNotesShortcutDisabledReason
                        ? "calendar-settings-meeting-notes-shortcut-description calendar-settings-meeting-notes-shortcut-unavailable"
                        : "calendar-settings-meeting-notes-shortcut-description"
                    }
                    className="calendar-settings-select"
                    disabled={
                      Boolean(meetingNotesShortcutDisabledReason) ||
                      isUpdatingMeetingNotesShortcut
                    }
                    id="calendar-settings-meeting-notes-shortcut"
                    label={shortcutFieldLabel}
                    selectedLabel={
                      meetingNotesShortcutLabel ?? (
                        <span className="inline-flex min-w-0 max-w-full items-center gap-2">
                          <span className="truncate">
                            {t(/* i18n-key-ignore */ 
                              "calendarStudio.settings.calendarAccount.meetingNotesOnSelectedMeetings",
                              { defaultValue: "On selected meetings" },
                            )}
                          </span>
                          <span className="text-muted-foreground">
                            {meetingNotesShortcutFilterCountLabel}
                          </span>
                        </span>
                      )
                    }
                    items={[
                      {
                        value: "no-meetings",
                        label: t(/* i18n-key-ignore */ 
                          "calendarStudio.settings.calendarAccount.noMeetings",
                          {
                            defaultValue: "No meetings",
                          },
                        ),
                      },
                      {
                        value: "all-meetings",
                        label: t(/* i18n-key-ignore */ 
                          "calendarStudio.settings.calendarAccount.allMeetings",
                          { defaultValue: "All meetings" },
                        ),
                      },
                      {
                        value: "selected-meeting-types",
                        label: t(/* i18n-key-ignore */ 
                          "calendarStudio.settings.calendarAccount.selectMeetingTypes",
                          { defaultValue: "Select meeting types" },
                        ),
                      },
                    ]}
                  />
                </div>
                <p
                  className="calendar-settings-description calendar-settings-description-spaced"
                  id="calendar-settings-meeting-notes-shortcut-description"
                >
                  {t(/* i18n-key-ignore */ 
                    "calendarStudio.settings.calendarAccount.meetingNotesShortcutDescription",
                    {
                      defaultValue:
                        "Default action for current meetings with conferencing",
                    },
                  )}
                </p>
                {meetingNotesShortcutSelection.action === "join-with-notes" &&
                (isMeetingNotesFilterEditorOpen ||
                  hasMeetingNotesShortcutFilters) ? (
                  <div className="calendar-settings-account-calendar-list">
                    {meetingNotesShortcutFilters.map((filter) => (
                      <div
                        className="calendar-settings-account-calendar-row"
                        key={filter.key}
                      >
                        <label
                          className="calendar-settings-filter-label"
                          htmlFor={filter.id}
                        >
                          {filter.label}
                        </label>
                        <SettingsHint content={filter.description}>
                          <Button
                            aria-label={filter.description}
                            size="icon-xs"
                            type="button"
                            variant="ghost"
                          >
                            <IconInfoCircle aria-hidden="true" />
                          </Button>
                        </SettingsHint>
                        <Check
                          checked={
                            meetingNotesShortcutSelection.filters?.[
                              filter.key
                            ] ?? false
                          }
                          disabled={
                            Boolean(meetingNotesShortcutDisabledReason) ||
                            isUpdatingMeetingNotesShortcut
                          }
                          id={filter.id}
                          onCheckedChange={(checked) =>
                            void updateMeetingNotesShortcutFilter(
                              filter.key,
                              checked === true,
                            )
                          }
                        />
                      </div>
                    ))}
                  </div>
                ) : null}
                {meetingNotesShortcutDisabledReason ? (
                  <span
                    className="sr-only"
                    id="calendar-settings-meeting-notes-shortcut-unavailable"
                  >
                    {meetingNotesShortcutDisabledReason}
                  </span>
                ) : null}
              </div>
            ) : null}
          </section>
          {account.calendars.length > 0 ? (
            <section
              aria-labelledby="calendar-settings-account-calendars-title"
              className="calendar-settings-section calendar-settings-section-last"
            >
              <h2
                className="calendar-settings-heading"
                id="calendar-settings-account-calendars-title"
              >
                {t(/* i18n-key-ignore */ "calendarStudio.settings.calendarAccount.calendars", {
                  defaultValue: "Calendars",
                })}
              </h2>
              <div className="calendar-settings-account-calendar-list">
                {account.calendars.map((calendar) => {
                  // A calendar removed from the list is not shown, whatever its
                  // own visibility is, so its switch reads off and one click
                  // adds it back (a visibility change re-adds a removed row).
                  const checked =
                    optimisticVisibility[calendar.id] ??
                    (calendar.visible && calendar.removedFromList !== true);
                  const pending = pendingCalendarIds.has(calendar.id);
                  const calendarMenu = calendarMenus?.[calendar.id];
                  return (
                    <div
                      className="calendar-settings-account-calendar-row"
                      key={calendar.id}
                    >
                      {calendar.color ? (
                        <span
                          aria-hidden="true"
                          className="calendar-settings-account-calendar-color"
                          style={{ backgroundColor: calendar.color }}
                        />
                      ) : null}
                      {calendar.writeCapable === true &&
                      onDefaultCalendarChange ? (
                        <SettingsAction
                          className="calendar-settings-account-calendar-name text-start"
                          onClick={() => onDefaultCalendarChange(calendar.id)}
                          type="button"
                        >
                          {calendar.name}
                          {calendar.id === defaultCalendarId ? (
                            <DefaultCalendarBadge />
                          ) : null}
                        </SettingsAction>
                      ) : (
                        <span className="calendar-settings-account-calendar-name">
                          {calendar.name}
                          {calendar.id === defaultCalendarId ? (
                            <DefaultCalendarBadge />
                          ) : null}
                        </span>
                      )}
                      {calendarMenu ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              aria-label={t("calendarStudio.calendarOptions", {
                                calendar: calendar.name,
                              })}
                              onClick={(event) => event.stopPropagation()}
                              size="icon-xs"
                              variant="ghost"
                              disabled={calendarMenu.disabled || pending}
                              type="button"
                            >
                              <IconDots aria-hidden="true" size={15} />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="start"
                            className="w-80"
                            side="right"
                            sideOffset={4}
                          >
                            <CalendarRowMenuBody
                              kit={calendarRowDropdownMenuKit}
                              {...calendarMenu}
                              actionLabel={(action) =>
                                t(
                                  {
                                    makeDefaultCalendar:
                                      "calendarStudio.makeDefaultCalendar",
                                    showOnlyCalendar:
                                      "calendarStudio.showOnlyThisCalendar",
                                    showEveryCalendar:
                                      "calendarStudio.showEveryCalendar",
                                    restoreVisibility:
                                      "calendarStudio.restoreCalendarVisibility",
                                    googleCalendarSettings:
                                      "calendarStudio.googleCalendarSettings",
                                    removeCalendarFromList:
                                      "calendarStudio.removeCalendarFromList",
                                  }[action.label],
                                )
                              }
                            />
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : null}
                      {onVisibilityChange ? (
                        <Switch
                          aria-label={t(/* i18n-key-ignore */ 
                            "calendarStudio.settings.calendarAccount.showCalendar",
                            {
                              defaultValue: "Show {{calendar}}",
                              calendar: calendar.name,
                            },
                          )}
                          checked={checked}
                          disabled={pending}
                          onCheckedChange={(visible) =>
                            void updateVisibility(calendar.id, visible)
                          }
                          size="default"
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}
          <AlertDialog
            onOpenChange={setDisconnectConfirmationOpen}
            open={disconnectConfirmationOpen}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {t(/* i18n-key-ignore */ 
                    "calendarStudio.settings.calendarAccount.disconnectConfirmTitle",
                    { defaultValue: "Remove account?" },
                  )}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {t(/* i18n-key-ignore */ 
                    "calendarStudio.settings.calendarAccount.disconnectConfirmDescription",
                    {
                      details: disconnectRelatedItems.join(" and "),
                      defaultValue:
                        "This account is used by the following features. Removing it will affect them. {{details}}",
                    },
                  )}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={isDisconnectingAccount}>
                  {t(/* i18n-key-ignore */ "calendarStudio.settings.cancel", {
                    defaultValue: "Cancel",
                  })}
                </AlertDialogCancel>
                <AlertDialogAction
                  onClick={(event) => {
                    event.preventDefault();
                    void disconnectAccount();
                  }}
                >
                  {t(/* i18n-key-ignore */ 
                    "calendarStudio.settings.calendarAccount.disconnectAccount",
                    { defaultValue: "Remove account" },
                  )}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      ) : (
        <p className="calendar-settings-description">
          {t(/* i18n-key-ignore */ "calendarStudio.settings.calendarAccount.chooseAccount", {
            defaultValue: "Choose a calendar account from the sidebar.",
          })}
        </p>
      )}
      {onDisconnectCalendarAccount ? (
        <div className="calendar-settings-field calendar-settings-field-spaced">
          <span className="calendar-settings-field-label">
            {t("calendarStudio.settings.calendarAccount.removeAccountLabel", {
              defaultValue: "Remove account",
            })}
          </span>
          {!account ? (
            <Button disabled size="sm" type="button" variant="destructive">
              {t(
                "calendarStudio.settings.calendarAccount.disconnectCalendarAccountButton",
                { defaultValue: "Disconnect" },
              )}
            </Button>
          ) : isLastCalendarAccount ? (
            <SettingsHint
              content={t(
                "calendarStudio.settings.calendarAccount.lastAccountTooltip",
                {
                  defaultValue: "You must have at least one calendar account",
                },
              )}
            >
              <span tabIndex={0}>
                <Button disabled size="sm" type="button" variant="destructive">
                  {t(
                    "calendarStudio.settings.calendarAccount.disconnectCalendarAccountButton",
                    { defaultValue: "Disconnect" },
                  )}
                </Button>
              </span>
            </SettingsHint>
          ) : (
            <Button
              disabled={isDisconnectingAccount}
              onClick={requestDisconnect}
              size="sm"
              type="button"
              variant="destructive"
            >
              {t(
                "calendarStudio.settings.calendarAccount.disconnectCalendarAccountButton",
                { defaultValue: "Disconnect" },
              )}
            </Button>
          )}
          <p className="calendar-settings-description calendar-settings-description-spaced">
            {t(
              "calendarStudio.settings.calendarAccount.removeAccountDescription",
              { defaultValue: "Disconnects your account from Calendar" },
            )}
          </p>
        </div>
      ) : null}
      {error ? (
        <p aria-live="assertive" className="calendar-settings-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function CalendarProfileSettingsPage({
  profile,
  primaryAccountId,
  primaryAccountOptions,
  onSetPrimaryAccount,
  onSaveUsername,
  onSaveProfile,
  onUploadProfilePhoto,
  onRemoveProfilePhoto,
  onCheckUsernameAvailability,
  onDeleteAccount,
  onClose,
  onDirtyChange,
  closeAttempted = false,
  onCloseAttemptHandled,
  onDiscardChanges,
  onKeepEditing,
}: CalendarProfileSettingsPageProps) {
  const house = useIsHouseSkin();
  const TextField = house ? Input : "input";
  const t = useT();
  const [username, setUsername] = useState(profile.username ?? "");
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [selectedPrimaryAccountId, setSelectedPrimaryAccountId] = useState(
    primaryAccountId ?? "",
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [displayNameTouched, setDisplayNameTouched] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [usernameAvailability, setUsernameAvailability] = useState<
    "idle" | "checking" | "available" | "taken" | "error"
  >("idle");
  const [usernameAvailabilityFor, setUsernameAvailabilityFor] = useState<
    string | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [photoOverride, setPhotoOverride] = useState<
    { url: string | null } | undefined
  >(undefined);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isPhotoBusy, setIsPhotoBusy] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const photoPreviewUrlRef = useRef<string | null>(null);
  const availabilityRequestId = useRef(0);
  const availabilityCheckRef = useRef(onCheckUsernameAvailability);
  const canCheckUsernameAvailability =
    onCheckUsernameAvailability !== undefined;
  useEffect(() => {
    availabilityCheckRef.current = onCheckUsernameAvailability;
  }, [onCheckUsernameAvailability]);
  const canEditUsername = canEditSchedulingUsername(
    profile.username,
    profile.publicSchedulingUrl,
    Boolean(onSaveUsername),
    canCheckUsernameAvailability,
  );
  const canEditDisplayName = Boolean(onSaveProfile);
  const canEditPrimaryAccount = Boolean(
    onSetPrimaryAccount && (primaryAccountOptions?.length ?? 0) > 1,
  );
  const usernameChanged = hasSchedulingUsernameChanges(
    canEditUsername,
    profile.username,
    username,
  );
  const displayNameChanged =
    canEditDisplayName && displayName !== profile.displayName;
  const primaryAccountChanged =
    canEditPrimaryAccount &&
    selectedPrimaryAccountId !== (primaryAccountId ?? "");
  const hasProfileChanges = usernameChanged || displayNameChanged;
  const hasChanges = hasProfileChanges || primaryAccountChanged;
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => initialOf(part))
    .join("");

  useEffect(() => {
    setUsername(profile.username ?? "");
    setUsernameTouched(false);
  }, [profile.username]);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setDisplayNameTouched(false);
  }, [profile.displayName]);

  useEffect(() => {
    setPhotoOverride(undefined);
  }, [profile.avatarUrl, profile.hasCustomAvatar]);

  useEffect(
    () => () => {
      const url = photoPreviewUrlRef.current;
      if (url) {
        photoPreviewUrlRef.current = null;
        URL.revokeObjectURL(url);
      }
    },
    [],
  );

  const avatarUrl = photoOverride
    ? (photoOverride.url ?? profile.fallbackAvatarUrl ?? null)
    : (profile.avatarUrl ?? null);
  const hasCustomAvatar = photoOverride
    ? photoOverride.url !== null
    : Boolean(profile.hasCustomAvatar);
  const canEditPhoto = Boolean(onUploadProfilePhoto);

  const choosePhoto = async (file: File | undefined) => {
    if (!file || !onUploadProfilePhoto) return;
    if (!CALENDAR_PROFILE_PHOTO_TYPES.some((type) => type === file.type)) {
      setPhotoError(
        t(/* i18n-key-ignore */ "calendarStudio.settings.profile.photoTypeError", {
          defaultValue: "Photo must be of type .jpeg, .png, .gif, or .webp",
        }),
      );
      return;
    }
    if (file.size > CALENDAR_PROFILE_PHOTO_MAX_BYTES) {
      setPhotoError(
        t(/* i18n-key-ignore */ "calendarStudio.settings.profile.photoSizeError", {
          defaultValue: "Photo cannot be over 5MB",
        }),
      );
      return;
    }
    setPhotoError(null);
    const previousPhotoOverride = photoOverride;
    let previewUrl: string | null = null;
    try {
      previewUrl = URL.createObjectURL(file);
      photoPreviewUrlRef.current = previewUrl;
      const uploadPromise = onUploadProfilePhoto(file, {
        onUploaded: (uploadedUrl) => setPhotoOverride({ url: uploadedUrl }),
      });
      setIsPhotoBusy(true);
      setPhotoOverride({ url: previewUrl });
      const url = await uploadPromise;
      setPhotoOverride({ url });
    } catch (error) {
      setPhotoOverride(previousPhotoOverride);
      setPhotoError(
        (error instanceof Error && error.message) ||
          t(/* i18n-key-ignore */ "calendarStudio.settings.profile.photoUploadError", {
            defaultValue: "Something went wrong, please try again.",
          }),
      );
    } finally {
      if (previewUrl && photoPreviewUrlRef.current === previewUrl) {
        photoPreviewUrlRef.current = null;
        URL.revokeObjectURL(previewUrl);
      }
      setIsPhotoBusy(false);
    }
  };

  const removePhoto = async () => {
    if (!onRemoveProfilePhoto) return;
    setPhotoError(null);
    setIsPhotoBusy(true);
    try {
      await onRemoveProfilePhoto();
      setPhotoOverride({ url: null });
    } catch {
      setPhotoError(
        t(/* i18n-key-ignore */ "calendarStudio.settings.profile.photoUploadError", {
          defaultValue: "Something went wrong, please try again.",
        }),
      );
    } finally {
      setIsPhotoBusy(false);
    }
  };

  useEffect(() => {
    setSelectedPrimaryAccountId(primaryAccountId ?? "");
  }, [primaryAccountId]);

  useEffect(() => {
    onDirtyChange?.(hasChanges);
  }, [hasChanges, onDirtyChange]);

  useEffect(() => {
    if (!closeAttempted) return;
    if (hasChanges) setShowDiscardConfirm(true);
    onCloseAttemptHandled?.();
  }, [closeAttempted, hasChanges, onCloseAttemptHandled]);

  useEffect(() => {
    const requestId = ++availabilityRequestId.current;
    if (
      !usernameChanged ||
      !availabilityCheckRef.current ||
      validateSchedulingUsername(username)
    ) {
      setUsernameAvailability("idle");
      setUsernameAvailabilityFor(null);
      return () => {
        if (availabilityRequestId.current === requestId) {
          availabilityRequestId.current += 1;
        }
      };
    }

    setUsernameAvailability("checking");
    setUsernameAvailabilityFor(username);
    const timeoutId = window.setTimeout(() => {
      const checkUsername = availabilityCheckRef.current;
      if (!checkUsername) return;
      void checkUsername(username)
        .then((available) => {
          if (availabilityRequestId.current !== requestId) return;
          setUsernameAvailability(available ? "available" : "taken");
        })
        .catch(() => {
          if (availabilityRequestId.current !== requestId) return;
          setUsernameAvailability("error");
        });
    }, 250);

    return () => {
      window.clearTimeout(timeoutId);
      if (availabilityRequestId.current === requestId) {
        availabilityRequestId.current += 1;
      }
    };
  }, [canCheckUsernameAvailability, username, usernameChanged]);

  const usernameValidationError = usernameChanged
    ? validateSchedulingUsername(username)
    : null;
  const displayNameValidationError = displayNameChanged
    ? validateCalendarProfileName(displayName)
    : null;
  const usernameValidationMessage =
    usernameTouched || submitAttempted
      ? usernameValidationError === "required"
        ? t(/* i18n-key-ignore */ "calendarStudio.settings.profile.usernameRequired", {
            defaultValue: "Username cannot be empty.",
          })
        : usernameValidationError === "invalid-characters"
          ? t(/* i18n-key-ignore */ "calendarStudio.settings.profile.usernameInvalidCharacters", {
              defaultValue:
                "Username can only contain letters, numbers, “-” and “_”.",
            })
          : usernameValidationError === "missing-letter"
            ? t(/* i18n-key-ignore */ "calendarStudio.settings.profile.usernameMissingLetter", {
                defaultValue: "Username must include at least one letter.",
              })
            : usernameValidationError === "invalid-length"
              ? t(/* i18n-key-ignore */ "calendarStudio.settings.profile.usernameInvalidLength", {
                  defaultValue: "Username must be between 2 and 32 characters.",
                })
              : null
      : null;
  const displayNameValidationMessage =
    displayNameTouched || submitAttempted
      ? displayNameValidationError === "required"
        ? t(/* i18n-key-ignore */ "calendarStudio.settings.profile.fullNameRequired", {
            defaultValue: "Full name cannot be empty.",
          })
        : displayNameValidationError === "too-long"
          ? t(/* i18n-key-ignore */ "calendarStudio.settings.profile.fullNameTooLong", {
              defaultValue: "Full name must be between 1 and 256 characters.",
            })
          : displayNameValidationError === "unsupported-characters"
            ? t(/* i18n-key-ignore */ 
                "calendarStudio.settings.profile.fullNameUnsupportedCharacters",
                {
                  defaultValue: "Some characters aren’t allowed.",
                },
              )
            : null
      : null;
  const usernameTakenMessage = t(/* i18n-key-ignore */ 
    "calendarStudio.settings.profile.usernameTaken",
    { defaultValue: "This username has already been taken." },
  );
  const usernameAvailabilityMessage =
    usernameChanged &&
    !usernameValidationError &&
    usernameAvailabilityFor === username
      ? usernameAvailability === "checking"
        ? t(/* i18n-key-ignore */ "calendarStudio.settings.profile.usernameChecking", {
            defaultValue: "Checking username availability…",
          })
        : usernameAvailability === "available"
          ? t(/* i18n-key-ignore */ "calendarStudio.settings.profile.usernameAvailable", {
              defaultValue: "Username is available.",
            })
          : usernameAvailability === "taken"
            ? usernameTakenMessage
            : usernameAvailability === "error"
              ? t(/* i18n-key-ignore */ "calendarStudio.settings.profile.usernameAvailabilityError", {
                  defaultValue:
                    "Username availability could not be checked. Try again.",
                })
              : null
      : null;
  const usernameAvailabilityIsError =
    usernameAvailabilityFor === username &&
    (usernameAvailability === "taken" || usernameAvailability === "error");
  const usernameDescribedBy = [
    usernameValidationMessage ? "calendar-settings-username-error" : null,
    usernameAvailabilityMessage
      ? "calendar-settings-username-availability"
      : null,
  ]
    .filter(Boolean)
    .join(" ");

  const save = async () => {
    if (
      (!canEditUsername && !canEditDisplayName && !canEditPrimaryAccount) ||
      isSaving
    )
      return;
    setSubmitAttempted(true);
    if (usernameValidationError || displayNameValidationError) return;

    setIsSaving(true);
    setError(null);
    try {
      if (usernameChanged) {
        if (!onSaveUsername || !onCheckUsernameAvailability) {
          throw new Error("Username editing is not available.");
        }
        const requestId = ++availabilityRequestId.current;
        setUsernameAvailability("checking");
        setUsernameAvailabilityFor(username);
        let available: boolean;
        try {
          available = await onCheckUsernameAvailability(username);
        } catch {
          if (availabilityRequestId.current === requestId) {
            setUsernameAvailability("error");
          }
          return;
        }
        if (availabilityRequestId.current !== requestId) return;
        setUsernameAvailability(available ? "available" : "taken");
        if (!available) return;
        await onSaveUsername(username);
      }

      if (displayNameChanged && onSaveProfile) {
        await onSaveProfile({ displayName });
      }
      if (primaryAccountChanged) {
        await onSetPrimaryAccount?.(selectedPrimaryAccountId);
      }
      onDirtyChange?.(false);
      onClose();
      if (hasChanges) sonnerToast(t("calendarStudio.profileUpdated"));
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "errorCode" in error &&
        error.errorCode === "calendar_username_taken"
      ) {
        setUsernameAvailability("taken");
        sonnerToast.error(usernameTakenMessage);
      } else {
        setError(
          t(/* i18n-key-ignore */ "calendarStudio.settings.profile.updateError", {
            defaultValue: "Your profile could not be updated.",
          }),
        );
        sonnerToast.error(t("calendarStudio.updatingProfileFailed"), {
          description: t(/* i18n-key-ignore */ "calendarStudio.settings.profile.updateError", {
            defaultValue: "Your profile could not be updated.",
          }),
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const deleteAccount = async () => {
    if (!onDeleteAccount || isDeleting) return;
    setIsDeleting(true);
    setError(null);
    try {
      await onDeleteAccount();
      onClose();
    } catch {
      setError(
        t(/* i18n-key-ignore */ "calendarStudio.settings.profile.deleteError", {
          defaultValue:
            "Your account could not be deleted. Please try again. If this error persists, contact support.",
        }),
      );
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const cancel = () => {
    if (hasChanges) {
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  };

  return (
    <form
      className="calendar-settings-profile-page"
      data-settings-page="profile"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="calendar-settings-profile-body">
        <section
          aria-label={t(/* i18n-key-ignore */ "calendarStudio.settings.profile.profileSection", {
            defaultValue: "Account",
          })}
          className="calendar-settings-profile-section"
          id="calendar-settings-profile-account"
        >
          <div className="calendar-settings-profile-identity">
            {avatarUrl ? (
              <img
                alt=""
                className="calendar-settings-profile-avatar"
                src={avatarUrl}
              />
            ) : (
              <div
                aria-hidden="true"
                className="calendar-settings-profile-avatar calendar-settings-profile-avatar-fallback"
              >
                {initials}
              </div>
            )}
            <div className="calendar-settings-profile-name">
              {canEditDisplayName ? (
                <>
                  <label
                    className="calendar-settings-profile-name-label"
                    htmlFor="calendar-settings-profile-name"
                  >
                    {t(/* i18n-key-ignore */ "calendarStudio.settings.profile.fullName", {
                      defaultValue: "Full name",
                    })}
                  </label>
                  <TextField
                    autoComplete="name"
                    className="calendar-settings-username-input"
                    id="calendar-settings-profile-name"
                    aria-describedby={
                      displayNameValidationMessage
                        ? "calendar-settings-profile-name-error"
                        : undefined
                    }
                    aria-invalid={Boolean(displayNameValidationMessage)}
                    disabled={isSaving}
                    onBlur={() => setDisplayNameTouched(true)}
                    onChange={(event) => {
                      setDisplayName(event.currentTarget.value);
                      setDisplayNameTouched(true);
                      setError(null);
                    }}
                    value={displayName}
                  />
                  {displayNameValidationMessage ? (
                    <p
                      aria-live="polite"
                      className="calendar-settings-error"
                      id="calendar-settings-profile-name-error"
                    >
                      {displayNameValidationMessage}
                    </p>
                  ) : null}
                </>
              ) : (
                <>
                  <span className="calendar-settings-profile-name-label">
                    {t(/* i18n-key-ignore */ "calendarStudio.settings.profile.preferredName", {
                      defaultValue: "Preferred name",
                    })}
                  </span>
                  {profile.displayName ? (
                    <span>{profile.displayName}</span>
                  ) : null}
                </>
              )}
            </div>
          </div>
          {canEditPhoto ? (
            <div className="calendar-settings-profile-photo-actions">
              <input
                accept={CALENDAR_PROFILE_PHOTO_TYPES.join(",")}
                className="sr-only"
                data-testid="calendar-settings-profile-photo-input"
                hidden
                onChange={(event) => {
                  const input = event.currentTarget;
                  const file = input.files?.[0];
                  input.value = "";
                  void choosePhoto(file);
                }}
                ref={photoInputRef}
                tabIndex={-1}
                type="file"
              />
              <Button
                disabled={isPhotoBusy}
                onClick={() => photoInputRef.current?.click()}
                size="sm"
                type="button"
                variant="outline"
              >
                {hasCustomAvatar || avatarUrl
                  ? t(/* i18n-key-ignore */ "calendarStudio.settings.profile.changePhoto", {
                      defaultValue: "Change photo",
                    })
                  : t(/* i18n-key-ignore */ "calendarStudio.settings.profile.addPhoto", {
                      defaultValue: "Add photo",
                    })}
              </Button>
              {hasCustomAvatar && onRemoveProfilePhoto ? (
                <Button
                  disabled={isPhotoBusy}
                  onClick={() => void removePhoto()}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  {t(/* i18n-key-ignore */ "calendarStudio.settings.profile.removePhoto", {
                    defaultValue: "Remove photo",
                  })}
                </Button>
              ) : null}
              {photoError ? (
                <p
                  aria-live="polite"
                  className="calendar-settings-error"
                  role="alert"
                >
                  {photoError}
                </p>
              ) : null}
            </div>
          ) : null}
          {house ? <HouseProfileEmail /> : <ProfileEmailSettings />}
          {canEditPrimaryAccount ? (
            <div className="calendar-settings-field">
              <label
                className="calendar-settings-field-label"
                htmlFor="calendar-settings-primary-account"
              >
                {t(/* i18n-key-ignore */ "calendarStudio.settings.profile.primaryAccount", {
                  defaultValue: "Primary account",
                })}
                <span className="calendar-settings-field-label-detail">
                  {t(/* i18n-key-ignore */ "calendarStudio.settings.profile.primaryAccountDetail", {
                    defaultValue: "to log in to Calendar",
                  })}
                </span>
              </label>
              <CalendarChoice
                onValueChange={(value) => {
                  setSelectedPrimaryAccountId(value);
                  setError(null);
                }}
                value={selectedPrimaryAccountId}
                label={t(/* i18n-key-ignore */ "calendarStudio.settings.profile.primaryAccount", {
                  defaultValue: "Primary account",
                })}
                className="calendar-settings-select"
                disabled={isSaving}
                id="calendar-settings-primary-account"
                items={[
                  ...(primaryAccountOptions ?? []).map(
                    ({ id, label, available }) => ({
                      value: id,
                      label,
                      disabled: !available,
                    }),
                  ),
                ]}
              />
            </div>
          ) : null}
          {profile.editProfileUrl ? (
            <SettingsLink
              className="calendar-settings-external-link"
              href={profile.editProfileUrl}
              rel="noreferrer"
              target="_blank"
            >
              {t(/* i18n-key-ignore */ "calendarStudio.settings.profile.editProfile", {
                defaultValue: "Edit profile",
              })}
              <IconExternalLink aria-hidden="true" size={17} stroke={1.8} />
            </SettingsLink>
          ) : null}
        </section>

        {canEditUsername ? (
          <section
            aria-labelledby="calendar-settings-username-title"
            className="calendar-settings-profile-section calendar-settings-profile-section-username"
          >
            <h2
              className="calendar-settings-heading"
              id="calendar-settings-username-title"
            >
              {t(/* i18n-key-ignore */ "calendarStudio.settings.profile.usernameTitle", {
                defaultValue: "Username",
              })}
            </h2>
            <p className="calendar-settings-description">
              {t(/* i18n-key-ignore */ "calendarStudio.settings.profile.usernameDescription", {
                defaultValue:
                  "Your scheduling links include your username. After changing it, share the new addresses. The old ones stop working.",
              })}
            </p>
            <TextField
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              className="calendar-settings-username-input"
              id="calendar-settings-username"
              aria-describedby={usernameDescribedBy || undefined}
              aria-invalid={Boolean(
                usernameValidationMessage || usernameAvailabilityIsError,
              )}
              disabled={isSaving}
              onBlur={() => setUsernameTouched(true)}
              onChange={(event) => {
                setUsername(event.currentTarget.value);
                setUsernameTouched(true);
                setError(null);
              }}
              placeholder={
                profile.usernamePlaceholder ??
                t(/* i18n-key-ignore */ "calendarStudio.settings.profile.usernamePlaceholder", {
                  defaultValue: "Username",
                })
              }
              spellCheck={false}
              value={username}
            />
            {usernameValidationMessage ? (
              <p
                aria-live="polite"
                className="calendar-settings-error"
                id="calendar-settings-username-error"
              >
                {usernameValidationMessage}
              </p>
            ) : null}
            {usernameAvailabilityMessage ? (
              <p
                aria-live="polite"
                className={
                  usernameAvailabilityIsError
                    ? "calendar-settings-error"
                    : "calendar-settings-profile-field-status"
                }
                id="calendar-settings-username-availability"
              >
                {usernameAvailabilityMessage}
              </p>
            ) : null}
          </section>
        ) : null}

        {onDeleteAccount ? (
          <section
            aria-label={t(/* i18n-key-ignore */ "calendarStudio.settings.profile.deleteSection", {
              defaultValue: "Delete Calendar account",
            })}
            className="calendar-settings-profile-section calendar-settings-profile-section-last"
            id="calendar-settings-profile-delete-account"
          >
            <p className="calendar-settings-description">
              {t(/* i18n-key-ignore */ "calendarStudio.settings.profile.deleteDescription", {
                defaultValue:
                  "Remove your Calendar account and its data permanently. Your events and contacts stay in Google.",
              })}
            </p>
            <Button
              className="calendar-settings-delete-button"
              onClick={() => {
                setError(null);
                setShowDeleteConfirm(true);
                setShowDiscardConfirm(false);
              }}
              size="sm"
              type="button"
              variant={house ? "outline-destructive" : "outline"}
            >
              {t(/* i18n-key-ignore */ "calendarStudio.settings.profile.deleteButton", {
                defaultValue: "Delete Calendar account",
              })}
            </Button>
          </section>
        ) : null}
        {error ? (
          <p aria-live="assertive" className="calendar-settings-error">
            {error}
          </p>
        ) : null}
      </div>

      {canEditUsername ||
      canEditDisplayName ||
      canEditPrimaryAccount ||
      showDeleteConfirm ||
      showDiscardConfirm ? (
        <footer
          className={
            house
              ? "calendar-profile-actions"
              : "calendar-settings-profile-footer"
          }
        >
          {showDeleteConfirm ? (
            <>
              <span className="calendar-settings-profile-confirmation-title">
                {t(/* i18n-key-ignore */ "calendarStudio.settings.profile.deleteConfirmationTitle", {
                  defaultValue: "Delete Calendar account?",
                })}
              </span>
              <Button
                disabled={isDeleting}
                onClick={() => setShowDeleteConfirm(false)}
                size="sm"
                type="button"
                variant="outline"
              >
                {t(/* i18n-key-ignore */ "calendarStudio.settings.profile.cancelDelete", {
                  defaultValue: "Cancel",
                })}
              </Button>
              <Button
                className="calendar-settings-delete-button"
                disabled={isDeleting}
                onClick={() => void deleteAccount()}
                size="sm"
                type="button"
                variant={house ? "outline-destructive" : "outline"}
              >
                {isDeleting
                  ? t(/* i18n-key-ignore */ "calendarStudio.settings.profile.deleting", {
                      defaultValue: "Deleting Calendar account…",
                    })
                  : t(/* i18n-key-ignore */ "calendarStudio.settings.profile.confirmDelete", {
                      defaultValue: "Permanently delete account",
                    })}
              </Button>
            </>
          ) : showDiscardConfirm ? (
            <>
              <span className="calendar-settings-profile-confirmation-title">
                {t(/* i18n-key-ignore */ "calendarStudio.settings.profile.discardChanges", {
                  defaultValue: "Discard changes?",
                })}
              </span>
              <Button
                key="continue-editing"
                onClick={() => {
                  setShowDiscardConfirm(false);
                  onKeepEditing?.();
                }}
                size="sm"
                type="button"
                variant="outline"
              >
                {t(/* i18n-key-ignore */ "calendarStudio.settings.profile.continueEditing", {
                  defaultValue: "Continue editing",
                })}
              </Button>
              <Button
                className="calendar-settings-delete-button"
                onClick={onDiscardChanges ?? onClose}
                size="sm"
                type="button"
                variant={house ? "outline-destructive" : "outline"}
              >
                {t(/* i18n-key-ignore */ "calendarStudio.settings.profile.discardAndDismiss", {
                  defaultValue: "Discard and dismiss",
                })}
              </Button>
            </>
          ) : (
            <>
              <Button
                onClick={cancel}
                size="sm"
                type="button"
                variant="outline"
              >
                {t(/* i18n-key-ignore */ "calendarStudio.settings.profile.cancel", {
                  defaultValue: "Cancel",
                })}
              </Button>
              <Button
                key="update-profile"
                disabled={isSaving || isDeleting}
                size="sm"
                type="submit"
              >
                {t(/* i18n-key-ignore */ "calendarStudio.settings.profile.update", {
                  defaultValue: "Update",
                })}
              </Button>
            </>
          )}
        </footer>
      ) : null}
    </form>
  );
}

export function CalendarConferencingSettingsPage({
  providers,
  onSelectProvider,
  onProviderAction,
  onManageCalendarAccounts,
  customVideoLinks,
  onCreateCustomVideoLink,
  onUpdateCustomVideoLink,
  onRemoveCustomVideoLink,
  customVideoLinkLearnMoreUrl,
  initialCustomLinkFormOpen = false,
}: CalendarConferencingSettingsPageProps) {
  const TextField = useIsHouseSkin() ? Input : "input";
  const t = useT();
  const [pendingProviderId, setPendingProviderId] = useState<string | null>(
    null,
  );
  const [clearedDefaultProviderId, setClearedDefaultProviderId] = useState<
    string | null
  >(null);
  const [pendingLinkId, setPendingLinkId] = useState<string | null>(null);
  const linkNameLabel = t(/* i18n-key-ignore */ 
    "calendarStudio.settings.conferencing.customLink.namePlaceholder",
    { defaultValue: "Name" },
  );
  const linkUrlLabel = t(/* i18n-key-ignore */ 
    "calendarStudio.settings.conferencing.customLink.urlPlaceholder",
    { defaultValue: "Conferencing link" },
  );
  const [editingLink, setEditingLink] = useState<{
    id?: string;
    label: string;
    url: string;
  } | null>(() => (initialCustomLinkFormOpen ? { label: "", url: "" } : null));
  const [error, setError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (
      clearedDefaultProviderId &&
      !providers.some(
        (provider) =>
          provider.id === clearedDefaultProviderId && provider.selected,
      )
    ) {
      setClearedDefaultProviderId(null);
    }
  }, [clearedDefaultProviderId, providers]);

  const runProviderAction = async (
    providerId: string,
    action: "connect" | "disconnect",
  ) => {
    if (!onProviderAction) return;
    const selectedProviderId =
      providers.find((provider) => provider.selected)?.id ?? null;
    setPendingProviderId(providerId);
    setError(null);
    try {
      await onProviderAction(providerId, action);
      const disconnectedSelectedProviderId = getDisconnectedSelectedProviderId(
        selectedProviderId,
        providerId,
        action,
      );
      if (disconnectedSelectedProviderId) {
        setClearedDefaultProviderId(disconnectedSelectedProviderId);
      }
    } catch {
      setError(
        t(/* i18n-key-ignore */ "calendarStudio.settings.conferencing.actionError", {
          defaultValue:
            "The conferencing provider could not be updated. Try again.",
        }),
      );
      if (providerId === "zoom" && action === "disconnect") {
        sonnerToast.error(t("calendarStudio.disconnectingZoomFailed"), {
          description: t("calendarStudio.unableToCompleteZoomDeauthorisation"),
        });
      }
    } finally {
      setPendingProviderId(null);
    }
  };

  const saveCustomLink = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingLink || pendingLinkId) return;

    const normalizedUrl = normalizeConferenceWebsiteAddress(editingLink.url);
    const label = editingLink.label;
    if (!label.trim()) {
      setValidationError(
        t(/* i18n-key-ignore */ "calendarStudio.settings.conferencing.customLink.nameRequired", {
          defaultValue: "Enter a name for this link",
        }),
      );
      return;
    }
    if (!normalizedUrl) {
      setValidationError(
        t(/* i18n-key-ignore */ "calendarStudio.settings.conferencing.customLink.invalid", {
          defaultValue: "Must be a valid URL",
        }),
      );
      return;
    }

    const linkId = editingLink.id ?? "new";
    setPendingLinkId(linkId);
    setError(null);
    setValidationError(null);
    try {
      const input = { label, url: normalizedUrl };
      const updating = Boolean(editingLink.id);
      if (editingLink.id) {
        if (!onUpdateCustomVideoLink) return;
        await onUpdateCustomVideoLink(editingLink.id, input);
      } else {
        if (!onCreateCustomVideoLink) return;
        await onCreateCustomVideoLink(input);
      }
      setEditingLink(null);
      sonnerToast(
        t(
          updating
            ? "calendarStudio.customConferencingUpdated"
            : "calendarStudio.customConferencingAdded",
        ),
      );
    } catch {
      setError(
        t(/* i18n-key-ignore */ "calendarStudio.settings.conferencing.customLink.saveError", {
          defaultValue: "The conferencing link could not be saved. Try again.",
        }),
      );
      const updating = Boolean(editingLink?.id);
      sonnerToast.error(
        t(
          updating
            ? "calendarStudio.updatingConferencingFailed"
            : "calendarStudio.addConferencingFailed",
        ),
        {
          description: t(
            updating
              ? "calendarStudio.failedToUpdateCustomConferencing"
              : "calendarStudio.failedToAddCustomConferencing",
          ),
        },
      );
    } finally {
      setPendingLinkId(null);
    }
  };

  const removeCustomLink = async (linkId: string) => {
    if (!onRemoveCustomVideoLink || pendingLinkId) return;
    setPendingLinkId(linkId);
    setError(null);
    try {
      await onRemoveCustomVideoLink(linkId);
      sonnerToast(t("calendarStudio.customConferencingRemoved"));
    } catch {
      setError(
        t(/* i18n-key-ignore */ "calendarStudio.settings.conferencing.customLink.removeError", {
          defaultValue:
            "The conferencing link could not be removed. Try again.",
        }),
      );
      sonnerToast.error(t("calendarStudio.unableToRemoveCustomConferencing"));
    } finally {
      setPendingLinkId(null);
    }
  };

  return (
    <div className="calendar-settings-page" data-settings-page="conferencing">
      {/* The content column opens with the page's own "Conferencing" title;
 the settings shell only carries the breadcrumb. */}
      <h1 className="calendar-settings-heading">
        {t("calendarStudio.settings.conferencing.title", {
          defaultValue: "Conferencing",
        })}
      </h1>
      <div className="calendar-settings-conferencing-content">
        <section
          aria-labelledby="calendar-settings-default-conferencing-title"
          className="calendar-settings-conferencing-intro"
        >
          <h2
            className="calendar-settings-heading"
            id="calendar-settings-default-conferencing-title"
          >
            {t(/* i18n-key-ignore */ "calendarStudio.settings.conferencing.defaultTitle", {
              defaultValue: "Default conferencing",
            })}
          </h2>
          <p className="calendar-settings-description">
            {t(/* i18n-key-ignore */ "calendarStudio.settings.conferencing.defaultDescription", {
              defaultValue:
                "Choose a default video service in the settings for each",
            })}{" "}
            {onManageCalendarAccounts ? (
              <SettingsAction
                className="calendar-settings-inline-link"
                onClick={onManageCalendarAccounts}
                type="button"
              >
                {t(/* i18n-key-ignore */ "calendarStudio.settings.conferencing.calendarAccountLink", {
                  defaultValue: "calendar account",
                })}
                <IconChevronRight aria-hidden="true" size={15} stroke={1.8} />
              </SettingsAction>
            ) : (
              t(/* i18n-key-ignore */ "calendarStudio.settings.conferencing.calendarAccountLink", {
                defaultValue: "calendar account",
              })
            )}
          </p>
        </section>

        {/* The heading is always rendered; only the provider rows are
 conditional. */}
        <section
          aria-labelledby="calendar-settings-conferencing-title"
          className="calendar-settings-conferencing-providers"
        >
          <h2
            className="calendar-settings-heading calendar-settings-heading-muted"
            id="calendar-settings-conferencing-title"
          >
            {t(/* i18n-key-ignore */ "calendarStudio.settings.conferencing.providersTitle", {
              defaultValue: "Conferencing providers",
            })}
          </h2>
          {providers.length > 0 ? (
            <div className="calendar-settings-provider-list">
              {providers.map((provider) => {
                const isSelected =
                  provider.selected && provider.id !== clearedDefaultProviderId;
                const isPending = pendingProviderId === provider.id;
                const learnMoreUrl =
                  provider.learnMoreUrl ??
                  (provider.id === "zoom"
                    ? CALENDAR_HELP_LINKS.customVideoLinks
                    : undefined);
                const actionLabel = provider.action
                  ? isPending
                    ? provider.action.kind === "connect"
                      ? t(/* i18n-key-ignore */ "calendarStudio.settings.conferencing.connecting", {
                          defaultValue: "Connecting…",
                        })
                      : t(/* i18n-key-ignore */ 
                          "calendarStudio.settings.conferencing.disconnecting",
                          {
                            defaultValue: "Disconnecting…",
                          },
                        )
                    : provider.action.label
                  : null;
                const providerContent = (
                  <>
                    <span
                      className={`calendar-settings-provider-icon${
                        provider.id === "zoom" && !provider.icon
                          ? " calendar-settings-provider-icon-zoom"
                          : ""
                      }`}
                    >
                      {provider.icon ??
                        (provider.id === "zoom" ? (
                          <IconBrandZoom aria-hidden="true" size={16} />
                        ) : provider.id === "meet" ? (
                          <span
                            aria-hidden="true"
                            className="calendar-settings-provider-meet-mark"
                          >
                            <span className="calendar-settings-provider-meet-body" />
                            <span className="calendar-settings-provider-meet-lens" />
                          </span>
                        ) : (
                          <IconVideo aria-hidden="true" size={20} />
                        ))}
                    </span>
                    <span className="calendar-settings-provider-name">
                      <span>{provider.label}</span>
                      {!isSelected && provider.statusText ? (
                        <span className="calendar-settings-provider-status">
                          {provider.statusText}
                        </span>
                      ) : !isSelected && provider.connected ? (
                        <span
                          aria-hidden="true"
                          className="calendar-settings-provider-status calendar-settings-provider-status-placeholder"
                        />
                      ) : null}
                    </span>
                    {isSelected ? (
                      <span
                        aria-label={t(/* i18n-key-ignore */ 
                          "calendarStudio.settings.conferencing.selected",
                          { defaultValue: "Selected" },
                        )}
                        className="calendar-settings-provider-selected"
                      >
                        <IconCheck aria-hidden="true" size={18} stroke={2} />
                        {provider.statusText ? (
                          <span>{provider.statusText}</span>
                        ) : null}
                      </span>
                    ) : null}
                  </>
                );

                return (
                  <div
                    className={`calendar-settings-provider-row${
                      !isSelected && (provider.statusText || provider.connected)
                        ? " calendar-settings-provider-row-with-status"
                        : ""
                    }`}
                    key={provider.id}
                  >
                    {onSelectProvider ? (
                      <SettingsAction
                        aria-pressed={isSelected}
                        className="calendar-settings-provider-select"
                        onClick={() => {
                          if (provider.id === clearedDefaultProviderId) {
                            setClearedDefaultProviderId(null);
                          }
                          onSelectProvider(provider.id);
                        }}
                        type="button"
                      >
                        {providerContent}
                      </SettingsAction>
                    ) : (
                      <div className="calendar-settings-provider-readonly">
                        {providerContent}
                      </div>
                    )}
                    {provider.configureUrl ? (
                      <SettingsLink
                        className="calendar-settings-provider-configure"
                        href={provider.configureUrl}
                        rel="noreferrer"
                        target="_blank"
                      >
                        {t(/* i18n-key-ignore */ "calendarStudio.settings.conferencing.configure", {
                          defaultValue: "Configure",
                        })}
                        <IconExternalLink aria-hidden="true" size={16} />
                      </SettingsLink>
                    ) : null}
                    {learnMoreUrl ? (
                      <SettingsLink
                        aria-label={t(/* i18n-key-ignore */ 
                          "calendarStudio.settings.conferencing.learnMoreAbout",
                          {
                            defaultValue: "Learn more about {{provider}}",
                            provider: provider.label,
                          },
                        )}
                        className="calendar-settings-provider-configure"
                        href={learnMoreUrl}
                        rel="noreferrer"
                        target="_blank"
                      >
                        {t(/* i18n-key-ignore */ 
                          "calendarStudio.settings.conferencing.customLink.learnMore",
                          { defaultValue: "Learn more" },
                        )}
                        <IconArrowUpRight aria-hidden="true" size={16} />
                      </SettingsLink>
                    ) : null}
                    {provider.action && actionLabel && onProviderAction ? (
                      <Button
                        className={
                          provider.action.kind === "disconnect"
                            ? "calendar-settings-provider-disconnect"
                            : "calendar-settings-provider-connect"
                        }
                        disabled={isPending}
                        onClick={() =>
                          void runProviderAction(
                            provider.id,
                            provider.action!.kind,
                          )
                        }
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        {actionLabel}
                      </Button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}
        </section>

        {customVideoLinks.length > 0 ||
        onCreateCustomVideoLink ||
        onUpdateCustomVideoLink ||
        onRemoveCustomVideoLink ||
        customVideoLinkLearnMoreUrl ? (
          <section
            aria-label={t(/* i18n-key-ignore */ 
              "calendarStudio.settings.conferencing.customLink.title",
              { defaultValue: "Custom video link" },
            )}
            className="calendar-settings-custom-link-card"
            id="calendar-settings-custom-video-link"
          >
            <IconLink
              aria-hidden="true"
              className="calendar-settings-custom-link-icon"
              size={20}
              stroke={1.8}
            />
            <div className="calendar-settings-custom-link-content">
              {editingLink && pendingLinkId === null ? (
                <form
                  className="calendar-settings-custom-link-form"
                  onSubmit={(event) => void saveCustomLink(event)}
                >
                  <TextField
                    autoFocus
                    autoComplete="off"
                    className="calendar-settings-custom-link-input"
                    maxLength={80}
                    onChange={(event) => {
                      setEditingLink({
                        ...editingLink,
                        label: event.currentTarget.value,
                      });
                      setValidationError(null);
                    }}
                    aria-label={linkNameLabel}
                    placeholder={linkNameLabel}
                    value={editingLink.label}
                  />
                  <TextField
                    autoComplete="url"
                    className="calendar-settings-custom-link-input"
                    inputMode="url"
                    onChange={(event) => {
                      setEditingLink({
                        ...editingLink,
                        url: event.currentTarget.value,
                      });
                      setValidationError(null);
                    }}
                    aria-label={linkUrlLabel}
                    placeholder={linkUrlLabel}
                    value={editingLink.url}
                  />
                  <div className="calendar-settings-custom-link-actions">
                    <Button
                      disabled={pendingLinkId !== null}
                      onClick={() => {
                        setEditingLink(null);
                        setError(null);
                        setValidationError(null);
                      }}
                      size="sm"
                      type="button"
                      variant="ghost"
                    >
                      {t(/* i18n-key-ignore */ 
                        "calendarStudio.settings.conferencing.customLink.cancel",
                        {
                          defaultValue: "Cancel",
                        },
                      )}
                    </Button>
                    <Button
                      disabled={
                        pendingLinkId !== null ||
                        !editingLink.label ||
                        !editingLink.url ||
                        (editingLink.id
                          ? !onUpdateCustomVideoLink
                          : !onCreateCustomVideoLink)
                      }
                      size="sm"
                      type="submit"
                      variant="outline"
                    >
                      {pendingLinkId !== null
                        ? t(/* i18n-key-ignore */ 
                            "calendarStudio.settings.conferencing.customLink.saving",
                            {
                              defaultValue: "Saving…",
                            },
                          )
                        : t(/* i18n-key-ignore */ 
                            "calendarStudio.settings.conferencing.customLink.save",
                            {
                              defaultValue: "Save",
                            },
                          )}
                    </Button>
                  </div>
                </form>
              ) : customVideoLinks.length ? (
                <div className="calendar-settings-custom-link-list">
                  {customVideoLinks.map((link) => (
                    <div
                      className="calendar-settings-custom-link-row"
                      key={link.id}
                    >
                      <div className="calendar-settings-custom-link-details">
                        <span className="calendar-settings-custom-link-name">
                          {link.label}
                        </span>
                        <span className="calendar-settings-custom-link-url">
                          {link.url}
                        </span>
                      </div>
                      {onUpdateCustomVideoLink ? (
                        <Button
                          disabled={pendingLinkId !== null}
                          onClick={() => setEditingLink(link)}
                          size="sm"
                          type="button"
                          variant="ghost"
                        >
                          {t(/* i18n-key-ignore */ 
                            "calendarStudio.settings.conferencing.customLink.edit",
                            { defaultValue: "Edit" },
                          )}
                        </Button>
                      ) : null}
                      {onRemoveCustomVideoLink ? (
                        <Button
                          disabled={pendingLinkId !== null}
                          onClick={() => void removeCustomLink(link.id)}
                          size="sm"
                          type="button"
                          variant="ghost"
                        >
                          {pendingLinkId === link.id
                            ? t(/* i18n-key-ignore */ 
                                "calendarStudio.settings.conferencing.customLink.removing",
                                {
                                  defaultValue: "Removing…",
                                },
                              )
                            : t(/* i18n-key-ignore */ 
                                "calendarStudio.settings.conferencing.customLink.remove",
                                {
                                  defaultValue: "Remove",
                                },
                              )}
                        </Button>
                      ) : null}
                    </div>
                  ))}
                  {onCreateCustomVideoLink ? (
                    <Button
                      disabled={pendingLinkId !== null}
                      onClick={() => setEditingLink({ label: "", url: "" })}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      {t(/* i18n-key-ignore */ 
                        "calendarStudio.settings.conferencing.customLink.add",
                        {
                          defaultValue: "Add",
                        },
                      )}
                    </Button>
                  ) : null}
                </div>
              ) : (
                <>
                  <span className="calendar-settings-custom-link-title">
                    {t(/* i18n-key-ignore */ 
                      "calendarStudio.settings.conferencing.customLink.title",
                      {
                        defaultValue: "Custom video link",
                      },
                    )}
                  </span>
                  <div className="calendar-settings-custom-link-actions">
                    {customVideoLinkLearnMoreUrl ? (
                      <SettingsLink
                        className="calendar-settings-provider-configure"
                        href={customVideoLinkLearnMoreUrl}
                        rel="noreferrer"
                        target="_blank"
                      >
                        {t(/* i18n-key-ignore */ 
                          "calendarStudio.settings.conferencing.customLink.learnMore",
                          { defaultValue: "Learn more" },
                        )}
                        <IconArrowUpRight aria-hidden="true" size={16} />
                      </SettingsLink>
                    ) : null}
                    {onCreateCustomVideoLink ? (
                      <Button
                        className="calendar-settings-custom-link-add"
                        disabled={pendingLinkId !== null}
                        onClick={() => {
                          setError(null);
                          setEditingLink({ label: "", url: "" });
                        }}
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        {t(/* i18n-key-ignore */ 
                          "calendarStudio.settings.conferencing.customLink.add",
                          {
                            defaultValue: "Add",
                          },
                        )}
                      </Button>
                    ) : null}
                  </div>
                </>
              )}
            </div>
          </section>
        ) : null}
      </div>
      {validationError || error ? (
        <p aria-live="assertive" className="calendar-settings-error">
          {validationError || error}
        </p>
      ) : null}
    </div>
  );
}

type CalendarSettingsContextValue = {
  props: CalendarSettingsHostProps;
  preferences: Partial<CalendarGeneralSettingsPreferences>;
  locales: Array<{ id: string; label: string }>;
  profileIsDirty: boolean;
  setProfileIsDirty: (dirty: boolean) => void;
  profileCloseAttempted: boolean;
  setProfileCloseAttempted: (attempted: boolean) => void;
};

type CalendarSettingsNavigationState = {
  blocked: boolean;
  allowNextNavigation: () => void;
  proceed: () => void;
  reset: () => void;
};

const IDLE_SETTINGS_NAVIGATION: CalendarSettingsNavigationState = {
  blocked: false,
  allowNextNavigation: () => {},
  proceed: () => {},
  reset: () => {},
};

const CalendarSettingsContext =
  createContext<CalendarSettingsContextValue | null>(null);
const CalendarSettingsNavigationContext =
  createContext<CalendarSettingsNavigationState>(IDLE_SETTINGS_NAVIGATION);

function useCalendarSettings(): CalendarSettingsContextValue {
  const value = useContext(CalendarSettingsContext);
  if (!value) throw new Error("Calendar settings host is missing.");
  return value;
}

function CalendarMenuBarSettingsPage() {
  const t = useT();
  const unavailableDescription = "calendar-settings-desktop-only-hint";
  const { props } = useCalendarSettings();
  const { navigate } = useSettingsShell();
  const settings = {
    ...DEFAULT_CALENDAR_MENU_BAR_SETTINGS,
    ...props.menuBarSettings,
  };
  const available =
    props.menuBarAvailable === true &&
    props.onMenuBarSettingsChange !== undefined;
  const shortcutPlatform =
    props.globalShortcutPlatform ?? props.startupPlatform ?? "macos";
  const globalShortcuts = {
    ...getDefaultCalendarGlobalShortcuts(shortcutPlatform),
    ...props.globalShortcutsByPlatform?.[shortcutPlatform],
  };
  const reservedShortcutReferences =
    getReservedCalendarShortcutReferences(shortcutPlatform);
  const reservedShortcutLabels: Record<CalendarReservedShortcutAction, string> =
    {
      "open-command-list": t(
        "calendarStudio.settings.menuBar.shortcutReference.actions.commandList",
        { defaultValue: "Command menu" },
      ),
      "save-or-confirm": t(/* i18n-key-ignore */ 
        "calendarStudio.settings.menuBar.shortcutReference.actions.saveOrConfirm",
        { defaultValue: "Save or confirm" },
      ),
      delete: t(
        "calendarStudio.settings.menuBar.shortcutReference.actions.delete",
        { defaultValue: "Delete instantly" },
      ),
      "delete-with-shift": t(
        "calendarStudio.settings.menuBar.shortcutReference.actions.deleteWithShift",
        { defaultValue: "Delete instantly" },
      ),
      cut: t("calendarStudio.settings.menuBar.shortcutReference.actions.cut", {
        defaultValue: "Cut",
      }),
      copy: t(
        "calendarStudio.settings.menuBar.shortcutReference.actions.copy",
        { defaultValue: "Copy" },
      ),
      paste: t(
        "calendarStudio.settings.menuBar.shortcutReference.actions.paste",
        { defaultValue: "Paste" },
      ),
      duplicate: t(
        "calendarStudio.settings.menuBar.shortcutReference.actions.duplicate",
        { defaultValue: "Duplicate" },
      ),
      "copy-snippet": t(/* i18n-key-ignore */ 
        "calendarStudio.settings.menuBar.shortcutReference.actions.copySnippet",
        { defaultValue: "Copy snippet" },
      ),
      "copy-scheduling-link": t(/* i18n-key-ignore */ 
        "calendarStudio.settings.menuBar.shortcutReference.actions.copySchedulingLink",
        { defaultValue: "Copy scheduling link" },
      ),
      "restore-hour-size": t(
        "calendarStudio.settings.menuBar.shortcutReference.actions.restoreHourSize",
        { defaultValue: "Default hour size" },
      ),
      "zoom-hours-in": t(
        "calendarStudio.settings.menuBar.shortcutReference.actions.zoomHoursIn",
        { defaultValue: "Zoom hours in" },
      ),
      "zoom-hours-out": t(
        "calendarStudio.settings.menuBar.shortcutReference.actions.zoomHoursOut",
        { defaultValue: "Zoom hours out" },
      ),
    };
  const startupAvailable = props.onStartupSettingsChange !== undefined;
  const disabled = !available;
  const menuBarControlsDisabled = disabled || !settings.enabled;
  const previewTimingDisabled =
    menuBarControlsDisabled ||
    (!settings.showEventTitle && !settings.showEventTime);
  const update = (patch: Partial<CalendarMenuBarSettings>) =>
    props.onMenuBarSettingsChange?.(patch);
  const eventHorizonLabel = (days: number) => {
    switch (days) {
      case 1:
        return t("calendarStudio.today");
      case 2:
        return t("calendarStudio.settings.menuBar.todayAndTomorrow", {
          defaultValue: "Today and tomorrow",
        });
      case 7:
        return t("calendarStudio.settings.menuBar.oneWeek", {
          defaultValue: "1 week",
        });
      case 14:
        return t("calendarStudio.settings.menuBar.twoWeeks", {
          defaultValue: "2 weeks",
        });
      case 30:
        return t("calendarStudio.settings.menuBar.oneMonth", {
          defaultValue: "1 month",
        });
      default:
        return t("calendarStudio.settings.menuBar.days", {
          count: days,
          defaultValue: "{{count}} days",
        });
    }
  };

  return (
    <div className="calendar-settings-page" data-settings-page="menu-bar">
      {disabled ? (
        <p
          className="calendar-settings-description"
          id={unavailableDescription}
        >
          {t("calendarStudio.settings.desktopOnly", {
            defaultValue: "These controls are available in the desktop app.",
          })}
        </p>
      ) : null}
      <section
        aria-label={t("calendarStudio.settings.menuBar.calendar", {
          defaultValue: "Menu bar calendar",
        })}
        className="calendar-settings-section"
      >
        <SettingsSwitchRow
          checked={settings.enabled}
          disabled={disabled}
          id="calendar-settings-menu-bar-enabled"
          label={t("calendarStudio.settings.menuBar.calendar", {
            defaultValue: "Menu bar calendar",
          })}
          onCheckedChange={(enabled) => update({ enabled })}
        />
        <p className="calendar-settings-description">
          {t("calendarStudio.settings.menuBar.description", {
            // The corner wording depends on platform: Apple platforms show top right, others
            // (Windows) show bottom right.
            defaultValue: isApplePlatform()
              ? "See what’s coming up in the upper-right corner of your screen."
              : "See what’s coming up in the lower-right corner of your screen.",
          })}
        </p>
      </section>

      <section
        aria-labelledby="calendar-settings-menu-bar-filters-title"
        className="calendar-settings-section"
      >
        <h2
          className="calendar-settings-heading"
          id="calendar-settings-menu-bar-filters-title"
        >
          {t("calendarStudio.settings.menuBar.filters", {
            defaultValue: "Include events:",
          })}
        </h2>
        <p className="calendar-settings-description">
          {t("calendarStudio.settings.menuBar.calendarsDescription", {
            defaultValue:
              "Pick calendars in the sidebar to show their events. Hidden calendars and events you declined stay out of the list.",
          })}
        </p>
        <div className="calendar-settings-field">
          <label
            className="calendar-settings-field-label"
            htmlFor="calendar-settings-menu-bar-event-horizon"
          >
            {t("calendarStudio.settings.menuBar.includeEvents", {
              defaultValue: "Include events:",
            })}
          </label>
          <CalendarChoice
            disabled={menuBarControlsDisabled}
            onValueChange={(value) =>
              update({ eventHorizonDays: Number(value) })
            }
            value={String(settings.eventHorizonDays)}
            description={disabled ? unavailableDescription : undefined}
            label={t("calendarStudio.settings.menuBar.includeEvents", {
              defaultValue: "Include events:",
            })}
            className="calendar-settings-select"
            id="calendar-settings-menu-bar-event-horizon"
            items={[
              ...[1, 2, 3, 4, 5, 6, 7, 14, 30].map((days) => ({
                value: String(days),
                label: eventHorizonLabel(days),
              })),
            ]}
          />
        </div>
        <div className="calendar-settings-switch-list">
          <SettingsSwitchRow
            checked={settings.includeAllDayEvents}
            disabled={menuBarControlsDisabled}
            id="calendar-settings-menu-bar-all-day"
            label={t("calendarStudio.settings.menuBar.allDayEvents", {
              defaultValue: "All-day events",
            })}
            onCheckedChange={(includeAllDayEvents) =>
              update({ includeAllDayEvents })
            }
          />
          <SettingsSwitchRow
            checked={settings.includeEventsWithoutParticipants}
            disabled={menuBarControlsDisabled}
            id="calendar-settings-menu-bar-participants"
            label={t(
              "calendarStudio.settings.menuBar.eventsWithoutParticipants",
              {
                defaultValue: "Events without participants",
              },
            )}
            onCheckedChange={(includeEventsWithoutParticipants) =>
              update({ includeEventsWithoutParticipants })
            }
          />
          <SettingsSwitchRow
            checked={settings.includeEventsWithoutDetails}
            disabled={menuBarControlsDisabled}
            id="calendar-settings-menu-bar-no-details"
            label={t("calendarStudio.settings.menuBar.eventsWithoutDetails", {
              defaultValue: "Events without conferencing / location",
            })}
            onCheckedChange={(includeEventsWithoutDetails) =>
              update({ includeEventsWithoutDetails })
            }
          />
        </div>
      </section>

      {/* The menu-bar preview section renders only on Apple platforms. */}
      {isApplePlatform() ? (
        <section
          aria-labelledby="calendar-settings-menu-bar-preview-title"
          className="calendar-settings-section"
        >
          <h2
            className="calendar-settings-heading"
            id="calendar-settings-menu-bar-preview-title"
          >
            {t("calendarStudio.settings.menuBar.preview", {
              defaultValue: "Show the next event in the menu bar:",
            })}
          </h2>
          <div className="calendar-settings-field">
            <CalendarChoice
              disabled={previewTimingDisabled}
              onValueChange={(value) =>
                update({
                  previewMinutesBeforeEvent:
                    value as CalendarMenuBarSettings["previewMinutesBeforeEvent"],
                })
              }
              value={settings.previewMinutesBeforeEvent}
              description={disabled ? unavailableDescription : undefined}
              label={t("calendarStudio.settings.menuBar.preview", {
                defaultValue: "Show the next event in the menu bar:",
              })}
              className="calendar-settings-select"
              id="calendar-settings-menu-bar-preview-horizon"
              items={[
                {
                  value: "start",
                  label: t("calendarStudio.settings.menuBar.atStart", {
                    defaultValue: "At start of event",
                  }),
                },
                {
                  value: "15",
                  label: t("calendarStudio.settings.menuBar.minutesBefore", {
                    count: 15,
                    defaultValue: "15 minutes before event",
                  }),
                },
                {
                  value: "30",
                  label: t("calendarStudio.settings.menuBar.minutesBefore", {
                    count: 30,
                    defaultValue: "30 minutes before event",
                  }),
                },
                ...[1, 4, 8, 12, 24].map((hours) => ({
                  value: String(hours * 60),
                  label:
                    hours === 1
                      ? t("calendarStudio.settings.menuBar.hourBefore", {
                          defaultValue: "1 hour before event",
                        })
                      : t("calendarStudio.settings.menuBar.hoursBefore", {
                          count: hours,
                          defaultValue: "{{count}} hours before event",
                        }),
                })),
                {
                  value: "always",
                  label: t("calendarStudio.settings.menuBar.always", {
                    defaultValue: "Always",
                  }),
                },
              ]}
            />
          </div>
          <div className="calendar-settings-switch-list">
            <SettingsSwitchRow
              checked={settings.showEventTitle}
              disabled={menuBarControlsDisabled}
              id="calendar-settings-menu-bar-event-title"
              label={t("calendarStudio.settings.menuBar.eventTitle", {
                defaultValue: "Event title",
              })}
              onCheckedChange={(showEventTitle) => update({ showEventTitle })}
            />
            <SettingsSwitchRow
              checked={settings.showEventTime}
              disabled={menuBarControlsDisabled}
              id="calendar-settings-menu-bar-preview-time"
              label={t("calendarStudio.settings.menuBar.eventTime", {
                defaultValue: "Event time",
              })}
              onCheckedChange={(showEventTime) => update({ showEventTime })}
            />
          </div>
        </section>
      ) : null}

      {startupAvailable ? (
        <section
          aria-labelledby="calendar-settings-startup-title"
          className="calendar-settings-section"
        >
          <h2
            className="calendar-settings-heading"
            id="calendar-settings-startup-title"
          >
            {t("calendarStudio.settings.menuBar.systemStartup", {
              defaultValue: "System startup",
            })}
          </h2>
          <p className="calendar-settings-description">
            {t(/* i18n-key-ignore */ "calendarStudio.settings.menuBar.startupSettingsLink", {
              defaultValue: "Configure system startup behavior in",
            })}{" "}
            <SettingsAction
              className="calendar-settings-shortcut-link"
              onClick={() =>
                navigate(CALENDAR_SETTINGS_PAGE_IDS.general, null, {
                  anchor: "calendar-settings-startup-title",
                })
              }
              type="button"
            >
              {t(/* i18n-key-ignore */ "calendarStudio.settings.menuBar.generalSettings", {
                defaultValue: "general settings",
              })}
            </SettingsAction>
          </p>
        </section>
      ) : null}

      <section
        aria-labelledby="calendar-settings-global-shortcuts-title"
        className="calendar-settings-section calendar-settings-section-last"
      >
        <h2
          className="calendar-settings-heading"
          id="calendar-settings-global-shortcuts-title"
        >
          {t("calendarStudio.settings.menuBar.globalShortcuts", {
            defaultValue: "System-wide keyboard shortcuts",
          })}
        </h2>
        <p className="calendar-settings-description">
          {t("calendarStudio.settings.menuBar.globalShortcutsDescription", {
            defaultValue:
              "Use these shortcuts even while another app is active.",
          })}
        </p>
        <GlobalShortcutEditor
          action="toggle-menu-bar-calendar"
          featureEnabled={settings.enabled}
          label={t("calendarStudio.settings.menuBar.showHideShortcut", {
            defaultValue: "Show / hide menu bar calendar with global shortcut:",
          })}
          {...(props.onGlobalShortcutChange
            ? { onShortcutChange: props.onGlobalShortcutChange }
            : {})}
          platform={shortcutPlatform}
          reservedShortcutLabels={reservedShortcutLabels}
          shortcuts={globalShortcuts}
        />
        <GlobalShortcutEditor
          action="join-upcoming-meeting"
          featureEnabled={settings.enabled}
          label={t("calendarStudio.settings.menuBar.joinMeetingShortcut", {
            defaultValue: "Global shortcut to join your next meeting:",
          })}
          {...(props.onGlobalShortcutChange
            ? { onShortcutChange: props.onGlobalShortcutChange }
            : {})}
          platform={shortcutPlatform}
          reservedShortcutLabels={reservedShortcutLabels}
          shortcuts={globalShortcuts}
        />
        <h3 className="calendar-settings-heading">
          {t("calendarStudio.settings.menuBar.shortcutReference.title", {
            defaultValue: "Reserved shortcuts",
          })}
        </h3>
        <div
          className="calendar-settings-reserved-shortcut-list"
          data-testid="menu-bar-reserved-shortcuts"
          role="list"
        >
          {reservedShortcutReferences.map((reference) => (
            <div
              className="calendar-settings-reserved-shortcut-row calendar-settings-description"
              data-reserved-shortcut={reference.action}
              key={reference.action}
              role="listitem"
            >
              <span>{reservedShortcutLabels[reference.action]}</span>
              <kbd>
                {formatCalendarGlobalShortcut(
                  reference.chord,
                  shortcutPlatform,
                )}
              </kbd>
            </div>
          ))}
        </div>
        {props.onOpenShortcutHelp ? (
          <ShortcutHelpButton
            onClick={() => props.onOpenShortcutHelp?.("calendar-navigation")}
          >
            {t("calendarStudio.settings.menuBar.shortcutHelp", {
              defaultValue: "Open keyboard shortcut guide",
            })}
          </ShortcutHelpButton>
        ) : null}
      </section>
    </div>
  );
}

function CalendarSettingsAccountRoute({
  accounts,
  redirectToFirst,
  children,
}: {
  accounts?: readonly { id: string }[] | undefined;
  redirectToFirst: boolean;
  children: ReactNode;
}) {
  const { navigate } = useSettingsShell();
  const firstAccountId = accounts?.[0]?.id;
  const loaded = accounts !== undefined;
  useEffect(() => {
    // With a connected account the accounts overview is an alias for the first account's detail.
    // With none there is still an accounts surface to open (the sidebar carries Add calendar
    // account), so stay on this page rather than silently landing on General.
    if (!redirectToFirst || !loaded || !firstAccountId) return;
    navigate(CALENDAR_SETTINGS_PAGE_IDS.account, firstAccountId, {
      replace: true,
    });
  }, [firstAccountId, loaded, navigate, redirectToFirst]);
  return <>{children}</>;
}

function CalendarSettingsAppPage({
  pageId,
  sub,
}: Pick<SettingsPageProps, "pageId" | "sub">) {
  const {
    props,
    preferences,
    locales,
    setProfileIsDirty,
    profileCloseAttempted,
    setProfileCloseAttempted,
  } = useCalendarSettings();
  const navigation = useContext(CalendarSettingsNavigationContext);
  const localeState = useLocale();
  const t = useT();
  const { navigate } = useSettingsShell();
  const aiWorkspace = props.aiWorkspace
    ? {
        ...props.aiWorkspace,
        onAddWorkspace:
          props.aiWorkspace.onAddWorkspace ?? props.onAddWorkspace,
      }
    : props.onAddWorkspace
      ? {
          selectedId: null,
          workspaces: [],
          onChange: () => undefined,
          onAddWorkspace: props.onAddWorkspace,
        }
      : undefined;

  const onPreferenceChange = useCallback<
    NonNullable<CalendarGeneralSettingsPageProps["onPreferenceChange"]>
  >(
    (key, value) => {
      if (key === "locale" && typeof value === "string") {
        void saveLocalePreferenceAndReload(
          value,
          localeState.setPreference,
          // app-req-ignore: a locale change reloads to load the new catalog bundle.
          () => window.location.reload(),
        ).catch(() => sonnerToast.error(t("calendarStudio.changeFailed")));
        return;
      }
      props.onGeneralPreferenceChange?.(key, value);
    },
    [localeState, props.onGeneralPreferenceChange, t],
  );
  const leaveProfile = useCallback(() => {
    setProfileIsDirty(false);
    setProfileCloseAttempted(false);
    navigation.allowNextNavigation();
    if (props.onCloseSettings) props.onCloseSettings();
    else navigate(CALENDAR_SETTINGS_PAGE_IDS.general);
  }, [
    navigate,
    navigation,
    props.onCloseSettings,
    setProfileCloseAttempted,
    setProfileIsDirty,
  ]);
  const discardProfileChanges = useCallback(() => {
    if (navigation.blocked) {
      setProfileIsDirty(false);
      navigation.proceed();
    } else {
      navigation.allowNextNavigation();
      leaveProfile();
    }
  }, [leaveProfile, navigation, setProfileIsDirty]);
  const keepEditingProfile = useCallback(() => {
    if (navigation.blocked) navigation.reset();
    setProfileCloseAttempted(false);
  }, [navigation, setProfileCloseAttempted]);
  const saveUsername = useCallback(
    async (username: string) => {
      await props.onSaveUsername?.(username);
      setProfileIsDirty(false);
    },
    [props.onSaveUsername, setProfileIsDirty],
  );
  const saveProfile = useCallback(
    async (patch: CalendarProfileSettingsUpdate) => {
      await props.onSaveProfile?.(patch);
      setProfileIsDirty(false);
    },
    [props.onSaveProfile, setProfileIsDirty],
  );

  useEffect(() => {
    if (
      pageId === CALENDAR_SETTINGS_PAGE_IDS.account &&
      sub &&
      sub !== props.calendarAccount?.id
    ) {
      props.onCalendarAccountSelect?.(sub);
    }
  }, [pageId, props.calendarAccount?.id, props.onCalendarAccountSelect, sub]);

  if (pageId === CALENDAR_SETTINGS_PAGE_IDS.menuBar) {
    return <CalendarMenuBarSettingsPage />;
  }
  if (pageId === CALENDAR_SETTINGS_PAGE_IDS.general) {
    return (
      <CalendarGeneralSettingsPage
        aiWorkspace={aiWorkspace}
        locales={locales}
        featureGatedLocalesEnabled={props.featureGatedLocalesEnabled}
        mapProviders={props.mapProviders}
        onOpenShortcutHelp={props.onOpenShortcutHelp}
        onPreferenceChange={onPreferenceChange}
        onSettingsChange={props.onViewSettingsChange}
        preferences={preferences}
        timeFormatSystemLabel={props.timeFormatSystemLabel}
        timeFormatCurrentTime={props.timeFormatCurrentTime}
        timeFormatExamples={props.timeFormatExamples}
        openWeekStartOptions={props.openWeekStartOptions}
        startupPlatform={props.startupPlatform}
        startupSettings={props.startupSettings}
        onStartupSettingsChange={props.onStartupSettingsChange}
        menuBarEnabled={
          props.menuBarSettings?.enabled ??
          DEFAULT_CALENDAR_MENU_BAR_SETTINGS.enabled
        }
        settings={props.viewSettings}
      />
    );
  }
  if (pageId === CALENDAR_SETTINGS_PAGE_IDS.profile) {
    return (
      <CalendarProfileSettingsPage
        closeAttempted={profileCloseAttempted}
        onClose={leaveProfile}
        onCloseAttemptHandled={() => setProfileCloseAttempted(false)}
        onDiscardChanges={discardProfileChanges}
        onDeleteAccount={props.onDeleteAccount}
        onSetPrimaryAccount={props.onSetPrimaryAccount}
        onDirtyChange={setProfileIsDirty}
        onKeepEditing={keepEditingProfile}
        onCheckUsernameAvailability={props.onCheckUsernameAvailability}
        onSaveProfile={props.onSaveProfile ? saveProfile : undefined}
        onSaveUsername={props.onSaveUsername ? saveUsername : undefined}
        onUploadProfilePhoto={props.onUploadProfilePhoto}
        onRemoveProfilePhoto={props.onRemoveProfilePhoto}
        primaryAccountId={props.primaryAccountId}
        primaryAccountOptions={props.primaryAccountOptions}
        profile={props.profile}
      />
    );
  }
  if (pageId === CALENDAR_SETTINGS_PAGE_IDS.notifications) {
    return (
      <CalendarNotificationsSettingsPage
        eventInvitesSupported={props.eventInvitesSupported ?? true}
        eventInvitesEnabled={
          props.viewSettings.eventInviteNotificationsEnabled ?? true
        }
        menuBarEnabled={props.menuBarSettings?.enabled ?? false}
        nativeNotificationPlatform={props.nativeNotificationPlatform}
        nativeNotificationSettings={props.nativeNotificationSettings}
        notificationHost={props.notificationHost}
        notificationPermission={props.notificationPermission}
        onNativeNotificationSettingsChange={
          props.onNativeNotificationSettingsChange
        }
        onEventInvitesEnabledChange={(enabled) =>
          props.onViewSettingsChange({
            eventInviteNotificationsEnabled: enabled,
          })
        }
        onOpenNativeNotificationSettings={
          props.onOpenNativeNotificationSettings
        }
        onPreviewNotificationSound={props.onPreviewNotificationSound}
        onRequestPermission={props.onRequestNotificationPermission}
        reminderSettings={props.reminderSettings}
      />
    );
  }
  if (pageId === CALENDAR_SETTINGS_PAGE_IDS.conferencing) {
    return (
      <CalendarConferencingSettingsPage
        customVideoLinkLearnMoreUrl={props.customVideoLinkLearnMoreUrl}
        customVideoLinks={props.conferencingCustomVideoLinks}
        initialCustomLinkFormOpen={props.initialCustomLinkFormOpen}
        onCreateCustomVideoLink={props.onCreateCustomVideoLink}
        onManageCalendarAccounts={props.onManageCalendarAccounts}
        onProviderAction={props.onConferencingProviderAction}
        onRemoveCustomVideoLink={props.onRemoveCustomVideoLink}
        onSelectProvider={props.onSelectConferencingProvider}
        onUpdateCustomVideoLink={props.onUpdateCustomVideoLink}
        providers={props.conferencingProviders}
      />
    );
  }
  if (pageId === CALENDAR_SETTINGS_PAGE_IDS.meetingNotes) {
    return (
      <MeetingNotesSettingsPage
        {...(sub ? { initialWorkspaceId: sub } : {})}
        {...(props.onMeetingNotesAutoShareChange
          ? { onAutoShareChange: props.onMeetingNotesAutoShareChange }
          : {})}
        {...(props.onDefaultMeetingDatabaseChange
          ? { onDefaultDatabaseChange: props.onDefaultMeetingDatabaseChange }
          : {})}
        {...(props.onReconnectMeetingNotesWorkspace
          ? { onReconnectWorkspace: props.onReconnectMeetingNotesWorkspace }
          : {})}
        {...(props.onDisconnectMeetingNotesWorkspace
          ? { onDisconnectWorkspace: props.onDisconnectMeetingNotesWorkspace }
          : {})}
        onDisconnectComplete={(workspaceId) => {
          const nextWorkspace = props.meetingNotesWorkspaces?.find(
            (entry) => entry.id !== workspaceId,
          );
          if (nextWorkspace) {
            navigate(CALENDAR_SETTINGS_PAGE_IDS.meetingNotes, nextWorkspace.id);
          } else {
            navigate(CALENDAR_SETTINGS_PAGE_IDS.general);
          }
        }}
        workspaces={props.meetingNotesWorkspaces ?? []}
      />
    );
  }
  const renderCalendarAccountSettings = () => {
    if (props.calendarAccounts?.length === 0 && props.onAddCalendarAccount) {
      return (
        <div
          className="calendar-settings-page"
          data-settings-page="calendar-account"
        >
          <section className="calendar-settings-section">
            <p className="calendar-settings-description">
              {t("calendarStudio.settings.calendarAccount.noAccountsConnected")}
            </p>
            <Button
              size="sm"
              type="button"
              onClick={props.onAddCalendarAccount}
            >
              {t("calendarStudio.addCalendarAccount")}
            </Button>
          </section>
        </div>
      );
    }
    const nextAccount = (props.calendarAccounts ?? []).find(
      (entry) => entry.id !== props.calendarAccount?.id,
    );
    const resolvedAccount =
      props.calendarAccount &&
      props.calendarAccount.defaultConferencing &&
      props.conferencingCustomVideoLinks.length > 0
        ? {
            ...props.calendarAccount,
            defaultConferencing: {
              ...props.calendarAccount.defaultConferencing,
              options: [
                ...props.calendarAccount.defaultConferencing.options,
                ...props.conferencingCustomVideoLinks
                  .map((link) => ({
                    id: `custom:${link.id}`,
                    label: link.label,
                  }))
                  .filter(
                    (customOption) =>
                      !props.calendarAccount?.defaultConferencing?.options.some(
                        (option) => option.id === customOption.id,
                      ),
                  ),
              ],
            },
          }
        : (props.calendarAccount ?? null);
    return (
      <CalendarAccountSettingsPage
        account={resolvedAccount}
        isLastCalendarAccount={(props.calendarAccounts?.length ?? 0) <= 1}
        meetingNotesWorkspaces={props.meetingNotesWorkspaces}
        onAddWorkspace={props.onAddWorkspace}
        onDefaultMeetingNotesWorkspaceChange={
          props.onCalendarDefaultMeetingNotesWorkspaceChange
        }
        onMeetingNotesShortcutChange={
          props.onCalendarMeetingNotesShortcutChange
        }
        onAccessRecovery={props.onCalendarAccessRecovery}
        onDefaultConferencingChange={props.onCalendarDefaultConferencingChange}
        defaultCalendarId={props.calendarDefaultCalendarId}
        onDefaultCalendarChange={props.onCalendarDefaultCalendarChange}
        calendarMenus={props.calendarMenus}
        onDisconnectCalendarAccount={props.onDisconnectCalendarAccount}
        onDisconnectComplete={() => {
          if (nextAccount) {
            props.onCalendarAccountSelect?.(nextAccount.id);
            navigate(CALENDAR_SETTINGS_PAGE_IDS.account, nextAccount.id);
          } else {
            navigate(CALENDAR_SETTINGS_PAGE_IDS.general);
          }
        }}
        onVisibilityChange={props.onCalendarVisibilityChange}
      />
    );
  };

  if (pageId === CALENDAR_SETTINGS_PAGE_IDS.accounts) {
    return (
      <CalendarSettingsAccountRoute
        accounts={props.calendarAccounts}
        redirectToFirst
      >
        {renderCalendarAccountSettings()}
      </CalendarSettingsAccountRoute>
    );
  }
  if (pageId === CALENDAR_SETTINGS_PAGE_IDS.account) {
    return (
      <CalendarSettingsAccountRoute redirectToFirst={false}>
        {renderCalendarAccountSettings()}
      </CalendarSettingsAccountRoute>
    );
  }
  if (pageId === CALENDAR_SETTINGS_PAGE_IDS.workspaces) {
    const workspaceEntries = getCalendarWorkspaceEntries(props);
    return (
      <section
        className="calendar-settings-page"
        data-settings-page="workspaces"
      >
        <SettingsEntryList
          addLabel={t("calendarStudio.settings.addWorkspace", {
            defaultValue: "Add workspace",
          })}
          entries={workspaceEntries}
          heading={t("calendarStudio.settings.workspaces", {
            defaultValue: "Workspaces",
          })}
          onAdd={props.onAddWorkspace}
          onSelect={(workspaceId) => {
            props.onWorkspaceSelect?.(workspaceId);
            navigate(CALENDAR_SETTINGS_PAGE_IDS.workspace, workspaceId);
          }}
          selectedId={props.aiWorkspace?.selectedId ?? undefined}
        />
      </section>
    );
  }
  if (pageId === CALENDAR_SETTINGS_PAGE_IDS.workspace) {
    const workspace = getCalendarWorkspaceEntries(props).find(
      (entry) => entry.id === sub,
    );
    const isSelected = props.aiWorkspace?.selectedId === workspace?.id;
    return (
      <section
        className="calendar-settings-page"
        data-settings-page="workspace"
      >
        <h2 className="calendar-settings-heading">
          {workspace?.label ??
            t("calendarStudio.settings.workspaceUnavailable", {
              defaultValue: "Workspace unavailable",
            })}
        </h2>
        {workspace ? (
          <>
            <p className="calendar-settings-description">
              {t("calendarStudio.settings.workspaceDescription", {
                defaultValue:
                  "Choose whether this workspace is used for AI features.",
              })}
            </p>
            {props.aiWorkspace ? (
              <Button
                disabled={isSelected}
                onClick={() => props.aiWorkspace?.onChange(workspace.id)}
                size="sm"
                type="button"
                variant="outline"
              >
                {isSelected
                  ? t("calendarStudio.settings.workspaceSelected", {
                      defaultValue: "Selected for AI features",
                    })
                  : t("calendarStudio.settings.workspaceSelect", {
                      defaultValue: "Use for AI features",
                    })}
              </Button>
            ) : null}
          </>
        ) : null}
      </section>
    );
  }
  return null;
}

function SubscribeCalendarSettingsEntry() {
  const { props } = useCalendarSettings();
  return (
    <CalendarSubscribeSettingsPage onConnect={props.onAddCalendarAccount} />
  );
}

function CreateCalendarSettingsEntry() {
  const { props } = useCalendarSettings();
  return (
    <CalendarCreateSettingsPage
      googleConnected={props.googleCalendarConnected}
    />
  );
}

function ImportCalendarSettingsEntry() {
  const { props } = useCalendarSettings();
  return (
    <CalendarImportSettingsPage
      googleConnected={props.googleCalendarConnected}
    />
  );
}

function ExportCalendarSettingsEntry() {
  const { props } = useCalendarSettings();
  return (
    <CalendarExportSettingsPage
      googleConnected={props.googleCalendarConnected}
    />
  );
}

// Exported for the route-resolution spec: a page that cannot be resolved from its own path is a dead deep link.
export const CALENDAR_SETTINGS_PAGES: SettingsPageDefinition[] = [
  defineSettingsPage({
    id: CALENDAR_SETTINGS_PAGE_IDS.general,
    group: "app",
    order: 10,
    labelKey: "calendarStudio.settings.navigation.general",
    icon: IconSettings,
    component: CalendarSettingsAppPage,
    keywords:
      "weekends declined events week numbers start week calendar navigation today meeting threshold context panel language time format time zones maps theme appearance system startup login item",
    searchEntries: [
      {
        id: "calendar-view",
        anchor: "calendar-settings-view-title",
        labelKey: "calendarStudio.calendarViewSettings",
        keywords: "weekends declined events week numbers start week",
      },
      {
        id: "weekends",
        anchor: "calendar-settings-weekends",
        labelKey: "calendarStudio.weekends",
        keywords: "show hide calendar weekends",
      },
      {
        id: "declined-events",
        anchor: "calendar-settings-declined-events",
        labelKey: "calendarStudio.declinedEvents",
        keywords: "show hide declined events",
      },
      {
        id: "week-numbers",
        anchor: "calendar-settings-week-numbers",
        labelKey: "calendarStudio.weekNumbers",
        keywords: "show hide week numbers",
      },
      {
        id: "week-start",
        anchor: "calendar-settings-week-start",
        labelKey: "calendarStudio.startWeekOn",
        keywords:
          "first day of week Sunday Monday Tuesday Wednesday Thursday Friday Saturday",
      },
      {
        id: "today-action",
        anchor: "calendar-settings-navigation-title",
        labelKey: "calendarStudio.settings.search.todayAction",
        keywords:
          "press T go to today align today calendar navigation keyboard shortcut",
      },
      {
        id: "meeting-threshold",
        anchor: "calendar-settings-meeting-threshold",
        labelKey: "calendarStudio.upcomingMeeting",
        keywords:
          "meeting threshold participants context panel 30 minutes 1 hour 4 hours 8 hours 12 hours always",
      },
      {
        id: "ai-workspace",
        anchor: "calendar-settings-ai-title",
        labelKey: "calendarStudio.settings.search.aiWorkspace",
        keywords: "workspace AI features assistant",
      },
      {
        id: "language",
        anchor: "calendar-settings-language",
        labelKey: "calendarStudio.settings.search.language",
        keywords: "locale system English",
      },
      {
        id: "time-format",
        anchor: "calendar-settings-time-format",
        labelKey: "calendarStudio.settings.timeFormat",
        keywords: "12-hour 24-hour system clock",
      },
      {
        id: "time-zones",
        anchor: "calendar-settings-time-zone-title",
        labelKey: "calendarStudio.timeZone",
        keywords: "time zones travel ask to change zone new locations",
      },
      {
        id: "world-clock",
        anchor: "calendar-settings-world-clock-title",
        labelKey: "calendarStudio.settings.worldClock",
        keywords: "current time city clocks time zones",
      },
      {
        id: "map-provider",
        anchor: "calendar-settings-map-provider",
        labelKey: "calendarStudio.settings.search.mapProvider",
        keywords: "maps Google Maps Apple Maps open location links",
      },
      {
        id: "working-hours",
        anchor: "calendar-settings-working-hours-title",
        labelKey: "calendarStudio.settings.workingHours.title",
        keywords: "work week hours availability meeting suggestions",
      },
      {
        id: "theme",
        anchor: "calendar-settings-theme-title",
        labelKey: "calendarStudio.appearance",
        keywords: "theme system automatic light dark",
      },
      {
        id: "system-startup",
        anchor: "calendar-settings-startup-title",
        labelKey: "calendarStudio.settings.menuBar.systemStartup",
        keywords: "login item open calendar menu bar launch",
      },
    ],
  }),
  defineSettingsPage({
    id: CALENDAR_SETTINGS_PAGE_IDS.menuBar,
    group: "app",
    order: 20,
    labelKey: "calendarStudio.settings.menuBar.title",
    icon: IconDeviceDesktop,
    component: CalendarSettingsAppPage,
    searchEntries: [
      {
        id: "menu-bar-filters",
        anchor: "calendar-settings-menu-bar-filters-title",
        labelKey: "calendarStudio.settings.menuBar.filters",
      },
      {
        id: "menu-bar-preview",
        anchor: "calendar-settings-menu-bar-preview-title",
        labelKey: "calendarStudio.settings.menuBar.preview",
        keywords: "preview upcoming event",
      },
      {
        id: "menu-bar-shortcuts",
        anchor: "calendar-settings-global-shortcuts-title",
        labelKey: "calendarStudio.settings.menuBar.globalShortcuts",
      },
    ],
  }),
  defineSettingsPage({
    id: CALENDAR_SETTINGS_PAGE_IDS.profile,
    group: "app",
    order: 30,
    labelKey: "calendarStudio.settings.navigation.profile",
    icon: IconUser,
    component: CalendarSettingsAppPage,
    keywords:
      "account preferred name display name username scheduling links delete account",
    searchEntries: [
      {
        id: "profile-account",
        anchor: "calendar-settings-profile-account",
        labelKey: "calendarStudio.settings.search.profileAccount",
        keywords: "profile preferred name display name edit profile",
      },
      {
        id: "username",
        anchor: "calendar-settings-username-title",
        labelKey: "calendarStudio.settings.search.username",
        keywords: "scheduling link public link shared links",
      },
      {
        id: "delete-account",
        anchor: "calendar-settings-profile-delete-account",
        labelKey: "calendarStudio.settings.search.deleteCalendarAccount",
        keywords: "permanently remove account associated user data",
      },
    ],
  }),
  defineSettingsPage({
    id: CALENDAR_SETTINGS_PAGE_IDS.notifications,
    group: "app",
    order: 40,
    labelKey: "calendarStudio.settings.navigation.notifications",
    icon: IconBell,
    component: CalendarSettingsAppPage,
    keywords:
      "browser notifications reminders event invites upcoming meetings timing sound permission",
    searchEntries: [
      {
        id: "browser-notifications",
        anchor: "calendar-settings-system-notifications-title",
        labelKey: "calendarStudio.settings.notifications.browserTitle",
        keywords: "permission enable browser alerts",
      },
      {
        id: "default-reminders",
        anchor: "calendar-settings-default-reminders-title",
        labelKey: "calendarStudio.settings.search.defaultEventReminders",
        keywords: "reminders per calendar Google Calendar event notifications",
      },
      {
        id: "event-invites",
        anchor: "calendar-settings-event-invites-title",
        labelKey: "calendarStudio.settings.notifications.eventInvitesTitle",
        keywords: "invite event updates notifications",
      },
      {
        id: "upcoming-meetings",
        anchor: "calendar-settings-upcoming-meetings-title",
        labelKey: "calendarStudio.settings.notifications.upcomingMeetings",
        keywords: "timing sound join conferencing reminder before meeting",
      },
    ],
  }),
  defineSettingsPage({
    id: CALENDAR_SETTINGS_PAGE_IDS.conferencing,
    group: "app",
    order: 50,
    labelKey: "calendarStudio.settings.navigation.conferencing",
    icon: IconVideo,
    component: CalendarSettingsAppPage,
    keywords:
      "default conferencing providers Google Meet Zoom custom video link video call",
    searchEntries: [
      {
        id: "default-conferencing",
        anchor: "calendar-settings-default-conferencing-title",
        labelKey: "calendarStudio.settings.calendarAccount.defaultConferencing",
        keywords: "primary conferencing option calendar account",
      },
      {
        id: "conferencing-providers",
        anchor: "calendar-settings-conferencing-title",
        labelKey: "calendarStudio.settings.search.conferencingProviders",
        keywords: "Google Meet Zoom connect disconnect provider",
      },
      {
        id: "custom-video-link",
        anchor: "calendar-settings-custom-video-link",
        labelKey: "calendarStudio.settings.search.customVideoLink",
        keywords: "custom link conferencing URL name add edit remove",
      },
    ],
  }),
  defineSettingsPage({
    id: CALENDAR_SETTINGS_PAGE_IDS.meetingNotes,
    group: "app",
    order: 55,
    labelKey: "calendarStudio.meetingNotes",
    icon: IconVideo,
    component: CalendarSettingsAppPage,
    keywords:
      "meeting notes default database remove workspace auto-share participants",
  }),
  defineSettingsPage({
    id: CALENDAR_SETTINGS_PAGE_IDS.subscribeCalendar,
    group: "app",
    order: 58,
    labelKey: "calendarStudio.settingsPageTitle.subscribeCalendar",
    icon: IconLink,
    component: SubscribeCalendarSettingsEntry,
    keywords: "add shared calendar subscribe email",
  }),
  defineSettingsPage({
    id: CALENDAR_SETTINGS_PAGE_IDS.createCalendar,
    group: "app",
    order: 59,
    labelKey: "calendarStudio.settingsPageTitle.createCalendar",
    icon: IconPlus,
    component: CreateCalendarSettingsEntry,
    keywords: "add new local calendar",
  }),
  defineSettingsPage({
    id: CALENDAR_SETTINGS_PAGE_IDS.importCalendar,
    group: "app",
    order: 59.1,
    labelKey: "calendarStudio.settingsPageTitle.importCalendar",
    icon: IconUpload,
    component: ImportCalendarSettingsEntry,
    keywords: "import upload Google CSV iCal ICS calendar events file",
  }),
  defineSettingsPage({
    id: CALENDAR_SETTINGS_PAGE_IDS.exportCalendar,
    group: "app",
    order: 59.5,
    labelKey: "calendarStudio.settingsPageTitle.exportCalendar",
    icon: IconDownload,
    component: ExportCalendarSettingsEntry,
    keywords: "import export download iCal ICS calendar events",
  }),
  defineSettingsPage({
    id: CALENDAR_SETTINGS_PAGE_IDS.accounts,
    group: "app",
    order: 60,
    labelKey: "calendarStudio.settings.calendarAccounts",
    icon: IconUser,
    component: CalendarSettingsAppPage,
  }),
  defineSettingsPage({
    id: CALENDAR_SETTINGS_PAGE_IDS.account,
    group: "app",
    order: 61,
    labelKey: "calendarStudio.settings.calendarAccount.title",
    icon: IconUser,
    component: CalendarSettingsAppPage,
  }),
  defineSettingsPage({
    id: CALENDAR_SETTINGS_PAGE_IDS.workspaces,
    group: "app",
    order: 70,
    labelKey: "calendarStudio.settings.workspaces",
    icon: IconUser,
    component: CalendarSettingsAppPage,
  }),
  defineSettingsPage({
    id: CALENDAR_SETTINGS_PAGE_IDS.workspace,
    group: "app",
    order: 71,
    labelKey: "calendarStudio.settings.workspaceTitle",
    icon: IconUser,
    component: CalendarSettingsAppPage,
  }),
  defineSettingsPage({
    id: CALENDAR_SETTINGS_PAGE_IDS.silentPrepBot,
    group: "app",
    order: 80,
    labelKey: "calendarStudio.settings.labs.silentPrepBot",
    icon: IconRobot,
    component: SilentPrepBotSettingsPage,
  }),
  defineSettingsPage({
    id: CALENDAR_SETTINGS_PAGE_IDS.conflictPreview,
    group: "app",
    order: 81,
    labelKey: "calendarConflictPreview.title",
    icon: IconAlertTriangle,
    component: ConflictPreviewSettingsPage,
  }),
];

function DefaultCalendarBadge() {
  const t = useT();
  return (
    <SettingsHint
      side="top"
      content={t("calendarStudio.defaultCalendarTooltip")}
    >
      <span className="ms-1 text-muted-foreground">
        {" "}
        {t("calendarStudio.defaultCalendar")}
      </span>
    </SettingsHint>
  );
}

function calendarSettingsAccountRecoveryTooltip(
  accessRecovery: CalendarSettingsAccountAccessRecovery | undefined,
  t: ReturnType<typeof useT>,
): string | null {
  if (!accessRecovery) return null;
  const normalized =
    typeof accessRecovery === "string"
      ? { kind: accessRecovery }
      : accessRecovery;
  if (normalized.kind === "restricted") {
    return normalized.message;
  }
  if (normalized.kind === "grant") {
    return t(/* i18n-key-ignore */ "calendarStudio.settings.calendarAccount.grantAccessDescription", {
      defaultValue: "Calendar account requires additional permissions",
    });
  }
  return t(/* i18n-key-ignore */ 
    "calendarStudio.settings.calendarAccount.reconnectAccountDescription",
    {
      defaultValue: "Calendar account requires reconnecting",
    },
  );
}

function CalendarSettingsAccountWarningIcon({
  accessRecovery,
  tooltip,
}: {
  accessRecovery: CalendarSettingsAccountAccessRecovery;
  tooltip: string;
}) {
  const kind =
    typeof accessRecovery === "string" ? accessRecovery : accessRecovery.kind;
  return (
    <SettingsHint className="max-w-[240px]" side="top" content={tooltip}>
      <span
        aria-label={tooltip}
        className="calendar-settings-nav-account-warning"
        data-access-recovery={kind}
        data-testid="calendar-settings-account-warning"
        tabIndex={0}
      >
        <IconAlertTriangle aria-hidden="true" size={12} />
      </span>
    </SettingsHint>
  );
}

function getCalendarWorkspaceEntries(
  props: CalendarSettingsHostProps,
): CalendarSettingsSidebarEntry[] {
  const entries = new Map<string, CalendarSettingsSidebarEntry>();
  for (const workspace of props.aiWorkspace?.workspaces ?? []) {
    entries.set(workspace.id, { id: workspace.id, label: workspace.label });
  }
  for (const workspace of props.workspaces ?? []) {
    entries.set(workspace.id, workspace);
  }
  return [...entries.values()];
}

function isCalendarProfilePath(pathname: string): boolean {
  return pathname.endsWith(`/settings/${CALENDAR_SETTINGS_PAGE_IDS.profile}`);
}

function CalendarSettingsRouterGuard({
  children,
  profileIsDirty,
  onBlocked,
}: {
  children: ReactNode;
  profileIsDirty: boolean;
  onBlocked: () => void;
}) {
  const skipNextBlock = useRef(false);
  const shouldBlock = useCallback(
    ({
      currentLocation,
      nextLocation,
    }: {
      currentLocation: { pathname: string };
      nextLocation: { pathname: string };
    }) => {
      if (skipNextBlock.current) {
        skipNextBlock.current = false;
        return false;
      }
      return (
        profileIsDirty &&
        currentLocation.pathname !== nextLocation.pathname &&
        isCalendarProfilePath(currentLocation.pathname)
      );
    },
    [profileIsDirty],
  );
  const blocker = useBlocker(shouldBlock);

  useEffect(() => {
    if (blocker.state === "blocked") onBlocked();
  }, [blocker.state, onBlocked]);

  const navigation = useMemo<CalendarSettingsNavigationState>(
    () => ({
      blocked: blocker.state === "blocked",
      allowNextNavigation: () => {
        skipNextBlock.current = true;
      },
      proceed: () => blocker.proceed?.(),
      reset: () => blocker.reset?.(),
    }),
    [blocker.proceed, blocker.reset, blocker.state],
  );

  return (
    <CalendarSettingsNavigationContext.Provider value={navigation}>
      {children}
    </CalendarSettingsNavigationContext.Provider>
  );
}

export function CalendarSettingsHost(props: CalendarSettingsHostProps) {
  const t = useT();
  const isHouse = useIsHouseSkin();
  const modsOn = useModsOn();
  const localeState = useLocale();
  const inRouter = useInRouterContext();
  const [profileIsDirty, setProfileIsDirty] = useState(false);
  const [profileCloseAttempted, setProfileCloseAttempted] = useState(false);
  const localePreference =
    props.generalPreferences?.locale &&
    props.generalPreferences.locale !== "system"
      ? props.generalPreferences.locale
      : localeState.preference === "system"
        ? localeState.locale
        : localeState.preference;
  const localeOptions =
    props.locales ??
    localeState.supportedLocales.map((locale) => ({
      id: locale,
      label: localeMetadataFor(locale, localeState.localeMetadata).nativeName,
    }));
  const locales = localeOptions.some(({ id }) => id === localePreference)
    ? localeOptions
    : [
        {
          id: localePreference,
          label: localeMetadataFor(localePreference, localeState.localeMetadata)
            .nativeName,
        },
        ...localeOptions,
      ];
  const preferences = {
    ...props.generalPreferences,
    confirmSystemTimeZoneChange:
      props.generalPreferences?.confirmSystemTimeZoneChange ??
      DEFAULT_CALENDAR_VIEW_SETTINGS.confirmSystemTimeZoneChange,
    locale: localePreference,
  };
  const contextValue = useMemo<CalendarSettingsContextValue>(
    () => ({
      props,
      preferences,
      locales,
      profileIsDirty,
      setProfileIsDirty,
      profileCloseAttempted,
      setProfileCloseAttempted,
    }),
    [locales, preferences, profileCloseAttempted, profileIsDirty, props],
  );
  const appSettingsPages = useMemo(() => {
    const hasAiWorkspace = Boolean(
      props.aiWorkspace?.workspaces.length ||
      props.aiWorkspace?.disabledWorkspaces?.length ||
      props.aiWorkspace?.onAddWorkspace ||
      props.onAddWorkspace,
    );
    const hasStartupSettings = props.onStartupSettingsChange !== undefined;
    const available = CALENDAR_SETTINGS_PAGES.filter(
      ({ id }) =>
        modsOn ||
        (id !== CALENDAR_SETTINGS_PAGE_IDS.silentPrepBot &&
          id !== CALENDAR_SETTINGS_PAGE_IDS.conflictPreview),
    );
    const pages = available.map((page) => {
      if (page.id !== CALENDAR_SETTINGS_PAGE_IDS.general) return page;
      let keywords = page.keywords;
      if (!hasStartupSettings) {
        keywords = keywords?.replace("system startup login item", "").trim();
      }
      return {
        ...page,
        ...(keywords ? { keywords } : {}),
        ...(page.searchEntries
          ? {
              searchEntries: page.searchEntries.filter(
                (entry) =>
                  (hasAiWorkspace || entry.id !== "ai-workspace") &&
                  (hasStartupSettings || entry.id !== "system-startup"),
              ),
            }
          : {}),
      };
    });
    return buildCalendarSettingsAppPages(
      pages,
      CALENDAR_SETTINGS_PAGE_IDS.menuBar,
      props.menuBarAvailable === true,
    );
  }, [
    modsOn,
    props.aiWorkspace?.disabledWorkspaces,
    props.aiWorkspace?.onAddWorkspace,
    props.aiWorkspace?.workspaces,
    props.menuBarAvailable,
    props.onAddWorkspace,
    props.onStartupSettingsChange,
  ]);
  const appNavigationSections = useMemo<
    readonly CalendarSettingsShellNavigationSection[]
  >(() => {
    const sections = buildCalendarSettingsNavigationSections(
      {
        ...(props.menuBarAvailable !== undefined
          ? { menuBarAvailable: props.menuBarAvailable }
          : {}),
        ...(props.calendarAccounts
          ? {
              calendarAccounts: props.calendarAccounts.map((entry) => ({
                id: entry.id,
                label: entry.hasDefaultLocalLabel
                  ? t("calendarStudio.myCalendars")
                  : entry.label,
                ...(entry.id.startsWith("provider:")
                  ? { icon: IconBrandGoogle }
                  : {}),
                ...(entry.accessRecovery
                  ? { accessRecovery: entry.accessRecovery }
                  : {}),
              })),
            }
          : {}),
        workspaces: getCalendarWorkspaceEntries(props).map(({ id, label }) => ({
          id,
          label,
        })),
        ...(props.onAddCalendarAccount
          ? { onAddCalendarAccount: props.onAddCalendarAccount }
          : {}),
        ...(props.onAddWorkspace
          ? { onAddWorkspace: props.onAddWorkspace }
          : {}),
      },
      CALENDAR_SETTINGS_PAGE_IDS,
      {
        account: t("agentChat.settingsShell.group.account", {
          defaultValue: "Account",
        }),
        calendarAccounts: t("calendarStudio.settings.calendarAccounts", {
          defaultValue: "Calendar accounts",
        }),
        manageCalendarAccounts: t("calendarStudio.manageCalendarAccounts"),
        addCalendarAccount: t("calendarStudio.addCalendarAccount"),
        workspaces: t("calendarStudio.settings.workspaces", {
          defaultValue: "Workspaces",
        }),
        addWorkspace: t("calendarStudio.settings.addWorkspace", {
          defaultValue: "Add workspace",
        }),
        accountNeedsReconnect: t(/* i18n-key-ignore */ 
          "calendarStudio.settings.calendarAccount.reconnectAccountDescription",
          { defaultValue: "Calendar account requires reconnecting" },
        ),
        accountNeedsGrant: t(/* i18n-key-ignore */ 
          "calendarStudio.settings.calendarAccount.grantAccessDescription",
          {
            defaultValue: "Calendar account requires additional permissions",
          },
        ),
      },
    );
    sections.push({
      id: "add-calendar",
      label: t("calendarStudio.settings.addCalendars", {
        defaultValue: "Add calendar",
      }),
      items: [
        {
          id: "subscribe-calendar",
          type: "page",
          pageId: CALENDAR_SETTINGS_PAGE_IDS.subscribeCalendar,
          icon: IconLink,
        },
        {
          id: "create-calendar",
          type: "page",
          pageId: CALENDAR_SETTINGS_PAGE_IDS.createCalendar,
          icon: IconPlus,
        },
      ],
    });
    sections.push({
      id: "import-export",
      label: t("calendarStudio.settings.importExport"),
      items: [
        {
          id: "import-calendar",
          type: "page",
          pageId: CALENDAR_SETTINGS_PAGE_IDS.importCalendar,
          icon: IconUpload,
        },
        {
          id: "export-calendar",
          type: "page",
          pageId: CALENDAR_SETTINGS_PAGE_IDS.exportCalendar,
          icon: IconDownload,
        },
      ],
    });
    if (isHouse && modsOn) {
      sections.push({
        id: "mods",
        label: t("calendarSilentPrep.mods"),
        items: [
          {
            id: "silent-prep-bot",
            type: "page",
            pageId: CALENDAR_SETTINGS_PAGE_IDS.silentPrepBot,
            icon: IconRobot,
          },
          {
            id: "conflict-preview",
            type: "page",
            pageId: CALENDAR_SETTINGS_PAGE_IDS.conflictPreview,
            icon: IconAlertTriangle,
          },
        ],
      });
    }
    return sections.map((section) => ({
      ...section,
      items: section.items.map<CalendarSettingsShellNavigationItem>((item) => {
        if (item.type !== "page" || !item.accessRecovery) return item;
        const tooltip =
          item.status?.label ??
          calendarSettingsAccountRecoveryTooltip(item.accessRecovery, t);
        if (!tooltip) return item;
        const { status: _renderedInRow, ...pageItem } = item;
        return {
          ...pageItem,
          label: (
            <span className="calendar-settings-nav-account-row">
              <span className="calendar-settings-nav-account-label">
                {item.label}
              </span>
              <CalendarSettingsAccountWarningIcon
                accessRecovery={item.accessRecovery}
                tooltip={tooltip}
              />
            </span>
          ),
        };
      }),
    }));
  }, [
    isHouse,
    modsOn,
    props.aiWorkspace?.workspaces,
    props.calendarAccounts,
    props.menuBarAvailable,
    props.meetingNotesWorkspaces,
    props.onAddCalendarAccount,
    props.onAddWorkspace,
    props.workspaces,
    t,
  ]);
  const onBlocked = useCallback(() => setProfileCloseAttempted(true), []);
  const toolkitShell = (
    <Suspense fallback={<SettingsShellSkeleton />}>
      <CalendarSettingsShell
        appId="calendar-2"
        appName={t("calendarStudio.settings.appName", {
          defaultValue: "Calendar",
        })}
        appIcon={IconSettings}
        appSettingsPages={appSettingsPages}
        appNavigationSections={appNavigationSections}
        replaceNavHistory
        agentPanel={props.agentPanel}
        agentToggle={props.agentToggle}
        className={`calendar-settings-shell${
          props.enableSearch ? " calendar-settings-search-enabled" : ""
        }`}
        enableSearch={props.enableSearch ?? false}
      />
    </Suspense>
  );

  const shell =
    isHouse && inRouter && !props.enableSearch ? (
      <HouseSettingsShell
        pages={appSettingsPages}
        sections={appNavigationSections}
        agentToggle={props.agentToggle}
        agentPanel={props.agentPanel}
        fallback={toolkitShell}
      >
        {(pageId, sub) =>
          pageId === CALENDAR_SETTINGS_PAGE_IDS.silentPrepBot ? (
            <SilentPrepBotSettingsPage />
          ) : pageId === CALENDAR_SETTINGS_PAGE_IDS.conflictPreview ? (
            <ConflictPreviewSettingsPage />
          ) : (
            <CalendarSettingsAppPage pageId={pageId} sub={sub} />
          )
        }
      </HouseSettingsShell>
    ) : (
      toolkitShell
    );
  return (
    <CalendarSettingsContext.Provider value={contextValue}>
      {inRouter ? (
        <CalendarSettingsRouterGuard
          onBlocked={onBlocked}
          profileIsDirty={profileIsDirty}
        >
          {shell}
        </CalendarSettingsRouterGuard>
      ) : (
        <CalendarSettingsNavigationContext.Provider
          value={IDLE_SETTINGS_NAVIGATION}
        >
          {shell}
        </CalendarSettingsNavigationContext.Provider>
      )}
    </CalendarSettingsContext.Provider>
  );
}

function SettingsSwitchRow({
  checked,
  control = "switch",
  disabled = false,
  id,
  label,
  onCheckedChange,
  title,
}: {
  checked: boolean;
  control?: "switch" | "checkbox";
  disabled?: boolean;
  id: string;
  label: string;
  onCheckedChange: (checked: boolean) => void;
  title?: string | undefined;
}) {
  const isHouse = useIsHouseSkin();

  const Check = isHouse ? HouseCheckbox : Checkbox;
  return (
    <div
      className={`calendar-settings-switch-row${
        control === "checkbox" ? " calendar-settings-checkbox-row" : ""
      }`}
    >
      {control === "checkbox" ? (
        <Check
          checked={checked}
          className={isHouse ? undefined : "calendar-settings-zone-checkbox"}
          disabled={disabled}
          id={id}
          onCheckedChange={(value) => onCheckedChange(value === true)}
        />
      ) : (
        <Switch
          checked={checked}
          disabled={disabled}
          id={id}
          onCheckedChange={onCheckedChange}
          size="sm"
          {...(title ? { title } : {})}
        />
      )}
      <label htmlFor={id}>{label}</label>
    </div>
  );
}

function ShortcutHelpButton({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <Button
      className="calendar-settings-shortcut-link"
      onClick={onClick}
      size="sm"
      type="button"
      variant="link"
    >
      {children}
      <IconChevronRight aria-hidden="true" size={16} stroke={1.8} />
    </Button>
  );
}

export function SettingsEntryList({
  addLabel,
  entries,
  heading,
  onAdd,
  onSelect,
  selectedId,
  emptyLabel,
  description,
  primaryLabel,
  primaryHint,
}: {
  addLabel: string;
  entries: CalendarSettingsSidebarEntry[];
  heading: string;
  onAdd?: (() => void) | undefined;
  onSelect: (id: string) => void;
  selectedId?: string | undefined;
  emptyLabel?: string | undefined;
  description?: string | undefined;
  primaryLabel?: string | undefined;
  primaryHint?: string | undefined;
}) {
  return (
    <section className="calendar-settings-entry-group">
      <h2 className="calendar-settings-heading">{heading}</h2>
      {description ? (
        <p className="calendar-settings-description">{description}</p>
      ) : null}
      {entries.length === 0 && emptyLabel ? (
        <p className="calendar-settings-description">{emptyLabel}</p>
      ) : null}
      {entries.map((entry) => {
        const showsPrimary = Boolean(entry.primary && primaryLabel);
        const showsPrimaryHint = showsPrimary && Boolean(primaryHint);
        const primaryDescriptionId = showsPrimaryHint
          ? `calendar-settings-entry-primary-${entry.id}`
          : undefined;
        const entryButton = (
          <SettingsAction
            aria-current={selectedId === entry.id ? "page" : undefined}
            aria-describedby={primaryDescriptionId}
            className={`calendar-settings-entry-link${
              selectedId === entry.id
                ? " calendar-settings-entry-link-active"
                : ""
            }`}
            onClick={() => onSelect(entry.id)}
            type="button"
          >
            <span className="calendar-settings-entry-icon">
              {entry.icon ?? (
                <IconUser aria-hidden="true" size={20} stroke={1.8} />
              )}
            </span>
            <span className="calendar-settings-entry-text">
              <span>{entry.label}</span>
              {showsPrimary ? (
                <span
                  className="calendar-settings-entry-primary"
                  title={primaryHint}
                >
                  {primaryLabel}
                </span>
              ) : null}
            </span>
          </SettingsAction>
        );
        return (
          <Fragment key={entry.id}>
            {showsPrimaryHint ? (
              <SettingsHint content={primaryHint}>{entryButton}</SettingsHint>
            ) : (
              entryButton
            )}
            {primaryDescriptionId ? (
              <span className="sr-only" id={primaryDescriptionId}>
                {primaryHint}
              </span>
            ) : null}
          </Fragment>
        );
      })}
      {onAdd ? (
        <SettingsAction
          className="calendar-settings-entry-add"
          onClick={onAdd}
          type="button"
        >
          <span className="calendar-settings-entry-add-icon">
            <IconPlus aria-hidden="true" size={18} stroke={1.8} />
          </span>
          <span>{addLabel}</span>
        </SettingsAction>
      ) : null}
    </section>
  );
}

function supportsBrowserNotifications(): boolean {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    typeof window.Notification === "function" &&
    typeof window.Notification.requestPermission === "function"
  );
}

function getCurrentHost(): string {
  return typeof window === "undefined" ? "this site" : window.location.host;
}

function readBrowserNotificationPermission(): BrowserNotificationPermission {
  return supportsBrowserNotifications()
    ? window.Notification.permission
    : "unsupported";
}

function SettingsAction(props: React.ComponentPropsWithoutRef<"button">) {
  const { color, ...action } = props;
  return useIsHouseSkin() ? (
    <Button variant="ghost" {...action} />
  ) : (
    <button {...props} />
  );
}
