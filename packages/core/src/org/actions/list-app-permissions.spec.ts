import { expect, it, vi } from "vitest";

vi.mock("../actions.js", () => ({
  requireOrgMember: async () => ({
    email: "member@example.test",
    orgId: "org-1",
    role: "member",
  }),
}));

import listAppPermissions from "./list-app-permissions.js";

it("refuses an unregistered app id as not found", async () => {
  await expect(
    listAppPermissions.run(
      { appId: "unregistered-app" },
      { caller: "tool", userEmail: "member@example.test", orgId: "org-1" },
    ),
  ).rejects.toMatchObject({
    statusCode: 404,
    errorCode: "not_found",
    message: "No app roles registered for unregistered-app.",
  });
});
