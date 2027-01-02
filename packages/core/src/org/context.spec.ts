import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockExecute = vi.fn();
const mockGetSession = vi.fn();
const mockGetUserSetting = vi.fn();
const mockPutUserSetting = vi.fn();
const mockGetSetting = vi.fn();
const mockAppStatePut = vi.fn();
const mockValidateFederatedMembership = vi.fn();

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getDbExec: () => ({ execute: mockExecute }),
  isLocalDatabase: () => true,
}));
vi.mock("../server/auth.js", () => ({
  getSession: (...args: any[]) => mockGetSession(...args),
  crossSiteCookieAttrs: () => ({ sameSite: "lax", secure: false }),
}));
vi.mock("../settings/user-settings.js", () => ({
  getUserSetting: (...args: any[]) => mockGetUserSetting(...args),
  putUserSetting: (...args: any[]) => mockPutUserSetting(...args),
}));
vi.mock("../settings/store.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../settings/store.js")>()),
  getSetting: (...args: any[]) => mockGetSetting(...args),
}));
vi.mock("../application-state/store.js", () => ({
  appStatePut: (...args: any[]) => mockAppStatePut(...args),
}));
vi.mock("./federation.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./federation.js")>()),
  validateFederatedOrganizationMembership: mockValidateFederatedMembership,
}));

import { markVerifiedServiceIdentityForEvent } from "../server/request-context.js";
import { runWithRequestContext } from "../server/request-context.js";
import { ForbiddenError } from "../sharing/access.js";
import { setActiveOrgId } from "./active-org.js";
import { __resetDomainMatchCacheForTests } from "./auto-join-domain.js";
import {
  getOrgContext,
  getOrgScopeResolutionError,
  hasForbiddenOrgScope,
  hasOrgScopeResolutionUnavailable,
  resolveOrgIdForEmail,
  resolveOrgScopeForEmail,
  resolveActiveOrgIdForStorageCredential,
  resolveCallerWorkspaceForEmail,
  resolveOrgIdForEmailViaEvent,
  createOrganization,
  bootstrapAdminOrganization,
  getOrgDomain,
  getOrgA2ASecret,
  getA2ASecretByDomain,
  resolveA2AOrganizationCredentialsByDomain,
  resolveA2AOrganizationMetadataByDomain,
  isSoleOrgDomain,
  lookupOrgByDomain,
  listOrgMemberships,
  listOrgMembershipsForEvent,
  markActiveOrgSelectionChanged,
  resolveOrgByDomain,
} from "./context.js";
import {
  clearOrgCreationPoliciesForTests,
  registerOrgCreationPolicy,
} from "./org-creation-policies.js";
import {
  __resetProcessMemberOrgCacheForTests,
  invalidateActiveOrgSettingCache,
  invalidateMemberOrgCaches,
} from "./request-org-cache.js";

// File-scope, so a describe block added later cannot forget it. The membership
// and domain-match caches are process state: without this, one test's rows
// answer the next test's query and the mock's call count is never what the
// assertion expects.
beforeEach(() => {
  __resetProcessMemberOrgCacheForTests();
  __resetDomainMatchCacheForTests();
});

function makeEvent(cookie?: string) {
  return {
    context: {},
    req: { headers: new Headers(cookie ? { cookie } : {}) },
    res: { headers: new Headers() },
  } as any;
}

function selectionCookieFrom(event: any): string {
  const [cookie] = event.res.headers.getSetCookie();
  expect(cookie).toMatch(/^an_org_selection=[\w-]{16,64}; .*HttpOnly/);
  return cookie.split(";")[0];
}

let EVENT: ReturnType<typeof makeEvent>;

function queueSelect(...rows: any[][]) {
  for (const r of rows) {
    mockExecute.mockResolvedValueOnce({ rows: r });
  }
}

describe("fresh membership reads", () => {
  it("bypasses a cached membership after revocation", async () => {
    mockExecute.mockReset();
    mockExecute.mockResolvedValueOnce({
      rows: [{ orgId: "org-1", role: "member", orgName: "Org" }],
    });
    mockExecute.mockResolvedValueOnce({ rows: [] });
    expect(await listOrgMemberships("alice@example.test")).toHaveLength(1);
    expect(
      await listOrgMemberships("alice@example.test", { fresh: true }),
    ).toEqual([]);
    expect(mockExecute).toHaveBeenCalledTimes(2);
  });
});

describe("getOrgContext", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockValidateFederatedMembership.mockReset();
    mockExecute.mockResolvedValue({ rows: [] });
    mockGetUserSetting.mockResolvedValue(null);
    mockGetSetting.mockResolvedValue(null);
    mockAppStatePut.mockResolvedValue(undefined);
    delete process.env.AUTO_CREATE_DEFAULT_ORG;
    EVENT = makeEvent();
  });

  it("returns the empty context for an unauthenticated request", async () => {
    mockGetSession.mockResolvedValue(null);
    const ctx = await getOrgContext(EVENT);
    expect(ctx).toEqual({ email: "", orgId: null, orgName: null, role: null });
    expect(mockExecute).not.toHaveBeenCalled();
  });

  it("rejects a missing membership table instead of marking Personal scope", async () => {
    mockGetSession.mockResolvedValue({ email: "a@b.com" });
    const cause = new Error('relation "org_members" does not exist');
    mockExecute.mockRejectedValueOnce(cause);

    await expect(getOrgContext(EVENT)).rejects.toMatchObject({
      name: "SessionResolutionLookupError",
      statusCode: 500,
      cause,
    });
    expect(hasOrgScopeResolutionUnavailable(EVENT)).toBe(true);
  });

  it("resolves a verified service identity for an existing unlinked org", async () => {
    mockGetSession.mockResolvedValue({
      email: "svc-pr-recap@service.org-1",
      orgId: "org-1",
    });
    markVerifiedServiceIdentityForEvent(EVENT, {
      userEmail: "svc-pr-recap@service.org-1",
      orgId: "org-1",
    });
    mockExecute.mockResolvedValueOnce({
      rows: [{ identity_authority: null, identity_id: null }],
    });

    await expect(getOrgContext(EVENT)).resolves.toEqual({
      email: "svc-pr-recap@service.org-1",
      orgId: "org-1",
      orgName: null,
      role: "member",
    });
    expect(mockExecute).toHaveBeenCalledOnce();
    expect(mockExecute).toHaveBeenCalledWith({
      sql: expect.stringContaining("FROM organizations"),
      args: ["org-1"],
    });
  });

  it("does not infer org membership from an unverified service-shaped email", async () => {
    mockGetSession.mockResolvedValue({
      email: "svc-pr-recap@service.org-1",
      orgId: "org-1",
    });

    await expect(getOrgContext(EVENT)).resolves.toEqual({
      email: "svc-pr-recap@service.org-1",
      orgId: null,
      orgName: null,
      role: null,
    });
    expect(
      mockExecute.mock.calls.map(([query]) => [query.sql, query.args]),
    ).toContainEqual([
      expect.stringContaining("FROM org_members"),
      ["svc-pr-recap@service.org-1"],
    ]);
  });

  it("denies a verified service identity for a federated org", async () => {
    mockGetSession.mockResolvedValue({
      email: "svc-pr-recap@service.org-1",
      orgId: "org-1",
    });
    markVerifiedServiceIdentityForEvent(EVENT, {
      userEmail: "svc-pr-recap@service.org-1",
      orgId: "org-1",
    });
    mockExecute.mockResolvedValueOnce({
      rows: [
        {
          identity_authority: "https://identity.example.test",
          identity_id: "org-upstream-1",
        },
      ],
    });

    await expect(getOrgContext(EVENT)).resolves.toEqual({
      email: "svc-pr-recap@service.org-1",
      orgId: null,
      orgName: null,
      role: null,
    });
  });

  it("looks up memberships by LOWERCASED email", async () => {
    mockGetSession.mockResolvedValue({ email: "Alice@Builder.IO" });
    queueSelect([{ orgId: "org1", role: "member", orgName: "Builder" }]);
    await getOrgContext(EVENT);
    const call = mockExecute.mock.calls[0][0];
    expect(call.sql).toContain("FROM org_members");
    expect(call.args).toEqual(["alice@builder.io"]);
  });

  it("falls back to the first membership when session has no orgId", async () => {
    mockGetSession.mockResolvedValue({ email: "a@b.com" });
    queueSelect([
      { orgId: "first", role: "owner", orgName: "First Co" },
      { orgId: "second", role: "member", orgName: "Second Co" },
    ]);
    const ctx = await getOrgContext(EVENT);
    expect(ctx).toEqual({
      email: "a@b.com",
      orgId: "first",
      orgName: "First Co",
      role: "owner",
    });
  });

  it("honors a valid session.orgId over the first membership", async () => {
    mockGetSession.mockResolvedValue({
      email: "a@b.com",
      orgId: "second",
      orgRole: "admin",
    });
    queueSelect([
      { orgId: "first", role: "owner", orgName: "First Co" },
      { orgId: "second", role: "member", orgName: "Second Co" },
    ]);
    const ctx = await getOrgContext(EVENT);
    expect(ctx).toEqual({
      email: "a@b.com",
      orgId: "second",
      orgName: "Second Co",
      role: "member",
    });
  });

  it("pins a delegated owner identity to its asserted org and caps it at member", async () => {
    mockGetSession.mockResolvedValue({
      email: "owner@example.test",
      orgId: "other-org",
      orgRole: "owner",
    });
    queueSelect([
      { orgId: "asserted-org", role: "owner", orgName: "Asserted" },
      { orgId: "other-org", role: "admin", orgName: "Session" },
    ]);

    const ctx = await runWithRequestContext(
      {
        a2aIdentityAssurance: "org-member",
        userEmail: "OWNER@example.test",
        orgId: "asserted-org",
      },
      () => getOrgContext(EVENT),
    );

    expect(ctx).toEqual({
      email: "owner@example.test",
      orgId: "asserted-org",
      orgName: "Asserted",
      role: "member",
    });
    expect(mockGetUserSetting).not.toHaveBeenCalled();
    expect(mockExecute).toHaveBeenCalledTimes(1);
  });

  it("does not resolve a delegated identity when the session user does not match", async () => {
    mockGetSession.mockResolvedValue({
      email: "other@example.test",
      orgId: "asserted-org",
      orgRole: "owner",
    });

    const lookup = runWithRequestContext(
      {
        a2aIdentityAssurance: "org-member",
        userEmail: "owner@example.test",
        orgId: "asserted-org",
      },
      () => getOrgContext(EVENT),
    );

    await expect(lookup).rejects.toBeInstanceOf(ForbiddenError);
    expect(mockExecute).not.toHaveBeenCalled();
  });

  it("does not fall back to a session org when delegated membership is unreadable", async () => {
    mockGetSession.mockResolvedValue({
      email: "owner@example.test",
      orgId: "other-org",
      orgRole: "owner",
    });
    const cause = Object.assign(new Error("db query timed out"), {
      code: "57014",
    });
    mockExecute.mockRejectedValueOnce(cause);

    const lookup = runWithRequestContext(
      {
        a2aIdentityAssurance: "org-member",
        userEmail: "owner@example.test",
        orgId: "asserted-org",
      },
      () => getOrgContext(EVENT),
    );

    await expect(lookup).rejects.toMatchObject({ statusCode: 503, cause });
    expect(hasOrgScopeResolutionUnavailable(EVENT)).toBe(true);
  });

  it("drops a session.orgId the user is no longer a member of", async () => {
    mockGetSession.mockResolvedValue({
      email: "a@b.com",
      orgId: "ghost-org",
      orgRole: "owner",
    });
    queueSelect([{ orgId: "real", role: "member", orgName: "Real Co" }]);
    const ctx = await getOrgContext(EVENT);
    expect(ctx).toEqual({
      email: "a@b.com",
      orgId: null,
      orgName: null,
      role: null,
    });
  });

  it("normalizes a bogus session.orgRole to null", async () => {
    mockGetSession.mockResolvedValue({
      email: "a@b.com",
      orgId: "ghost-org",
      orgRole: "superuser", // not a valid OrgRole
    });
    queueSelect([]);
    const ctx = await getOrgContext(EVENT);
    expect(ctx.orgId).toBeNull();
    expect(ctx.role).toBeNull();
  });

  it("ignores a whitespace-only session.orgId", async () => {
    mockGetSession.mockResolvedValue({ email: "a@b.com", orgId: "   " });
    queueSelect([{ orgId: "real", role: "member", orgName: "Real Co" }]);
    const ctx = await getOrgContext(EVENT);
    expect(ctx.orgId).toBe("real");
  });

  it("honors active-org-id user setting when in multiple orgs", async () => {
    mockGetSession.mockResolvedValue({
      email: "a@b.com",
      emailVerified: true,
    });
    queueSelect([
      { orgId: "first", role: "owner", orgName: "First Co" },
      { orgId: "second", role: "member", orgName: "Second Co" },
    ]);
    mockGetUserSetting.mockResolvedValue({ orgId: "second" });
    const ctx = await getOrgContext(EVENT);
    expect(ctx.orgId).toBe("second");
    expect(ctx.role).toBe("member");
    expect(mockGetUserSetting).toHaveBeenCalledWith("a@b.com", "active-org-id");
    expect(mockExecute).toHaveBeenCalledTimes(2);
  });

  it("falls back to first membership when active-org-id points to a non-membership", async () => {
    mockGetSession.mockResolvedValue({ email: "a@b.com" });
    queueSelect([
      { orgId: "first", role: "owner", orgName: "First Co" },
      { orgId: "second", role: "member", orgName: "Second Co" },
    ]);
    mockGetUserSetting.mockResolvedValue({ orgId: "left-this-org" });
    const ctx = await getOrgContext(EVENT);
    expect(ctx.orgId).toBe("first");
  });

  it("falls back to the only membership when no active-org preference exists", async () => {
    mockGetSession.mockResolvedValue({
      email: "a@b.com",
      emailVerified: true,
    });
    queueSelect([{ orgId: "only", role: "owner", orgName: "Only Co" }]);
    const ctx = await getOrgContext(EVENT);
    expect(ctx.orgId).toBe("only");
    expect(mockGetUserSetting).toHaveBeenCalledWith("a@b.com", "active-org-id");
    expect(mockExecute).toHaveBeenCalledTimes(2);
  });

  it("honors an explicit Personal choice for a user in exactly one org", async () => {
    mockGetSession.mockResolvedValue({
      email: "a@b.com",
      orgId: "only",
      orgRole: "owner",
    });
    queueSelect([{ orgId: "only", role: "owner", orgName: "Only Co" }]);
    mockGetUserSetting.mockResolvedValue({ orgId: null });

    expect(await getOrgContext(EVENT)).toEqual({
      email: "a@b.com",
      orgId: null,
      orgName: null,
      role: null,
    });
  });

  it("honors an explicit Personal choice for a user in multiple orgs", async () => {
    mockGetSession.mockResolvedValue({ email: "a@b.com", orgId: "first" });
    queueSelect([
      { orgId: "first", role: "owner", orgName: "First Co" },
      { orgId: "second", role: "member", orgName: "Second Co" },
    ]);
    mockGetUserSetting.mockResolvedValue({ orgId: null });

    expect((await getOrgContext(EVENT)).orgId).toBeNull();
  });

  it("shares the Personal preference read with HTTP session org backfill", async () => {
    mockGetSession.mockResolvedValue({ email: "a@b.com" });
    queueSelect([{ orgId: "only", role: "owner", orgName: "Only Co" }]);
    mockGetUserSetting.mockResolvedValue({ orgId: null });

    expect(await resolveOrgIdForEmailViaEvent(EVENT, "a@b.com")).toBeNull();
    expect((await getOrgContext(EVENT)).orgId).toBeNull();
    expect(mockExecute).toHaveBeenCalledTimes(1);
    expect(mockGetUserSetting).toHaveBeenCalledTimes(1);
  });

  it("does not run domain auto-join once the user is in their domain org", async () => {
    mockGetSession.mockResolvedValue({ email: "member@builder.io" });
    queueSelect([
      {
        orgId: "builder",
        role: "member",
        orgName: "Builder.io",
        allowedDomain: "builder.io",
      },
    ]);

    const ctx = await getOrgContext(EVENT);

    expect(ctx).toEqual({
      email: "member@builder.io",
      orgId: "builder",
      orgName: "Builder.io",
      role: "member",
    });
    expect(mockExecute).toHaveBeenCalledTimes(1);
    expect(mockPutUserSetting).not.toHaveBeenCalled();
  });

  it("auto-joins a renamed personal workspace that no longer matches the name heuristic", async () => {
    mockGetSession.mockResolvedValue({
      email: "brent@builder.io",
      name: "Brent Locks",
      emailVerified: true,
    });
    mockGetUserSetting.mockResolvedValue({ orgId: "personal_org" });
    mockExecute.mockResolvedValueOnce({
      rows: [
        {
          orgId: "personal_org",
          role: "owner",
          orgName: "Rocket Ship HQ",
          allowedDomain: null,
        },
      ],
    });
    mockExecute.mockResolvedValueOnce({ rows: [{ orgId: "builder_io" }] });
    mockExecute.mockResolvedValueOnce({ rows: [] });
    mockExecute.mockResolvedValueOnce({
      rows: [
        {
          orgId: "personal_org",
          role: "owner",
          orgName: "Rocket Ship HQ",
          allowedDomain: null,
        },
        {
          orgId: "builder_io",
          role: "member",
          orgName: "Builder.io",
          allowedDomain: "builder.io",
        },
      ],
    });
    mockExecute.mockResolvedValueOnce({ rows: [{ memberCount: 1 }] });

    expect(await getOrgContext(EVENT)).toEqual({
      email: "brent@builder.io",
      orgId: "builder_io",
      orgName: "Builder.io",
      role: "member",
    });
    expect(mockPutUserSetting).toHaveBeenCalledWith(
      "brent@builder.io",
      "active-org-id",
      { orgId: "builder_io" },
    );
  });

  it("joins the domain org without moving a user out of a shared team", async () => {
    mockGetSession.mockResolvedValue({
      email: "consultant@builder.io",
      emailVerified: true,
    });
    mockGetUserSetting.mockResolvedValue({ orgId: "acme" });
    mockExecute.mockResolvedValueOnce({
      rows: [
        {
          orgId: "acme",
          role: "member",
          orgName: "Acme Co",
          allowedDomain: null,
        },
      ],
    });
    mockExecute.mockResolvedValueOnce({ rows: [{ orgId: "builder_io" }] });
    mockExecute.mockResolvedValueOnce({ rows: [] });
    mockExecute.mockResolvedValueOnce({
      rows: [
        {
          orgId: "acme",
          role: "member",
          orgName: "Acme Co",
          allowedDomain: null,
        },
        {
          orgId: "builder_io",
          role: "member",
          orgName: "Builder.io",
          allowedDomain: "builder.io",
        },
      ],
    });

    expect(await getOrgContext(EVENT)).toEqual({
      email: "consultant@builder.io",
      orgId: "acme",
      orgName: "Acme Co",
      role: "member",
    });
    expect(mockPutUserSetting).not.toHaveBeenCalled();
  });

  it("returns null org for a zero-membership user when auto-create is disabled", async () => {
    process.env.AUTO_CREATE_DEFAULT_ORG = "0";
    mockGetSession.mockResolvedValue({ email: "loner@b.com" });
    queueSelect([]);
    const ctx = await getOrgContext(EVENT);
    expect(ctx).toEqual({
      email: "loner@b.com",
      orgId: null,
      orgName: null,
      role: null,
    });
    expect(mockPutUserSetting).not.toHaveBeenCalled();
  });

  it("auto-joins an existing zero-membership user into their domain org", async () => {
    mockGetSession.mockResolvedValue({
      email: "existing@Builder.IO",
      emailVerified: true,
    });
    mockExecute.mockResolvedValueOnce({ rows: [] });
    mockExecute.mockResolvedValueOnce({
      rows: [{ orgId: "builder_io" }],
    });
    mockExecute.mockResolvedValueOnce({ rows: [] });
    mockExecute.mockResolvedValueOnce({
      rows: [{ orgId: "builder_io", role: "member", orgName: "Builder.io" }],
    });

    const ctx = await getOrgContext(EVENT);

    expect(ctx).toEqual({
      email: "existing@Builder.IO",
      orgId: "builder_io",
      orgName: "Builder.io",
      role: "member",
    });
    expect(mockPutUserSetting).toHaveBeenCalledWith(
      "existing@Builder.IO",
      "active-org-id",
      { orgId: "builder_io" },
    );

    const calls = mockExecute.mock.calls.map((c) => c[0]);
    expect(calls[1].sql).toContain("LOWER(o.allowed_domain)");
    expect(calls[1].args).toEqual([
      "existing@builder.io",
      "existing@builder.io",
      "builder.io",
    ]);
    expect(calls[2].sql).toContain("INSERT INTO org_members");
    expect(calls.some((c) => c.sql.includes("INSERT INTO organizations"))).toBe(
      false,
    );
  });

  it("does not auto-join a domain org for an unverified session", async () => {
    process.env.AUTO_CREATE_DEFAULT_ORG = "0";
    mockGetSession.mockResolvedValue({
      email: "unverified@builder.io",
      emailVerified: false,
    });
    queueSelect([]);

    await expect(getOrgContext(EVENT)).resolves.toEqual({
      email: "unverified@builder.io",
      orgId: null,
      orgName: null,
      role: null,
    });
    expect(mockExecute).toHaveBeenCalledTimes(1);
  });

  it("does not auto-join a domain org when verification is unknown", async () => {
    process.env.AUTO_CREATE_DEFAULT_ORG = "0";
    mockGetSession.mockResolvedValue({ email: "legacy@builder.io" });
    queueSelect([]);

    await expect(getOrgContext(EVENT)).resolves.toEqual({
      email: "legacy@builder.io",
      orgId: null,
      orgName: null,
      role: null,
    });
    expect(mockExecute).toHaveBeenCalledTimes(1);
  });

  it("activates a newly joined domain org over an existing personal org", async () => {
    mockGetSession.mockResolvedValue({
      email: "teammate@builder.io",
      emailVerified: true,
    });
    mockGetUserSetting.mockResolvedValueOnce({ orgId: "personal_org" });
    mockExecute.mockResolvedValueOnce({
      rows: [
        {
          orgId: "personal_org",
          role: "owner",
          orgName: "Teammate's workspace",
        },
      ],
    });
    mockExecute.mockResolvedValueOnce({
      rows: [{ orgId: "builder_io" }],
    });
    mockExecute.mockResolvedValueOnce({ rows: [] });
    mockExecute.mockResolvedValueOnce({
      rows: [
        {
          orgId: "personal_org",
          role: "owner",
          orgName: "Teammate's workspace",
        },
        { orgId: "builder_io", role: "member", orgName: "Builder.io" },
      ],
    });

    const ctx = await getOrgContext(EVENT);

    expect(ctx).toEqual({
      email: "teammate@builder.io",
      orgId: "builder_io",
      orgName: "Builder.io",
      role: "member",
    });
    expect(mockPutUserSetting).toHaveBeenCalledWith(
      "teammate@builder.io",
      "active-org-id",
      { orgId: "builder_io" },
    );
  });

  it("prefers a newly joined domain org over a backfilled session org", async () => {
    mockGetSession.mockResolvedValue({
      email: "teammate@builder.io",
      orgId: "personal_org",
      emailVerified: true,
    });
    mockGetUserSetting.mockResolvedValueOnce({ orgId: "personal_org" });
    mockExecute.mockResolvedValueOnce({
      rows: [
        {
          orgId: "personal_org",
          role: "owner",
          orgName: "Teammate's workspace",
        },
      ],
    });
    mockExecute.mockResolvedValueOnce({
      rows: [{ orgId: "builder_io" }],
    });
    mockExecute.mockResolvedValueOnce({ rows: [] });
    mockExecute.mockResolvedValueOnce({
      rows: [
        {
          orgId: "personal_org",
          role: "owner",
          orgName: "Teammate's workspace",
        },
        { orgId: "builder_io", role: "member", orgName: "Builder.io" },
      ],
    });

    const ctx = await getOrgContext(EVENT);

    expect(ctx).toEqual({
      email: "teammate@builder.io",
      orgId: "builder_io",
      orgName: "Builder.io",
      role: "member",
    });
    expect(mockPutUserSetting).toHaveBeenCalledWith(
      "teammate@builder.io",
      "active-org-id",
      { orgId: "builder_io" },
    );
  });

  describe("membership-lookup failure (tables missing before migrations)", () => {
    it("rejects the lookup even when a session orgId is present", async () => {
      mockGetSession.mockResolvedValue({
        email: "a@b.com",
        orgId: "sess-org",
        orgRole: "admin",
      });
      const cause = new Error('relation "org_members" does not exist');
      mockExecute.mockRejectedValueOnce(cause);
      await expect(getOrgContext(EVENT)).rejects.toMatchObject({
        name: "SessionResolutionLookupError",
        statusCode: 500,
        cause,
      });
    });

    it("refuses a claimed session role until membership can be verified", async () => {
      mockGetSession.mockResolvedValue({
        email: "a@b.com",
        orgId: "sess-org",
        orgRole: "admin",
      });
      const cause = Object.assign(new Error("db query timed out"), {
        code: "57014",
      });
      mockExecute.mockRejectedValueOnce(cause);
      await expect(getOrgContext(EVENT)).rejects.toMatchObject({
        name: "SessionResolutionUnavailableError",
        statusCode: 503,
        cause,
      });
      const failure = getOrgScopeResolutionError(EVENT);
      expect(failure?.cause).toBe(cause);
      queueSelect([{ orgId: "sess-org", role: "member", orgName: "Verified" }]);
      await expect(getOrgContext(EVENT)).resolves.toEqual({
        email: "a@b.com",
        orgId: "sess-org",
        orgName: "Verified",
        role: "member",
      });
      expect(hasOrgScopeResolutionUnavailable(EVENT)).toBe(false);
      expect(getOrgScopeResolutionError(EVENT)).toBeUndefined();
    });

    it("rejects the lookup when there is no session orgId", async () => {
      mockGetSession.mockResolvedValue({ email: "a@b.com" });
      const cause = new Error('relation "org_members" does not exist');
      mockExecute.mockRejectedValueOnce(cause);
      await expect(getOrgContext(EVENT)).rejects.toMatchObject({
        name: "SessionResolutionLookupError",
        statusCode: 500,
        cause,
      });
    });
  });

  describe("membership-lookup failure (database unreadable)", () => {
    const transient = () =>
      Object.assign(new Error("db query timed out"), { code: "57014" });

    it("surfaces the failure instead of reporting no org", async () => {
      mockGetSession.mockResolvedValue({ email: "tim@b.com" });
      const cause = transient();
      mockExecute.mockRejectedValueOnce(cause);
      await expect(getOrgContext(EVENT)).rejects.toMatchObject({
        name: "SessionResolutionUnavailableError",
        statusCode: 503,
        cause,
      });
    });

    it("does not memoize the failure as 'no memberships'", async () => {
      mockGetSession.mockResolvedValue({ email: "tim@b.com" });
      mockExecute.mockRejectedValueOnce(transient());
      await expect(getOrgContext(EVENT)).rejects.toThrow();

      queueSelect([{ orgId: "builder_io", role: "owner", orgName: "Builder" }]);
      const ctx = await getOrgContext(EVENT);
      expect(ctx.orgId).toBe("builder_io");
    });
  });

  describe("per-event memoization", () => {
    it("returns the same result for two calls on the same event without an extra DB query", async () => {
      mockGetSession.mockResolvedValue({
        email: "memo@example.com",
        emailVerified: true,
        // No orgId: forces a real org_members lookup.
      });
      queueSelect([{ orgId: "org-memo", role: "owner", orgName: "Memo Co" }]);

      const event = makeEvent();
      const [ctx1, ctx2] = await Promise.all([
        getOrgContext(event),
        getOrgContext(event),
      ]);

      expect(ctx1).toBe(ctx2);
      expect(mockExecute).toHaveBeenCalledTimes(2);
    });

    it("does NOT share the cache between two different event objects", async () => {
      mockGetSession.mockResolvedValue({
        email: "split@example.com",
        emailVerified: true,
      });
      mockExecute
        .mockResolvedValueOnce({
          rows: [{ orgId: "org-a", role: "owner", orgName: "Org A" }],
        })
        .mockResolvedValueOnce({
          rows: [{ orgId: "org-b", role: "member", orgName: "Org B" }],
        });

      const eventA = makeEvent();
      const eventB = makeEvent();
      const [ctxA, ctxB] = await Promise.all([
        getOrgContext(eventA),
        getOrgContext(eventB),
      ]);

      expect(ctxA.orgId).toBe("org-a");
      expect(ctxB.orgId).toBe("org-b");
      expect(mockExecute).toHaveBeenCalledTimes(4);
    });

    it("reuses the active-org preference across requests, validated against memberships", async () => {
      mockGetSession.mockResolvedValue({ email: "switcher@example.com" });
      mockExecute.mockResolvedValue({
        rows: [
          { orgId: "org-a", role: "owner", orgName: "Org A" },
          { orgId: "org-b", role: "member", orgName: "Org B" },
        ],
      });
      mockGetUserSetting.mockResolvedValue({ orgId: "org-b" });

      expect(
        await resolveOrgIdForEmailViaEvent(makeEvent(), "switcher@example.com"),
      ).toBe("org-b");
      expect((await getOrgContext(makeEvent())).orgId).toBe("org-b");
      expect(mockGetUserSetting).toHaveBeenCalledTimes(1);

      // Removed from org-b: the cached preference still names it, and must not win.
      invalidateMemberOrgCaches();
      mockExecute.mockResolvedValue({
        rows: [{ orgId: "org-a", role: "owner", orgName: "Org A" }],
      });
      expect((await getOrgContext(makeEvent())).orgId).toBe("org-a");
      expect(mockGetUserSetting).toHaveBeenCalledTimes(1);
    });
  });

  describe("an org switch across instances", () => {
    let now = 5_000_000;

    beforeEach(() => {
      vi.spyOn(Date, "now").mockImplementation(() => now);
      vi.spyOn(console, "warn").mockImplementation(() => {});
      mockGetSession.mockResolvedValue({ email: "switcher@example.com" });
      mockExecute.mockResolvedValue({
        rows: [
          { orgId: "org-a", role: "owner", orgName: "Org A" },
          { orgId: "org-b", role: "member", orgName: "Org B" },
        ],
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("resolves the new org, including for a write, on an instance still caching the old one", async () => {
      mockGetUserSetting.mockResolvedValue({ orgId: "org-a" });
      expect((await getOrgContext(makeEvent())).orgId).toBe("org-a");

      // The switch lands on another instance: `putUserSetting` is mocked, so
      // this instance's cache is never told about the write.
      const switchEvent = makeEvent();
      mockGetUserSetting.mockResolvedValue({ orgId: "org-b" });
      await setActiveOrgId(
        "switcher@example.com",
        "org-b",
        "user switched organization",
        switchEvent,
      );
      const switched = selectionCookieFrom(switchEvent);

      // An org-scoped key save resolves its scope through getOrgContext.
      expect((await getOrgContext(makeEvent(switched))).orgId).toBe("org-b");

      // A client that never saw the switch keeps the cached answer for at
      // most the TTL.
      expect((await getOrgContext(makeEvent())).orgId).toBe("org-a");
      now += 15_001;
      expect((await getOrgContext(makeEvent())).orgId).toBe("org-b");
    });

    it("does not let a read from before the switch answer requests made after it", async () => {
      let releaseRead!: (value: { orgId: string }) => void;
      mockGetUserSetting.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            releaseRead = resolve;
          }),
      );
      const beforeSwitch = getOrgContext(makeEvent());
      await vi.waitFor(() => expect(mockGetUserSetting).toHaveBeenCalled());

      // The switch lands on this instance while that read is in flight.
      const switchEvent = makeEvent();
      mockGetUserSetting.mockResolvedValue({ orgId: "org-b" });
      invalidateActiveOrgSettingCache();
      markActiveOrgSelectionChanged(switchEvent);
      const switched = selectionCookieFrom(switchEvent);

      releaseRead({ orgId: "org-a" });
      expect((await beforeSwitch).orgId).toBe("org-a");

      expect((await getOrgContext(makeEvent(switched))).orgId).toBe("org-b");
      expect((await getOrgContext(makeEvent())).orgId).toBe("org-b");
    });

    it("ignores a malformed selection cookie instead of keying on it", async () => {
      mockGetUserSetting.mockResolvedValue({ orgId: "org-a" });
      await getOrgContext(makeEvent("an_org_selection=short"));
      await getOrgContext(makeEvent());

      expect(mockGetUserSetting).toHaveBeenCalledTimes(1);
    });
  });

  describe("AUTO_CREATE_DEFAULT_ORG", () => {
    afterEach(() => {
      delete process.env.AUTO_CREATE_DEFAULT_ORG;
      delete process.env.ORG_CREATION;
    });

    it("does not resolve or auto-create an org for anonymous waitlist identities", async () => {
      mockGetSession.mockResolvedValue({
        email: "anon-visitor@agent-native.com",
        emailVerified: true,
      });

      await expect(getOrgContext(EVENT)).resolves.toEqual({
        email: "anon-visitor@agent-native.com",
        orgId: null,
        orgName: null,
        role: null,
      });
      expect(mockExecute).not.toHaveBeenCalled();
      expect(mockPutUserSetting).not.toHaveBeenCalled();
      expect(mockAppStatePut).not.toHaveBeenCalled();
    });

    it.each([
      { phase: "claim", code: "42501" },
      { phase: "invitation", code: "57014" },
      { phase: "domain", code: "42501" },
      { phase: "creation", code: "57014" },
      { phase: "creation", code: "42501" },
      { phase: "creation", code: "42P01" },
    ])(
      "rejects failed $phase preparation ($code) with its classified cause",
      async ({ phase, code }) => {
        mockGetSession.mockResolvedValue({ email: "creator@example.test" });
        const cause = Object.assign(
          new Error("private org preparation failure"),
          { code },
        );
        let attempted = false;
        let orgWriteAttempts = 0;
        const queries: string[] = [];
        mockExecute.mockImplementation(async ({ sql }: { sql: string }) => {
          queries.push(sql);
          if (sql.includes("INSERT INTO organizations")) orgWriteAttempts += 1;
          const fails =
            phase === "claim"
              ? sql.includes("INSERT INTO settings")
              : phase === "invitation"
                ? sql.includes("FROM org_invitations")
                : phase === "domain"
                  ? sql.includes("LOWER(allowed_domain)")
                  : sql.includes("INSERT INTO organizations");
          if (fails) {
            attempted = true;
            throw cause;
          }
          return { rows: [] };
        });
        const rejected = getOrgContext(EVENT);
        await expect(rejected).rejects.toMatchObject({
          statusCode: code === "57014" ? 503 : 500,
          cause,
        });
        expect(attempted).toBe(true);
        expect(orgWriteAttempts).toBe(phase === "creation" ? 1 : 0);
        if (phase === "claim")
          expect(
            queries.some((sql) => sql.includes("DELETE FROM settings")),
          ).toBe(false);
        expect(hasOrgScopeResolutionUnavailable(EVENT)).toBe(true);
        const failure = getOrgScopeResolutionError(EVENT);
        expect(failure).toMatchObject({
          statusCode: code === "57014" ? 503 : 500,
        });
        expect(failure?.cause).toBe(cause);
        await expect(getOrgContext(EVENT)).rejects.toMatchObject({
          statusCode: code === "57014" ? 503 : 500,
          cause,
        });
      },
    );

    it("provisions a default org for a zero-membership user by default", async () => {
      mockGetSession.mockResolvedValue({
        email: "jane@startup.dev",
        name: "Jane Doe",
        emailVerified: true,
      });
      queueSelect(
        [], // memberships
        [], // domain auto-join lookup
        [], // acquireClaim INSERT settings (resolves -> claim acquired)
        [], // hasPendingInvitation
        [], // hasDomainMatch
        [], // INSERT organizations
        [], // INSERT org_members
      );
      const ctx = await getOrgContext(EVENT);
      expect(ctx.email).toBe("jane@startup.dev");
      expect(ctx.orgId).toBeTruthy();
      expect(ctx.role).toBe("owner");
      expect(ctx.orgName).toBe("Jane Doe's workspace");
      expect(mockPutUserSetting).toHaveBeenCalledWith(
        "jane@startup.dev",
        "active-org-id",
        { orgId: ctx.orgId },
      );
      expect(mockAppStatePut).toHaveBeenCalledWith(
        "jane@startup.dev",
        "onboarding:first-run-eligible",
        { orgId: ctx.orgId, at: expect.any(String) },
        { requestSource: "org-auto-create" },
      );
    });

    it("lists the auto-created org to later readers of the same request", async () => {
      mockGetSession.mockResolvedValue({
        email: "jane@startup.dev",
        name: "Jane Doe",
        emailVerified: true,
      });
      queueSelect(
        [], // memberships
        [], // domain auto-join lookup
        [], // acquireClaim INSERT settings (resolves -> claim acquired)
        [], // hasPendingInvitation
        [], // hasDomainMatch
        [], // INSERT organizations
        [], // INSERT org_members
      );
      const event = makeEvent();
      const ctx = await getOrgContext(event);
      const executeCalls = mockExecute.mock.calls.length;

      expect(
        await listOrgMembershipsForEvent(event, "jane@startup.dev", null),
      ).toEqual([
        expect.objectContaining({
          orgId: ctx.orgId,
          orgName: "Jane Doe's workspace",
          role: "owner",
        }),
      ]);
      expect(mockExecute.mock.calls.length).toBe(executeCalls);
    });

    it("derives the workspace name from the email local-part when session has no name", async () => {
      process.env.AUTO_CREATE_DEFAULT_ORG = "1";
      mockGetSession.mockResolvedValue({
        email: "john.q-public@startup.dev",
        emailVerified: true,
      });
      queueSelect([], [], [], [], [], [], []);
      const ctx = await getOrgContext(EVENT);
      expect(ctx.orgName).toBe("John Q Public's workspace");
    });

    it("does NOT auto-create when the user has a pending invitation", async () => {
      process.env.AUTO_CREATE_DEFAULT_ORG = "1";
      mockGetSession.mockResolvedValue({
        email: "invited@startup.dev",
        emailVerified: true,
      });
      queueSelect(
        [], // memberships
        [], // domain auto-join lookup
        [], // acquireClaim INSERT settings
        [], // recheck memberships under claim
        [{ "1": 1 }], // hasPendingInvitation -> has one
      );
      mockExecute.mockResolvedValueOnce({ rows: [] });
      const ctx = await getOrgContext(EVENT);
      expect(ctx.orgId).toBeNull();
      expect(hasOrgScopeResolutionUnavailable(EVENT)).toBe(false);
      expect(getOrgScopeResolutionError(EVENT)).toBeUndefined();
      expect(mockPutUserSetting).not.toHaveBeenCalled();
      const sqls = mockExecute.mock.calls.map((c) => c[0].sql);
      expect(sqls.some((s) => s.includes("INSERT INTO organizations"))).toBe(
        false,
      );
    });

    it("joins instead of auto-creating when the email domain already matches an org", async () => {
      process.env.AUTO_CREATE_DEFAULT_ORG = "1";
      mockGetSession.mockResolvedValue({
        email: "new@builder.io",
        emailVerified: true,
      });
      queueSelect(
        [], // memberships
        [{ orgId: "builder_io" }], // domain auto-join lookup
        [], // INSERT org_members
        [{ orgId: "builder_io", role: "member", orgName: "Builder.io" }],
      );
      const ctx = await getOrgContext(EVENT);
      expect(ctx).toMatchObject({
        email: "new@builder.io",
        orgId: "builder_io",
        orgName: "Builder.io",
        role: "member",
      });
      expect(mockPutUserSetting).toHaveBeenCalledWith(
        "new@builder.io",
        "active-org-id",
        { orgId: "builder_io" },
      );
      const sqls = mockExecute.mock.calls.map((c) => c[0].sql);
      expect(sqls.some((s) => s.includes("INSERT INTO organizations"))).toBe(
        false,
      );
    });

    it.each(["claim winner", "claim waiter"])(
      "selects the active workspace after a membership recheck (%s)",
      async (path) => {
        mockGetSession.mockResolvedValue({ email: "race@example.test" });
        mockGetUserSetting.mockResolvedValue({ orgId: "org-b" });
        let membershipReads = 0;
        mockExecute.mockImplementation(async ({ sql }) => {
          if (sql.includes("FROM org_members m")) {
            membershipReads++;
            return {
              rows:
                membershipReads === 1
                  ? []
                  : [
                      { orgId: "org-a", orgName: "A", role: "owner" },
                      { orgId: "org-b", orgName: "B", role: "member" },
                    ],
            };
          }
          if (sql.includes("INSERT INTO settings") && path === "claim waiter")
            throw new Error("duplicate key");
          if (sql.includes("UPDATE settings SET value"))
            return { rows: [], rowsAffected: 0 };
          return { rows: [] };
        });
        expect(await getOrgContext(EVENT)).toMatchObject({
          orgId: "org-b",
          role: "member",
        });
      },
    );

    it.each(["claim winner", "claim waiter"])(
      "validates a newly observed federated membership (%s)",
      async (path) => {
        mockGetSession.mockResolvedValue({ email: "race@example.test" });
        mockValidateFederatedMembership.mockResolvedValue({
          active: true,
          role: "member",
        });
        let membershipReads = 0;
        mockExecute.mockImplementation(async ({ sql }) => {
          if (sql.includes("FROM org_members m")) {
            membershipReads++;
            return {
              rows:
                membershipReads === 1
                  ? []
                  : [
                      {
                        orgId: "f",
                        orgName: "Federated",
                        role: "owner",
                        identityAuthority: "https://identity.example.test",
                        identityId: "f",
                      },
                    ],
            };
          }
          if (sql.includes("INSERT INTO settings") && path === "claim waiter")
            throw new Error("duplicate key");
          if (sql.includes("UPDATE settings SET value"))
            return { rows: [], rowsAffected: 0 };
          return { rows: [] };
        });
        expect(await getOrgContext(EVENT)).toMatchObject({
          orgId: "f",
          role: "member",
        });
        expect(mockValidateFederatedMembership).toHaveBeenCalledWith(EVENT, {
          orgId: "f",
          email: "race@example.test",
        });
      },
    );

    it("releases the claim when the membership recheck fails transiently", async () => {
      mockGetSession.mockResolvedValue({ email: "race@example.test" });
      let membershipReads = 0;
      mockExecute.mockImplementation(async ({ sql }) => {
        if (sql.includes("FROM org_members m") && ++membershipReads === 2) {
          throw Object.assign(new Error("connection failure"), {
            code: "08006",
          });
        }
        return { rows: [] };
      });
      await expect(getOrgContext(EVENT)).rejects.toMatchObject({
        statusCode: 503,
        cause: expect.objectContaining({ code: "08006" }),
      });
      expect(hasOrgScopeResolutionUnavailable(EVENT)).toBe(true);
      // raw-sql-ok: Vitest matcher asserting captured SQL; this statement does not construct or execute a query.
      expect(mockExecute).toHaveBeenCalledWith({
        sql: expect.stringContaining("DELETE FROM settings"),
        args: ["u:race@example.test:auto-create-claim"],
      });
    });

    it("waits for concurrent workspace creation before resolving requests", async () => {
      mockGetSession.mockResolvedValue({ email: "race@example.test" });
      let org: { orgId: string; orgName: string } | undefined;
      let membershipReady = false;
      let claimHeld = false;
      let enterInsert!: () => void;
      let finishInsert!: () => void;
      const inserting = new Promise<void>((resolve) => (enterInsert = resolve));
      const finish = new Promise<void>((resolve) => (finishInsert = resolve));
      mockExecute.mockImplementation(async ({ sql, args }) => {
        if (sql.includes("FROM org_members m")) {
          return { rows: membershipReady ? [{ ...org, role: "owner" }] : [] };
        }
        if (sql.includes("INSERT INTO settings")) {
          if (claimHeld) throw new Error("duplicate key");
          claimHeld = true;
        } else if (sql.includes("UPDATE settings SET value")) {
          return { rows: [], rowsAffected: 0 };
        } else if (sql.includes("INSERT INTO organizations")) {
          org = { orgId: args[0], orgName: args[1] };
        } else if (sql.includes("INSERT INTO org_members")) {
          enterInsert();
          await finish;
          membershipReady = true;
        }
        return { rows: [] };
      });
      const first = getOrgContext(makeEvent());
      await inserting;
      const others = [getOrgContext(makeEvent()), getOrgContext(makeEvent())];
      let settled = false;
      const all = Promise.all(others).then((result) => {
        settled = true;
        return result;
      });
      await new Promise((resolve) => setTimeout(resolve, 100));
      try {
        expect(settled).toBe(false);
      } finally {
        finishInsert();
      }
      const [created, ...concurrent] = [await first, ...(await all)];
      expect(created.orgId).toBeTruthy();
      expect(concurrent.map((ctx) => ctx.orgId)).toEqual([
        created.orgId,
        created.orgId,
      ]);
    });

    it("fails closed when a concurrent auto-create claim never completes", async () => {
      process.env.AUTO_CREATE_DEFAULT_ORG = "1";
      mockGetSession.mockResolvedValue({
        email: "racer@startup.dev",
        emailVerified: true,
      });
      mockExecute.mockResolvedValueOnce({ rows: [] });
      mockExecute.mockResolvedValueOnce({ rows: [] });
      mockExecute.mockRejectedValueOnce(
        new Error(
          "duplicate key value violates unique constraint settings_pkey",
        ),
      );
      mockExecute.mockResolvedValueOnce({ rowsAffected: 0 });
      await expect(getOrgContext(EVENT)).rejects.toMatchObject({
        statusCode: 503,
      });
      expect(hasOrgScopeResolutionUnavailable(EVENT)).toBe(true);
      expect(mockPutUserSetting).not.toHaveBeenCalled();
    });

    it("keeps a matching-domain creation deferral distinct from lookup failure", async () => {
      process.env.AUTO_CREATE_DEFAULT_ORG = "1";
      mockGetSession.mockResolvedValue({
        email: "new@company.example.test",
        emailVerified: false,
      });
      queueSelect([], [], [], [{ "1": 1 }], []);

      const ctx = await getOrgContext(EVENT);

      expect(ctx.orgId).toBeNull();
      expect(hasOrgScopeResolutionUnavailable(EVENT)).toBe(false);
      expect(getOrgScopeResolutionError(EVENT)).toBeUndefined();
      expect(mockPutUserSetting).not.toHaveBeenCalled();
      expect(
        mockExecute.mock.calls.some(([query]) =>
          query.sql.includes("INSERT INTO organizations"),
        ),
      ).toBe(false);
    });

    it("reclaims a STALE claim (TTL-expired) and proceeds to create the org", async () => {
      process.env.AUTO_CREATE_DEFAULT_ORG = "1";
      mockGetSession.mockResolvedValue({
        email: "stuck@startup.dev",
        name: "Stuck User",
        emailVerified: true,
      });
      mockExecute.mockResolvedValueOnce({ rows: [] });
      mockExecute.mockResolvedValueOnce({ rows: [] });
      mockExecute.mockRejectedValueOnce(
        new Error(
          "duplicate key value violates unique constraint settings_pkey",
        ),
      );
      mockExecute.mockResolvedValueOnce({ rowsAffected: 1 });
      mockExecute.mockResolvedValueOnce({ rows: [] });
      mockExecute.mockResolvedValueOnce({ rows: [] });
      mockExecute.mockResolvedValueOnce({ rows: [] });
      mockExecute.mockResolvedValueOnce({ rows: [] });
      mockExecute.mockResolvedValueOnce({ rows: [] });
      const ctx = await getOrgContext(EVENT);
      expect(ctx.orgId).toBeTruthy();
      expect(ctx.role).toBe("owner");
      expect(ctx.orgName).toBe("Stuck User's workspace");
      expect(mockPutUserSetting).toHaveBeenCalledWith(
        "stuck@startup.dev",
        "active-org-id",
        { orgId: ctx.orgId },
      );
    });

    it("does NOT auto-create when the invitation lookup ERRORS (fail closed)", async () => {
      // An unreadable invitation must prevent provisioning another workspace.
      process.env.AUTO_CREATE_DEFAULT_ORG = "1";
      mockGetSession.mockResolvedValue({
        email: "maybe-invited@startup.dev",
        emailVerified: true,
      });
      mockExecute.mockResolvedValueOnce({ rows: [] });
      mockExecute.mockResolvedValueOnce({ rows: [] });
      mockExecute.mockResolvedValueOnce({ rows: [] });
      mockExecute.mockResolvedValueOnce({ rows: [] });
      const cause = new Error('relation "org_invitations" does not exist');
      mockExecute.mockRejectedValueOnce(cause);
      mockExecute.mockResolvedValueOnce({ rows: [] });
      await expect(getOrgContext(EVENT)).rejects.toMatchObject({
        statusCode: 500,
        cause,
      });
      expect(mockPutUserSetting).not.toHaveBeenCalled();
      const sqls = mockExecute.mock.calls.map((c) => c[0].sql);
      expect(sqls.some((s) => s.includes("INSERT INTO organizations"))).toBe(
        false,
      );
    });

    it("does NOT auto-create when the flag is explicitly disabled", async () => {
      process.env.ORG_CREATION = "open";
      process.env.AUTO_CREATE_DEFAULT_ORG = "0";
      mockGetSession.mockResolvedValue({
        email: "loner@startup.dev",
        emailVerified: true,
      });
      queueSelect([], []);
      const ctx = await getOrgContext(EVENT);
      expect(ctx.orgId).toBeNull();
      expect(hasForbiddenOrgScope(EVENT)).toBe(false);
      expect(hasOrgScopeResolutionUnavailable(EVENT)).toBe(false);
      expect(mockGetSetting).not.toHaveBeenCalled();
      expect(
        mockExecute.mock.calls.some(([query]) =>
          query.sql.includes("INSERT INTO organizations"),
        ),
      ).toBe(false);
    });

    it("keeps an account without an organization out of org scope when creation is restricted", async () => {
      process.env.ORG_CREATION = "restricted";
      mockGetSession.mockResolvedValue({
        email: "customer@client.test",
        emailVerified: true,
      });
      queueSelect([], []);

      const ctx = await getOrgContext(EVENT);

      expect(ctx.orgId).toBeNull();
      expect(hasForbiddenOrgScope(EVENT)).toBe(true);
      expect(
        mockExecute.mock.calls.some(([query]) =>
          query.sql.includes("INSERT INTO organizations"),
        ),
      ).toBe(false);
    });

    it("does NOT auto-create a personal org when org creation is closed", async () => {
      process.env.ORG_CREATION = "closed";
      process.env.AUTO_CREATE_DEFAULT_ORG = "1";
      mockGetSession.mockResolvedValue({
        email: "employee@company.test",
        emailVerified: true,
      });
      queueSelect([], []);

      const ctx = await getOrgContext(EVENT);

      expect(ctx.orgId).toBeNull();
      expect(hasForbiddenOrgScope(EVENT)).toBe(true);
      expect(mockGetSetting).not.toHaveBeenCalled();
      expect(
        mockExecute.mock.calls.some(([query]) =>
          query.sql.includes("INSERT INTO organizations"),
        ),
      ).toBe(false);
    });

    describe("first-run onboarding eligibility marker", () => {
      afterEach(() => {
        delete process.env.AGENT_NATIVE_BUILD_FIRST_RUN_ONBOARDING;
      });

      it("does NOT write the marker when the build embedded first-run onboarding as off", async () => {
        process.env.AUTO_CREATE_DEFAULT_ORG = "1";
        process.env.AGENT_NATIVE_BUILD_FIRST_RUN_ONBOARDING = "off";
        mockGetSession.mockResolvedValue({
          email: "plan-user@startup.dev",
          emailVerified: true,
        });
        queueSelect([], [], [], [], [], [], []);
        const ctx = await getOrgContext(EVENT);
        expect(ctx.orgId).toBeTruthy();
        expect(ctx.role).toBe("owner");
        expect(mockAppStatePut).not.toHaveBeenCalled();
      });

      it("writes the marker when the build embedded an active first-run onboarding mode", async () => {
        process.env.AUTO_CREATE_DEFAULT_ORG = "1";
        process.env.AGENT_NATIVE_BUILD_FIRST_RUN_ONBOARDING = "connect";
        mockGetSession.mockResolvedValue({
          email: "clips-user@startup.dev",
          emailVerified: true,
        });
        queueSelect([], [], [], [], [], [], []);
        const ctx = await getOrgContext(EVENT);
        expect(mockAppStatePut).toHaveBeenCalledWith(
          "clips-user@startup.dev",
          "onboarding:first-run-eligible",
          { orgId: ctx.orgId, at: expect.any(String) },
          { requestSource: "org-auto-create" },
        );
      });

      it("writes the marker (fail-safe) when the build did not embed a mode", async () => {
        process.env.AUTO_CREATE_DEFAULT_ORG = "1";
        delete process.env.AGENT_NATIVE_BUILD_FIRST_RUN_ONBOARDING;
        mockGetSession.mockResolvedValue({
          email: "unknown-build-user@startup.dev",
          emailVerified: true,
        });
        queueSelect([], [], [], [], [], [], []);
        const ctx = await getOrgContext(EVENT);
        expect(mockAppStatePut).toHaveBeenCalledWith(
          "unknown-build-user@startup.dev",
          "onboarding:first-run-eligible",
          { orgId: ctx.orgId, at: expect.any(String) },
          { requestSource: "org-auto-create" },
        );
      });
    });
  });
});

describe("resolveOrgIdForEmailViaEvent membership", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockExecute.mockResolvedValue({ rows: [] });
    mockGetUserSetting.mockResolvedValue(null);
  });

  const resolveDelegated = (event: ReturnType<typeof makeEvent>) =>
    runWithRequestContext(
      {
        userEmail: "delegate@example.test",
        orgId: "delegated-org",
        a2aIdentityAssurance: "org-member",
      },
      () => resolveOrgIdForEmailViaEvent(event, "delegate@example.test"),
    );

  it.each(["42501", "08006"])(
    "rejects unavailable delegated membership (%s) instead of returning Personal",
    async (code) => {
      const cause = Object.assign(new Error("membership read failed"), {
        code,
      });
      mockExecute.mockRejectedValueOnce(cause);
      const lookup = resolveDelegated(makeEvent());
      await expect(lookup).rejects.toThrow();
      await expect(lookup).rejects.not.toBeInstanceOf(ForbiddenError);
      await expect(lookup).rejects.toBe(cause);
    },
  );

  it("preserves definitive refusal when membership is absent", async () => {
    await expect(resolveDelegated(makeEvent())).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it("returns a healthy delegated organization", async () => {
    queueSelect([
      { orgId: "delegated-org", role: "member", orgName: "Example" },
    ]);
    await expect(resolveDelegated(makeEvent())).resolves.toBe("delegated-org");
  });

  it.each(["42501", "08006", "42P01"])(
    "rejects unavailable ordinary membership (%s) without caching Personal scope",
    async (code) => {
      const cause = Object.assign(new Error("membership read failed"), {
        code,
      });
      mockExecute.mockRejectedValueOnce(cause);
      const event = makeEvent();
      const resolve = () =>
        runWithRequestContext({ userEmail: "member@example.test" }, () =>
          resolveOrgIdForEmailViaEvent(event, "member@example.test"),
        );
      await expect(resolve()).rejects.toBe(cause);
      queueSelect([
        { orgId: "ordinary-org", role: "member", orgName: "Example" },
      ]);
      await expect(resolve()).resolves.toBe("ordinary-org");
    },
  );

  it("returns Personal when the ordinary membership read succeeds without rows", async () => {
    await expect(
      resolveOrgIdForEmailViaEvent(makeEvent(), "personal@example.test"),
    ).resolves.toBeNull();
  });

  it("keeps an explicit Personal scope org-less without a membership read", async () => {
    await expect(
      runWithRequestContext(
        { userEmail: "personal@example.test", orgScope: "personal" },
        () =>
          resolveOrgIdForEmailViaEvent(makeEvent(), "personal@example.test"),
      ),
    ).resolves.toBeNull();
    expect(mockExecute).not.toHaveBeenCalled();
  });
});

describe("resolveOrgIdForEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockExecute.mockResolvedValue({ rows: [] });
    mockGetUserSetting.mockResolvedValue(null);
  });

  it("returns null when the user has no memberships", async () => {
    queueSelect([]);
    expect(await resolveOrgIdForEmail("nobody@b.com")).toBeNull();
  });

  it.each(["missing-member", "email-mismatch", "missing-org"])(
    "refuses delegated %s instead of reporting unavailable or Personal scope",
    async (scenario) => {
      const lookup = runWithRequestContext(
        {
          userEmail: "delegate@example.test",
          orgId: scenario === "missing-org" ? undefined : "delegated-org",
          a2aIdentityAssurance: "org-member",
        },
        () =>
          resolveOrgIdForEmail(
            scenario === "email-mismatch"
              ? "other@example.test"
              : "delegate@example.test",
          ),
      );
      await expect(lookup).rejects.toBeInstanceOf(ForbiddenError);
      await expect(lookup).rejects.toMatchObject({ statusCode: 403 });
    },
  );

  it("refuses a revoked delegation at the scope result boundary", async () => {
    await expect(
      runWithRequestContext(
        {
          userEmail: "delegate@example.test",
          orgId: "delegated-org",
          a2aIdentityAssurance: "org-member",
        },
        () => resolveOrgScopeForEmail("delegate@example.test"),
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("keeps a valid delegation pinned to its organization", async () => {
    queueSelect([{ role: "owner" }]);
    await expect(
      runWithRequestContext(
        {
          userEmail: "delegate@example.test",
          orgId: "delegated-org",
          a2aIdentityAssurance: "org-member",
        },
        () => resolveOrgIdForEmail("delegate@example.test"),
      ),
    ).resolves.toBe("delegated-org");
  });

  it("preserves the actual database failure while checking delegation", async () => {
    const cause = Object.assign(
      new Error("permission denied for table org_members"),
      { code: "42501" },
    );
    mockExecute.mockRejectedValueOnce(cause);
    await expect(
      runWithRequestContext(
        {
          userEmail: "delegate@example.test",
          orgId: "delegated-org",
          a2aIdentityAssurance: "org-member",
        },
        () => resolveOrgIdForEmail("delegate@example.test"),
      ),
    ).rejects.toBe(cause);
  });

  it("confirms personal scope when the membership query succeeds without rows", async () => {
    queueSelect([]);
    await expect(resolveOrgScopeForEmail("nobody@b.com")).resolves.toEqual({
      status: "personal",
    });
  });

  it("keeps scope unknown when the membership query is unavailable", async () => {
    const cause = new Error('relation "org_members" does not exist');
    mockExecute.mockRejectedValueOnce(cause);
    await expect(resolveOrgScopeForEmail("nobody@b.com")).resolves.toEqual({
      status: "unknown",
      cause,
    });
  });

  it("returns the single membership when no active-org preference exists", async () => {
    queueSelect([{ org_id: "only" }]);
    expect(await resolveOrgIdForEmail("a@b.com")).toBe("only");
    expect(mockGetUserSetting).toHaveBeenCalledWith("a@b.com", "active-org-id");
  });

  it("returns null for an explicit Personal choice with one membership", async () => {
    queueSelect([{ org_id: "only" }]);
    mockGetUserSetting.mockResolvedValue({ orgId: null });

    expect(await resolveOrgIdForEmail("a@b.com")).toBeNull();
  });

  it("keeps an explicit Personal choice during HTTP session org backfill", async () => {
    queueSelect([{ orgId: "only", role: "owner", orgName: "Only Co" }]);
    mockGetUserSetting.mockResolvedValue({ orgId: null });

    expect(
      await resolveOrgIdForEmailViaEvent(makeEvent(), "a@b.com"),
    ).toBeNull();
  });

  it("prefers active-org-id when it is one of multiple memberships", async () => {
    queueSelect([{ org_id: "first" }, { org_id: "second" }]);
    mockGetUserSetting.mockResolvedValue({ orgId: "second" });
    expect(await resolveOrgIdForEmail("a@b.com")).toBe("second");
  });

  it("falls back to the first membership when active-org-id is not a current membership", async () => {
    queueSelect([{ org_id: "first" }, { org_id: "second" }]);
    mockGetUserSetting.mockResolvedValue({ orgId: "left-org" });
    expect(await resolveOrgIdForEmail("a@b.com")).toBe("first");
  });

  it("lowercases the email in the lookup", async () => {
    queueSelect([]);
    await resolveOrgIdForEmail("Mixed@Case.COM");
    expect(mockExecute.mock.calls[0][0].args).toEqual(["mixed@case.com"]);
  });

  it.each([
    new Error('relation "org_members" does not exist'),
    Object.assign(new Error("permission denied for table org_members"), {
      code: "42501",
    }),
  ])("throws when organization scope is unavailable: %s", async (error) => {
    mockExecute.mockRejectedValueOnce(error);
    await expect(resolveOrgIdForEmail("a@b.com")).rejects.toBe(error);
  });

  it("keeps a non-Error membership failure as the cause of an Error", async () => {
    const cause = { code: "42501", message: "fake membership read failure" };
    mockExecute.mockRejectedValueOnce(cause);
    const lookup = resolveOrgIdForEmail("a@b.com");
    await expect(lookup).rejects.toBeInstanceOf(Error);
    await expect(lookup).rejects.toMatchObject({
      message: "Organization scope is unavailable",
      cause,
    });
  });

  it.each(["ECONNREFUSED", "EAI_AGAIN", "CONNECT_TIMEOUT", "ETIMEDOUT"])(
    "propagates raw membership transport %s without unknown scope",
    async (code) => {
      const cause = Object.assign(
        new Error("Fake private network diagnostics"),
        { code },
      );
      mockExecute.mockRejectedValueOnce(cause);
      await expect(resolveOrgScopeForEmail("member@example.test")).rejects.toBe(
        cause,
      );
    },
  );

  it("throws when org_members is unreadable, so callers cannot mistake it for 'no org'", async () => {
    mockExecute.mockRejectedValueOnce(
      Object.assign(new Error("db query timed out"), { code: "57014" }),
    );
    await expect(resolveOrgIdForEmail("a@b.com")).rejects.toThrow(
      "db query timed out",
    );
  });
});

describe("resolveActiveOrgIdForStorageCredential", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockExecute.mockResolvedValue({ rows: [{ orgId: "active-org" }] });
    mockGetUserSetting.mockResolvedValue({ orgId: "active-org" });
  });

  it("requires a fresh active selection backed by a current membership", async () => {
    await runWithRequestContext(
      { userEmail: "alice@example.com", orgScope: "personal" },
      async () => {
        await expect(
          resolveActiveOrgIdForStorageCredential("Alice@Example.com"),
        ).resolves.toBe("active-org");
      },
    );

    expect(mockExecute.mock.calls[0][0].sql).toContain(
      "federation_removal_pending_at IS NULL",
    );
    expect(mockExecute.mock.calls[0][0].args).toEqual(["alice@example.com"]);
    expect(mockGetUserSetting).toHaveBeenCalledWith(
      "alice@example.com",
      "active-org-id",
      { bypassCache: true },
    );
  });

  it.each([
    ["no membership", [], { orgId: "active-org" }],
    ["explicit Personal", [{ orgId: "active-org" }], { orgId: null }],
    ["missing selection", [{ orgId: "active-org" }], null],
    ["stale selection", [{ orgId: "other-org" }], { orgId: "active-org" }],
  ])("returns no org for %s", async (_case, rows, setting) => {
    mockExecute.mockResolvedValue({ rows });
    mockGetUserSetting.mockResolvedValue(setting);

    await expect(
      resolveActiveOrgIdForStorageCredential("alice@example.com"),
    ).resolves.toBeNull();
  });

  it("propagates membership and active-selection read failures", async () => {
    mockExecute.mockRejectedValueOnce(new Error("membership read failed"));
    await expect(
      resolveActiveOrgIdForStorageCredential("alice@example.com"),
    ).rejects.toThrow("membership read failed");

    mockExecute.mockResolvedValueOnce({ rows: [{ orgId: "active-org" }] });
    mockGetUserSetting.mockRejectedValueOnce(new Error("setting read failed"));
    await expect(
      resolveActiveOrgIdForStorageCredential("alice@example.com"),
    ).rejects.toThrow("setting read failed");
  });
});

describe("resolveCallerWorkspaceForEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockExecute.mockResolvedValue({ rows: [{ orgId: "only-org" }] });
    mockGetUserSetting.mockResolvedValue(null);
  });

  it("returns the person's one current membership", async () => {
    await expect(
      resolveCallerWorkspaceForEmail("Alice@Example.com"),
    ).resolves.toBe("only-org");

    const query = mockExecute.mock.calls[0][0];
    expect(query.sql).toContain("federation_removal_pending_at IS NULL");
    expect(query.sql).toContain("INNER JOIN organizations");
    expect(query.sql).toContain("ORDER BY m.joined_at ASC, m.org_id ASC");
    expect(query.args).toEqual(["alice@example.com"]);
    expect(mockGetUserSetting).toHaveBeenCalledWith(
      "alice@example.com",
      "active-org-id",
      { bypassCache: true },
    );
  });

  it.each([
    ["no membership", [], null],
    ["an explicit Personal choice", [{ orgId: "only-org" }], { orgId: null }],
  ])("returns no workspace for %s", async (_case, rows, setting) => {
    mockExecute.mockResolvedValue({ rows });
    mockGetUserSetting.mockResolvedValue(setting);

    await expect(
      resolveCallerWorkspaceForEmail("alice@example.com"),
    ).resolves.toBeUndefined();
  });

  it("returns the saved workspace when the person has several", async () => {
    mockExecute.mockResolvedValue({
      rows: [{ orgId: "org-a" }, { orgId: "org-b" }],
    });
    mockGetUserSetting.mockResolvedValue({ orgId: "org-b" });

    await expect(
      resolveCallerWorkspaceForEmail("alice@example.com"),
    ).resolves.toBe("org-b");
  });

  it.each([
    ["no saved choice", null],
    ["a saved choice they left", { orgId: "left-org" }],
  ])(
    "falls back to the first membership with several and %s",
    async (_case, setting) => {
      mockExecute.mockResolvedValue({
        rows: [{ orgId: "org-a" }, { orgId: "org-b" }],
      });
      mockGetUserSetting.mockResolvedValue(setting);

      await expect(
        resolveCallerWorkspaceForEmail("alice@example.com"),
      ).resolves.toBe("org-a");
    },
  );

  it("returns no workspace for an explicit Personal choice among several", async () => {
    mockExecute.mockResolvedValue({
      rows: [{ orgId: "org-a" }, { orgId: "org-b" }],
    });
    mockGetUserSetting.mockResolvedValue({ orgId: null });

    await expect(
      resolveCallerWorkspaceForEmail("alice@example.com"),
    ).resolves.toBeUndefined();
  });

  it("keeps the one membership when the saved choice names another workspace", async () => {
    mockGetUserSetting.mockResolvedValue({ orgId: "stale-org" });

    await expect(
      resolveCallerWorkspaceForEmail("alice@example.com"),
    ).resolves.toBe("only-org");
  });

  it("treats an app without workspace tables as having none", async () => {
    mockExecute.mockRejectedValueOnce(
      new Error('relation "org_members" does not exist'),
    );

    await expect(
      resolveCallerWorkspaceForEmail("alice@example.com"),
    ).resolves.toBeUndefined();
  });

  it("propagates other membership and setting read failures", async () => {
    mockExecute.mockRejectedValueOnce(new Error("membership read failed"));
    await expect(
      resolveCallerWorkspaceForEmail("alice@example.com"),
    ).rejects.toThrow("membership read failed");

    mockGetUserSetting.mockRejectedValueOnce(new Error("setting read failed"));
    await expect(
      resolveCallerWorkspaceForEmail("alice@example.com"),
    ).rejects.toThrow("setting read failed");
  });
});

describe("membership fallback ordering", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockExecute.mockResolvedValue({ rows: [] });
    mockGetUserSetting.mockResolvedValue(null);
    mockGetSetting.mockResolvedValue(null);
    delete process.env.AUTO_CREATE_DEFAULT_ORG;
  });

  const DETERMINISTIC_ORDER = "ORDER BY joined_at ASC, org_id ASC";

  it("asks the database to order memberships by join time in getOrgContext", async () => {
    mockGetSession.mockResolvedValue({ email: "multi@b.com" });
    queueSelect([{ orgId: "oldest", role: "owner", orgName: "Oldest Co" }]);

    await getOrgContext(makeEvent());

    const { sql } = mockExecute.mock.calls[0][0];
    expect(sql).toContain("FROM org_members");
    expect(sql).toContain(DETERMINISTIC_ORDER);
  });

  it("asks the database to order memberships by join time in resolveOrgIdForEmail", async () => {
    queueSelect([{ org_id: "oldest" }, { org_id: "newest" }]);

    await resolveOrgIdForEmail("multi@b.com");

    const { sql } = mockExecute.mock.calls[0][0];
    expect(sql).toContain("FROM org_members");
    expect(sql).toContain(DETERMINISTIC_ORDER);
  });

  it("asks the database to order memberships by join time in resolveOrgIdForEmailViaEvent", async () => {
    queueSelect([
      { orgId: "oldest", role: "owner", orgName: "Oldest Co" },
      { orgId: "newest", role: "member", orgName: "Newest Co" },
    ]);

    await resolveOrgIdForEmailViaEvent(makeEvent(), "multi@b.com");

    const { sql } = mockExecute.mock.calls[0][0];
    expect(sql).toContain("FROM org_members");
    expect(sql).toContain(DETERMINISTIC_ORDER);
  });

  it("resolves the same org from every entry point for a multi-org user", async () => {
    mockGetSession.mockResolvedValue({ email: "multi@b.com" });
    const ordered = [
      {
        orgId: "oldest",
        org_id: "oldest",
        role: "owner",
        orgName: "Oldest Co",
      },
      {
        orgId: "newest",
        org_id: "newest",
        role: "member",
        orgName: "Newest Co",
      },
    ];

    queueSelect(ordered);
    const viaContext = await getOrgContext(makeEvent());
    queueSelect(ordered);
    const viaEmail = await resolveOrgIdForEmail("multi@b.com");
    queueSelect(ordered);
    const viaEvent = await resolveOrgIdForEmailViaEvent(
      makeEvent(),
      "multi@b.com",
    );

    expect(viaContext.orgId).toBe("oldest");
    expect(viaEmail).toBe("oldest");
    expect(viaEvent).toBe("oldest");
  });
});

describe("createOrganization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockExecute.mockResolvedValue({ rows: [] });
    mockGetUserSetting.mockReset().mockResolvedValue(null);
  });

  it("inserts the org and an owner membership, trims the name, and sets active-org-id", async () => {
    const result = await createOrganization("  Acme Inc  ", "founder@acme.com");

    expect(result.name).toBe("Acme Inc");
    expect(result.role).toBe("owner");
    expect(result.id).toBeTruthy();
    // A2A secret must be a non-trivial base64url string for JWT signing.
    expect(result.a2aSecret).toMatch(/^[A-Za-z0-9_-]{32,}$/);

    const calls = mockExecute.mock.calls.map((c) => c[0]);
    expect(calls[0].sql).toContain("INSERT INTO organizations");
    expect(calls[0].args[0]).toBe(result.id);
    expect(calls[0].args[1]).toBe("Acme Inc");
    expect(calls[0].args[2]).toBe("founder@acme.com");
    expect(calls[0].args[4]).toBe(result.a2aSecret);

    expect(calls[1].sql).toContain("INSERT INTO org_members");
    expect(calls[1].args[1]).toBe(result.id);
    expect(calls[1].args[2]).toBe("founder@acme.com");
    expect(calls[1].args[3]).toBe("owner");

    expect(mockPutUserSetting).toHaveBeenCalledWith(
      "founder@acme.com",
      "active-org-id",
      { orgId: result.id },
    );
  });

  it("honors an explicit non-owner role for the creator", async () => {
    const result = await createOrganization("Team", "admin@x.com", "admin");
    expect(result.role).toBe("admin");
    const memberInsert = mockExecute.mock.calls[1][0];
    expect(memberInsert.args[3]).toBe("admin");
  });

  describe("restricted organization creation", () => {
    const inserted = () =>
      mockExecute.mock.calls.some(([query]) =>
        query.sql.includes("INSERT INTO organizations"),
      );

    beforeEach(() => {
      process.env.ORG_CREATION = "restricted";
    });

    afterEach(() => {
      delete process.env.ORG_CREATION;
      clearOrgCreationPoliciesForTests();
    });

    it("refuses, before writing, an account no policy allows", async () => {
      queueSelect([{ 1: 1 }]);

      await expect(
        createOrganization("Client", "customer@client.test"),
      ).rejects.toBeInstanceOf(ForbiddenError);
      expect(inserted()).toBe(false);
    });

    it("refuses an unconfirmed account the policy would allow", async () => {
      const allow = vi.fn(() => ({ status: "allowed" as const }));
      registerOrgCreationPolicy({ id: "owners", allow });
      queueSelect([]);

      await expect(
        createOrganization("Client", "owner@client.test"),
      ).rejects.toBeInstanceOf(ForbiddenError);
      expect(allow).not.toHaveBeenCalled();
      expect(inserted()).toBe(false);
    });

    it("creates for a confirmed account the policy allows", async () => {
      registerOrgCreationPolicy({
        id: "owners",
        allow: () => ({ status: "allowed" }),
      });
      queueSelect([{ 1: 1 }]);

      const result = await createOrganization("Client", "Owner@Client.test");

      expect(result.role).toBe("owner");
      expect(mockExecute.mock.calls[0][0].args).toEqual(["owner@client.test"]);
      expect(inserted()).toBe(true);
    });

    it("takes the confirmed email from the request's session, which apps with their own sign-in have instead of an account row", async () => {
      registerOrgCreationPolicy({
        id: "owners",
        allow: () => ({ status: "allowed" }),
      });
      mockGetSession.mockResolvedValue({
        email: "Owner@Client.test",
        emailVerified: true,
      });

      await createOrganization("Client", "owner@client.test", "owner", {
        event: makeEvent(),
      });

      expect(inserted()).toBe(true);
      expect(
        mockExecute.mock.calls.some(([query]) =>
          query.sql.includes('FROM "user"'),
        ),
      ).toBe(false);
    });

    it("reads the account row when the session belongs to someone else", async () => {
      registerOrgCreationPolicy({
        id: "owners",
        allow: () => ({ status: "allowed" }),
      });
      mockGetSession.mockResolvedValue({
        email: "operator@example.test",
        emailVerified: true,
      });
      queueSelect([]);

      await expect(
        createOrganization("Client", "owner@client.test", "owner", {
          event: makeEvent(),
        }),
      ).rejects.toBeInstanceOf(ForbiddenError);
      expect(mockExecute.mock.calls[0][0].sql).toContain('FROM "user"');
      expect(inserted()).toBe(false);
    });

    it("lets the session's unconfirmed email outweigh a confirmed account row", async () => {
      registerOrgCreationPolicy({
        id: "owners",
        allow: () => ({ status: "allowed" }),
      });
      mockGetSession.mockResolvedValue({
        email: "owner@client.test",
        emailVerified: false,
      });
      queueSelect([{ 1: 1 }]);

      await expect(
        createOrganization("Client", "owner@client.test", "owner", {
          event: makeEvent(),
        }),
      ).rejects.toBeInstanceOf(ForbiddenError);
      expect(inserted()).toBe(false);
    });

    it("mirrors a federated organization without asking", async () => {
      const allow = vi.fn(() => ({ status: "refused" as const }));
      registerOrgCreationPolicy({ id: "owners", allow });

      await createOrganization("Client", "customer@client.test", "member", {
        identityAuthority: "https://identity.example.test",
        identityId: "org-hub-1",
      });

      expect(allow).not.toHaveBeenCalled();
      expect(inserted()).toBe(true);
    });
  });

  describe("additional-organization warning", () => {
    let warn: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    });

    afterEach(() => {
      warn.mockRestore();
    });

    it("warns without repointing the active org for an existing member", async () => {
      queueSelect([], [], [{ 1: 1 }]);

      const result = await createOrganization("Coach", "tim@example.com");

      expect(warn).toHaveBeenCalledTimes(1);
      const message = String(warn.mock.calls[0][0]);
      expect(message).toContain("ADDITIONAL organization");
      expect(message).toContain("Coach");
      expect(message).toContain(result.id);
      expect(message).toContain("scoped per organization");
      expect(message).toContain("roster, identity, or user-list migration");
      expect(mockPutUserSetting).not.toHaveBeenCalled();
    });

    it("probes memberships outside the org it just created", async () => {
      queueSelect([], [], [{ 1: 1 }]);

      const result = await createOrganization("Coach", "Tim@Example.com");

      const probe = mockExecute.mock.calls[2][0];
      expect(probe.sql).toContain("FROM org_members");
      expect(probe.sql).toContain("org_id <> ?");
      expect(probe.args).toEqual(["tim@example.com", result.id]);
    });

    it("stays silent for a first organization", async () => {
      await createOrganization("Acme", "founder@acme.com");
      expect(warn).not.toHaveBeenCalled();
    });

    it("warns and preserves the active org when the membership probe is unreadable", async () => {
      queueSelect([], []);
      mockExecute.mockRejectedValueOnce(
        new Error('relation "org_members" does not exist'),
      );

      const result = await createOrganization("Acme", "founder@acme.com");

      expect(warn).toHaveBeenCalledTimes(1);
      const message = String(warn.mock.calls[0][0]);
      expect(message).toContain("could not read whether that account already");
      expect(message).toContain("Acme");
      expect(message).toContain(result.id);
      expect(message).toContain("EXISTING organization");
      expect(mockPutUserSetting).not.toHaveBeenCalled();
    });

    it("activates the new org at the caller's request despite an unreadable membership check", async () => {
      queueSelect([], []);
      mockExecute.mockRejectedValueOnce(
        new Error('relation "org_members" does not exist'),
      );

      const result = await createOrganization(
        "Coach",
        "tim@example.com",
        "admin",
        { activate: true },
      );

      expect(mockPutUserSetting).toHaveBeenCalledWith(
        "tim@example.com",
        "active-org-id",
        { orgId: result.id },
      );
    });
  });
});

describe("bootstrapAdminOrganization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockExecute.mockResolvedValue({ rows: [] });
    process.env.AUTH_BOOTSTRAP_ADMINS = "admin@example.test";
  });

  it("creates the stable canonical organization when none exists", async () => {
    mockExecute.mockResolvedValueOnce({ rows: [] });

    await expect(
      bootstrapAdminOrganization("Admin@Example.test"),
    ).resolves.toBe(true);

    expect(mockExecute.mock.calls[0][0].sql).toContain(
      "SELECT id FROM organizations",
    );
    expect(mockExecute.mock.calls[1][0].sql).toContain(
      "INSERT INTO organizations",
    );
    expect(mockExecute.mock.calls[1][0].args[0]).toMatch(/^bootstrap-/);
    expect(mockExecute.mock.calls[2][0].sql).toContain(
      "INSERT INTO org_members",
    );
  });

  it("adds a bootstrap admin as owner to the sole organization", async () => {
    mockExecute.mockResolvedValueOnce({ rows: [{ id: "org-1" }] });

    await expect(
      bootstrapAdminOrganization("admin@example.test"),
    ).resolves.toBe(true);

    const membershipInsert = mockExecute.mock.calls.find(([query]) =>
      query.sql.includes("INSERT INTO org_members"),
    )?.[0];
    expect(membershipInsert?.args).toEqual(
      expect.arrayContaining(["org-1", "admin@example.test"]),
    );
    expect(membershipInsert?.sql).toContain("'owner'");
  });

  it("refuses to choose a canonical organization when several exist", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockExecute.mockResolvedValueOnce({
      rows: [{ id: "org-1" }, { id: "org-2" }],
    });

    await expect(
      bootstrapAdminOrganization("admin@example.test"),
    ).resolves.toBe(false);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("could not choose among multiple"),
    );
    warn.mockRestore();
  });

  it("joins no organization in a restricted deployment, where each belongs to a client", async () => {
    process.env.ORG_CREATION = "restricted";
    try {
      await expect(
        bootstrapAdminOrganization("admin@example.test"),
      ).resolves.toBe(false);
      expect(mockExecute).not.toHaveBeenCalled();
    } finally {
      delete process.env.ORG_CREATION;
    }
  });

  it("recovers when a concurrent bootstrap wins the stable-id insert", async () => {
    mockExecute
      .mockResolvedValueOnce({ rows: [] })
      .mockRejectedValueOnce(new Error("duplicate key value"))
      .mockResolvedValueOnce({ rows: [{ id: "canonical-org" }] });

    await expect(
      bootstrapAdminOrganization("admin@example.test"),
    ).resolves.toBe(true);

    expect(mockExecute.mock.calls.map(([query]) => query.sql)).toEqual(
      expect.arrayContaining([
        expect.stringContaining("INSERT INTO organizations"),
        expect.stringContaining("SELECT id FROM organizations WHERE id = ?"),
        expect.stringContaining("INSERT INTO org_members"),
      ]),
    );
  });
});

describe("domain & A2A secret lookups (A2A receiving-side scoping)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockExecute.mockResolvedValue({ rows: [] });
  });

  it("getOrgDomain returns the allowed_domain or null", async () => {
    queueSelect([{ allowed_domain: "acme.com" }]);
    expect(await getOrgDomain("org1")).toBe("acme.com");
  });

  it("getOrgDomain returns null when no row matches", async () => {
    queueSelect([]);
    expect(await getOrgDomain("missing")).toBeNull();
  });

  it("getOrgDomain treats an empty stored domain as null", async () => {
    queueSelect([{ allowed_domain: "" }]);
    expect(await getOrgDomain("org1")).toBeNull();
  });

  it("getOrgDomain preserves DB errors", async () => {
    mockExecute.mockRejectedValueOnce(new Error("boom"));
    await expect(getOrgDomain("org1")).rejects.toThrow("boom");
  });

  it("getOrgA2ASecret returns the secret or null", async () => {
    queueSelect([{ a2a_secret: "s3cr3t" }]);
    expect(await getOrgA2ASecret("org1")).toBe("s3cr3t");
  });

  it("getOrgA2ASecret treats an empty secret as null", async () => {
    queueSelect([{ a2a_secret: "" }]);
    expect(await getOrgA2ASecret("org1")).toBeNull();
  });

  it("getOrgA2ASecret preserves DB errors", async () => {
    mockExecute.mockRejectedValueOnce(new Error("secret lookup failed"));
    await expect(getOrgA2ASecret("org1")).rejects.toThrow(
      "secret lookup failed",
    );
  });

  it("getA2ASecretByDomain lowercases the domain in the lookup", async () => {
    queueSelect([{ a2a_secret: "byDomain" }]);
    const secret = await getA2ASecretByDomain("ACME.com");
    expect(secret).toBe("byDomain");
    expect(mockExecute.mock.calls[0][0].args).toEqual(["acme.com"]);
  });

  it("getA2ASecretByDomain preserves DB errors", async () => {
    mockExecute.mockRejectedValueOnce(new Error("boom"));
    await expect(getA2ASecretByDomain("acme.com")).rejects.toThrow("boom");
  });

  it("does not resolve a secret or organization when a domain is ambiguous", async () => {
    const duplicateRows = [{ id: "org1" }, { id: "org2" }];
    queueSelect(
      duplicateRows,
      duplicateRows,
      duplicateRows,
      duplicateRows,
      duplicateRows,
    );

    await expect(getA2ASecretByDomain("acme.com")).resolves.toBeNull();
    await expect(lookupOrgByDomain("acme.com")).resolves.toEqual({
      status: "ambiguous",
    });
    await expect(resolveOrgByDomain("acme.com")).resolves.toBeNull();
    await expect(
      resolveA2AOrganizationMetadataByDomain("acme.com"),
    ).resolves.toBeNull();
    await expect(
      resolveA2AOrganizationCredentialsByDomain("acme.com"),
    ).resolves.toBeNull();
    expect(mockExecute.mock.calls).toHaveLength(5);
    expect(
      mockExecute.mock.calls.every(([query]) => query.sql.includes("LIMIT 2")),
    ).toBe(true);
  });

  it("resolves org credentials with normalized domain and preserves lookup failures", async () => {
    queueSelect([
      {
        id: "org1",
        allowed_domain: "Acme.COM",
        a2a_secret: " secret ",
        a2a_member_delegation_enabled: true,
      },
    ]);
    await expect(
      resolveA2AOrganizationCredentialsByDomain(" ACME.COM "),
    ).resolves.toEqual({
      orgId: "org1",
      orgDomain: "acme.com",
      secret: "secret",
      a2aMemberDelegationEnabled: true,
    });
    expect(mockExecute.mock.calls[0]?.[0].args).toEqual(["acme.com"]);

    mockExecute.mockRejectedValueOnce(new Error("database unavailable"));
    await expect(
      resolveA2AOrganizationCredentialsByDomain("acme.com"),
    ).rejects.toThrow("database unavailable");
  });

  it("recognizes a matching sole organization domain", async () => {
    queueSelect([{ allowed_domain: "Acme.COM" }]);
    expect(await isSoleOrgDomain("acme.com")).toBe(true);
  });

  it("rejects global-secret compatibility when multiple organizations exist", async () => {
    queueSelect([
      { allowed_domain: "acme.com" },
      { allowed_domain: "other.example" },
    ]);
    expect(await isSoleOrgDomain("acme.com")).toBe(false);
  });

  it("resolveOrgByDomain returns {orgId, orgName} and lowercases the lookup", async () => {
    queueSelect([{ id: "org1", name: "Acme" }]);
    const out = await resolveOrgByDomain("Acme.COM");
    expect(out).toEqual({ orgId: "org1", orgName: "Acme" });
    expect(mockExecute.mock.calls[0][0].args).toEqual(["acme.com"]);
  });

  it("resolveOrgByDomain returns null when nothing matches", async () => {
    queueSelect([]);
    expect(await resolveOrgByDomain("nope.com")).toBeNull();
  });

  it("preserves domain lookup failures", async () => {
    mockExecute.mockRejectedValueOnce(new Error("boom"));
    await expect(resolveOrgByDomain("acme.com")).rejects.toThrow("boom");
  });
});
