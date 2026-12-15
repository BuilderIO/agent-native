// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./analytics.js", () => ({ trackEvent: vi.fn() }));
vi.mock("./use-session.js", () => ({
  recheckSessionAfterUnauthorized: vi.fn(),
}));

import {
  ACTION_BROWSER_PERSIST_ALLOW,
  ACTION_BROWSER_PERSIST_HEADER,
} from "../shared/action-browser-persist.js";
import { actionErrorStatus } from "./action-failure-circuit.js";
import { trustedActionQueryCacheBindingPendingContext } from "./action-query-cache-context.js";
import { setAgentNativeApiDisabled } from "./api-surface.js";
import {
  announceSessionInvalidated,
  notifySessionIdentityPublished,
  recordSessionIdentity,
} from "./session-identity.js";
import {
  setActionQueryCacheBindingToken,
  useActionQuery,
} from "./use-action.js";

type Rows = { rows: string[] };
type ProbeProps = {
  name?: string;
  params?: Record<string, unknown>;
  options?: Parameters<typeof useActionQuery<Rows>>[2];
  bindingPending?: boolean;
};

function Probe({
  name = "list-rows",
  params = { tab: "all" },
  options,
}: ProbeProps) {
  const query = useActionQuery<Rows>(name, params, {
    retry: false,
    ...options,
  });
  return (
    <output>
      {query.isError ? actionErrorStatus(query.error) : query.data?.rows.join()}
    </output>
  );
}

function readResponse(rows: string[], allow = true) {
  return Response.json(
    { rows },
    {
      headers: allow
        ? { [ACTION_BROWSER_PERSIST_HEADER]: ACTION_BROWSER_PERSIST_ALLOW }
        : {},
    },
  );
}

describe("useActionQuery list navigation", () => {
  let client: QueryClient;
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  let fetchMock: ReturnType<typeof vi.fn>;
  let finish: (response: Response) => void;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    recordSessionIdentity(
      "viewer-a",
      "org-a",
      "actor-a",
      "viewer-a@example.test",
    );
    setActionQueryCacheBindingToken({});
    client = new QueryClient({
      defaultOptions: { queries: { gcTime: Infinity } },
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    const pending = new Promise<Response>((resolve) => {
      finish = resolve;
    });
    fetchMock = vi
      .fn()
      .mockResolvedValueOnce(readResponse(["old rows"]))
      .mockReturnValue(pending);
    vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith("/_agent-native/ui-capability")) {
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      return fetchMock(input, init);
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    client.clear();
    recordSessionIdentity(undefined);
    notifySessionIdentityPublished(null);
    setActionQueryCacheBindingToken(undefined);
    setAgentNativeApiDisabled(null);
    vi.unstubAllGlobals();
  });

  async function render(props: ProbeProps = {}) {
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <trustedActionQueryCacheBindingPendingContext.Provider
            value={props.bindingPending ?? false}
          >
            <Probe {...props} />
          </trustedActionQueryCacheBindingPendingContext.Provider>
        </QueryClientProvider>,
      ),
    );
  }

  async function showInitialRows(props?: ProbeProps) {
    await render(props);
    await vi.waitFor(() => expect(container.textContent).toBe("old rows"));
  }

  const next = { params: { tab: "pinned" } } satisfies ProbeProps;

  it("keeps verified rows during a tab read without caching them under the new key", async () => {
    await showInitialRows();
    await render(next);
    expect(container.textContent).toBe("old rows");
    expect(
      client.getQueryData(["action", "list-rows", next.params]),
    ).toBeUndefined();

    await act(async () => finish(readResponse(["new rows"])));
    await vi.waitFor(() => expect(container.textContent).toBe("new rows"));
  });

  it.each([
    { name: "list-other-rows", params: next.params },
    { params: { tab: "pinned", channelId: "channel-b" } },
    { ...next, options: { queryKeyScope: ["new-role"] } },
    { ...next, options: { enabled: false } },
    { ...next, options: { enabled: () => false } },
    { ...next, bindingPending: true },
  ] satisfies ProbeProps[])(
    "rechecks the boundary when navigating to %j during an unfinished tab read",
    async (target) => {
      await showInitialRows();
      await render(next);
      expect(container.textContent).toBe("old rows");
      await render(target);
      expect(container.textContent).toBe("");
    },
  );

  it.each([
    { name: "get-row", params: { id: "row-a", tab: "all" } },
    { options: { method: "POST" as const } },
    { options: { beforeSend: async () => {} } },
  ] satisfies ProbeProps[])(
    "requires a compatible list read before carrying rows from %j",
    async (initial: ProbeProps) => {
      await showInitialRows(initial);
      await render({
        ...initial,
        params: {
          ...initial.params,
          tab: "pinned",
          ...(initial.name ? { id: "row-b" } : {}),
        },
      });
      expect(container.textContent).toBe("");
    },
  );

  it("does not reuse a list whose response omitted the browser retention header", async () => {
    fetchMock
      .mockReset()
      .mockResolvedValueOnce(readResponse(["old rows"], false))
      .mockReturnValue(new Promise(() => {}));
    await showInitialRows();
    await render(next);
    expect(container.textContent).toBe("");
  });

  it.each([
    [
      "actor",
      () =>
        recordSessionIdentity(
          "viewer-a",
          "org-a",
          "actor-b",
          "viewer-a@example.test",
        ),
    ],
    [
      "organization",
      () =>
        recordSessionIdentity(
          "viewer-a",
          "org-b",
          "actor-a",
          "viewer-a@example.test",
        ),
    ],
    ["sign-out", () => recordSessionIdentity(null)],
    ["session invalidation", announceSessionInvalidated],
    ["browser binding", () => setActionQueryCacheBindingToken({})],
  ] as const)(
    "drops a visible placeholder after %s changes",
    async (_label, change) => {
      await showInitialRows();
      await render(next);
      expect(container.textContent).toBe("old rows");

      await act(async () => change());
      expect(container.textContent).toBe("");
    },
  );

  it.each([401, 403, 404])(
    "shows a %i refusal and prevents reusing the old list on the next tab",
    async (status) => {
      await showInitialRows();
      await render(next);
      expect(container.textContent).toBe("old rows");

      await act(async () =>
        finish(Response.json({ error: "refused" }, { status })),
      );
      await vi.waitFor(() =>
        expect(container.textContent).toBe(String(status)),
      );

      fetchMock.mockReturnValue(new Promise(() => {}));
      await render({ params: { tab: "recent" } });
      expect(container.textContent).toBe("");
    },
  );

  it("preserves an explicit placeholder and the API-disabled fetch guard", async () => {
    await showInitialRows();
    await render({
      ...next,
      options: { placeholderData: { rows: ["custom rows"] } },
    });
    expect(container.textContent).toBe("custom rows");

    const calls = fetchMock.mock.calls.length;
    await act(async () => setAgentNativeApiDisabled("disabled surface"));
    await render({ params: { tab: "recent" } });
    expect(container.textContent).toBe("");
    expect(fetchMock).toHaveBeenCalledTimes(calls);
  });
});
