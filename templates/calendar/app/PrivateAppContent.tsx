import { getBrowserTabId } from "@agent-native/core/client/browser-tab-id";
import { useT } from "@agent-native/core/client/i18n";
import { useDbSync } from "@agent-native/core/client/use-db-sync";
import { useCommandMenuShortcut } from "@agent-native/toolkit/app/shared";
import { CommandMenu } from "@agent-native/toolkit/app/shared";
import { IconHierarchy2, IconMoon, IconSun } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";

import changelog from "../CHANGELOG.md?raw";

const TAB_ID = getBrowserTabId();

function DbSyncSetup() {
  const qc = useQueryClient();
  useDbSync({
    queryClient: qc,
    queryKeys: [
      "events",
      "bookings",
      "booking-links",
      "availability",
      "settings",
      "google-status",
      "env-status",
      "integration-status",
      "integration-data",
      "zoom-status",
      "apollo-status",
      "apollo-person",
      "available-slots",
      "available-days",
      "public-settings",
      "public-availability",
      "public-booking-link",
    ],
    ignoreSource: TAB_ID,
  });
  return null;
}

function ThemeToggleItem() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const t = useT();
  const isDark = mounted && resolvedTheme === "dark";
  return (
    <CommandMenu.Item
      onSelect={() => setTheme(isDark ? "light" : "dark")}
      keywords={["theme", "dark", "light", "mode"]}
    >
      {isDark ? <IconSun size={16} /> : <IconMoon size={16} />}
      {t("root.toggleTheme")}
    </CommandMenu.Item>
  );
}

function isAgentNativeDesktop(): boolean {
  return (
    typeof navigator !== "undefined" &&
    /AgentNativeDesktop/i.test(navigator.userAgent)
  );
}

export function PrivateAppContent() {
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const t = useT();
  useCommandMenuShortcut(useCallback(() => setCmdkOpen(true), []));
  return (
    <>
      <DbSyncSetup />
      <CommandMenu
        open={cmdkOpen}
        onOpenChange={setCmdkOpen}
        changelog={changelog}
        changelogKey="calendar"
      >
        <CommandMenu.Group heading={t("root.commandActions")}>
          {location.pathname === "/home" ? (
            <CommandMenu.Item onSelect={() => void navigate("/booking-links")}>
              {t("navigation.bookingLinks")}
            </CommandMenu.Item>
          ) : null}
          {location.pathname.startsWith("/booking-links") ||
          location.pathname.startsWith("/settings") ? (
            <CommandMenu.Item onSelect={() => void navigate("/home")}>
              {t("navigation.calendar")}
            </CommandMenu.Item>
          ) : null}
          <CommandMenu.Item
            onSelect={() => void navigate("/settings/agent")}
            keywords={[
              "agent",
              "context",
              "files",
              "connections",
              "jobs",
              "access",
            ]}
          >
            <IconHierarchy2 size={16} />
            {t("settings.openAgentSettings")}
          </CommandMenu.Item>
        </CommandMenu.Group>
        <CommandMenu.Group heading={t("root.commandAppearance")}>
          <ThemeToggleItem />
        </CommandMenu.Group>
      </CommandMenu>
      <Outlet />
    </>
  );
}
