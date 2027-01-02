// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const mutation = () => ({
    error: null as Error | null,
    isPending: false,
    variables: undefined as unknown,
    mutate: vi.fn(),
    reset: vi.fn(),
    onPersisted: undefined as ((orgId: string | null) => void) | undefined,
  });
  type MutateOptions = {
    onError?: () => void;
    onSuccess?: () => void;
    onSettled?: () => void;
  };
  const succeed = (_value: unknown, options?: MutateOptions) => {
    options?.onSuccess?.();
    options?.onSettled?.();
  };
  return {
    navigate: vi.fn(),
    useOrg: vi.fn(),
    useSession: vi.fn(),
    useDemoModeStatus: vi.fn(),
    useActionQuery: vi.fn(),
    useAvatarUrl: vi.fn(),
    switchOrg: mutation(),
    createOrg: mutation(),
    acceptInvitation: mutation(),
    joinByDomain: mutation(),
    succeed,
  };
});

vi.mock("react-router", () => ({
  Link: ({
    to,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) => (
    <a href={to} {...props} />
  ),
  useNavigate: () => mocks.navigate,
}));

vi.mock("@agent-native/core/client/org", () => ({
  useAcceptInvitation: () => mocks.acceptInvitation,
  useCreateOrg: () => mocks.createOrg,
  useJoinByDomain: () => mocks.joinByDomain,
  useOrg: mocks.useOrg,
  // The workspace menu header reads the member count through this hook.
  useOrgMembers: () => ({ data: { totalCount: 3 }, isLoading: false }),
  useSwitchOrg: (options?: {
    onPersisted?: (orgId: string | null) => void;
  }) => {
    mocks.switchOrg.onPersisted = options?.onPersisted;
    return mocks.switchOrg;
  },
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: mocks.useActionQuery,
  useAvatarUrl: mocks.useAvatarUrl,
  useDemoModeStatus: mocks.useDemoModeStatus,
  useSession: mocks.useSession,
}));

vi.mock("@agent-native/core/client/i18n", async () => {
  const english = (await import("../i18n/catalogs/en-US.js")).default as Record<
    string,
    string
  >;
  return {
    useT:
      () =>
      (key: string, options?: Record<string, unknown>): string => {
        const message =
          (key.startsWith("agentChat.")
            ? english[key.slice("agentChat.".length)]
            : undefined) ??
          (options?.defaultValue as string | undefined) ??
          key;
        return message.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
          String(options?.[name] ?? ""),
        );
      },
  };
});

import { BuilderCreditNotice, OrgSwitcher } from "./OrgSwitcher.js";

const ownerOrg = {
  email: "owner@example.com",
  orgId: "org-1",
  orgName: "Acme",
  orgs: [
    { orgId: "org-1", orgName: "Acme", role: "owner" },
    { orgId: "org-2", orgName: "Globex", role: "member" },
  ],
  domainMatches: [],
  pendingInvitations: [],
  role: "owner",
};

describe("OrgSwitcher (account menu)", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.useOrg.mockReset();
    mocks.useSession.mockReset();
    mocks.useDemoModeStatus.mockReset();
    mocks.navigate.mockReset();
    mocks.useActionQuery.mockReset();
    mocks.useAvatarUrl.mockReset();
    for (const mutation of [
      mocks.switchOrg,
      mocks.createOrg,
      mocks.acceptInvitation,
      mocks.joinByDomain,
    ]) {
      mutation.error = null;
      mutation.isPending = false;
      mutation.variables = undefined;
      mutation.mutate.mockReset();
      mutation.mutate.mockImplementation(mocks.succeed);
      mutation.reset.mockReset();
      mutation.onPersisted = undefined;
    }
    mocks.useSession.mockReturnValue({
      session: { email: "owner@example.com", name: "Session Name" },
      isLoading: false,
    });
    mocks.useActionQuery.mockReturnValue({
      data: { email: "owner@example.com", name: "Olivia Owner" },
    });
    mocks.useAvatarUrl.mockReturnValue(null);
    mocks.useDemoModeStatus.mockReturnValue({
      enabled: false,
      forced: false,
      isLoading: false,
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
  });

  function render(ui: React.ReactElement) {
    act(() => {
      root.render(ui);
    });
  }

  function trigger() {
    const button = container.querySelector<HTMLButtonElement>("button");
    expect(button).not.toBeNull();
    return button!;
  }

  function creditNotice() {
    const button = container.querySelector<HTMLButtonElement>(
      'button[aria-label*="Builder credits"]',
    );
    expect(button).not.toBeNull();
    return button!;
  }

  function openMenu() {
    const button = trigger();
    act(() => {
      button.dispatchEvent(
        new MouseEvent("pointerdown", {
          bubbles: true,
          button: 0,
          cancelable: true,
        }),
      );
    });
    expect(button.getAttribute("aria-expanded")).toBe("true");
    return document.body.querySelector<HTMLElement>('[role="menu"]')!;
  }

  function menuItems() {
    return Array.from(
      document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    );
  }

  function menuItemLabels() {
    return menuItems().map((item) => item.textContent?.trim() ?? "");
  }

  function findItem(label: string) {
    const item = menuItems().find((element) =>
      element.textContent?.includes(label),
    );
    expect(item, `menu item "${label}"`).toBeDefined();
    return item!;
  }

  async function select(label: string) {
    const item = findItem(label);
    await act(async () => {
      item.click();
      await Promise.resolve();
    });
  }

  it("renders a disabled loading placeholder while organization data loads", () => {
    mocks.useOrg.mockReturnValue({ data: undefined, isLoading: true });

    render(<OrgSwitcher />);

    const button = trigger();
    expect(button.disabled).toBe(true);
    expect(button.getAttribute("aria-label")).toBe("Loading account");
    expect(button.className).toContain("animate-pulse");
    expect(button.className).toContain("flex-1");
    expect(button.querySelector(".rounded-full")).not.toBeNull();
  });

  it("keeps the compact trigger shape while organization data loads", () => {
    mocks.useOrg.mockReturnValue({ data: undefined, isLoading: true });

    render(<OrgSwitcher compact />);

    const button = trigger();
    expect(button.className).toContain("justify-center");
    expect(button.className).not.toContain("flex-1");
    expect(button.querySelector("span")?.className).toContain("rounded-full");
  });

  it("shows the avatar, profile name, and organization on the trigger", () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });

    render(<OrgSwitcher />);

    const button = trigger();
    expect(button.getAttribute("aria-label")).toBe("Olivia Owner, Acme");
    expect(button.parentElement?.className).toContain("flex-1");
    expect(button.textContent).toContain("OO");
    expect(button.textContent).toContain("Olivia Owner");
    expect(button.textContent).toContain("Acme");
    expect(mocks.useAvatarUrl).toHaveBeenCalledWith("owner@example.com");
  });

  it("falls back to the session name, then the email, for the trigger name", () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });
    mocks.useActionQuery.mockReturnValue({ data: undefined });

    render(<OrgSwitcher />);
    expect(trigger().textContent).toContain("Session Name");

    mocks.useSession.mockReturnValue({ session: null, isLoading: false });
    render(<OrgSwitcher />);
    expect(trigger().textContent).toContain("Owner");
  });

  it("labels the trigger Personal when the user has no active organization", () => {
    mocks.useOrg.mockReturnValue({
      data: {
        ...ownerOrg,
        orgId: null,
        orgName: null,
        role: null,
        orgs: [],
      },
      isLoading: false,
    });

    render(<OrgSwitcher />);

    expect(trigger().getAttribute("aria-label")).toBe("Olivia Owner, Personal");
    openMenu();
    expect(menuItemLabels()).not.toContain("Personal");
    expect(mocks.switchOrg.mutate).not.toHaveBeenCalled();
  });

  it("moves a member with no active organization back to their first one", () => {
    mocks.useOrg.mockReturnValue({
      data: { ...ownerOrg, orgId: null, orgName: null, role: null },
      isLoading: false,
    });

    render(<OrgSwitcher />);
    render(<OrgSwitcher />);

    expect(mocks.switchOrg.mutate).toHaveBeenCalledWith(
      "org-1",
      expect.any(Object),
    );
    expect(mocks.switchOrg.mutate).toHaveBeenCalledTimes(1);
  });

  it("retries a failed move on the next organization fetch, not on re-render", () => {
    const stuck = { ...ownerOrg, orgId: null, orgName: null, role: null };
    mocks.switchOrg.mutate.mockImplementationOnce(
      (_orgId: unknown, options?: { onError?: () => void }) => {
        options?.onError?.();
      },
    );
    mocks.useOrg.mockReturnValue({
      data: stuck,
      isLoading: false,
      dataUpdatedAt: 1,
    });

    render(<OrgSwitcher />);
    render(<OrgSwitcher />);
    expect(mocks.switchOrg.mutate).toHaveBeenCalledTimes(1);

    mocks.useOrg.mockReturnValue({
      data: { ...stuck },
      isLoading: false,
      dataUpdatedAt: 2,
    });
    render(<OrgSwitcher />);

    expect(mocks.switchOrg.mutate).toHaveBeenCalledTimes(2);
    expect(mocks.switchOrg.mutate).toHaveBeenLastCalledWith(
      "org-1",
      expect.any(Object),
    );
  });

  it("keeps the compact trigger to the avatar, with name and org in the tooltip", () => {
    mocks.useOrg.mockReturnValue({
      data: {
        email: "brent@builder.io",
        orgId: "personal",
        orgName: "Brent's workspace",
        orgs: [
          { orgId: "personal", orgName: "Brent's workspace", role: "owner" },
        ],
        domainMatches: [{ orgId: "builder_io", orgName: "Builder.io" }],
        pendingInvitations: [],
        role: "owner",
      },
      isLoading: false,
    });
    mocks.useActionQuery.mockReturnValue({ data: { name: "Brent Locks" } });

    render(<OrgSwitcher compact />);

    const button = trigger();
    expect(button.getAttribute("aria-label")).toBe(
      "Brent Locks, Brent's workspace",
    );
    expect(button.parentElement?.className).not.toContain("flex-1");
    expect(button.textContent).toBe("BL");
    expect(button.getAttribute("title")).toBeNull();
    // The menu trigger stays on the button while the tooltip anchors to its
    // wrapper, so each popper owns a separate ref target.
    expect(button.getAttribute("aria-haspopup")).toBe("menu");

    act(() => {
      button.focus();
    });
    const tooltip = Array.from(
      document.querySelectorAll('[role="tooltip"]'),
    ).map((node) => node.textContent);
    expect(tooltip.join(" ")).toContain("Brent Locks");
    expect(tooltip.join(" ")).toContain("Brent's workspace");

    openMenu();
    expect(menuItemLabels().some((label) => label.includes("Builder.io"))).toBe(
      true,
    );
  });

  it("lets expanded reserved space fill the sidebar row", () => {
    mocks.useOrg.mockReturnValue({
      data: {
        ...ownerOrg,
        email: null,
        orgs: [],
        domainMatches: [],
        pendingInvitations: [],
      },
      isLoading: false,
    });

    render(<OrgSwitcher reserveSpace />);
    expect(container.firstElementChild?.className).toContain("flex-1");

    render(<OrgSwitcher reserveSpace compact />);
    expect(container.firstElementChild?.className).not.toContain("flex-1");
  });

  it.each(["owner", "member"])(
    "orders the menu as email, organizations, Settings, Usage, Log out (%s)",
    (role) => {
      mocks.useOrg.mockReturnValue({
        data: { ...ownerOrg, role, emailConfigured: true },
        isLoading: false,
      });

      render(<OrgSwitcher />);
      const menu = openMenu();

      expect(menu.getAttribute("aria-label")).toBe("Account");
      const header = menu.firstElementChild;
      expect(header?.textContent).toBe("owner@example.com");
      expect(header?.getAttribute("role")).not.toBe("menuitem");

      const labels = menuItemLabels();
      expect(labels).toEqual([
        "Acme",
        "Globex",
        "Create organization",
        expect.stringMatching(/^Settings(⌘,|Ctrl\+,)$/),
        "Usage",
        "Log out",
      ]);
      expect(findItem("Acme").querySelector("svg.tabler-icon-check")).not.toBe(
        null,
      );
      expect(
        findItem("Globex").querySelector("svg.tabler-icon-check"),
      ).toBeNull();

      const text = document.body.textContent ?? "";
      for (const removed of [
        "Invite member",
        "Organization settings",
        "Profile",
        "Tools",
        "Get apps and extensions",
        "Sign out",
      ]) {
        expect(text).not.toContain(removed);
      }
      expect(menu.querySelectorAll('[role="separator"]').length).toBe(2);
    },
  );

  it("renders an app-owned menu header above the organizations without adding a menu item", () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });

    render(<OrgSwitcher menuHeader={<span>Acme · 12 members</span>} />);
    const menu = openMenu();
    const header = menu.querySelector("[data-org-switcher-menu-header]");

    expect(header?.textContent).toBe("Acme · 12 members");
    expect(header?.closest('[role="menuitem"]')).toBeNull();
    const position = header?.compareDocumentPosition(findItem("Acme")) ?? 0;
    expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(menuItemLabels()[0]).toBe("Acme");
  });

  it("renders no header wrapper when no menu header is passed", () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });

    render(<OrgSwitcher />);

    expect(
      openMenu().querySelector("[data-org-switcher-menu-header]"),
    ).toBeNull();
  });

  it("keeps the workspace URL as a direct link in the account menu", () => {
    const workspaceUrl = "https://agent-workspace.builder.io";
    mocks.useOrg.mockReturnValue({
      data: { ...ownerOrg, workspaceUrl },
      isLoading: false,
    });

    render(<OrgSwitcher />);
    const menu = openMenu();
    const link = menu.querySelector<HTMLAnchorElement>(
      'a[href="https://agent-workspace.builder.io"]',
    );

    expect(link).not.toBeNull();
    expect(link?.textContent).toContain("Your workspace");
    expect(link?.getAttribute("target")).toBeNull();
  });

  it.each([
    { period: "daily", label: "Default daily limit" },
    { period: "monthly", label: "Monthly limit" },
  ] as const)(
    "shows the $period Builder limit with its upgrade link",
    ({ period, label }) => {
      mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });
      mocks.useActionQuery
        .mockReturnValueOnce({
          data: { email: ownerOrg.email, name: "Olivia Owner" },
        })
        .mockReturnValueOnce({
          data: { state: { kind: "exhausted", period }, period },
          isError: false,
        });

      render(<OrgSwitcher />);

      const notice = creditNotice();
      act(() => notice.click());

      expect(document.body.textContent).toContain(
        "Your Builder credits are used up",
      );
      expect(document.body.textContent).toContain(label);
      const upgrade = document.body.querySelector<HTMLAnchorElement>(
        'a[href^="https://builder.io/account/subscription"]',
      );
      expect(upgrade?.textContent).toContain("Upgrade plan");
      expect(upgrade?.getAttribute("target")).toBe("_blank");
      expect(mocks.useActionQuery).toHaveBeenCalledWith(
        "get-builder-credit-status",
        { orgId: "org-1" },
        expect.objectContaining({ refetchInterval: 60_000 }),
      );
    },
  );

  it("hides the Builder credit meter until usage is near its limit", () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });
    mocks.useActionQuery
      .mockReturnValueOnce({
        data: { email: ownerOrg.email, name: "Olivia Owner" },
      })
      .mockReturnValueOnce({
        data: {
          state: { kind: "usable" },
          period: "monthly",
          balance: 210,
          quota: { period: "monthly", limit: 500, used: 120, remaining: 380 },
        },
        isError: false,
      });

    render(<OrgSwitcher />);

    expect(
      container.querySelector('button[aria-label*="Builder credits"]'),
    ).toBeNull();
  });

  it("shows a usage bar at 80% and opens the credit details", () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });
    mocks.useActionQuery
      .mockReturnValueOnce({
        data: { email: ownerOrg.email, name: "Olivia Owner" },
      })
      .mockReturnValueOnce({
        data: {
          state: { kind: "usable" },
          period: "monthly",
          balance: 210,
          quota: { period: "monthly", limit: 500, used: 400, remaining: 100 },
        },
        isError: false,
      });

    render(<OrgSwitcher />);

    const notice = creditNotice();
    expect(notice.textContent).toContain("Builder credits");
    expect(notice.textContent).toContain("400 of 500 used");
    expect(notice.textContent).not.toContain("Workspace balance");
    act(() => notice.click());
    expect(document.body.textContent).toContain("Workspace balance: 210");
    expect(document.body.textContent).toContain("Monthly limit");
    expect(document.body.textContent).toContain("100 remaining");
  });

  it("can show the compact Builder credit notice only at the limit", () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });
    mocks.useActionQuery.mockReturnValue({
      data: {
        state: { kind: "usable" },
        period: "monthly",
        balance: 210,
        quota: { period: "monthly", limit: 500, used: 400, remaining: 100 },
      },
      isError: false,
    });

    render(<BuilderCreditNotice compact showAtLimitOnly />);

    expect(
      container.querySelector('button[aria-label*="Builder credits"]'),
    ).toBeNull();

    mocks.useActionQuery.mockReturnValue({
      data: {
        state: { kind: "exhausted" },
        period: "monthly",
        balance: 0,
        quota: { period: "monthly", limit: 500, used: 500, remaining: 0 },
      },
      isError: false,
    });

    render(<BuilderCreditNotice compact showAtLimitOnly />);

    expect(
      container.querySelector(
        'button[aria-label*="Your Builder credits are used up"]',
      ),
    ).not.toBeNull();
  });

  it("reads no credit balance and shows no meter where commercial surfaces are hidden", () => {
    vi.stubGlobal("__AGENT_NATIVE_APP_CONFIG__", {
      billing: { commercialSurfaces: "hide" },
    });
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });
    mocks.useActionQuery.mockReturnValue({
      data: {
        state: { kind: "exhausted" },
        period: "monthly",
        balance: 0,
        quota: { period: "monthly", limit: 500, used: 500, remaining: 0 },
      },
      isError: false,
    });

    try {
      render(<BuilderCreditNotice compact showAtLimitOnly />);
    } finally {
      vi.unstubAllGlobals();
    }

    expect(container.querySelector("button")).toBeNull();
    expect(mocks.useActionQuery).not.toHaveBeenCalledWith(
      "get-builder-credit-status",
      expect.anything(),
      expect.anything(),
    );
  });

  it("preserves supported fractional Builder credits", () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });
    mocks.useActionQuery
      .mockReturnValueOnce({
        data: { email: ownerOrg.email, name: "Olivia Owner" },
      })
      .mockReturnValueOnce({
        data: {
          state: { kind: "usable" },
          period: "monthly",
          balance: 0.001,
          quota: { period: "monthly", limit: 1, used: 0.999, remaining: 0.001 },
        },
        isError: false,
      });

    render(<OrgSwitcher />);

    act(() => creditNotice().click());
    expect(document.body.textContent).toContain("Workspace balance: 0.001");
    expect(document.body.textContent).toContain("0.999 of 1 used");
    expect(document.body.textContent).toContain("0.001 remaining");
  });

  it("keeps the compact sidebar meter accessible", () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });
    mocks.useActionQuery
      .mockReturnValueOnce({
        data: { email: ownerOrg.email, name: "Olivia Owner" },
      })
      .mockReturnValueOnce({
        data: {
          state: { kind: "usable" },
          period: "monthly",
          balance: 210,
          quota: { period: "monthly", limit: 500, used: 420, remaining: 80 },
        },
        isError: false,
      });

    render(<OrgSwitcher compact />);

    expect(creditNotice().getAttribute("aria-label")).toContain(
      "Builder credits: 420 of 500 used",
    );
    expect(container.querySelector("a[aria-label]")).toBeNull();
    expect(container.textContent).not.toContain("$");
  });

  it("leaves a spent quota informational when chats run on another credential", () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });
    mocks.useActionQuery
      .mockReturnValueOnce({
        data: { email: ownerOrg.email, name: "Olivia Owner" },
      })
      .mockReturnValueOnce({
        data: {
          state: { kind: "usable" },
          period: "monthly",
          balance: 0,
          quota: { period: "monthly", limit: 60, used: 60, remaining: 0 },
        },
        isError: false,
      });

    render(<OrgSwitcher />);

    expect(container.textContent).toContain("Builder credits");
    expect(container.textContent).not.toContain(
      "Your Builder credits are used up",
    );
    expect(
      container.querySelector(
        'a[href^="https://builder.io/account/subscription"]',
      ),
    ).toBeNull();
  });

  it("still shows a spent quota when the chat's engine could not be resolved", () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });
    mocks.useActionQuery
      .mockReturnValueOnce({
        data: { email: ownerOrg.email, name: "Olivia Owner" },
      })
      .mockReturnValueOnce({
        data: {
          state: { kind: "unknown", quotaSpent: true },
          period: "daily",
        },
        isError: false,
      });

    render(<OrgSwitcher />);

    expect(container.textContent).toContain("Your Builder credits are used up");
  });

  it("asks about the engine picked in the chat composer", () => {
    window.localStorage.setItem(
      "agent-native:chat-models:selection",
      JSON.stringify({ model: "claude-sonnet", engine: "builder" }),
    );
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });
    mocks.useActionQuery.mockReturnValue({ data: undefined, isError: false });

    try {
      render(<OrgSwitcher />);

      expect(mocks.useActionQuery).toHaveBeenCalledWith(
        "get-builder-credit-status",
        { orgId: "org-1", engine: "builder" },
        expect.anything(),
      );
    } finally {
      window.localStorage.removeItem("agent-native:chat-models:selection");
    }
  });

  it("can move the notice outside the organization switcher", () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });
    mocks.useActionQuery
      .mockReturnValueOnce({
        data: { email: ownerOrg.email, name: "Olivia Owner" },
      })
      .mockReturnValueOnce({
        data: {
          state: { kind: "usable" },
          period: "monthly",
          balance: 210,
          quota: { period: "monthly", limit: 500, used: 420, remaining: 80 },
        },
        isError: false,
      });

    render(<OrgSwitcher hideBuilderCreditNotice />);

    expect(
      container.querySelector('button[aria-label*="Builder credits"]'),
    ).toBeNull();
  });

  it("hides the Builder credit notice when live status is unreadable", () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });
    mocks.useActionQuery
      .mockReturnValueOnce({
        data: { email: ownerOrg.email, name: "Olivia Owner" },
      })
      .mockReturnValueOnce({ data: undefined, isError: true });

    render(<OrgSwitcher />);

    expect(container.textContent).not.toContain(
      "Your Builder credits are used up",
    );
  });

  it("opens Settings on the account page and Usage from the menu", async () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });

    render(<OrgSwitcher settingsPath="/settings/organization" />);
    openMenu();
    await select("Settings");
    expect(mocks.navigate).toHaveBeenCalledWith("/settings/account");

    openMenu();
    await select("Usage");
    expect(mocks.navigate).toHaveBeenLastCalledWith("/settings/usage");
  });

  it("switches organizations and closes on success", async () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });

    render(<OrgSwitcher />);
    openMenu();
    await select("Globex");

    expect(mocks.switchOrg.mutate).toHaveBeenCalledWith(
      "org-2",
      expect.any(Object),
    );
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
  });

  it("shows a spinner on the row being switched to", () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });
    mocks.switchOrg.isPending = true;
    mocks.switchOrg.variables = "org-2";

    render(<OrgSwitcher />);
    openMenu();

    expect(findItem("Globex").querySelector("svg.animate-spin")).not.toBeNull();
    expect(findItem("Acme").querySelector("svg.animate-spin")).toBeNull();
    expect(findItem("Acme").hasAttribute("data-disabled")).toBe(true);
  });

  it("persists an explicit selection of the current organization", async () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });

    render(<OrgSwitcher />);
    openMenu();
    await select("Acme");

    expect(mocks.switchOrg.mutate).toHaveBeenCalledWith(
      "org-1",
      expect.any(Object),
    );
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
  });

  it("closes explicit selections on persistence and leaves reopened menus open", async () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });
    let currentOptions: Parameters<typeof mocks.succeed>[1] = undefined;
    mocks.switchOrg.mutate.mockImplementationOnce((_orgId, options) => {
      currentOptions = options;
    });

    render(<OrgSwitcher />);
    openMenu();
    await select("Acme");

    expect(trigger().getAttribute("aria-expanded")).toBe("true");
    act(() => mocks.switchOrg.onPersisted?.("org-1"));
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    expect(currentOptions?.onSuccess).toBeDefined();

    openMenu();
    act(() => currentOptions?.onSuccess?.());
    expect(trigger().getAttribute("aria-expanded")).toBe("true");

    let otherOptions: Parameters<typeof mocks.succeed>[1] = undefined;
    mocks.switchOrg.mutate.mockImplementationOnce((_orgId, options) => {
      otherOptions = options;
    });
    await select("Globex");

    expect(trigger().getAttribute("aria-expanded")).toBe("true");
    act(() => mocks.switchOrg.onPersisted?.("org-2"));
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    openMenu();
    act(() => otherOptions?.onSuccess?.());
    expect(trigger().getAttribute("aria-expanded")).toBe("true");
  });

  it("retries recovery after a failed Personal selection on the same mount", async () => {
    mocks.useOrg.mockReturnValue({
      data: { ...ownerOrg, orgId: null, orgName: null, role: null },
      isLoading: false,
    });
    const attempts: Array<Parameters<typeof mocks.succeed>[1]> = [];
    mocks.switchOrg.mutate.mockImplementation((_orgId, options) => {
      attempts.push(options);
    });

    render(<OrgSwitcher />);
    expect(attempts).toHaveLength(1);
    openMenu();

    act(() => attempts[0]?.onError?.());
    act(() => attempts[0]?.onSettled?.());
    expect(attempts).toHaveLength(1);

    await select("Acme");
    expect(attempts).toHaveLength(2);
    act(() => attempts[1]?.onError?.());

    expect(attempts).toHaveLength(3);
    expect(attempts[2]?.onSuccess).toBeUndefined();
    expect(attempts[2]?.onSettled).toBeDefined();

    act(() => attempts[2]?.onError?.());
    act(() => attempts[2]?.onSettled?.());
    expect(attempts).toHaveLength(3);
  });

  it("keeps same-target personal recovery separate from explicit selection", async () => {
    mocks.useOrg.mockReturnValue({
      data: {
        ...ownerOrg,
        orgId: null,
        orgName: null,
        role: null,
      },
      isLoading: false,
    });
    mocks.switchOrg.mutate.mockImplementationOnce(() => {});

    render(<OrgSwitcher />);
    expect(mocks.switchOrg.mutate).toHaveBeenCalledWith(
      "org-1",
      expect.objectContaining({ onError: expect.any(Function) }),
    );
    openMenu();
    await select("Acme");

    expect(mocks.switchOrg.mutate).toHaveBeenCalledTimes(1);
    act(() => mocks.switchOrg.onPersisted?.("org-1"));
    expect(trigger().getAttribute("aria-expanded")).toBe("true");
  });

  it("accepts invitations and joins domain matches from the menu", async () => {
    mocks.useOrg.mockReturnValue({
      data: {
        ...ownerOrg,
        pendingInvitations: [
          { id: "inv-1", orgId: "org-3", orgName: "Initech" },
        ],
        domainMatches: [{ orgId: "org-4", orgName: "Umbrella" }],
      },
      isLoading: false,
    });

    render(<OrgSwitcher />);
    openMenu();

    const text = document.body.textContent ?? "";
    expect(text).toContain("Invitations");
    expect(text).toContain("Join your team");
    const labels = menuItemLabels();
    const initech = labels.findIndex((label) => label.includes("Initech"));
    const umbrella = labels.findIndex((label) => label.includes("Umbrella"));
    const create = labels.indexOf("Create organization");
    expect(initech).toBeGreaterThan(labels.indexOf("Globex"));
    expect(umbrella).toBeGreaterThan(initech);
    expect(create).toBeGreaterThan(umbrella);

    await select("Initech");
    expect(mocks.acceptInvitation.mutate).toHaveBeenCalledWith(
      "inv-1",
      expect.any(Object),
    );

    openMenu();
    await select("Umbrella");
    expect(mocks.joinByDomain.mutate).toHaveBeenCalledWith(
      "org-4",
      expect.any(Object),
    );
  });

  it("creates an organization from a dialog", async () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });

    render(<OrgSwitcher />);
    openMenu();
    await select("Create organization");

    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"]');
    expect(dialog).not.toBeNull();
    const input = dialog!.querySelector<HTMLInputElement>("input")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set?.call(input, "New Co");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const form = dialog!.querySelector("form")!;
    await act(async () => {
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
      await Promise.resolve();
    });

    expect(mocks.createOrg.mutate).toHaveBeenCalledWith(
      "New Co",
      expect.any(Object),
    );
  });

  it("hides Create organization when organization creation is closed", () => {
    mocks.useOrg.mockReturnValue({
      data: {
        ...ownerOrg,
        access: { signup: "invited", orgCreation: "closed" },
      },
      isLoading: false,
    });

    render(<OrgSwitcher />);
    const menu = openMenu();

    expect(menuItemLabels()).toEqual([
      "Acme",
      "Globex",
      expect.stringMatching(/^Settings(⌘,|Ctrl\+,)$/),
      "Usage",
      "Log out",
    ]);
    for (const group of menu.querySelectorAll('[role="group"]')) {
      expect(group.childElementCount).toBeGreaterThan(0);
    }
    expect(menu.querySelectorAll('[role="separator"]').length).toBe(2);
  });

  it.each([
    [false, false],
    [true, true],
  ])(
    "under restricted creation, offers Create organization only when the account may (%s)",
    (canCreateOrg, offered) => {
      mocks.useOrg.mockReturnValue({
        data: {
          ...ownerOrg,
          access: { signup: "open", orgCreation: "restricted", canCreateOrg },
        },
        isLoading: false,
      });

      render(<OrgSwitcher />);
      openMenu();

      expect(menuItemLabels().includes("Create organization")).toBe(offered);
    },
  );

  it("keeps the workspace link when organization creation is closed", () => {
    const workspaceUrl = "https://agent-workspace.builder.io";
    mocks.useOrg.mockReturnValue({
      data: {
        ...ownerOrg,
        workspaceUrl,
        access: { signup: "invited", orgCreation: "closed" },
      },
      isLoading: false,
    });

    render(<OrgSwitcher />);
    const menu = openMenu();

    expect(menu.querySelector(`a[href="${workspaceUrl}"]`)).not.toBeNull();
    expect(menuItemLabels()).not.toContain("Create organization");
  });

  it("hides Get apps and extensions unless the app passes utility links", () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });

    render(<OrgSwitcher utilityLinks={[]} />);
    openMenu();

    expect(document.body.textContent).not.toContain("Get apps and extensions");
  });

  it("drills in to the app's downloads with a back row", async () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });

    render(
      <OrgSwitcher
        utilityLinks={[
          {
            id: "chrome-extension",
            label: "Chrome extension",
            href: "https://example.com/extension",
            external: true,
          },
          {
            id: "desktop-app",
            label: "Get desktop app",
            href: "/download",
          },
        ]}
      />,
    );
    openMenu();

    const labels = menuItemLabels();
    expect(labels.indexOf("Get apps and extensions")).toBe(
      labels.indexOf("Usage") + 1,
    );
    expect(document.body.textContent).not.toContain("Chrome extension");

    await select("Get apps and extensions");

    expect(menuItemLabels()).toEqual([
      "Get apps and extensions",
      "Chrome extension",
      "Get desktop app",
    ]);
    const back = menuItems()[0]!;
    expect(back.getAttribute("aria-label")).toBe("Back");
    expect(document.activeElement).toBe(back);

    const links = Array.from(
      document.body.querySelectorAll<HTMLAnchorElement>("a"),
    );
    const extension = links.find(
      (link) => link.textContent?.trim() === "Chrome extension",
    );
    const desktop = links.find(
      (link) => link.textContent?.trim() === "Get desktop app",
    );
    expect(extension?.getAttribute("href")).toBe(
      "https://example.com/extension",
    );
    expect(extension?.getAttribute("target")).toBe("_blank");
    expect(extension?.getAttribute("rel")).toBe("noopener noreferrer");
    expect(extension?.querySelector("svg.tabler-icon-arrow-up-right")).not.toBe(
      null,
    );
    expect(desktop?.getAttribute("href")).toBe("/download");
    expect(desktop?.getAttribute("target")).toBeNull();

    await act(async () => {
      back.click();
      await Promise.resolve();
    });
    expect(menuItemLabels()).toContain("Log out");
  });

  it("keeps the menu open and shows a failed switch", () => {
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });
    mocks.switchOrg.error = new Error(
      "You are not a member of that organization",
    );

    render(<OrgSwitcher />);
    openMenu();

    expect(
      document.body.querySelector('[role="menu"] [role="alert"]')?.textContent,
    ).toBe("You are not a member of that organization");
  });

  it("makes demo mode visible and hides the redacted email", () => {
    mocks.useDemoModeStatus.mockReturnValue({
      enabled: true,
      forced: false,
      isLoading: false,
    });
    mocks.useOrg.mockReturnValue({
      data: {
        email: "anonymous@builder.io",
        orgId: "org-1",
        orgName: "Acme",
        role: "owner",
        orgs: [{ orgId: "org-1", orgName: "Acme" }],
        pendingInvitations: [],
        domainMatches: [],
      },
      isLoading: false,
    });
    mocks.useSession.mockReturnValue({
      session: { email: "anonymous@builder.io", name: "Olivia Owner" },
      isLoading: false,
    });

    render(<OrgSwitcher />);

    const button = trigger();
    expect(button.getAttribute("aria-label")).toBe(
      "Olivia Owner, Acme, Demo mode",
    );
    expect(button.textContent).toContain("Demo mode");

    openMenu();

    expect(document.body.textContent).toContain("Demo mode is on");
    expect(document.body.textContent).toContain(
      "Your account and permissions are unchanged.",
    );
    expect(menuItemLabels()).toContain("Turn off demo mode");
    expect(document.body.textContent).not.toContain("anonymous@builder.io");
  });

  it("allows another log out attempt when local cleanup fails", async () => {
    const { registerSignOutCleanup } =
      await import("@agent-native/core/client/sign-out");
    const cleanup = vi.fn().mockRejectedValue(new Error("storage unavailable"));
    const notify = vi.spyOn(toast, "error").mockImplementation(() => "error");
    const unregister = registerSignOutCleanup(cleanup);
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });
    try {
      render(<OrgSwitcher />);
      openMenu();
      await act(async () => {
        findItem("Log out").click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(findItem("Log out").getAttribute("data-disabled")).toBeNull();
      await act(async () => {
        findItem("Log out").click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(cleanup).toHaveBeenCalledTimes(2);
      expect(notify).toHaveBeenCalledTimes(2);
      // oracle-change: the missing key now resolves to the localized error; retry and cleanup assertions stay fixed.
      expect(notify).toHaveBeenCalledWith("Log out failed");
    } finally {
      unregister();
    }
  });

  it("reloads after a failed log out without returning to sign-in", async () => {
    const originalLocation = window.location;
    const reload = vi.fn();
    const replace = vi.fn();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        pathname: "/library",
        search: "",
        hash: "",
        origin: "https://clips.example.com",
        hostname: "clips.example.com",
        href: "https://clips.example.com/library",
        host: "clips.example.com",
        reload,
        replace,
      },
    });
    const fetchMock = vi.fn(async () => new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    mocks.useOrg.mockReturnValue({ data: ownerOrg, isLoading: false });

    try {
      render(<OrgSwitcher />);
      openMenu();

      await act(async () => {
        findItem("Log out").click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(fetchMock).toHaveBeenCalledWith("/_agent-native/auth/logout", {
        method: "POST",
        credentials: "include",
        signal: expect.any(AbortSignal),
      });
      expect(reload).toHaveBeenCalledOnce();
      expect(replace).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalledWith(
        "Sign-out request returned an error",
        503,
      );
    } finally {
      warn.mockRestore();
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      });
    }
  });
});
