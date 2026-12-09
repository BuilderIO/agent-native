import { useT } from "@agent-native/core/client/i18n";
import { CommandMenu, focusAgentChat } from "@agent-native/toolkit/app/shared";
import {
  HomeIcon,
  GearIcon,
  DashboardIcon,
  ChatBubbleIcon,
  MoonIcon,
  SunIcon,
} from "@radix-ui/react-icons";
import { useTheme } from "next-themes";
import { createContext, useContext, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";

import { DESIGN_CHAT_STORAGE_KEY } from "@/lib/agent-chat";

import changelog from "../../CHANGELOG.md?raw";

export const DesignMenuContext = createContext<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
} | null>(null);

export function DesignCommandMenu({
  editorCommands,
}: {
  editorCommands?: () => ReactNode;
}) {
  const menu = useContext(DesignMenuContext);
  const t = useT();
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const { pathname } = useLocation();
  const navigate = useNavigate();
  if (!menu) return null;
  return (
    <CommandMenu
      {...menu}
      placeholder={t("root.searchCommands")}
      changelog={changelog}
      changelogKey="design"
      chatStorageKey={DESIGN_CHAT_STORAGE_KEY}
      className="design-command-menu"
      showAgentFallback={false}
      emptyState={t("root.noCommands")}
      itemMatcher={({ query, keywords, label, value }) => {
        const terms = [value, ...keywords, ...(keywords.length ? [] : [label])]
          .join(" ")
          .toLocaleLowerCase();
        return query
          .trim()
          .toLocaleLowerCase()
          .split(/\s+/)
          .every((word) => terms.includes(word));
      }}
    >
      {menu.open && editorCommands?.()}
      <CommandMenu.Group heading={t("root.commandActions")}>
        {editorCommands || pathname.startsWith("/templates") ? (
          <CommandMenu.Item onSelect={() => void navigate("/home")}>
            <HomeIcon aria-hidden="true" />
            {t("navigation.home")}
          </CommandMenu.Item>
        ) : null}
        {pathname === "/home" ? (
          <CommandMenu.Item onSelect={() => void navigate("/templates")}>
            <DashboardIcon aria-hidden="true" />
            {t("navigation.templates")}
          </CommandMenu.Item>
        ) : null}
        <CommandMenu.Item
          keywords={[
            t("designEditor.askAgent"),
            t("root.openAgent"),
            "ask ai",
            "chat",
          ]}
          onSelect={focusAgentChat}
        >
          <ChatBubbleIcon aria-hidden="true" />
          {t("designEditor.askAgent")}
        </CommandMenu.Item>
        <CommandMenu.Item onSelect={() => void navigate("/settings/agent")}>
          <GearIcon aria-hidden="true" />
          {t("settings.openAgentSettings")}
        </CommandMenu.Item>
      </CommandMenu.Group>
      <CommandMenu.Group heading={t("root.commandAppearance")}>
        <CommandMenu.Item
          onSelect={() => setTheme(dark ? "light" : "dark")}
          keywords={[t("root.toggleTheme"), "theme", "dark", "light", "mode"]}
        >
          {dark ? (
            <SunIcon aria-hidden="true" />
          ) : (
            <MoonIcon aria-hidden="true" />
          )}
          {t("root.toggleTheme")}
        </CommandMenu.Item>
      </CommandMenu.Group>
    </CommandMenu>
  );
}
