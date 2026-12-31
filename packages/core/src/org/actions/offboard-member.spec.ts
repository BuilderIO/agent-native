import { beforeEach, describe, expect, it, vi } from "vitest";

const mockExecute = vi.hoisted(() => vi.fn());
const mockOffboardMember = vi.hoisted(() => vi.fn());

vi.mock("../../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../db/client.js")>()),
  getDbExec: () => ({ execute: mockExecute }),
}));
vi.mock("../../identity/offboard.js", () => ({
  offboardMember: (...args: unknown[]) => mockOffboardMember(...args),
}));
vi.mock("../actions.js", () => ({
  requireOrgMember: async () => ({
    email: "owner@example.test",
    orgId: "org-1",
  }),
}));
vi.mock("h3", async (importOriginal) => ({
  ...(await importOriginal<typeof import("h3")>()),
  createError: (options: any) =>
    Object.assign(new Error(options?.statusMessage), options),
  defineEventHandler: (handler: any) => handler,
  getMethod: (event: any) => event._method ?? "GET",
  getHeader: (event: any, name: string) => event._headers?.[name.toLowerCase()],
  getRequestHeader: (event: any, name: string) =>
    event._headers?.[name.toLowerCase()],
  getRequestHeaders: (event: any) => event._headers ?? {},
  getCookie: () => undefined,
  getRequestURL: (event: any) =>
    new URL(
      event.req?.url ??
        "http://localhost/_agent-native/actions/offboard-member",
    ),
  getRequestIP: () => "127.0.0.1",
  readBody: (event: any) => event.req.json(),
  setResponseStatus: (event: any, status: number) => {
    event._status = status;
  },
  setResponseHeader: (event: any, name: string, value: string) => {
    event._responseHeaders = {
      ...(event._responseHeaders ?? {}),
      [name.toLowerCase()]: value,
    };
  },
}));
vi.mock("../../server/framework-request-handler.js", () => ({
  getH3App: (app: any) => app,
}));

import {
  __resetProcessMemberOrgCacheForTests,
  cachedMemberships,
} from "../request-org-cache.js";
import offboardMemberAction from "./offboard-member.js";

const ctx = {
  caller: "frontend" as const,
  userEmail: "owner@example.test",
  orgId: "org-1",
};
const args = {
  email: "Member@Example.test",
  transferTo: "successor@example.test",
};

describe("offboard-member invalidates cached memberships", () => {
  beforeEach(() => {
    __resetProcessMemberOrgCacheForTests();
    vi.clearAllMocks();
    mockExecute.mockImplementation(async ({ sql }: { sql: string }) =>
      sql.includes("federation_removal_pending_at FROM org_members")
        ? { rows: [{ role: "member", federation_removal_pending_at: null }] }
        : { rows: [{ one: 1 }] },
    );
    mockOffboardMember.mockResolvedValue({ removedMemberships: 1 });
  });

  it("returns a typed 404 from the HTTP route when the target is missing", async () => {
    const { mountActionRoutes } = await import("../../server/action-routes.js");
    const mounted: Array<{ path: string; handler: any }> = [];
    mockExecute.mockImplementation(async ({ sql }: { sql: string }) =>
      sql.includes(
        "SELECT role, federation_removal_pending_at FROM org_members",
      )
        ? { rows: [] }
        : { rows: [{ role: "owner" }] },
    );
    mountActionRoutes(
      {
        use: vi.fn((path: string, handler: any) =>
          mounted.push({ path, handler }),
        ),
      },
      {
        "offboard-member": { ...offboardMemberAction, uiOnly: false } as any,
      },
      {
        getOwnerFromEvent: async () => "owner@example.test",
        resolveOrgId: async () => "org-1",
      },
    );
    const event: any = {
      context: {},
      _method: "POST",
      _headers: {
        "sec-fetch-site": "same-origin",
        "x-agent-native-frontend": "1",
      },
      req: {
        url: "http://localhost/_agent-native/actions/offboard-member",
        json: async () => args,
      },
    };

    const result = await mounted[0]!.handler(event);

    expect(event._status).toBe(404);
    expect(result).toEqual({
      error: "Member not found in the active organization.",
      errorCode: "not_found",
    });
    expect(mockOffboardMember).not.toHaveBeenCalled();
  });

  it("re-reads the removed member's memberships after the removal", async () => {
    await cachedMemberships("member@example.test", async () => [
      { orgId: "org-1" },
    ]);

    await offboardMemberAction.run(args, ctx);

    expect(mockOffboardMember).toHaveBeenCalledWith(
      expect.anything(),
      "member@example.test",
      {
        transferTo: "successor@example.test",
        orgId: "org-1",
        actorEmail: "owner@example.test",
      },
    );
    const after = vi.fn(async () => []);
    await expect(
      cachedMemberships("member@example.test", after),
    ).resolves.toEqual([]);
    expect(after).toHaveBeenCalledTimes(1);
  });

  it("re-reads memberships when the removal reports a failure after it may have committed", async () => {
    await cachedMemberships("member@example.test", async () => [
      { orgId: "org-1" },
    ]);
    mockOffboardMember.mockRejectedValueOnce(
      new Error("reply lost after commit"),
    );

    await expect(offboardMemberAction.run(args, ctx)).rejects.toThrow(
      "reply lost after commit",
    );

    const after = vi.fn(async () => []);
    await cachedMemberships("member@example.test", after);
    expect(after).toHaveBeenCalledTimes(1);
  });
});
