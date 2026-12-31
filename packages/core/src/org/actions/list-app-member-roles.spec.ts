import { expect, it, vi } from "vitest";

vi.mock("../actions.js", () => ({
  requireOrgMember: async () => ({
    email: "member@example.test",
    orgId: "org-1",
    role: "member",
  }),
}));

import listAppMemberRoles from "./list-app-member-roles.js";

it("refuses an unregistered app id as not found", async () => {
  await expect(
    listAppMemberRoles.run(
      { appId: "unregistered-app" },
      { caller: "tool", userEmail: "member@example.test", orgId: "org-1" },
    ),
  ).rejects.toMatchObject({
    statusCode: 404,
    errorCode: "not_found",
    message: "No app roles registered for unregistered-app.",
  });
});
