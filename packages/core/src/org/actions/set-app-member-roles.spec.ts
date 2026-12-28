import { expect, it, vi } from "vitest";

vi.mock("../actions.js", () => ({
  requireOrgMember: async () => ({
    email: "admin@example.test",
    orgId: "org-1",
    role: "admin",
  }),
}));

import setAppMemberRoles from "./set-app-member-roles.js";

it("refuses full-app panels", () => {
  expect(setAppMemberRoles.requiresSignedInBrowser).toBe(true);
});

it("refuses an unregistered app id as not found", async () => {
  await expect(
    setAppMemberRoles.run(
      { appId: "unregistered-app", email: "member@example.test", roles: [] },
      { caller: "frontend", userEmail: "admin@example.test", orgId: "org-1" },
    ),
  ).rejects.toMatchObject({
    statusCode: 404,
    errorCode: "not_found",
    message: "No app roles registered for unregistered-app.",
  });
});
