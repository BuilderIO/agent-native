// @vitest-environment happy-dom

import { QueryClient } from "@tanstack/react-query";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetAgentEngineReadinessForTests } from "../../../../core/src/client/agent-engine-readiness.js";

const useSessionMock = vi.fn();
const useThemeFamilyMock = vi.fn();
vi.mock("@agent-native/core/client/use-session", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/use-session")
  >()),
  useSession: () => useSessionMock(),
}));
vi.mock("@agent-native/core/client/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/ui")>()),
  useThemeFamily: () => useThemeFamilyMock(),
}));
vi.mock("@agent-native/core/client/action-query-cache", () => ({
  ActionQueryCacheGate: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="action-query-cache-gate">{children}</div>
  ),
}));
vi.mock("@agent-native/toolkit/ui/sonner", () => ({
  Toaster: (props: {
    richColors?: boolean;
    position?: string;
    offset?: unknown;
    mobileOffset?: unknown;
  }) => (
    <div
      data-testid="toolkit-toaster"
      data-rich-colors={String(Boolean(props.richColors))}
      data-position={props.position}
      data-offset={JSON.stringify(props.offset)}
      data-mobile-offset={JSON.stringify(props.mobileOffset)}
    />
  ),
}));

import { openConsentSettings } from "@agent-native/core/client/consent";
import { useLocale } from "@agent-native/core/client/i18n";
import {
  EMBEDDED_THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY_ATTRIBUTE,
  buildEmbeddedThemeUpdate,
} from "@agent-native/core/client/theme";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import { encodeContinuation } from "@agent-native/core/shared/sign-in-journey";
import { SsrSessionBootstrapContext } from "@agent-native/core/shared/ssr-session-bootstrap-slot";
import { useTheme } from "next-themes";
import { toast } from "sonner";

import { AppProviders } from "./AppProviders.js";
import { useThemeChoice } from "./theme-choice.js";

let container: HTMLDivElement;
let root: Root;
let originalLocation: Location;
let originalParent: Window;
let originalFetch: typeof window.fetch;
let originalModelContext: PropertyDescriptor | undefined;
let originalLocalStorage: PropertyDescriptor | undefined;
let originalDocumentTitle: string;
let replaceMock: ReturnType<typeof vi.fn>;

function createTestLocalStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear() {
      values.clear();
    },
    getItem(key) {
      return values.get(String(key)) ?? null;
    },
    key(index) {
      return [...values.keys()][index] ?? null;
    },
    removeItem(key) {
      values.delete(String(key));
    },
    setItem(key, value) {
      values.set(String(key), String(value));
    },
  };
}

beforeEach(() => {
  resetAgentEngineReadinessForTests();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  originalDocumentTitle = document.title;
  document.title = "";
  replaceMock = vi.fn();
  originalFetch = window.fetch;
  originalModelContext = Object.getOwnPropertyDescriptor(
    document,
    "modelContext",
  );
  originalLocalStorage = Object.getOwnPropertyDescriptor(
    window,
    "localStorage",
  );
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: createTestLocalStorage(),
  });
  Object.defineProperty(window, "fetch", {
    configurable: true,
    value: vi
      .fn()
      .mockRejectedValue(new Error("configuration probe unavailable")),
  });
  useThemeFamilyMock.mockReturnValue({ status: "success" });
  originalLocation = window.location;
  originalParent = window.parent;
  Object.defineProperty(window, "location", {
    configurable: true,
    value: {
      pathname: "/inbox",
      search: "",
      hash: "",
      origin: "https://app.example.com",
      href: "https://app.example.com/inbox",
      replace: replaceMock,
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  resetAgentEngineReadinessForTests();
  act(() => root.unmount());
  container.remove();
  document.documentElement.removeAttribute("data-theme-family-pending");
  Object.defineProperty(window, "location", {
    configurable: true,
    value: originalLocation,
  });
  delete window.__agentNativeNavigationStarted;
  Object.defineProperty(window, "parent", {
    configurable: true,
    value: originalParent,
  });
  Object.defineProperty(window, "fetch", {
    configurable: true,
    value: originalFetch,
  });
  if (originalLocalStorage) {
    Object.defineProperty(window, "localStorage", originalLocalStorage);
  } else {
    delete (window as Window & { localStorage?: Storage }).localStorage;
  }
  if (originalModelContext) {
    Object.defineProperty(document, "modelContext", originalModelContext);
  } else {
    delete (document as Document & { modelContext?: unknown }).modelContext;
  }
  document.title = originalDocumentTitle;
  vi.clearAllMocks();
});

function renderProviders(props: {
  isPublicPath?: boolean;
  sessionBypass?: boolean;
  skipFirstRunOnboarding?: boolean;
  enableThemeFamily?: boolean;
  holdThemeFamilyUntilResolved?: boolean;
  disableWebMcp?: boolean;
  automaticConsentPrompt?: boolean;
  children?: React.ReactNode;
}) {
  const { children, ...providerProps } = props;
  act(() => {
    root.render(
      <AppProviders
        queryClient={new QueryClient()}
        i18n={false}
        toaster={null}
        {...providerProps}
      >
        {children ?? <div data-testid="app-content">content</div>}
      </AppProviders>,
    );
  });
}

let statefulAppMounts = 0;

function StatefulApp() {
  const [mount] = React.useState(() => ++statefulAppMounts);
  return <div data-testid="stateful-app">{mount}</div>;
}

function setupWebMcpManifest() {
  const modelContext = {
    registerTool: vi.fn(async () => {}),
    getTools: vi.fn(async () => []),
    executeTool: vi.fn(async () => ""),
  };
  Object.defineProperty(document, "modelContext", {
    configurable: true,
    value: modelContext,
  });
  const fetchMock = vi.fn(
    async () =>
      new Response(
        JSON.stringify([
          {
            name: "view-screen",
            description: "Read the current screen",
            inputSchema: { type: "object" },
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
  );
  Object.defineProperty(window, "fetch", {
    configurable: true,
    value: fetchMock,
  });
  return { fetchMock, modelContext };
}

const SIGNED_OUT_SESSION = {
  session: null,
  isLoading: false,
  status: "unauthenticated" as const,
};

const SIGNED_IN_SESSION = {
  session: { userId: "user-1", email: "user@example.com" },
  isLoading: false,
  status: "authenticated" as const,
};

it("keeps automatic consent on public pages and opens private consent on request", async () => {
  useSessionMock.mockReturnValue(SIGNED_IN_SESSION);
  window.sessionStorage.setItem("an_consent_region", "consent");
  const banner = () =>
    container.querySelector("[data-agent-native-consent-banner]");

  try {
    renderProviders({ isPublicPath: true, automaticConsentPrompt: false });
    expect(banner()?.textContent).toContain("Accept all");

    renderProviders({ automaticConsentPrompt: false, disableWebMcp: true });
    expect(
      container.querySelector('[data-testid="app-content"]'),
    ).not.toBeNull();
    expect(banner()).toBeNull();

    await act(async () => openConsentSettings());
    expect(banner()?.textContent).toContain("Reject all");
    const reject = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "Reject all",
    );
    await act(async () => reject?.click());
    expect(banner()).toBeNull();
  } finally {
    window.sessionStorage.removeItem("an_consent_region");
    document.cookie = "an_consent=; path=/; max-age=0";
    Reflect.deleteProperty(
      globalThis,
      Symbol.for("agent-native.client.consent"),
    );
  }
});

function LocaleToaster() {
  const { locale } = useLocale();
  return <div data-testid="locale-toaster">{locale}</div>;
}

function LocaleControl() {
  const { locale, setPreference } = useLocale();
  return <button onClick={() => void setPreference("es-ES")}>{locale}</button>;
}

function ThemeChoice() {
  const { theme, setTheme } = useTheme();
  return <button onClick={() => setTheme("light")}>{theme}</button>;
}

function SavedThemeChoice() {
  const { choice, setChoice } = useThemeChoice();
  return <button onClick={() => setChoice("light")}>{choice}</button>;
}

describe("AppProviders theme storage", () => {
  it.each([true, false])(
    "keeps an app's theme under its own key on public=%s routes",
    async (isPublicPath) => {
      useSessionMock.mockReturnValue(SIGNED_IN_SESSION);
      window.localStorage.setItem("crm:theme", "dark");
      window.localStorage.setItem("theme", "system");

      await act(async () => {
        root.render(
          <AppProviders
            queryClient={new QueryClient()}
            i18n={false}
            sessionBypass
            isPublicPath={isPublicPath}
            themeStorageKey="crm:theme"
            disableWebMcp
            enableThemeFamily={false}
          >
            <ThemeChoice />
          </AppProviders>,
        );
      });

      const button = container.querySelector("button");
      expect(button?.textContent).toBe("dark");
      await act(async () => button?.click());
      expect(window.localStorage.getItem("crm:theme")).toBe("light");
      expect(window.localStorage.getItem("theme")).toBe("system");
    },
  );

  it("defaults the theme key to the injected app id", async () => {
    useSessionMock.mockReturnValue(SIGNED_IN_SESSION);
    const original = Object.getOwnPropertyDescriptor(
      window,
      "__AGENT_NATIVE_CONFIG__",
    );
    Object.defineProperty(window, "__AGENT_NATIVE_CONFIG__", {
      configurable: true,
      value: { appId: "crm" },
    });
    try {
      await act(async () => {
        root.render(
          <AppProviders
            queryClient={new QueryClient()}
            i18n={false}
            sessionBypass
            disableWebMcp
            enableThemeFamily={false}
          >
            <ThemeChoice />
          </AppProviders>,
        );
      });

      const button = container.querySelector("button");
      expect(button?.textContent).toBe("system");
      await act(async () => button?.click());
      expect(window.localStorage.getItem("crm:theme")).toBe("light");
      expect(window.localStorage.getItem("theme")).toBeNull();
    } finally {
      if (original) {
        Object.defineProperty(window, "__AGENT_NATIVE_CONFIG__", original);
      } else {
        delete (window as Window & { __AGENT_NATIVE_CONFIG__?: unknown })
          .__AGENT_NATIVE_CONFIG__;
      }
    }
  });

  async function renderThemeApp() {
    useSessionMock.mockReturnValue(SIGNED_IN_SESSION);
    await act(async () => {
      root.render(
        <AppProviders
          queryClient={new QueryClient()}
          i18n={false}
          sessionBypass
          themeStorageKey="crm:theme"
          disableWebMcp
          enableThemeFamily={false}
        >
          <ThemeChoice />
        </AppProviders>,
      );
    });
  }

  it("shows a host's theme without saving it as the visitor's choice", async () => {
    window.localStorage.setItem("crm:theme", "system");
    await renderThemeApp();

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent(EMBEDDED_THEME_CHANGE_EVENT, {
          detail: buildEmbeddedThemeUpdate("dark"),
        }),
      );
    });

    expect(container.querySelector("button")?.textContent).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem("crm:theme")).toBe("system");
  });

  it("keeps the visitor's own choice while a host's theme is on screen", async () => {
    useSessionMock.mockReturnValue(SIGNED_IN_SESSION);
    window.localStorage.setItem("crm:theme", "system");
    await act(async () => {
      root.render(
        <AppProviders
          queryClient={new QueryClient()}
          i18n={false}
          sessionBypass
          themeStorageKey="crm:theme"
          disableWebMcp
          enableThemeFamily={false}
        >
          <SavedThemeChoice />
        </AppProviders>,
      );
    });

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent(EMBEDDED_THEME_CHANGE_EVENT, {
          detail: buildEmbeddedThemeUpdate("dark", {
            "--background": "0 0% 0%",
          }),
        }),
      );
    });

    const html = document.documentElement;
    const button = container.querySelector("button");
    expect(html.classList.contains("dark")).toBe(true);
    expect(button?.textContent).toBe("system");

    await act(async () => button?.click());
    expect(button?.textContent).toBe("light");
    expect(html.classList.contains("light")).toBe(true);
    expect(html.style.getPropertyValue("--background")).toBe("");
    expect(window.localStorage.getItem("crm:theme")).toBe("light");
  });

  it("leaves the head script's key alone when the app has no saved choice", async () => {
    document.documentElement.setAttribute(THEME_STORAGE_KEY_ATTRIBUTE, "theme");
    window.localStorage.setItem("theme", "dark");
    try {
      await renderThemeApp();
      expect(window.localStorage.getItem("crm:theme")).toBeNull();
      expect(window.localStorage.getItem("theme")).toBe("dark");
    } finally {
      document.documentElement.removeAttribute(THEME_STORAGE_KEY_ATTRIBUTE);
    }
  });

  it("copies the saved choice to the key the early head script reads", async () => {
    document.documentElement.setAttribute(THEME_STORAGE_KEY_ATTRIBUTE, "theme");
    window.localStorage.setItem("crm:theme", "dark");
    window.localStorage.setItem("theme", "system");
    try {
      await renderThemeApp();
      expect(window.localStorage.getItem("theme")).toBe("dark");

      await act(async () => container.querySelector("button")?.click());
      expect(window.localStorage.getItem("crm:theme")).toBe("light");
      expect(window.localStorage.getItem("theme")).toBe("light");
    } finally {
      document.documentElement.removeAttribute(THEME_STORAGE_KEY_ATTRIBUTE);
    }
  });
});

describe("AppProviders session gate", () => {
  it("shares the app locale with the custom toaster", async () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);
    await act(async () => {
      root.render(
        <AppProviders
          queryClient={new QueryClient()}
          isPublicPath
          disableWebMcp
          i18n={{ persistPreference: false, initialLocale: "en-US" }}
          toaster={<LocaleToaster />}
        >
          <LocaleControl />
        </AppProviders>,
      );
    });
    expect(
      container.querySelector('[data-testid="locale-toaster"]')?.textContent,
    ).toBe("en-US");
    await act(async () => container.querySelector("button")?.click());
    await vi.waitFor(() => {
      expect(container.querySelector("button")?.textContent).toBe("es-ES");
      expect(
        container.querySelector('[data-testid="locale-toaster"]')?.textContent,
      ).toBe("es-ES");
    });
    expect(
      container.querySelectorAll('[data-testid="locale-toaster"]'),
    ).toHaveLength(1);
  });

  it.each([true, false])(
    "keeps the custom toaster visible when signed out with i18n enabled: %s",
    async (localized) => {
      useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);
      await act(async () => {
        root.render(
          <AppProviders
            queryClient={new QueryClient()}
            disableWebMcp
            i18n={
              localized
                ? { persistPreference: false, initialLocale: "en-US" }
                : false
            }
            toaster={
              localized ? (
                <LocaleToaster />
              ) : (
                <div data-testid="locale-toaster">plain</div>
              )
            }
          >
            <div data-testid="app-content">content</div>
          </AppProviders>,
        );
      });
      expect(container.querySelector('[data-testid="app-content"]')).toBeNull();
      expect(
        container.querySelectorAll('[data-testid="locale-toaster"]'),
      ).toHaveLength(1);
      expect(
        container.querySelector('[data-testid="locale-toaster"]')?.textContent,
      ).toBe(localized ? "en-US" : "plain");
    },
  );
  it("keeps the toaster outside the first-run onboarding cover", async () => {
    useSessionMock.mockReturnValue(SIGNED_IN_SESSION);
    vi.stubEnv("VITE_AGENT_NATIVE_FIRST_RUN_ONBOARDING", "1");
    document.cookie = "agent-native-first-run=1; path=/";
    Object.defineProperty(window, "fetch", {
      configurable: true,
      value: vi.fn(() => new Promise(() => {})),
    });
    try {
      await act(async () => {
        root.render(
          <AppProviders
            queryClient={new QueryClient()}
            disableWebMcp
            i18n={{ persistPreference: false, initialLocale: "en-US" }}
            toaster={<LocaleToaster />}
          >
            <div data-testid="app-content">content</div>
          </AppProviders>,
        );
      });
      expect(container.querySelector("[data-first-run-cover]")).not.toBeNull();
      expect(
        container
          .querySelector('[data-testid="app-content"]')
          ?.closest("[inert]"),
      ).not.toBeNull();
      const toaster = container.querySelector('[data-testid="locale-toaster"]');
      expect(toaster?.textContent).toBe("en-US");
      expect(toaster?.closest("[inert]")).toBeNull();
    } finally {
      document.cookie = "agent-native-first-run=; Max-Age=0; path=/";
      vi.unstubAllEnvs();
    }
  });

  it("mounts theme-family sync by default in an authenticated app shell", async () => {
    useSessionMock.mockReturnValue(SIGNED_IN_SESSION);

    renderProviders({ skipFirstRunOnboarding: true });
    await act(async () => {
      await import("./ThemeFamilySync.js");
    });

    expect(useThemeFamilyMock).toHaveBeenCalledOnce();
  });

  it("renders next-themes' script as a data block inside the client-only shell", async () => {
    useSessionMock.mockReturnValue(SIGNED_IN_SESSION);

    renderProviders({ skipFirstRunOnboarding: true });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // React 19 logs "Encountered a script tag" for any executable <script> it
    // creates on the client; the early head script already applies the theme.
    const themeScripts = [...container.querySelectorAll("script")].filter(
      (script) => script.textContent?.includes("prefers-color-scheme"),
    );
    expect(themeScripts.length).toBeGreaterThan(0);
    for (const script of themeScripts) {
      expect(script.getAttribute("type")).toBe("application/json");
    }
  });

  it("keeps next-themes' executable script on public routes", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);

    const html = renderToStaticMarkup(
      <AppProviders
        queryClient={new QueryClient()}
        i18n={false}
        toaster={null}
        isPublicPath
      >
        <div />
      </AppProviders>,
    );

    expect(html).toMatch(
      /<script(?![^>]*type=)[^>]*>[^<]*prefers-color-scheme/,
    );
  });

  it("allows an authenticated app shell to disable theme-family sync", () => {
    useSessionMock.mockReturnValue(SIGNED_IN_SESSION);

    renderProviders({ skipFirstRunOnboarding: true, enableThemeFamily: false });

    expect(useThemeFamilyMock).not.toHaveBeenCalled();
  });

  it("does not load theme-family settings on public routes", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);

    renderProviders({ isPublicPath: true });

    expect(useThemeFamilyMock).not.toHaveBeenCalled();
  });

  it("holds configured private account themes and permits explicit opt-in", () => {
    vi.stubGlobal("__AGENT_NATIVE_APP_CONFIG__", {
      themeFamily: {
        accountDefaultsByEmailDomain: { "example.com": "agent-native" },
      },
    });
    const render = (
      props: {
        isPublicPath?: boolean;
        sessionBypass?: boolean;
        holdThemeFamilyUntilResolved?: boolean;
      } = {},
    ) =>
      renderToStaticMarkup(
        <AppProviders queryClient={new QueryClient()} i18n={false} {...props}>
          <div>content</div>
        </AppProviders>,
      );

    const privateMarkup = render();
    const publicMarkup = render({ isPublicPath: true });
    const signInMarkup = render({ sessionBypass: true });

    const hold = privateMarkup.indexOf("data-agent-native-theme-family-hold");
    expect(hold).toBeGreaterThan(-1);
    expect(privateMarkup).toContain("body{visibility:hidden}");
    expect(hold).toBeLessThan(
      privateMarkup.indexOf('data-agent-native-app-skeleton="true"'),
    );
    expect(publicMarkup).not.toContain("data-agent-native-theme-family-hold");
    expect(signInMarkup).not.toContain("data-agent-native-theme-family-hold");

    vi.stubGlobal("__AGENT_NATIVE_APP_CONFIG__", undefined);
    expect(render()).not.toContain("data-agent-native-theme-family-hold");
    expect(render({ holdThemeFamilyUntilResolved: true })).toContain(
      "data-agent-native-theme-family-hold",
    );
  });

  it("releases a held first paint when the theme-family request ends in error", () => {
    useSessionMock.mockReturnValue(SIGNED_IN_SESSION);
    useThemeFamilyMock.mockReturnValue({ status: "error" });
    document.documentElement.setAttribute("data-theme-family-pending", "true");

    renderProviders({ holdThemeFamilyUntilResolved: true });

    expect(
      document.documentElement.hasAttribute("data-theme-family-pending"),
    ).toBe(false);
  });

  it("keeps the first paint held while the theme-family request is pending", () => {
    useSessionMock.mockReturnValue(SIGNED_IN_SESSION);
    useThemeFamilyMock.mockReturnValue({ status: "loading" });
    document.documentElement.setAttribute("data-theme-family-pending", "true");

    renderProviders({ holdThemeFamilyUntilResolved: true });

    expect(
      document.documentElement.getAttribute("data-theme-family-pending"),
    ).toBe("true");

    useThemeFamilyMock.mockReturnValue({ status: "success" });
    renderProviders({ holdThemeFamilyUntilResolved: true });

    expect(
      document.documentElement.hasAttribute("data-theme-family-pending"),
    ).toBe(false);
  });

  it.each(["unauthenticated", "unavailable", "signing-out"] as const)(
    "releases a held first paint when the session is %s",
    (status) => {
      useThemeFamilyMock.mockReturnValue({ status: "loading" });
      useSessionMock.mockReturnValue({
        session: null,
        isLoading: false,
        status,
      });
      document.documentElement.setAttribute(
        "data-theme-family-pending",
        "true",
      );

      renderProviders({ holdThemeFamilyUntilResolved: true });

      expect(
        document.documentElement.hasAttribute("data-theme-family-pending"),
      ).toBe(false);
    },
  );

  it("uses Toolkit's theme-aware toaster by default", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);

    act(() => {
      root.render(
        <AppProviders queryClient={new QueryClient()} i18n={false} isPublicPath>
          <div>content</div>
        </AppProviders>,
      );
    });

    const toaster = container.querySelector('[data-testid="toolkit-toaster"]');
    expect(toaster?.getAttribute("data-rich-colors")).toBe("true");
    expect(toaster?.getAttribute("data-position")).toBe("bottom-left");
    expect(toaster?.getAttribute("data-offset")).toBe(
      JSON.stringify({ bottom: 44, left: 32 }),
    );
    expect(toaster?.getAttribute("data-mobile-offset")).toBe(
      JSON.stringify({ bottom: 44, left: 16 }),
    );
  });

  it.each([
    ["without the i18n provider", false],
    ["inside the i18n provider", undefined],
  ] as const)(
    "shows a reported write failure %s when a toaster is present",
    (_label, i18n) => {
      useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);
      const error = vi.spyOn(toast, "error").mockImplementation(() => "");

      act(() => {
        root.render(
          <AppProviders
            queryClient={new QueryClient()}
            i18n={i18n}
            isPublicPath
          >
            <div>content</div>
          </AppProviders>,
        );
      });
      act(() => reportWriteFailure(new Error("boom")));

      expect(error).toHaveBeenCalledTimes(1);
      error.mockRestore();
    },
  );

  it("still reports a write failure when the app renders its own toaster", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);
    const error = vi.spyOn(toast, "error").mockImplementation(() => "");

    act(() => {
      root.render(
        <AppProviders
          queryClient={new QueryClient()}
          i18n={false}
          isPublicPath
          toaster={null}
        >
          <div>content</div>
        </AppProviders>,
      );
    });
    act(() => reportWriteFailure(new Error("boom")));

    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it("preserves a custom toaster without adding default offsets", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);

    act(() => {
      root.render(
        <AppProviders
          queryClient={new QueryClient()}
          i18n={false}
          isPublicPath
          toaster={<div data-testid="custom-toaster" />}
        >
          <div>content</div>
        </AppProviders>,
      );
    });

    expect(
      container.querySelector('[data-testid="custom-toaster"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="toolkit-toaster"]'),
    ).toBeNull();
  });

  it("renders public paths directly without redirecting or gating a session", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);

    renderProviders({ isPublicPath: true });

    expect(
      container.querySelector('[data-testid="app-content"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('script[data-agent-native-beta-redirect="1"]'),
    ).toBeNull();
    expect(replaceMock).not.toHaveBeenCalled();
  });

  it("starts the shared AI readiness probe at private app boot", async () => {
    useSessionMock.mockReturnValue(SIGNED_IN_SESSION);
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ chatEligible: true }), { status: 200 }),
    );
    Object.defineProperty(window, "fetch", {
      configurable: true,
      value: fetchMock,
    });

    renderProviders({ disableWebMcp: true });

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/_agent-native/agent-engine/status",
        expect.objectContaining({ credentials: "same-origin" }),
      );
    });
    expect(container.textContent).toContain("content");
    expect(container.textContent).not.toMatch(/checking ai/i);
  });

  it("emits the session bootstrap on private SSR paths only", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);

    const privateMarkup = renderToStaticMarkup(
      <AppProviders queryClient={new QueryClient()} i18n={false}>
        <div>content</div>
      </AppProviders>,
    );
    const publicMarkup = renderToStaticMarkup(
      <AppProviders queryClient={new QueryClient()} i18n={false} isPublicPath>
        <div>content</div>
      </AppProviders>,
    );

    expect(privateMarkup).toContain('data-agent-native-session-bootstrap="1"');
    expect(privateMarkup).toContain("AbortController");
    expect(privateMarkup).toContain("abort()");
    expect(publicMarkup).not.toContain("data-agent-native-session-bootstrap");
  });

  it("hands the document handler the session read of private SSR paths only", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);
    const recorded = (props: {
      isPublicPath?: boolean;
      sessionBypass?: boolean;
    }) => {
      const record = vi.fn();
      renderToStaticMarkup(
        <SsrSessionBootstrapContext.Provider value={record}>
          <AppProviders queryClient={new QueryClient()} i18n={false} {...props}>
            <div>content</div>
          </AppProviders>
        </SsrSessionBootstrapContext.Provider>,
      );
      return record.mock.calls;
    };

    expect(recorded({})).toEqual([["/_agent-native/auth/session"]]);
    expect(recorded({ isPublicPath: true })).toEqual([]);
    expect(recorded({ sessionBypass: true })).toEqual([]);
  });

  it("marks an MCP App widget before the server-rendered skeleton can paint a sidebar", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);

    const markup = renderToStaticMarkup(
      <AppProviders
        queryClient={new QueryClient()}
        i18n={false}
        skeletonLayout="prompt-library"
      >
        <div>content</div>
      </AppProviders>,
    );
    const publicMarkup = renderToStaticMarkup(
      <AppProviders queryClient={new QueryClient()} i18n={false} isPublicPath>
        <div>content</div>
      </AppProviders>,
    );

    const bootScript = markup.indexOf("data-agent-native-mcp-widget-boot");
    expect(bootScript).toBeGreaterThan(-1);
    expect(bootScript).toBeLessThan(
      markup.indexOf('data-agent-native-app-skeleton="true"'),
    );
    expect(markup).toContain(
      "html[data-agent-native-mcp-widget] [data-agent-native-app-skeleton] > :not(style)",
    );
    expect(publicMarkup).not.toContain("data-agent-native-mcp-widget-boot");
  });

  it("defers workspace widget storage-key resolution until the browser can read its mount", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "1");
    vi.stubGlobal("window", undefined);
    let markup: string;
    try {
      markup = renderToStaticMarkup(
        <AppProviders queryClient={new QueryClient()} i18n={false}>
          <div>content</div>
        </AppProviders>,
      );
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }

    const bootScript = markup.match(
      /<script data-agent-native-mcp-widget-boot="1">([\s\S]*?)<\/script>/,
    )?.[1];
    expect(bootScript).toContain(
      'resolveMcpAppEmbedBasePath("workspace-path", w.location.pathname, workspaceOptions)',
    );
    expect(bootScript).not.toContain("agent-native:embed-auth-token:/");
    expect(bootScript).not.toContain("agent-native:mcp-chat-bridge:/");
  });

  it("defaults public-path i18n to the non-persisting runtime so localization never resolves the session", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);

    act(() => {
      root.render(
        <AppProviders
          queryClient={new QueryClient()}
          toaster={null}
          isPublicPath
          disableWebMcp
        >
          <div data-testid="app-content">content</div>
        </AppProviders>,
      );
    });

    expect(
      container.querySelector('[data-testid="app-content"]'),
    ).not.toBeNull();
    expect(useSessionMock).not.toHaveBeenCalled();
  });

  it("keeps an explicit public-path persistPreference opt-in session-aware", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);

    act(() => {
      root.render(
        <AppProviders
          queryClient={new QueryClient()}
          toaster={null}
          isPublicPath
          disableWebMcp
          i18n={{ persistPreference: true }}
        >
          <div data-testid="app-content">content</div>
        </AppProviders>,
      );
    });

    expect(useSessionMock).toHaveBeenCalled();
  });

  it("skips WebMCP registration for signed-out public-path visitors", async () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);
    const { fetchMock, modelContext } = setupWebMcpManifest();

    renderProviders({ isPublicPath: true });

    await vi.waitFor(() => {
      expect(useSessionMock).toHaveBeenCalled();
    });
    expect(fetchMock).not.toHaveBeenCalledWith(
      "/_agent-native/webmcp/manifest",
      expect.anything(),
    );
    expect(modelContext.registerTool).not.toHaveBeenCalled();
  });

  it("registers WebMCP actions on signed-in public paths", async () => {
    useSessionMock.mockReturnValue(SIGNED_IN_SESSION);
    const { fetchMock, modelContext } = setupWebMcpManifest();

    renderProviders({ isPublicPath: true });

    await vi.waitFor(
      () => {
        expect(fetchMock).toHaveBeenCalledWith(
          "/_agent-native/webmcp/manifest",
          expect.objectContaining({ credentials: "same-origin" }),
        );
        expect(modelContext.registerTool).toHaveBeenCalledWith(
          expect.objectContaining({ name: "view-screen" }),
          expect.anything(),
        );
      },
      { timeout: 4000, interval: 50 },
    );
  });

  it("does not start WebMCP registration while the session is unavailable", async () => {
    useSessionMock.mockReturnValue({
      session: null,
      isLoading: true,
      status: "unavailable" as const,
    });
    const { fetchMock, modelContext } = setupWebMcpManifest();

    renderProviders({ isPublicPath: true });

    await new Promise((resolve) => setTimeout(resolve, 400));

    expect(fetchMock).not.toHaveBeenCalledWith(
      "/_agent-native/webmcp/manifest",
      expect.anything(),
    );
    expect(modelContext.registerTool).not.toHaveBeenCalled();
  });

  it("starts WebMCP registration when an unavailable session becomes authenticated", async () => {
    useSessionMock.mockReturnValue({
      session: null,
      isLoading: true,
      status: "unavailable" as const,
    });
    const { fetchMock, modelContext } = setupWebMcpManifest();

    renderProviders({ isPublicPath: true });
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(fetchMock).not.toHaveBeenCalledWith(
      "/_agent-native/webmcp/manifest",
      expect.anything(),
    );

    useSessionMock.mockReturnValue(SIGNED_IN_SESSION);
    renderProviders({ isPublicPath: true });

    await vi.waitFor(
      () => {
        expect(fetchMock).toHaveBeenCalledWith(
          "/_agent-native/webmcp/manifest",
          expect.objectContaining({ credentials: "same-origin" }),
        );
        expect(modelContext.registerTool).toHaveBeenCalledWith(
          expect.objectContaining({ name: "view-screen" }),
          expect.anything(),
        );
      },
      { timeout: 4000, interval: 50 },
    );
  });

  it("allows template roots to disable automatic WebMCP registration", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);
    const { fetchMock } = setupWebMcpManifest();

    renderProviders({ isPublicPath: true, disableWebMcp: true });

    expect(fetchMock).not.toHaveBeenCalledWith(
      "/_agent-native/webmcp/manifest",
      expect.anything(),
    );
  });

  it("gates private paths and redirects signed-out visitors after hydration", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);

    renderProviders({});

    expect(container.querySelector('[data-testid="app-content"]')).toBeNull();
    expect(
      container.querySelector('script[data-agent-native-beta-redirect="1"]'),
    ).not.toBeNull();
    expect(container.firstElementChild?.tagName).toBe("SCRIPT");
    expect(useSessionMock).toHaveBeenCalled();
    expect(replaceMock).toHaveBeenCalledWith(
      `/sign-in?c=${encodeContinuation("/inbox")}`,
    );
  });

  it("allows token-authenticated private surfaces to bypass the session gate", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);

    renderProviders({ sessionBypass: true });

    expect(
      container.querySelector('[data-testid="app-content"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('script[data-agent-native-beta-redirect="1"]'),
    ).toBeNull();
    expect(useSessionMock).not.toHaveBeenCalled();
    expect(replaceMock).not.toHaveBeenCalled();
  });

  it("keeps the cache gate mounted for a signed-out visitor so it can clear stored results", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);

    renderProviders({});

    expect(
      container.querySelector('[data-testid="action-query-cache-gate"]'),
    ).not.toBeNull();
    expect(container.querySelector('[data-testid="app-content"]')).toBeNull();
  });

  it("never mounts the cache gate on token-authenticated surfaces", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);

    renderProviders({ sessionBypass: true });

    expect(
      container.querySelector('[data-testid="action-query-cache-gate"]'),
    ).toBeNull();
  });

  it("keeps the session gate when a route skips first-run onboarding", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);

    renderProviders({ skipFirstRunOnboarding: true });

    expect(container.querySelector('[data-testid="app-content"]')).toBeNull();
    expect(useSessionMock).toHaveBeenCalled();
    expect(replaceMock).toHaveBeenCalledWith(
      `/sign-in?c=${encodeContinuation("/inbox")}`,
    );
  });

  it("preserves app state when a route toggles onboarding suppression", () => {
    useSessionMock.mockReturnValue(SIGNED_IN_SESSION);
    statefulAppMounts = 0;

    renderProviders({
      skipFirstRunOnboarding: false,
      children: <StatefulApp />,
    });
    const mount = container.querySelector(
      '[data-testid="stateful-app"]',
    )?.textContent;

    renderProviders({
      skipFirstRunOnboarding: true,
      children: <StatefulApp />,
    });

    expect(
      container.querySelector('[data-testid="stateful-app"]')?.textContent,
    ).toBe(mount);
    expect(statefulAppMounts).toBe(1);
  });

  it("registers WebMCP actions on token-authenticated private surfaces", async () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);
    const { fetchMock, modelContext } = setupWebMcpManifest();

    renderProviders({ sessionBypass: true });

    // Bypass surfaces register immediately: a token-authenticated MCP embed's
    // host may call tools right away, so the manifest fetch must not wait out
    // the paint-aligned window (only the session-gated variant defers).
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/_agent-native/webmcp/manifest",
        expect.objectContaining({ credentials: "same-origin" }),
      );
    });

    await vi.waitFor(() => {
      expect(modelContext.registerTool).toHaveBeenCalledWith(
        expect.objectContaining({ name: "view-screen" }),
        expect.anything(),
      );
    });
  });

  it("applies theme updates only when they come from the embedding parent", async () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);
    const parent = {} as Window;
    const unrelated = {} as Window;
    Object.defineProperty(window, "parent", {
      configurable: true,
      value: parent,
    });
    window.localStorage.setItem("theme", "system");

    renderProviders({ isPublicPath: true });

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          data: {
            type: "agent-native-theme-update",
            theme: "dark",
          },
          source: unrelated,
        }),
      );
      await Promise.resolve();
    });
    expect(document.documentElement.classList.contains("dark")).toBe(false);

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          data: {
            type: "agent-native-theme-update",
            theme: "dark",
          },
          source: parent,
        }),
      );
      await Promise.resolve();
    });

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.classList.contains("light")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(window.localStorage.getItem("theme")).toBe("system");

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent("agent-native:theme-change", {
          detail: {
            type: "agent-native-theme-update",
            theme: "light",
          },
        }),
      );
      await Promise.resolve();
    });

    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.classList.contains("light")).toBe(true);
    expect(window.localStorage.getItem("theme")).toBe("system");
  });

  it("accepts same-window webview theme updates and rejects untrusted origins or foreign sources", async () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);
    const foreign = {} as Window;
    Object.defineProperty(window, "parent", {
      configurable: true,
      value: window,
    });
    window.localStorage.setItem("theme", "light");
    document.documentElement.classList.remove("dark", "light");
    document.documentElement.classList.add("light");
    document.documentElement.setAttribute("data-theme", "light");
    document.documentElement.style.colorScheme = "light";

    renderProviders({ isPublicPath: true, children: <SavedThemeChoice /> });

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          data: {
            type: "agent-native-theme-update",
            theme: "dark",
            isDark: true,
          },
          source: window,
          origin: "https://evil.example.com",
        }),
      );
      await Promise.resolve();
    });
    expect(document.documentElement.classList.contains("dark")).toBe(false);

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          data: {
            type: "agent-native-theme-update",
            theme: "dark",
            isDark: true,
          },
          source: foreign,
          origin: window.location.origin,
        }),
      );
      await Promise.resolve();
    });
    expect(document.documentElement.classList.contains("dark")).toBe(false);

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          data: {
            type: "agent-native-theme-update",
            theme: "dark",
            isDark: true,
          },
          source: window,
          origin: window.location.origin,
        }),
      );
      await Promise.resolve();
    });
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.classList.contains("light")).toBe(false);
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(window.localStorage.getItem("theme")).toBe("light");
    expect(container.querySelector("button")?.textContent).toBe("light");

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          data: {
            type: "agent-native-theme-update",
            theme: "light",
            isDark: false,
          },
          source: window,
          origin: window.location.origin,
        }),
      );
      await Promise.resolve();
    });
    expect(document.documentElement.classList.contains("light")).toBe(true);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(window.localStorage.getItem("theme")).toBe("light");
  });

  it("accepts same-window webview theme updates on opaque origins", async () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);
    Object.defineProperty(window, "parent", {
      configurable: true,
      value: window,
    });
    (window.location as { origin: string }).origin = "null";
    window.localStorage.setItem("theme", "light");
    document.documentElement.classList.remove("dark", "light");
    document.documentElement.classList.add("light");

    renderProviders({ isPublicPath: true });

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          data: {
            type: "agent-native-theme-update",
            theme: "dark",
            isDark: true,
          },
          source: window,
          origin: "null",
        }),
      );
      await Promise.resolve();
    });

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem("theme")).toBe("light");
  });

  it("honors ?colorScheme=dark on mount without flashing or overwriting stored light theme", async () => {
    useSessionMock.mockReturnValue(SIGNED_IN_SESSION);
    (window.location as { search: string }).search =
      "?embedded=1&inline=1&inlineCard=1&colorScheme=dark";
    window.localStorage.setItem("crm:theme", "light");
    document.documentElement.classList.remove("light");
    document.documentElement.classList.add("dark");
    document.documentElement.setAttribute("data-theme", "dark");
    document.documentElement.style.colorScheme = "dark";

    const addedClasses: string[] = [];
    const originalAdd = document.documentElement.classList.add.bind(
      document.documentElement.classList,
    );
    const addSpy = vi
      .spyOn(document.documentElement.classList, "add")
      .mockImplementation((...tokens) => {
        addedClasses.push(...tokens);
        return originalAdd(...tokens);
      });

    try {
      await act(async () => {
        root.render(
          <AppProviders
            queryClient={new QueryClient()}
            i18n={false}
            sessionBypass
            themeStorageKey="crm:theme"
            disableWebMcp
            enableThemeFamily={false}
          >
            <ThemeChoice />
            <SavedThemeChoice />
          </AppProviders>,
        );
      });

      const buttons = container.querySelectorAll("button");
      expect(addedClasses).not.toContain("light");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
      expect(document.documentElement.classList.contains("light")).toBe(false);
      expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
      expect(document.documentElement.style.colorScheme).toBe("dark");
      expect(buttons[0]?.textContent).toBe("dark");
      expect(buttons[1]?.textContent).toBe("light");
      expect(window.localStorage.getItem("crm:theme")).toBe("light");
    } finally {
      addSpy.mockRestore();
    }
  });

  it("repairs structured route titles before they reach the browser tab", async () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);
    document.title = "Manage agent";

    renderProviders({ isPublicPath: true });

    act(() => {
      document.title = '[{"id":"automation-1","status":"success"}]';
    });

    await vi.waitFor(() => expect(document.title).toBe("Manage agent"));
  });
});

describe("AppProviders MCP approval review", () => {
  const ID = "0b7f4c1e-2f4a-4d1c-9a43-5f1e8f0d2c6b";

  beforeEach(() => {
    (window.location as { hash: string }).hash = `#mcpApproval=${ID}`;
  });

  function reviewShown() {
    return vi
      .mocked(window.fetch)
      .mock.calls.some(([url]) => url === `/_agent-native/mcp/approvals/${ID}`);
  }

  it("shows the review the URL names in place of the app", () => {
    useSessionMock.mockReturnValue(SIGNED_IN_SESSION);

    renderProviders({ disableWebMcp: true });

    expect(reviewShown()).toBe(true);
    expect(container.querySelector('[data-testid="app-content"]')).toBeNull();
  });

  it("sends a signed-out reader to sign in and back to the same review", () => {
    useSessionMock.mockReturnValue(SIGNED_OUT_SESSION);

    renderProviders({});

    expect(replaceMock).toHaveBeenCalledWith(
      `/sign-in?c=${encodeContinuation(`/inbox#mcpApproval=${ID}`)}`,
    );
  });

  it("lets a phone decide, where the app itself hands off to a larger screen", () => {
    useSessionMock.mockReturnValue(SIGNED_IN_SESSION);
    const matchMedia = window.matchMedia;
    const screen = Object.getOwnPropertyDescriptors(window.screen);
    window.matchMedia = ((query: string) => ({
      matches: true,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
    })) as unknown as typeof window.matchMedia;
    Object.defineProperty(window.screen, "width", {
      value: 390,
      configurable: true,
    });
    Object.defineProperty(window.screen, "height", {
      value: 844,
      configurable: true,
    });
    try {
      act(() => {
        root.render(
          <AppProviders
            queryClient={new QueryClient()}
            i18n={false}
            toaster={null}
            disableWebMcp
            unsupportedDevice={{ appName: "Slides" }}
          >
            <div data-testid="app-content">content</div>
          </AppProviders>,
        );
      });

      expect(reviewShown()).toBe(true);
    } finally {
      window.matchMedia = matchMedia;
      for (const key of ["width", "height"] as const) {
        if (screen[key]) Object.defineProperty(window.screen, key, screen[key]);
        else delete (window.screen as unknown as Record<string, unknown>)[key];
      }
    }
  });

  it("stays out of the server render, which has no window to read the review from", () => {
    useSessionMock.mockReturnValue(SIGNED_IN_SESSION);
    vi.stubGlobal("window", undefined);
    let markup: string;
    try {
      markup = renderToStaticMarkup(
        <AppProviders queryClient={new QueryClient()} i18n={false}>
          <div>content</div>
        </AppProviders>,
      );
    } finally {
      vi.unstubAllGlobals();
    }

    expect(markup).toContain('data-agent-native-app-skeleton="true"');
  });

  it.each([
    ["a token-authenticated surface", { sessionBypass: true }],
    ["a public page", { isPublicPath: true }],
  ])("never shows a review on %s", (_label, props) => {
    useSessionMock.mockReturnValue(SIGNED_IN_SESSION);

    renderProviders({ ...props, disableWebMcp: true });

    expect(reviewShown()).toBe(false);
    expect(
      container.querySelector('[data-testid="app-content"]'),
    ).not.toBeNull();
  });
});
