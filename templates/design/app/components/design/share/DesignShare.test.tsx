// @vitest-environment happy-dom
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DesignShare } from "./DesignShare";

const mocks = vi.hoisted(() => ({
  handleChangeRole: vi.fn(),
  handleRemove: vi.fn(),
  handleVisibility: vi.fn(),
  handleAdd: vi.fn(),
  writeClipboardText: vi.fn(),
  controller: {} as Record<string, unknown>,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
  useOptionalLocale: () => undefined,
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useAvatarUrl: () => undefined,
}));
vi.mock("@agent-native/core/client/analytics", () => ({ trackEvent: vi.fn() }));
vi.mock("@agent-native/core/client/use-action", () => ({
  useActionMutation: () => ({ mutate: vi.fn() }),
}));
vi.mock("@agent-native/core/client/sharing/useAccessRequestReview", () => ({
  useResourceAccessRequests: () => ({
    requests: [],
    hasMore: false,
    isError: false,
    refetch: vi.fn(),
    decisions: { pendingId: null },
  }),
}));
vi.mock("@agent-native/core/client/sharing/useShareButtonController", () => ({
  useShareButtonController: () => mocks.controller,
}));
vi.mock("@agent-native/toolkit/clipboard", () => ({
  writeClipboardText: mocks.writeClipboardText,
}));

function makeController(overrides: Record<string, unknown> = {}) {
  return {
    open: true,
    handleOpenChange: vi.fn(),
    activeShareTab: "share",
    handleShareTabChange: vi.fn(),
    inviteEmail: "",
    setInviteEmail: vi.fn(),
    sharesQuery: { isError: false, isFetching: false, refetch: vi.fn() },
    data: {
      ownerEmail: "owner@example.com",
      ownerDisplayName: "Olive Owner",
      role: "owner",
      shares: [],
    },
    policy: { allowPublic: true, requireOrgMemberForUserShares: false },
    visibility: "private",
    visibilityTransition: {
      pending: null,
      organizationName: "Acme",
      submitting: false,
      error: null,
      cancel: vi.fn(),
      confirm: vi.fn(),
    },
    canManage: true,
    role: "viewer",
    setRole: vi.fn(),
    notifyPeople: false,
    setNotifyPeople: vi.fn(),
    shareMessage: "",
    setShareMessage: vi.fn(),
    messageOpen: false,
    setMessageOpen: vi.fn(),
    shareError: null,
    setShareError: vi.fn(),
    suggestionsOpen: false,
    setSuggestionsOpen: vi.fn(),
    inFlight: new Set<string>(),
    memberSearch: {
      members: [],
      isLoading: false,
      isLoadingMore: false,
      hasMore: false,
      error: false,
      loadMore: vi.fn(),
    },
    memberSuggestions: [],
    groupSuggestions: [],
    agentSuggestions: [],
    knownMembers: [],
    selectedGroup: null,
    selectGroup: vi.fn(),
    selectedAgent: null,
    selectAgent: vi.fn(),
    shares: [
      {
        id: "s1",
        principalType: "user",
        principalId: "ada@example.com",
        displayName: "Ada",
        role: "viewer",
      },
    ],
    generalAccessRole: "viewer",
    canSetGeneralAccessRole: false,
    handleGeneralAccessRole: vi.fn(),
    handleVisibility: mocks.handleVisibility,
    handleHideInSearch: vi.fn(),
    handleAdd: mocks.handleAdd,
    handleChangeRole: mocks.handleChangeRole,
    handleRemove: mocks.handleRemove,
    ...overrides,
  };
}

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  for (const key of [
    "handleChangeRole",
    "handleRemove",
    "handleVisibility",
    "handleAdd",
    "writeClipboardText",
  ] as const) {
    mocks[key].mockReset();
  }
  mocks.controller = makeController();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

function Harness(props: Partial<Parameters<typeof DesignShare>[0]>) {
  const [, force] = useState(0);
  void force;
  return (
    <DesignShare
      resourceType="design"
      resourceId="d1"
      shareUrl="https://x.test/d1"
      trigger={<Button>Share</Button>}
      {...props}
    />
  );
}
const mount = (props: Partial<Parameters<typeof DesignShare>[0]> = {}) =>
  act(async () => root.render(<Harness {...props} />));
const popup = () => document.querySelector('[role="dialog"]');
const button = (label: string) =>
  [...document.querySelectorAll<HTMLElement>("button")].find(
    (candidate) =>
      candidate.textContent === label ||
      candidate.getAttribute("aria-label") === label,
  );
const personRole = () => {
  const roles = [
    ...document.querySelectorAll<HTMLElement>('[data-testid="member-role"]'),
  ];
  const role = roles.pop();
  if (!role) throw new Error("no member role button rendered");
  return role;
};
const menuItem = (label: string) =>
  [
    ...document.querySelectorAll<HTMLElement>(
      '[role="menuitem"], [role="menuitemradio"]',
    ),
  ].find((candidate) => candidate.textContent === label);

describe("DesignShare", () => {
  it("lists the owner and each person with access", async () => {
    await mount();
    expect(popup()?.textContent).toContain("Olive Owner");
    expect(popup()?.textContent).toContain("agentChat.share.owner");
    expect(popup()?.textContent).toContain("Ada");
  });

  it("changes a person's role from a text-only menu", async () => {
    await mount();
    await act(async () => personRole().click());
    await act(async () => menuItem("agentChat.share.canEdit")?.click());
    expect(mocks.handleChangeRole).toHaveBeenCalledWith(
      expect.objectContaining({ principalId: "ada@example.com" }),
      "editor",
    );
  });

  it("removes access from the role menu's danger item", async () => {
    await mount();
    await act(async () => personRole().click());
    const remove = menuItem("agentChat.share.removeAccess");
    expect(remove?.getAttribute("data-color")).toBe("danger");
    await act(async () => remove?.click());
    expect(mocks.handleRemove).toHaveBeenCalledWith(
      expect.objectContaining({ principalId: "ada@example.com" }),
    );
  });

  it("offers general access choices and saves the picked one", async () => {
    await mount();
    await act(async () => button("agentChat.share.generalAccess")?.click());
    await act(async () =>
      menuItem("agentChat.share.anyoneAtOrganization")?.click(),
    );
    expect(mocks.handleVisibility).toHaveBeenCalledWith("org");
  });

  it("leaves a read-only viewer without the invite field or role menus", async () => {
    mocks.controller = makeController({ canManage: false });
    await mount();
    expect(popup()?.querySelector("input")).toBeNull();
    expect(button("agentChat.share.canView")).toBeUndefined();
    expect(popup()?.textContent).toContain("agentChat.share.canView");
  });

  it("asks before widening access, and confirms through the transition", async () => {
    const confirm = vi.fn();
    mocks.controller = makeController({
      visibilityTransition: {
        pending: { to: "org" },
        organizationName: "Acme",
        submitting: false,
        error: null,
        cancel: vi.fn(),
        confirm,
      },
    });
    await mount();
    const dialog = document.querySelector('[role="alertdialog"]');
    expect(dialog?.textContent).toContain(
      "agentChat.share.confirmOrganizationTitleNamed",
    );
    await act(async () =>
      [...(dialog?.querySelectorAll("button") ?? [])]
        .find(
          (b) => b.textContent === "agentChat.share.confirmOrganizationAction",
        )
        ?.click(),
    );
    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it("copies the link", async () => {
    mocks.writeClipboardText.mockResolvedValue(true);
    await mount();
    await act(async () => button("agentChat.share.copyLink")?.click());
    expect(mocks.writeClipboardText).toHaveBeenCalledWith("https://x.test/d1");
  });

  it("sends to the app's destinations", async () => {
    const onSelect = vi.fn();
    await mount({
      sendTo: { items: [{ id: "x", label: "Export", onSelect }] },
    });
    await act(async () => button("agentChat.share.sendTo")?.click());
    await act(async () => menuItem("Export")?.click());
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("shows the app's extra tabs in one grid cell", async () => {
    await mount({
      shareTabs: {
        tabs: [{ value: "export", label: "Export", content: <p>Body</p> }],
      },
    });
    expect(document.querySelectorAll('[role="tab"]')).toHaveLength(2);
    expect(popup()?.textContent).toContain("Body");
  });

  it("explains a failed load and retries", async () => {
    const refetch = vi.fn();
    mocks.controller = makeController({
      data: undefined,
      sharesQuery: { isError: true, isFetching: false, refetch },
    });
    await mount();
    expect(popup()?.querySelector('[role="alert"]')?.textContent).toContain(
      "agentChat.share.loadFailed",
    );
    await act(async () => button("agentChat.common.retry")?.click());
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
