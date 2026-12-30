import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertPermission: vi.fn(),
  getOrgSetting: vi.fn(),
  validateMembership: vi.fn(),
}));

vi.mock("@agent-native/core/org", () => ({
  defineAppRoles: () => ({ assertPermission: mocks.assertPermission }),
  isMissingOrganizationTableError: () => false,
  isStandaloneDispatchRuntime: () => false,
  validateFederatedOrganizationMembershipForCurrentRequest:
    mocks.validateMembership,
}));

vi.mock("@agent-native/core/server", () => ({
  getRequestOrgId: () => "org-a",
  getRequestUserEmail: () => "member@example.com",
  isTestIdentity: () => false,
}));

vi.mock("@agent-native/core/settings", () => ({
  getOrgSetting: mocks.getOrgSetting,
  putOrgSetting: vi.fn(),
}));

vi.mock("../../db/index.js", async () => {
  const schemaModule =
    await vi.importActual<typeof import("../../db/schema.js")>(
      "../../db/schema.js",
    );
  const emptyQuery: Record<string, unknown> = {
    then: (resolve: (rows: unknown[]) => unknown) => resolve([]),
  };
  for (const method of ["select", "from", "where", "orderBy", "limit"]) {
    emptyQuery[method] = () => emptyQuery;
  }
  return { ...schemaModule, schema: schemaModule, getDb: () => emptyQuery };
});

import { ForbiddenError } from "@agent-native/core/sharing";

import { isDispatchAdmin } from "./app-roles.js";
import { listOverview } from "./dispatch-store.js";

describe("listOverview approval policy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getOrgSetting.mockResolvedValue({
      enabled: true,
      approverEmails: ["approver@example.com"],
    });
  });

  it("leaves the approval policy out for organization members", async () => {
    mocks.validateMembership.mockResolvedValue({
      active: true,
      role: "member",
    });
    mocks.assertPermission.mockRejectedValue(
      new ForbiddenError("Requires dispatch permission administer"),
    );

    const overview = await listOverview();

    expect(overview).not.toHaveProperty("settings");
    expect(JSON.stringify(overview)).not.toContain("approver@example.com");
    expect(mocks.getOrgSetting).not.toHaveBeenCalled();
  });

  it("includes the approval policy for Dispatch admins", async () => {
    mocks.validateMembership.mockResolvedValue({ active: true, role: "admin" });
    mocks.assertPermission.mockResolvedValue(undefined);

    const overview = await listOverview();

    expect(overview.settings).toEqual({
      enabled: true,
      approverEmails: ["approver@example.com"],
    });
  });

  it("fails loudly when the membership lookup fails instead of treating it as a member", async () => {
    mocks.validateMembership.mockRejectedValue(new Error("org store down"));

    await expect(isDispatchAdmin()).rejects.toThrow("org store down");
    await expect(listOverview()).rejects.toThrow("org store down");
  });
});
