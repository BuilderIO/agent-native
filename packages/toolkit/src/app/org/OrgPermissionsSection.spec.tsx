// @vitest-environment happy-dom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import type { OrgPermissionsSnapshot } from "@agent-native/core/client/org";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createToolkitI18nCatalog } from "../i18n.js";
import { OrgPermissionsSection } from "./OrgPermissionsSection.js";

const mocks = vi.hoisted(() => ({
  query: {
    data: undefined as OrgPermissionsSnapshot | undefined,
    isLoading: false,
    error: null as Error | null,
    isFetching: false,
    refetch: vi.fn(),
  },
  grant: {
    error: null as Error | null,
    isPending: false,
    mutate: vi.fn(),
  },
  revoke: {
    error: null as Error | null,
    isPending: false,
    mutate: vi.fn(),
  },
}));

vi.mock("@agent-native/core/client/org", () => ({
  useOrgPermissions: () => mocks.query,
  useGrantOrgPermission: () => mocks.grant,
  useRevokeOrgPermission: () => mocks.revoke,
}));

const catalog = createToolkitI18nCatalog({ messages: {} });

function snapshot(
  overrides: Partial<OrgPermissionsSnapshot> = {},
): OrgPermissionsSnapshot {
  return {
    orgId: "org_1",
    isAdmin: true,
    caller: {
      email: "admin@example.test",
      orgRole: "admin",
      capabilitiesByApp: {},
    },
    catalog: [
      {
        appId: "forms",
        label: "Forms",
        typeName: "app_forms",
        defaultOrgAccess: "admins-only",
        allowOrgAdmins: true,
        relations: [
          {
            key: "editor",
            relation: "role_editor",
            label: "Editor",
            classification: "assignable_role",
          },
          {
            key: "viewer",
            relation: "role_viewer",
            label: "Viewer",
            classification: "assignable_role",
          },
          {
            key: "can_edit",
            relation: "can_edit",
            label: "Edit",
            classification: "computed_permission",
          },
        ],
        legacyRoleAliases: {},
      },
    ],
    entitlements: [
      {
        appId: "forms",
        ownerEmail: "owner@example.test",
        status: "active",
        accessMode: "restricted",
      },
    ],
    bindings: [
      {
        appId: "forms",
        role: "editor",
        roleLabel: "Editor",
        principalType: "group",
        principalId: "grp_eng",
        principalLabel: "Engineering",
        affectedMemberCount: 12,
      },
      {
        appId: "forms",
        role: "viewer",
        roleLabel: "Viewer",
        principalType: "user",
        principalId: "pat@example.test",
        principalLabel: "pat@example.test",
        affectedMemberCount: 1,
      },
    ],
    members: [
      { email: "admin@example.test", role: "admin" },
      { email: "pat@example.test", role: "member" },
    ],
    groups: [{ id: "grp_eng", name: "Engineering", memberCount: 12 }],
    ...overrides,
  };
}

describe("OrgPermissionsSection", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.query = {
      data: snapshot(),
      isLoading: false,
      error: null,
      isFetching: false,
      refetch: vi.fn(),
    };
    mocks.grant = { error: null, isPending: false, mutate: vi.fn() };
    mocks.revoke = { error: null, isPending: false, mutate: vi.fn() };
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  function render() {
    act(() => {
      root.render(
        <AgentNativeI18nProvider
          catalog={catalog}
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <OrgPermissionsSection />
        </AgentNativeI18nProvider>,
      );
    });
  }

  it("renders skeletons while loading", () => {
    mocks.query = { ...mocks.query, data: undefined, isLoading: true };
    render();

    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it("returns null for non-admins", () => {
    mocks.query = { ...mocks.query, data: snapshot({ isAdmin: false }) };
    render();

    expect(container.innerHTML).toBe("");
  });

  it("lists bindings with member counts for groups and triggers revoke", () => {
    render();

    expect(container.textContent).toContain("Engineering");
    expect(container.textContent).toContain("12 members");
    expect(container.textContent).toContain("pat@example.test");

    const revokeButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Revoke Editor from Engineering on Forms"]',
    );
    expect(revokeButton).not.toBeNull();
    act(() => revokeButton?.click());

    expect(mocks.revoke.mutate).toHaveBeenCalledWith({
      appId: "forms",
      role: "editor",
      principalType: "group",
      principalId: "grp_eng",
    });
  });

  it("grants the selected role binding and surfaces mutation errors", () => {
    render();

    const grantButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Grant",
    );
    expect(grantButton).not.toBeNull();
    expect(grantButton?.disabled).toBe(false);
    act(() => grantButton?.click());

    expect(mocks.grant.mutate).toHaveBeenCalledWith(
      {
        appId: "forms",
        role: "editor",
        principalType: "user",
        principalId: "admin@example.test",
      },
      expect.any(Object),
    );

    mocks.grant = { ...mocks.grant, error: new Error("Denied by policy") };
    render();
    expect(container.textContent).toContain("Denied by policy");
  });

  it("restricts legacy-only apps to member grants", () => {
    mocks.query = {
      ...mocks.query,
      data: snapshot({
        catalog: [
          {
            appId: "legacy_app",
            label: "Legacy App",
            typeName: "app_legacy_app",
            source: "legacy",
            defaultOrgAccess: "admins-only",
            allowOrgAdmins: true,
            relations: [
              {
                key: "editor",
                relation: "role_editor",
                label: "Editor",
                classification: "assignable_role",
              },
            ],
            legacyRoleAliases: {},
          },
        ],
      }),
    };
    render();

    const grantButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Grant",
    );
    act(() => grantButton?.click());
    expect(mocks.grant.mutate).toHaveBeenCalledWith(
      {
        appId: "legacy_app",
        role: "editor",
        principalType: "user",
        principalId: "admin@example.test",
      },
      expect.any(Object),
    );
  });
});
