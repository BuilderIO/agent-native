// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React, { act, createContext } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  MemoryRouter,
  UNSAFE_DataRouterStateContext,
  useLocation,
} from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// react-router 8.4 moved `navigation` and `revalidation` off the data router
// state context into a separate UNSAFE_DataRouterNavigationContext. The
// version in this repo's catalog predates it, so stand the new export in.
const { NavigationContext } = vi.hoisted(() => ({
  NavigationContext: { current: null as unknown },
}));
vi.mock("react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router")>();
  const context = createContext<unknown>(undefined);
  NavigationContext.current = context;
  return { ...actual, UNSAFE_DataRouterNavigationContext: context };
});

import { useAgentRouteState } from "./route-state.js";

type NavigationValue = {
  navigation: { state: string };
  revalidation: string;
};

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

function makeFetch(initialState: Record<string, unknown>) {
  const state = { ...initialState };
  return vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    const href = String(url);
    const method = init?.method ?? "GET";
    if (
      method === "POST" &&
      href.endsWith("/_agent-native/application-state")
    ) {
      const { writes } = JSON.parse(String(init?.body)) as {
        writes: Array<{ key: string; value?: unknown; delete?: true }>;
      };
      return jsonResponse({
        results: writes.map((write) => {
          if (write.delete) delete state[write.key];
          else state[write.key] = write.value;
          return { ok: true, value: write.value ?? { ok: true } };
        }),
      });
    }
    if (method !== "GET") {
      const key = href.split("/_agent-native/application-state/")[1] ?? "";
      if (method === "DELETE") delete state[key];
      if (method === "PATCH") {
        const { next } = JSON.parse(String(init?.body));
        if (next === null) delete state[key];
        else state[key] = next;
        return jsonResponse({ changed: true });
      }
      return jsonResponse({ ok: true });
    }
    const batch = href.split("/_agent-native/application-state?keys=")[1];
    if (batch !== undefined) {
      const keys = batch.split(",").map(decodeURIComponent);
      const values: Record<string, unknown> = {};
      for (const key of keys) if (key in state) values[key] = state[key];
      return jsonResponse({
        values,
        missing: keys.filter((key) => !(key in values)),
      });
    }
    const key = href.split("/_agent-native/application-state/")[1] ?? "";
    return jsonResponse(state[key] ?? null);
  });
}

// The 8.4+ shape of the state context: no `navigation`, no `revalidation`.
const stateContextValue = {
  historyAction: "POP",
  location: { pathname: "/" },
  matches: [],
  initialized: true,
  blockers: new Map(),
} as unknown;

function Harness() {
  const location = useLocation();
  useAgentRouteState<{ view: string }, { view: string; _writeId?: string }>({
    browserTabId: "tab-1",
    requestSource: "tab-1",
    refetchInterval: false,
    writeDebounceMs: 0,
    getNavigationState: ({ pathname }) => ({ view: pathname }),
    getCommandPath: (command) =>
      command.view === "detail" ? "/detail/123" : null,
  });
  return <div>{location.pathname}</div>;
}

describe("useAgentRouteState with the react-router 8.4 navigation context", () => {
  const roots: Root[] = [];
  const containers: HTMLDivElement[] = [];

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(() => {
    for (const root of roots.splice(0)) act(() => root.unmount());
    for (const container of containers.splice(0)) container.remove();
    vi.unstubAllGlobals();
  });

  function render(navigation: NavigationValue) {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    roots.push(root);
    containers.push(container);
    const Navigation = (NavigationContext.current as React.Context<unknown>)
      .Provider;
    const element = (nav: NavigationValue) => (
      <QueryClientProvider client={queryClient}>
        <UNSAFE_DataRouterStateContext.Provider
          value={stateContextValue as never}
        >
          <Navigation value={nav}>
            <MemoryRouter initialEntries={["/"]}>
              <Harness />
            </MemoryRouter>
          </Navigation>
        </UNSAFE_DataRouterStateContext.Provider>
      </QueryClientProvider>
    );
    act(() => root.render(element(navigation)));
    return {
      container,
      rerender: (nav: NavigationValue) => act(() => root.render(element(nav))),
    };
  }

  it("does not crash when the state context has no navigation, and settles once the navigation context is idle", async () => {
    vi.stubGlobal(
      "fetch",
      makeFetch({ "navigate:tab-1": { view: "detail", _writeId: "cmd-1" } }),
    );
    const settled = vi.fn();
    window.addEventListener("agent-native:screen-settled", settled);
    try {
      const rendered = render({
        navigation: { state: "idle" },
        revalidation: "idle",
      });
      await act(flush);
      await act(flush);
      expect(rendered.container.textContent).toBe("/detail/123");
      expect(settled).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          detail: expect.objectContaining({ writeId: "cmd-1" }),
        }),
      );
    } finally {
      window.removeEventListener("agent-native:screen-settled", settled);
    }
  });

  it("holds the receipt while the navigation context is still loading", async () => {
    vi.stubGlobal(
      "fetch",
      makeFetch({ "navigate:tab-1": { view: "detail", _writeId: "cmd-2" } }),
    );
    const settled = vi.fn();
    window.addEventListener("agent-native:screen-settled", settled);
    try {
      const rendered = render({
        navigation: { state: "loading" },
        revalidation: "idle",
      });
      await act(flush);
      await act(flush);
      expect(rendered.container.textContent).toBe("/detail/123");
      expect(settled).not.toHaveBeenCalled();
      rendered.rerender({
        navigation: { state: "idle" },
        revalidation: "idle",
      });
      await act(flush);
      expect(settled).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          detail: expect.objectContaining({ writeId: "cmd-2" }),
        }),
      );
    } finally {
      window.removeEventListener("agent-native:screen-settled", settled);
    }
  });
});
