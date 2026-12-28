import {
  getAnalyticsAnonymousId,
  getAnalyticsSessionId,
} from "@agent-native/core/client/analytics";
import {
  consentDecision,
  whenConsentAllows,
} from "@agent-native/core/client/consent";
import { isbot } from "isbot";

import { docsLocaleFromSegment } from "../components/docs-locale";
import { mods } from "../components/store-site/store-mods-data";

declare const __SITE_PUBLIC_PATHS__: string[];

const paths = new Set(__SITE_PUBLIC_PATHS__.map(normalize));
function normalize(path: string) {
  return path.replace(/\/+$/, "") + "/";
}

function page(path: string) {
  const locale = docsLocaleFromSegment(path.split("/")[1]);
  const normalized = normalize(locale ? path.slice(locale.length + 1) : path);
  if (paths.has(normalized))
    return { page: normalized, locale: locale ?? "en-US" };
}

const assistants = new Map([
  ["chatgpt.com", "ChatGPT"],
  ["chat.openai.com", "ChatGPT"],
  ["perplexity.ai", "Perplexity"],
  ["claude.ai", "Claude"],
  ["gemini.google.com", "Gemini"],
  ["copilot.microsoft.com", "Copilot"],
  ["grok.com", "Grok"],
  ["chat.deepseek.com", "DeepSeek"],
  ["you.com", "You.com"],
]);

function attribution() {
  if (consentDecision("targeting") !== true) return { channel: "Withheld" };
  const params = new URLSearchParams(location.search);
  const campaign = params.get("utm_campaign")?.toLowerCase();
  const host = document.referrer
    ? new URL(document.referrer).hostname.replace(/^www\./, "")
    : "";
  const fallback = channel(params, host);
  const source = params
    .get("utm_source")
    ?.toLowerCase()
    .replace(/^www\./, "");
  const assistant =
    assistants.get(host) ??
    (source && fallback !== "Paid" ? assistants.get(source) : undefined);
  return {
    channel: assistant ? "AI referral" : fallback,
    assistant,
    campaign:
      campaign &&
      ([
        "framework",
        "store",
        "desktop",
        "launch",
        "newsletter",
        "alternatives",
      ].includes(campaign)
        ? campaign
        : "Other campaign"),
  };
}

function channel(params: URLSearchParams, host: string) {
  const medium = params.get("utm_medium")?.toLowerCase();
  if (
    params.has("gclid") ||
    params.has("msclkid") ||
    /^(paid.*|cpc|ppc|display)$/.test(medium ?? "")
  )
    return "Paid";
  if (medium === "email") return "Email";
  if (medium === "social") return "Social";
  if (medium === "organic") return "Organic search";
  if (medium || params.has("utm_source")) return "Other campaign";
  if (!host) return "Direct or unknown";

  if (host === location.hostname.replace(/^www\./, "")) return "Internal";
  if (
    /(^|\.)(google\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})|bing\.com|duckduckgo\.com|search\.yahoo\.com|ecosia\.org|search\.brave\.com)$/.test(
      host,
    )
  )
    return "Organic search";

  if (
    /(^|\.)(reddit\.com|x\.com|t\.co|linkedin\.com|youtube\.com|facebook\.com)$/.test(
      host,
    )
  )
    return "Social";
  return "Referral";
}

function actionFor(link: HTMLAnchorElement) {
  if (
    link.href === "agentnative://open" ||
    link.href.startsWith("agentnative-app://store/")
  )
    return "open_in_app";
  if (
    link.href.startsWith(
      "https://github.com/BuilderIO/agent-native-desktop-releases/releases/download/",
    ) &&
    /\.(dmg|exe|AppImage)$/i.test(link.pathname)
  )
    return "download";
  if (link.href === "https://github.com/BuilderIO/agent-native")
    return "github";
  if (link.origin !== location.origin) return;
  const target = page(link.pathname)?.page;
  if (target === "/download/")
    return link.getAttribute("aria-haspopup") === "dialog"
      ? "setup"
      : "get_desktop";
  if (
    target === "/docs/" ||
    target === "/docs/getting-started/" ||
    target === "/docs/quickstart/"
  )
    return "start_docs";
}

function destination(link: HTMLAnchorElement) {
  const route =
    link.protocol === "agentnative-app:"
      ? link.pathname.slice(1)
      : /^#store=/.test(link.hash || location.hash)
        ? (link.hash || location.hash).slice(7)
        : "";
  const id =
    link.closest<HTMLElement>("[data-store-mod]")?.dataset.storeMod ??
    (route.startsWith("mod/") ? route.slice(4) : undefined);
  const mod = mods.find((m) => m.id === id);
  const app =
    mod?.app ??
    link.closest<HTMLElement>("[data-store-app]")?.dataset.storeApp ??
    (route.startsWith("app/")
      ? route.slice(4)
      : link.protocol === "agentnative-app:"
        ? new URL(link.href).searchParams.get("q")
        : null);
  if (app && paths.has("/apps/store/" + app + "/"))
    return { target_app: app, target_mod: mod?.id };
}

let lastPage: ReturnType<typeof page>;
function excluded() {
  return (
    navigator.webdriver ||
    window.__AGENT_NATIVE_SYNTHETIC_TRAFFIC__ ||
    new URLSearchParams(location.search).has("preview") ||
    isbot(navigator.userAgent)
  );
}

export function reportVitals({
  navigation_type,
  ttfb_ms,
  lcp_ms,
  inp_ms,
  cls,
}: Record<string, unknown>) {
  if (lastPage && consentDecision("performance") === true && !excluded()) {
    send("site_web_vitals", {
      ...lastPage,
      navigation_type,
      ttfb_ms,
      lcp_ms,
      inp_ms,
      cls,
    });
  }
}

function capture(link?: HTMLAnchorElement) {
  const current = page(location.pathname);
  if (!current || excluded() || consentDecision("performance") !== true) {
    lastPage = undefined;
    return;
  }
  const action = link && actionFor(link);
  if (link && !action) return;
  if (
    !link &&
    lastPage?.page === current.page &&
    lastPage.locale === current.locale
  )
    return;
  if (!link) lastPage = current;
  const os =
    action === "download" && link
      ? /\.dmg$/i.test(link.pathname)
        ? "macOS"
        : /\.exe$/i.test(link.pathname)
          ? "Windows"
          : "Linux"
      : undefined;
  if (link)
    send("site_cta_clicked", { ...current, action, os, ...destination(link) });
  else send("site_pageview", { ...current, ...attribution() });
}

function send(event: string, properties: Record<string, unknown>) {
  const distinct_id = getAnalyticsAnonymousId();
  const visit_id = getAnalyticsSessionId();
  const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  if (
    !distinct_id ||
    !visit_id ||
    !uuid.test(distinct_id) ||
    !uuid.test(visit_id)
  )
    return;
  const internal = document.cookie
    .split(";")
    .some((cookie) => cookie.trim() === "an_internal=1");
  // Send only public dimensions. Even a cross-origin Referer can contain a query.
  void fetch("https://us.i.posthog.com/i/v0/e/", {
    method: "POST",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
    body: JSON.stringify({
      api_key: import.meta.env.VITE_SITE_POSTHOG_TOKEN,
      event,
      timestamp: new Date().toISOString(),
      properties: {
        distinct_id,
        visit_id,
        site: location.hostname,
        internal,
        ...properties,
        $process_person_profile: false,
        $geoip_disable: true,
      },
    }),
  }).catch(() => {
    // Analytics may be blocked. Never block navigation or retry a click.
  });
}

function clicked(event: MouseEvent) {
  if (
    !event.isTrusted ||
    event.button !== 0 ||
    !(event.target instanceof Element)
  )
    return;
  const link = event.target.closest<HTMLAnchorElement>("a[href]");
  if (link) capture(link);
}

// Opening any page with ?an_internal=1 marks this browser's visits as internal. ?an_internal=0 undoes it.
function rememberInternal() {
  const choice = new URLSearchParams(location.search).get("an_internal");
  if (choice !== "1" && choice !== "0") return;
  const maxAge = choice === "1" ? 365 * 24 * 60 * 60 : 0;
  document.cookie = `an_internal=1; path=/; max-age=${maxAge}; samesite=lax`;
}

let installed = false;
export function trackSitePage() {
  rememberInternal();
  if (excluded()) {
    lastPage = undefined;
    return;
  }
  if (installed) return capture();
  installed = true;
  whenConsentAllows(
    "performance",
    () => {
      capture();
      document.addEventListener("click", clicked, true);
    },
    {
      revoke() {
        document.removeEventListener("click", clicked, true);
        lastPage = undefined;
      },
    },
  );
}
