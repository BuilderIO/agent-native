import {
  CHAT_FIRST_MODE_CHANGED_EVENT,
  readChatFirstModeState,
  writeChatFirstMode,
} from "@agent-native/core/client/agent-chat";
import {
  useFeatureFlag,
  useFeatureFlagState,
} from "@agent-native/core/client/feature-flags";
import { useT } from "@agent-native/core/client/i18n";
import { SETTINGS_REDESIGN_FLAG } from "@agent-native/core/feature-flags/registry";
import { ChangelogSettingsCard } from "@agent-native/toolkit/app/changelog";
import {
  OrgAppsPage,
  OrgMembersPage,
  TeamPage,
} from "@agent-native/toolkit/app/org";
import {
  AccountSettingsCard,
  CORE_SETTINGS_PAGES,
  registerSettingsPages,
  SettingsGroup,
  SettingsRow,
  SettingsTabsPage,
  useAgentSettingsTabs,
  type SettingsSearchEntry,
} from "@agent-native/toolkit/app/settings";
import { LanguagePicker } from "@agent-native/toolkit/app/shared";
import { IconShield } from "@tabler/icons-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";

import { GoogleBrokerSettingsGroup } from "../../components/google-broker-settings-group.js";
import { HostedAppsSettingsGroup } from "../../components/hosted-apps-settings-group";
import { Button } from "../../components/ui/button";
import { Switch } from "../../components/ui/switch";
import {
  useChatHistoryIncludesExternal,
  writeChatHistoryIncludesExternal,
} from "../../lib/chat-history-source.js";
import { dispatchAccessDescriptor } from "../../shared/app-roles.js";
import { DISPATCH_CONNECT_APPS_FLAG } from "../../shared/feature-flags.js";

const coreMembersPage = CORE_SETTINGS_PAGES.find(
  (page) => page.id === "members",
);
if (!coreMembersPage) {
  throw new Error("Core Settings has no members page for Dispatch app roles");
}

const coreAppsPage = CORE_SETTINGS_PAGES.find((page) => page.id === "apps");
if (!coreAppsPage) {
  throw new Error("Core Settings has no apps page for Dispatch hosted apps");
}

function DispatchMembersSettingsPage() {
  return <OrgMembersPage appRoles={dispatchAccessDescriptor} />;
}

function DispatchAppsSettingsPage() {
  return <OrgAppsPage extraGroups={<HostedAppsSettingsGroup />} />;
}

// The redesigned Settings shows Members and Apps from core; Dispatch's
// replace them so the app-role column and the hosted apps group stay.
registerSettingsPages([
  { ...coreMembersPage, component: DispatchMembersSettingsPage },
  {
    ...coreAppsPage,
    component: DispatchAppsSettingsPage,
    searchEntries: [
      ...(coreAppsPage.searchEntries ?? []),
      {
        id: "hosted-apps",
        labelKey: "dispatch.pages.showHostedApps",
        keywords:
          "agent-native.com hosted apps built-in agent-native mail calendar hide",
        anchor: "show-hosted-apps",
      },
    ],
  },
]);

export function meta() {
  return [{ title: "Settings - Dispatch" }];
}

export interface DispatchSettingsPageProps {
  /** Raw CHANGELOG.md behind What's new. */
  changelog: string;
}

/** The template route supplies the app's own changelog. */
export function DispatchSettingsPage({ changelog }: DispatchSettingsPageProps) {
  const t = useT();
  const connectAppsEnabled = useFeatureFlag(DISPATCH_CONNECT_APPS_FLAG.key);
  // Core Preferences owns the interface language in the redesigned Settings,
  // whose Dispatch General page shows `generalGroups` instead of `general`.
  const redesign = useFeatureFlagState(SETTINGS_REDESIGN_FLAG.key).enabled;
  const agentSettingsTabs = useAgentSettingsTabs({
    usageAppId: "dispatch",
    usageViewAllHref: "/admin/metrics",
    organizationContent: (
      <div className="mx-auto w-full max-w-3xl">
        <TeamPage
          showTitle={false}
          appRoles={dispatchAccessDescriptor}
          createOrgDescription="Set up a team to share dispatch destinations and approvals with your colleagues."
        />
      </div>
    ),
  });
  const settingsTabs = [
    ...agentSettingsTabs,
    {
      id: "admin",
      label: t("dispatch.nav.admin", { defaultValue: "Admin" }),
      icon: IconShield,
      group: "Admin",
      href: "/admin",
      content: null,
    },
  ];
  const includeExternalChats = useChatHistoryIncludesExternal();
  const [chatFirstModeState] = useState(() => readChatFirstModeState());
  const [chatFirstMode, setChatFirstMode] = useState(
    () => chatFirstModeState.enabled,
  );
  const [chatFirstStorageNotice, setChatFirstStorageNotice] = useState<
    string | null
  >(
    chatFirstModeState.availability === "unavailable"
      ? t("settings.chatFirstStorageUnavailable")
      : null,
  );

  function updateChatFirstMode(enabled: boolean) {
    const result = writeChatFirstMode(enabled);
    if (!result.ok) {
      setChatFirstStorageNotice(t("settings.chatFirstStorageBlocked"));
      return;
    }
    setChatFirstStorageNotice(null);
    setChatFirstMode(enabled);
    window.dispatchEvent(
      new CustomEvent(CHAT_FIRST_MODE_CHANGED_EVENT, {
        detail: { enabled },
      }),
    );
  }

  const generalSearchEntries = useMemo<SettingsSearchEntry[]>(
    () => [
      ...(redesign
        ? []
        : [
            {
              id: "dispatch-language",
              label: t("settings.languageTitle"),
              keywords: "language locale translation i18n",
              hash: "language",
            },
          ]),
      {
        id: "dispatch-workspace",
        label: redesign
          ? t("settings.resourcesTitle")
          : t("settings.workspaceTitle"),
        keywords: "workspace resources integrations vault destinations",
        hash: "workspace-resources",
      },
      {
        id: "dispatch-chat-first",
        label: t("settings.chatFirstTitle"),
        keywords: "chat first codex t3 apps pane navigation",
        hash: "chat-first",
      },
      {
        id: "dispatch-external-chats",
        label: t("mvpShell.externalChatsTitle"),
        keywords: "slack telegram channels external chats sidebar history",
        hash: "external-chats",
      },
    ],
    [redesign, t],
  );

  const chatFirstSwitch = (
    <Switch
      aria-label={t("settings.chatFirstAriaLabel")}
      checked={chatFirstMode}
      onCheckedChange={updateChatFirstMode}
    />
  );
  const chatFirstStorageAlert = chatFirstStorageNotice ? (
    <p className="text-sm text-destructive" role="alert">
      {chatFirstStorageNotice}
    </p>
  ) : null;
  const externalChatsRow = (
    <SettingsRow
      id="external-chats"
      label={t("mvpShell.externalChatsTitle")}
      description={t("mvpShell.externalChatsDescription")}
      control={
        <Switch
          aria-label={t("mvpShell.externalChatsTitle")}
          checked={includeExternalChats}
          onCheckedChange={writeChatHistoryIncludesExternal}
        />
      }
    />
  );
  const connectAppsRow = connectAppsEnabled ? (
    <SettingsRow
      id="connect-apps"
      label={t("settings.connectApps")}
      description={t("settings.connectAppsDescription")}
      control={
        <Button variant="outline" asChild>
          <Link to="/connect">{t("settings.openConnectApps")}</Link>
        </Button>
      }
    />
  ) : null;
  const resourceSettingsButton = (
    <Button variant="outline" asChild>
      <Link to="/workspace">{t("settings.openResourceSettings")}</Link>
    </Button>
  );

  return (
    <SettingsTabsPage
      account={<AccountSettingsCard />}
      extraTabs={settingsTabs}
      generalSearchEntries={generalSearchEntries}
      general={
        <div className="mx-auto w-full max-w-2xl space-y-6">
          <p className="text-sm leading-6 text-muted-foreground">
            {t("settings.description")}
          </p>

          <SettingsGroup>
            <SettingsRow
              id="language"
              label={t("settings.languageTitle")}
              description={t("settings.languageDescription")}
              control={
                <div className="w-56">
                  <LanguagePicker label={t("settings.languageLabel")} />
                </div>
              }
            />
            <SettingsRow
              id="workspace-resources"
              label={t("settings.workspaceTitle")}
              description={t("settings.workspaceDescription")}
              control={resourceSettingsButton}
            />
            {connectAppsRow}
          </SettingsGroup>

          <SettingsGroup id="chat-first">
            <SettingsRow
              label={t("settings.chatFirstTitle")}
              description={t("settings.chatFirstDescription")}
              control={chatFirstSwitch}
            >
              <p className="text-sm leading-6 text-muted-foreground">
                {t("settings.chatFirstSessionWatchDescription")}
              </p>
              {chatFirstStorageAlert}
            </SettingsRow>
            {externalChatsRow}
          </SettingsGroup>
          <GoogleBrokerSettingsGroup />
        </div>
      }
      generalGroups={
        <>
          <SettingsGroup id="workspace" title={t("settings.workspaceTitle")}>
            <SettingsRow
              id="chat-first"
              label={t("settings.chatFirstTitle")}
              description={t("settings.chatFirstDescription")}
              control={chatFirstSwitch}
            >
              {chatFirstStorageAlert}
            </SettingsRow>
            {externalChatsRow}
            <SettingsRow
              id="workspace-resources"
              label={t("settings.resourcesTitle")}
              description={t("settings.workspaceDescription")}
              control={resourceSettingsButton}
            />
            {connectAppsRow}
          </SettingsGroup>
          <GoogleBrokerSettingsGroup />
        </>
      }
      whatsNew={
        <div className="mx-auto w-full max-w-2xl">
          <ChangelogSettingsCard markdown={changelog} />
        </div>
      }
      whatsNewMarkdown={changelog}
    />
  );
}
