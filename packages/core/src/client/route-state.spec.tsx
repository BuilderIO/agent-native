// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  BrowserRouter,
  createMemoryRouter,
  MemoryRouter,
  Route,
  Routes,
  RouterProvider,
  useLocation,
  useNavigate,
} from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { flushClientAppStateBeforeAgentTurn } from "./application-state.js";
import { getBrowserTabId } from "./browser-tab-id.js";
import {
  useAgentRouteState,
  useSemanticNavigationState,
} from "./route-state.js";
import {
  currentSessionIdentity,
  recordSessionIdentity,
} from "./session-identity.js";
import {
  reportStreamConnected,
  resetStreamConnectedForTests,
} from "./sync-stream-state.js";
import { bumpChangeVersion } from "./use-change-version.js";
import { AGENT_NATIVE_WORKSPACE_APP_ROUTE_MESSAGE_TYPE } from "./workspace-app-navigation.js";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
  });
}

async function flush() {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function appStateKey(url: RequestInfo | URL): string {
  return String(url).split("/_agent-native/application-state/")[1] ?? "";
}

function batchedKeys(url: RequestInfo | URL): string[] | null {
  const query = String(url).split("/_agent-native/application-state?keys=")[1];
  if (query === undefined) return null;
  return query.split(",").map(decodeURIComponent);
}

function makeAppStateFetch(initialState: Record<string, unknown>) {
  const state = { ...initialState };
  const writes: Array<{
    key: string;
    body: unknown;
    init: RequestInit;
    requestSource?: string | undefined;
  }> = [];
  const deletes: Array<{ key: string; init: RequestInit }> = [];
  // The tab's record of its own use (see useBrowserTabUse) is kept apart, so
  // the writes below are the navigation sync's alone.
  const tabUses: Array<{ method: string; body: unknown }> = [];
  const fetchMock = vi.fn(
    async (url: RequestInfo | URL, init?: RequestInit) => {
      const key = appStateKey(url);
      const method = init?.method ?? "GET";
      if (key === "browser-tab-used") {
        tabUses.push({
          method,
          body: JSON.parse(String(init?.body ?? "null")),
        });
        return jsonResponse({ ok: true });
      }
      if (method === "POST" && key === "") {
        // Writes to several keys in one tick arrive as one batch.
        const { writes: batch } = JSON.parse(String(init?.body)) as {
          writes: Array<{
            key: string;
            value?: unknown;
            delete?: true;
            requestSource?: string;
          }>;
        };
        const results = batch.map((write) => {
          if (write.key === "browser-tab-used") {
            tabUses.push({
              method: write.delete ? "DELETE" : "PUT",
              body: write.value ?? null,
            });
            return { ok: true, value: write.value ?? { ok: true } };
          }
          if (write.delete) {
            delete state[write.key];
            deletes.push({ key: write.key, init: init ?? {} });
            return { ok: true, value: { ok: true } };
          }
          state[write.key] = write.value;
          writes.push({
            key: write.key,
            body: write.value,
            init: init ?? {},
            requestSource: write.requestSource,
          });
          return { ok: true, value: write.value };
        });
        return jsonResponse({ results });
      }
      if (method === "PUT") {
        const body = JSON.parse(String(init?.body ?? "null"));
        state[key] = body;
        writes.push({ key, body, init: init ?? {} });
        return jsonResponse(body);
      }
      if (method === "PATCH") {
        const { expected, next } = JSON.parse(String(init?.body));
        if (JSON.stringify(expected) !== JSON.stringify(state[key]))
          return jsonResponse({ changed: false });
        if (next === null) {
          delete state[key];
          deletes.push({ key, init: init ?? {} });
        } else state[key] = next;
        return jsonResponse({ changed: true });
      }
      if (method === "DELETE") {
        delete state[key];
        deletes.push({ key, init: init ?? {} });
        return jsonResponse({ ok: true });
      }
      const keys = batchedKeys(url);
      if (keys) {
        const values: Record<string, unknown> = {};
        for (const batchKey of keys) {
          if (batchKey in state) values[batchKey] = state[batchKey];
        }
        return jsonResponse({
          values,
          missing: keys.filter((batchKey) => !(batchKey in values)),
        });
      }
      return jsonResponse(state[key] ?? null);
    },
  );
  return { deletes, fetchMock, state, tabUses, writes };
}

function renderWithQueryClient(element: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  act(() => {
    root.render(
      <QueryClientProvider client={queryClient}>{element}</QueryClientProvider>,
    );
  });

  return { container, queryClient, root };
}

describe("route-state client helpers", () => {
  const roots: Root[] = [];
  const containers: HTMLDivElement[] = [];
  const originalWorkspaceEnv = process.env.VITE_AGENT_NATIVE_WORKSPACE;
  const originalWorkspaceAppsEnv =
    process.env.VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(async () => {
    for (const root of roots) {
      act(() => root.unmount());
    }
    for (const container of containers) {
      container.remove();
    }
    // Writes wait a tick to share one request; let the last ones reach this
    // test's fetch rather than the next test's.
    await flush();
    await flush();
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
    Reflect.deleteProperty(document, "startViewTransition");
    Object.defineProperty(window, "parent", {
      configurable: true,
      value: window,
    });
    vi.unstubAllEnvs();
    expect(process.env.VITE_AGENT_NATIVE_WORKSPACE).toBe(originalWorkspaceEnv);
    expect(process.env.VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON).toBe(
      originalWorkspaceAppsEnv,
    );
  });

  it("reports child route changes to an embedding parent", async () => {
    const { fetchMock } = makeAppStateFetch({});
    vi.stubGlobal("fetch", fetchMock);
    const parentWindow = { postMessage: vi.fn() };
    Object.defineProperty(window, "parent", {
      configurable: true,
      value: parentWindow,
    });
    let navigate: ReturnType<typeof useNavigate> | undefined;

    function Harness() {
      navigate = useNavigate();
      useAgentRouteState({
        refetchInterval: false,
        getNavigationState: () => ({ view: "home" }),
        getCommandPath: () => null,
      });
      return null;
    }

    const rendered = renderWithQueryClient(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="*" element={<Harness />} />
        </Routes>
      </MemoryRouter>,
    );
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);

    expect(parentWindow.postMessage).toHaveBeenCalledWith(
      {
        type: AGENT_NATIVE_WORKSPACE_APP_ROUTE_MESSAGE_TYPE,
        path: "/",
      },
      "*",
    );

    parentWindow.postMessage.mockClear();
    await act(async () => {
      void navigate?.("/foobar?mode=edit#canvas");
      await flush();
    });

    expect(parentWindow.postMessage).toHaveBeenCalledWith(
      {
        type: AGENT_NATIVE_WORKSPACE_APP_ROUTE_MESSAGE_TYPE,
        path: "/foobar?mode=edit#canvas",
      },
      "*",
    );
  });

  it("switches route-state keys when navigating between workspace mounts", async () => {
    const { fetchMock, writes } = makeAppStateFetch({});
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv(
      "VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([
        { id: "risk", path: "/risk" },
        { id: "chat", path: "/chat" },
      ]),
    );
    window.history.replaceState(null, "", "/risk/register");
    const moduleTabId = getBrowserTabId();
    let navigate: ReturnType<typeof useNavigate> | undefined;

    function Harness() {
      navigate = useNavigate();
      useAgentRouteState({
        browserTabId: moduleTabId,
        requestSource: moduleTabId,
        refetchInterval: false,
        writeDebounceMs: 0,
        getNavigationState: ({ pathname }) => ({ pathname }),
        getCommandPath: () => null,
      });
      return null;
    }

    const rendered = renderWithQueryClient(
      <BrowserRouter>
        <Routes>
          <Route path="*" element={<Harness />} />
        </Routes>
      </BrowserRouter>,
    );
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);

    await act(async () => {
      void navigate?.("/chat/thread-1");
      await flush();
    });
    await act(flush);

    const scopedNavigationKeys = Array.from(
      new Set(
        writes
          .map((write) => write.key)
          .filter((key) => key.startsWith("navigation:")),
      ),
    );
    expect(scopedNavigationKeys).toHaveLength(2);
    expect(scopedNavigationKeys[0]).not.toBe(scopedNavigationKeys[1]);
    expect(writes.at(-1)?.init.headers).toMatchObject({
      "X-Request-Source": scopedNavigationKeys[1]?.slice("navigation:".length),
    });
  });

  it("flushes debounced navigation before a turn instead of reading the previously selected object", async () => {
    const { fetchMock, writes } = makeAppStateFetch({});
    vi.stubGlobal("fetch", fetchMock);
    function Harness() {
      useSemanticNavigationState({
        state: { view: "inbox", threadId: "selected-now" },
        navigationKeys: ["navigation:tab-1"],
        commandKeys: ["navigate:tab-1"],
        commandRefetchInterval: false,
        writeDebounceMs: 60_000,
        onCommand: vi.fn(),
      });
      return null;
    }
    const rendered = renderWithQueryClient(<Harness />);
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);
    expect(writes).toEqual([]);
    await act(() => flushClientAppStateBeforeAgentTurn());
    expect(writes.map(({ key, body }) => ({ key, body }))).toEqual([
      {
        key: "navigation:tab-1",
        body: { view: "inbox", threadId: "selected-now" },
      },
    ]);
  });

  it("retries a rejected navigation flush before the next turn", async () => {
    const { fetchMock, writes } = makeAppStateFetch({});
    let rejectWrite = true;
    vi.stubGlobal("fetch", (url: RequestInfo | URL, init?: RequestInit) => {
      if (String(init?.body).includes("selected-now") && rejectWrite) {
        rejectWrite = false;
        return Promise.reject(new Error("Transient navigation failure"));
      }
      return fetchMock(url, init);
    });
    function Harness() {
      useSemanticNavigationState({
        state: { view: "inbox", threadId: "selected-now" },
        navigationKeys: ["navigation:tab-1"],
        commandKeys: ["navigate:tab-1"],
        commandRefetchInterval: false,
        writeDebounceMs: 60_000,
        onCommand: vi.fn(),
      });
      return null;
    }
    const rendered = renderWithQueryClient(<Harness />);
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);
    await expect(flushClientAppStateBeforeAgentTurn()).rejects.toThrow(
      "Transient navigation failure",
    );
    await act(() => flushClientAppStateBeforeAgentTurn());
    expect(writes.map(({ key, body }) => ({ key, body }))).toEqual([
      {
        key: "navigation:tab-1",
        body: { view: "inbox", threadId: "selected-now" },
      },
    ]);
  });

  it("retries a rejected default immediate navigation write before the next turn", async () => {
    const { fetchMock, writes } = makeAppStateFetch({});
    let rejectWrite = true;
    const errors: unknown[] = [];
    vi.stubGlobal("fetch", (url: RequestInfo | URL, init?: RequestInit) => {
      if (String(init?.body).includes("selected-now") && rejectWrite) {
        rejectWrite = false;
        return Promise.reject(new Error("Transient immediate write failure"));
      }
      return fetchMock(url, init);
    });
    function Harness() {
      useSemanticNavigationState({
        state: { view: "inbox", threadId: "selected-now" },
        navigationKeys: ["navigation:tab-1"],
        commandKeys: ["navigate:tab-1"],
        commandRefetchInterval: false,
        onCommand: vi.fn(),
        onError: (error) => {
          errors.push(error);
        },
      });
      return null;
    }
    const rendered = renderWithQueryClient(<Harness />);
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);
    expect(errors).toHaveLength(1);
    expect(writes).toEqual([]);
    await act(() => flushClientAppStateBeforeAgentTurn());
    expect(writes.map(({ key, body }) => ({ key, body }))).toEqual([
      {
        key: "navigation:tab-1",
        body: { view: "inbox", threadId: "selected-now" },
      },
    ]);
  });

  it.each([false, true])(
    "seeds the new session from the visible route instead of orphaning its flush (previousSaved=%s)",
    async (previousSaved) => {
      vi.useFakeTimers();
      recordSessionIdentity("synthetic-old-user", "org-a");
      const { fetchMock, writes } = makeAppStateFetch({});
      const sessions: Array<string | null | undefined> = [];
      vi.stubGlobal("fetch", (url: RequestInfo | URL, init?: RequestInit) => {
        if (
          init?.method === "PUT" &&
          appStateKey(url).startsWith("navigation:")
        )
          sessions.push(currentSessionIdentity());
        return fetchMock(url, init);
      });
      function Harness() {
        useAgentRouteState({
          refetchInterval: false,
          writeDebounceMs: 60_000,
          getNavigationState: (location) => ({
            pathname: location.pathname,
            ...(previousSaved
              ? {}
              : { visibleAccount: currentSessionIdentity() }),
          }),
          getCommandPath: () => null,
        });
        return null;
      }
      const rendered = renderWithQueryClient(
        <MemoryRouter initialEntries={["/visible-object"]}>
          <Harness />
        </MemoryRouter>,
      );
      roots.push(rendered.root);
      containers.push(rendered.container);
      try {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1);
        });
        await act(async () => {
          if (previousSaved) {
            const gate = flushClientAppStateBeforeAgentTurn();
            await vi.advanceTimersByTimeAsync(1);
            await gate;
          }
        });
        await act(async () => {
          recordSessionIdentity("synthetic-new-user", "org-b");
          await Promise.resolve();
        });
        await act(async () => {
          const gate = flushClientAppStateBeforeAgentTurn();
          await vi.advanceTimersByTimeAsync(1);
          await gate;
        });
        await act(async () => {
          await vi.advanceTimersByTimeAsync(60_000);
        });
        const expectedCurrent = {
          pathname: "/visible-object",
          ...(previousSaved ? {} : { visibleAccount: "synthetic-new-user" }),
        };
        expect(writes.map(({ body }) => body)).toEqual(
          previousSaved
            ? [expectedCurrent, expectedCurrent]
            : [expectedCurrent],
        );
        expect(sessions).toEqual(
          previousSaved
            ? ["synthetic-old-user", "synthetic-new-user"]
            : ["synthetic-new-user"],
        );
      } finally {
        act(() => rendered.root.unmount());
        recordSessionIdentity(undefined);
        vi.useRealTimers();
      }
    },
  );

  it("writes semantic navigation state with request-source metadata", async () => {
    const { fetchMock, writes } = makeAppStateFetch({});
    vi.stubGlobal("fetch", fetchMock);

    function Harness() {
      useSemanticNavigationState({
        state: { view: "inbox", threadId: "thread-1" },
        navigationKeys: ["navigation:tab-1", "navigation"],
        commandKeys: ["navigate:tab-1", "navigate"],
        requestSource: "tab-1",
        commandRefetchInterval: false,
        onCommand: vi.fn(),
      });
      return null;
    }

    const rendered = renderWithQueryClient(<Harness />);
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);

    expect(writes.map((write) => write.key)).toEqual([
      "navigation:tab-1",
      "navigation",
    ]);
    expect(writes[0].body).toEqual({
      view: "inbox",
      threadId: "thread-1",
    });
    // Both keys go in one batch, each carrying the request source.
    expect(writes.map((write) => write.requestSource)).toEqual([
      "tab-1",
      "tab-1",
    ]);
    expect(writes[0].init).toMatchObject({
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
    });
  });

  it("does not stringify unchanged route state on unrelated rerenders", async () => {
    const { fetchMock } = makeAppStateFetch({});
    vi.stubGlobal("fetch", fetchMock);
    const stringify = vi.spyOn(JSON, "stringify");

    let bump: (() => void) | undefined;

    function Harness() {
      const [, setTick] = React.useState(0);
      bump = () => setTick((tick) => tick + 1);
      useAgentRouteState({
        refetchInterval: false,
        getNavigationState: ({ pathname }) => ({
          view: pathname === "/" ? "home" : pathname.slice(1),
        }),
        getCommandPath: () => null,
      });
      return null;
    }

    const rendered = renderWithQueryClient(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="*" element={<Harness />} />
        </Routes>
      </MemoryRouter>,
    );
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);
    const navigationDedupCallCount = () =>
      stringify.mock.calls.filter(([value]) => {
        if (!value || typeof value !== "object" || Array.isArray(value)) {
          return false;
        }
        return "keys" in value && "state" in value;
      }).length;
    const afterInitialRender = navigationDedupCallCount();

    await act(async () => {
      bump?.();
      await Promise.resolve();
    });

    expect(navigationDedupCallCount()).toBe(afterInitialRender);
  });

  it("updates semantic route state when its callback captures app state", async () => {
    const { fetchMock, writes } = makeAppStateFetch({});
    vi.stubGlobal("fetch", fetchMock);
    let setView: React.Dispatch<React.SetStateAction<string>> | undefined;

    function Harness() {
      const [view, updateView] = React.useState("home");
      setView = updateView;
      useAgentRouteState({
        refetchInterval: false,
        writeDebounceMs: 0,
        getNavigationState: () => ({ view }),
        getCommandPath: () => null,
      });
      return null;
    }

    const rendered = renderWithQueryClient(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="*" element={<Harness />} />
        </Routes>
      </MemoryRouter>,
    );
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);
    expect(writes.map((write) => write.body)).toEqual([{ view: "home" }]);

    await act(async () => {
      setView?.("details");
      await Promise.resolve();
    });
    await act(flush);

    expect(writes.map((write) => write.body)).toEqual([
      { view: "home" },
      { view: "details" },
    ]);
  });

  it("does not permanently deduplicate unserializable navigation states", async () => {
    const { fetchMock } = makeAppStateFetch({});
    vi.stubGlobal("fetch", fetchMock);
    const onError = vi.fn();
    const firstState: { self?: unknown } = {};
    firstState.self = firstState;
    const secondState: { self?: unknown } = {};
    secondState.self = secondState;
    let setState:
      | React.Dispatch<React.SetStateAction<{ self?: unknown }>>
      | undefined;

    function Harness() {
      const [state, updateState] = React.useState(firstState);
      setState = updateState;
      useSemanticNavigationState({
        state,
        navigationKeys: ["navigation"],
        commandKeys: ["navigate"],
        commandRefetchInterval: false,
        onCommand: () => {},
        onError,
      });
      return null;
    }

    const rendered = renderWithQueryClient(<Harness />);
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);
    expect(onError).toHaveBeenCalledTimes(1);

    await act(async () => {
      setState?.(secondState);
      await Promise.resolve();
    });
    await act(flush);

    expect(onError).toHaveBeenCalledTimes(2);
  });

  it("reports an unserializable state once per state, not once per render", async () => {
    const { fetchMock } = makeAppStateFetch({});
    vi.stubGlobal("fetch", fetchMock);
    const onError = vi.fn();
    const circular: { self?: unknown } = {};
    circular.self = circular;
    let rerender: (() => void) | undefined;

    function Harness() {
      const [, bump] = React.useState(0);
      rerender = () => bump((count) => count + 1);
      useSemanticNavigationState({
        state: circular,
        navigationKeys: ["navigation"],
        commandKeys: ["navigate"],
        commandRefetchInterval: false,
        onCommand: () => {},
        onError,
      });
      return null;
    }

    const rendered = renderWithQueryClient(<Harness />);
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);
    expect(onError).toHaveBeenCalledTimes(1);

    for (let i = 0; i < 3; i += 1) {
      await act(async () => {
        rerender?.();
        await Promise.resolve();
      });
      await act(flush);
    }
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("waits for a command-read gate before consuming navigation", async () => {
    const { fetchMock } = makeAppStateFetch({
      "navigate:tab-1": { view: "detail", _writeId: "a" },
    });
    vi.stubGlobal("fetch", fetchMock);
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const beforeCommandRead = vi.fn(() => gate);
    const commands: unknown[] = [];
    function Harness() {
      useSemanticNavigationState({
        state: null,
        commandKeys: ["navigate:tab-1"],
        commandRefetchInterval: false,
        beforeCommandRead,
        onCommand: (command) => commands.push(command),
      });
      return null;
    }
    const rendered = renderWithQueryClient(<Harness />);
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);
    expect(beforeCommandRead).toHaveBeenCalledTimes(1);
    expect(
      fetchMock.mock.calls.some(([url]) =>
        batchedKeys(url)?.includes("navigate:tab-1"),
      ),
    ).toBe(false);
    expect(commands).toEqual([]);
    await act(async () => {
      release();
      await flush();
      await flush();
    });
    expect(commands).toEqual([{ view: "detail", _writeId: "a" }]);
  });

  it("waits again before reading a fallback command key", async () => {
    const { fetchMock } = makeAppStateFetch({});
    vi.stubGlobal("fetch", fetchMock);
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const beforeCommandRead = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockImplementation(() => gate);
    function Harness() {
      useSemanticNavigationState({
        state: null,
        commandKeys: ["navigate:tab-1", "navigate"],
        commandRefetchInterval: false,
        beforeCommandRead,
        onCommand: () => {},
      });
      return null;
    }
    const rendered = renderWithQueryClient(<Harness />);
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);
    await act(flush);
    expect(beforeCommandRead).toHaveBeenCalledTimes(2);
    expect(
      fetchMock.mock.calls.some(([url]) =>
        batchedKeys(url)?.includes("navigate"),
      ),
    ).toBe(false);
    await act(async () => {
      release();
      await flush();
    });
    expect(
      fetchMock.mock.calls.some(([url]) =>
        batchedKeys(url)?.includes("navigate"),
      ),
    ).toBe(true);
  });

  it("does not start a delayed command read after its observer unmounts", async () => {
    const { fetchMock } = makeAppStateFetch({});
    vi.stubGlobal("fetch", fetchMock);
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    function Harness() {
      useSemanticNavigationState({
        state: null,
        commandKeys: ["navigate:tab-1"],
        commandRefetchInterval: false,
        beforeCommandRead: () => gate,
        onCommand: () => {},
      });
      return null;
    }
    const rendered = renderWithQueryClient(<Harness />);
    containers.push(rendered.container);
    await act(flush);
    act(() => rendered.root.unmount());
    await act(async () => {
      release();
      await flush();
    });
    expect(
      fetchMock.mock.calls.some(([url]) =>
        batchedKeys(url)?.includes("navigate:tab-1"),
      ),
    ).toBe(false);
  });

  it("consumes a local tool navigation command on refresh without waiting for polling", async () => {
    const { fetchMock, state } = makeAppStateFetch({});
    vi.stubGlobal("fetch", fetchMock);
    const commands: unknown[] = [];
    function Harness() {
      useSemanticNavigationState({
        state: { view: "editor" },
        browserTabId: "tab-local-refresh",
        commandRefetchInterval: false,
        onCommand: (command) => commands.push(command),
      });
      return null;
    }
    const rendered = renderWithQueryClient(<Harness />);
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);
    await act(flush);
    state["navigate:tab-local-refresh"] = { path: "/settings" };
    state["navigate:other-tab"] = { path: "/other" };
    await act(async () => {
      window.dispatchEvent(new CustomEvent("agentNative:refresh-data"));
      await flush();
    });
    await act(flush);
    // The consumed command's delete goes out on the tick after it's read.
    await act(flush);
    expect(commands).toEqual([{ path: "/settings" }]);
    expect(state["navigate:tab-local-refresh"]).toBeUndefined();
    expect(state["navigate:other-tab"]).toEqual({ path: "/other" });
  });

  it("stops polling for a navigation command while the sync stream is connected and follows its event", async () => {
    vi.useFakeTimers();
    const { fetchMock, state } = makeAppStateFetch({});
    vi.stubGlobal("fetch", fetchMock);
    const commandReads = () =>
      fetchMock.mock.calls.filter(
        ([url, init]) =>
          (init?.method ?? "GET") === "GET" &&
          (batchedKeys(url) ?? [appStateKey(url)]).includes(
            "navigate:tab-stream",
          ),
      ).length;
    const commands: unknown[] = [];
    function Harness() {
      useSemanticNavigationState({
        state: { view: "editor" },
        browserTabId: "tab-stream",
        commandRefetchInterval: 1_000,
        onCommand: (command) => commands.push(command),
      });
      return null;
    }
    const stream = {};
    const rendered = renderWithQueryClient(<Harness />);
    try {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10);
      });
      const afterMount = commandReads();
      await act(async () => {
        reportStreamConnected(stream, true);
        await vi.advanceTimersByTimeAsync(10_000);
      });
      expect(commandReads()).toBe(afterMount);

      state["navigate:tab-stream"] = { path: "/settings" };
      await act(async () => {
        bumpChangeVersion("app-state:navigate:tab-stream", 1);
        await vi.advanceTimersByTimeAsync(10);
      });
      expect(commands).toEqual([{ path: "/settings" }]);

      await act(async () => {
        reportStreamConnected(stream, false);
        await vi.advanceTimersByTimeAsync(3_000);
      });
      expect(commandReads()).toBeGreaterThan(afterMount + 1);
    } finally {
      act(() => rendered.root.unmount());
      rendered.container.remove();
      resetStreamConnectedForTests();
      vi.useRealTimers();
    }
  });

  it("reads a navigation command whose event lands while the first read is in flight", async () => {
    vi.useFakeTimers();
    const { fetchMock, state } = makeAppStateFetch({});
    let releaseFirstRead: () => void = () => {};
    let firstRead = true;
    vi.stubGlobal(
      "fetch",
      async (url: RequestInfo | URL, init?: RequestInit) => {
        const keys = batchedKeys(url) ?? [appStateKey(url)];
        if (
          firstRead &&
          (init?.method ?? "GET") === "GET" &&
          keys.includes("navigate:tab-race")
        ) {
          firstRead = false;
          const response = await fetchMock(url, init);
          await new Promise<void>((resolve) => (releaseFirstRead = resolve));
          return response;
        }
        return fetchMock(url, init);
      },
    );
    const commands: unknown[] = [];
    function Harness() {
      useSemanticNavigationState({
        state: { view: "editor" },
        browserTabId: "tab-race",
        onCommand: (command) => commands.push(command),
      });
      return null;
    }
    reportStreamConnected("race-stream", true);
    const rendered = renderWithQueryClient(<Harness />);
    try {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10);
      });
      state["navigate:tab-race"] = { path: "/settings" };
      await act(async () => {
        bumpChangeVersion("app-state:navigate:tab-race", 1);
        await vi.advanceTimersByTimeAsync(10);
      });
      await act(async () => {
        releaseFirstRead();
        await vi.advanceTimersByTimeAsync(10);
      });
      expect(commands).toEqual([{ path: "/settings" }]);
    } finally {
      act(() => rendered.root.unmount());
      rendered.container.remove();
      resetStreamConnectedForTests();
      vi.useRealTimers();
    }
  });

  it("reads the first available command key and deletes the consumed command", async () => {
    const { deletes, fetchMock } = makeAppStateFetch({
      "navigate:tab-1": { view: "thread", threadId: "thread-2", _writeId: "a" },
      navigate: { view: "thread", threadId: "fallback" },
    });
    vi.stubGlobal("fetch", fetchMock);
    const commands: unknown[] = [];

    function Harness() {
      useSemanticNavigationState({
        state: { view: "inbox" },
        navigationKeys: ["navigation"],
        commandKeys: ["navigate:tab-1", "navigate"],
        requestSource: "tab-1",
        commandRefetchInterval: false,
        onCommand: (command) => commands.push(command),
      });
      return null;
    }

    const rendered = renderWithQueryClient(<Harness />);
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);
    await act(flush);
    // The consumed command's delete goes out on the tick after it's read.
    await act(flush);

    expect(commands).toEqual([
      { view: "thread", threadId: "thread-2", _writeId: "a" },
    ]);
    expect(deletes).toEqual([
      {
        key: "navigate:tab-1",
        init: expect.objectContaining({
          method: "PATCH",
          headers: expect.objectContaining({ "X-Request-Source": "tab-1" }),
        }),
      },
    ]);
    expect(JSON.parse(String(deletes[0]?.init.body))).toEqual({
      expected: commands[0],
      next: null,
    });
    expect(
      fetchMock.mock.calls.some(([url]) => appStateKey(url) === "navigate"),
    ).toBe(false);
  });

  it("forwards the command-read gate through the route wrapper", async () => {
    const { fetchMock } = makeAppStateFetch({
      "navigate:tab-1": { path: "/detail", _writeId: "a" },
    });
    vi.stubGlobal("fetch", fetchMock);
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    function Harness() {
      const location = useLocation();
      useAgentRouteState({
        browserTabId: "tab-1",
        refetchInterval: false,
        beforeCommandRead: () => gate,
        getNavigationState: () => ({ view: "inbox" }),
        getCommandPath: (command: { path: string }) => command.path,
      });
      return <div>{location.pathname}</div>;
    }
    const rendered = renderWithQueryClient(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="*" element={<Harness />} />
        </Routes>
      </MemoryRouter>,
    );
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);
    expect(rendered.container.textContent).toBe("/");
    await act(async () => {
      release();
      await flush();
      await flush();
    });
    expect(rendered.container.textContent).toBe("/detail");
  });

  it("emits the targeted receipt after its route loader and DOM commit", async () => {
    let finishLoading = () => {};
    const loading = new Promise<void>((resolve) => {
      finishLoading = resolve;
    });
    const { fetchMock, writes } = makeAppStateFetch({
      "navigate:tab-1": { view: "detail", id: "123", _writeId: "cmd-1" },
    });
    vi.stubGlobal("fetch", fetchMock);

    function Harness({ tabId }: { tabId: string }) {
      const location = useLocation();
      useAgentRouteState<
        {
          view: string;
          label?: string | null;
        },
        {
          view: string;
          id?: string;
          _writeId?: string;
        }
      >({
        browserTabId: tabId,
        requestSource: tabId,
        refetchInterval: false,
        writeDebounceMs: 0,
        getNavigationState: ({ pathname, searchParams }) => ({
          view: pathname === "/" ? "home" : pathname.slice(1),
          label: searchParams.get("label"),
        }),
        getCommandPath: (command) =>
          command.view === "detail" && command.id
            ? `/detail/${command.id}`
            : null,
      });
      return <div>{`${location.pathname}${location.search}`}</div>;
    }

    const router = createMemoryRouter(
      [
        { path: "/", element: <Harness tabId="tab-1" /> },
        {
          path: "/detail/:id",
          loader: () => loading,
          element: <Harness tabId="tab-1" />,
        },
      ],
      { initialEntries: ["/?label=important"] },
    );
    const rendered = renderWithQueryClient(<RouterProvider router={router} />);
    const other = renderWithQueryClient(
      <MemoryRouter initialEntries={["/"]}>
        <Harness tabId="tab-2" />
      </MemoryRouter>,
    );
    roots.push(rendered.root, other.root);
    containers.push(rendered.container, other.container);
    const settled = vi.fn((_event: Event) => rendered.container.textContent);
    window.addEventListener("agent-native:screen-settled", settled, {
      once: true,
    });

    try {
      await act(flush);
      await act(flush);
      expect(router.state.navigation.state).toBe("loading");
      expect(settled).not.toHaveBeenCalled();
      await act(async () => {
        finishLoading();
        await flush();
      });

      expect(other.container.textContent).toBe("/");
      expect(settled).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          detail: expect.objectContaining({
            type: "agent-native:screen-settled",
            writeId: "cmd-1",
            tabId: "tab-1",
            url: "/detail/123",
          }),
        }),
      );
      expect(settled).toHaveReturnedWith("/detail/123");
    } finally {
      window.removeEventListener("agent-native:screen-settled", settled);
      router.dispose();
    }
    // The second state waits for the first write to land, then goes out.
    await act(flush);
    const targetWrites = writes.filter(
      (write) => write.key === "navigation:tab-1",
    );
    expect(targetWrites.map((write) => write.key)).toEqual([
      "navigation:tab-1",
      "navigation:tab-1",
    ]);
    expect(targetWrites[0].body).toEqual({
      view: "home",
      label: "important",
    });
    expect(targetWrites[1].body).toEqual({
      view: "detail/123",
      label: null,
    });
  });

  it("places the browser tab before the command key in the default cache key", async () => {
    const { fetchMock } = makeAppStateFetch({});
    vi.stubGlobal("fetch", fetchMock);
    let commandQueryKey: readonly unknown[] | undefined;

    function Harness() {
      commandQueryKey = useAgentRouteState({
        browserTabId: "tab-1",
        refetchInterval: false,
        getNavigationState: () => ({ view: "home" }),
        getCommandPath: () => null,
      }).commandQueryKey;
      return null;
    }

    const rendered = renderWithQueryClient(
      <MemoryRouter>
        <Routes>
          <Route path="*" element={<Harness />} />
        </Routes>
      </MemoryRouter>,
    );
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);

    expect(commandQueryKey).toEqual(["navigate-command", "tab-1", "navigate"]);
  });

  it("uses the workspace gateway when a command targets a sibling app", async () => {
    const { fetchMock } = makeAppStateFetch({
      "navigate:tab-1": {
        path: "/seo-application/settings",
        _writeId: "cmd-2",
      },
    });
    const assign = vi.fn();
    const replace = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv(
      "VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([
        { id: "market-research", path: "/market-research" },
        { id: "seo-application", path: "/seo-application" },
      ]),
    );
    vi.stubGlobal("window", {
      addEventListener: window.addEventListener.bind(window),
      removeEventListener: window.removeEventListener.bind(window),
      location: {
        pathname: "/market-research/_agent-native/poll",
        assign,
        replace,
      },
    });

    function Harness() {
      useAgentRouteState({
        browserTabId: "tab-1",
        requestSource: "tab-1",
        refetchInterval: false,
        getNavigationState: ({ pathname }) => ({ view: pathname }),
        getCommandPath: (command: { path?: string }) =>
          command.path
            ? { type: "workspace-app" as const, path: command.path }
            : null,
      });
      return null;
    }

    const rendered = renderWithQueryClient(
      <MemoryRouter initialEntries={["/market-research"]}>
        <Routes>
          <Route path="*" element={<Harness />} />
        </Routes>
      </MemoryRouter>,
    );
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);
    await act(flush);

    expect(assign).toHaveBeenCalledWith("/seo-application/settings");
    expect(replace).not.toHaveBeenCalled();
  });

  it("uses the workspace gateway when its target matches the current local route", async () => {
    const { fetchMock } = makeAppStateFetch({
      "navigate:tab-1": {
        path: "/chat/thread-1",
        _writeId: "cmd-workspace-chat-route",
      },
    });
    const assign = vi.fn();
    const replace = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv(
      "VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([
        { id: "risk", path: "/risk" },
        { id: "chat", path: "/chat" },
      ]),
    );
    vi.stubGlobal("window", {
      addEventListener: window.addEventListener.bind(window),
      removeEventListener: window.removeEventListener.bind(window),
      location: {
        pathname: "/risk/chat/thread-1",
        assign,
        replace,
      },
    });

    function Harness() {
      useAgentRouteState({
        browserTabId: "tab-1",
        requestSource: "tab-1",
        refetchInterval: false,
        getNavigationState: ({ pathname }) => ({ view: pathname }),
        getCommandPath: (command: { path?: string }) =>
          command.path
            ? { type: "workspace-app" as const, path: command.path }
            : null,
      });
      return null;
    }

    const rendered = renderWithQueryClient(
      <MemoryRouter basename="/risk" initialEntries={["/risk/chat/thread-1"]}>
        <Routes>
          <Route path="*" element={<Harness />} />
        </Routes>
      </MemoryRouter>,
    );
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);
    await act(flush);

    expect(assign).toHaveBeenCalledWith("/chat/thread-1");
    expect(replace).not.toHaveBeenCalled();
  });

  it("keeps app-local chat routes local when a sibling app mounts at /chat", async () => {
    const { fetchMock } = makeAppStateFetch({
      "navigate:tab-1": {
        path: "/chat/thread-1",
        _writeId: "cmd-local-chat-route",
      },
    });
    const assign = vi.fn();
    const replace = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv(
      "VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([
        { id: "risk", path: "/risk" },
        { id: "chat", path: "/chat" },
      ]),
    );
    vi.stubGlobal("window", {
      dispatchEvent: vi.fn(),
      parent: { postMessage: vi.fn() },
      addEventListener: window.addEventListener.bind(window),
      removeEventListener: window.removeEventListener.bind(window),
      location: {
        pathname: "/risk/register",
        assign,
        replace,
      },
    });

    function Harness() {
      const location = useLocation();
      useAgentRouteState({
        browserTabId: "tab-1",
        requestSource: "tab-1",
        refetchInterval: false,
        getNavigationState: ({ pathname }) => ({ view: pathname }),
        getCommandPath: (command: { path?: string }) => command.path,
      });
      return <div>{location.pathname}</div>;
    }

    const rendered = renderWithQueryClient(
      <MemoryRouter initialEntries={["/register"]}>
        <Routes>
          <Route path="*" element={<Harness />} />
        </Routes>
      </MemoryRouter>,
    );
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);
    await act(flush);

    expect(rendered.container.textContent).toBe("/chat/thread-1");
    expect(assign).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("prepares shared chat view transitions before navigate commands", async () => {
    const { fetchMock } = makeAppStateFetch({
      "navigate:tab-1": { view: "detail", id: "123", _writeId: "cmd-1" },
    });
    vi.stubGlobal("fetch", fetchMock);
    const prepare = vi.fn();
    window.addEventListener("agentNative.chatViewTransitionPrepare", prepare);

    function Harness() {
      const location = useLocation();
      useAgentRouteState<
        { view: string },
        { view: string; id?: string; _writeId?: string }
      >({
        browserTabId: "tab-1",
        requestSource: "tab-1",
        refetchInterval: false,
        getNavigationState: ({ pathname }) => ({
          view: pathname === "/" ? "home" : pathname.slice(1),
        }),
        getCommandPath: (command) =>
          command.view === "detail" && command.id
            ? `/detail/${command.id}`
            : null,
        agentChatViewTransition: true,
      });
      return <div>{location.pathname}</div>;
    }

    const rendered = renderWithQueryClient(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="*" element={<Harness />} />
        </Routes>
      </MemoryRouter>,
    );
    roots.push(rendered.root);
    containers.push(rendered.container);
    await act(flush);
    await act(flush);

    expect(prepare).toHaveBeenCalledOnce();
    expect(rendered.container.textContent).toBe("/detail/123");
    window.removeEventListener(
      "agentNative.chatViewTransitionPrepare",
      prepare,
    );
  });
});
