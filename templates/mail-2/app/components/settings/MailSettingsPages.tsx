import { useSession } from "@agent-native/core/client/hooks";
import { docsUrl } from "@agent-native/core/shared/docs-url";
import type {
  SettingsSectionDefinition,
  SettingsSearchEntry,
  SettingsTabItem,
} from "@agent-native/toolkit/app/settings";
import {
  SettingsGroup,
  SettingsRow,
} from "@agent-native/toolkit/app/settings/SettingsRow";
import {
  settingsPageHref,
  settingsPagePath,
} from "@agent-native/toolkit/app/settings/shell/routing";
import { IconSparkles } from "@tabler/icons-react";
import {
  Fragment,
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Link,
  useInRouterContext,
  useLocation,
  useNavigate,
} from "react-router";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

import { INBOX_SPLITS } from "../../../shared/inbox-threads";
import type { MailConnectionState } from "../../../shared/mail-connection-state";
import { isMailLabEnabled, type MailLabId } from "../../../shared/mail-labs";
import type { MailSplitConfiguration } from "../../../shared/mail-local-types";
import {
  isMailVacationRangeValid,
  MAIL_VACATION_MESSAGE_MAX,
  type MailVacationSettings,
} from "../../../shared/mail-vacation";
import { PRIORITY_INSTRUCTIONS_MAX_LENGTH } from "../../../shared/priority-instructions.js";
import {
  useMailAccountPreferencesSync,
  saveMailAccountPreferences,
} from "../../hooks/use-mail-account-preferences";
import { useMailInboxProgress } from "../../hooks/use-mail-inbox-progress";
import { useMailWorkflowSettings } from "../../hooks/use-mail-workflow-settings";
import { useMailHouse } from "../../house/mail-house";
import messages from "../../i18n/en-US";
import {
  actionErrorCode,
  actionErrorMessage,
  useActionMutation,
  useActionQuery,
} from "../../lib/mail-action-hooks";
import { setSettingsDialogOpen } from "../../lib/settings-dialog-open";
import { localizedSplitName } from "../../lib/split-display-name";
import { isValidRecipientAddress } from "../compose/RecipientAutocomplete";
import type { AccountPreferences } from "../mail/account-preferences";
import { AddAccountsDialog } from "../mail/AddAccountsDialog";
import { autoBccEmail } from "../mail/auto-bcc";
import { GmailOAuthSetupHost } from "../mail/GmailOAuthSetupDialog";
import type { KeyboardHelpGroupId } from "../mail/keyboard-help/keyboard-help-data";
import {
  createKeyboardHelpDisplayGroups,
  keyboardHelpPlatform,
} from "../mail/keyboard-help/keyboard-help-state";
import { MailSplitSettingsIntentContext } from "../mail/mail-split-settings-intent";
import { MailConfirmDialog } from "../mail/MailConfirmDialog";
import { MailInboxProgressDialog } from "../mail/MailInboxProgressDialog";
import type { InboxConnectionAccount } from "../mail/types";
import { useDisconnectMailAccount } from "../mail/use-disconnect-mail-account";
import { useWorkspaceGmailOAuth } from "../mail/use-workspace-gmail-oauth";
import { useWorkspaceOnlineStatus } from "../mail/use-workspace-online-status";
import {
  SnippetLibrary,
  type SnippetLibraryLabels,
} from "../snippets/SnippetLibrary";
import { useMailSnippetMutations } from "../snippets/use-mail-snippet-mutations";
import { useMailSnippets } from "../snippets/use-mail-snippets";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { DialogTitleRow } from "../ui/dialog-title-row";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";
import { Skeleton } from "../ui/skeleton";
import { Textarea } from "../ui/textarea";
import {
  AppSettingsSections,
  MailHouseSettingsSlot,
} from "./AppSettingsSections";
import {
  hideEmptySplitChoices,
  splitSettingsWithHiddenWhenEmpty,
} from "./hide-empty-split-choices";
import {
  MAIL_SETTINGS_CALENDAR_LEAD_TIMES,
  MAIL_SETTINGS_TAB_IDS,
  saveMailSetting,
  useMailSettings,
  watchSendAndDoneChanges,
  type MailSettingKey,
  type MailSettings,
  type MailSettingsCalendar,
  type MailSettingsTranslator,
} from "./mail-settings-store";
import { MailAutoArchiveSettings } from "./MailAutoArchiveSettings";
import { MailAutoLabelSettingsEditor } from "./MailAutoLabelSettings";
import { MailBotWhisperSettings } from "./MailBotWhisperSettings";
import { MailDemoModeSettings } from "./MailDemoModeSettings";
import {
  MAIL_LABEL_SETTINGS_PAGE,
  MailLabelsSettings,
} from "./MailLabelsSettings";
import { MailReminderSettingsDialogBody } from "./MailReminderSettingsDialogBody";
import {
  MailHouseKeyboardHelpSettings,
  MailHouseSettingsPage,
} from "./MailSettingsPages.house";
import { MailSignaturePreferences } from "./MailSignaturePreferences";
import { MailSplitSettingsPage } from "./MailSplitSettingsPage";
import { MailUnansweredQuestionsSettings } from "./MailUnansweredQuestionsSettings";
import { settingsNavigateHref } from "./settings-navigate-href";
import { ThemePreferencePicker } from "./ThemePreferencePicker";

import "../mail/mail-loading.css";

const MailAgentBuilderSettings = lazy(
  () => import("./MailAgentBuilderSettings"),
);

// Keep the persisted-preferences store importable from this module for the
// settings route and specs while the store itself lives in a lightweight file
// so the inbox/thread graph does not pull this 2,000-line UI module.
export * from "./mail-settings-store";

type SettingOption = {
  value: string;
  label: string;
  translationId?: string;
  disabled?: boolean;
};
export type EditableSetting = {
  id: string;
  label: string;
  kind:
    | "toggle"
    | "number"
    | "time"
    | "text"
    | "radio"
    | "multi-toggle"
    | "calendar-toggle-list"
    | "split-selection"
    | "textarea"
    | "list"
    | "blocked-senders";
  key: MailSettingKey;
  options?: readonly SettingOption[];
  min?: number;
  max?: number;
  requires?: MailSettingKey;
  disabledWhen?: MailSettingKey;
  optionValueType?: "number";
  /**
   * Supporting line shown under the label.
   */
  description?: string;
  footer?: string;
  footerKeycaps?: readonly string[];
  /**
   * Placeholder shown in the input when this row needs its own example text.
   */
  placeholder?: string;
  /**
   * Accessible name for the control when it should differ from the row label.
   */
  ariaLabel?: string;
};
type ActionSetting = {
  id: string;
  label: string;
  kind: "action";
  key?: MailSettingKey;
};
type NavigateSetting = {
  id: string;
  label: string;
  kind: "navigate";
  target: string;
  sub?: string | undefined;
};
type LinkSetting = {
  id: string;
  label: string;
  kind: "link";
  href: string;
};
type UnavailableSetting = {
  id: string;
  label: string;
  kind: "unavailable";
  reason: "account" | "team" | "connection" | "workspace" | "read-statuses";
  key?: MailSettingKey | undefined;
};
export type Setting =
  | EditableSetting
  | ActionSetting
  | NavigateSetting
  | LinkSetting
  | UnavailableSetting;
type SettingGroup = { id: string; title: string; settings: readonly Setting[] };
export type MailSettingsPageDefinition = {
  id: string;
  tabId?: string;
  label: string;
  keywords: string;
  groups: readonly SettingGroup[];
  view?: "snippets" | "shortcuts" | "auto-archive" | "agent-builder";
};

const setting = (
  id: string,
  label: string,
  kind: EditableSetting["kind"],
  key: MailSettingKey,
  extra: Pick<
    EditableSetting,
    | "options"
    | "min"
    | "max"
    | "requires"
    | "disabledWhen"
    | "optionValueType"
    | "description"
    | "footer"
    | "footerKeycaps"
    | "ariaLabel"
    | "placeholder"
  > = {},
): EditableSetting => ({ id, label, kind, key, ...extra });

const navigate = (
  id: string,
  label: string,
  target: string,
  sub?: string,
): NavigateSetting => ({ id, label, kind: "navigate", target, sub });

const link = (id: string, label: string, href: string): LinkSetting => ({
  id,
  label,
  kind: "link",
  href,
});

const unavailable = (
  id: string,
  label: string,
  reason: UnavailableSetting["reason"],
  key?: MailSettingKey,
): UnavailableSetting => ({ id, label, kind: "unavailable", reason, key });

const BLOCKED_SENDERS_SETTING = setting(
  "blocked-senders",
  "Blocked Senders",
  "blocked-senders",
  "blockedSenders",
);
const GMAIL_FILTERS_SETTING = link(
  "gmail-filters",
  "Manage Gmail filters",
  "https://mail.google.com/mail/#settings/filters",
);

const DOWNLOAD_APPS_URL = "https://www.agent-native.com/download/";

const AUTOCORRECT_LANGUAGES: readonly SettingOption[] = [
  { value: "en", label: "English" },
  { value: "nl", label: "Dutch" },
  { value: "fr", label: "French" },
  { value: "de", label: "German" },
  { value: "it", label: "Italian" },
  { value: "no", label: "Norwegian" },
  { value: "pl", label: "Polish" },
  { value: "pt-br", label: "Portuguese - Brazil" },
  { value: "pt", label: "Portuguese - Portugal" },
  { value: "es", label: "Spanish" },
  { value: "sv", label: "Swedish" },
];

const ALL_PAGES: readonly MailSettingsPageDefinition[] = [
  {
    id: "notifications",
    tabId: MAIL_SETTINGS_TAB_IDS.notifications,
    label: "Notifications",
    keywords: "email notifications alerts calendar reminders lead time",
    groups: [
      {
        id: "email-notification-options",
        title: "Email notifications",
        settings: [
          setting(
            "email-notifications-enabled",
            "Email notifications",
            "toggle",
            "emailNotificationsEnabled",
            {
              description:
                messages["mail-settings"].description[
                  "email-notifications-enabled"
                ],
            },
          ),
        ],
      },
      {
        id: "calendar-notification-options",
        title: "Calendar notifications",
        settings: [
          setting(
            "calendar-notification-calendars",
            "Calendar notifications",
            "calendar-toggle-list",
            "calendarNotificationsByCalendar",
          ),
          setting(
            "calendar-notification-lead-time",
            "Notify me:",
            "radio",
            "calendarNotificationLeadTimeSeconds",
            {
              options: MAIL_SETTINGS_CALENDAR_LEAD_TIMES.map((seconds) => ({
                value: String(seconds),
                label: `${seconds / 60} min${seconds === 60 ? "" : "s"} before events`,
              })),
              optionValueType: "number",
            },
          ),
        ],
      },
    ],
  },
  {
    id: "writing-assistant",
    label: "Writing assistant",
    keywords:
      "autocomplete autocorrect archive drafts labels connectors knowledge mcp personalization reminders split inbox ai",
    groups: [
      {
        id: "writing-assistant-options",
        title: "Writing assistant",
        settings: [
          setting(
            "autocomplete",
            "Autocomplete",
            "toggle",
            "autocompleteEnabled",
          ),
          setting(
            "autocorrect",
            "Use Autocorrect",
            "toggle",
            "autocorrectEnabled",
            {
              description:
                "Keep typing while Mail fixes common mistakes, including misspelled words, missing punctuation, and unexpected capitalization.",
            },
          ),
          setting(
            "autocorrect-languages",
            "Languages",
            "multi-toggle",
            "autocorrectEnabledLanguages",
            {
              options: AUTOCORRECT_LANGUAGES,
              disabledWhen: "autocorrectEnabled",
            },
          ),
          navigate(
            "auto-archive",
            "Auto Archive",
            MAIL_SETTINGS_TAB_IDS.autoArchive,
          ),
          // Copy for the follow-ups section: section header plus its subheader. The slider keeps
          // its existing control name.
          setting(
            "auto-draft-followups",
            "Follow-ups",
            "toggle",
            "autoDraftFollowups",
            {
              description:
                "Have a follow-up ready when a reminder brings a conversation back.",
              ariaLabel: "Enable follow-up drafts",
            },
          ),
          setting(
            "auto-draft-responses",
            "Responses",
            "toggle",
            "autoDraftResponses",
            {
              description:
                messages["mail-settings"].description["auto-draft-responses"],
              ariaLabel: messages["mail-settings"].aria["auto-draft-responses"],
            },
          ),
          setting(
            "auto-draft-prior-recipients",
            messages["mail-settings"].row["auto-draft-prior-recipients"],
            "toggle",
            "autoDraftPriorRecipientsOnly",
            {
              ariaLabel:
                messages["mail-settings"].aria["auto-draft-prior-recipients"],
            },
          ),
          navigate(
            "auto-labels",
            "Auto Labels",
            MAIL_SETTINGS_TAB_IDS.autoLabels,
          ),
          navigate(
            "auto-label-library",
            "Auto Label Library",
            MAIL_SETTINGS_TAB_IDS.autoLabelLibrary,
          ),
          navigate("connectors", "Connectors", "integrations"),
          navigate("knowledge-base", "Knowledge Base", "memory"),
          navigate("mcp-access", "MCP", "mcp"),
          navigate("personalization", "Personalization", "personalization"),
        ],
      },
      {
        id: "assistant-libraries",
        title: "Libraries and tools",
        settings: [
          navigate(
            "split-inbox",
            "Split Inbox",
            MAIL_SETTINGS_TAB_IDS.splitInbox,
          ),
          navigate(
            "split-inbox-library",
            "Split Inbox Library",
            MAIL_SETTINGS_TAB_IDS.splitInboxLibrary,
          ),
          navigate("write-with-ai", "Write with AI", "personalization"),
        ],
      },
    ],
  },
  {
    id: "agent-builder",
    label: messages["mail-settings"].page["agent-builder"],
    keywords:
      "agents workflows automations triggers knowledge files approvals mcp tools",
    groups: [],
    view: "agent-builder",
  },
  {
    id: "auto-archive",
    label: "Auto Archive",
    keywords:
      "archive rules automated notifications senders github preview undo",
    groups: [],
    view: "auto-archive",
  },
  {
    id: "labels",
    tabId: MAIL_LABEL_SETTINGS_PAGE,
    label: "Labels",
    keywords: "organize mailbox create delete labels",
    groups: [],
  },
  {
    id: "auto-labels",
    label: "Auto Labels",
    keywords: "labels automation rules senders domains",
    groups: [
      {
        id: "auto-label-rules",
        title: "Label rules",
        settings: [
          setting("auto-label-rules", "Rules", "list", "autoLabelRules"),
        ],
      },
    ],
  },
  {
    id: "auto-label-library",
    label: "Auto Label Library",
    keywords: "labels library templates",
    groups: [
      {
        id: "auto-label-library-items",
        title: "Labels",
        // Renders the real auto-label editor; the old generic "Saved labels"
        // list wrote an autoLabelLibrary value nothing read (sprint-mail-2#550).
        settings: [],
      },
    ],
  },
  {
    id: "split-inbox",
    label: "Split Inbox",
    keywords: "split inbox custom inbox names",
    // The page renders MailSplitSettingsPage, the real account-scoped split
    // editor. The old generic "Custom inboxes" list wrote a local-storage
    // splitInboxNames value that the inbox never read, so it showed an empty
    // list beside six live splits (sprint-mail-2#543).
    groups: [
      {
        id: "split-inbox-items",
        title: "Split Inbox",
        settings: [],
      },
    ],
  },
  {
    id: "split-inbox-library",
    label: "Split Inbox Library",
    keywords: "split inbox library templates",
    groups: [
      {
        id: "split-inbox-library-items",
        title: "Inbox templates",
        // Renders the real split editor; the old generic "Saved templates"
        // list wrote a splitInboxLibrary value nothing read (sprint-mail-2#551).
        settings: [],
      },
    ],
  },
  {
    id: "reminders",
    label: "Reminders",
    keywords: "reminders snooze return later follow up",
    groups: [
      {
        id: "reminder-options",
        title: "Default Reminder",
        settings: [
          setting("reminder-days", "Return after", "number", "reminderDays", {
            min: 1,
            max: 30,
          }),
          setting("reminder-time", "Return at", "time", "reminderTime"),
          setting(
            "reminder-reply-rule",
            "Remind me",
            "radio",
            "reminderReplyRule",
            {
              options: [
                { value: "if-no-reply", label: "if no reply" },
                { value: "regardless", label: "regardless" },
              ],
            },
          ),
          setting(
            "reminder-weekdays",
            "Weekdays Only",
            "toggle",
            "reminderWeekdaysOnly",
            {
              description:
                "Skip weekends when a reminder is measured in days. Turn this on and a two-day reminder set on Friday comes back on Tuesday.",
            },
          ),
          setting(
            "reminder-auto",
            "Automatic Reminders",
            "toggle",
            "reminderAutoEnabled",
            {
              description:
                "Apply your reminder to every draft addressed to someone outside your organization.",
              ariaLabel: "Automatic Reminders",
            },
          ),
          setting(
            "reminder-auto-mode",
            "Automatic Reminders apply to",
            "radio",
            "reminderAutoMode",
            {
              options: [
                {
                  value: "needs-followup",
                  label: "All messages that need a follow-up",
                },
                {
                  value: "external",
                  label: "All messages with an external recipient",
                },
              ],
            },
          ),
        ],
      },
    ],
  },
  {
    id: "sales",
    label: "Sales",
    keywords: "sales integrations HubSpot Pipedrive Salesforce recent opens",
    groups: [
      {
        id: "sales-pack",
        title: "Mail for Sales",
        settings: [
          setting("sales-pack", "Mail for Sales", "toggle", "salesPackEnabled"),
        ],
      },
      {
        id: "sales-integrations",
        title: "Integrations",
        settings: [
          navigate("hubspot", "HubSpot", "integrations"),
          navigate("pipedrive", "Pipedrive", "integrations"),
          navigate("salesforce", "Salesforce", "integrations"),
        ],
      },
      {
        id: "sales-activity",
        title: "Activity",
        settings: [
          setting(
            "recent-opens",
            "Recent Opens",
            "toggle",
            "recentOpensEnabled",
            {
              requires: "readStatusesEnabled",
            },
          ),
        ],
      },
    ],
  },
  {
    id: "learn",
    label: "Learn",
    keywords: "guides shortcuts tutorial webinar quick tips",
    groups: [
      {
        id: "learn-items",
        title: "Learn",
        settings: [
          link("guides", "Guides", docsUrl("getting-started")),
          navigate(
            "shortcuts",
            "Shortcuts",
            MAIL_SETTINGS_TAB_IDS.shortcutHelp,
          ),
          link("tutorial", "Tutorial", docsUrl("")),
          link("webinars", "Attend Live Webinar", docsUrl("")),
          setting("quick-tips", "Quick Tips", "toggle", "quickTipsEnabled"),
        ],
      },
    ],
  },
  {
    id: "download-apps",
    label: "Download Apps",
    keywords: "download desktop mobile app macOS Windows iOS Android",
    groups: [
      {
        id: "download-apps-items",
        title: "Download Apps",
        settings: [
          link("download-macos", "Download Mail for macOS", DOWNLOAD_APPS_URL),
          link(
            "download-windows",
            "Download Mail for Windows",
            DOWNLOAD_APPS_URL,
          ),
          link("download-mobile", "Download Mail on Mobile", DOWNLOAD_APPS_URL),
        ],
      },
    ],
  },
  {
    id: "account",
    label: "Account",
    keywords: "add accounts edit profile theme achievements",
    groups: [
      {
        id: "account-items",
        title: "Account",
        settings: [
          { id: "add-accounts", label: "Add Accounts", kind: "action" },
          navigate("edit-profile", "Edit Profile", "profile"),
          navigate("account-theme", "Theme", "app", "appearance"),
          { id: "achievements", label: "Achievements", kind: "action" },
        ],
      },
    ],
  },
  {
    id: "calendar",
    label: "Calendar",
    keywords:
      "accounts meeting links timezones scheduling notifications calendar",
    groups: [
      {
        id: "calendar-connections",
        title: "Calendar connections",
        settings: [
          navigate("calendar-accounts", "Calendar Accounts", "integrations"),
          unavailable("meeting-links", "Meeting Links", "connection"),
          unavailable(
            "calendar-default-meeting-link",
            "Default meeting link",
            "connection",
            "meetingLinkDefault",
          ),
        ],
      },
      {
        id: "calendar-timezones",
        title: "Time zones",
        settings: [
          setting(
            "calendar-primary-timezone",
            "Primary time zone",
            "text",
            "timezonePrimary",
          ),
          setting(
            "calendar-second-timezone",
            "Show secondary timezone",
            "toggle",
            "showAdditionalTimezone",
          ),
          setting(
            "calendar-secondary-timezone",
            "Secondary time zone",
            "text",
            "timezoneSecondary",
          ),
        ],
      },
      {
        id: "calendar-display",
        title: "Calendar display",
        settings: [
          setting(
            "calendar-week-start",
            "Week starts on",
            "radio",
            "weekStartsOn",
            {
              options: [
                { value: "sunday", label: "Sunday" },
                { value: "monday", label: "Monday" },
              ],
            },
          ),
          setting(
            "calendar-weekends",
            "Show weekends",
            "toggle",
            "showWeekends",
          ),
          setting(
            "calendar-declined-events",
            "Show declined events",
            "toggle",
            "showDeclinedEvents",
          ),
        ],
      },
      {
        id: "calendar-schedule",
        title: "Working hours",
        settings: [
          setting(
            "calendar-work-days",
            "Working days",
            "multi-toggle",
            "calendarWorkDays",
            {
              options: [
                {
                  value: "Monday",
                  label: "Monday",
                  translationId: "monday",
                },
                {
                  value: "Tuesday",
                  label: "Tuesday",
                  translationId: "tuesday",
                },
                {
                  value: "Wednesday",
                  label: "Wednesday",
                  translationId: "wednesday",
                },
                {
                  value: "Thursday",
                  label: "Thursday",
                  translationId: "thursday",
                },
                {
                  value: "Friday",
                  label: "Friday",
                  translationId: "friday",
                },
                {
                  value: "Saturday",
                  label: "Saturday",
                  translationId: "saturday",
                },
                {
                  value: "Sunday",
                  label: "Sunday",
                  translationId: "sunday",
                },
              ],
            },
          ),
          setting(
            "calendar-work-start",
            "Work day starts",
            "time",
            "calendarWorkStart",
          ),
          setting(
            "calendar-work-end",
            "Work day ends",
            "time",
            "calendarWorkEnd",
          ),
        ],
      },
    ],
  },
  {
    id: "triage",
    label: "Triage",
    keywords: "get me to zero bulk actions hide empty inbox splits",
    groups: [
      {
        id: "triage-items",
        title: "Triage",
        settings: [
          {
            id: "priority-instructions",
            label: "Priority instructions",
            kind: "action",
          },
          // This settings entry opens the inbox clean-up flow. The command palette has its own
          // wired entry for it.
          {
            id: "get-me-to-zero",
            label: "Clear Out My Inbox",
            kind: "action",
          },
          {
            id: "bulk-actions",
            label: "Bulk Actions",
            kind: "action",
          },
          setting(
            "hide-empty-splits",
            "Hide Empty Split Inboxes",
            "split-selection",
            "hideEmptySplits",
          ),
        ],
      },
    ],
  },
  {
    id: "writing",
    label: "Writing",
    keywords: "emoji signatures signature hyphen bullet",
    groups: [
      {
        id: "writing-options",
        title: "Writing options",
        settings: [
          setting("emoji", "Emoji", "radio", "emojiTone", {
            description: "Pick the skin tone your emoji will use by default.",
            footer: "To use an emoji, just type : then the emoji's name!",
            options: [
              { value: "none", label: "Default" },
              { value: "light", label: "Light" },
              { value: "medium-light", label: "Medium light" },
              { value: "medium", label: "Medium" },
              { value: "medium-dark", label: "Medium dark" },
              { value: "dark", label: "Dark" },
            ],
          }),
          {
            id: "signature-text",
            label: "Signatures",
            kind: "action",
            key: "signatureText",
          },
          setting(
            "signature-replies",
            "Include signature on replies and forwards",
            "toggle",
            "includeSignatureOnReplies",
          ),
          setting(
            "signature-product-footer",
            "Include product footer",
            "toggle",
            "includeProductFooter",
          ),
          setting(
            "convert-hyphen-to-bullets",
            "Convert Hyphen to Bulleted List",
            "toggle",
            "convertHyphenToBullet",
          ),
        ],
      },
    ],
  },
  {
    id: "workflow",
    label: "Workflow",
    keywords:
      "auto advance bcc blocked senders downloads images instant intro out of office redirect read statuses",
    groups: [
      {
        id: "workflow-options",
        title: "Workflow options",
        settings: [
          setting("auto-advance", "Auto Advance", "radio", "autoAdvance", {
            options: [
              { value: "down", label: "Show the older conversation" },
              { value: "up", label: "Show the newer conversation" },
              { value: "off", label: "Return to the conversation list" },
            ],
          }),
          // Each Auto Bcc input gets its own example placeholder, and the exclusions rule is
          // explained in the dialog text.
          setting(
            "auto-bcc-addresses",
            "Auto Bcc",
            "list",
            "autoBccAddresses",
            {
              placeholder:
                messages["mail-settings"]["auto-bcc-addresses-placeholder"],
            },
          ),
          setting(
            "auto-bcc-exclusions",
            "Auto Bcc exclusions",
            "list",
            "autoBccExclusions",
            {
              placeholder:
                messages["mail-settings"]["auto-bcc-exclusions-placeholder"],
              description:
                messages["mail-settings"].description["auto-bcc-exclusions"],
            },
          ),
          BLOCKED_SENDERS_SETTING,
          setting(
            "downloads-location",
            "Downloads",
            "radio",
            "downloadsLocation",
            {
              options: [
                { value: "downloads", label: "Downloads" },
                { value: "desktop", label: "Desktop" },
                { value: "custom", label: "Other…" },
              ],
              description: "Choose where to download attachments.",
            },
          ),
          setting(
            "remote-image-policy",
            "Images",
            "radio",
            "remoteImagePolicy",
            {
              options: [
                { value: "show-all", label: "Show all images" },
                {
                  value: "block-trackers",
                  label: "Block all known tracking pixels",
                },
                { value: "block-all", label: "Block all remote images" },
              ],
              description:
                "Pick what images Mail loads on this device and on mobile.",
              footer:
                "To reveal a message’s images, press ⌘ K and choose Show Images.",
              footerKeycaps: ["⌘", "K"],
            },
          ),
          setting(
            "instant-intro",
            "Instant Intro",
            "textarea",
            "instantIntroText",
          ),
          { id: "out-of-office", label: "Out of Office Reply", kind: "action" },
          setting(
            "redirect-behavior",
            "Redirect to Mail",
            "radio",
            "redirectBehavior",
            {
              options: [
                { value: "ask", label: "Ask each time" },
                { value: "continue", label: "Continue in this app" },
                { value: "redirect", label: "Open Mail" },
              ],
            },
          ),
          setting(
            "read-statuses",
            "Read Statuses",
            "toggle",
            "readStatusesEnabled",
          ),
        ],
      },
    ],
  },
  {
    id: "filters",
    label: "Filters and Blocked Addresses",
    keywords: "gmail rules filters block unblock senders blocked addresses",
    groups: [
      {
        id: "filters",
        title: "Filters",
        settings: [GMAIL_FILTERS_SETTING],
      },
      {
        id: "blocked-addresses",
        title: "Blocked addresses",
        settings: [BLOCKED_SENDERS_SETTING],
      },
    ],
  },
  {
    id: "snippets",
    label: "Snippets",
    keywords: "snippets canned replies templates",
    groups: [],
    view: "snippets",
  },
  {
    id: "advanced",
    label: "Advanced",
    keywords:
      "backtick as escape send mark done rsvp mark done hide comment bar sender full names",
    groups: [
      {
        id: "advanced-options",
        title: "Advanced options",
        settings: [
          setting(
            "backtick-escape",
            "Backtick as Escape",
            "toggle",
            "backtickEscape",
          ),
          setting("send-and-done", "Send + Mark Done", "toggle", "sendAndDone"),
          setting("rsvp-and-done", "RSVP + Mark Done", "toggle", "rsvpAndDone"),
          setting(
            "hide-comment-bar",
            "Hide Comment Bar",
            "toggle",
            "hideCommentBar",
          ),
          setting(
            "sender-full-names",
            "Show Sender Full Names",
            "toggle",
            "showSenderFullNames",
          ),
        ],
      },
    ],
  },
  {
    id: "shortcut-help",
    tabId: MAIL_SETTINGS_TAB_IDS.shortcutHelp,
    label: "Keyboard shortcuts",
    keywords: "keyboard shortcuts key combinations",
    groups: [],
    view: "shortcuts",
  },
  {
    id: "team",
    label: "Team",
    keywords: "create team organization team members reply indicators",
    groups: [
      {
        id: "team-items",
        title: "Team",
        settings: [
          unavailable(
            "team-reply-indicators",
            "Team Reply Indicators",
            "team",
            "teamReplyIndicatorsEnabled",
          ),
        ],
      },
    ],
  },
];

const PAGE_LABS: Record<string, MailLabId> = {
  "writing-assistant": "writeWithAi",
  "auto-labels": "autoRules",
  "auto-label-library": "autoRules",
  sales: "extraSettingsSections",
  learn: "extraSettingsSections",
  "download-apps": "extraSettingsSections",
  team: "extraSettingsSections",
  calendar: "calendar",
  snippets: "snippets",
};

const SETTING_LABS: Record<string, MailLabId> = {
  achievements: "extraSettingsSections",
  "get-me-to-zero": "triageDialogs",
  "bulk-actions": "triageDialogs",
  "auto-bcc-addresses": "autoBcc",
  "auto-bcc-exclusions": "autoBcc",
  "out-of-office": "outOfOffice",
  "read-statuses": "readStatuses",
  "instant-intro": "writeWithAi",
  "blocked-senders": "senderControls",
};

const FOOTER_ROW_LABELS: Record<string, [string, string]> = {
  autocorrect: ["row.autocorrect", "Autocorrect"],
  "auto-draft-followups": ["row.autoDrafts", "Auto Drafts"],
};

function footerRowLabel(t: MailSettingsTranslator, entry: Setting) {
  const override = FOOTER_ROW_LABELS[entry.id];
  return override
    ? translate(t, override[0], override[1])
    : settingLabel(t, entry);
}

export function getPages(): readonly MailSettingsPageDefinition[] {
  return ALL_PAGES.flatMap((page) => {
    const pageLab = PAGE_LABS[page.id];
    if (pageLab && !isMailLabEnabled(pageLab)) return [];
    return [
      {
        ...page,
        groups: page.groups.map((group) => ({
          ...group,
          settings: group.settings.filter((entry) => {
            // A mailbox's existing blocks can be managed with sender controls off.
            if (
              page.id === "filters" &&
              entry.id === BLOCKED_SENDERS_SETTING.id
            )
              return true;
            const lab = SETTING_LABS[entry.id];
            return !lab || isMailLabEnabled(lab);
          }),
        })),
      },
    ];
  });
}

export const COPY = {
  unavailable: {
    account: "Connect an account to manage this setting.",
    team: "This option needs a connected team.",
    connection: "Connect a service to manage this setting.",
    "read-statuses": "Turn on Read Statuses to use Recent Opens.",
  },
  add: "Add",
  remove: "Remove",
  enterValue: "Add an address or domain",
  saveError: "This setting could not be saved.",
  quickTipsSignInError: "Sign in to change Quick Tips settings.",
  unknownDefault: "No saved choice; the default is unknown.",
  unknownDefaults: "No saved choices; the defaults are unknown.",
  selectAll: "Select all",
  unselectAll: "Unselect all",
} as const;

export const KEYBOARD_HELP_GROUP_KEYS = {
  actions: "mail.keyboardHelp.groupActions",
  navigation: "mail.keyboardHelp.groupNavigation",
  conversations: "mail.keyboardHelp.groupConversations",
  labels: "mail.keyboardHelp.groupLabels",
  messages: "mail.keyboardHelp.groupMessages",
  compose: "mail.keyboardHelp.groupCompose",
  "pop-out-compose": "mail.keyboardHelp.groupPopOutCompose",
  format: "mail.keyboardHelp.groupFormat",
  folders: "mail.keyboardHelp.groupFolders",
  windows: "mail.keyboardHelp.groupWindows",
  calendar: "mail.keyboardHelp.groupCalendar",
  filters: "mail.keyboardHelp.groupFilters",
} satisfies Record<KeyboardHelpGroupId, string>;

export const KEYBOARD_HELP_ROW_KEYS = {
  actions: "mail.keyboardHelp.rowsActions",
  navigation: "mail.keyboardHelp.rowsNavigation",
  conversations: "mail.keyboardHelp.rowsConversations",
  labels: "mail.keyboardHelp.rowsLabels",
  messages: "mail.keyboardHelp.rowsMessages",
  compose: "mail.keyboardHelp.rowsCompose",
  "pop-out-compose": "mail.keyboardHelp.rowsPopOutCompose",
  format: "mail.keyboardHelp.rowsFormat",
  folders: "mail.keyboardHelp.rowsFolders",
  windows: "mail.keyboardHelp.rowsWindows",
  calendar: "mail.keyboardHelp.rowsCalendar",
  filters: "mail.keyboardHelp.rowsFilters",
} satisfies Record<KeyboardHelpGroupId, string>;

export function translate(
  t: MailSettingsTranslator,
  id: string,
  defaultValue: string,
): string {
  return t(`mail-settings.${id}`, { defaultValue });
}

export function quickTipsUpdateErrorMessage(
  error: unknown,
  t: MailSettingsTranslator,
): string {
  return actionErrorCode(error) === "unauthenticated"
    ? translate(t, "quick-tips-sign-in-error", COPY.quickTipsSignInError)
    : translate(t, "save-error", COPY.saveError);
}

export function settingLabel(
  t: MailSettingsTranslator,
  entry: Setting,
): string {
  const copyKeys: Record<string, string> = {
    "hide-empty-splits": "mail.settingsCopy.hideEmptySplits",
    "signature-replies": "mail.workspace.signaturePreferences.includeOnReplies",
    "convert-hyphen-to-bullets": "mail.settingsCopy.hyphensToBullets",
    "sender-full-names": "mail.settingsCopy.fullSenderNames",
  };
  const copyKey = copyKeys[entry.id];
  if (copyKey) {
    return t(copyKey, { defaultValue: entry.label });
  }
  if (
    entry.kind !== "navigate" &&
    entry.kind !== "unavailable" &&
    entry.kind !== "action" &&
    entry.kind !== "link" &&
    entry.key === "includeProductFooter"
  ) {
    return t("mail.workspace.signaturePreferences.includeProductFooter", {
      defaultValue: "Include product footer",
    });
  }
  return translate(t, `row.${entry.id}`, entry.label);
}

export { useMailSnippets };

// The save path is shared with the palette's Create Snippet commands, so a
// snippet created from either entry point is written the same way.
export { useMailSnippetMutations };

export function isValidAutoBccDomain(value: string): boolean {
  const parts = value.split(".");
  return (
    parts.length > 1 &&
    parts.every(
      (part) =>
        /^[a-z0-9]/i.test(part) &&
        /[a-z0-9]$/i.test(part) &&
        !/[^a-z0-9-]/i.test(part),
    )
  );
}

const EMOJI_TONE_MODIFIERS: Record<string, string> = {
  none: "",
  light: "\u{1F3FB}",
  "medium-light": "\u{1F3FC}",
  medium: "\u{1F3FD}",
  "medium-dark": "\u{1F3FE}",
  dark: "\u{1F3FF}",
};

const CALENDAR_SWATCH_CLASSES = [
  "bg-primary",
  "bg-destructive",
  "bg-foreground",
  "bg-muted-foreground",
];

function EmojiHint({ text }: { text: string }) {
  const [before, after] = text.split(" : ");
  if (after === undefined) return <>{text}</>;
  return (
    <>
      {before}{" "}
      <kbd className="rounded bg-foreground px-1.5 py-0.5 font-mono text-[11px] text-background">
        :
      </kbd>{" "}
      {after}
    </>
  );
}

function canPickDownloadsFolder() {
  return (
    typeof window !== "undefined" &&
    typeof (window as unknown as { showDirectoryPicker?: unknown })
      .showDirectoryPicker === "function"
  );
}

function FooterWithKeycaps({
  text,
  keycaps,
}: {
  text: string;
  keycaps: readonly string[];
}) {
  const pattern = new RegExp(
    `(${keycaps.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
  );
  return (
    <>
      {text.split(pattern).map((part, index) =>
        keycaps.includes(part) ? (
          <kbd
            className="mx-0.5 rounded bg-foreground px-1.5 py-0.5 text-[11px] font-medium text-background"
            key={index}
          >
            {part}
          </kbd>
        ) : (
          part
        ),
      )}
    </>
  );
}

function AddAccountsSettingRow({
  label,
  t,
}: {
  label: string;
  t: MailSettingsTranslator;
}) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { connectGmail } = useWorkspaceGmailOAuth({
    pathname: "/home",
    search: "?addAccounts=1",
    reconnectAccountEmail: undefined,
  });
  return (
    <>
      <Button
        className="h-auto w-full justify-start rounded-lg p-0 text-left font-normal text-inherit hover:bg-accent/40"
        data-mail-setting-open="add-accounts"
        onClick={() => setOpen(true)}
        type="button"
        variant="ghost"
      >
        <SettingsRow id="mail-setting-add-accounts" label={label} />
      </Button>
      {open ? (
        <AddAccountsSettingsDialog
          connectGmail={connectGmail}
          onAccountChange={(email) => {
            void navigate(`/home?account=${encodeURIComponent(email)}`);
          }}
          onOpenChange={setOpen}
          t={t}
        />
      ) : null}
      <GmailOAuthSetupHost onConfigured={connectGmail} />
    </>
  );
}

function AddAccountsSettingsDialog({
  connectGmail,
  onAccountChange,
  onOpenChange,
  t,
}: {
  connectGmail: () => void;
  onAccountChange: (email: string) => void;
  onOpenChange: (open: boolean) => void;
  t: MailSettingsTranslator;
}) {
  const { session } = useSession();
  useMailAccountPreferencesSync(session?.email ?? null);
  const connectionQuery = useActionQuery<MailConnectionState>(
    "get-mail-connection-state",
    {},
    { method: "GET", retry: false, staleTime: 30_000 },
  );
  const lastUsedAccountQuery = useActionQuery<{
    accountEmail: string | null;
  }>("get-last-used-mail-account", {}, { method: "GET", retry: false });
  const [persistError, setPersistError] = useState(false);
  const { disconnectAccount, disconnecting } = useDisconnectMailAccount(t);
  const accounts: InboxConnectionAccount[] =
    connectionQuery.data?.accounts.flatMap((account) =>
      account.status === "connected" || account.status === "needs_reauth"
        ? [
            {
              email: account.accountEmail,
              status: account.status,
              ...(account.avatarUrl ? { avatarUrl: account.avatarUrl } : {}),
            },
          ]
        : [],
    ) ?? [];
  const lastUsedEmail = lastUsedAccountQuery.data?.accountEmail
    ?.trim()
    .toLowerCase();
  const selectedAccount =
    accounts.find(
      (account) => account.email.trim().toLowerCase() === lastUsedEmail,
    )?.email ??
    (accounts.length === 1 && accounts[0]?.status === "connected"
      ? accounts[0].email
      : "");
  const persistPreferences = (
    patch: Partial<AccountPreferences>,
    previous: AccountPreferences,
  ) => {
    setPersistError(false);
    void saveMailAccountPreferences(patch, { previous }).catch(() =>
      setPersistError(true),
    );
  };

  return (
    <AddAccountsDialog
      accounts={accounts}
      accountsLoading={
        !connectionQuery.data &&
        (connectionQuery.isPending || connectionQuery.isFetching)
      }
      accountsLoadError={connectionQuery.isError}
      disconnecting={disconnecting}
      onAccountChange={onAccountChange}
      onConnect={connectGmail}
      onDisconnect={disconnectAccount}
      onOpenChange={onOpenChange}
      onPersistColor={(email, value, previous) =>
        persistPreferences({ accountColors: { [email]: value } }, previous)
      }
      onPersistOrder={(accountOrder, previous) =>
        persistPreferences({ accountOrder }, previous)
      }
      onRetryAccounts={() => void connectionQuery.refetch()}
      open
      persistError={persistError}
      selectedAccount={selectedAccount}
      t={t}
    />
  );
}

let sendAndDoneRequest = 0;

const NAVIGATE_LINK_CLASS =
  "inline-flex min-h-9 items-center text-sm text-primary underline-offset-4 hover:underline";

function SettingsNavigateLink({
  entry,
  search,
  t,
}: {
  entry: Extract<Setting, { kind: "navigate" }>;
  search?: string | undefined;
  t: MailSettingsTranslator;
}) {
  // `settingsPageHref` already carries the app mount, so handing it to a router
  // Link applied the basename twice (/mail-2/mail-2/... -> 404). The
  // router-relative path keeps the mounted URL in the rendered href, so
  // cmd-click/new-tab still opens the right page.
  return (
    <Link
      className={NAVIGATE_LINK_CLASS}
      data-mail-setting-link={entry.id}
      to={
        search === undefined
          ? settingsPagePath(entry.target, entry.sub)
          : settingsNavigateHref(entry.target, entry.sub, search)
      }
    >
      {translate(t, "open", "Open")}
    </Link>
  );
}

function RouterSettingsNavigateLink({
  entry,
  t,
}: {
  entry: Extract<Setting, { kind: "navigate" }>;
  t: MailSettingsTranslator;
}) {
  const location = useLocation();
  return <SettingsNavigateLink entry={entry} search={location.search} t={t} />;
}

export function SettingControl({
  entry,
  t,
  accountEmail,
  eligibleCalendars = [],
  onEnableCalendar,
  enableCalendarLabel,
  footer = false,
  dialogTitle,
}: {
  /** The signed-in mailbox whose saved splits the control should list. */
  accountEmail?: string | undefined;
  entry: Setting;
  t: MailSettingsTranslator;
  eligibleCalendars?: readonly MailSettingsCalendar[];
  onEnableCalendar?: (() => void) | undefined;
  enableCalendarLabel?: string | undefined;
  footer?: boolean;
  dialogTitle?: string | undefined;
}) {
  const inRouter = useInRouterContext();
  const settings = useMailSettings();
  // Quick Tips is server-backed (see `useMailQuickTips`); the local store
  // stays the cache so the switch paints instantly while the action lands.
  const quickTipsUpdate = useActionMutation<
    { enabled: boolean },
    { enabled: boolean }
  >("update-mail-quick-tips");
  const workflow = useMailWorkflowSettings();
  const unblockSender = useActionMutation<
    { removed: boolean },
    { accountEmail?: string; kind: "sender" | "domain"; value: string }
  >("unblock-gmail-sender");
  // "Hide empty splits" offers the account's own splits, not only the built-ins.
  const splitConfigurationQuery = useActionQuery<MailSplitConfiguration>(
    "get-mail-split-config",
    { accountEmail },
    {
      enabled: Boolean(accountEmail) && entry.id === "hide-empty-splits",
      queryKeyScope: ["mail-split-config", accountEmail ?? ""],
    },
  );
  const updateSplitConfiguration = useActionMutation(
    "update-mail-split-config",
    { method: "PUT" },
  );
  const blockedSendersQuery = useActionQuery<{ senders: string[] }>(
    "list-gmail-sender-controls",
    { accountEmail },
    {
      method: "GET",
      enabled: Boolean(accountEmail) && entry.id === "blocked-senders",
      queryKeyScope: ["mail-blocked-senders", accountEmail ?? ""],
    },
  );
  const [draft, setDraft] = useState("");
  const [saveError, setSaveError] = useState(false);
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);
  const [retryValue, setRetryValue] = useState<boolean | null>(null);
  const [invalidEntry, setInvalidEntry] = useState(false);
  const [clearedField, setClearedField] = useState(false);
  const [pendingUnblock, setPendingUnblock] = useState<string | null>(null);
  // Every hook above runs first; the Get Me To Zero entry renders its own
  // section (the dialog lives in the inbox where the archive path is).
  if (entry.id === "get-me-to-zero") return <GetMeToZeroSection t={t} />;
  if (entry.id === "bulk-actions") return <BulkActionsSection t={t} />;
  if (entry.id === "priority-instructions")
    return <PriorityInstructionsSetting t={t} />;
  if (entry.id === "out-of-office")
    return (
      <SettingsRow
        id="mail-setting-out-of-office"
        label={settingLabel(t, entry)}
        control={<OutOfOfficeSection accountEmail={accountEmail ?? ""} t={t} />}
      />
    );
  if (entry.id === "signature-text")
    return (
      <SignaturesSection
        accountEmail={accountEmail ?? ""}
        label={settingLabel(t, entry)}
        t={t}
      />
    );
  if (entry.id === "achievements")
    return (
      <AchievementsSection
        accountEmail={accountEmail ?? ""}
        label={settingLabel(t, entry)}
        t={t}
      />
    );
  if (entry.id === "add-accounts") {
    return <AddAccountsSettingRow label={settingLabel(t, entry)} t={t} />;
  }
  const label = settingLabel(t, entry);
  const save = (value: MailSettings[MailSettingKey]) => {
    if (
      entry.kind === "unavailable" ||
      entry.kind === "navigate" ||
      entry.kind === "action" ||
      entry.kind === "link"
    )
      return;
    setSaveErrorMessage(null);
    setRetryValue(null);
    try {
      const previous = settings[entry.key];
      saveMailSetting(entry.key, value as never);
      if (entry.key === "quickTipsEnabled") {
        void quickTipsUpdate
          .mutateAsync({ enabled: value === true })
          .catch((error: unknown) => {
            try {
              saveMailSetting(entry.key, previous as never);
            } catch {}
            setSaveErrorMessage(quickTipsUpdateErrorMessage(error, t));
            setSaveError(true);
          });
      } else if (entry.key === "sendAndDone") {
        const request = ++sendAndDoneRequest;
        const stopWatching = watchSendAndDoneChanges(() => {
          if (request === sendAndDoneRequest) sendAndDoneRequest++;
        });
        const pending = workflow.persist({ sendAndDone: value === true });
        void pending.finally(stopWatching).catch(() => {
          if (request !== sendAndDoneRequest) return;
          setRetryValue(value === true);
          try {
            saveMailSetting(entry.key, previous as never);
          } catch (error) {
            setSaveErrorMessage(actionErrorMessage(error) ?? null);
          }
          setSaveError(true);
        });
      }
      setSaveError(false);
      setSaveErrorMessage(null);
      return true;
    } catch {
      setSaveError(true);
      return false;
    }
  };
  const addValue = () => {
    if (entry.kind !== "list") return;
    const value = draft.trim();
    if (!value) return;
    const values = settings[entry.key] as string[];
    if (entry.key === "autoBccAddresses" || entry.key === "autoBccExclusions") {
      const parts = value
        .split(/[,;]/)
        .map((part) => part.trim())
        .filter(Boolean);
      const accepted: string[] = [];
      const rejected: string[] = [];
      for (const part of parts) {
        const candidate =
          entry.key === "autoBccExclusions"
            ? part.replace(/^(?:\*@|@)/, "")
            : part;
        const email = autoBccEmail(candidate);
        const valid =
          isValidRecipientAddress(email) ||
          (entry.key === "autoBccExclusions" &&
            !email.includes("@") &&
            isValidAutoBccDomain(email));
        (valid ? accepted : rejected).push(candidate);
      }
      const seen = new Set(
        values.map((item) => autoBccEmail(item).toLowerCase()),
      );
      const additions = accepted.filter((item) => {
        const key = autoBccEmail(item).toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      if (additions.length && !save([...values, ...additions])) return;
      setDraft(rejected.join(", "));
      setInvalidEntry(rejected.length > 0);
      return;
    }
    if (save([...new Set([...values, value])])) setDraft("");
  };

  if (entry.kind === "link") {
    return (
      <SettingsRow
        id={`mail-setting-${entry.id}`}
        label={label}
        control={
          <a
            className="inline-flex min-h-9 items-center text-sm text-primary underline-offset-4 hover:underline"
            data-mail-setting-link={entry.id}
            href={entry.href}
            rel="noreferrer"
            target="_blank"
          >
            {translate(t, "open", "Open")}
          </a>
        }
      />
    );
  }

  if (entry.kind === "navigate") {
    return (
      <SettingsRow
        id={`mail-setting-${entry.id}`}
        label={label}
        control={
          inRouter ? (
            <RouterSettingsNavigateLink entry={entry} t={t} />
          ) : (
            <SettingsNavigateLink entry={entry} t={t} />
          )
        }
      />
    );
  }

  const downloadsNote =
    entry.id === "downloads-location"
      ? !canPickDownloadsFolder()
        ? "Choosing another folder isn't supported in this browser. Files go to your browser's download location."
        : settings.downloadsLocation === "custom" &&
            settings.downloadsCustomPath
          ? `Folder: ${settings.downloadsCustomPath}`
          : null
      : null;

  const unavailableReason =
    entry.kind === "unavailable"
      ? entry.reason
      : entry.kind === "action"
        ? null
        : entry.requires && !settings[entry.requires]
          ? "read-statuses"
          : null;
  if (unavailableReason) {
    return (
      <SettingsRow
        id={`mail-setting-${entry.id}`}
        label={label}
        status={
          <span
            aria-disabled="true"
            className="text-xs text-muted-foreground"
            data-mail-setting-unavailable
          >
            {unavailableReason === "workspace"
              ? t(
                  /* i18n-key-ignore */
                  "settingsShell.integrationDetail.callout.unavailable" /* i18n-key-ignore */,
                )
              : translate(
                  t,
                  `unavailable.${unavailableReason}`,
                  COPY.unavailable[unavailableReason],
                )}
          </span>
        }
      />
    );
  }

  const hasUnknownChoice =
    (entry.kind === "toggle" || entry.kind === "radio") &&
    settings[entry.key] === null;

  const plainRadios = entry.id === "remote-image-policy";
  const isDownloads = entry.id === "downloads-location";
  const canPickFolder = canPickDownloadsFolder();
  const pickDownloadsFolder = async () => {
    try {
      const handle = await (
        window as unknown as {
          showDirectoryPicker: (o?: object) => Promise<{ name: string }>;
        }
      ).showDirectoryPicker({ mode: "readwrite" });
      saveMailSetting("downloadsCustomPath", handle.name as never);
      save("custom");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setSaveError(true);
    }
  };

  const control = (() => {
    if (entry.kind === "toggle" && entry.id === "email-notifications-enabled") {
      return (
        <Checkbox
          aria-label={entry.ariaLabel ?? label}
          checked={settings[entry.key] === true}
          data-mail-setting-control={entry.id}
          onCheckedChange={(checked) => save(checked === true)}
        />
      );
    }
    if (entry.kind === "toggle") {
      return (
        <Switch
          aria-label={entry.ariaLabel ?? label}
          // An off switch must stay visible against the panel; the stock track is near-white.
          className="aria-checked:bg-[hsl(var(--mail-accent))] aria-[checked=false]:border-foreground/30"
          checked={settings[entry.key] === true}
          data-mail-setting-control={entry.id}
          onCheckedChange={(checked) => save(checked)}
        />
      );
    }
    if (entry.kind === "radio" && entry.id === "emoji") {
      return (
        <div className="grid gap-2" data-mail-setting-control-wrap={entry.id}>
          <RadioGroup
            aria-label={label}
            className="flex flex-wrap gap-1"
            data-mail-setting-control={entry.id}
            onValueChange={(value) => save(value)}
            value={
              settings[entry.key] === null ? "" : String(settings[entry.key])
            }
          >
            {entry.options?.map((option) => {
              const optionId = `mail-setting-option-${entry.id}-${option.value}`;
              const optionLabel = translate(
                t,
                `option.${entry.id}.${option.translationId ?? option.value}`,
                option.label,
              );
              return (
                <label
                  aria-label={optionLabel}
                  className="flex size-10 cursor-pointer items-center justify-center rounded-md text-2xl hover:bg-muted has-[:checked]:bg-muted has-[:checked]:ring-2 has-[:checked]:ring-primary"
                  htmlFor={optionId}
                  key={option.value}
                  title={optionLabel}
                >
                  <RadioGroupItem
                    className="sr-only"
                    data-mail-setting-option={option.value}
                    id={optionId}
                    value={option.value}
                  />
                  <span aria-hidden="true" data-mail-emoji-icon={option.value}>
                    {`\u{1F64C}${EMOJI_TONE_MODIFIERS[option.value] ?? ""}`}
                  </span>
                </label>
              );
            })}
          </RadioGroup>
          {entry.footer ? (
            <p
              className="text-xs text-muted-foreground"
              data-mail-setting-footer
            >
              <EmojiHint text={entry.footer} />
            </p>
          ) : null}
        </div>
      );
    }
    if (
      entry.kind === "radio" &&
      entry.id === "calendar-notification-lead-time"
    ) {
      const current = String(settings[entry.key]);
      const labelFor = (option: { value: string; label: string }) =>
        translate(t, `option.${entry.id}.${option.value}`, option.label);
      const selected = entry.options?.find((o) => o.value === current);
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              aria-label={label}
              className="h-auto justify-start px-0 text-sm font-normal"
              data-mail-setting-control={entry.id}
              type="button"
              variant="ghost"
            >
              {`${label} ${selected ? labelFor(selected) : ""}`.trim()}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuRadioGroup
              onValueChange={(value) => save(Number(value))}
              value={current}
            >
              {entry.options?.map((option) => (
                <DropdownMenuRadioItem
                  data-mail-setting-option={option.value}
                  key={option.value}
                  value={option.value}
                >
                  {labelFor(option)}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    }
    if (entry.kind === "radio") {
      const radioGroup = (
        <RadioGroup
          aria-label={label}
          className={`flex gap-2 ${plainRadios ? "flex-col" : "flex-wrap"}`}
          data-mail-setting-control={entry.id}
          onValueChange={(value) => {
            if (isDownloads && value === "custom") {
              void pickDownloadsFolder();
              return;
            }
            save(entry.optionValueType === "number" ? Number(value) : value);
          }}
          value={
            settings[entry.key] === null ? "" : String(settings[entry.key])
          }
        >
          {entry.options?.map((option) => {
            const disabled =
              option.disabled ||
              (isDownloads && option.value === "custom" && !canPickFolder);
            const optionId = `mail-setting-option-${entry.id}-${option.value}`;
            return (
              <label
                className={`flex min-h-9 cursor-pointer items-center gap-2 text-sm text-foreground has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 ${plainRadios ? "" : "rounded-md border border-border px-3"}`}
                htmlFor={optionId}
                key={option.value}
              >
                <RadioGroupItem
                  data-mail-setting-option={option.value}
                  disabled={disabled}
                  id={optionId}
                  value={option.value}
                />
                <span>
                  {translate(
                    t,
                    `option.${entry.id}.${option.translationId ?? option.value}`,
                    option.label,
                  )}
                </span>
              </label>
            );
          })}
        </RadioGroup>
      );
      if (!entry.footerKeycaps || !entry.footer) return radioGroup;
      return (
        <div className="flex flex-col gap-3">
          {radioGroup}
          <span
            className="text-xs text-muted-foreground"
            data-mail-setting-footer
          >
            <FooterWithKeycaps
              keycaps={entry.footerKeycaps}
              text={entry.footer}
            />
          </span>
        </div>
      );
    }
    if (entry.kind === "calendar-toggle-list") {
      const values = settings[entry.key] as Record<string, boolean>;
      if (eligibleCalendars.length === 0) {
        return (
          <div
            className="flex items-center gap-2"
            data-mail-setting-control={entry.id}
            data-mail-setting-empty-calendars
          >
            <Button
              disabled={!onEnableCalendar}
              onClick={onEnableCalendar}
              type="button"
              variant="link"
            >
              {enableCalendarLabel ?? t("mail.calendar.calendar")}
            </Button>
            <span>
              {translate(
                t,
                "calendarNotificationEmptySuffix",
                "to receive notifications",
              )}
            </span>
            {!onEnableCalendar ? (
              <span
                className="text-xs text-muted-foreground"
                data-mail-setting-unavailable
                role="status"
              >
                {t(
                  /* i18n-key-ignore */
                  "settingsShell.integrationDetail.callout.unavailable" /* i18n-key-ignore */,
                )}
              </span>
            ) : null}
          </div>
        );
      }
      return (
        <div
          className="grid max-w-xl gap-2"
          data-mail-setting-control={entry.id}
        >
          {eligibleCalendars.map((calendar, index) => {
            const optionLabel = translate(
              t,
              `option.${entry.id}.${calendar.id}`,
              calendar.label,
            );
            return (
              <label
                className="flex min-h-9 items-center gap-3 text-sm text-foreground"
                data-mail-setting-calendar-row={calendar.id}
                htmlFor={`mail-setting-option-${entry.id}-${calendar.id}`}
                key={calendar.id}
              >
                <span
                  aria-hidden="true"
                  className={`size-3 shrink-0 rounded-sm ${
                    calendar.color
                      ? ""
                      : CALENDAR_SWATCH_CLASSES[
                          index % CALENDAR_SWATCH_CLASSES.length
                        ]
                  }`}
                  data-mail-calendar-swatch
                  style={
                    calendar.color
                      ? { backgroundColor: calendar.color }
                      : undefined
                  }
                />
                <span className="flex-1">{optionLabel}</span>
                <Checkbox
                  aria-label={optionLabel}
                  checked={values[calendar.id] === true}
                  data-mail-setting-calendar={calendar.id}
                  data-mail-setting-option={calendar.id}
                  id={`mail-setting-option-${entry.id}-${calendar.id}`}
                  onCheckedChange={(checked) =>
                    save({ ...values, [calendar.id]: checked === true })
                  }
                />
              </label>
            );
          })}
        </div>
      );
    }
    if (entry.kind === "split-selection") {
      const configuration = splitConfigurationQuery.data;
      const hiddenByConfiguration = (configuration?.settings.splits ?? [])
        .filter((split) => split.hideWhenEmpty)
        .map((split) => split.externalId);
      const selected = [
        ...new Set([...settings.hideEmptySplits, ...hiddenByConfiguration]),
      ];
      // The eligible list is the enabled split inboxes minus Important and Inbox; keep it a plain
      // array so an empty build shows the empty state.
      const eligibleSplits = hideEmptySplitChoices(INBOX_SPLITS, configuration);
      const allSelected = selected.length === eligibleSplits.length;
      const commitHiddenSplits = (next: string[]) => {
        if (!save(next)) return;
        if (!configuration || !accountEmail) return;
        void updateSplitConfiguration
          .mutateAsync({
            accountEmail,
            expectedRevision: configuration.settings.revision,
            settings: splitSettingsWithHiddenWhenEmpty(
              configuration.settings,
              next,
            ),
          })
          .catch((error: unknown) => {
            console.error(
              "mail-2: could not mirror Hide Empty Split Inboxes to the split configuration",
              error,
            );
          });
      };
      return (
        <div
          className="grid max-w-xl gap-2"
          data-mail-setting-control={entry.id}
        >
          {eligibleSplits.length === 0 ? (
            // Source: HideEmptySplitsSettings empty state.
            <p
              className="text-sm text-muted-foreground"
              data-mail-setting-empty-state={entry.id}
            >
              {translate(
                t,
                "empty-state",
                "There aren’t any active Split Inboxes to hide yet.",
              )}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {translate(
                t,
                "subheader",
                "Pick the Split Inboxes to hide when they’re empty.",
              )}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              data-mail-setting-bulk-toggle={entry.id}
              onClick={() =>
                commitHiddenSplits(
                  allSelected ? [] : eligibleSplits.map((split) => split.id),
                )
              }
              size="sm"
              type="button"
              variant="outline"
            >
              {translate(
                t,
                allSelected ? "unselect-all" : "select-all",
                allSelected ? COPY.unselectAll : COPY.selectAll,
              )}
            </Button>
          </div>
          <div className="grid gap-2">
            {eligibleSplits.map((split) => {
              const optionLabel = translate(
                t,
                `option.${entry.id}.${split.id}`,
                localizedSplitName(split, t),
              );
              return (
                <label
                  className="flex min-h-9 items-center justify-between gap-3 text-sm text-foreground"
                  htmlFor={`mail-setting-option-${entry.id}-${split.id}`}
                  key={split.id}
                >
                  <span>{optionLabel}</span>
                  <Checkbox
                    checked={selected.includes(split.id)}
                    data-mail-setting-option={split.id}
                    id={`mail-setting-option-${entry.id}-${split.id}`}
                    onCheckedChange={(checked) => {
                      commitHiddenSplits(
                        checked === true
                          ? [...new Set([...selected, split.id])]
                          : selected.filter((id) => id !== split.id),
                      );
                    }}
                  />
                </label>
              );
            })}
          </div>
        </div>
      );
    }
    if (entry.kind === "multi-toggle") {
      const values = settings[entry.key] as string[];
      const dependencyDisabled =
        entry.disabledWhen !== undefined && !settings[entry.disabledWhen];
      return (
        <div
          aria-label={label}
          className="grid max-w-xl gap-2"
          data-mail-setting-control={entry.id}
          role="group"
        >
          {entry.options?.map((option) => {
            const optionLabel = translate(
              t,
              `option.${entry.id}.${option.translationId ?? option.value}`,
              option.label,
            );
            return (
              <label
                className="flex min-h-9 items-center justify-between gap-3 text-sm text-foreground"
                htmlFor={`mail-setting-option-${entry.id}-${option.value}`}
                key={option.value}
              >
                <span>{optionLabel}</span>
                <Switch
                  aria-label={optionLabel}
                  checked={values.includes(option.value)}
                  data-mail-setting-option={option.value}
                  disabled={option.disabled || dependencyDisabled}
                  id={`mail-setting-option-${entry.id}-${option.value}`}
                  onCheckedChange={(checked) =>
                    save(
                      checked
                        ? [...new Set([...values, option.value])]
                        : values.filter((value) => value !== option.value),
                    )
                  }
                />
              </label>
            );
          })}
        </div>
      );
    }
    if (entry.kind === "textarea") {
      return (
        <Textarea
          aria-label={label}
          className="max-w-xl"
          data-mail-setting-control={entry.id}
          onChange={(event) => save(event.currentTarget.value)}
          value={settings[entry.key] as string}
        />
      );
    }
    if (entry.kind === "blocked-senders") {
      const localValues = settings[entry.key] as string[];
      const values = accountEmail
        ? (blockedSendersQuery.data?.senders ?? [])
        : (blockedSendersQuery.data?.senders ?? localValues);
      const blockedSendersLoading =
        Boolean(accountEmail) && blockedSendersQuery.isPending;
      const blockedSendersError = blockedSendersQuery.isError
        ? actionErrorMessage(
            blockedSendersQuery.error,
            t("actionErrors.loadFailed"),
          )
        : undefined;
      const sorted = [...values].sort((left, right) =>
        left.toLowerCase().localeCompare(right.toLowerCase()),
      );
      return (
        <div
          className="grid max-w-xl gap-2"
          data-mail-setting-control={entry.id}
        >
          {sorted.length === 0 ? (
            blockedSendersLoading ? (
              <Skeleton className="h-8 w-full" />
            ) : blockedSendersQuery.isError ? null : (
              <p
                className="text-sm text-muted-foreground"
                data-mail-setting-empty-state={entry.id}
              >
                {translate(t, "empty-state", "There are no blocked senders.")}
              </p>
            )
          ) : (
            <ul className="grid gap-1">
              {sorted.map((sender) => (
                <li
                  className="flex items-center justify-between gap-3 text-sm"
                  key={sender}
                >
                  <span data-mail-setting-blocked-sender={sender}>
                    {sender}
                  </span>
                  <Button
                    data-mail-setting-unblock={sender}
                    size="sm"
                    type="button"
                    variant="ghost"
                    onClick={() => setPendingUnblock(sender)}
                  >
                    {translate(t, "unblock", "Unblock")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {blockedSendersError && (
            <p role="alert" className="text-xs text-destructive">
              {blockedSendersError}
            </p>
          )}
          <AlertDialog
            open={pendingUnblock !== null}
            onOpenChange={(open) => {
              if (!open) setPendingUnblock(null);
            }}
          >
            <AlertDialogContent>
              <AlertDialogTitle>
                {`Remove the block on ${pendingUnblock ?? ""}?`}
              </AlertDialogTitle>
              <AlertDialogCancel>
                {translate(t, "cancel", "Cancel")}
              </AlertDialogCancel>
              <AlertDialogAction
                data-mail-setting-unblock-confirm
                onClick={() => {
                  if (pendingUnblock) {
                    const value = pendingUnblock;
                    setSaveError(false);
                    if (!accountEmail && localValues.includes(value)) {
                      save(localValues.filter((item) => item !== value));
                    }
                    unblockSender.mutate(
                      {
                        ...(accountEmail ? { accountEmail } : {}),
                        kind: value.includes("@") ? "sender" : "domain",
                        value,
                      },
                      {
                        onError: (error) => {
                          setSaveErrorMessage(
                            actionErrorCode(error) ===
                              "gmail_write_scope_required"
                              ? translate(
                                  t,
                                  "blocked-senders-write-scope-error",
                                  "Reconnect Gmail and grant Mail permission to update your mailbox.",
                                )
                              : (actionErrorMessage(error) ?? null),
                          );
                          setSaveError(true);
                          if (!accountEmail)
                            saveMailSetting(entry.key, localValues as never);
                        },
                      },
                    );
                  }
                  setPendingUnblock(null);
                }}
              >
                {translate(t, "unblock", "Unblock")}
              </AlertDialogAction>
            </AlertDialogContent>
          </AlertDialog>
          {saveError && (
            <p role="alert" className="text-xs text-destructive">
              {saveErrorMessage ?? translate(t, "save-error", COPY.saveError)}
            </p>
          )}
        </div>
      );
    }
    if (entry.kind === "list") {
      const values = settings[entry.key] as string[];
      return (
        <div
          className="grid max-w-xl gap-2"
          data-mail-setting-control={entry.id}
        >
          <div className="flex gap-2">
            <Input
              aria-label={label}
              data-mail-setting-input={entry.id}
              onChange={(event) => {
                setDraft(event.currentTarget.value);
                setInvalidEntry(false);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addValue();
                }
              }}
              placeholder={
                entry.placeholder
                  ? translate(t, `${entry.id}-placeholder`, entry.placeholder)
                  : translate(t, "enter-value", COPY.enterValue)
              }
              value={draft}
            />
            <Button
              data-mail-setting-add={entry.id}
              disabled={!draft.trim()}
              onClick={addValue}
              size="sm"
              type="button"
            >
              {translate(t, "add", COPY.add)}
            </Button>
          </div>
          {invalidEntry && (
            <p role="alert" className="text-xs text-destructive">
              {entry.key === "autoBccAddresses"
                ? "Enter valid email addresses."
                : "Enter valid email addresses or domains."}
            </p>
          )}
          {values.length ? (
            <ul className="grid gap-1">
              {values.map((value) => (
                <li
                  className="flex items-center justify-between gap-3 text-sm"
                  key={value}
                >
                  <span className="break-all">{value}</span>
                  <Button
                    aria-label={`${translate(t, "remove", COPY.remove)} ${value}`}
                    data-mail-setting-remove={entry.id}
                    onClick={() =>
                      save(values.filter((item) => item !== value))
                    }
                    size="sm"
                    type="button"
                    variant="ghost"
                  >
                    {translate(t, "remove", COPY.remove)}
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      );
    }
    if (
      entry.kind !== "number" &&
      entry.kind !== "time" &&
      entry.kind !== "text"
    ) {
      throw new Error(`Unsupported setting control: ${entry.id}`);
    }
    return (
      <Input
        aria-label={label}
        className="max-w-48"
        data-mail-setting-control={entry.id}
        max={entry.max}
        min={entry.min}
        onBlur={() => {
          if (!clearedField) return;
          setClearedField(false);
          if (entry.kind === "number" && entry.min !== undefined)
            save(entry.min);
        }}
        onChange={(event) => {
          if (event.currentTarget.value === "") {
            setClearedField(true);
            setSaveError(false);
            return;
          }
          setClearedField(false);
          const value =
            entry.kind === "number"
              ? Number(event.currentTarget.value)
              : event.currentTarget.value;
          if (entry.kind !== "number" || Number.isFinite(value)) save(value);
        }}
        type={entry.kind}
        value={clearedField ? "" : (settings[entry.key] as number | string)}
      />
    );
  })();

  if (footer && entry.kind === "toggle") {
    return (
      <label
        className="flex cursor-pointer items-center justify-between pb-2 text-xs leading-4 last:pb-0"
        data-mail-setting-row={entry.id}
      >
        <span>{label}</span>
        {control}
        {saveError && (
          <span role="alert">
            {saveErrorMessage ?? translate(t, "save-error", COPY.saveError)}
          </span>
        )}
      </label>
    );
  }

  return (
    <SettingsRow
      id={`mail-setting-${entry.id}`}
      label={
        (dialogTitle !== undefined && dialogTitle === label) ||
        entry.id === "calendar-notification-calendars" ||
        entry.id === "calendar-notification-lead-time"
          ? null
          : label
      }
      {...(entry.description ? { description: entry.description } : {})}
      control={control}
      status={
        downloadsNote ? (
          <span
            className="text-xs text-muted-foreground"
            data-mail-setting-footer
          >
            {downloadsNote}
          </span>
        ) : saveError ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-destructive" role="alert">
              {saveErrorMessage ?? translate(t, "save-error", COPY.saveError)}
            </span>
            {entry.key === "sendAndDone" && retryValue !== null ? (
              <Button
                data-mail-setting-retry="send-and-done"
                onClick={() => save(retryValue)}
                size="sm"
                type="button"
                variant="link"
              >
                {t("experience.retry")}
              </Button>
            ) : null}
          </div>
        ) : hasUnknownChoice ? (
          <span
            className="text-xs text-muted-foreground"
            data-mail-setting-default-unknown
          >
            {translate(
              t,
              entry.kind === "calendar-toggle-list"
                ? "unknown-defaults"
                : "unknown-default",
              entry.kind === "calendar-toggle-list"
                ? COPY.unknownDefaults
                : COPY.unknownDefault,
            )}
          </span>
        ) : entry.footer && entry.id !== "emoji" && !entry.footerKeycaps ? (
          <span
            className="text-xs text-muted-foreground"
            data-mail-setting-footer
          >
            {entry.footer}
          </span>
        ) : undefined
      }
    />
  );
}

function PriorityInstructionsSetting({ t }: { t: MailSettingsTranslator }) {
  const query = useActionQuery<{ priorityInstructions: string }>(
    "get-priority-instructions",
    {},
    { method: "GET", queryKeyScope: ["mail-priority-instructions"] },
  );
  const update = useActionMutation<
    { priorityInstructions: string },
    { instructions: string; mode: "replace" }
  >("update-priority-instructions");
  const [draft, setDraft] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<"limit" | "save" | null>(null);
  const instructions = draft ?? query.data?.priorityInstructions ?? "";
  return (
    <SettingsRow
      id="mail-setting-priority-instructions"
      label={translate(t, "priority-instructions", "Priority instructions")}
      control={
        <div className="grid max-w-xl gap-2">
          <Textarea
            aria-label={translate(
              t,
              "priority-instructions",
              "Priority instructions",
            )}
            className="min-h-24 max-w-xl resize-y"
            data-mail-setting-control="priority-instructions"
            disabled={(query.isPending && !query.data) || update.isPending}
            onBlur={() => {
              if (draft === null || draft === query.data?.priorityInstructions)
                return;
              if (draft.trim().length > PRIORITY_INSTRUCTIONS_MAX_LENGTH) {
                setSaveError("limit");
                return;
              }
              void update
                .mutateAsync({
                  instructions: draft,
                  mode: "replace",
                })
                .then((result) => {
                  setDraft(result.priorityInstructions);
                  setSaveError(null);
                })
                .catch(() => setSaveError("save"));
            }}
            onChange={(event) => {
              setDraft(event.currentTarget.value);
              setSaveError(null);
            }}
            placeholder={translate(
              t,
              "priority-instructions-placeholder",
              "e.g., Prioritize investor updates, customer escalations, and direct replies from teammates over newsletters",
            )}
            value={instructions}
          />
          {saveError ? (
            <p className="text-sm text-destructive" role="alert">
              {saveError === "limit"
                ? translate(
                    t,
                    "priority-instructions-too-long",
                    "Priority instructions can be at most 4,000 characters.",
                  )
                : translate(
                    t,
                    "save-error",
                    "This setting could not be saved.",
                  )}
            </p>
          ) : null}
        </div>
      }
    />
  );
}

function useOnlyConnectedMailAccount(enabled: boolean): string | undefined {
  const connectionQuery = useActionQuery<{
    accounts: { accountEmail: string; status: string }[];
  }>("get-mail-connection-state", {}, { enabled });
  const connected =
    connectionQuery.data?.accounts.filter(
      (account) => account.status === "connected",
    ) ?? [];
  return enabled && connected.length === 1
    ? connected.at(0)?.accountEmail
    : undefined;
}

function MailBlockedAddressesSettings({ t }: { t: MailSettingsTranslator }) {
  const { session } = useSession();
  const [preferredEmail, setPreferredEmail] = useState("");
  const accounts = useActionQuery<MailConnectionState>(
    "get-mail-connection-state",
    {},
    {
      enabled: Boolean(session?.email),
      queryKeyScope: [session?.email],
    },
  );
  const connected =
    accounts.data?.accounts.filter(
      (account) => account.status === "connected",
    ) ?? [];
  const selected =
    connected.find((account) => account.accountEmail === preferredEmail) ??
    (connected.length === 1 ? connected[0] : undefined);

  const anchorId = `mail-setting-${BLOCKED_SENDERS_SETTING.id}`;
  const label = settingLabel(t, BLOCKED_SENDERS_SETTING);
  if (connected.length === 0) {
    return (
      <SettingsRow
        id={anchorId}
        label={label}
        control={
          accounts.isError ? (
            <div role="alert" className="flex flex-wrap items-center gap-2">
              <span>{t("mail.workspace.gmailConnectionCheckFailed")}</span>
              <Button variant="outline" onClick={() => void accounts.refetch()}>
                {t("mail.inbox.tryAgain")}
              </Button>
            </div>
          ) : accounts.isPending && session?.email ? (
            <p role="status">{t("mail.workspace.checkingGmailConnection")}</p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {translate(
                t,
                "blocked-addresses-no-account",
                "Connect a Gmail account to see its blocked addresses.",
              )}
            </p>
          )
        }
      />
    );
  }

  return (
    <div className="grid gap-4">
      {connected.length > 1 ? (
        <label
          className="grid max-w-md gap-2 text-sm font-medium"
          id={selected ? undefined : anchorId}
        >
          {t("mail.inbox.account")}
          <select
            className="min-w-0 rounded-md border bg-background px-3 py-2"
            value={selected?.accountEmail ?? ""}
            onChange={(event) => setPreferredEmail(event.target.value)}
          >
            <option value="" disabled>
              {t("mail.inbox.chooseGmailAccount")}
            </option>
            {connected.map((account) => (
              <option key={account.accountEmail} value={account.accountEmail}>
                {account.accountEmail}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {selected ? (
        <SettingControl
          key={selected.accountEmail}
          accountEmail={selected.accountEmail}
          entry={BLOCKED_SENDERS_SETTING}
          t={t}
        />
      ) : null}
    </div>
  );
}

function MailHouseFiltersSettings({ t }: { t: MailSettingsTranslator }) {
  const sections = useMemo<SettingsSectionDefinition[]>(
    () => [
      {
        id: "filters",
        headingId: "mail-settings-filters-filters",
        label: translate(t, "group.filters", "Filters"),
        rows: [
          {
            id: "settings.filters.gmail-filters",
            kind: "custom",
            label: settingLabel(t, GMAIL_FILTERS_SETTING),
            component: ({ tags }) => (
              <div {...tags}>
                <SettingControl entry={GMAIL_FILTERS_SETTING} t={t} />
              </div>
            ),
            reason: "Keeps the Gmail account settings action and deep link.",
          },
        ],
      },
      {
        id: "blocked-addresses",
        headingId: "mail-settings-filters-blocked-addresses",
        label: translate(t, "group.blocked-addresses", "Blocked addresses"),
        rows: [
          {
            id: "settings.filters.blocked-senders",
            kind: "custom",
            label: settingLabel(t, BLOCKED_SENDERS_SETTING),
            component: ({ tags }) => (
              <div {...tags}>
                <MailBlockedAddressesSettings t={t} />
              </div>
            ),
            reason: "Hosts the account picker, list and unblock confirmation.",
          },
        ],
      },
    ],
    [t],
  );
  return <AppSettingsSections sections={sections} />;
}

function MailFiltersSettings({ t }: { t: MailSettingsTranslator }) {
  return (
    <div className="space-y-6">
      <SettingsGroup
        id="mail-settings-filters-filters"
        title={translate(t, "group.filters", "Filters")}
      >
        <SettingControl entry={GMAIL_FILTERS_SETTING} t={t} />
      </SettingsGroup>
      <SettingsGroup
        id="mail-settings-filters-blocked-addresses"
        title={translate(t, "group.blocked-addresses", "Blocked addresses")}
      >
        <MailBlockedAddressesSettings t={t} />
      </SettingsGroup>
    </div>
  );
}

function MailSettingsPage({
  page,
  t,
}: {
  page: MailSettingsPageDefinition;
  t: MailSettingsTranslator;
}) {
  const { salesPackEnabled } = useMailSettings();
  const house = useMailHouse();
  const accountEmail = useOnlyConnectedMailAccount(
    page.id !== "filters" &&
      page.groups.some((group) =>
        group.settings.some((entry) => entry.kind === "blocked-senders"),
      ),
  );
  const pageHeading =
    page.id === "reminders"
      ? t("mail.reminderDialog.title", { defaultValue: "Reminders" })
      : null;
  if (page.id === "notifications") {
    return <MailNotificationsSettings t={t} />;
  }
  if (page.id === "filters")
    return house ? (
      <MailHouseFiltersSettings t={t} />
    ) : (
      <MailFiltersSettings t={t} />
    );
  if (page.id === "labels")
    return house ? (
      <MailHouseSettingsSlot>
        <MailLabelsSettings />
      </MailHouseSettingsSlot>
    ) : (
      <MailLabelsSettings />
    );
  if (page.view === "snippets")
    return house ? (
      <MailHouseSettingsSlot>
        <MailSnippetsSettingsPage t={t} />
      </MailHouseSettingsSlot>
    ) : (
      <MailSnippetsSettingsPage t={t} />
    );
  if (page.view === "shortcuts") return <MailKeyboardHelpSettingsPage t={t} />;
  if (page.view === "auto-archive")
    return house ? (
      <MailHouseSettingsSlot>
        <MailAutoArchiveSettings />
      </MailHouseSettingsSlot>
    ) : (
      <MailAutoArchiveSettings />
    );
  if (page.view === "agent-builder")
    return (
      <Suspense
        fallback={
          <div aria-busy="true" className="space-y-4">
            <Skeleton className="h-9 w-56" />
            <Skeleton className="h-72 w-full" />
          </div>
        }
      >
        <MailAgentBuilderSettings />
      </Suspense>
    );
  // The inbox runs on the account-scoped split configuration, not the generic
  // local-storage "Custom inboxes" list this page used to render; mount the
  // same editor the workspace's split dialog uses (sprint-mail-2#543).
  if (page.id === "split-inbox" || page.id === "split-inbox-library")
    return house ? (
      <MailHouseSettingsSlot>
        <MailSplitSettingsPage />
      </MailHouseSettingsSlot>
    ) : (
      <MailSplitSettingsPage />
    );
  if (page.id === "auto-label-library")
    return house ? (
      <MailHouseSettingsSlot>
        <MailAutoLabelSettingsEditor />
      </MailHouseSettingsSlot>
    ) : (
      <MailAutoLabelSettingsEditor />
    );
  if (house)
    return (
      <MailHouseSettingsPage
        {...(accountEmail ? { accountEmail } : {})}
        page={page}
        t={t}
        salesPackEnabled={salesPackEnabled}
        leading={
          <>
            {pageHeading ? (
              <h2 className="text-base font-medium text-foreground">
                {pageHeading}
              </h2>
            ) : null}
            {page.id === "auto-labels" ? (
              <MailHouseSettingsSlot>
                <MailAutoLabelSettingsEditor />
              </MailHouseSettingsSlot>
            ) : null}
          </>
        }
      />
    );

  return (
    <div className="space-y-6">
      {pageHeading ? (
        <h2 className="text-base font-medium text-foreground">{pageHeading}</h2>
      ) : null}
      {page.id === "auto-labels" ? <MailAutoLabelSettingsEditor /> : null}
      {page.groups
        .filter(
          (group) =>
            page.id !== "sales" ||
            salesPackEnabled ||
            group.id === "sales-pack",
        )
        .map((group) => (
          <SettingsGroup
            id={`mail-settings-${page.id}-${group.id}`}
            key={group.id}
            title={translate(t, `group.${group.id}`, group.title)}
          >
            {group.settings.map((entry) => (
              <SettingControl
                accountEmail={accountEmail}
                entry={entry}
                key={entry.id}
                t={t}
              />
            ))}
          </SettingsGroup>
        ))}
    </div>
  );
}

export function SignaturePreferencesDialog({
  accountEmail,
  onClose,
  returnFocusRef,
  t,
}: {
  accountEmail: string;
  onClose: () => void;
  returnFocusRef?: { readonly current: HTMLElement | null } | undefined;
  t: MailSettingsTranslator;
}) {
  const { includeSignatureOnReplies, includeProductFooter } = useMailSettings();
  const workflow = useMailWorkflowSettings();
  const copy = (key: string) => t(`mail.workspace.signaturePreferences.${key}`);
  return (
    <MailSignaturePreferences
      accountEmail={accountEmail}
      includeOnReplies={includeSignatureOnReplies}
      includeProductFooter={includeProductFooter}
      labels={{
        title: copy("title"),
        signatureFor: copy("signatureFor"),
        preview: copy("preview"),
        editSignaturePrefix: copy("editSignaturePrefix"),
        addSignaturePrefix: copy("addSignaturePrefix"),
        gmailSettings: copy("gmailSettings"),
        connectGmail: t("mail.workspace.connectGmail"),
        reloadSuffix: copy("reloadSuffix"),
        loadFailed: copy("loadFailed"),
        tryAgain: copy("tryAgain"),
        includeOnReplies: copy("includeOnReplies"),
        includeProductFooter: copy("includeProductFooter"),
        includeProductFooterDescription: copy(
          "includeProductFooterDescription",
        ),
      }}
      onIncludeOnRepliesChange={(include) => {
        saveMailSetting("includeSignatureOnReplies", include);
        void workflow
          .persist({ includeSignatureOnReplies: include })
          .catch(() => saveMailSetting("includeSignatureOnReplies", !include));
      }}
      onIncludeProductFooterChange={(include) =>
        saveMailSetting("includeProductFooter", include)
      }
      onClose={onClose}
      returnFocusRef={returnFocusRef}
    />
  );
}

function SignaturesSection({
  accountEmail,
  label,
  t,
}: {
  accountEmail: string;
  label: string;
  t: MailSettingsTranslator;
}) {
  const [open, setOpen] = useState(false);
  return (
    <SettingsRow
      id="mail-setting-signature-text"
      label={label}
      control={
        <>
          <Button
            variant="ghost"
            className="min-h-9 px-0 text-sm text-primary hover:bg-transparent hover:underline"
            data-mail-setting-open="signature-text"
            onClick={() => setOpen(true)}
          >
            {translate(t, "open", "Open")}
          </Button>
          {open ? (
            <SignaturePreferencesDialog
              accountEmail={accountEmail}
              onClose={() => setOpen(false)}
              t={t}
            />
          ) : null}
        </>
      }
    />
  );
}

// The same Inbox Zero statistics dialog the inbox opens from its celebration control.
function AchievementsSection({
  accountEmail,
  label,
  t,
}: {
  accountEmail: string;
  label: string;
  t: MailSettingsTranslator;
}) {
  const [open, setOpen] = useState(false);
  const { progress } = useMailInboxProgress(accountEmail || "sample", {
    immediate: true,
  });
  return (
    <SettingsRow
      id="mail-setting-achievements"
      label={label}
      control={
        <>
          <Button
            variant="ghost"
            className="min-h-9 px-0 text-sm text-primary hover:bg-transparent hover:underline"
            data-mail-setting-open="achievements"
            onClick={() => setOpen(true)}
          >
            {translate(t, "open", "Open")}
          </Button>
          <MailInboxProgressDialog
            open={open}
            onOpenChange={setOpen}
            progress={progress}
            t={t}
          />
        </>
      }
    />
  );
}

export function useOpenCalendarWeek(accountEmail?: string) {
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    const current = new URLSearchParams(location.search);
    const weekOpen =
      location.pathname === "/home" &&
      current.get("destination") === "calendar" &&
      current.get("view") === "week";
    const params = weekOpen
      ? new URLSearchParams(current)
      : new URLSearchParams({ destination: "calendar", view: "week" });
    params.set("calendarConnect", "1");
    params.delete("panel");
    params.delete("panelReturn");
    const account = accountEmail ?? current.get("account");
    if (account) params.set("account", account);
    if (current.get("destination") === "calendar" && current.has("date")) {
      params.set("date", current.get("date")!);
    }
    void navigate(`/home?${params.toString()}`);
  };
}

export function mailEnableCalendarLabel(t: MailSettingsTranslator) {
  return t("mail.calendar.enableCalendar", {
    defaultValue: "Enable a calendar",
  });
}

export function MailNotificationsSettings({
  t,
  eligibleCalendars = [],
  onEnableCalendar,
  enableCalendarLabel,
}: {
  t: MailSettingsTranslator;
  eligibleCalendars?: readonly MailSettingsCalendar[];
  onEnableCalendar?: (() => void) | undefined;
  enableCalendarLabel?: string | undefined;
}) {
  const house = useMailHouse();
  const page = getPages().find((candidate) => candidate.id === "notifications");
  if (!page) return null;
  if (house)
    return (
      <MailHouseSettingsPage
        enableCalendarLabel={enableCalendarLabel}
        eligibleCalendars={eligibleCalendars}
        onEnableCalendar={onEnableCalendar}
        page={page}
        t={t}
      />
    );

  return (
    <div className="space-y-6">
      {page.groups.map((group) => (
        <SettingsGroup
          id={`mail-settings-${page.id}-${group.id}`}
          key={group.id}
          title={translate(t, `group.${group.id}`, group.title)}
        >
          {group.settings
            .filter(
              (entry) =>
                entry.id !== "calendar-notification-lead-time" ||
                eligibleCalendars.length > 0,
            )
            .map((entry) => (
              <SettingControl
                eligibleCalendars={eligibleCalendars}
                entry={entry}
                enableCalendarLabel={enableCalendarLabel}
                key={entry.id}
                onEnableCalendar={onEnableCalendar}
                t={t}
              />
            ))}
        </SettingsGroup>
      ))}
    </div>
  );
}

export function MailKeyboardHelpSettingsPage({
  t,
}: {
  t: MailSettingsTranslator;
}) {
  const house = useMailHouse();
  const { sendAndDone } = useMailSettings();
  const groups = useMemo(
    () =>
      createKeyboardHelpDisplayGroups(
        {
          groupLabels: Object.fromEntries(
            Object.entries(KEYBOARD_HELP_GROUP_KEYS).map(([id, key]) => [
              id,
              t(key),
            ]),
          ) as Record<KeyboardHelpGroupId, string>,
          rowLabels: Object.fromEntries(
            Object.entries(KEYBOARD_HELP_ROW_KEYS).map(([id, key]) => [
              id,
              t(key),
            ]),
          ) as Record<KeyboardHelpGroupId, string>,
          unsubscribeLabel: t("mail.commandLabels.unsubscribe"),
        },
        { sendAndDone },
        keyboardHelpPlatform(),
      ),
    [t, sendAndDone],
  );

  if (house) return <MailHouseKeyboardHelpSettings groups={groups} />;

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <SettingsGroup
          id={`mail-settings-keyboard-${group.id}`}
          key={group.id}
          title={group.label}
        >
          {group.rows.map((row) => (
            <SettingsRow
              control={
                <div aria-label={row.keys.join(" ")} className="flex gap-1.5">
                  {row.keys.map((key, index) => (
                    <kbd
                      className="rounded border border-border px-1.5 py-0.5 text-xs text-muted-foreground"
                      key={`${row.id}-${index}`}
                    >
                      {key}
                    </kbd>
                  ))}
                </div>
              }
              className="ShortcutsHelp-shortcut-row h-6 py-0 sm:py-0 [&_.agent-native-settings-row__layout]:h-full [&_.agent-native-settings-row__layout]:flex-row [&_.agent-native-settings-row__layout]:items-center [&_.agent-native-settings-row__layout]:justify-between"
              id={`mail-setting-keyboard-${row.id}`}
              key={row.id}
              label={row.label}
            />
          ))}
        </SettingsGroup>
      ))}
    </div>
  );
}

function MailSnippetsSettingsPage({ t }: { t: MailSettingsTranslator }) {
  const labels = useMemo<SnippetLibraryLabels>(
    () => ({
      title: translate(t, "snippets.title", "Snippets"),
      search: translate(t, "snippets.search", "Search snippets"),
      create: translate(t, "snippets.create", "Create snippet"),
      empty: translate(t, "snippets.empty", "No snippets yet"),
      noMatches: translate(t, "snippets.no-matches", "No matching snippets"),
      name: translate(t, "snippets.name", "Name"),
      body: translate(t, "snippets.body", "Content"),
      save: translate(t, "snippets.save", "Save"),
      cancel: translate(t, "snippets.cancel", "Cancel"),
      edit: translate(t, "snippets.edit", "Edit"),
      insert: translate(t, "snippets.insert", "Insert"),
      remove: translate(t, "snippets.remove", "Delete"),
      removeTitle: translate(t, "snippets.remove-title", "Delete snippet?"),
      removePrompt: translate(
        t,
        "snippets.remove-prompt",
        "This snippet will be removed from your library.",
      ),
      invalid: translate(
        t,
        "snippets.invalid",
        "Enter a name and content before saving.",
      ),
      saveFailed: translate(
        t,
        "snippets.save-failed",
        "Could not save snippet.",
      ),
      libraryFull: t("mail.workspace.snippetLibrary.limitReached"),
      removeFailed: translate(
        t,
        "snippets.remove-failed",
        "Could not remove snippet.",
      ),
      unsaved: {
        title: t("mail.workspace.snippetSurface.unsavedTitle"),
        description: t("mail.workspace.snippetSurface.unsavedPrompt"),
        save: t("mail-settings.snippets.save"),
        dontSave: t("mail.workspace.snippetSurface.unsavedDiscard"),
      },
    }),
    [t],
  );
  const snippets = useMailSnippets();
  const { saveMailSnippet, removeMailSnippet } = useMailSnippetMutations();

  return (
    <SnippetLibrary
      labels={labels}
      onRemove={removeMailSnippet}
      onSave={saveMailSnippet}
      snippets={snippets}
    />
  );
}

export function flattenSettings(page: MailSettingsPageDefinition) {
  return page.groups.flatMap((group) => group.settings);
}

export function getMailNotificationsSearchEntries(
  t: MailSettingsTranslator,
  eligibleCalendars: readonly MailSettingsCalendar[] = [],
): SettingsSearchEntry[] {
  const page = getPages().find((candidate) => candidate.id === "notifications");
  if (!page) return [];
  return flattenSettings(page)
    .filter(
      (entry) =>
        entry.id !== "calendar-notification-lead-time" ||
        eligibleCalendars.length > 0,
    )
    .map((entry) => ({
      id: `mail-setting-${entry.id}`,
      label: settingLabel(t, entry),
      keywords: `${entry.label} ${page.keywords}`,
      hash: `mail-setting-${entry.id}`,
    }));
}

// Get Me To Zero's settings entry (M0578 gap 1 entry point): the dialog itself
// lives in the inbox, where the archive path is; this opens it there.
function GetMeToZeroSection({ t }: { t: MailSettingsTranslator }) {
  return (
    <div className="grid gap-2" data-mail-setting-control="get-me-to-zero">
      <p className="text-sm text-muted-foreground">
        {translate(
          t,
          "get-me-to-zero-copy",
          "Clear older mail from your inbox by moving it to Done.",
        )}
      </p>
      <Button
        asChild
        className="w-fit"
        size="sm"
        type="button"
        variant="outline"
      >
        <Link data-mail-setting-open="get-me-to-zero" to="?getMeToZero=1">
          {translate(t, "get-me-to-zero", "Clear Out My Inbox")}
        </Link>
      </Button>
    </div>
  );
}

// Bulk Actions' settings entry: the dialog lists the runs from the last 7 days
// and lives in the inbox, where the restore path is; this opens it there.
type OutOfOfficeDraft = MailVacationSettings;

function dayInputValue(epoch: number | null, endOfRange: boolean): string {
  if (epoch === null) return "";
  const date = new Date(endOfRange ? epoch - 1 : epoch);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function dayInputEpoch(value: string, endOfRange: boolean): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  return new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]) + (endOfRange ? 1 : 0),
  ).getTime();
}

// Source: OutOfOfficeReplyDialog (toggle, First day / Last day, message, contacts-only).
// Reads and writes the Gmail vacation responder through the account-scoped actions.
export function OutOfOfficeSection({
  accountEmail,
  t,
}: {
  accountEmail: string;
  t: MailSettingsTranslator;
}) {
  const query = useActionQuery<MailVacationSettings>(
    "get-mail-vacation-settings",
    { accountEmail },
    {
      enabled: !!accountEmail,
      queryKeyScope: ["mail-vacation-settings", accountEmail],
    },
  );
  const update = useActionMutation<
    MailVacationSettings,
    OutOfOfficeDraft & { accountEmail: string }
  >("update-mail-vacation-settings");
  const online = useWorkspaceOnlineStatus();
  const [optimistic, setOptimistic] = useState<OutOfOfficeDraft | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [confirmEnableOpen, setConfirmEnableOpen] = useState(false);
  const [rangeDraft, setRangeDraft] = useState<{
    startTime: number | null;
    endTime: number | null;
  } | null>(null);
  const inFlight = useRef(0);
  const saved = query.data;
  const current = optimistic ?? saved;
  const latest = useRef<{
    message: string | null;
    current: OutOfOfficeDraft | undefined;
    save: ((patch: Partial<OutOfOfficeDraft>) => void) | null;
  }>({ message, current, save: null });
  const flushMessage = () => {
    const { message: draft, current: live, save: persist } = latest.current;
    if (persist && draft !== null && live && draft !== live.message)
      persist({ message: draft });
  };
  const flushMessageRef = useRef(flushMessage);
  flushMessageRef.current = flushMessage;
  useEffect(() => {
    if (message === null) return;
    const timer = setTimeout(() => flushMessageRef.current(), 600);
    return () => clearTimeout(timer);
  }, [message]);
  useEffect(() => () => flushMessageRef.current(), []);
  if (query.isPending && accountEmail) {
    return (
      <span
        aria-label={t("org.loading")}
        className="mail-loading-scope inline-block w-60 max-w-full"
        data-mail-setting-control="out-of-office"
        role="status"
      >
        <span className="mail-skeleton block" aria-hidden="true" />
      </span>
    );
  }
  const disabled = !accountEmail || !current;
  const save = (patch: Partial<OutOfOfficeDraft>) => {
    if (!current) return;
    const next = { ...current, ...patch };
    setFailed(false);
    setOptimistic(next);
    inFlight.current += 1;
    void update
      .mutateAsync({ accountEmail, ...next })
      .then(() => query.refetch())
      .then(() =>
        setMessage((draft) =>
          patch.message !== undefined && draft === patch.message ? null : draft,
        ),
      )
      .catch(() => {
        // Roll back to the last server value and show the failure.
        setMessage(null);
        setFailed(true);
      })
      .finally(() => {
        inFlight.current -= 1;
        if (inFlight.current === 0) setOptimistic(null);
      });
  };
  latest.current = { message, current: current ?? undefined, save };
  const saveRange = (patch: Partial<NonNullable<typeof rangeDraft>>) => {
    const next = {
      startTime: current?.startTime ?? null,
      endTime: current?.endTime ?? null,
      ...rangeDraft,
      ...patch,
    };
    if (!isMailVacationRangeValid(next.startTime, next.endTime)) {
      setRangeDraft(next);
      return;
    }
    setRangeDraft(null);
    save(next);
  };
  const text = (id: string, defaultValue: string) =>
    t(`mail.settingsCopy.${id}`, { defaultValue });
  const off = !current?.enabled;
  const firstDay = rangeDraft
    ? rangeDraft.startTime
    : (current?.startTime ?? null);
  const lastDay = rangeDraft ? rangeDraft.endTime : (current?.endTime ?? null);
  return (
    <div
      className="grid max-w-xl gap-3 text-sm"
      data-mail-setting-control="out-of-office"
    >
      {(query.isError || failed) && (
        <span className="text-xs text-destructive" role="alert">
          {online
            ? translate(t, "save-error", COPY.saveError)
            : text(
                "outOfOfficeOffline",
                "Reconnect to the internet before updating your Out of Office Reply.",
              )}
        </span>
      )}
      <label className="flex items-center justify-between gap-3">
        <span>{text("outOfOfficeEnable", "Enable Out of Office Reply")}</span>
        <Switch
          checked={current?.enabled ?? false}
          data-mail-setting-input="out-of-office-enabled"
          disabled={disabled}
          onCheckedChange={(enabled) =>
            enabled ? setConfirmEnableOpen(true) : save({ enabled })
          }
        />
      </label>
      <label className="flex items-center gap-2">
        <span className={off ? "text-muted-foreground" : undefined}>
          {text("outOfOfficeFirstDay", "First day:")}
        </span>
        <Input
          className="w-40"
          data-mail-setting-input="out-of-office-first-day"
          disabled={disabled || off}
          type="date"
          value={dayInputValue(firstDay, false)}
          onChange={(event) =>
            saveRange({
              startTime: dayInputEpoch(event.currentTarget.value, false),
            })
          }
        />
      </label>
      <label className="flex items-center gap-2">
        <span className={off ? "text-muted-foreground" : undefined}>
          {text("outOfOfficeLastDay", "Last day:")}
        </span>
        <Input
          className="w-40"
          data-mail-setting-input="out-of-office-last-day"
          aria-describedby={
            rangeDraft ? "out-of-office-range-error" : undefined
          }
          aria-invalid={rangeDraft ? true : undefined}
          disabled={disabled || off}
          min={dayInputValue(firstDay, false) || undefined}
          type="date"
          value={dayInputValue(lastDay, true)}
          onChange={(event) =>
            saveRange({
              endTime: dayInputEpoch(event.currentTarget.value, true),
            })
          }
        />
      </label>
      {rangeDraft && (
        <span
          className="text-xs text-destructive"
          id="out-of-office-range-error"
          role="alert"
        >
          {text(
            "outOfOfficeLastDayError",
            "Last day can't be before the first day.",
          )}
        </span>
      )}
      <label className="grid gap-1">
        <span className={off ? "text-muted-foreground" : undefined}>
          {text("outOfOfficeMessageLabel", "Send automatic replies:")}
        </span>
        <Textarea
          data-mail-setting-input="out-of-office-message"
          disabled={disabled || off}
          maxLength={MAIL_VACATION_MESSAGE_MAX}
          placeholder={text("outOfOfficeMessagePlaceholder", "Enter message")}
          value={message ?? current?.message ?? ""}
          onBlur={() => {
            if (message !== null && message !== current?.message)
              flushMessage();
            else setMessage(null);
          }}
          onChange={(event) => setMessage(event.currentTarget.value)}
        />
      </label>
      <label className="flex items-center gap-2">
        <Checkbox
          checked={current?.restrictToContacts ?? false}
          data-mail-setting-input="out-of-office-contacts-only"
          disabled={disabled || off}
          onCheckedChange={(checked) =>
            save({ restrictToContacts: checked === true })
          }
        />
        <span className={off ? "text-muted-foreground" : undefined}>
          {text(
            "outOfOfficeContactsOnly",
            "Limit automatic replies to my contacts",
          )}
        </span>
      </label>
      <MailConfirmDialog
        cancelLabel={text("outOfOfficeConfirmCancel", "No thanks")}
        confirmLabel={text("outOfOfficeConfirmAction", "Set reply")}
        description={text(
          "outOfOfficeConfirmBody",
          "Turn on automatic replies for messages that arrive while you’re away?",
        )}
        onConfirm={() => {
          setConfirmEnableOpen(false);
          save({ enabled: true });
        }}
        onOpenChange={setConfirmEnableOpen}
        open={confirmEnableOpen}
        title={text("outOfOfficeConfirmTitle", "Set Out of Office Reply?")}
      />
    </div>
  );
}

function BulkActionsSection({ t }: { t: MailSettingsTranslator }) {
  return (
    <div className="grid gap-2" data-mail-setting-control="bulk-actions">
      <p className="text-sm text-muted-foreground">
        {translate(
          t,
          "bulk-actions-copy",
          "Review the inbox cleanups you ran in the last 7 days and undo one.",
        )}
      </p>
      <Button
        asChild
        className="w-fit"
        size="sm"
        type="button"
        variant="outline"
      >
        <Link data-mail-setting-open="bulk-actions" to="?bulkActions=1">
          {translate(t, "bulk-actions", "Bulk Actions")}
        </Link>
      </Button>
    </div>
  );
}

const FOOTER_ROW_CLASS =
  "mb-2 flex h-4 w-full items-center text-left text-xs leading-4 text-muted-foreground hover:text-foreground max-md:mb-0 max-md:min-h-11";
const FOOTER_BETA_ROWS: ReadonlySet<string> = new Set([
  "knowledge-base",
  "personalization",
]);

export function MailFooterSettings({
  t,
  accountEmail = "",
  splitSettingsContent,
  splitSettingsDirty = false,
  splitSettingsSaving = false,
  onShowShortcuts,
  onShowAddAccounts,
  accountRevealRequest,
}: {
  t: MailSettingsTranslator;
  onShowShortcuts?: (() => void) | undefined;
  onShowAddAccounts?: (() => void) | undefined;
  accountEmail?: string;
  splitSettingsContent?: ReactNode;
  splitSettingsDirty?: boolean;
  splitSettingsSaving?: boolean;
  /** Bumped by the Account Settings command to reveal My Account. */
  accountRevealRequest?: number | undefined;
}) {
  const accountSectionRef = useRef<HTMLElement>(null);
  const addAccountsButtonRef = useRef<HTMLButtonElement>(null);
  const settingsTrigger = useRef<HTMLButtonElement>(null);
  const [selected, setSelected] = useState<{
    id?: string;
    label: string;
    entries: Setting[];
  } | null>(null);
  const [discardSplitSettingsOpen, setDiscardSplitSettingsOpen] =
    useState(false);
  const [signaturesOpen, setSignaturesOpen] = useState(false);
  const selectedLabel = selected?.label;
  const isSplitEditorPage =
    selected?.id === "split-inbox" || selected?.id === "split-inbox-library";
  // Section order and grouping follow the footer menu this panel is modeled on.
  const sections: Array<{
    id: string;
    heading: string | null;
    pages: Array<{ page: string; ids: string[] }>;
  }> = [
    {
      id: "ai",
      heading: t("mail.settingsCopy.aiSection", { defaultValue: "Mail AI" }),
      pages: [
        {
          page: "writing-assistant",
          ids: [
            "autocomplete",
            "autocorrect",
            "auto-archive",
            "auto-draft-followups",
            "auto-labels",
            "auto-label-library",
            "knowledge-base",
            "mcp-access",
            "personalization",
          ],
        },
        { page: "reminders", ids: [] },
        { page: "split-inbox", ids: [] },
        { page: "split-inbox-library", ids: [] },
      ],
    },
    {
      id: "sales",
      heading: t("mail.settingsCopy.salesSection" /* i18n-key-ignore */, {
        defaultValue: "Mail for Sales",
      }),
      pages: [
        {
          page: "sales",
          ids: ["hubspot", "pipedrive", "salesforce", "recent-opens"],
        },
      ],
    },
    {
      id: "learn",
      heading: null,
      pages: [
        {
          page: "learn",
          ids: ["guides", "shortcuts", "tutorial", "webinars", "quick-tips"],
        },
      ],
    },
    { id: "account", heading: null, pages: [] },
    {
      id: "writing",
      heading: null,
      pages: [
        {
          page: "writing",
          ids: ["emoji", "signature-text", "convert-hyphen-to-bullets"],
        },
      ],
    },
  ];
  const accountPage = getPages().find((item) => item.id === "account");
  const accountEntries = accountPage ? flattenSettings(accountPage) : [];
  const renderAccountRow = (id: string) => {
    const entry = accountEntries.find((item) => item.id === id);
    if (!entry) return null;
    const label = settingLabel(t, entry);
    return (
      <button
        className={FOOTER_ROW_CLASS}
        key={id}
        onClick={() => setSelected({ id, label, entries: [entry] })}
        type="button"
      >
        {label}
      </button>
    );
  };
  const dialogShowing =
    selected !== null || discardSplitSettingsOpen || signaturesOpen;
  useEffect(() => {
    setSettingsDialogOpen(dialogShowing);
    return () => setSettingsDialogOpen(false);
  }, [dialogShowing]);
  useEffect(() => {
    if (!accountRevealRequest) return;
    const section = accountSectionRef.current;
    if (!section) return;
    section.scrollIntoView({ block: "start" });
    addAccountsButtonRef.current?.focus({ preventScroll: true });
  }, [accountRevealRequest]);

  return (
    <div className="mail-settings-sections text-[12px] leading-4 text-muted-foreground">
      <div className="mail-settings-sections-inner px-8 pb-5 pt-4">
        {sections.map((section) => {
          if (section.id === "account") {
            return (
              <Fragment key="account">
                <section className="mb-5" ref={accountSectionRef}>
                  <div className="mail-settings-section-heading mb-1 text-[12px] font-bold text-foreground">
                    {t("mail.settingsCopy.myAccount" /* i18n-key-ignore */, {
                      defaultValue: "My Account",
                    })}
                  </div>
                  {onShowAddAccounts ? (
                    <button
                      ref={addAccountsButtonRef}
                      className={FOOTER_ROW_CLASS}
                      onClick={onShowAddAccounts}
                      type="button"
                    >
                      {t("mail.accounts.title", {
                        defaultValue: "Add Accounts",
                      })}
                    </button>
                  ) : null}
                  <Link
                    className={FOOTER_ROW_CLASS}
                    data-settings-trigger="labels"
                    state={{ labelSettingsMailbox: accountEmail }}
                    to={settingsPagePath(MAIL_LABEL_SETTINGS_PAGE)}
                  >
                    {t("mail.keyboardHelp.groupLabels", {
                      defaultValue: "Labels",
                    })}
                  </Link>
                  {["edit-profile"].map(renderAccountRow)}
                  <button
                    className={FOOTER_ROW_CLASS}
                    onClick={() =>
                      setSelected({ id: "theme", label: "Theme", entries: [] })
                    }
                    type="button"
                  >
                    Theme
                  </button>
                  {["achievements"].map(renderAccountRow)}
                </section>
              </Fragment>
            );
          }
          const livePages = getPages();
          const sectionPages = section.pages.filter(({ page }) =>
            livePages.some((item) => item.id === page),
          );
          if (sectionPages.length === 0) return null;
          const firstPage = livePages.find(
            (item) => item.id === sectionPages[0]!.page,
          )!;
          const heading =
            section.heading ??
            translate(t, `page.${firstPage.id}`, firstPage.label);
          return (
            <section className="mb-5" key={section.id}>
              <div
                className={`mail-settings-section-heading mb-1 text-[12px] font-bold text-foreground${
                  section.id === "ai" ? " relative top-px flex" : ""
                }`}
              >
                {section.id === "ai" ? (
                  <span className="flex items-center gap-3">
                    {heading}
                    <IconSparkles aria-hidden="true" className="size-4" />
                  </span>
                ) : (
                  heading
                )}
              </div>
              {sectionPages.map(({ page: pageId, ids }) => {
                const page = livePages.find((item) => item.id === pageId)!;
                const entries = flattenSettings(page);
                const visible = ids.length
                  ? entries.filter((entry) => ids.includes(entry.id))
                  : entries;
                return (
                  <Fragment key={pageId}>
                    {[
                      "reminders",
                      "split-inbox",
                      "split-inbox-library",
                      "notifications",
                    ].includes(pageId) ? (
                      <button
                        className={FOOTER_ROW_CLASS}
                        data-settings-trigger={pageId}
                        onClick={(event) => {
                          settingsTrigger.current = event.currentTarget;
                          setSelected({
                            id: pageId,
                            label: translate(t, `page.${page.id}`, page.label),
                            entries,
                          });
                        }}
                        type="button"
                      >
                        {translate(t, `page.${page.id}`, page.label)}
                      </button>
                    ) : (
                      visible.map((entry) =>
                        entry.kind === "link" ? (
                          <a
                            className={FOOTER_ROW_CLASS}
                            data-mail-setting-link={entry.id}
                            href={entry.href}
                            key={entry.id}
                            rel="noreferrer"
                            target="_blank"
                          >
                            {settingLabel(t, entry)}
                          </a>
                        ) : entry.kind === "toggle" &&
                          !FOOTER_ROW_LABELS[entry.id] ? (
                          <SettingControl
                            entry={entry}
                            footer
                            key={entry.id}
                            t={t}
                          />
                        ) : (
                          <button
                            className={
                              section.id === "sales"
                                ? `${FOOTER_ROW_CLASS} !w-fit`
                                : FOOTER_ROW_CLASS
                            }
                            key={entry.id}
                            onClick={(event) => {
                              if (entry.id === "shortcuts" && onShowShortcuts) {
                                onShowShortcuts();
                                return;
                              }
                              if (entry.id === "signature-text") {
                                setSignaturesOpen(true);
                                return;
                              }
                              const draftEntries =
                                entry.id === "auto-draft-followups"
                                  ? entries.filter((item) =>
                                      item.id.startsWith("auto-draft-"),
                                    )
                                  : null;
                              setSelected({
                                id: entry.id,
                                label: footerRowLabel(t, entry),
                                entries: draftEntries
                                  ? draftEntries
                                  : entry.id === "auto-bcc-addresses"
                                    ? entries.filter(
                                        (item) =>
                                          item.id === "auto-bcc-addresses" ||
                                          item.id === "auto-bcc-exclusions",
                                      )
                                    : [entry],
                              });
                            }}
                            type="button"
                          >
                            {footerRowLabel(t, entry)}
                            {FOOTER_BETA_ROWS.has(entry.id) ? (
                              <span className="ml-1 text-[10px] leading-3 text-muted-foreground">
                                {t(
                                  /* i18n-key-ignore */
                                  "mail.settingsCopy.beta" /* i18n-key-ignore */,
                                  {
                                    defaultValue: "Beta",
                                  },
                                )}
                              </span>
                            ) : null}
                          </button>
                        ),
                      )
                    )}
                  </Fragment>
                );
              })}
            </section>
          );
        })}
      </div>
      <Dialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open && isSplitEditorPage && splitSettingsSaving) return;
          if (!open && isSplitEditorPage && splitSettingsDirty) {
            setDiscardSplitSettingsOpen(true);
            return;
          }
          if (!open) setSelected(null);
        }}
      >
        <DialogContent
          motion="instant"
          onCloseAutoFocus={(event) => {
            const trigger = settingsTrigger.current;
            settingsTrigger.current = null;
            if (!trigger?.isConnected) return;
            event.preventDefault();
            trigger.focus({ preventScroll: true });
          }}
          hideClose={isSplitEditorPage || selected?.id === "reminders"}
          overlayClassName="mail-settings-dialog-overlay"
          className={
            isSplitEditorPage
              ? "mail-split-settings-dialog font-[family-name:var(--ui-font-primary)] top-[16vh] max-h-[min(80vh,396px)] translate-y-0 gap-5 overflow-y-auto rounded-[12px] px-6 py-5 sm:max-w-[550px] sm:px-8"
              : "max-h-[min(80vh,40rem)] overflow-y-auto"
          }
        >
          {isSplitEditorPage ? (
            <DialogTitleRow
              closeLabel={t("mail.accounts.close")}
              titleClassName="text-[16px] font-normal leading-5 text-foreground"
            >
              {selected?.id === "split-inbox"
                ? t("mail.workspace.paletteSplitInboxSettings")
                : selected?.label}
            </DialogTitleRow>
          ) : selected?.id === "reminders" ? (
            <DialogTitleRow closeLabel={t("mail.accounts.close")}>
              {t("mail.reminderDialog.title", {
                defaultValue: selected.label,
              })}
            </DialogTitleRow>
          ) : (
            <DialogTitle>{selected?.label}</DialogTitle>
          )}
          {selected?.id === "theme" ? (
            <ThemePreferencePicker />
          ) : isSplitEditorPage ? (
            splitSettingsContent ? (
              <MailSplitSettingsIntentContext.Provider
                value={{
                  openLibrary: selected.id === "split-inbox-library",
                  onSaveComplete: () => setSelected(null),
                }}
              >
                {splitSettingsContent}
              </MailSplitSettingsIntentContext.Provider>
            ) : (
              <p role="status" className="text-[13px] text-muted-foreground">
                {t("mail.workspace.splitEditor.noAccount")}
              </p>
            )
          ) : selected?.id === "reminders" ? (
            <MailReminderSettingsDialogBody t={t} />
          ) : (
            selected?.entries.map((entry, _index, entries) => (
              <SettingControl
                accountEmail={accountEmail}
                dialogTitle={entries.length === 1 ? selectedLabel : undefined}
                entry={entry}
                key={entry.id}
                t={t}
              />
            ))
          )}
        </DialogContent>
      </Dialog>
      <MailConfirmDialog
        cancelLabel={t("mail.workspace.splitEditor.cancel")}
        confirmLabel={t("mail.workspace.splitEditor.discard")}
        description={t("mail.workspace.splitEditor.discardChangesText")}
        onConfirm={() => {
          setDiscardSplitSettingsOpen(false);
          setSelected(null);
        }}
        onOpenChange={setDiscardSplitSettingsOpen}
        open={discardSplitSettingsOpen}
        title={t("mail.workspace.splitEditor.discardChangesTitle")}
      />
      {signaturesOpen ? (
        <SignaturePreferencesDialog
          accountEmail={accountEmail}
          onClose={() => setSignaturesOpen(false)}
          t={t}
        />
      ) : null}
    </div>
  );
}

export function getMailSettingsTabs(
  t: MailSettingsTranslator,
): SettingsTabItem[] {
  const tabs: SettingsTabItem[] = getPages()
    .filter((page) => page.id !== "notifications")
    .map((page) => {
      const entries = flattenSettings(page);
      const searchEntries: SettingsSearchEntry[] = entries.length
        ? entries.map((entry) => ({
            id: `mail-setting-${entry.id}`,
            label: settingLabel(t, entry),
            keywords: `${entry.label} ${page.keywords}`,
            hash: `mail-setting-${entry.id}`,
          }))
        : [
            {
              id: `mail-setting-page-${page.id}`,
              label: translate(t, `page.${page.id}`, page.label),
              keywords: page.keywords,
            },
          ];
      return {
        id: page.tabId ?? `mail-settings-${page.id}`,
        label:
          page.id === "labels"
            ? t("mail.keyboardHelp.groupLabels")
            : translate(t, `page.${page.id}`, page.label),
        content: <MailSettingsPage page={page} t={t} />,
        settingsPlacement: "page",
        keywords: page.keywords,
        searchEntries,
      };
    });
  return [
    ...tabs,
    {
      id: "mail-settings-mods",
      label: t("mail.botWhisper.mods"),
      content: (
        <div className="space-y-6">
          <MailDemoModeSettings />
          <MailBotWhisperSettings />
          <MailUnansweredQuestionsSettings />
        </div>
      ),
      settingsPlacement: "page",
      keywords: `${t("mail.demoMode.title")} ${t("mail.botWhisper.title")} ${t("mail.unansweredQuestions.title")}`,
    },
  ];
}

export const MAIL_SETTINGS_INVENTORY = ALL_PAGES.map((page) => ({
  id: page.id,
  tabId: page.tabId ?? `mail-settings-${page.id}`,
  settings: flattenSettings(page).map((entry) => ({
    id: entry.id,
    kind: entry.kind,
    key:
      entry.kind === "toggle" ||
      entry.kind === "number" ||
      entry.kind === "time" ||
      entry.kind === "text" ||
      entry.kind === "radio" ||
      entry.kind === "multi-toggle" ||
      entry.kind === "calendar-toggle-list" ||
      entry.kind === "split-selection" ||
      entry.kind === "textarea" ||
      entry.kind === "list" ||
      entry.kind === "blocked-senders"
        ? entry.key
        : entry.kind === "unavailable" || entry.kind === "action"
          ? (entry.key ?? null)
          : null,
    target:
      entry.kind === "navigate"
        ? settingsPageHref(entry.target, entry.sub)
        : null,
  })),
}));
