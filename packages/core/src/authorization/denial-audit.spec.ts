import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const insertAuditEvent = vi.fn(async (_event: unknown) => {});
vi.mock("../audit/store.js", () => ({ insertAuditEvent }));

const { defineAction } = await import("../action.js");
const { getAppPermissionOverrides } = await import("../org/app-roles.js");
const { ForbiddenError } = await import("../sharing/errors.js");

beforeEach(() => {
  insertAuditEvent.mockClear();
});
afterEach(() => {
  vi.clearAllMocks();
});

describe("denial audit and override hardening", () => {
  it("audits 403 denials on read-only actions as admins-visible with structured errorCode", async () => {
    const readAction = defineAction({
      description: "Read sensitive doc",
      http: { method: "GET" },
      run: async () => {
        throw new ForbiddenError("Requires forms.edit", {
          denialCode: "app_permission",
          approver: "org_admin",
        });
      },
    });

    await expect(
      readAction.run(
        { secretQuery: "password" },
        {
          caller: "frontend",
          actionName: "get-doc",
          userEmail: "bob@acme.com",
          orgId: "acme",
        },
      ),
    ).rejects.toThrow("Requires forms.edit");

    expect(insertAuditEvent).toHaveBeenCalledTimes(1);
    expect(insertAuditEvent.mock.calls[0]?.[0]).toMatchObject({
      action: "get-doc",
      status: "denied",
      visibility: "admins",
      errorCode: "app_permission",
      input: null,
      orgId: "acme",
    });
  });

  it("writes zero audit rows for successful read-only actions", async () => {
    const okRead = defineAction({
      description: "List items",
      http: { method: "GET" },
      run: async () => ({ items: [] }),
    });
    await expect(
      okRead.run(
        {},
        { caller: "frontend", actionName: "list-items", orgId: "acme" },
      ),
    ).resolves.toEqual({ items: [] });
    expect(insertAuditEvent).not.toHaveBeenCalled();
  });

  it("throws AuthorizationUnavailableError on malformed app_permission_overrides.roles_json", async () => {
    const dbClient = await import("../db/client.js");
    const spy = vi.spyOn(dbClient, "getDbExec").mockReturnValue({
      execute: vi.fn(async () => ({
        rows: [{ permission: "broken", roles_json: "{not-json" }],
        rowsAffected: 0,
      })),
    } as never);
    try {
      await expect(
        getAppPermissionOverrides("forms", "acme"),
      ).rejects.toMatchObject({
        statusCode: 503,
        errorCode: "authorization_unavailable",
        reason: "corrupt_override",
      });
    } finally {
      spy.mockRestore();
    }

    const nonArraySpy = vi.spyOn(dbClient, "getDbExec").mockReturnValue({
      execute: vi.fn(async () => ({
        rows: [{ permission: "nonarray", roles_json: '{"editor":true}' }],
        rowsAffected: 0,
      })),
    } as never);
    try {
      await expect(
        getAppPermissionOverrides("forms", "acme"),
      ).rejects.toMatchObject({
        statusCode: 503,
        reason: "corrupt_override",
      });
    } finally {
      nonArraySpy.mockRestore();
    }
  });
});
