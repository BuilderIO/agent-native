// @vitest-environment happy-dom
import React, { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  org: { orgId: "org-a", role: "member" } as {
    orgId: string | null;
    role: string;
  } | null,
  orgLoading: false,
  orgError: null as Error | null,
  invalidateQueries: vi.fn(async () => undefined),
  canAdminister: false,
  appPermissionsLoading: false,
  queries: [] as Array<{ name: string; args: unknown }>,
  metricsResult: {} as {
    data?: unknown;
    error?: unknown;
    isLoading?: boolean;
  },
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, options?: { defaultValue?: string }) =>
    options?.defaultValue ?? key,
}));

vi.mock("@agent-native/core/client/org", () => ({
  useOrg: () => ({
    data: state.org,
    isLoading: state.orgLoading,
    error: state.orgError,
  }),
  useAppPermissions: (appId: string | undefined) => ({
    can: (permission: string) =>
      Boolean(appId) && permission === "administer" && state.canAdminister,
    isLoading: Boolean(appId) && state.appPermissionsLoading,
    error: null,
  }),
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: (name: string, args: unknown) => {
    state.queries.push({ name, args });
    if (name === "list-dispatch-usage-metrics") {
      return { isLoading: false, error: null, ...state.metricsResult };
    }
    if (name === "get-dispatch-settings") {
      return {
        data: { enabled: false, approverEmails: [] },
        isError: false,
        refetch: vi.fn(),
      };
    }
    return { data: [], isError: false, isLoading: false, refetch: vi.fn() };
  },
  useActionMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: state.invalidateQueries }),
}));

vi.mock("@agent-native/core/client/agent-chat", () => ({
  sendToAgentChat: vi.fn(),
}));

vi.mock("../../components/dispatch-shell", () => ({
  DispatchShell: ({
    title,
    children,
  }: {
    title: string;
    children: ReactNode;
  }) => <main data-title={title}>{children}</main>,
}));

vi.mock("../../components/layout/Layout", () => ({
  useDispatchExtensions: () => undefined,
}));

import { useAdminNavGroups } from "../../components/admin-navigation";
import ApprovalsRoute from "./approvals";
import AuditRoute from "./audit";
import MetricsRoute from "./metrics";

function NavIds() {
  const groups = useAdminNavGroups();
  return (
    <ul>
      {groups.flatMap((group) =>
        group.items.map((item) => <li key={item.id}>{item.id}</li>),
      )}
    </ul>
  );
}

function personalMetrics(canViewWorkspace: boolean) {
  const totals = {
    costCents: 0,
    calls: 0,
    chatCalls: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    activeUsers: 0,
    chatThreads: 0,
    chatMessages: 0,
    workspaceApps: 0,
  };
  return {
    viewScope: "me",
    selectedUserEmail: null,
    selectedAppId: null,
    availableUsers: [],
    sinceMs: 0,
    sinceDays: 30,
    generatedAt: 0,
    access: {
      viewerEmail: "member@example.com",
      orgId: "org-a",
      role: "member",
      scope: "organization",
      totalUsers: 1,
      canViewWorkspace,
    },
    totals,
    billing: { unit: "usd" },
    daily: [],
    dailyAvailable: false,
    byApp: [],
    byLabel: [],
    byModel: [],
    byUser: [],
    appAccess: [],
    recent: [],
    monthlyByUser: [],
    workspaceAppCreationsByUserMonth: [],
  };
}

describe("Dispatch admin pages for organization members", () => {
  let container: HTMLDivElement;
  let root: Root;

  function render(node: ReactNode, path = "/admin") {
    act(() => {
      root.render(<MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>);
    });
  }

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    state.org = { orgId: "org-a", role: "member" };
    state.orgLoading = false;
    state.orgError = null;
    state.invalidateQueries.mockClear();
    state.canAdminister = false;
    state.appPermissionsLoading = false;
    state.queries.length = 0;
    state.metricsResult = {};
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("shows members a restricted state on Approvals without loading the policy", () => {
    render(<ApprovalsRoute />, "/admin/approvals");

    expect(container.textContent).toContain("Admin access required");
    expect(container.textContent).not.toContain("Approval policy");
    expect(state.queries.map((query) => query.name)).not.toContain(
      "get-dispatch-settings",
    );
  });

  it("shows members a restricted state on Audit without loading events", () => {
    render(<AuditRoute />, "/admin/audit");

    expect(container.textContent).toContain("Admin access required");
    expect(state.queries.map((query) => query.name)).not.toContain(
      "list-dispatch-audit",
    );
  });

  it("gives organization admins the Approval policy controls", () => {
    state.org = { orgId: "org-a", role: "admin" };

    render(<ApprovalsRoute />, "/admin/approvals");

    expect(container.textContent).toContain("Approval policy");
    expect(container.textContent).not.toContain("Admin access required");
  });

  it("gives Dispatch admins the admin pages without an organization admin role", () => {
    state.canAdminister = true;

    render(<AuditRoute />, "/admin/audit");

    expect(container.textContent).not.toContain("Admin access required");
    expect(state.queries.map((query) => query.name)).toContain(
      "list-dispatch-audit",
    );
  });

  it("holds the page on a skeleton while the Dispatch role is loading", () => {
    state.appPermissionsLoading = true;

    render(<ApprovalsRoute />, "/admin/approvals");

    expect(
      container.querySelector("[data-testid='dispatch-admin-gate-loading']"),
    ).not.toBeNull();
    expect(container.textContent).not.toContain("Approval policy");
    expect(container.textContent).not.toContain("Admin access required");
  });

  it("keeps an admin on the page when a background org refetch fails", () => {
    state.org = { orgId: "org-a", role: "admin" };
    state.orgError = new Error("org refetch failed");

    render(<ApprovalsRoute />, "/admin/approvals");

    expect(container.textContent).toContain("Approval policy");
  });

  it("shows an error with no cached org and retries only the access queries", () => {
    state.org = null;
    state.orgError = new Error("org unavailable");

    render(<AuditRoute />, "/admin/audit");

    expect(container.textContent).not.toContain("Admin access required");
    expect(state.queries.map((query) => query.name)).not.toContain(
      "list-dispatch-audit",
    );
    act(() => {
      container.querySelector("button")?.click();
    });
    expect(state.invalidateQueries.mock.calls).toEqual([
      [{ queryKey: ["org-me"] }],
      [{ queryKey: ["org-app-roles"] }],
      [{ queryKey: ["action", "list-app-permissions"] }],
    ]);
  });

  it("hides admin-only pages from a member's admin navigation", () => {
    render(<NavIds />);
    const memberIds = container.textContent;
    for (const id of ["operations", "audit", "approvals"]) {
      expect(memberIds).not.toContain(id);
    }
    expect(memberIds).toContain("metrics");
    expect(memberIds).toContain("identities");
    expect(memberIds).toContain("vault");

    act(() => root.unmount());
    root = createRoot(container);
    state.org = { orgId: "org-a", role: "owner" };
    render(<NavIds />);
    for (const id of ["operations", "audit", "approvals"]) {
      expect(container.textContent).toContain(id);
    }
  });

  it("hides the Workspace usage toggle when the server says the member cannot view it", () => {
    state.metricsResult = { data: personalMetrics(false) };

    render(<MetricsRoute />, "/admin/metrics");

    expect(container.textContent).toContain("Your usage");
    expect(container.querySelector("[aria-label='Usage scope']")).toBeNull();
  });

  it("keeps the Workspace usage toggle for admins", () => {
    state.org = { orgId: "org-a", role: "admin" };
    state.metricsResult = { data: personalMetrics(true) };

    render(<MetricsRoute />, "/admin/metrics");

    expect(
      container.querySelector("[aria-label='Usage scope']")?.textContent,
    ).toContain("Workspace");
  });

  it("explains a workspace usage 403 instead of a generic failure", () => {
    state.metricsResult = {
      error: Object.assign(new Error("Something went wrong. Try again."), {
        status: 403,
      }),
    };

    render(<MetricsRoute />, "/admin/metrics?scope=workspace");

    expect(container.textContent).toContain(
      "Only workspace owners and admins can view workspace usage.",
    );
    expect(container.textContent).not.toContain("Something went wrong");
  });
});
