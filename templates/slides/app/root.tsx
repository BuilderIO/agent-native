import { configureTracking } from "@agent-native/core/client/analytics";
import { appPath } from "@agent-native/core/client/api-path";
import { createAgentNativeQueryClient } from "@agent-native/core/client/create-query-client";
import {
  enterStyleEditing as coreEnterStyleEditing,
  enterTextEditing as coreEnterTextEditing,
  exitSelectionMode as coreExitSelectionMode,
  getEmbedAuthToken,
  isEmbedAuthActive,
} from "@agent-native/core/client/host";
import {
  AgentNativeI18nProvider,
  getLocaleInitScript,
  useT,
  type LocaleCode,
} from "@agent-native/core/client/i18n";
import { getThemeInitScript } from "@agent-native/core/client/theme";
import { useDbSync } from "@agent-native/core/client/use-db-sync";
import { useSession } from "@agent-native/core/client/use-session";
import {
  createHomeSuggestionOrder,
  createHomeSuggestionRandom,
  HomeSuggestionSeedProvider,
  pickHomeSuggestions,
  readHomeSuggestionRole,
  TemplateLibraryGrid,
  useHomeSuggestionSeedForHome,
} from "@agent-native/toolkit/app-shell";
import { PromptComposer } from "@agent-native/toolkit/app/chat/composer/index";
import { useStartupInteractionBlocked } from "@agent-native/toolkit/app/onboarding";
import { AppProviders } from "@agent-native/toolkit/app/providers";
import {
  AppShellSkeleton,
  type AppShellFirstPaintHome,
} from "@agent-native/toolkit/app/shared";
import { useCommandMenuShortcut } from "@agent-native/toolkit/app/shared";
import { CommandMenu } from "@agent-native/toolkit/app/shared";
import {
  IconArrowRight,
  IconComponents,
  IconHierarchy2,
  IconLayoutGrid,
  IconSun,
  IconMoon,
  IconTemplate,
} from "@tabler/icons-react";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Links,
  Meta,
  Link,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
  useNavigate,
} from "react-router";
import type { LinksFunction } from "react-router";

import {
  getEditorCommands,
  type EditorCommandGroup,
} from "@/components/editor/editor-command-model";
import {
  SlidesHomeLibrary,
  type SlidesHomeLibraryTab,
} from "@/components/home/SlidesHomeLibrary";
import { SlidesRecentSkeleton } from "@/components/home/SlidesRecentSkeleton";
import { Layout as AppLayout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { AppToolkitProvider } from "@/components/ui/toolkit-provider";
import { DeckProvider, deckIdFromPathname } from "@/context/DeckContext";
import { useNavigationState } from "@/hooks/use-navigation-state";
import { TAB_ID } from "@/lib/tab-id";
import "@/lib/register-chat-renderers";
import "@/lib/register-google-font-catalog";

import changelog from "../CHANGELOG.md?raw";
import {
  BUILDER_SIGNUP_EXPERIMENT_ID,
  BUILDER_SIGNUP_HOSTED_HOSTS,
} from "../shared/builder-signup.js";
import {
  SLIDES_NEW_DECK_DRAFT_SCOPE,
  slidesHomeSuggestionPools,
  trackSlidesHomeSuggestionClick,
} from "./home-suggestions";
import { i18nCatalog } from "./i18n";
import slidesEnglish from "./i18n/en-US";

import stylesheet from "./global.css?url";

const loadFirstPaintSuggestionMessages = (locale: string) =>
  i18nCatalog.loadMessages(locale as LocaleCode);

configureTracking({
  getDefaultProps: (_name, properties) => ({
    ...properties,
    app: "agent-native-slides",
    app_name: "slides",
    template_name: "slides",
  }),
});

const BARE_ROUTES = new Set(["/slide"]);
const BARE_PREFIXES = ["/share/", "/p/"];
function slidesFirstPaintSuggestions(
  seed: number,
  order: readonly number[],
  role: string,
) {
  return pickHomeSuggestions(
    slidesHomeSuggestionPools,
    role,
    createHomeSuggestionRandom(seed),
    order,
  ).map(({ id, key, label }) => {
    const [, , roleKey, labelKey] = label.split(".");
    const [, , , promptKey] = key.split(".");
    const roleLabels = slidesEnglish.home.suggestionLabels as Record<
      string,
      Record<string, string>
    >;
    const rolePrompts = slidesEnglish.home.suggestionPrompts as Record<
      string,
      Record<string, string>
    >;
    const shortLabel =
      roleKey && labelKey ? roleLabels[roleKey]?.[labelKey] : undefined;
    const prompt =
      roleKey && promptKey ? rolePrompts[roleKey]?.[promptKey] : undefined;
    if (!shortLabel || !prompt)
      throw new Error(`Missing Slides home suggestion copy: ${label}`);
    return {
      id,
      label: shortLabel,
      prompt,
      labelMessageKey: label,
      messageKey: key,
    };
  });
}

function SlidesFirstPaintLibrary({
  messages,
}: {
  messages: typeof slidesEnglish;
}) {
  const [value, setValue] = useState<SlidesHomeLibraryTab>("templates");
  return (
    <SlidesHomeLibrary
      value={value}
      onValueChange={setValue}
      labels={{
        templates: messages.templatesPage.title,
        recent: messages.home.recent,
      }}
      browseAll={
        <Button
          variant="ghost"
          size="sm"
          className="min-w-[111px] justify-center"
          asChild
        >
          <Link to="/templates">
            {messages.templatesPage.browseAll}
            <IconArrowRight />
          </Link>
        </Button>
      }
      templates={
        <TemplateLibraryGrid
          items={[]}
          renderPreview={() => null}
          loading
          onSelect={() => {}}
          labels={{
            loading: messages.templatesPage.loading,
            empty: messages.templatesPage.empty,
            retry: messages.home.retry,
          }}
        />
      }
      recent={<SlidesRecentSkeleton />}
    />
  );
}

function slidesFirstPaintCopy(messages: typeof slidesEnglish) {
  return {
    appName: messages.navigation.brand,
    pageTitle: messages.header.decks,
    promptTitle: messages.home.firstDeckPromptTitle,
    promptPlaceholder: messages.home.newDeckPlaceholder,
    suggestedPromptsLabel: messages.home.suggestedPrompts,
    sidebarItems: [
      {
        label: messages.header.decks,
        to: "/home",
        icon: IconLayoutGrid,
      },
      {
        label: messages.templatesPage.title,
        to: "/templates",
        icon: IconTemplate,
      },
      {
        label: messages.navigation.designSystems,
        to: "/design-systems",
        icon: IconComponents,
      },
    ],
    templatesLabel: messages.home.decksTitle,
    recentLabel: messages.home.recent,
    browseAllLabel: messages.home.showAllDecks,
    library: <SlidesFirstPaintLibrary messages={messages} />,
  };
}

const slidesFirstPaintHome: Omit<AppShellFirstPaintHome, "suggestions"> = {
  appId: "slides",
  ...slidesFirstPaintCopy(slidesEnglish),
  headerHeight: 56,
  localizeMessages: (messages) =>
    slidesFirstPaintCopy(messages as typeof slidesEnglish),
  suggestionRole: "general",
  // Attachments enter through the hydrated composer with Slides' storage policy.
  renderComposer: (props) => (
    <div data-agentkit-composer-size="large">
      <PromptComposer
        {...props}
        attachmentsEnabled={false}
        inlineTextAttachments={false}
        className="slides-home-prompt-composer-area"
        layoutVariant="hero"
        modelStatusChecksEnabled
        requireAgentEngine
        showMissingApiKeySetup={false}
        showModelSelector
        voiceChatEnabled={false}
        voiceEnabled
      />
    </div>
  ),
};

export function isBareContentPath(pathname: string): boolean {
  const normalizedPath = pathname.replace(/\/+$/, "");
  return (
    BARE_ROUTES.has(normalizedPath) ||
    BARE_PREFIXES.some((p) => pathname.startsWith(p)) ||
    normalizedPath.endsWith("/present")
  );
}

export function isDeckEditorPath(pathname: string): boolean {
  const normalizedPath = pathname.replace(/\/+$/, "");
  return pathname.startsWith("/deck/") && !normalizedPath.endsWith("/present");
}

export function isDeckHomePath(pathname: string): boolean {
  return pathname.replace(/\/+$/, "") === "/home";
}

export function computeSessionBypass(pathname: string): boolean {
  return (
    isBareContentPath(pathname) ||
    (isDeckEditorPath(pathname) && Boolean(getEmbedAuthToken()))
  );
}

function isPrivateDeckEditorPath(pathname: string): boolean {
  return isDeckEditorPath(pathname) && !isBareContentPath(pathname);
}

export const links: LinksFunction = () => [
  { rel: "stylesheet", href: stylesheet },
];

const DECK_KEY = 3;

let weEnteredSelectionMode = false;

export function enterSelectionMode(
  type: "agentNative.enterStyleEditing" | "agentNative.enterTextEditing",
  data: { selector: string },
) {
  weEnteredSelectionMode = true;
  if (type === "agentNative.enterStyleEditing") {
    coreEnterStyleEditing(data.selector);
  } else {
    coreEnterTextEditing(data.selector);
  }
}

export function exitSelectionMode() {
  weEnteredSelectionMode = false;
  coreExitSelectionMode();
}

function useExitSelectionOnOutsideClick() {
  useEffect(() => {
    const handler = (e: PointerEvent) => {
      if (!weEnteredSelectionMode) return;
      const target = e.target as HTMLElement;
      if (
        target.closest(".slide-content") ||
        target.closest(".slide-image-clickable") ||
        target.closest("[data-slide-context-toolbar]") ||
        target.closest(
          '[role="dialog"], [role="menu"], [role="listbox"], [data-radix-popper-content-wrapper], [data-radix-menu-content]',
        )
      ) {
        return;
      }
      exitSelectionMode();
    };
    window.addEventListener("pointerdown", handler, { capture: true });
    return () =>
      window.removeEventListener("pointerdown", handler, { capture: true });
  }, []);
}

const THEME_INIT_SCRIPT_SELECTOR = "script[data-agent-native-theme-init]";
const LOCALE_INIT_SCRIPT_SELECTOR = "script[data-agent-native-locale-init]";

function getHydrationStableThemeInitScript() {
  if (typeof document !== "undefined") {
    const existing = document.querySelector<HTMLScriptElement>(
      THEME_INIT_SCRIPT_SELECTOR,
    );
    if (existing?.innerHTML) return existing.innerHTML;
  }
  return getThemeInitScript("dark", true);
}

function getHydrationStableLocaleInitScript() {
  if (typeof document !== "undefined") {
    const existing = document.querySelector<HTMLScriptElement>(
      LOCALE_INIT_SCRIPT_SELECTOR,
    );
    if (existing?.innerHTML) return existing.innerHTML;
  }
  return getLocaleInitScript();
}

const THEME_INIT_SCRIPT = getHydrationStableThemeInitScript();
const LOCALE_INIT_SCRIPT = getHydrationStableLocaleInitScript();

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-US" dir="ltr" data-locale="en-US" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"
        />
        <script
          data-agent-native-theme-init
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
        <script
          data-agent-native-locale-init
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: LOCALE_INIT_SCRIPT }}
        />
        <link rel="icon" type="image/svg+xml" href={appPath("/favicon.svg")} />
        <meta name="theme-color" content="#EC4899" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <meta name="apple-mobile-web-app-title" content="Slides" />
        <link rel="apple-touch-icon" href={appPath("/icon-180.svg")} />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

function AppContent() {
  useExitSelectionOnOutsideClick();
  useNavigationState();
  const location = useLocation();
  const qc = useQueryClient();
  useDbSync({
    queryClient: qc,
    queryKeys: [
      "action",
      "app-state",
      "navigate-command",
      "show-questions",
      "env-status",
    ],
    ignoreSource: TAB_ID,
    // guard:allow-realtime-opt-in — Home must show decks that collaborators or API calls add without a user action
    realtime: isDeckHomePath(location.pathname)
      ? {
          reason: "collaborators and API calls can add or change decks on Home",
        }
      : isPrivateDeckEditorPath(location.pathname)
        ? { reason: "other collaborators can edit this deck while it is open" }
        : undefined,
    pauseWhenHidden: true,
  });
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const startupInteractionBlocked = useStartupInteractionBlocked();
  useEffect(() => {
    if (startupInteractionBlocked) setCmdkOpen(false);
  }, [startupInteractionBlocked]);
  const t = useT();
  const navigate = useNavigate();
  const handleCommandMenuShortcut = useCallback(() => {
    if (!startupInteractionBlocked) setCmdkOpen(true);
  }, [startupInteractionBlocked]);
  const shouldHandleContentEditableCommandMenuShortcut = useCallback(
    (event: KeyboardEvent) =>
      location.pathname !== "/home" &&
      !(
        event.target instanceof Element &&
        event.target.closest('[data-editing-block="true"]')
      ),
    [location.pathname],
  );
  useCommandMenuShortcut(handleCommandMenuShortcut, {
    allowContentEditable: true,
    shouldHandleContentEditable: shouldHandleContentEditableCommandMenuShortcut,
  });
  const isDeckEditor = isDeckEditorPath(location.pathname);
  const editorCommands = getEditorCommands();
  const editorCommandGroups: Array<{
    id: EditorCommandGroup;
    heading: string;
  }> = [
    { id: "media", heading: t("editorToolbar.media") },
    { id: "slideTools", heading: t("editorToolbar.slideTools") },
    { id: "comments", heading: t("editorToolbar.comments") },
    { id: "deck", heading: t("editorExport.exportAndDuplicate") },
    { id: "other", heading: t("editorToolbar.more") },
  ];

  const isBare = isBareContentPath(location.pathname);

  const content = isBare ? (
    <DeckProvider key={DECK_KEY} realtimeEnabled={false}>
      <Outlet />
    </DeckProvider>
  ) : (
    <>
      <CommandMenu
        open={cmdkOpen && !startupInteractionBlocked}
        onOpenChange={(open) => {
          if (!open || !startupInteractionBlocked) setCmdkOpen(open);
        }}
        changelog={changelog}
        changelogKey="slides"
        chatStorageKey="slides"
      >
        <CommandMenu.Group heading={t("root.commandPresentations")}>
          {location.pathname !== "/templates" ? (
            <CommandMenu.Item onSelect={() => navigate("/templates")}>
              {t("templatesPage.title")}
            </CommandMenu.Item>
          ) : (
            <CommandMenu.Item onSelect={() => navigate("/home")}>
              {t("navigation.decks")}
            </CommandMenu.Item>
          )}
          {isDeckEditor ? (
            <CommandMenu.Item onSelect={() => navigate("/home")}>
              {t("navigation.decks")}
            </CommandMenu.Item>
          ) : null}
          {location.pathname === "/home" ? (
            <CommandMenu.Item onSelect={() => navigate("/design-systems")}>
              {t("navigation.designSystems")}
            </CommandMenu.Item>
          ) : null}
          {location.pathname.startsWith("/design-systems") ? (
            <CommandMenu.Item onSelect={() => navigate("/home")}>
              {t("navigation.decks")}
            </CommandMenu.Item>
          ) : null}
          <CommandMenu.Item
            onSelect={() => navigate("/settings/agent")}
            keywords={["agent", "context", "connections", "jobs", "access"]}
          >
            <IconHierarchy2 size={16} />
            {t("settings.openAgentSettings")}
          </CommandMenu.Item>
        </CommandMenu.Group>
        {editorCommandGroups.map((group) => {
          const commands = editorCommands.filter(
            (command) => command.group === group.id,
          );
          if (commands.length === 0) return null;
          return (
            <CommandMenu.Group key={group.id} heading={group.heading}>
              {commands.map((command) => {
                const Icon = command.icon;
                return (
                  <CommandMenu.Item
                    key={command.id}
                    onSelect={command.run}
                    keywords={command.keywords}
                    className={
                      command.active
                        ? "bg-accent text-accent-foreground"
                        : undefined
                    }
                  >
                    {Icon ? <Icon size={16} /> : null}
                    {command.label}
                  </CommandMenu.Item>
                );
              })}
            </CommandMenu.Group>
          );
        })}
        <CommandMenu.Group heading={t("root.commandAppearance")}>
          <CommandMenu.Item
            onSelect={() => setTheme(isDark ? "light" : "dark")}
            keywords={["theme", "dark", "light", "mode"]}
          >
            {isDark ? <IconSun size={16} /> : <IconMoon size={16} />}
            {t("root.toggleTheme")}
          </CommandMenu.Item>
        </CommandMenu.Group>
      </CommandMenu>
      <DeckProvider
        key={DECK_KEY}
        realtimeEnabled={isDeckEditor || isDeckHomePath(location.pathname)}
        openDeckId={deckIdFromPathname(location.pathname)}
      >
        <AppLayout>
          <Outlet />
        </AppLayout>
      </DeckProvider>
    </>
  );

  return content;
}

export default function Root() {
  const [queryClient] = useState(() => createAgentNativeQueryClient());
  const location = useLocation();
  const homeSuggestionSeed = useHomeSuggestionSeedForHome(
    location.pathname === "/" || location.pathname === "/home",
    "slides",
  );
  const { session } = useSession();
  const homeSuggestionRoleScope =
    session?.authUserId || session?.userId
      ? JSON.stringify([
          session.authUserId ?? session.userId,
          session.orgId ?? "",
        ])
      : null;
  const homeSuggestionRole = useMemo(
    () => readHomeSuggestionRole("slides", homeSuggestionRoleScope),
    [homeSuggestionRoleScope, location.pathname],
  );
  const homeSuggestionOrder = useMemo(() => {
    const pool = slidesHomeSuggestionPools[homeSuggestionRole];
    return createHomeSuggestionOrder(
      pool.length,
      createHomeSuggestionRandom(homeSuggestionSeed),
    );
  }, [homeSuggestionRole, homeSuggestionSeed]);
  const sessionBypass = computeSessionBypass(location.pathname);
  const firstPaintSuggestions = useMemo(
    () =>
      slidesFirstPaintSuggestions(
        homeSuggestionSeed,
        homeSuggestionOrder,
        homeSuggestionRole,
      ),
    [homeSuggestionOrder, homeSuggestionRole, homeSuggestionSeed],
  );
  const firstPaintHome =
    location.pathname === "/" || location.pathname === "/home" ? (
      <QueryClientProvider client={queryClient}>
        <AppShellSkeleton
          layout="prompt-library"
          firstPaintHome={{
            ...slidesFirstPaintHome,
            promptDraftScope: `${SLIDES_NEW_DECK_DRAFT_SCOPE}:${homeSuggestionRoleScope ?? "anonymous"}`,
            promptHandoffScope: homeSuggestionRoleScope ?? "anonymous",
            suggestions: firstPaintSuggestions,
            suggestionRole: homeSuggestionRole,
            suggestionSeed: homeSuggestionSeed,
            loadSuggestionMessages: loadFirstPaintSuggestionMessages,
            onHomeSuggestionClick: trackSlidesHomeSuggestionClick,
          }}
        />
      </QueryClientProvider>
    ) : undefined;

  if (BARE_PREFIXES.some((p) => location.pathname.startsWith(p))) {
    return (
      <QueryClientProvider client={queryClient}>
        <AgentNativeI18nProvider
          catalog={i18nCatalog}
          persistPreference={false}
        >
          <Outlet />
          <Toaster
            richColors
            position="bottom-left"
            offset={{ bottom: 44, left: 32 }}
            mobileOffset={{ bottom: 44, left: 16 }}
          />
        </AgentNativeI18nProvider>
      </QueryClientProvider>
    );
  }

  return (
    <HomeSuggestionSeedProvider
      seed={homeSuggestionSeed}
      role={homeSuggestionRole}
    >
      <AppToolkitProvider>
        <AppProviders
          builderSignupExperiment={BUILDER_SIGNUP_EXPERIMENT_ID}
          builderSignupHostedHosts={BUILDER_SIGNUP_HOSTED_HOSTS}
          queryClient={queryClient}
          skeletonLayout="prompt-library"
          {...(firstPaintHome ? { clientOnlyFallback: firstPaintHome } : {})}
          defaultTheme="dark"
          i18n={{ catalog: i18nCatalog }}
          sessionBypass={sessionBypass}
          {...(!(sessionBypass || isEmbedAuthActive())
            ? {
                unsupportedDevice: {
                  appName: "Slides",
                  ...(isDeckEditorPath(location.pathname)
                    ? { subject: "deck" }
                    : {}),
                },
              }
            : {})}
          skipFirstRunOnboarding={isDeckEditorPath(location.pathname)}
        >
          <AppContent />
        </AppProviders>
      </AppToolkitProvider>
    </HomeSuggestionSeedProvider>
  );
}

export { ErrorBoundary } from "@agent-native/toolkit/app/shared";
