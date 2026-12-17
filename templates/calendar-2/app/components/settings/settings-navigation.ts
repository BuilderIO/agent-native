import type {
  SettingsPageContext,
  SettingsPageDefinition,
} from "@agent-native/toolkit/app/settings/shell";
import {
  IconAlertTriangle,
  IconBell,
  IconDeviceDesktop,
  IconPlus,
  IconSettings,
  IconUser,
  IconVideo,
} from "@tabler/icons-react";

export type CalendarSettingsAppPageDefinition = Omit<
  SettingsPageDefinition,
  "group"
>;

export type CalendarSettingsAccountAccessRecovery =
  | "reconnect"
  | "grant"
  | { kind: "reconnect" | "grant" }
  | { kind: "restricted"; message: string };

export type CalendarSettingsNavigationItem =
  | {
      id: string;
      type: "page";
      pageId: string;
      sub?: string;
      label?: string;
      icon?: SettingsPageDefinition["icon"];
      accessRecovery?: CalendarSettingsAccountAccessRecovery;
      status?: { icon: SettingsPageDefinition["icon"]; label: string };
    }
  | {
      id: string;
      type: "action";
      label: string;
      onSelect: (context?: SettingsPageContext) => void;
      icon?: SettingsPageDefinition["icon"];
    };

export type CalendarSettingsNavigationSection = {
  id: string;
  label: string;
  items: readonly CalendarSettingsNavigationItem[];
};

type SettingsNavigationEntry = {
  id: string;
  label: string;
  icon?: SettingsPageDefinition["icon"];
  accessRecovery?: CalendarSettingsAccountAccessRecovery;
};

type SettingsNavigationPageIds = {
  general: string;
  menuBar: string;
  profile: string;
  notifications: string;
  conferencing: string;
  accounts: string;
  account: string;
  workspace: string;
};

export type CalendarSettingsNavigationOptions = {
  menuBarAvailable?: boolean;
  calendarAccounts?: SettingsNavigationEntry[];
  workspaces?: SettingsNavigationEntry[];
  onAddCalendarAccount?: () => void;
  onAddWorkspace?: () => void;
};

export type CalendarSettingsNavigationLabels = {
  account: string;
  calendarAccounts: string;
  manageCalendarAccounts?: string;
  addCalendarAccount: string;
  workspaces: string;
  addWorkspace: string;
  accountNeedsReconnect?: string;
  accountNeedsGrant?: string;
};

export function buildCalendarSettingsAppPages(
  pages: readonly SettingsPageDefinition[],
  menuBarPageId: string,
  menuBarAvailable: boolean,
): CalendarSettingsAppPageDefinition[] {
  return pages
    .filter((page) => menuBarAvailable || page.id !== menuBarPageId)
    .map((definition) => {
      const { group, ...page } = definition;
      if (group !== "app") {
        throw new Error(
          "Calendar settings pages must belong to the app group.",
        );
      }
      return page;
    });
}

export function buildCalendarSettingsNavigationSections(
  options: CalendarSettingsNavigationOptions,
  pageIds: SettingsNavigationPageIds,
  labels: CalendarSettingsNavigationLabels,
): CalendarSettingsNavigationSection[] {
  const accountItems: CalendarSettingsNavigationItem[] = [
    {
      id: "general",
      type: "page",
      pageId: pageIds.general,
      icon: IconSettings,
    },
    {
      id: "profile",
      type: "page",
      pageId: pageIds.profile,
      icon: IconUser,
    },
    {
      id: "notifications",
      type: "page",
      pageId: pageIds.notifications,
      icon: IconBell,
    },
    {
      id: "conferencing",
      type: "page",
      pageId: pageIds.conferencing,
      icon: IconVideo,
    },
  ];
  if (options.menuBarAvailable) {
    accountItems.splice(3, 0, {
      id: "menu-bar",
      type: "page",
      pageId: pageIds.menuBar,
      icon: IconDeviceDesktop,
    });
  }

  const sections: CalendarSettingsNavigationSection[] = [
    { id: "account", label: labels.account, items: accountItems },
  ];
  const calendarAccountItems: CalendarSettingsNavigationItem[] = (
    options.calendarAccounts ?? []
  ).map((account) => ({
    id: `calendar-account-${account.id}`,
    type: "page" as const,
    pageId: pageIds.account,
    sub: account.id,
    label: account.label,
    icon: account.icon ?? IconUser,
    ...(account.accessRecovery
      ? {
          accessRecovery: account.accessRecovery,
          ...accountStatus(account.accessRecovery, labels),
        }
      : {}),
  }));
  if (options.onAddCalendarAccount) {
    if (calendarAccountItems.length === 0) {
      calendarAccountItems.push({
        id: "manage-calendar-accounts",
        type: "page",
        pageId: pageIds.accounts,
        label: labels.manageCalendarAccounts ?? labels.calendarAccounts,
        icon: IconUser,
      });
    }
    calendarAccountItems.push({
      id: "add-calendar-account",
      type: "action",
      label: labels.addCalendarAccount,
      onSelect: options.onAddCalendarAccount,
      icon: IconPlus,
    });
  }
  if (calendarAccountItems.length > 0) {
    sections.push({
      id: "calendar-accounts",
      label: labels.calendarAccounts,
      items: calendarAccountItems,
    });
  }

  const workspaceItems: CalendarSettingsNavigationItem[] = (
    options.workspaces ?? []
  ).map((workspace) => ({
    id: `workspace-${workspace.id}`,
    type: "page",
    pageId: pageIds.workspace,
    sub: workspace.id,
    label: workspace.label,
    icon: IconUser,
  }));
  if (options.onAddWorkspace) {
    workspaceItems.push({
      id: "add-workspace",
      type: "action",
      label: labels.addWorkspace,
      onSelect: options.onAddWorkspace,
      icon: IconPlus,
    });
  }
  if (workspaceItems.length > 0) {
    sections.push({
      id: "workspaces",
      label: labels.workspaces,
      items: workspaceItems,
    });
  }

  return sections;
}

function accountStatus(
  accessRecovery: CalendarSettingsAccountAccessRecovery,
  labels: CalendarSettingsNavigationLabels,
) {
  const normalized =
    typeof accessRecovery === "string"
      ? { kind: accessRecovery }
      : accessRecovery;
  const label =
    normalized.kind === "restricted"
      ? normalized.message
      : normalized.kind === "reconnect"
        ? labels.accountNeedsReconnect
        : labels.accountNeedsGrant;
  return label ? { status: { icon: IconAlertTriangle, label } } : {};
}
