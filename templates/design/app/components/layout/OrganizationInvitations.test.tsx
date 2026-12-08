// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { must } from "@/lib/design-tool-paste/test-support";

import { OrganizationInvitations } from "./OrganizationInvitations";

const mocks = vi.hoisted(() => ({
  org: null as Record<string, unknown> | null,
  accept: {
    mutate: vi.fn(),
    isPending: false,
    error: null as Error | null,
    variables: undefined as string | undefined,
  },
  join: {
    mutate: vi.fn(),
    isPending: false,
    error: null as Error | null,
    variables: undefined as string | undefined,
  },
  toastAdd: vi.fn(),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, vars?: Record<string, string>) =>
    vars ? `${key}:${Object.values(vars).join("|")}` : key,
}));
vi.mock("@agent-native/core/client/org", () => ({
  useOrg: () => ({ data: mocks.org }),
  useAcceptInvitation: () => mocks.accept,
  useJoinByDomain: () => mocks.join,
}));
vi.mock("@agent-native/toolkit/ui/base-ui/toast", () => ({
  toast: { add: mocks.toastAdd },
}));

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mocks.org = { orgId: null, pendingInvitations: [], domainMatches: [] };
  mocks.accept = {
    mutate: vi.fn(),
    isPending: false,
    error: null,
    variables: undefined,
  };
  mocks.join = {
    mutate: vi.fn(),
    isPending: false,
    error: null,
    variables: undefined,
  };
  mocks.toastAdd.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const render = () => act(async () => root.render(<OrganizationInvitations />));
const button = (label: string) =>
  [...host.querySelectorAll("button")].find((b) => b.textContent === label);
const invitation = {
  id: "inv-1",
  orgName: "Acme",
  invitedBy: "sam@acme.test",
};

describe("OrganizationInvitations", () => {
  it("renders nothing without invitations or domain matches", async () => {
    await render();
    expect(host.innerHTML).toBe("");
  });

  it("names the organization and accepts the invitation", async () => {
    mocks.org = { orgId: null, pendingInvitations: [invitation] };
    await render();
    expect(host.textContent).toContain("navigation.invitedToOrganization:Acme");
    expect(host.textContent).toContain("org.invitedByLabel:sam@acme.test");
    await act(async () => button("org.accept")?.click());
    expect(mocks.accept.mutate).toHaveBeenCalledWith(
      "inv-1",
      expect.objectContaining({ onError: expect.any(Function) }),
    );
  });

  it("warns about the vault switch only for someone already in an org", async () => {
    mocks.org = { orgId: null, pendingInvitations: [invitation] };
    await render();
    expect(host.textContent).not.toContain("acceptInvitationOrgSwitchNotice");
    mocks.org = { orgId: "org-1", pendingInvitations: [invitation] };
    await render();
    expect(host.textContent).toContain("org.acceptInvitationOrgSwitchNotice");
  });

  it("toasts and shows the failure when accepting fails", async () => {
    mocks.org = { orgId: null, pendingInvitations: [invitation] };
    mocks.accept.error = new Error("Invitation expired");
    await render();
    expect(host.querySelector('[role="alert"]')?.textContent).toContain(
      "Invitation expired",
    );
    await act(async () => button("org.accept")?.click());
    const options = must(mocks.accept.mutate.mock.calls[0])[1] as {
      onError: (error: unknown) => void;
    };
    options.onError(new Error("Invitation expired"));
    expect(mocks.toastAdd).toHaveBeenCalledWith({
      type: "error",
      title: "Invitation expired",
    });
  });

  it("disables both actions while one join is pending", async () => {
    mocks.org = {
      orgId: null,
      pendingInvitations: [invitation],
      domainMatches: [{ orgId: "org-2", orgName: "Globex" }],
    };
    mocks.accept.isPending = true;
    mocks.accept.variables = "inv-1";
    await render();
    expect(host.querySelectorAll("button")).toHaveLength(2);
    for (const b of host.querySelectorAll("button")) {
      expect(b.disabled).toBe(true);
    }
    expect(host.querySelector("button")?.getAttribute("aria-busy")).toBe(
      "true",
    );
  });

  it("offers a domain-match join with the organization id", async () => {
    mocks.org = {
      orgId: null,
      domainMatches: [{ orgId: "org-2", orgName: "Globex" }],
    };
    await render();
    expect(host.textContent).toContain("navigation.canJoinOrganization:Globex");
    await act(async () => button("org.join")?.click());
    expect(mocks.join.mutate).toHaveBeenCalledWith(
      "org-2",
      expect.objectContaining({ onError: expect.any(Function) }),
    );
  });
});
