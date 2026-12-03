// @vitest-environment happy-dom

import { configureTracking } from "@agent-native/core/client/analytics";
import { setConsentChoice } from "@agent-native/core/client/consent";
import { scrubLocationState } from "@agent-native/core/client/url-scrub";
import { act, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { shouldCaptureContentPath } from "./content-tracking";

const FOLDER_ID = "folder-3f9c2b7e-private-worktree";
const FILE_PATH = "drafts/launch-plan.md";

type Store = typeof import("./working-copies");

const agentUrlStates: string[] = [];
const trackedEvents: string[] = [];

function AgentUrlState() {
  const location = useLocation();
  useEffect(() => {
    agentUrlStates.push(
      JSON.stringify(
        scrubLocationState({
          pathname: location.pathname,
          search: location.search,
          hash: location.hash,
        }),
      ),
    );
  }, [location.pathname, location.search, location.hash]);
  return null;
}

async function mountApp() {
  const root = createRoot(document.createElement("div"));
  await act(async () =>
    root.render(
      <BrowserRouter>
        <AgentUrlState />
        <Routes>
          <Route path="*" element={null} />
        </Routes>
      </BrowserRouter>,
    ),
  );
  return { unmount: async () => act(async () => root.unmount()) };
}

beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  window.sessionStorage.clear();
  agentUrlStates.length = 0;
  trackedEvents.length = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("null")),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

describe("a working copy Desktop opens", () => {
  it("never puts the copy's id or a file path in the URL the agent, tracking or session replay read", async () => {
    (
      window as unknown as { happyDOM: { setURL(url: string): void } }
    ).happyDOM.setURL("https://content.example/page/doc-1");
    vi.resetModules();
    const store: Store = await import("./working-copies");
    store.installWorkingCopyOpenRequests();
    setConsentChoice({ performance: true, targeting: false });
    (
      window as unknown as { __AGENT_NATIVE_GA_GTAG__: unknown }
    ).__AGENT_NATIVE_GA_GTAG__ = (...args: unknown[]) =>
      trackedEvents.push(JSON.stringify(args));
    configureTracking({
      contentCaptureForPath: shouldCaptureContentPath,
      sessionReplay: false,
      errorCapture: false,
      webVitals: false,
      llmConnectionStatus: false,
      authSessionRefresh: false,
    });
    const app = await mountApp();
    await act(() =>
      vi.waitFor(() =>
        expect(trackedEvents.join("\n")).toContain("/page/doc-1"),
      ),
    );

    await act(async () => {
      const state = window.history.state as { idx?: number } | null;
      window.history.pushState(
        { usr: null, key: "desktop", idx: (state?.idx ?? 0) + 1 },
        "",
        `/working-copy#working-copy=${encodeURIComponent(FOLDER_ID)}`,
      );
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    act(() => store.openWorkingCopyPage(FOLDER_ID, FILE_PATH));
    await act(() =>
      vi.waitFor(() =>
        expect(trackedEvents.join("\n")).toContain("/working-copy"),
      ),
    );

    expect(window.location.pathname).toBe("/working-copy");
    expect(window.location.href).not.toContain(FOLDER_ID);
    expect(agentUrlStates.map((body) => JSON.parse(body).pathname)).toContain(
      "/working-copy",
    );
    for (const recorded of [...agentUrlStates, ...trackedEvents]) {
      expect(recorded).not.toContain(FOLDER_ID);
      expect(recorded).not.toContain(encodeURIComponent(FOLDER_ID));
      expect(recorded).not.toContain("launch-plan");
    }
    const selection = window.sessionStorage.getItem(
      "content-working-copy-selection-v1",
    );
    expect(JSON.parse(selection ?? "null")).toEqual({
      folderId: FOLDER_ID,
      path: FILE_PATH,
      mainFolderId: null,
    });
    await app.unmount();
  });

  it("opens the page a new tab names in the fragment, never in the URL's path or query", async () => {
    vi.resetModules();
    const store: Store = await import("./working-copies");
    const url = new URL(
      store.workingCopyOpenRequestUrl(FOLDER_ID, FILE_PATH),
      "https://content.example",
    );
    expect(url.pathname).toBe("/working-copy");
    expect(url.search).toBe("");
    expect(url.hash).toBe(
      `#working-copy=${encodeURIComponent(FOLDER_ID)}&path=${encodeURIComponent(FILE_PATH)}`,
    );

    window.history.replaceState(null, "", `${url.pathname}${url.hash}`);
    vi.resetModules();
    const opened: Store = await import("./working-copies");
    opened.installWorkingCopyOpenRequests();

    expect(window.location.pathname).toBe("/working-copy");
    expect(window.location.hash).toBe("");
    expect(window.location.href).not.toContain(FOLDER_ID);
    expect(window.location.href).not.toContain("launch-plan");
    expect(
      JSON.parse(
        window.sessionStorage.getItem("content-working-copy-selection-v1") ??
          "null",
      ),
    ).toEqual({ folderId: FOLDER_ID, path: FILE_PATH, mainFolderId: null });
  });

  it("takes the copy named on a full page load out of the URL before anything reads it", async () => {
    window.history.replaceState(
      null,
      "",
      `/working-copy#working-copy=${encodeURIComponent(FOLDER_ID)}`,
    );
    vi.resetModules();
    const store: Store = await import("./working-copies");

    store.installWorkingCopyOpenRequests();

    expect(window.location.pathname).toBe("/working-copy");
    expect(window.location.hash).toBe("");
    const app = await mountApp();
    expect(agentUrlStates.length).toBeGreaterThan(0);
    for (const body of agentUrlStates) {
      expect(body).not.toContain(FOLDER_ID);
    }
    expect(shouldCaptureContentPath(window.location.pathname)).toBe(false);
    await app.unmount();
  });
});
