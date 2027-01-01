import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireOrgMember: vi.fn(),
  checkAction: vi.fn(),
}));

vi.mock("../actions.js", () => ({
  requireOrgMember: mocks.requireOrgMember,
}));

vi.mock("../../authorization/check-action.js", () => ({
  checkAction: mocks.checkAction,
}));

import explainAccess from "./explain-access.js";

describe("explain-access action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireOrgMember.mockResolvedValue({
      orgId: "org-1",
      email: "member@acme.com",
      role: "member",
    });
    mocks.checkAction.mockResolvedValue({
      allowed: false,
      reason: "Denied",
      roles: ["reviewer"],
      resourceRole: "commenter",
      denialCode: "app_permission",
      approver: "org_admin",
      provider: "postgres-openfga",
      modelId: "fga_abc",
      trace: ["step1"],
    });
  });

  it("accepts commenter resourceLevel and forwards structured decision metadata", async () => {
    const result = await explainAccess.run(
      {
        appId: "forms",
        permission: "forms.edit",
        resourceType: "form",
        resourceId: "form-1",
        resourceLevel: "commenter",
      },
      { caller: "frontend", userEmail: "member@acme.com", orgId: "org-1" },
    );

    expect(mocks.checkAction).toHaveBeenCalledWith(
      {
        scope: "app",
        permission: "forms.edit",
        resource: {
          type: "form",
          idFrom: "resourceId",
          level: "commenter",
        },
      },
      { resourceId: "form-1" },
      expect.any(Object),
      { appId: "forms", orgId: "org-1", userEmail: "member@acme.com" },
    );

    expect(result).toEqual({
      appId: "forms",
      email: "member@acme.com",
      permission: "forms.edit",
      allowed: false,
      reason: "Denied",
      roles: ["reviewer"],
      resourceRole: "commenter",
      denialCode: "app_permission",
      approver: "org_admin",
      provider: "postgres-openfga",
      modelId: "fga_abc",
      trace: ["step1"],
    });
  });
});
