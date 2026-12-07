import { configureTracking } from "@agent-native/core/client/analytics";
import { appBasePath, appPath } from "@agent-native/core/client/api-path";
import { getBrowserTabId } from "@agent-native/core/client/browser-tab-id";
import { createAgentNativeQueryClient } from "@agent-native/core/client/create-query-client";
import {
  getEmbedAuthToken,
  isEmbedAuthActive,
  setAgentNativeApiDisabled,
} from "@agent-native/core/client/host";
import {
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
  useHomeSuggestionSeedForHome,
} from "@agent-native/toolkit/app-shell";
import { PromptComposer } from "@agent-native/toolkit/app/chat/composer/index";
import { useStartupInteractionBlocked } from "@agent-native/toolkit/app/onboarding";
import { AppProviders } from "@agent-native/toolkit/app/providers";
import {
  AppShellSkeleton,
  ErrorBoundary as SharedErrorBoundary,
  type AppShellFirstPaintHome,
} from "@agent-native/toolkit/app/shared";
import { useCommandMenuShortcut } from "@agent-native/toolkit/app/shared";
import { CommandMenu } from "@agent-native/toolkit/app/shared";
import { ToolkitProvider } from "@agent-native/toolkit/provider";
import { ButtonLink } from "@agent-native/toolkit/ui/base-ui/button";
import { PopupSizeProvider } from "@agent-native/toolkit/ui/base-ui/popup-size";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import { Toaster } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  IconArrowRight,
  IconArrowsMaximize,
  IconHome,
  IconHierarchy2,
  IconHistory,
  IconSun,
  IconMoon,
  IconTemplate,
} from "@tabler/icons-react";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Links,
  Meta,
  Outlet,
  Link,
  Scripts,
  ScrollRestoration,
  useLocation,
  useNavigate,
} from "react-router";
import type { LinksFunction } from "react-router";

import { DesignEditorLoading } from "@/components/design/DesignEditorLoading";
import {
  DesignHomeLibrary,
  type DesignHomeLibraryTab,
} from "@/components/home/DesignHomeLibrary";
import { DesignRecentSkeleton } from "@/components/home/DesignRecentSkeleton";
import { DesignLoadingShell } from "@/components/layout/DesignLoadingShell";
import { Layout as AppLayout } from "@/components/layout/Layout";
import { DesignTemplateGrid } from "@/components/templates/DesignTemplateGrid";
import { designSystem } from "@/design-system";
import {
  DESIGN_HOME_SUGGESTION_POOLS,
  trackDesignHomeSuggestionClick,
} from "@/home-suggestions";
import { DESIGN_CHAT_STORAGE_KEY } from "@/lib/agent-chat";
import { isBuilderHostEmbed } from "@/lib/builder-host-origin";
import { useDesignVariantPickTracking } from "@/lib/design-funnel-tracking";
import { shouldInvalidateDesignQueryForSync } from "@/lib/design-sync-invalidation";
import {
  requestDesignHistoryOpen,
  requestDesignUiToggle,
} from "@/lib/design-ui-events";
import "@/lib/register-google-font-catalog";

import changelog from "../CHANGELOG.md?raw";
import {
  BUILDER_SIGNUP_EXPERIMENT_ID,
  BUILDER_SIGNUP_HOSTED_HOSTS,
} from "../shared/builder-signup.js";
import { getDesignGenerationPageviewProvenanceFromProperties } from "../shared/generation-provenance.js";
import {
  DESIGN_HOME_LIBRARY_TAB_HANDOFF_INIT_SCRIPT,
  readDesignHomeLibraryInitialState,
  setDesignHomeLibraryTab,
} from "./home-library-state";
import { i18nCatalog } from "./i18n";
import designEnglish from "./i18n/en-US";
import { OpenVisualEditWebMcp } from "./OpenVisualEditWebMcp";
import { isPublicDesignAppPath } from "./public-routes";

import stylesheet from "./global.css?url";

const loadFirstPaintSuggestionMessages = (locale: string) =>
  i18nCatalog.loadMessages(locale as LocaleCode);

if (isBuilderHostEmbed()) setAgentNativeApiDisabled("builder shell canvas");

configureTracking({
  llmConnectionStatus:
    typeof window === "undefined" ||
    !isPublicDesignAppPath(window.location.pathname),
  getDefaultProps: (name, properties) => {
    const provenance =
      name === "pageview"
        ? getDesignGenerationPageviewProvenanceFromProperties(
            properties,
            appBasePath(),
          )
        : null;
    return {
      ...(provenance?.kind === "design-output" ? provenance.properties : {}),
      ...properties,
      app: "design",
      app_name: "design",
      template_name: "design",
    };
  },
});

export const links: LinksFunction = () => [
  { rel: "stylesheet", href: stylesheet },
];

const THEME_INIT_SCRIPT = getThemeInitScript();
const LOCALE_INIT_SCRIPT = getLocaleInitScript();
const DESIGN_WEBMCP_EXCLUDED_ACTIONS = ["open-visual-edit"] as const;
function designFirstPaintSuggestions(
  seed: number,
  order: readonly number[],
  role: string,
) {
  return pickHomeSuggestions(
    DESIGN_HOME_SUGGESTION_POOLS,
    role,
    createHomeSuggestionRandom(seed),
    order,
  ).map(({ id, label, prompt: messageKey }) => {
    if (!messageKey)
      throw new Error(`Missing Design home suggestion prompt key: ${label}`);
    const [, , roleKey, labelKey] = label.split(".");
    const [, , , promptKey] = messageKey.split(".");
    const roleLabels = designEnglish.home.suggestionLabels as Record<
      string,
      Record<string, string>
    >;
    const rolePrompts = designEnglish.home.suggestions as Record<
      string,
      Record<string, string>
    >;
    const shortLabel =
      roleKey && labelKey ? roleLabels[roleKey]?.[labelKey] : undefined;
    const prompt =
      roleKey && promptKey ? rolePrompts[roleKey]?.[promptKey] : undefined;
    if (!shortLabel || !prompt)
      throw new Error(`Missing Design home suggestion copy: ${label}`);
    return {
      id,
      label: shortLabel,
      prompt,
      labelMessageKey: label,
      messageKey,
    };
  });
}

function DesignFirstPaintLibrary({
  messages,
}: {
  messages: typeof designEnglish;
}) {
  const location = useLocation();
  const [isSaveTemplateGettingStarted] = useState(
    () =>
      new URLSearchParams(location.search).get("gettingStarted") ===
      "save-template",
  );
  const [value, setValue] = useState<DesignHomeLibraryTab>("templates");
  const userSelectedRef = useRef(false);

  useEffect(() => {
    if (!userSelectedRef.current) {
      setValue(
        readDesignHomeLibraryInitialState(isSaveTemplateGettingStarted).tab,
      );
    }
  }, [isSaveTemplateGettingStarted]);

  return (
    <DesignHomeLibrary
      value={value}
      onValueChange={(nextValue) => {
        userSelectedRef.current = true;
        setValue(nextValue);
        setDesignHomeLibraryTab(nextValue);
      }}
      labels={{
        templates: messages.navigation.templates,
        recent: messages.home.recent,
      }}
      browseAll={
        <ButtonLink
          variant="ghost"
          size="sm"
          className="justify-center"
          render={<Link to="/templates" />}
        >
          {messages.home.browseAllTemplates}
          <IconArrowRight />
        </ButtonLink>
      }
      templates={
        <DesignTemplateGrid
          templates={[]}
          loading
          pendingId={null}
          pendingLabel={messages.templatesPage.opening}
          disabled={false}
          loadingLabel={messages.templatesPage.loading}
          emptyLabel={messages.promptDialog.noTemplatesFound}
          onSelect={() => {}}
        />
      }
      recent={<DesignRecentSkeleton />}
    />
  );
}

function designFirstPaintCopy(messages: typeof designEnglish) {
  return {
    appName: messages.navigation.brand,
    pageTitle: messages.home.pageTitle,
    promptTitle: <Skeleton>{messages.home.designTodayPromptTitle}</Skeleton>,
    composerFallback: (
      <div data-design-home-composer>
        <Skeleton
          className="h-29.5"
          style={{ borderRadius: "var(--shape-panel)" }}
        />
      </div>
    ),
    frame: (main: ReactNode) => (
      <DesignLoadingShell messages={messages}>{main}</DesignLoadingShell>
    ),
    promptPlaceholder: messages.home.describeBuild,
    suggestedPromptsLabel: messages.home.suggestedPrompts,
    sidebarItems: [
      {
        label: messages.navigation.home,
        to: "/home",
        icon: IconHome,
      },
      {
        label: messages.navigation.templates,
        to: "/templates",
        icon: IconTemplate,
      },
    ],
    templatesLabel: messages.navigation.templates,
    recentLabel: messages.home.recent,
    browseAllLabel: messages.home.browseAllTemplates,
    library: <DesignFirstPaintLibrary messages={messages} />,
    skipPromptLabel: messages.promptDialog.goToCanvas,
  };
}

const designFirstPaintHome: Omit<AppShellFirstPaintHome, "suggestions"> = {
  appId: "design",
  ...designFirstPaintCopy(designEnglish),
  localizeMessages: (messages) =>
    designFirstPaintCopy(messages as typeof designEnglish),
  suggestionRole: "general",
  renderComposer: (props) => (
    <div data-design-inline-prompt data-agentkit-composer-size="large">
      <PromptComposer
        {...props}
        autoFocus
        attachmentsEnabled
        className="design-home-prompt-composer-area"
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

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-app-theme="design"
      data-design-app
      suppressHydrationWarning
    >
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"
        />
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
        <script
          data-agent-native-locale-init
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: LOCALE_INIT_SCRIPT }}
        />
        <script
          data-design-home-library-tab-init
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: DESIGN_HOME_LIBRARY_TAB_HANDOFF_INIT_SCRIPT,
          }}
        />
        <meta name="theme-color" content="#71717A" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <meta name="apple-mobile-web-app-title" content="Design" />
        <link rel="icon" type="image/svg+xml" href={appPath("/favicon.svg")} />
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

export function isPrivateDesignEditorPath(pathname: string): boolean {
  return pathname.startsWith("/design/");
}

export function DbSyncSetup() {
  const qc = useQueryClient();
  const location = useLocation();
  useDbSync({
    queryClient: qc,
    queryKeys: ["designs", "design-files"],
    ignoreSource: getBrowserTabId(),
    actionInvalidatePredicate: shouldInvalidateDesignQueryForSync,
    realtime: isPrivateDesignEditorPath(location.pathname)
      ? { reason: "collaborators can edit this design while it is open" }
      : undefined,
  });
  return null;
}

// Signed out there is no sync poller, so this tab's own WebMCP writes (the
// only writers a signed-out board has) would otherwise never reach the canvas.
// The refresh event does not name the action that wrote, so every design read
// refetches; skipping "content-independent" reads would leave consent and
// connection state stale after the actions that change them.
const SIGNED_OUT_REFRESH_KEYS = new Set([
  "action",
  "designs",
  "design-systems",
  "design-files",
]);

export function SignedOutRefreshSetup() {
  const qc = useQueryClient();
  useEffect(() => {
    const refresh = () => {
      void qc.invalidateQueries({
        predicate: (query) =>
          SIGNED_OUT_REFRESH_KEYS.has(String(query.queryKey[0])),
      });
    };
    window.addEventListener("agentNative:refresh-data", refresh);
    return () =>
      window.removeEventListener("agentNative:refresh-data", refresh);
  }, [qc]);
  return null;
}

function ThemeToggleItem() {
  const { resolvedTheme, setTheme } = useTheme();
  const t = useT();
  const isDark = resolvedTheme === "dark";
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

function DesignCommandMenu({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const location = useLocation();
  const navigate = useNavigate();
  const isDesignEditor = location.pathname.startsWith("/design/");
  return (
    <CommandMenu
      open={open}
      onOpenChange={onOpenChange}
      changelog={changelog}
      changelogKey="design"
      chatStorageKey={DESIGN_CHAT_STORAGE_KEY}
    >
      <CommandMenu.Group heading={t("root.commandActions")}>
        {isDesignEditor || location.pathname.startsWith("/templates") ? (
          <CommandMenu.Item onSelect={() => navigate("/home")}>
            {t("navigation.home")}
          </CommandMenu.Item>
        ) : null}
        {location.pathname === "/home" ? (
          <CommandMenu.Item onSelect={() => navigate("/templates")}>
            {t("navigation.templates")}
          </CommandMenu.Item>
        ) : null}
        <CommandMenu.Item onSelect={() => navigate("/settings/agent")}>
          <IconHierarchy2 size={16} />
          {t("root.openAgent")}
        </CommandMenu.Item>
        {isDesignEditor ? (
          <CommandMenu.Item
            onSelect={requestDesignHistoryOpen}
            keywords={["history", "versions", "restore", "checkpoints"]}
          >
            <IconHistory size={16} />
            {"Version history" /* i18n-ignore */}
          </CommandMenu.Item>
        ) : null}
      </CommandMenu.Group>
      <CommandMenu.Group heading={t("root.commandAppearance")}>
        {isDesignEditor ? (
          <CommandMenu.Item
            onSelect={requestDesignUiToggle}
            keywords={["canvas", "focus", "panels", "hide ui", "show ui"]}
          >
            <IconArrowsMaximize size={16} />
            {t("designEditor.keyboardShortcuts.commands.toggleUi")}
          </CommandMenu.Item>
        ) : null}
        <ThemeToggleItem />
      </CommandMenu.Group>
    </CommandMenu>
  );
}

function DesignToaster() {
  const t = useT();
  return (
    <Toaster
      regionLabel={t("common.notifications")}
      closeLabel={t("common.dismissNotification")}
    />
  );
}

function PrivateRootContent() {
  const location = useLocation();
  const { session } = useSession();
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const hasSession = Boolean(session?.email);
  const isPublicVisualEdit = location.pathname === "/visual-edit";
  const activatingBuilderSignup = useStartupInteractionBlocked();
  useEffect(() => {
    if (activatingBuilderSignup) setCmdkOpen(false);
  }, [activatingBuilderSignup]);
  useDesignVariantPickTracking();
  // The home prompt composer takes focus on load, and without this the shortcut
  // is swallowed whenever a contenteditable has focus.
  useCommandMenuShortcut(
    useCallback(() => {
      if (!hasSession || isPublicVisualEdit || activatingBuilderSignup) return;
      setCmdkOpen(true);
    }, [activatingBuilderSignup, hasSession, isPublicVisualEdit]),
    { allowContentEditable: true },
  );

  const content = isPublicVisualEdit ? (
    <Outlet />
  ) : (
    <AppLayout>
      <Outlet />
    </AppLayout>
  );

  return (
    <>
      {hasSession ? <DbSyncSetup /> : <SignedOutRefreshSetup />}
      <OpenVisualEditWebMcp />
      {hasSession && !isPublicVisualEdit && (
        <DesignCommandMenu
          open={cmdkOpen && !activatingBuilderSignup}
          onOpenChange={(open) => {
            if (!open || !activatingBuilderSignup) setCmdkOpen(open);
          }}
        />
      )}
      {content}
    </>
  );
}

/**
 * Bypass requires an actual embed credential, not just the `embedded=1`
 * display flag: the Electron desktop shell opens every app tab with that
 * flag and no token, and a bare-flag bypass sent those signed-out tabs
 * straight into an infinite 401 poll instead of sign-in.
 */
export function computeSessionBypass(pathname: string): boolean {
  return Boolean(getEmbedAuthToken()) || isPublicDesignAppPath(pathname);
}

/**
 * The editor lives under `/design/`, a public path, so the notice cannot key
 * off session bypass. Embeds, the present view and visual edit stay as they are.
 */
function supportsUnsupportedDeviceNotice(pathname: string): boolean {
  return (
    !isEmbedAuthActive() &&
    !pathname.startsWith("/present/") &&
    !pathname.startsWith("/visual-edit")
  );
}

export default function Root() {
  const [queryClient] = useState(() => createAgentNativeQueryClient());
  const location = useLocation();
  const homeSuggestionSeed = useHomeSuggestionSeedForHome(
    location.pathname === "/" || location.pathname === "/home",
    "design",
  );
  const { session } = useSession();
  const homeSuggestionRoleScope =
    session?.authUserId || session?.userId
      ? JSON.stringify([
          session.authUserId ?? session.userId,
          session.orgId ?? "",
        ])
      : null;
  const homeSuggestionDraftScope = homeSuggestionRoleScope ?? "anonymous";
  const homeSuggestionRole = useMemo(
    () => readHomeSuggestionRole("design", homeSuggestionRoleScope),
    [homeSuggestionRoleScope, location.pathname],
  );
  const homeSuggestionOrder = useMemo(() => {
    const rolePool = DESIGN_HOME_SUGGESTION_POOLS[homeSuggestionRole];
    const pool = rolePool?.length
      ? rolePool
      : DESIGN_HOME_SUGGESTION_POOLS.general;
    return createHomeSuggestionOrder(
      pool.length,
      createHomeSuggestionRandom(homeSuggestionSeed),
    );
  }, [homeSuggestionRole, homeSuggestionSeed]);
  const sessionBypass = computeSessionBypass(location.pathname);
  const firstPaintSuggestions = useMemo(
    () =>
      designFirstPaintSuggestions(
        homeSuggestionSeed,
        homeSuggestionOrder,
        homeSuggestionRole,
      ),
    [homeSuggestionOrder, homeSuggestionRole, homeSuggestionSeed],
  );
  const firstPaint =
    location.pathname === "/" || location.pathname === "/home" ? (
      <QueryClientProvider client={queryClient}>
        <AppShellSkeleton
          layout="prompt-library"
          firstPaintHome={{
            ...designFirstPaintHome,
            promptDraftScope: `design:new:0:${homeSuggestionDraftScope}`,
            promptHandoffScope: homeSuggestionDraftScope,
            suggestions: firstPaintSuggestions,
            suggestionRole: homeSuggestionRole,
            suggestionSeed: homeSuggestionSeed,
            loadSuggestionMessages: loadFirstPaintSuggestionMessages,
            onHomeSuggestionClick: trackDesignHomeSuggestionClick,
          }}
        />
      </QueryClientProvider>
    ) : isPrivateDesignEditorPath(location.pathname) ? (
      <div className="h-dvh bg-surface-canvas">
        <DesignEditorLoading label={designEnglish.home.openingDesign} server />
      </div>
    ) : undefined;
  return (
    <HomeSuggestionSeedProvider
      seed={homeSuggestionSeed}
      role={homeSuggestionRole}
    >
      <ToolkitProvider designSystem={designSystem}>
        <AppProviders
          builderSignupExperiment={BUILDER_SIGNUP_EXPERIMENT_ID}
          builderSignupHostedHosts={BUILDER_SIGNUP_HOSTED_HOSTS}
          queryClient={queryClient}
          skeletonLayout="prompt-library"
          {...(firstPaint ? { clientOnlyFallback: firstPaint } : {})}
          sessionBypass={sessionBypass}
          {...(supportsUnsupportedDeviceNotice(location.pathname)
            ? {
                unsupportedDevice: {
                  appName: "Design",
                  ...(isPrivateDesignEditorPath(location.pathname)
                    ? { subject: "design" }
                    : {}),
                },
              }
            : {})}
          webMcpExcludeActionNames={DESIGN_WEBMCP_EXCLUDED_ACTIONS}
          i18n={{ catalog: i18nCatalog }}
          toaster={<DesignToaster />}
        >
          <PopupSizeProvider size="sm">
            <PrivateRootContent />
          </PopupSizeProvider>
        </AppProviders>
      </ToolkitProvider>
    </HomeSuggestionSeedProvider>
  );
}

export function ErrorBoundary() {
  return <SharedErrorBoundary genericErrors />;
}
