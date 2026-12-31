import { expect, it, vi } from "vitest";

vi.mock("../actions.js", () => ({
  requireOrgMember: async () => ({
    email: "admin@example.test",
    orgId: "org-1",
    role: "admin",
  }),
}));

import setAppPermissionRoles from "./set-app-permission-roles.js";

it("refuses full-app panels", () => {
  expect(setAppPermissionRoles.requiresSignedInBrowser).toBe(true);
});

it("refuses an unregistered app id as not found", async () => {
  await expect(
    setAppPermissionRoles.run(
      { appId: "unregistered-app", permission: "example.read", reset: true },
      { caller: "frontend", userEmail: "admin@example.test", orgId: "org-1" },
    ),
  ).rejects.toMatchObject({
    statusCode: 404,
    errorCode: "not_found",
    message: "No app roles registered for unregistered-app.",
  });
});
