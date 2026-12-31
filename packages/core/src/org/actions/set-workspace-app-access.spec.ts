import { beforeEach, expect, it, vi } from "vitest";

const boundary = vi.hoisted(() => ({
  access: vi.fn(),
  execute: vi.fn(),
}));

vi.mock("../../db/client.js", () => ({
  getDbExec: () => ({ execute: boundary.execute }),
}));
vi.mock("../actions.js", () => ({ requireOrgMember: boundary.access }));
vi.mock("../request-org-cache.js", () => ({
  invalidateMemberOrgCaches: vi.fn(),
}));

import setWorkspaceAppAccess from "./set-workspace-app-access.js";

beforeEach(() => {
  vi.resetAllMocks();
  boundary.access.mockResolvedValue({
    email: "owner@example.test",
    orgId: "org-1",
  });
  boundary.execute.mockResolvedValue({ rows: [] });
});

it("returns a typed not-found refusal when the app has no row for the organization", async () => {
  await expect(
    setWorkspaceAppAccess.run({ appId: "analytics", mode: "disabled" }, {
      userEmail: "owner@example.test",
      orgId: "org-1",
    } as any),
  ).rejects.toMatchObject({
    errorCode: "workspace_app_not_found",
    statusCode: 404,
  });

  expect(boundary.execute).toHaveBeenCalledTimes(1);
  expect(boundary.execute).toHaveBeenCalledWith({
    sql: expect.stringContaining("SELECT id FROM workspace_apps"),
    args: ["analytics", "org-1"],
  });
});
