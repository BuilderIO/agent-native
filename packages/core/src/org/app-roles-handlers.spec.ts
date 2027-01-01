import type { H3Event } from "h3";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getOrgContext: vi.fn(),
  isOrgMember: vi.fn(),
  readBody: vi.fn(),
  getRegisteredAppRoles: vi.fn(),
  setAppMemberRoles: vi.fn(),
  setAppPermissionRoles: vi.fn(),
  recordOrgAdminAuditEvent: vi.fn(),
  routeAuditAttribution: vi.fn(),
}));

vi.mock("./context.js", () => ({
  getOrgContext: mocks.getOrgContext,
}));

vi.mock("./membership.js", () => ({
  isOrgMember: mocks.isOrgMember,
}));

vi.mock("../server/h3-helpers.js", () => ({
  readBody: mocks.readBody,
}));

vi.mock("./app-roles.js", () => ({
  getRegisteredAppRoles: mocks.getRegisteredAppRoles,
  listAppMemberRoles: vi.fn(),
  setAppMemberRoles: mocks.setAppMemberRoles,
  getAppPermissionOverrides: vi.fn(),
  setAppPermissionRoles: mocks.setAppPermissionRoles,
}));

vi.mock("../audit/org-admin.js", () => ({
  recordOrgAdminAuditEvent: mocks.recordOrgAdminAuditEvent,
}));

vi.mock("../audit/attribution.js", () => ({
  routeAuditAttribution: mocks.routeAuditAttribution,
}));

import {
  resetAppPermissionHandler,
  setAppPermissionsHandler,
  setAppRoleHandler,
} from "./app-roles-handlers.js";

function fakeEvent(pathname: string): H3Event {
  const url = `http://local${pathname}`;
  return {
    req: new Request(url, { method: "PUT" }),
    url: new URL(url),
    path: pathname,
    headers: new Headers(),
  } as unknown as H3Event;
}

describe("app-roles-handlers audit recording", () => {
  const attribution = { actorKind: "human", via: "settings" };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getOrgContext.mockResolvedValue({
      orgId: "org-1",
      email: "admin@acme.com",
      role: "admin",
    });
    mocks.isOrgMember.mockResolvedValue(true);
    mocks.routeAuditAttribution.mockReturnValue(attribution);
    mocks.getRegisteredAppRoles.mockReturnValue({
      appId: "forms",
      roles: ["editor", "reviewer"],
      permissions: { "forms.edit": ["editor"] },
    });
    mocks.setAppMemberRoles.mockResolvedValue(undefined);
    mocks.setAppPermissionRoles.mockResolvedValue(undefined);
    mocks.recordOrgAdminAuditEvent.mockResolvedValue(undefined);
  });

  it("audits setAppRoleHandler with full target metadata", async () => {
    mocks.readBody.mockResolvedValue({ appId: "forms", roles: ["editor"] });
    const event = fakeEvent("/alice%40acme.com");

    const result = await setAppRoleHandler(event);
    expect(result).toEqual({
      appId: "forms",
      email: "alice@acme.com",
      roles: ["editor"],
    });
    expect(mocks.recordOrgAdminAuditEvent).toHaveBeenCalledWith({
      action: "set-app-member-roles",
      targetType: "app-member-role",
      targetId: "forms:alice@acme.com",
      summary: "Updated forms roles for alice@acme.com",
      userEmail: "admin@acme.com",
      orgId: "org-1",
      attribution,
    });
  });

  it("audits setAppPermissionsHandler with full target metadata", async () => {
    mocks.readBody.mockResolvedValue({
      appId: "forms",
      permission: "forms.edit",
      roles: ["reviewer"],
    });
    const event = fakeEvent("/app-permissions/forms");

    const result = await setAppPermissionsHandler(event);
    expect(result).toEqual({
      appId: "forms",
      permission: "forms.edit",
      roles: ["reviewer"],
    });
    expect(mocks.recordOrgAdminAuditEvent).toHaveBeenCalledWith({
      action: "set-app-permission-roles",
      targetType: "app-permission-override",
      targetId: "forms:forms.edit",
      summary: "Updated forms permission forms.edit",
      userEmail: "admin@acme.com",
      orgId: "org-1",
      attribution,
    });
  });

  it("audits resetAppPermissionHandler with full target metadata", async () => {
    mocks.readBody.mockResolvedValue({
      appId: "forms",
      permission: "forms.edit",
    });
    const event = fakeEvent("/app-permissions/forms");

    const result = await resetAppPermissionHandler(event);
    expect(result).toEqual({
      appId: "forms",
      permission: "forms.edit",
      reset: true,
    });
    expect(mocks.recordOrgAdminAuditEvent).toHaveBeenCalledWith({
      action: "reset-app-permission-roles",
      targetType: "app-permission-override",
      targetId: "forms:forms.edit",
      summary: "Reset forms permission forms.edit to defaults",
      userEmail: "admin@acme.com",
      orgId: "org-1",
      attribution,
    });
  });
});
