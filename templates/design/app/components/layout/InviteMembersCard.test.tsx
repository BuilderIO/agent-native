// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { InviteMembersCard } from "./InviteMembersCard";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  dismiss: vi.fn(),
  role: {
    org: { orgId: "org-1" } as { orgId: string } | undefined,
    canInviteMembers: true,
  },
  members: { data: { totalCount: 1 } as { totalCount: number } | undefined },
  preferences: { dismissedInviteOrgIds: [] as string[] } as
    | { dismissedInviteOrgIds: string[] }
    | undefined,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/core/client/org", () => ({
  useOrgRole: () => mocks.role,
  useOrgMembers: () => mocks.members,
}));
vi.mock("@agent-native/core/navigation", () => ({
  buildSettingsRoute: (page: string) => `/settings/${page}`,
}));
vi.mock("react-router", () => ({ useNavigate: () => mocks.navigate }));
vi.mock("@/hooks/use-nav-preferences", () => ({
  useNavPreferences: () => ({
    preferences: mocks.preferences,
    dismissInviteCard: mocks.dismiss,
  }),
}));

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mocks.navigate.mockReset();
  mocks.dismiss.mockReset();
  mocks.role = { org: { orgId: "org-1" }, canInviteMembers: true };
  mocks.members = { data: { totalCount: 1 } };
  mocks.preferences = { dismissedInviteOrgIds: [] };
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const render = () => act(async () => root.render(<InviteMembersCard />));
const button = (label: string) =>
  [...host.querySelectorAll("button")].find(
    (b) => b.textContent === label || b.getAttribute("aria-label") === label,
  );

describe("InviteMembersCard", () => {
  it("shows for a lone member who can invite", async () => {
    await render();
    expect(host.textContent).toContain("navigation.inviteCardTitle");
  });

  it.each([
    [
      "a team with several members",
      () => (mocks.members = { data: { totalCount: 2 } }),
    ],
    [
      "a member count still loading",
      () => (mocks.members = { data: undefined }),
    ],
    ["a member who cannot invite", () => (mocks.role.canInviteMembers = false)],
    ["preferences still loading", () => (mocks.preferences = undefined)],
    [
      "an organization already dismissed",
      () => (mocks.preferences = { dismissedInviteOrgIds: ["org-1"] }),
    ],
  ])("hides for %s", async (_name, arrange) => {
    arrange();
    await render();
    expect(host.textContent).toBe("");
  });

  it("opens the members page from Invite members", async () => {
    await render();
    await act(async () => button("navigation.inviteMembers")?.click());
    expect(mocks.navigate).toHaveBeenCalledWith("/settings/members");
  });

  it("dismisses for the current organization", async () => {
    await render();
    await act(async () => button("navigation.dismissInviteCard")?.click());
    expect(mocks.dismiss).toHaveBeenCalledWith("org-1");
  });
});
