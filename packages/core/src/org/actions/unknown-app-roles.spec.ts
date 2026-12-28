import { describe, expect, it, vi } from "vitest";

vi.mock("../actions.js", () => ({
  requireOrgMember: async () => ({
    email: "member@example.test",
    orgId: "org-1",
    role: "member",
  }),
}));

import listAppMemberRoles from "./list-app-member-roles.js";
import listAppPermissions from "./list-app-permissions.js";

const ctx = {
  caller: "tool" as const,
  userEmail: "member@example.test",
  orgId: "org-1",
};

describe.each([
  ["list-app-permissions", listAppPermissions],
  ["list-app-member-roles", listAppMemberRoles],
])("%s", (_name, action) => {
  it("refuses an unregistered app id as not found", async () => {
    await expect(
      action.run({ appId: "unregistered-app" }, ctx),
    ).rejects.toMatchObject({
      statusCode: 404,
      errorCode: "not_found",
      message: "No app roles registered for unregistered-app.",
    });
  });
});
