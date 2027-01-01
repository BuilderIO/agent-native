import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  execute: vi.fn(),
  requireOrgMember: vi.fn(),
  syncOrgAppEntitlement: vi.fn(),
  invalidateMemberOrgCaches: vi.fn(),
  listConfiguredWorkspaceApps: vi.fn(),
  unbuiltWorkspaceAppIds: vi.fn(),
  getRegisteredAppPermissions: vi.fn(),
  listRegisteredAppPermissions: vi.fn(),
}));

// raw-sql-ok: test mock delegates query object to vitest spy
vi.mock("../../db/client.js", () => ({
  getDbExec: () => ({ execute: mocks.execute }),
}));

vi.mock("../actions.js", () => ({
  requireOrgMember: mocks.requireOrgMember,
}));

vi.mock("../../authorization/sync.js", () => ({
  syncOrgAppEntitlement: mocks.syncOrgAppEntitlement,
}));

vi.mock("../request-org-cache.js", () => ({
  invalidateMemberOrgCaches: mocks.invalidateMemberOrgCaches,
}));

vi.mock("../workspace-app-access.js", () => ({
  listConfiguredWorkspaceApps: mocks.listConfiguredWorkspaceApps,
  unbuiltWorkspaceAppIds: mocks.unbuiltWorkspaceAppIds,
}));

vi.mock("../../authorization/manifest.js", () => ({
  getRegisteredAppPermissions: mocks.getRegisteredAppPermissions,
  listRegisteredAppPermissions: mocks.listRegisteredAppPermissions,
}));

import listWorkspaceAppAccess from "./list-workspace-app-access.js";
import setWorkspaceAppAccess from "./set-workspace-app-access.js";

const adminCtx = {
  caller: "frontend" as const,
  userEmail: "admin@acme.com",
  orgId: "org-1",
};

describe("set-workspace-app-access action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireOrgMember.mockResolvedValue({
      orgId: "org-1",
      email: "admin@acme.com",
      role: "admin",
    });
    mocks.listConfiguredWorkspaceApps.mockReturnValue([]);
    mocks.getRegisteredAppPermissions.mockReturnValue(undefined);
    mocks.syncOrgAppEntitlement.mockResolvedValue(undefined);
  });

  it("fails with 404 when the app does not exist anywhere", async () => {
    mocks.execute
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    await expect(
      setWorkspaceAppAccess.run(
        { appId: "missing", mode: "restricted" },
        adminCtx,
      ),
    ).rejects.toMatchObject({
      message: "Workspace app not found.",
      errorCode: "workspace_app_not_found",
      statusCode: 404,
    });
    expect(mocks.syncOrgAppEntitlement).not.toHaveBeenCalled();
  });

  it("updates workspace_apps and syncs entitlement preserving workspace owner email", async () => {
    mocks.execute
      .mockResolvedValueOnce({
        rows: [{ id: "forms", owner_email: "owner@acme.com" }],
      })
      .mockResolvedValueOnce({ rows: [{ owner_email: "ent@acme.com" }] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await setWorkspaceAppAccess.run(
      { appId: "forms", mode: "disabled" },
      adminCtx,
    );
    expect(res).toEqual({ appId: "forms", mode: "disabled" });
    expect(mocks.syncOrgAppEntitlement).toHaveBeenCalledWith("org-1", "forms", {
      ownerEmail: "owner@acme.com",
      status: "disabled",
      accessMode: "restricted",
      updatedBy: "admin@acme.com",
    });
    expect(mocks.execute).toHaveBeenCalledTimes(3);
    const updateCall = mocks.execute.mock.calls[2][0] as {
      sql: string;
      args: unknown[];
    };
    expect(updateCall.sql).toContain("UPDATE workspace_apps");
    expect(updateCall.args.slice(0, 2)).toEqual(["private", false]);
    expect(mocks.invalidateMemberOrgCaches).toHaveBeenCalledTimes(1);
  });

  it("syncs entitlement for mode=all without updating workspace_apps when only entitlement exists", async () => {
    mocks.execute
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ owner_email: "ent@acme.com" }] });

    const res = await setWorkspaceAppAccess.run(
      { appId: "forms", mode: "all" },
      adminCtx,
    );
    expect(res).toEqual({ appId: "forms", mode: "all" });
    expect(mocks.syncOrgAppEntitlement).toHaveBeenCalledWith("org-1", "forms", {
      ownerEmail: "ent@acme.com",
      status: "active",
      accessMode: "all",
      updatedBy: "admin@acme.com",
    });
    expect(mocks.execute).toHaveBeenCalledTimes(2);
  });

  it("falls back to caller email for manifest-only apps and tolerates missing entitlements table (42P01)", async () => {
    mocks.getRegisteredAppPermissions.mockReturnValue({ appId: "vault" });
    mocks.execute
      .mockResolvedValueOnce({ rows: [] })
      .mockRejectedValueOnce(
        Object.assign(new Error("missing table"), { code: "42P01" }),
      );

    await expect(
      setWorkspaceAppAccess.run(
        { appId: "vault", mode: "restricted" },
        adminCtx,
      ),
    ).resolves.toEqual({ appId: "vault", mode: "restricted" });
    expect(mocks.syncOrgAppEntitlement).toHaveBeenCalledWith("org-1", "vault", {
      ownerEmail: "admin@acme.com",
      status: "active",
      accessMode: "restricted",
      updatedBy: "admin@acme.com",
    });
  });

  it("rethrows non-42P01 errors reading org_app_entitlements", async () => {
    mocks.execute
      .mockResolvedValueOnce({ rows: [] })
      .mockRejectedValueOnce(
        Object.assign(new Error("connection reset"), { code: "08006" }),
      );

    await expect(
      setWorkspaceAppAccess.run(
        { appId: "vault", mode: "restricted" },
        adminCtx,
      ),
    ).rejects.toThrow("connection reset");
  });
});

describe("list-workspace-app-access action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireOrgMember.mockResolvedValue({
      orgId: "org-1",
      email: "admin@acme.com",
      role: "admin",
    });
    mocks.listConfiguredWorkspaceApps.mockReturnValue([]);
    mocks.unbuiltWorkspaceAppIds.mockReturnValue([]);
    mocks.listRegisteredAppPermissions.mockReturnValue([]);
  });

  it("maps workspace_apps rows, configured apps, manifest apps, and entitlement overrides", async () => {
    mocks.listConfiguredWorkspaceApps.mockReturnValue([
      {
        id: "cfg-admin",
        name: "Config Admin",
        description: "Admin only",
        path: "/cfg-admin",
      },
      {
        id: "cfg-open",
        name: "Config Open",
        description: null,
        path: "/cfg-open",
      },
    ]);
    mocks.listRegisteredAppPermissions.mockReturnValue([
      {
        appId: "cfg-admin",
        catalog: { label: "Config Admin", defaultOrgAccess: "admins-only" },
      },
      {
        appId: "m-open",
        catalog: { label: "Manifest Open", defaultOrgAccess: "all-members" },
      },
      {
        appId: "m-admin",
        catalog: { label: "Manifest Admin", defaultOrgAccess: "admins-only" },
      },
    ]);
    mocks.unbuiltWorkspaceAppIds
      .mockReturnValueOnce(["stale-row"])
      .mockReturnValueOnce(["stale-ent"]);

    mocks.execute
      .mockResolvedValueOnce({
        rows: [
          {
            id: "row-disabled",
            name: "Alpha Disabled",
            description: "off",
            path: "/alpha",
            visibility: "org",
            org_enabled: "false",
          },
          {
            id: "row-restricted",
            name: "Beta Restricted",
            description: null,
            path: "/beta",
            visibility: "private",
            org_enabled: true,
          },
          {
            id: "row-open",
            name: "Gamma Open",
            description: "open",
            path: "/gamma",
            visibility: "org",
            org_enabled: 1,
          },
          {
            id: "stale-row",
            name: "Stale",
            description: null,
            path: "/stale",
            visibility: "org",
            org_enabled: true,
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          { app_id: "row-open", status: "disabled", access_mode: "all" },
          { app_id: "m-admin", status: "active", access_mode: "all" },
          { app_id: "ent-only", status: "active", access_mode: "restricted" },
          { app_id: "stale-ent", status: "active", access_mode: "all" },
          { app_id: "   ", status: "active", access_mode: "all" },
        ],
      });

    const result = await listWorkspaceAppAccess.run({}, adminCtx);
    const byId = new Map(result.apps.map((app) => [app.id, app]));
    expect(byId.get("stale-row")).toBeUndefined();
    expect(byId.get("stale-ent")).toBeUndefined();
    expect(byId.get("row-disabled")?.mode).toBe("disabled");
    expect(byId.get("row-restricted")?.mode).toBe("restricted");
    expect(byId.get("row-open")?.mode).toBe("disabled");
    expect(byId.get("cfg-admin")?.mode).toBe("restricted");
    expect(byId.get("cfg-open")?.mode).toBe("all");
    expect(byId.get("m-open")?.mode).toBe("all");
    expect(byId.get("m-admin")?.mode).toBe("all");
    expect(byId.get("ent-only")).toMatchObject({
      id: "ent-only",
      mode: "restricted",
    });
  });

  it("tolerates missing org_app_entitlements table (42P01) and rethrows other errors", async () => {
    mocks.execute.mockResolvedValueOnce({ rows: [] }).mockRejectedValueOnce(
      Object.assign(new Error("relation org_app_entitlements does not exist"), {
        code: "42P01",
      }),
    );
    await expect(listWorkspaceAppAccess.run({}, adminCtx)).resolves.toEqual({
      apps: [],
    });

    mocks.execute
      .mockResolvedValueOnce({ rows: [] })
      .mockRejectedValueOnce(
        Object.assign(new Error("boom"), { code: "08006" }),
      );
    await expect(listWorkspaceAppAccess.run({}, adminCtx)).rejects.toThrow(
      "boom",
    );
  });
});
