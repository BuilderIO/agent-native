// @vitest-environment happy-dom

import type { AppRolesDescriptor } from "@agent-native/core/org/app-roles";
import type { OrgRole } from "@agent-native/core/org/types";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/core/client/org", () => ({
  useSetAppMemberRoles: () => ({
    mutate: vi.fn(),
    isPending: false,
    error: null,
  }),
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useActionMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useActionQuery: () => ({ data: undefined }),
}));

import { AppRoleControl } from "./MemberAppRoles.js";

const descriptor: AppRolesDescriptor = {
  appId: "dispatch",
  roles: ["admin"],
  roleLabels: { admin: "Dispatch admin" },
  orgAdminsHaveAccess: true,
};

describe("AppRoleControl", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = (
    orgRole: OrgRole,
    appRoles: AppRolesDescriptor = descriptor,
    assignedRoles: string[] = [],
  ) =>
    act(() =>
      root.render(
        <AppRoleControl
          email="dave@example.com"
          appRoles={appRoles}
          assignedRoles={assignedRoles}
          canManage={false}
          orgRole={orgRole}
        />,
      ),
    );

  it.each(["owner", "admin"] as const)(
    "shows an unassigned org %s the access their org role grants",
    (role) => {
      render(role);
      expect(container.textContent).toBe("org.appAccessFromOrgRole");
    },
  );

  it("shows an unassigned member as not assigned", () => {
    render("member");
    expect(container.textContent).toBe("org.notAssigned");
  });

  it("shows org admins as not assigned when the app grants them nothing", () => {
    render("admin", { ...descriptor, orgAdminsHaveAccess: false });
    expect(container.textContent).toBe("org.notAssigned");
  });

  it("names an assigned role over the org-role access", () => {
    render("admin", descriptor, ["admin"]);
    expect(container.textContent).toBe("Dispatch admin");
  });
});
