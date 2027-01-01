// @vitest-environment happy-dom

import type { OrgInfo } from "@agent-native/core/org/types";
import {
  IsRestoringProvider,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setAgentNativeApiDisabled } from "../api-surface.js";
import { notifySessionInvalidated } from "../use-session.js";
import {
  useAcceptInvitation,
  useAppCapabilities,
  useCreateOrg,
  useDeleteOrg,
  useGrantOrgPermission,
  useJoinByDomain,
  useOrg,
  useOrgInvitations,
  useOrgMembers,
  useOrgPermissions,
  useOrgRole,
  useRevokeOrgPermission,
  useSetWorkspaceAppAccess,
  useSwitchOrg,
} from "./hooks.js";

vi.mock("../use-session.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../use-session.js")>()),
  notifySessionInvalidated: vi.fn(() => Promise.resolve()),
}));

const org: OrgInfo = {
  email: "admin@example.test",
  orgId: "org-1",
  orgName: "Example team",
  role: "admin",
  orgs: [],
  pendingInvitations: [],
  domainMatches: [],
  allowedDomain: "example.test",
  workspaceUrl: null,
  requiredAuthProvider: "google",
};

describe("useOrgMembers", () => {
  let container: HTMLDivElement;
  let queryClient: QueryClient;
  let root: Root;

  beforeEach(() => {
    setAgentNativeApiDisabled(null);
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
    setAgentNativeApiDisabled(null);
    vi.unstubAllGlobals();
  });

  it("normalizes member search into the request and cache key", async () => {
    queryClient.setQueryData(["org-me"], org);
    const fetchMock = vi.fn(async () =>
      Response.json({
        members: [],
        totalCount: 0,
        hasMore: false,
        nextOffset: null,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    function Probe() {
      useOrgMembers(25, "  MoRgAn@Example.Test ");
      return null;
    }

    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <Probe />
        </QueryClientProvider>,
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toBe(
      "/_agent-native/org/members?limit=25&offset=25&search=morgan%40example.test",
    );
    expect(init).toMatchObject({ credentials: "include" });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(
      queryClient.getQueryState([
        "org-members",
        "org-1",
        25,
        "morgan@example.test",
      ]),
    ).toBeDefined();
  });

  it("does not fetch the active org when the query is disabled", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    function Probe() {
      useOrg({ enabled: false });
      return null;
    }

    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <Probe />
        </QueryClientProvider>,
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not fetch org APIs while the surface is disabled", async () => {
    const fetchMock = vi.fn(async () => Response.json(org));
    vi.stubGlobal("fetch", fetchMock);
    setAgentNativeApiDisabled("builder shell canvas");

    function Probe() {
      useOrg();
      return null;
    }

    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <Probe />
        </QueryClientProvider>,
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(queryClient.getQueryState(["org-me"])).toMatchObject({
      error: null,
      fetchFailureCount: 0,
      fetchStatus: "idle",
      status: "pending",
    });
  });

  it("keeps dependent org queries idle when cached org data exists but the API is disabled", async () => {
    queryClient.setQueryData(["org-me"], org);
    const fetchMock = vi.fn(async () => Response.json(org));
    vi.stubGlobal("fetch", fetchMock);
    setAgentNativeApiDisabled("builder shell canvas");

    function Probe() {
      useOrg();
      useOrgMembers();
      useOrgInvitations();
      return null;
    }

    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <Probe />
        </QueryClientProvider>,
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(queryClient.getQueryState(["org-me"])).toMatchObject({
      error: null,
      fetchStatus: "idle",
      status: "success",
    });
    expect(
      queryClient.getQueryState(["org-members", "org-1", 0, ""]),
    ).toMatchObject({
      error: null,
      fetchFailureCount: 0,
      fetchStatus: "idle",
      status: "pending",
    });
    expect(
      queryClient.getQueryState(["org-invitations", "org-1"]),
    ).toMatchObject({
      error: null,
      fetchFailureCount: 0,
      fetchStatus: "idle",
      status: "pending",
    });
  });

  it("reads the current API-surface state when a mounted org query reruns", async () => {
    const fetchMock = vi.fn(async () => Response.json(org));
    vi.stubGlobal("fetch", fetchMock);
    setAgentNativeApiDisabled("builder shell canvas");

    function Probe() {
      useOrg();
      return null;
    }

    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <Probe />
        </QueryClientProvider>,
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(queryClient.getQueryState(["org-me"])).toMatchObject({
      error: null,
      fetchFailureCount: 0,
      fetchStatus: "idle",
      status: "pending",
    });
    expect(fetchMock).not.toHaveBeenCalled();

    setAgentNativeApiDisabled(null);
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ["org-me"] });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe("/_agent-native/org/me");
    expect(queryClient.getQueryData(["org-me"])).toEqual(org);
  });

  it("still fetches the active org while the surface is enabled", async () => {
    const fetchMock = vi.fn(async () => Response.json(org));
    vi.stubGlobal("fetch", fetchMock);

    function Probe() {
      useOrg();
      return null;
    }

    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <Probe />
        </QueryClientProvider>,
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe("/_agent-native/org/me");
  });

  it("refetches org-scoped queries only after the session re-read resolves", async () => {
    let finishSessionRead!: () => void;
    vi.mocked(notifySessionInvalidated).mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finishSessionRead = resolve;
      }),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ success: true })),
    );
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    let switchOrg!: (orgId: string) => Promise<unknown>;

    function Probe() {
      switchOrg = useSwitchOrg().mutateAsync;
      return null;
    }

    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <Probe />
        </QueryClientProvider>,
      );
    });

    let switching!: Promise<unknown>;
    await act(async () => {
      switching = switchOrg("org-2");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(notifySessionInvalidated).toHaveBeenCalledTimes(1);
    expect(invalidate).not.toHaveBeenCalled();

    await act(async () => {
      finishSessionRead();
      await switching;
    });
    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["useCreateOrg", () => useCreateOrg().mutateAsync, "New team"],
    ["useAcceptInvitation", () => useAcceptInvitation().mutateAsync, "inv-1"],
    ["useJoinByDomain", () => useJoinByDomain().mutateAsync, "org-2"],
    ["useDeleteOrg", () => useDeleteOrg().mutateAsync, "Example team"],
  ] as const)(
    "%s re-reads the session before refetching, since the server changed the active org",
    async (_name, useMutate, arg) => {
      vi.mocked(notifySessionInvalidated).mockClear();
      let finishSessionRead!: () => void;
      vi.mocked(notifySessionInvalidated).mockReturnValueOnce(
        new Promise<void>((resolve) => {
          finishSessionRead = resolve;
        }),
      );
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => Response.json({ success: true })),
      );
      const invalidate = vi.spyOn(queryClient, "invalidateQueries");
      let mutate!: (value: string) => Promise<unknown>;

      function Probe() {
        mutate = useMutate();
        return null;
      }

      await act(async () => {
        root.render(
          <QueryClientProvider client={queryClient}>
            <Probe />
          </QueryClientProvider>,
        );
      });

      let running!: Promise<unknown>;
      await act(async () => {
        running = mutate(arg);
        await vi.waitFor(() =>
          expect(notifySessionInvalidated).toHaveBeenCalledTimes(1),
        );
      });
      expect(invalidate).not.toHaveBeenCalled();

      await act(async () => {
        finishSessionRead();
        await running;
      });
      expect(invalidate).toHaveBeenCalledTimes(1);
    },
  );

  it("runs the persisted callback before ordered refresh without skipping refresh on callback errors", async () => {
    const order: string[] = [];
    let finishSessionRead!: () => void;
    vi.mocked(notifySessionInvalidated).mockImplementationOnce(() => {
      order.push("session");
      return new Promise<void>((resolve) => {
        finishSessionRead = resolve;
      });
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        order.push("put");
        return Response.json({ success: true });
      }),
    );
    const invalidate = vi
      .spyOn(queryClient, "invalidateQueries")
      .mockImplementation(async () => {
        order.push("invalidate");
      });
    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    let switchOrg!: (orgId: string) => Promise<unknown>;

    function Probe() {
      switchOrg = useSwitchOrg({
        onPersisted: () => {
          order.push("persisted");
          throw new Error("test callback failure");
        },
      }).mutateAsync;
      return null;
    }

    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <Probe />
        </QueryClientProvider>,
      );
    });

    let switching!: Promise<unknown>;
    await act(async () => {
      switching = switchOrg("org-2");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(order).toEqual(["put", "persisted", "session"]);
    expect(invalidate).not.toHaveBeenCalled();

    await act(async () => {
      finishSessionRead();
      await switching;
    });

    expect(order).toEqual(["put", "persisted", "session", "invalidate"]);
    expect(logError).toHaveBeenCalledWith(
      "The organization persistence callback failed.",
    );
    logError.mockRestore();
  });
});

describe("useOrg while the action cache restore holds queries", () => {
  let container: HTMLDivElement;
  let queryClient: QueryClient;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
    vi.unstubAllGlobals();
  });

  it("reports the org as loading, not as absent, until the held query fetches it", async () => {
    const fetchMock = vi.fn(async () => Response.json(org));
    vi.stubGlobal("fetch", fetchMock);
    const seen: Array<{
      isLoading: boolean;
      isInitialLoading: boolean;
      orgId?: string;
    }> = [];

    function Probe() {
      const result = useOrg();
      seen.push({
        isLoading: result.isLoading,
        isInitialLoading: result.isInitialLoading,
        orgId: result.data?.orgId,
      });
      return null;
    }

    const render = (restoring: boolean) =>
      root.render(
        <QueryClientProvider client={queryClient}>
          <IsRestoringProvider value={restoring}>
            <Probe />
          </IsRestoringProvider>
        </QueryClientProvider>,
      );

    await act(async () => render(true));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(seen.at(-1)).toEqual({
      isLoading: true,
      isInitialLoading: true,
      orgId: undefined,
    });

    await act(async () => render(false));
    await vi.waitFor(() => expect(seen.at(-1)?.orgId).toBe("org-1"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(seen.at(-1)).toEqual({
      isLoading: false,
      isInitialLoading: false,
      orgId: "org-1",
    });
  });
});

describe("useOrgRole invite permission", () => {
  let container: HTMLDivElement;
  let queryClient: QueryClient;
  let root: Root;

  beforeEach(() => {
    setAgentNativeApiDisabled(null);
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
    vi.unstubAllGlobals();
  });

  async function readCanInvite(info: OrgInfo): Promise<boolean> {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(info)),
    );
    const seen: Array<boolean | undefined> = [];
    function Probe() {
      const result = useOrgRole();
      seen.push(result.org ? result.canInviteMembers : undefined);
      return null;
    }
    await act(async () =>
      root.render(
        <QueryClientProvider client={queryClient}>
          <Probe />
        </QueryClientProvider>,
      ),
    );
    await vi.waitFor(() => expect(seen.at(-1)).not.toBeUndefined());
    return seen.at(-1) as boolean;
  }

  it("matches the server-resolved permission for a member", async () => {
    expect(
      await readCanInvite({ ...org, role: "member", canInviteMembers: true }),
    ).toBe(true);
  });

  it("matches a server denial even for an admin-looking role", async () => {
    expect(
      await readCanInvite({ ...org, role: "admin", canInviteMembers: false }),
    ).toBe(false);
  });

  it("falls back to admin-only when the server sent no resolved value", async () => {
    expect(await readCanInvite({ ...org, role: "member" })).toBe(false);
    queryClient.clear();
    expect(await readCanInvite({ ...org, role: "admin" })).toBe(true);
  });
});

describe("org permissions hooks", () => {
  let container: HTMLDivElement;
  let queryClient: QueryClient;
  let root: Root;

  beforeEach(() => {
    setAgentNativeApiDisabled(null);
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
    vi.unstubAllGlobals();
  });

  it("loads capabilities for an app, handles undefined appId, and reports errors", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("list-org-permissions")) {
        return Response.json({
          orgId: "org-1",
          isAdmin: true,
          caller: {
            email: "alice@example.test",
            orgRole: "member",
            capabilitiesByApp: {
              forms: {
                canAccess: true,
                roles: ["editor"],
                permissions: ["forms.edit"],
              },
            },
          },
          catalog: [
            {
              appId: "forms",
              label: "Forms",
              typeName: "app_forms",
              defaultOrgAccess: "admins-only",
              allowOrgAdmins: true,
              relations: [],
              legacyRoleAliases: {},
            },
          ],
          entitlements: [],
          bindings: [],
          members: [],
          groups: [],
        });
      }
      return Response.json({ ok: true });
    });
    vi.stubGlobal("fetch", fetchMock);

    let captured!: ReturnType<typeof useAppCapabilities>;
    let empty!: ReturnType<typeof useAppCapabilities>;
    let orgPerms!: ReturnType<typeof useOrgPermissions>;

    function Probe() {
      captured = useAppCapabilities("forms");
      empty = useAppCapabilities(undefined);
      orgPerms = useOrgPermissions({ appId: "forms" });
      return null;
    }

    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <Probe />
        </QueryClientProvider>,
      );
    });
    await vi.waitFor(() => expect(captured.isLoading).toBe(false));

    expect(captured.appId).toBe("forms");
    expect(captured.canAccess).toBe(true);
    expect(captured.roles).toEqual(["editor"]);
    expect(captured.permissions).toEqual(["forms.edit"]);
    expect(captured.hasCatalogEntry).toBe(true);
    expect(captured.can("forms.edit")).toBe(true);
    expect(captured.can("forms.delete")).toBe(false);
    expect(captured.error).toBeNull();
    expect(orgPerms.data?.orgId).toBe("org-1");

    const requestedUrls = fetchMock.mock.calls.map(([input]) => String(input));
    expect(
      requestedUrls.some(
        (url) =>
          url.includes("list-org-permissions") &&
          url.includes("capabilitiesOnly=true"),
      ),
    ).toBe(true);
    expect(
      requestedUrls.some(
        (url) =>
          url.includes("list-org-permissions") &&
          url.includes("appId=forms") &&
          !url.includes("capabilitiesOnly"),
      ),
    ).toBe(true);

    expect(empty.appId).toBe("");
    expect(empty.canAccess).toBe(false);
    expect(empty.roles).toEqual([]);
    expect(empty.permissions).toEqual([]);
    expect(empty.hasCatalogEntry).toBe(false);
    expect(empty.can("forms.edit")).toBe(false);

    queryClient.clear();
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "boom" }), { status: 500 }),
    );
    function ErrorProbe() {
      captured = useAppCapabilities("broken");
      return null;
    }
    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <ErrorProbe />
        </QueryClientProvider>,
      );
    });
    await vi.waitFor(() => expect(captured.error).not.toBeNull());
    expect(captured.canAccess).toBe(false);
    expect(captured.hasCatalogEntry).toBe(false);
  });

  it("invalidates permission and workspace-app caches after grant, revoke, and access mutations", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ ok: true })),
    );
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    let grant!: ReturnType<typeof useGrantOrgPermission>;
    let revoke!: ReturnType<typeof useRevokeOrgPermission>;
    let setAccess!: ReturnType<typeof useSetWorkspaceAppAccess>;

    function Probe() {
      grant = useGrantOrgPermission();
      revoke = useRevokeOrgPermission();
      setAccess = useSetWorkspaceAppAccess();
      return null;
    }

    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <Probe />
        </QueryClientProvider>,
      );
    });

    await act(async () => {
      await grant.mutateAsync({
        appId: "forms",
        role: "editor",
        principalType: "user",
        principalId: "a@example.test",
      });
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["action", "list-org-permissions"],
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["action", "list-workspace-app-access"],
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["org-app-roles"] });

    invalidate.mockClear();
    await act(async () => {
      await revoke.mutateAsync({
        appId: "forms",
        role: "editor",
        principalType: "user",
        principalId: "a@example.test",
      });
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["action", "list-org-permissions"],
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["action", "list-workspace-app-access"],
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["org-app-roles"] });

    invalidate.mockClear();
    await act(async () => {
      await setAccess.mutateAsync({ appId: "forms", mode: "all" });
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["action", "list-workspace-app-access"],
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["action", "list-org-permissions"],
    });
  });
});
