import { useHostChat } from "@agent-native/core/client/host-chat";
import { useT } from "@agent-native/core/client/i18n";
import { CommandMenu, focusAgentChat } from "@agent-native/toolkit/app/shared";
import {
  HomeIcon,
  GearIcon,
  DashboardIcon,
  ChatBubbleIcon,
  ImageIcon,
  MagicWandIcon,
  MoonIcon,
  SunIcon,
} from "@radix-ui/react-icons";
import { useTheme } from "next-themes";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";
import { useLocation, useNavigate } from "react-router";

import { requestAskAgentBar } from "@/components/design/editor/AskAgentBar";
import { DESIGN_CHAT_STORAGE_KEY } from "@/lib/agent-chat";

import changelog from "../../CHANGELOG.md?raw";

export const DesignMenuContext = createContext<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
} | null>(null);

function useAnchorToToolbar(open: boolean, enabled: boolean) {
  useLayoutEffect(() => {
    if (!open || !enabled) return;
    const frame = document.querySelector<HTMLElement>(
      "[data-design-bottom-toolbar]",
    )?.parentElement;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    const root = document.documentElement;
    root.dataset.designQuickActions = "";
    root.style.setProperty(
      "--design-quick-actions-left",
      `${rect.left + rect.width / 2}px`,
    );
    root.style.setProperty(
      "--design-quick-actions-bottom",
      `${window.innerHeight - rect.top}px`,
    );
    root.style.setProperty("--design-quick-actions-width", `${rect.width}px`);
    return () => {
      delete root.dataset.designQuickActions;
      root.style.removeProperty("--design-quick-actions-left");
      root.style.removeProperty("--design-quick-actions-bottom");
      root.style.removeProperty("--design-quick-actions-width");
    };
  }, [open, enabled]);
}

const ASK_AGENT_FALLBACK_VALUE = "ask-agent-fallback";

export function DesignCommandMenu({
  editorCommands,
}: {
  editorCommands?: (quick: boolean) => ReactNode;
}) {
  const menu = useContext(DesignMenuContext);
  const t = useT();
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const hostChat = useHostChat() !== null;
  useAnchorToToolbar(Boolean(menu?.open), Boolean(editorCommands));
  if (!menu) return null;
  const quick = Boolean(editorCommands) && search.trim() === "";
  return (
    <CommandMenu
      {...menu}
      placeholder={t("root.searchCommands")}
      changelog={quick ? undefined : changelog}
      showAbout={!quick}
      showSettingsCommand={!quick}
      showSignOutCommand={!quick}
      changelogKey="design"
      chatStorageKey={DESIGN_CHAT_STORAGE_KEY}
      className="design-command-menu"
      showAgentFallback={false}
      onSearchChange={setSearch}
      emptyState={t("root.noCommands")}
      itemMatcher={({ query, keywords, label, value }) => {
        if (value === ASK_AGENT_FALLBACK_VALUE) return true;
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
      {quick ? (
        <CommandMenu.Group heading={t("root.quickActions")}>
          {hostChat ? null : (
            <>
              <CommandMenu.Item
                keywords={[
                  t("designEditor.imageBar.tool"),
                  "image",
                  "generate",
                ]}
                onSelect={() => requestAskAgentBar("image")}
              >
                <ImageIcon aria-hidden="true" />
                {t("designEditor.imageBar.tool")}
              </CommandMenu.Item>
              <CommandMenu.Item
                keywords={[t("root.openAgent"), "ask ai", "chat"]}
                onSelect={() => requestAskAgentBar("ask")}
              >
                <MagicWandIcon aria-hidden="true" />
                {t("designEditor.askAgent")}
                <CommandMenu.Shortcut>/</CommandMenu.Shortcut>
              </CommandMenu.Item>
            </>
          )}
          {menu.open && editorCommands?.(true)}
        </CommandMenu.Group>
      ) : (
        <>
          {menu.open && editorCommands?.(false)}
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
            {hostChat ? null : (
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
            )}
            <CommandMenu.Item onSelect={() => void navigate("/settings/agent")}>
              <GearIcon aria-hidden="true" />
              {t("settings.openAgentSettings")}
            </CommandMenu.Item>
          </CommandMenu.Group>
          <CommandMenu.Group heading={t("root.commandAppearance")}>
            <CommandMenu.Item
              onSelect={() => setTheme(dark ? "light" : "dark")}
              keywords={[
                t("root.toggleTheme"),
                "theme",
                "dark",
                "light",
                "mode",
              ]}
            >
              {dark ? (
                <SunIcon aria-hidden="true" />
              ) : (
                <MoonIcon aria-hidden="true" />
              )}
              {t("root.toggleTheme")}
            </CommandMenu.Item>
          </CommandMenu.Group>
          {editorCommands && search.trim() && !hostChat ? (
            <CommandMenu.Item
              value={ASK_AGENT_FALLBACK_VALUE}
              onSelect={() => requestAskAgentBar("ask", search.trim())}
            >
              <MagicWandIcon aria-hidden="true" />
              <span className="min-w-0 truncate">
                {t("designEditor.askAgent")}{" "}
                <span className="text-fg-muted">“{search.trim()}”</span>
              </span>
            </CommandMenu.Item>
          ) : null}
        </>
      )}
    </CommandMenu>
  );
}
