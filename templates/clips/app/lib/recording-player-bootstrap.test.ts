// @vitest-environment happy-dom

import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockCallAction = vi.hoisted(() => vi.fn());

vi.mock("@agent-native/core/client/hooks", () => ({
  callAction: (...args: unknown[]) => mockCallAction(...args),
}));

import {
  getClipsRecordingBootstrapScriptBody,
  primeRecordingPlayerDataFromBootstrap,
  recordingPlayerDataQueryKey,
} from "./recording-player-bootstrap";

function runBootstrapScript(options?: {
  actionPath?: string;
  sessionPath?: string;
}) {
  const body = getClipsRecordingBootstrapScriptBody(options);
  // Execute the generated inline head script against the happy-dom window.
  new Function(body)();
}

function clearBootstrapGlobals() {
  const win = window as unknown as Record<string, unknown>;
  delete win.__clipsRecordingBootstrap;
  delete win.__agentNativeSessionBootstrap;
  delete win.__agentNativeSessionBootstrapInvalidation;
  delete win.__agentNativeSessionBootstrapTransport;
  delete win.__agentNativeSessionBootstrapAnsweredAt;
}

describe("recording-player-bootstrap", () => {
  const originalFetch = window.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    clearBootstrapGlobals();
    window.localStorage.clear();
    document.cookie =
      "an_session_hint=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    window.history.replaceState({}, "", "/r/rec-private-1");
  });

  afterEach(() => {
    window.fetch = originalFetch;
    clearBootstrapGlobals();
    window.localStorage.clear();
  });

  it("emits an impersonal static script with no clip IDs or private media URLs", () => {
    const body = getClipsRecordingBootstrapScriptBody({
      actionPath: "/_agent-native/actions/get-recording-player-data",
      sessionPath: "/_agent-native/auth/session",
    });

    expect(body).not.toContain("rec-private-1");
    expect(body).not.toContain("/api/video/");
    expect(body).toContain("an_session_hint");
  });

  it("does not fire any request when the browser has no signed-in session hint", () => {
    const fetchMock = vi.fn();
    window.fetch = fetchMock as unknown as typeof fetch;

    runBootstrapScript({
      actionPath: "/_agent-native/actions/get-recording-player-data",
      sessionPath: "/_agent-native/auth/session",
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(window.__clipsRecordingBootstrap).toBeUndefined();
  });

  it("does not fire on non-recording routes or when an embed token is present", () => {
    document.cookie = "an_session_hint=1; path=/";
    const fetchMock = vi.fn();
    window.fetch = fetchMock as unknown as typeof fetch;

    const paths = {
      actionPath: "/_agent-native/actions/get-recording-player-data",
      sessionPath: "/_agent-native/auth/session",
    };

    window.history.replaceState({}, "", "/library");
    runBootstrapScript(paths);
    expect(fetchMock).not.toHaveBeenCalled();

    window.history.replaceState({}, "", "/share/rec-private-1");
    runBootstrapScript(paths);
    expect(fetchMock).not.toHaveBeenCalled();

    window.history.replaceState(
      {},
      "",
      "/r/rec-private-1?__an_embed_token=tok",
    );
    runBootstrapScript(paths);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("starts session and player-data requests in parallel from head and primes the query cache without duplicate fetches", async () => {
    document.cookie = "an_session_hint=1; path=/";
    const payload = {
      recording: {
        id: "rec-private-1",
        status: "ready",
        visibility: "private",
        videoUrl: "/api/video/rec-private-1",
      },
      role: "owner",
    };

    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
      if (url.includes("/auth/session")) {
        return new Response(JSON.stringify({ email: "owner@example.com" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    window.fetch = fetchMock as unknown as typeof fetch;

    runBootstrapScript({
      actionPath: "/_agent-native/actions/get-recording-player-data",
      sessionPath: "/_agent-native/auth/session",
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/_agent-native/auth/session");
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      "/_agent-native/actions/get-recording-player-data?recordingId=rec-private-1",
    );
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      credentials: "same-origin",
      cache: "no-store",
      priority: "high",
    });

    // Wait for the early fetch to settle before priming.
    await window.__clipsRecordingBootstrap?.promise;

    const queryClient = new QueryClient();
    const primed = primeRecordingPlayerDataFromBootstrap(
      queryClient,
      "rec-private-1",
    );
    expect(primed).toBe(true);
    expect(
      queryClient.getQueryData(recordingPlayerDataQueryKey("rec-private-1")),
    ).toEqual(payload);
    // One-shot consumption: a second prime does not reuse or overwrite cache.
    expect(
      primeRecordingPlayerDataFromBootstrap(queryClient, "rec-private-1"),
    ).toBe(false);
    expect(mockCallAction).not.toHaveBeenCalled();
  });

  it("attaches to an in-flight head request without issuing a second HTTP fetch", async () => {
    document.cookie = "an_session_hint=1; path=/";
    const payload = {
      recording: {
        id: "rec-private-1",
        status: "ready",
        visibility: "private",
        videoUrl: "/api/video/rec-private-1",
      },
      role: "owner",
    };

    let resolvePlayerResponse!: (response: Response) => void;
    const fetchMock = vi.fn((url: string) => {
      if (url.includes("/auth/session")) {
        return Promise.resolve(
          new Response(JSON.stringify({ email: "owner@example.com" }), {
            status: 200,
          }),
        );
      }
      return new Promise<Response>((resolve) => {
        resolvePlayerResponse = resolve;
      });
    });
    window.fetch = fetchMock as unknown as typeof fetch;

    runBootstrapScript({
      actionPath: "/_agent-native/actions/get-recording-player-data",
      sessionPath: "/_agent-native/auth/session",
    });

    const queryClient = new QueryClient();
    expect(
      primeRecordingPlayerDataFromBootstrap(queryClient, "rec-private-1"),
    ).toBe(true);

    resolvePlayerResponse(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await vi.waitFor(() => {
      expect(
        queryClient.getQueryData(recordingPlayerDataQueryKey("rec-private-1")),
      ).toEqual(payload);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(mockCallAction).not.toHaveBeenCalled();
  });

  it("never caches a 403 unauthorized private clip response and leaks no video URL", async () => {
    document.cookie = "an_session_hint=1; path=/";
    let resolveForbidden!: (response: Response) => void;
    const fetchMock = vi.fn((url: string) => {
      if (url.includes("/auth/session")) {
        return Promise.resolve(
          new Response(JSON.stringify({ email: "other@example.com" }), {
            status: 200,
          }),
        );
      }
      return new Promise<Response>((resolve) => {
        resolveForbidden = resolve;
      });
    });
    window.fetch = fetchMock as unknown as typeof fetch;

    runBootstrapScript({
      actionPath: "/_agent-native/actions/get-recording-player-data",
      sessionPath: "/_agent-native/auth/session",
    });

    const queryClient = new QueryClient();
    expect(
      primeRecordingPlayerDataFromBootstrap(queryClient, "rec-private-1"),
    ).toBe(true);

    resolveForbidden(
      new Response(
        JSON.stringify({ error: "No access to recording rec-private-1" }),
        {
          status: 403,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    const queryKey = recordingPlayerDataQueryKey("rec-private-1");
    await vi.waitFor(() => {
      const state = queryClient.getQueryState(queryKey);
      expect(state?.status).toBe("error");
      expect((state?.error as { status?: number } | null)?.status).toBe(403);
    });
    expect(queryClient.getQueryData(queryKey)).toBeUndefined();
    expect(mockCallAction).not.toHaveBeenCalled();
  });

  it("reuses bootstrap data across a pass-through fetch wrapper sharing the same transport", async () => {
    document.cookie = "an_session_hint=1; path=/";
    const payload = {
      recording: {
        id: "rec-private-1",
        status: "ready",
        videoUrl: "/api/video/rec-private-1",
      },
      role: "owner",
    };
    const nativeFetch = vi.fn(
      async () =>
        new Response(JSON.stringify(payload), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    );
    window.fetch = nativeFetch as unknown as typeof fetch;

    runBootstrapScript({
      actionPath: "/_agent-native/actions/get-recording-player-data",
      sessionPath: "/_agent-native/auth/session",
    });
    await window.__clipsRecordingBootstrap?.promise;

    // Simulate client initialization wrapping window.fetch while marking the same underlying transport.
    const wrappedFetch = Object.assign(
      ((...args: Parameters<typeof fetch>) =>
        (nativeFetch as unknown as typeof fetch)(...args)) as typeof fetch,
      { [Symbol.for("agent-native.fetch.transport")]: () => nativeFetch },
    );
    window.fetch = wrappedFetch;

    const queryClient = new QueryClient();
    expect(
      primeRecordingPlayerDataFromBootstrap(queryClient, "rec-private-1"),
    ).toBe(true);
    expect(
      queryClient.getQueryData(recordingPlayerDataQueryKey("rec-private-1")),
    ).toEqual(payload);
  });

  it("discards bootstrap data if the session was invalidated or fetch transport changed", async () => {
    document.cookie = "an_session_hint=1; path=/";
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            recording: {
              id: "rec-private-1",
              videoUrl: "/api/video/rec-private-1",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    );
    window.fetch = fetchMock as unknown as typeof fetch;

    runBootstrapScript({
      actionPath: "/_agent-native/actions/get-recording-player-data",
      sessionPath: "/_agent-native/auth/session",
    });
    await window.__clipsRecordingBootstrap?.promise;

    // Simulate a cross-tab sign-out/account switch before React mounts.
    window.localStorage.setItem(
      "agent-native:session-invalidated",
      "signed-out-marker",
    );

    const queryClient = new QueryClient();
    expect(
      primeRecordingPlayerDataFromBootstrap(queryClient, "rec-private-1"),
    ).toBe(false);
    expect(
      queryClient.getQueryData(recordingPlayerDataQueryKey("rec-private-1")),
    ).toBeUndefined();

    // Also verify a distinct fetch transport (e.g. embed bearer wrapper) discards bootstrap data.
    window.localStorage.clear();
    runBootstrapScript({
      actionPath: "/_agent-native/actions/get-recording-player-data",
      sessionPath: "/_agent-native/auth/session",
    });
    await window.__clipsRecordingBootstrap?.promise;
    window.fetch = Object.assign(vi.fn() as unknown as typeof fetch, {
      [Symbol.for("agent-native.fetch.transport")]: () => "embed-bearer",
    });

    expect(
      primeRecordingPlayerDataFromBootstrap(queryClient, "rec-private-1"),
    ).toBe(false);
    expect(
      queryClient.getQueryData(recordingPlayerDataQueryKey("rec-private-1")),
    ).toBeUndefined();
  });
});
