import {
  getInitialAgentSidebarOpen,
  subscribeAgentSidebarUrlChanges,
} from "@agent-native/core/client/agent-sidebar-state";
import { captureException } from "@agent-native/core/client/analytics";
import { defineClientAction } from "@agent-native/core/client/host";
import {
  AgentNativeI18nProvider,
  getLocaleInitScript,
  useT,
} from "@agent-native/core/client/i18n";
import {
  recoverFromStaleChunkError,
  rememberRouteChunkRecoveryNavigation,
} from "@agent-native/core/client/route-chunk-recovery";
import {
  AgentNativeRouteWarmup,
  isClientRouteUrl,
} from "@agent-native/core/client/route-warmup";
import { createAgentNativeWebMcpRegistration } from "@agent-native/core/client/webmcp";
import {
  isAgentPanelChatShortcut,
  isAgentSidebarToggleShortcut,
  agentPanelShortcutSelectionText,
  type AgentPanelChatShortcutEvent,
} from "@agent-native/toolkit/app/chat/agent-sidebar-events";
import { ErrorReportActions } from "@agent-native/toolkit/app/feedback";
import { AgentNativeWebMcpActionRegistration } from "@agent-native/toolkit/app/providers";
import { ConsentBanner } from "@agent-native/toolkit/app/shared/ConsentBanner";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  lazy,
  Suspense,
  useState,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type MouseEvent,
} from "react";
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  Link,
  isRouteErrorResponse,
  useMatches,
  useHref,
  useNavigate,
  useNavigation,
  useRouteError,
  useLocation,
  useNavigationType,
  useRevalidator,
  type ClientLoaderFunctionArgs,
  type LoaderFunctionArgs,
  type ShouldRevalidateFunctionArgs,
} from "react-router";

import { getGithubStarCount } from "../server/lib/github-star-count.server";
import { isBetaDocsBuild } from "./components/deployment-links";
import { hasDocBlockSyntax } from "./components/doc-block-detection";
import {
  DEFAULT_DOCS_LOCALE,
  localeDirection,
  routeLocaleFromPathname,
  sitePathForLocale,
  type DocsLocale,
} from "./components/docs-locale";
import {
  alternateLinksForPath,
  canonicalPathForPath,
  docsMarkdownPathForPath,
} from "./components/docs-seo";
import { DOCS_ORIGIN, externalLinkProps } from "./components/external-links";
import { warmGuide } from "./components/store-site/guides/warm";
import { STORE_META } from "./components/store-site/store-page-meta";
import {
  STORE_PREVIEW_INIT_SCRIPT,
  STORE_SITE_ENABLED,
} from "./components/store-site/store-site-flag";
import { SnackbarProvider } from "./components/website-redesign/ds/snackbar";
import { Footer } from "./components/website-redesign/footer";
import { SiteHeader } from "./components/website-redesign/site-header";
import { isStaleDocsChunkError } from "./docs-error-classification.js";
import { docsI18nCatalog, loadDocsMessages } from "./i18n";
import { refreshAfterError } from "./refresh-after-error";
import { rememberedScroll, rememberScroll } from "./scroll-memory";
import {
  AssistantLoadingProvider,
  AssistantReadyProvider,
  ShellSettledProvider,
} from "./shell-ready";
import { newStoreSeed, StoreSeedProvider } from "./store-seed";

import tokensCss from "./components/website-redesign/tokens.css?url";
import appCss from "./global.css?url";

const SITE_URL = DOCS_ORIGIN;
const LOCALE_INIT_SCRIPT_SELECTOR = "script[data-agent-native-locale-init]";
const GITHUB_STAR_REVALIDATION_DELAY_MS = 1_500;

const LazyAgentSidebar = lazy(() => import("./components/DocsAgentSidebar"));

const THEME_INIT_SCRIPT = `(function(){try{var stored=window.localStorage.getItem('theme');var mode=(stored==='light'||stored==='dark'||stored==='auto')?stored:'auto';var prefersDark=window.matchMedia('(prefers-color-scheme: dark)').matches;var resolved=mode==='auto'?(prefersDark?'dark':'light'):mode;var root=document.documentElement;root.classList.remove('light','dark');root.classList.add(resolved);if(mode==='auto'){root.removeAttribute('data-theme')}else{root.setAttribute('data-theme',mode)}root.style.colorScheme=resolved;}catch(e){}})();`;

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "Builder.io",
      url: "https://builder.io",
      sameAs: ["https://github.com/BuilderIO/agent-native"],
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: "support@builder.io",
        url: `${SITE_URL}${sitePathForLocale("/contact")}`,
      },
      address: {
        "@type": "PostalAddress",
        streetAddress: "95 3rd Street, 2nd Floor",
        addressLocality: "San Francisco",
        addressRegion: "CA",
        postalCode: "94103",
        addressCountry: "US",
      },
    },
    {
      "@type": "WebSite",
      name: "Agent-Native",
      url: SITE_URL,
      description:
        "Open source framework for building agentic applications where AI agents and UI share the same database and state.",
    },
  ],
});

export function resolveLayoutLocale(pathname: string): DocsLocale {
  return routeLocaleFromPathname(pathname) ?? DEFAULT_DOCS_LOCALE;
}

async function initialMessagesForLocale(locale: DocsLocale) {
  if (locale === DEFAULT_DOCS_LOCALE) return null;
  return loadDocsMessages(locale);
}

async function loadRootLocale(locale: DocsLocale) {
  return {
    locale,
    preference: { locale },
    messages: await initialMessagesForLocale(locale),
  };
}

export async function loader({ url }: LoaderFunctionArgs) {
  const locale = resolveLayoutLocale(url.pathname);
  const [localeData, starCount] = await Promise.all([
    loadRootLocale(locale),
    STORE_SITE_ENABLED ? null : getGithubStarCount(),
  ]);
  const path = sitePathForLocale(
    url.pathname,
    DEFAULT_DOCS_LOCALE,
  ).toLowerCase();
  const storeSeed = ["/", "/apps/", "/apps/mods/"].includes(path)
    ? newStoreSeed()
    : null;
  return { ...localeData, starCount, storeSeed };
}

export async function clientLoader({
  request,
  serverLoader,
}: ClientLoaderFunctionArgs) {
  if (!STORE_SITE_ENABLED) return serverLoader<typeof loader>();
  return {
    ...(await loadRootLocale(
      resolveLayoutLocale(new URL(request.url).pathname),
    )),
    starCount: null,
    // Layout keeps the seed the document arrived with.
    storeSeed: 0,
  };
}

export function shouldRevalidate({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  if (!STORE_SITE_ENABLED) return defaultShouldRevalidate;
  return (
    resolveLayoutLocale(currentUrl.pathname) !==
    resolveLayoutLocale(nextUrl.pathname)
  );
}

function DocsWebMcpNavigationRegistration() {
  const navigate = useNavigate();

  useEffect(() => {
    const registration = createAgentNativeWebMcpRegistration({
      actions: [
        defineClientAction<{ path: string }, { path: string }>({
          name: "navigate",
          title: "Navigate docs",
          description: "Navigate the documentation site to a same-origin path.",
          schema: {
            type: "object",
            properties: {
              path: {
                type: "string",
                description:
                  "Absolute same-origin path, including query or hash",
              },
            },
            required: ["path"],
            additionalProperties: false,
          },
          run: (input) => {
            if (typeof input?.path !== "string") {
              throw new Error("Docs navigation requires a string path");
            }
            const { path } = input;
            if (!path.startsWith("/")) {
              throw new Error("Docs navigation requires an absolute path");
            }
            const target = new URL(path, window.location.origin);
            if (target.origin !== window.location.origin) {
              throw new Error("Docs navigation must stay on the current site");
            }
            const destination = `${target.pathname}${target.search}${target.hash}`;
            navigate(destination);
            return { path: destination };
          },
        }),
      ],
    });

    void registration.start().catch(() => {
      // WebMCP is progressive enhancement. Unsupported browsers keep normal
      // docs navigation without exposing a broken page-level integration.
    });
    return () => registration.stop();
  }, [navigate]);

  return null;
}

type RootLocaleData = Awaited<ReturnType<typeof loader>>;

function isRootLocaleData(data: unknown): data is RootLocaleData {
  if (!data || typeof data !== "object") return false;
  const value = data as Partial<RootLocaleData>;
  return typeof value.locale === "string" && Boolean(value.preference);
}

function fallbackRootLocaleData(pathname: string): RootLocaleData {
  const locale = resolveLayoutLocale(pathname);
  return {
    locale,
    preference: { locale },
    messages: null,
    starCount: null,
    storeSeed: 0,
  };
}

function useRootLocaleData() {
  const location = useLocation();
  const matches = useMatches() as unknown as Array<{ loaderData: unknown }>;
  const rootMatch = matches.find((match) => isRootLocaleData(match.loaderData));
  return isRootLocaleData(rootMatch?.loaderData)
    ? rootMatch.loaderData
    : fallbackRootLocaleData(location.pathname);
}

function GithubStarCountRevalidator({
  starCount,
}: {
  starCount: number | null;
}) {
  const { revalidate } = useRevalidator();
  const scheduledRef = useRef(false);

  useEffect(() => {
    if (starCount !== null || scheduledRef.current) return;
    scheduledRef.current = true;
    const timer = window.setTimeout(
      () => revalidate(),
      GITHUB_STAR_REVALIDATION_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [revalidate, starCount]);

  return null;
}

export const links = () => [
  { rel: "stylesheet", href: appCss },
  { rel: "stylesheet", href: tokensCss },
  { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
  { rel: "apple-touch-icon", href: "/logo192.png", type: "image/png" },
];

export const meta = () => STORE_META.home;

function DocsChrome({ children }: { children: React.ReactNode }) {
  const { starCount } = useRootLocaleData();
  const routerRootHref = useHref("/");
  const navigate = useNavigate();

  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest<HTMLAnchorElement>("a[href]");
    if (
      !link ||
      link.dataset.discover ||
      (link.target && link.target !== "_self") ||
      link.hasAttribute("download")
    ) {
      return;
    }

    // Cover plain anchors from page content as well as the rich-text renderers.
    // Leave the browser in charge of navigation, including keyboard activation.
    const external = externalLinkProps(link.href, window.location.origin);
    if (external) {
      link.target = external.target;
      link.relList.add("noopener", "noreferrer");
      return;
    }

    const url = new URL(link.href, window.location.href);
    if (
      url.origin !== window.location.origin ||
      (url.pathname === window.location.pathname &&
        url.search === window.location.search)
    ) {
      return;
    }
    if (!isClientRouteUrl(url)) return;

    const routerRootPath = new URL(
      routerRootHref,
      window.location.href,
    ).pathname.replace(/\/+$/, "");
    let pathname = url.pathname;
    if (routerRootPath) {
      if (url.pathname === routerRootPath) {
        pathname = "/";
      } else if (url.pathname.startsWith(`${routerRootPath}/`)) {
        pathname = url.pathname.slice(routerRootPath.length);
      } else {
        return;
      }
    }

    event.preventDefault();
    void navigate(`${pathname}${url.search}${url.hash}`);
  };

  return (
    // core's `.agent-sidebar-shell` sits between <body> and this chrome and
    // paints an opaque surface from the shadcn `--sidebar-background` token, so
    // the background on <body> never shows and every route inherited a color
    // from a token system the brand palette knows nothing about. Painting --bg
    // here is what actually decides the page color, on every route.
    <div
      className="min-h-screen w-full min-w-0 shrink-0 overflow-x-clip bg-[var(--bg)]"
      onClick={handleClick}
    >
      <ScrollManager />
      {!STORE_SITE_ENABLED && (
        <GithubStarCountRevalidator starCount={starCount} />
      )}
      <SnackbarProvider>
        <SiteHeader starCount={starCount} />
        {children}
        <Footer />
        <ConsentBanner privacyPolicyHref="/privacy" />
      </SnackbarProvider>
    </div>
  );
}

function DocsI18nProvider({ children }: { children: React.ReactNode }) {
  const localeData = useRootLocaleData();

  return (
    <AgentNativeI18nProvider
      key={localeData.locale}
      catalog={docsI18nCatalog}
      initialLocale={localeData.locale}
      initialPreference={localeData.preference.locale}
      initialMessages={localeData.messages ?? undefined}
      persistPreference={false}
    >
      {children}
    </AgentNativeI18nProvider>
  );
}

const useBrowserLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

function SeoLinks() {
  const location = useLocation();
  const canonicalPath = canonicalPathForPath(location.pathname);
  const canonical = `${SITE_URL}${canonicalPath}`;
  const alternates = alternateLinksForPath(location.pathname);
  const markdownPath = docsMarkdownPathForPath(location.pathname);
  // Articles and use cases name their own address with the rest of their tags.
  const namesItself = /^\/(?:articles|use-cases)\//.test(
    sitePathForLocale(location.pathname),
  );
  return (
    <>
      {!namesItself && (
        <>
          <link rel="canonical" href={canonical} />
          <meta property="og:url" content={canonical} />
        </>
      )}
      <meta property="og:site_name" content="Agent-Native" />
      {markdownPath ? (
        <link
          rel="alternate"
          type="text/markdown"
          href={`${SITE_URL}${markdownPath}`}
        />
      ) : null}
      {alternates.map((alternate) => (
        <link
          key={alternate.hrefLang}
          rel="alternate"
          hrefLang={alternate.hrefLang}
          href={`${SITE_URL}${alternate.path}`}
        />
      ))}
    </>
  );
}

function findScrollContainerFrom(el: HTMLElement | null): HTMLElement | Window {
  let parent: HTMLElement | null = el?.parentElement ?? null;
  while (parent) {
    const overflowY = getComputedStyle(parent).overflowY;
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      parent.scrollHeight > parent.clientHeight
    ) {
      return parent;
    }
    parent = parent.parentElement;
  }
  return window;
}

function scrollElementIntoContainerView(target: HTMLElement) {
  const scrollContainer = findScrollContainerFrom(target);
  if (scrollContainer === window) {
    target.scrollIntoView({ block: "start" });
    return;
  }

  const container = scrollContainer as HTMLElement;
  const targetRect = target.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();
  const scrollMarginTop =
    Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0;

  container.scrollTo({
    top:
      container.scrollTop +
      targetRect.top -
      containerRect.top -
      scrollMarginTop,
  });
}

function ScrollManager() {
  const location = useLocation();
  const { pathname, hash, key } = location;
  const returning = useNavigationType() === "POP";
  const ref = useRef<HTMLSpanElement>(null);
  const isInitialEffectRef = useRef(true);

  useBrowserLayoutEffect(() => {
    const isInitialEffect = isInitialEffectRef.current;
    isInitialEffectRef.current = false;
    if (returning && rememberedScroll(location) !== undefined) return;

    // A Store handoff is navigation state, not an anchor. Reset the shell
    // scroll when Download was reached from the bottom of a listing.
    const handoff =
      /\/download\/?$/.test(pathname) && hash.startsWith("#store=");
    if (hash && !handoff) {
      const id = decodeURIComponent(hash.slice(1));
      let raf = 0;
      const timers: number[] = [];

      const scrollToHash = () => {
        const target = document.getElementById(id);
        if (target) scrollElementIntoContainerView(target);
      };

      raf = window.requestAnimationFrame(scrollToHash);
      timers.push(window.setTimeout(scrollToHash, 100));
      timers.push(window.setTimeout(scrollToHash, 350));

      return () => {
        window.cancelAnimationFrame(raf);
        for (const timer of timers) window.clearTimeout(timer);
      };
    }

    if (isInitialEffect) return;

    let parent: HTMLElement | null = ref.current?.parentElement ?? null;
    while (parent) {
      const overflowY = getComputedStyle(parent).overflowY;
      if (overflowY === "auto" || overflowY === "scroll") {
        parent.scrollTop = 0;
        return;
      }
      parent = parent.parentElement;
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  // Back and Forward return to the place the page was left at.
  useBrowserLayoutEffect(() => {
    const top = rememberedScroll(location);
    if (returning && top !== undefined && ref.current)
      findScrollContainerFrom(ref.current).scrollTo({
        top,
        behavior: "instant",
      });
    const remember = (event: Event) => {
      const container = ref.current && findScrollContainerFrom(ref.current);
      if (container instanceof HTMLElement && event.target === container)
        rememberScroll(location, container.scrollTop);
    };
    const options = { capture: true, passive: true };
    document.addEventListener("scroll", remember, options);
    return () => document.removeEventListener("scroll", remember, options);
  }, [key]);
  return (
    <span
      ref={ref}
      data-docs-scroll-manager-marker
      aria-hidden
      style={{ display: "none" }}
    />
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const localeData = useRootLocaleData();
  const [storeSeed] = useState(() => localeData.storeSeed ?? newStoreSeed());
  const matches = useMatches() as unknown as Array<{ loaderData: unknown }>;
  const hasDocBlocks = matches.some((match) => {
    if (!match.loaderData || typeof match.loaderData !== "object") return false;
    const data = match.loaderData as { body?: unknown };
    return typeof data.body === "string" && hasDocBlockSyntax(data.body);
  });
  const locale = localeData.locale;
  const localeInitScript =
    typeof document !== "undefined"
      ? (document.querySelector<HTMLScriptElement>(LOCALE_INIT_SCRIPT_SELECTOR)
          ?.innerHTML ??
        getLocaleInitScript({
          locale,
          preference:
            locale === DEFAULT_DOCS_LOCALE ? undefined : localeData.preference,
        }))
      : getLocaleInitScript({
          locale,
          preference:
            locale === DEFAULT_DOCS_LOCALE ? undefined : localeData.preference,
        });

  return (
    <html
      lang={locale}
      dir={localeDirection(locale)}
      data-doc-blocks={hasDocBlocks ? "true" : undefined}
      suppressHydrationWarning
    >
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* Keyed on the build, not the hostname, so the prerendered and
            hydrated head agree. */}
        {isBetaDocsBuild() ? <meta name="robots" content="noindex" /> : null}
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
        {!STORE_SITE_ENABLED && (
          <script
            suppressHydrationWarning
            dangerouslySetInnerHTML={{ __html: STORE_PREVIEW_INIT_SCRIPT }}
          />
        )}
        <script
          data-agent-native-locale-init
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: localeInitScript }}
        />
        <script
          type="application/ld+json"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: JSON_LD }}
        />
        <SeoLinks />
        <Meta />
        <Links />
      </head>
      <body className="font-sans antialiased" suppressHydrationWarning>
        <StoreSeedProvider value={storeSeed}>{children}</StoreSeedProvider>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

// Tells stale-chunk recovery where the router is going, so a navigation started
// by the keyboard or by code lands there after the reload, not on the old page.
function useRememberPendingNavigation() {
  const { location } = useNavigation();
  useEffect(() => {
    if (!location) return;
    const remember = () =>
      rememberRouteChunkRecoveryNavigation(
        `${location.pathname}${location.search}${location.hash}`,
      );
    remember();
    // A target expires after 15s, and a slow connection can fail later than
    // that. Renew it for as long as the router is still loading the page.
    const renew = setInterval(remember, 5_000);
    return () => clearInterval(renew);
  }, [location]);
}

export default function Root() {
  const { pathname } = useLocation();
  useRememberPendingNavigation();
  const site = useRef<typeof import("./lib/site-analytics") | undefined>(
    undefined,
  );
  useEffect(() => {
    if (
      !import.meta.env.SSR &&
      import.meta.env.PROD &&
      import.meta.env.VITE_SITE_POSTHOG_TOKEN &&
      location.origin === SITE_URL
    ) {
      void import("./lib/site-analytics").then((analytics) => {
        site.current = analytics;
        analytics.trackSitePage();
      });
    }
  }, [pathname]);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
      }),
  );
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    document.dispatchEvent(new Event("store-router-ready"));
    pageShown = true;
    setMounted(true);
  }, []);

  useEffect(() => {
    // Ahrefs counts visits, so where the banner applies it waits for
    // analytics consent like the Google tags. A reject then an accept
    // runs this again; it can't be unloaded, so it stops on the next page.
    void import("@agent-native/core/client/consent").then(
      ({ whenConsentAllows }) => {
        whenConsentAllows("performance", () => {
          const src = "https://analytics.ahrefs.com/analytics.js";
          if (document.querySelector(`script[src="${src}"]`)) return;
          const script = document.createElement("script");
          script.src = src;
          script.async = true;
          script.dataset.key = "z2Qe9BlsuxGKqijbSuv8ow";
          document.head.appendChild(script);
        });
      },
    );
    void import("@agent-native/core/client/analytics").then(
      ({ configureTracking }) => {
        configureTracking({
          sessionReplay: false,
          // Public pages: the slug is what its analytics report on.
          routeTemplates: false,
          getDefaultProps: (name, properties) => {
            if (name === "web_vitals") site.current?.reportVitals(properties);
            return { ...properties, app: "agent-native-docs" };
          },
        });
      },
    );
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <DocsI18nProvider>
        <RootShell mounted={mounted} />
      </DocsI18nProvider>
    </QueryClientProvider>
  );
}

export function RootShell({ mounted }: { mounted: boolean }) {
  const [assistantRequested, setAssistantRequested] = useState(false);
  const [assistantReady, setAssistantReady] = useState(false);
  const assistantReadyRef = useRef(false);
  const assistantWaiters = useRef<Array<() => void>>([]);
  const ensureAssistantReady = useCallback(() => {
    if (assistantReadyRef.current) return Promise.resolve();
    setAssistantRequested(true);
    return new Promise<void>((resolve) =>
      assistantWaiters.current.push(resolve),
    );
  }, []);
  const pendingAssistantEvents = useRef<
    Array<{ target: EventTarget; event: Event }>
  >([]);
  const activateAssistant = useCallback(() => {
    assistantReadyRef.current = true;
    setAssistantReady(true);
    for (const { target, event } of pendingAssistantEvents.current.splice(0)) {
      target.dispatchEvent(event);
    }
    if (assistantWaiters.current.length > 0) {
      window.dispatchEvent(new Event("agent-panel:prepare"));
      for (const resolve of assistantWaiters.current.splice(0)) resolve();
    }
  }, []);

  useEffect(() => {
    if (!mounted || assistantReady) return;
    const requestAssistant = () => {
      setAssistantRequested(true);
    };
    const bufferPanelEvent = (event: Event) => {
      if (assistantReadyRef.current) return;
      pendingAssistantEvents.current.push({ target: window, event });
      if (
        event.type !== "agent-panel:close" &&
        event.type !== "agent-panel:set-mode"
      ) {
        requestAssistant();
      }
    };
    const restoreAssistant = () => {
      if (getInitialAgentSidebarOpen(false, "docs")) requestAssistant();
    };
    const handleShortcut = (event: AgentPanelChatShortcutEvent) => {
      if (assistantReadyRef.current) return;
      if (
        isAgentSidebarToggleShortcut(event) ||
        isAgentPanelChatShortcut(event)
      ) {
        event.preventDefault();
        if (isAgentPanelChatShortcut(event)) {
          event.agentNativeSelectionText =
            agentPanelShortcutSelectionText(event);
        }
        pendingAssistantEvents.current.push({ target: document, event });
        requestAssistant();
      }
    };
    restoreAssistant();
    const unsubscribe = subscribeAgentSidebarUrlChanges(restoreAssistant);
    const panelEvents = [
      "agent-panel:toggle",
      "agent-panel:open",
      "agent-panel:prepare",
      "agent-panel:close",
      "agent-panel:set-mode",
    ];
    for (const event of panelEvents)
      window.addEventListener(event, bufferPanelEvent);
    document.addEventListener("keydown", handleShortcut);
    return () => {
      unsubscribe();
      for (const event of panelEvents)
        window.removeEventListener(event, bufferPanelEvent);
      document.removeEventListener("keydown", handleShortcut);
    };
  }, [mounted, assistantReady]);
  const content = (
    <DocsChrome>
      <Outlet />
    </DocsChrome>
  );

  return (
    <AssistantReadyProvider value={ensureAssistantReady}>
      <AssistantLoadingProvider value={assistantRequested && !assistantReady}>
        {mounted && (
          <>
            <AgentNativeRouteWarmup onWarm={warmGuide} />
            <AgentNativeWebMcpActionRegistration />
            <DocsWebMcpNavigationRegistration />
          </>
        )}
        <div className="flex min-w-0 flex-1 h-screen overflow-hidden">
          <div className="flex min-w-0 flex-1 flex-col overflow-y-auto overflow-x-hidden">
            <ShellSettledProvider value={mounted}>
              {content}
            </ShellSettledProvider>
          </div>
          {mounted && assistantRequested && (
            <div className="flex shrink-0">
              <Suspense fallback={null}>
                <LazyAgentSidebar onReady={activateAssistant} />
              </Suspense>
            </div>
          )}
        </div>
      </AssistantLoadingProvider>
    </AssistantReadyProvider>
  );
}

// Set once a page has rendered in the browser, so a later error followed a click.
let pageShown = false;

function useErrorRecovery(error: unknown): boolean {
  const stale = isStaleDocsChunkError(error);
  const missing = isRouteErrorResponse(error) && error.status === 404;
  const recoverable = stale || (pageShown && !missing);
  const [recovering, setRecovering] = useState(recoverable);
  useEffect(() => {
    // Chunk recovery gives up in the desktop app's browser and after a recent
    // reload, where one refresh still gets the page.
    const refreshing =
      recoverable &&
      ((stale && recoverFromStaleChunkError(error)) ||
        refreshAfterError(window));
    // Neither screen shows the visitor the cause, so it is reported here.
    if (refreshing) console.error("[DocsErrorBoundary] refreshing", error);
    if (error && !missing)
      captureException(error, {
        tags: { boundary: "docs", refreshing },
        extra: { path: window.location.pathname },
      });
    setRecovering(refreshing);
  }, [error, missing, recoverable, stale]);
  return recovering;
}

function LocalizedError({ error }: { error: unknown }) {
  const t = useT();
  const localeData = useRootLocaleData();
  const recovering = useErrorRecovery(error);
  const localizedPath = (path: string) =>
    sitePathForLocale(path, localeData.locale);

  if (typeof console !== "undefined" && error && !recovering) {
    console.error("[DocsErrorBoundary]", error);
  }

  if (recovering) {
    return (
      <DocsChrome>
        <main
          aria-busy="true"
          aria-label={t("errors.loadingLatest")}
          className="mx-auto min-h-[60vh] w-full max-w-[1100px] animate-pulse px-6 py-16"
        >
          <div className="h-9 w-2/3 rounded-lg bg-[var(--docs-border)]" />
          <div className="mt-6 h-4 w-full rounded bg-[var(--docs-border)]" />
          <div className="mt-3 h-4 w-5/6 rounded bg-[var(--docs-border)]" />
          <div className="mt-10 h-64 w-full rounded-xl bg-[var(--docs-border)]" />
        </main>
      </DocsChrome>
    );
  }

  if (isRouteErrorResponse(error) && error.status === 404) {
    return (
      <DocsChrome>
        <main className="mx-auto flex min-h-[60vh] max-w-[600px] flex-col items-center justify-center px-6 text-center">
          <div className="mb-6 text-[120px] font-bold leading-none tracking-tighter text-[var(--docs-border)]">
            404
          </div>
          <h1 className="mb-3 text-2xl font-semibold tracking-tight">
            {t("errors.notFoundTitle")}
          </h1>
          <p className="mb-8 text-base leading-relaxed text-[var(--fg-secondary)]">
            {t("errors.notFoundBody")}
          </p>
          <div className="flex flex-col items-center gap-3">
            <Link
              data-an-prefetch="viewport"
              to={localizedPath("/")}
              className="inline-flex items-center gap-2 rounded-xl bg-black px-6 py-3 text-sm font-medium text-white no-underline transition hover:bg-gray-800 hover:no-underline dark:bg-white dark:text-black dark:hover:bg-gray-200"
            >
              {t("errors.goHome")}
            </Link>
            <Link
              data-an-prefetch="viewport"
              to={localizedPath("/docs")}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--docs-border)] px-6 py-3 text-sm font-medium text-[var(--fg)] no-underline transition hover:border-[var(--fg-secondary)] hover:no-underline"
            >
              {t("errors.readDocs")}
            </Link>
          </div>
          <ErrorReportActions
            appName="Docs"
            title={t("errors.notFoundTitle")}
            details={t("errors.notFoundBody")}
            status={404}
            issueTitle="Docs error: Page not found"
            feedbackLabel={t("errors.sendFeedback")}
            feedbackPlaceholder={t("errors.feedbackPlaceholder")}
            githubLabel={t("errors.openGitHubIssue")}
            className="mt-4"
          />
        </main>
      </DocsChrome>
    );
  }

  return (
    <DocsChrome>
      <main className="mx-auto flex min-h-[60vh] max-w-[600px] flex-col items-center justify-center px-6 text-center">
        <h1 className="mb-3 text-2xl font-semibold tracking-tight">
          {t("errors.genericTitle")}
        </h1>
        <p className="mb-8 text-base leading-relaxed text-[var(--fg-secondary)]">
          {t("errors.genericBody")}
        </p>
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border-0 bg-black px-6 py-3 text-sm font-medium text-white transition hover:bg-gray-800 dark:bg-white dark:text-black dark:hover:bg-gray-200"
          >
            {t("errors.refresh")}
          </button>
          <Link
            data-an-prefetch="viewport"
            to={localizedPath("/")}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--docs-border)] px-6 py-3 text-sm font-medium text-[var(--fg)] no-underline transition hover:border-[var(--fg-secondary)] hover:no-underline"
          >
            {t("errors.goHome")}
          </Link>
        </div>
        <ErrorReportActions
          appName="Docs"
          title={t("errors.genericTitle")}
          details={t("errors.genericBody")}
          issueTitle="Docs error: Something went wrong"
          feedbackLabel={t("errors.sendFeedback")}
          feedbackPlaceholder={t("errors.feedbackPlaceholder")}
          githubLabel={t("errors.openGitHubIssue")}
          className="mt-4"
        />
      </main>
    </DocsChrome>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();

  return (
    <DocsI18nProvider>
      <LocalizedError error={error} />
    </DocsI18nProvider>
  );
}
