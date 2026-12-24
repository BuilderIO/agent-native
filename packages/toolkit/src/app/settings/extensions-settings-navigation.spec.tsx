// @vitest-environment happy-dom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import {
  defaultScheduler,
  notifyManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  createMemoryRouter,
  Navigate,
  RouterProvider,
  useLocation,
} from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Loads the page up front, so that its lazy import resolves at once.
import "../extensions/index.js";
import { createToolkitI18nCatalog } from "../i18n.js";
import { useAgentSettingsTabs } from "./SettingsPanel.js";
import { CORE_SETTINGS_PAGES } from "./shell/core-pages.js";
import {
  _resetSettingsPagesForTests,
  registerSettingsPages,
} from "./shell/registry.js";
import { SettingsShell } from "./shell/SettingsShell.js";

vi.mock("@agent-native/core/client/org", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useOrg: () => ({
    data: { orgId: "org-1", role: "member" },
    isLoading: false,
    errorUpdatedAt: 0,
  }),
}));
vi.mock("@agent-native/core/client/labs/use-lab", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useLabStates: () => ({}),
}));
vi.mock(
  "@agent-native/core/client/feature-flags/use-feature-flag",
  async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    useFeatureFlags: () => ({}),
  }),
);
vi.mock(
  "@agent-native/core/client/application-state",
  async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    writeClientAppState: async (_key: string, value: unknown) => value,
    deleteClientAppState: async () => undefined,
  }),
);
vi.mock("../chat/AgentSidebar.js", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  AgentToggleButton: () => null,
}));
vi.mock("@agent-native/toolkit/composer", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  PromptComposer: () => null,
}));
vi.mock("@agent-native/toolkit/ui/popover", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  Popover: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  PopoverContent: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  PopoverTrigger: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

const LIST_URL = "/_agent-native/extensions";
const catalog = createToolkitI18nCatalog({ messages: {} });

function extension(id: string, name: string, canDelete: boolean) {
  return {
    id,
    name,
    description: "",
    canDelete,
    updatedAt: "2026-12-23T00:00:00.000Z",
  };
}

const own = extension("own", "My timer", true);
const shared = extension("shared", "Team timer", false);

describe("opening /settings/extensions", () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;
  let paths: string[];
  let requests: string[];
  let extensions: unknown[];
  let listGate: Promise<void> | null;
  let deleteStatus: number;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    notifyManager.setScheduler(queueMicrotask);
    paths = [];
    requests = [];
    extensions = [];
    listGate = null;
    deleteStatus = 200;
    vi.stubGlobal(
      "fetch",
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input instanceof Request ? input.url : input);
        const at = url.indexOf(LIST_URL);
        if (at < 0) return Response.json({}, { status: 404 });
        const method = init?.method ?? "GET";
        const path = url.slice(at);
        requests.push(`${method} ${path}`);
        if (method === "DELETE") {
          if (deleteStatus === 200) extensions = [];
          return Response.json({}, { status: deleteStatus });
        }
        if (listGate) await listGate;
        return Response.json(extensions);
      },
    );
    registerSettingsPages(
      CORE_SETTINGS_PAGES.map((page) => ({
        ...page,
        component: () => <p>page:{page.id}</p>,
      })),
    );
    // Apps keep a list for 30 seconds before asking for it again on their own.
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    queryClient.clear();
    notifyManager.setScheduler(defaultScheduler);
    container.remove();
    document.body.innerHTML = "";
    _resetSettingsPagesForTests();
    vi.unstubAllGlobals();
  });

  function Settings() {
    const { pathname } = useLocation();
    if (paths.at(-1) !== pathname) paths.push(pathname);
    const tabs = useAgentSettingsTabs({ extensionTools: "existing" });
    return <SettingsShell appName="Forms" extraTabs={tabs} />;
  }

  async function open(path: string) {
    const router = createMemoryRouter(
      [
        { path: "/settings/*", element: <Settings /> },
        {
          path: "/extensions",
          element: <Navigate to="/settings/extensions" replace />,
        },
      ],
      { initialEntries: [path] },
    );
    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <AgentNativeI18nProvider catalog={catalog} persistPreference={false}>
            <RouterProvider router={router} />
          </AgentNativeI18nProvider>
        </QueryClientProvider>,
      );
    });
  }

  async function flush() {
    await act(async () => {});
  }

  async function waitFor(check: () => boolean) {
    await vi.waitFor(
      async () => {
        await flush();
        expect(check()).toBe(true);
      },
      { timeout: 10_000 },
    );
  }

  function shows(text: string) {
    return container.innerHTML.includes(text);
  }

  function rememberEmptyLists() {
    for (const includeGloballyHidden of [false, true]) {
      queryClient.setQueryData(["extensions", { includeGloballyHidden }], []);
    }
  }

  function holdBackLists() {
    let answer = () => {};
    listGate = new Promise((resolve) => {
      answer = resolve;
    });
    return () => answer();
  }

  function hasMenuItem() {
    expect(
      container.querySelector('[data-settings-page="app"]'),
    ).not.toBeNull();
    return Boolean(
      container.querySelector('[data-settings-page="extensions"]'),
    );
  }

  function confirmDelete() {
    const button =
      container.querySelector<HTMLButtonElement>(".bg-destructive");
    if (!button) throw new Error("No confirm button");
    act(() => button.click());
  }

  function idle() {
    return queryClient.isFetching({ queryKey: ["extensions"] }) === 0;
  }

  it.each(["/settings/extensions", "/extensions"])(
    "keeps %s open for a new share while an older empty list is checked again",
    async (path) => {
      rememberEmptyLists();
      extensions = [shared];
      const answer = holdBackLists();

      await open(path);
      await waitFor(() => requests.length > 0);
      await flush();
      expect(paths).toEqual(["/settings/extensions"]);

      answer();
      await waitFor(() => shows(shared.name));
      await waitFor(idle);
      await flush();
      expect(hasMenuItem()).toBe(true);
      expect(paths).toEqual(["/settings/extensions"]);
    },
  );

  it("goes to General once an older empty list is confirmed", async () => {
    rememberEmptyLists();

    await open("/settings/extensions");
    await waitFor(() => paths.at(-1) === "/settings/app");
    await waitFor(idle);
    await flush();

    expect(requests).toEqual([
      `GET ${LIST_URL}`,
      `GET ${LIST_URL}?includeGloballyHidden=true`,
    ]);
    expect(container.textContent).toContain("page:app");
  });

  it("keeps the menu item away while confirmed empty lists reload", async () => {
    await open("/settings/extensions");
    await waitFor(() => paths.at(-1) === "/settings/app");
    await waitFor(idle);
    await flush();
    expect(hasMenuItem()).toBe(false);

    const answer = holdBackLists();
    const before = requests.length;
    act(() => {
      void queryClient.invalidateQueries({ queryKey: ["extensions"] });
    });
    await waitFor(() => requests.length > before);
    await flush();
    expect(hasMenuItem()).toBe(false);

    answer();
    await waitFor(idle);
    await flush();
    expect(hasMenuItem()).toBe(false);
    expect(paths).toEqual(["/settings/extensions", "/settings/app"]);
  });

  it("goes to General after the last extension is deleted", async () => {
    extensions = [own];
    await open("/settings/extensions");
    await waitFor(() => shows(own.name));
    expect(paths).toEqual(["/settings/extensions"]);

    confirmDelete();
    await waitFor(() => paths.at(-1) === "/settings/app");
    await waitFor(idle);

    expect(requests).toContain(`DELETE ${LIST_URL}/own`);
    expect(container.textContent).toContain("page:app");
    expect(paths).toEqual(["/settings/extensions", "/settings/app"]);
  });

  it("stays open when deleting the last extension fails", async () => {
    extensions = [own];
    deleteStatus = 500;
    await open("/settings/extensions");
    await waitFor(() => shows(own.name));

    confirmDelete();
    await waitFor(() => requests.includes(`DELETE ${LIST_URL}/own`));
    await waitFor(() => requests.at(-1) === `GET ${LIST_URL}` && idle());
    await flush();

    expect(container.textContent).toContain(own.name);
    expect(paths).toEqual(["/settings/extensions"]);
  });
});
