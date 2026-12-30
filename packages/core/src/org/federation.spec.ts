import type { H3Event } from "h3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isTransientDatabaseError } from "../db/errors.js";
import { isMembershipLookupOutage } from "./membership.js";

const evaluateFeatureFlagStrictMock = vi.hoisted(() => vi.fn());
const executeMock = vi.hoisted(() => vi.fn());
const getEnclosingTransactionDbExecMock = vi.hoisted(() => vi.fn());
const createOrganizationMock = vi.hoisted(() => vi.fn());
const setActiveOrgIdMock = vi.hoisted(() => vi.fn());
const invalidateMemberOrgCachesMock = vi.hoisted(() => vi.fn());
const canonicalA2AAudienceMock = vi.hoisted(() => vi.fn());
const signA2ATokenMock = vi.hoisted(() => vi.fn());
const resolveIdentityHubUrlMock = vi.hoisted(() => vi.fn());
const resolveIdentitySsoAppIdMock = vi.hoisted(() => vi.fn());
const getOriginMock = vi.hoisted(() => vi.fn());
const readDeployCredentialEnvMock = vi.hoisted(() => vi.fn());

vi.mock("../feature-flags/store.js", () => ({
  evaluateFeatureFlagStrict: evaluateFeatureFlagStrictMock,
}));
vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: getEnclosingTransactionDbExecMock,
  getDbExec: () => ({ execute: executeMock }),
}));
vi.mock("../a2a/index.js", () => ({
  canonicalA2AAudience: canonicalA2AAudienceMock,
  signA2AToken: signA2ATokenMock,
}));
vi.mock("../server/identity-sso.js", () => ({
  resolveIdentityHubUrl: resolveIdentityHubUrlMock,
  resolveIdentitySsoAppId: resolveIdentitySsoAppIdMock,
}));
vi.mock("../server/credential-provider.js", () => ({
  readDeployCredentialEnv: readDeployCredentialEnvMock,
}));
vi.mock("../server/google-oauth.js", () => ({ getOrigin: getOriginMock }));
vi.mock("./active-org.js", () => ({ setActiveOrgId: setActiveOrgIdMock }));
vi.mock("./context.js", () => ({
  createOrganization: createOrganizationMock,
}));
vi.mock("./request-org-cache.js", () => ({
  invalidateMemberOrgCaches: invalidateMemberOrgCachesMock,
}));

const {
  addFederatedOrganizationMember,
  federatedSnapshotTransaction,
  provisionFederatedOrganization,
  revokeFederatedOrganizationMember,
  syncOrganizationToIdentityHub,
  updateFederatedOrganizationMemberRole,
  validateFederatedOrganizationMembership,
  validateFederatedOrganizationMembershipForCurrentRequest,
  withFederatedMembershipSnapshot,
} = await import("./federation.js");

const identity = {
  authority: "https://dispatch.agent-native.com",
  id: "dispatch-org-1",
  name: "Example Org",
  role: "owner" as const,
  email: "owner@example.test",
};

describe("cross-app organization federation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getEnclosingTransactionDbExecMock.mockReturnValue(undefined);
    evaluateFeatureFlagStrictMock.mockResolvedValue(true);
    canonicalA2AAudienceMock.mockReturnValue(
      "https://dispatch.agent-native.com",
    );
    resolveIdentityHubUrlMock.mockReturnValue(
      "https://dispatch.agent-native.com",
    );
    getOriginMock.mockReturnValue("https://slides.agent-native.com");
    resolveIdentitySsoAppIdMock.mockReturnValue("slides");
    readDeployCredentialEnvMock.mockReturnValue("test-federation-credential");
    signA2ATokenMock.mockResolvedValue("signed-assertion");
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
      ),
    );
    executeMock.mockImplementation(async (input) => {
      const sql = (typeof input === "string" ? input : input.sql).trim();
      if (/identity_authority = \?/i.test(sql)) return { rows: [] };
      if (/SELECT org_id FROM org_members/i.test(sql)) {
        return { rows: [{ org_id: "existing-local-org" }] };
      }
      if (/WHERE id = \?/i.test(sql)) return { rows: [] };
      throw new Error(`unexpected SQL in test: ${sql}`);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not guess when an existing account has an unrelated local org", async () => {
    await expect(provisionFederatedOrganization(identity)).resolves.toBe(
      "unlinked",
    );
    expect(createOrganizationMock).not.toHaveBeenCalled();
    expect(setActiveOrgIdMock).not.toHaveBeenCalled();
  });

  it("activates the mapped organization even when another membership exists", async () => {
    executeMock.mockImplementation(async (input) => {
      const sql = (typeof input === "string" ? input : input.sql).trim();
      if (/WHERE identity_authority = \?/i.test(sql)) {
        return { rows: [{ id: "local-org" }] };
      }
      if (/SELECT org_id FROM org_members/i.test(sql)) {
        return { rows: [{ org_id: "unrelated-local-org" }] };
      }
      if (/INSERT INTO org_members|UPDATE org_members/i.test(sql)) {
        return { rows: [] };
      }
      throw new Error(`unexpected SQL in test: ${sql}`);
    });

    // The SSO handoff passes the signing-in browser's request, so its next
    // requests read the linked organization on every instance.
    const handoff = { context: {} } as any;
    await expect(
      provisionFederatedOrganization(identity, { event: handoff }),
    ).resolves.toBe("linked");
    expect(setActiveOrgIdMock).toHaveBeenCalledWith(
      identity.email,
      "local-org",
      "signed cross-app organization context",
      handoff,
    );
  });

  it("hands the SSO request to the organization it creates for a first owner", async () => {
    executeMock.mockImplementation(async (input) => {
      const sql = (typeof input === "string" ? input : input.sql).trim();
      if (/SELECT org_id FROM org_members/i.test(sql)) return { rows: [] };
      if (/FROM organizations/i.test(sql)) return { rows: [] };
      if (/UPDATE organizations/i.test(sql)) return { rows: [] };
      throw new Error(`unexpected SQL in test: ${sql}`);
    });
    const handoff = { context: {} } as any;

    await expect(
      provisionFederatedOrganization(identity, { event: handoff }),
    ).resolves.toBe("created");
    expect(createOrganizationMock).toHaveBeenCalledWith(
      identity.name,
      identity.email,
      identity.role,
      expect.objectContaining({ id: identity.id, event: handoff }),
    );
  });

  it("does not create a target organization from a first non-owner assertion", async () => {
    executeMock.mockImplementation(async (input) => {
      const sql = (typeof input === "string" ? input : input.sql).trim();
      if (/SELECT org_id FROM org_members/i.test(sql)) return { rows: [] };
      if (/FROM organizations/i.test(sql)) return { rows: [] };
      throw new Error(`unexpected SQL in test: ${sql}`);
    });

    await expect(
      provisionFederatedOrganization({ ...identity, role: "member" }),
    ).resolves.toBe("unlinked");
    expect(createOrganizationMock).not.toHaveBeenCalled();
  });

  it("does not persist a mapping when the identity authority is unavailable", async () => {
    resolveIdentityHubUrlMock.mockReturnValue(undefined);
    executeMock.mockResolvedValueOnce({
      rows: [{ identity_authority: null, identity_id: null }],
    });

    await expect(
      syncOrganizationToIdentityHub({} as any, {
        id: identity.id,
        name: identity.name,
        role: identity.role,
        email: identity.email,
      }),
    ).resolves.toBe(false);
    expect(executeMock).toHaveBeenCalledTimes(1);
  });

  it("does not fall back to the shared A2A secret for federation signing", async () => {
    readDeployCredentialEnvMock.mockReturnValue(undefined);
    executeMock.mockImplementation(async (input) => {
      const sql = (typeof input === "string" ? input : input.sql).trim();
      if (/SELECT identity_authority, identity_id/i.test(sql)) {
        return {
          rows: [
            {
              identity_authority: null,
              identity_id: null,
              federation_roster_initialized_at: Date.now(),
            },
          ],
        };
      }
      throw new Error(`unexpected SQL in test: ${sql}`);
    });

    await expect(
      syncOrganizationToIdentityHub({} as any, {
        id: identity.id,
        name: identity.name,
        role: identity.role,
        email: identity.email,
      }),
    ).rejects.toThrow("missing its deployment credential");
    expect(signA2ATokenMock).not.toHaveBeenCalled();
  });

  it("distinguishes a stale icon revision from a transient hub failure", async () => {
    const canonical = {
      version: 1 as const,
      kind: "emoji" as const,
      emoji: "📚",
    };
    executeMock.mockImplementation(async (input) => {
      const sql = (typeof input === "string" ? input : input.sql).trim();
      if (/SELECT identity_authority, identity_id/i.test(sql)) {
        return {
          rows: [
            {
              identity_authority: "https://dispatch.agent-native.com",
              identity_id: identity.id,
              icon_json: JSON.stringify(canonical),
              icon_revision: 2,
              federation_roster_initialized_at: Date.now(),
            },
          ],
        };
      }
      throw new Error(`unexpected SQL in test: ${sql}`);
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              code: "icon-revision-conflict",
              icon: canonical,
              iconRevision: 5,
            }),
            { status: 409 },
          ),
      ),
    );

    await expect(
      syncOrganizationToIdentityHub({} as any, {
        id: identity.id,
        name: identity.name,
        role: identity.role,
        email: identity.email,
      }),
    ).rejects.toMatchObject({
      name: "FederatedIconConflictError",
      icon: canonical,
      iconRevision: 5,
    });
  });

  it("sends the current owner roster during the one-time registration", async () => {
    executeMock.mockImplementation(async (input) => {
      const sql = (typeof input === "string" ? input : input.sql).trim();
      if (/SELECT identity_authority, identity_id/i.test(sql)) {
        return {
          rows: [
            {
              identity_authority: null,
              identity_id: null,
              federation_roster_initialized_at: null,
            },
          ],
        };
      }
      if (/SELECT email, role FROM org_members/i.test(sql)) {
        return {
          rows: [
            { email: "admin@example.test", role: "admin" },
            { email: "member@example.test", role: "member" },
            { email: "owner@example.test", role: "owner" },
          ],
        };
      }
      if (/UPDATE organizations/i.test(sql)) return { rows: [] };
      throw new Error(`unexpected SQL in test: ${sql}`);
    });
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      expect(JSON.parse(String(init.body))).toEqual({
        members: [
          { email: "admin@example.test", role: "admin" },
          { email: "member@example.test", role: "member" },
          { email: "owner@example.test", role: "owner" },
        ],
      });
      return new Response(
        JSON.stringify({
          orgId: identity.id,
          name: identity.name,
          rosterInitialized: true,
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      syncOrganizationToIdentityHub({} as any, {
        id: identity.id,
        name: identity.name,
        role: identity.role,
        email: identity.email,
      }),
    ).resolves.toBe(true);
    expect(signA2ATokenMock).toHaveBeenCalledWith(
      identity.email,
      undefined,
      "test-federation-credential",
      expect.objectContaining({
        extraClaims: expect.objectContaining({
          federation_roster_hash: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
        }),
      }),
    );
    expect(executeMock).toHaveBeenCalledWith(
      expect.objectContaining({
        sql: expect.stringContaining(
          "SET federation_roster_initialized_at = ?",
        ),
      }),
    );
  });

  it("sends a signed revocation before a local member is removed", async () => {
    executeMock.mockImplementation(async (input) => {
      const sql = (typeof input === "string" ? input : input.sql).trim();
      if (/FROM organizations/i.test(sql)) {
        return {
          rows: [
            {
              id: "dispatch-org-1",
              name: "Example Org",
              identity_authority: "https://dispatch.agent-native.com",
              identity_id: "dispatch-org-1",
            },
          ],
        };
      }
      throw new Error(`unexpected SQL in test: ${sql}`);
    });

    await expect(
      revokeFederatedOrganizationMember({} as any, {
        orgId: "dispatch-org-1",
        actorEmail: "owner@example.test",
        actorRole: "owner",
        memberEmail: "removed@example.test",
      }),
    ).resolves.toBe(true);
    expect(signA2ATokenMock).toHaveBeenCalledWith(
      "owner@example.test",
      undefined,
      "test-federation-credential",
      expect.objectContaining({
        extraClaims: expect.objectContaining({
          federation_operation: "remove-member",
          federation_member_email: "removed@example.test",
        }),
      }),
    );
  });

  it("accepts the canonical identity id returned for a mapped local organization", async () => {
    executeMock.mockImplementation(async (input) => {
      const sql = (typeof input === "string" ? input : input.sql).trim();
      if (/SELECT identity_authority, identity_id/i.test(sql)) {
        return {
          rows: [
            {
              identity_authority: "https://dispatch.agent-native.com",
              identity_id: "canonical-org",
              federation_roster_initialized_at: Date.now(),
            },
          ],
        };
      }
      throw new Error(`unexpected SQL in test: ${sql}`);
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              orgId: "canonical-org",
              name: identity.name,
            }),
            { status: 200 },
          ),
      ),
    );

    await expect(
      syncOrganizationToIdentityHub({} as any, {
        id: "local-org",
        name: identity.name,
        role: identity.role,
        email: identity.email,
      }),
    ).resolves.toBe(true);
  });

  it("sends explicit add and role operations with the actor assertion", async () => {
    executeMock.mockImplementation(async (input) => {
      const sql = (typeof input === "string" ? input : input.sql).trim();
      if (/FROM organizations/i.test(sql)) {
        return {
          rows: [
            {
              id: "dispatch-org-1",
              name: "Example Org",
              identity_authority: "https://dispatch.agent-native.com",
              identity_id: "dispatch-org-1",
            },
          ],
        };
      }
      throw new Error(`unexpected SQL in test: ${sql}`);
    });

    await expect(
      addFederatedOrganizationMember({} as any, {
        orgId: "dispatch-org-1",
        actorEmail: "owner@example.test",
        actorRole: "owner",
        memberEmail: "member@example.test",
        memberRole: "member",
      }),
    ).resolves.toBe(true);
    await expect(
      updateFederatedOrganizationMemberRole({} as any, {
        orgId: "dispatch-org-1",
        actorEmail: "owner@example.test",
        actorRole: "owner",
        memberEmail: "member@example.test",
        memberRole: "admin",
      }),
    ).resolves.toBe(true);
    expect(signA2ATokenMock).toHaveBeenLastCalledWith(
      "owner@example.test",
      undefined,
      "test-federation-credential",
      expect.objectContaining({
        extraClaims: expect.objectContaining({
          federation_operation: "update-member-role",
          federation_member_email: "member@example.test",
          federation_member_role: "admin",
        }),
      }),
    );
  });

  it("fails a federated role change that has no request to resolve the authority from", async () => {
    executeMock.mockImplementation(async (input) => {
      const sql = (typeof input === "string" ? input : input.sql).trim();
      if (/FROM organizations/i.test(sql)) {
        return {
          rows: [
            {
              id: "dispatch-org-1",
              name: "Example Org",
              identity_authority: "https://dispatch.agent-native.com",
              identity_id: "dispatch-org-1",
            },
          ],
        };
      }
      throw new Error(`unexpected SQL in test: ${sql}`);
    });

    await expect(
      updateFederatedOrganizationMemberRole(undefined, {
        orgId: "dispatch-org-1",
        actorEmail: "owner@example.test",
        actorRole: "owner",
        memberEmail: "member@example.test",
        memberRole: "admin",
      }),
    ).rejects.toThrow(/request origin/);
  });

  it("uses the canonical identity id for a mapped local organization", async () => {
    executeMock.mockImplementation(async (input) => {
      const sql = (typeof input === "string" ? input : input.sql).trim();
      if (/FROM organizations/i.test(sql)) {
        return {
          rows: [
            {
              id: "local-org",
              name: "Example Org",
              identity_authority: "https://dispatch.agent-native.com",
              identity_id: "canonical-org",
            },
          ],
        };
      }
      throw new Error(`unexpected SQL in test: ${sql}`);
    });

    await expect(
      addFederatedOrganizationMember({} as any, {
        orgId: "local-org",
        actorEmail: "owner@example.test",
        actorRole: "owner",
        memberEmail: "member@example.test",
        memberRole: "member",
      }),
    ).resolves.toBe(true);
    expect(signA2ATokenMock).toHaveBeenCalledWith(
      "owner@example.test",
      undefined,
      "test-federation-credential",
      expect.objectContaining({
        extraClaims: expect.objectContaining({ org_id: "canonical-org" }),
      }),
    );
  });

  it("fails linked member mutations closed when the rollout store is unavailable", async () => {
    evaluateFeatureFlagStrictMock.mockRejectedValue(
      new Error("flag store down"),
    );
    executeMock.mockImplementation(async (input) => {
      const sql = (typeof input === "string" ? input : input.sql).trim();
      if (/FROM organizations/i.test(sql)) {
        return {
          rows: [
            {
              id: "dispatch-org-1",
              name: "Example Org",
              identity_authority: "https://dispatch.agent-native.com",
              identity_id: "dispatch-org-1",
            },
          ],
        };
      }
      throw new Error(`unexpected SQL in test: ${sql}`);
    });

    await expect(
      addFederatedOrganizationMember({} as any, {
        orgId: "dispatch-org-1",
        actorEmail: "owner@example.test",
        actorRole: "owner",
        memberEmail: "member@example.test",
        memberRole: "member",
      }),
    ).rejects.toThrow("rollout is unavailable");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects invalid actor identity before sending a member operation", async () => {
    await expect(
      addFederatedOrganizationMember({} as any, {
        orgId: "dispatch-org-1",
        actorEmail: "not-an-email",
        actorRole: "owner",
        memberEmail: "member@example.test",
        memberRole: "member",
      }),
    ).rejects.toThrow("Invalid federated member email");
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each(["organization", "membership"] as const)(
    "keeps %s query provenance without changing the error",
    async (stage) => {
      const cause = Object.assign(new Error("Fake query transport failure"), {
        code: "ECONNREFUSED",
      });
      if (stage === "membership")
        executeMock.mockResolvedValueOnce({ rows: [{ name: "Fake org" }] });
      executeMock.mockRejectedValueOnce(cause);
      await expect(
        validateFederatedOrganizationMembership(undefined, {
          orgId: identity.id,
          email: identity.email,
        }),
      ).rejects.toBe(cause);
      expect(isTransientDatabaseError(cause)).toBe(true);
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["stream reset", true],
    ["malformed JSON", false],
    ["transient flag read", true],
    ["permanent flag read", false],
  ] as const)(
    "classifies a %s without admitting the member",
    async (stage, retryable) => {
      executeMock.mockResolvedValueOnce({
        rows: [
          {
            name: identity.name,
            identity_authority: identity.authority,
            identity_id: identity.id,
          },
        ],
      });
      executeMock.mockResolvedValueOnce({ rows: [{ role: "member" }] });
      if (stage.endsWith("flag read")) {
        evaluateFeatureFlagStrictMock.mockRejectedValueOnce(
          Object.assign(new Error("private flag detail"), {
            code: retryable ? "08006" : "42501",
          }),
        );
      } else {
        const response = new Response("malformed");
        if (stage === "stream reset")
          vi.spyOn(response, "json").mockRejectedValueOnce(
            new TypeError("stream interrupted"),
          );
        vi.mocked(fetch).mockResolvedValueOnce(response);
      }
      const failure: unknown = await validateFederatedOrganizationMembership(
        {} as H3Event,
        { orgId: identity.id, email: identity.email },
      ).catch((error: unknown) => error);
      expect(failure).toBeInstanceOf(Error);
      expect(isMembershipLookupOutage(failure)).toBe(retryable);
      expect(fetch).toHaveBeenCalledTimes(stage.endsWith("flag read") ? 0 : 1);
      expect(String(failure)).not.toContain("private flag detail");
      expect(executeMock).toHaveBeenCalledTimes(2);
    },
  );

  it("does not mark authority transport failures as database-origin", async () => {
    const cause = Object.assign(new Error("Fake authority transport failure"), {
      code: "ECONNREFUSED",
    });
    executeMock.mockResolvedValueOnce({
      rows: [
        {
          name: "Example org",
          identity_authority: identity.authority,
          identity_id: identity.id,
        },
      ],
    });
    executeMock.mockResolvedValueOnce({ rows: [{ role: "member" }] });
    vi.mocked(fetch).mockRejectedValue(cause);
    await expect(
      validateFederatedOrganizationMembership({} as H3Event, {
        orgId: identity.id,
        email: identity.email,
      }),
    ).rejects.toBe(cause);
    expect(fetch).toHaveBeenCalled();
    expect(isTransientDatabaseError(cause)).toBe(false);
    expect(isMembershipLookupOutage(cause)).toBe(true);
  });

  it.each([
    [503, true],
    [500, true],
    [408, true],
    [429, true],
    [403, false],
  ] as const)(
    "identifies authority HTTP %i outages separately from database failures",
    async (status, transient) => {
      executeMock.mockResolvedValueOnce({
        rows: [
          {
            name: "Example org",
            identity_authority: identity.authority,
            identity_id: identity.id,
          },
        ],
      });
      executeMock.mockResolvedValueOnce({ rows: [{ role: "member" }] });
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response("private authority response", { status }),
      );
      const failure: unknown = await validateFederatedOrganizationMembership(
        {} as H3Event,
        { orgId: identity.id, email: identity.email },
      ).catch((error: unknown) => error);
      expect(failure).toBeInstanceOf(Error);
      expect(isMembershipLookupOutage(failure)).toBe(transient);
      expect(isTransientDatabaseError(failure)).toBe(false);
      expect(String(failure)).not.toContain("private authority response");
    },
  );

  it("removes a satellite membership when the authority no longer has it", async () => {
    executeMock.mockImplementation(async (input) => {
      const sql = (typeof input === "string" ? input : input.sql).trim();
      if (/SELECT name, identity_authority/i.test(sql)) {
        return {
          rows: [
            {
              name: "Example Org",
              identity_authority: identity.authority,
              identity_id: identity.id,
            },
          ],
        };
      }
      if (/SELECT role, federation_removal_pending_at/i.test(sql)) {
        return { rows: [{ role: "member" }] };
      }
      if (/SET federation_removal_pending_at/i.test(sql)) return { rows: [] };
      if (/DELETE FROM org_members/i.test(sql)) return { rows: [] };
      throw new Error(`unexpected SQL in test: ${sql}`);
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              orgId: identity.id,
              memberEmail: identity.email,
              memberPresent: false,
            }),
            { status: 200 },
          ),
      ),
    );

    await expect(
      validateFederatedOrganizationMembership({} as any, {
        orgId: identity.id,
        email: identity.email,
      }),
    ).resolves.toEqual({ active: false, role: null });
    expect(executeMock).toHaveBeenCalledWith(
      expect.objectContaining({
        sql: expect.stringContaining("DELETE FROM org_members"),
      }),
    );
  });

  it("validates a local organization for CLI callers without a request origin", async () => {
    executeMock.mockImplementation(async (input) => {
      const sql = (typeof input === "string" ? input : input.sql).trim();
      if (/SELECT name, identity_authority/i.test(sql)) {
        return {
          rows: [
            {
              name: "Example Org",
              identity_authority: null,
              identity_id: null,
            },
          ],
        };
      }
      if (/SELECT role, federation_removal_pending_at/i.test(sql)) {
        return { rows: [{ role: "admin" }] };
      }
      throw new Error(`unexpected SQL in test: ${sql}`);
    });

    await expect(
      validateFederatedOrganizationMembershipForCurrentRequest({
        orgId: "local-org-1",
        email: "admin@example.test",
      }),
    ).resolves.toEqual({ active: true, role: "admin" });
    expect(getOriginMock).not.toHaveBeenCalled();
  });

  describe("membership snapshots", () => {
    const input = { orgId: "local-org", email: identity.email };
    const event = {} as H3Event;
    let organization: {
      name: string;
      identity_authority: string;
      identity_id: string;
    };
    let role: "owner" | "admin" | "member";

    beforeEach(() => {
      organization = {
        name: identity.name,
        identity_authority: identity.authority,
        identity_id: identity.id,
      };
      role = "member";
      executeMock.mockImplementation(async (query) => {
        const sql = (typeof query === "string" ? query : query.sql).trim();
        if (/SELECT name, identity_authority/i.test(sql)) {
          return { rows: [organization] };
        }
        if (/SELECT role, federation_removal_pending_at/i.test(sql)) {
          return { rows: [{ role }] };
        }
        if (/SET role = \?/i.test(sql)) {
          role = query.args[0];
          return { rows: [] };
        }
        throw new Error(`unexpected SQL in test: ${sql}`);
      });
      vi.mocked(fetch).mockImplementation(
        async () =>
          new Response(
            JSON.stringify({
              orgId: identity.id,
              memberEmail: identity.email,
              memberPresent: true,
              memberRole: "admin",
            }),
            { status: 200 },
          ),
      );
    });

    it("reconciles before reading and reuses the validated identity and refreshed role", async () => {
      const transaction = { execute: vi.fn() };
      getEnclosingTransactionDbExecMock.mockReturnValue(transaction);
      const phases: string[] = [];

      expect(federatedSnapshotTransaction()).toBeUndefined();
      const result = await withFederatedMembershipSnapshot(
        async () => {
          phases.push("reconcile");
          expect(federatedSnapshotTransaction()).toBeUndefined();
          const validation =
            await validateFederatedOrganizationMembershipForCurrentRequest(
              { ...input, email: `  ${identity.email.toUpperCase()}  ` },
              event,
            );
          expect(validation).toEqual({ active: true, role: "admin" });
          expect(role).toBe("admin");
          return "reconciled";
        },
        async (reconciled) => {
          phases.push("read");
          expect(reconciled).toBe("reconciled");
          expect(federatedSnapshotTransaction()).toBe(transaction);
          return validateFederatedOrganizationMembershipForCurrentRequest(
            input,
            event,
          );
        },
      );

      expect(result).toEqual({ active: true, role: "admin" });
      expect(phases).toEqual(["reconcile", "read"]);
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(federatedSnapshotTransaction()).toBeUndefined();
    });

    it.each([
      "missing validation",
      "authority",
      "identity ID",
      "role",
    ] as const)(
      "rejects a snapshot when %s does not match preflight",
      async (change) => {
        await expect(
          withFederatedMembershipSnapshot(
            async () => {
              if (change !== "missing validation") {
                await validateFederatedOrganizationMembershipForCurrentRequest(
                  input,
                  event,
                );
              }
            },
            async () => {
              if (change === "authority") {
                organization.identity_authority = "https://other.example.test";
                resolveIdentityHubUrlMock.mockReturnValue(
                  organization.identity_authority,
                );
              }
              if (change === "identity ID")
                organization.identity_id = "other-org";
              if (change === "role") role = "owner";
              return validateFederatedOrganizationMembershipForCurrentRequest(
                input,
                event,
              );
            },
          ),
        ).rejects.toThrow(
          "Federated membership changed before the navigation snapshot.",
        );
        expect(fetch).toHaveBeenCalledTimes(
          change === "missing validation" ? 0 : 1,
        );
      },
    );

    it.each(["reconcile", "read"] as const)(
      "propagates %s errors and clears the snapshot context",
      async (phase) => {
        const cause = new Error(`${phase} failed`);
        const read = vi.fn(async () => {
          expect(federatedSnapshotTransaction()).toBeDefined();
          throw cause;
        });
        getEnclosingTransactionDbExecMock.mockReturnValue({
          execute: executeMock,
        });

        await expect(
          withFederatedMembershipSnapshot(async () => {
            expect(federatedSnapshotTransaction()).toBeUndefined();
            if (phase === "reconcile") throw cause;
            return "ready";
          }, read),
        ).rejects.toBe(cause);
        expect(read).toHaveBeenCalledTimes(phase === "reconcile" ? 0 : 1);
        expect(federatedSnapshotTransaction()).toBeUndefined();
      },
    );
  });

  it("refreshes a satellite membership role from the authority", async () => {
    executeMock.mockImplementation(async (input) => {
      const sql = (typeof input === "string" ? input : input.sql).trim();
      if (/SELECT name, identity_authority/i.test(sql)) {
        return {
          rows: [
            {
              name: "Example Org",
              identity_authority: identity.authority,
              identity_id: identity.id,
            },
          ],
        };
      }
      if (/SELECT role, federation_removal_pending_at/i.test(sql)) {
        return { rows: [{ role: "member" }] };
      }
      if (/SET role = \?/i.test(sql)) return { rows: [] };
      throw new Error(`unexpected SQL in test: ${sql}`);
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              orgId: identity.id,
              memberEmail: identity.email,
              memberPresent: true,
              memberRole: "admin",
            }),
            { status: 200 },
          ),
      ),
    );

    await expect(
      validateFederatedOrganizationMembership({} as any, {
        orgId: identity.id,
        email: identity.email,
      }),
    ).resolves.toEqual({ active: true, role: "admin" });
  });
});
