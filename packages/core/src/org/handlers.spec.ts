import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockExecute = vi.fn();
const mockTransaction = vi.fn(
  async (fn: (tx: { execute: typeof mockExecute }) => unknown) =>
    fn({ execute: mockExecute }),
);
const mockVerifyA2AToken = vi.hoisted(() => vi.fn());
const mockGetOrgContext = vi.fn();
const mockGetSession = vi.hoisted(() => vi.fn());
const mockAddFederatedOrganizationMember = vi.hoisted(() => vi.fn());
const mockRevokeFederatedOrganizationMember = vi.hoisted(() => vi.fn());
const mockUpdateFederatedOrganizationMemberRole = vi.hoisted(() => vi.fn());
const mockSyncOrganizationToIdentityHub = vi.hoisted(() => vi.fn());
const MockFederatedIconConflictError = vi.hoisted(
  () =>
    class extends Error {
      constructor(
        readonly icon: unknown,
        readonly iconRevision: number,
      ) {
        super("Workspace icon changed elsewhere; retry your selection");
      }
    },
);
const mockEvaluateFeatureFlagStrict = vi.hoisted(() => vi.fn());
const mockBootstrapAdminOrganization = vi.hoisted(() => vi.fn());
const mockMarkActiveOrgSelectionChanged = vi.hoisted(() => vi.fn());
const mockOffboardMember = vi.hoisted(() => vi.fn());
const mockGetUserProfiles = vi.hoisted(() => vi.fn());
const mockTrackInviteAccepted = vi.hoisted(() => vi.fn());
const mockGetIconAsset = vi.hoisted(() => vi.fn());
const mockVerifyFederatedWorkspaceIconOwner = vi.hoisted(() => vi.fn());

vi.mock("../icon-assets/index.js", () => ({
  getIconAsset: (...args: unknown[]) => mockGetIconAsset(...args),
  putIconAsset: vi.fn(),
  readIconAssetForAuthorizedReference: vi.fn(),
}));
vi.mock("../icon-assets/workspace-transport.js", () => ({
  verifyFederatedWorkspaceIconOwner: (...args: unknown[]) =>
    mockVerifyFederatedWorkspaceIconOwner(...args),
}));

vi.mock("h3", () => ({
  defineEventHandler: (handler: any) => handler,
  getRequestHeader: (event: any, key: string) =>
    event._headers?.[key.toLowerCase()],
  getRouterParam: (event: any, key: string) => event._params?.[key],
  getRequestURL: (event: any) => new URL(event._url),
  createError: ({ statusCode, message }: any) =>
    Object.assign(new Error(message), { statusCode }),
}));

vi.mock("jose", () => ({
  decodeJwt: () => ({ org_domain: "example.test" }),
}));

vi.mock("../a2a/server.js", () => ({
  verifyA2AToken: (...args: unknown[]) => mockVerifyA2AToken(...args),
}));

vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => ({ execute: mockExecute, transaction: mockTransaction }),
}));

vi.mock("../feature-flags/store.js", () => ({
  evaluateFeatureFlagStrict: (...args: any[]) =>
    mockEvaluateFeatureFlagStrict(...args),
}));

vi.mock("./context.js", () => ({
  getOrgContext: (...args: any[]) => mockGetOrgContext(...args),
  createOrganization: vi.fn(),
  bootstrapAdminOrganization: (...args: any[]) =>
    mockBootstrapAdminOrganization(...args),
  markActiveOrgSelectionChanged: (...args: any[]) =>
    mockMarkActiveOrgSelectionChanged(...args),
}));

vi.mock("./federation.js", () => ({
  FederatedIconConflictError: MockFederatedIconConflictError,
  addFederatedOrganizationMember: (...args: any[]) =>
    mockAddFederatedOrganizationMember(...args),
  revokeFederatedOrganizationMember: (...args: any[]) =>
    mockRevokeFederatedOrganizationMember(...args),
  syncOrganizationToIdentityHub: (...args: any[]) =>
    mockSyncOrganizationToIdentityHub(...args),
  updateFederatedOrganizationMemberRole: (...args: any[]) =>
    mockUpdateFederatedOrganizationMemberRole(...args),
}));

vi.mock("../extensions/url-safety.js", () => ({
  ssrfSafeFetch: vi.fn(),
}));

vi.mock("../server/app-url.js", () => ({
  getAppProductionUrl: () => "https://app.example.test",
}));

vi.mock("../server/auth.js", () => ({
  getSession: (...args: any[]) => mockGetSession(...args),
}));

vi.mock("../identity/offboard.js", () => ({
  offboardMember: (...args: any[]) => mockOffboardMember(...args),
}));

import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";

vi.mock("../server/email-templates.js", () => ({
  renderInviteEmail: vi.fn(() => ({ subject: "", html: "", text: "" })),
}));

vi.mock("../server/email.js", () => ({
  isEmailConfigured: vi.fn(() => false),
  sendEmail: vi.fn(),
}));

const mockTrack = vi.hoisted(() => vi.fn());
const mockFlushTracking = vi.hoisted(() => vi.fn(async () => []));
vi.mock("../tracking/registry.js", () => ({
  track: (...args: any[]) => mockTrack(...args),
  flushTracking: () => mockFlushTracking(),
}));

vi.mock("../server/h3-helpers.js", () => ({
  readBody: (event: any) => Promise.resolve(event._body),
}));

vi.mock("../settings/user-settings.js", () => ({
  putUserSetting: vi.fn(),
}));
const mockGetOrgSetting = vi.hoisted(() => vi.fn());
const mockPutOrgSetting = vi.hoisted(() => vi.fn());
vi.mock("../settings/org-settings.js", () => ({
  getOrgSetting: (...args: unknown[]) => mockGetOrgSetting(...args),
  getOrgSettingEntry: async (...args: unknown[]) => {
    const value = await mockGetOrgSetting(...args);
    return value == null ? { found: false } : { found: true, value };
  },
  putOrgSetting: (...args: unknown[]) => mockPutOrgSetting(...args),
}));

vi.mock("../user-profile/store.js", () => ({
  getUserProfiles: (...args: any[]) => mockGetUserProfiles(...args),
}));
const mockRecordOrgAdminAuditEvent = vi.hoisted(() => vi.fn());
vi.mock("../audit/org-admin.js", () => ({
  recordOrgAdminAuditEvent: (...args: any[]) =>
    mockRecordOrgAdminAuditEvent(...args),
}));
vi.mock("./track-invite-accepted.js", () => ({
  trackInviteAccepted: (...args: any[]) => mockTrackInviteAccepted(...args),
  registerBackgroundWork: (event: any, promise: Promise<unknown>) => {
    if (typeof event?.waitUntil === "function") event.waitUntil(promise);
  },
}));

import {
  markVerifiedMcpCredentialForEvent,
  runWithRequestContext,
} from "../server/request-context.js";
import { putUserSetting } from "../settings/user-settings.js";
import { createOrganization } from "./context.js";
import {
  listMembersHandler,
  deleteOrgHandler,
  changeMemberRoleHandler,
  removeMemberHandler,
  retryPendingFederatedRemovalHandler,
  acceptInvitationHandler,
  listInvitationsHandler,
  cancelInvitationHandler,
  createInvitationHandler,
  joinByDomainHandler,
  updateOrgHandler,
  setOrgVisualIdentityHandler,
  setDomainHandler,
  receiveA2ASecretHandler,
  setWorkspaceAppDefaultVisibilityHandler,
  setOrgInvitationPolicyHandler,
  createOrgHandler,
  switchOrgHandler,
  leaveOrgHandler,
  cancelOrgInvitation,
  changeOrgMemberRole,
} from "./handlers.js";
import {
  clearOrgCreationPoliciesForTests,
  registerOrgCreationPolicy,
} from "./org-creation-policies.js";
import {
  cachedMemberships,
  __resetProcessMemberOrgCacheForTests,
} from "./request-org-cache.js";

function makeEvent(path: string, body?: unknown) {
  return { _url: `https://app.example.test${path}`, _body: body } as any;
}

describe("org handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockExecute.mockReset();
    resetAppConfigForTests();
    delete process.env.ORG_CREATION;
    delete process.env.AUTH_BOOTSTRAP_ADMINS;
    mockGetOrgContext.mockResolvedValue({
      email: "owner@example.test",
      orgId: "org-1",
      orgName: "Example",
      role: "owner",
    });
    mockGetSession.mockResolvedValue({
      email: "member@example.test",
      emailVerified: true,
    });
    mockExecute.mockResolvedValue({ rows: [], rowsAffected: 0 });
    mockAddFederatedOrganizationMember.mockResolvedValue(false);
    mockRevokeFederatedOrganizationMember.mockResolvedValue(false);
    mockUpdateFederatedOrganizationMemberRole.mockResolvedValue(false);
    mockSyncOrganizationToIdentityHub.mockResolvedValue(false);
    mockEvaluateFeatureFlagStrict.mockResolvedValue(false);
    mockBootstrapAdminOrganization.mockResolvedValue(false);
    mockGetUserProfiles.mockResolvedValue(new Map());
    mockGetIconAsset.mockResolvedValue(null);
    mockVerifyFederatedWorkspaceIconOwner.mockResolvedValue(false);
    mockOffboardMember.mockResolvedValue({
      removedMemberships: 1,
      removedAppRoles: 1,
      transferredRows: 0,
      revokedSessions: 0,
    });
  });

  it("blocks direct organization creation in a closed deployment", async () => {
    process.env.ORG_CREATION = "closed";
    resetAppConfigForTests();
    mockExecute.mockResolvedValueOnce({ rows: [{ id: "existing-org" }] });

    await expect(
      createOrgHandler(
        makeEvent("/_agent-native/org", { name: "Personal org" }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(createOrganization).not.toHaveBeenCalled();
  });

  it("persists a validated workspace icon with a new revision", async () => {
    mockExecute
      .mockResolvedValueOnce({
        rows: [
          {
            name: "Example",
            icon_revision: 4,
            identity_authority: null,
            identity_id: null,
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ icon_revision: 5 }], rowsAffected: 1 });

    const icon = {
      version: 1 as const,
      kind: "library" as const,
      library: "tabler" as const,
      name: "building-community",
      color: "blue" as const,
    };
    await expect(
      setOrgVisualIdentityHandler(
        makeEvent("/_agent-native/org/visual-identity", { icon }),
      ),
    ).resolves.toEqual({
      orgId: "org-1",
      icon,
      iconRevision: 5,
      syncPending: false,
    });
    expect(mockExecute.mock.calls[1]?.[0]).toMatchObject({
      args: [JSON.stringify(icon), 5, "org-1", 4],
    });
  });

  it("rejects assigning a private workspace icon the administrator does not own", async () => {
    mockExecute.mockResolvedValueOnce({
      rows: [
        {
          name: "Example",
          icon_revision: 1,
          identity_authority: null,
          identity_id: null,
        },
      ],
    });
    const icon = {
      version: 1,
      kind: "image",
      authority: "private-icon",
      assetId: "12345678-1234-4234-8234-123456789abc",
    };
    await expect(
      setOrgVisualIdentityHandler(
        makeEvent("/_agent-native/org/visual-identity", { icon }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(mockGetIconAsset).toHaveBeenCalledWith(icon.assetId, {
      ownerEmail: "owner@example.test",
      orgId: "org-1",
    });
    expect(mockExecute).toHaveBeenCalledTimes(1);
  });

  it("commits a federated workspace icon before syncing and reports a pending hub update", async () => {
    mockExecute
      .mockResolvedValueOnce({
        rows: [
          {
            name: "Example",
            icon_revision: 1,
            identity_authority: "https://dispatch.example.test",
            identity_id: "org-1",
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ icon_revision: 2 }], rowsAffected: 1 });
    mockSyncOrganizationToIdentityHub.mockRejectedValueOnce(
      new Error("Identity authority unavailable"),
    );

    const icon = { version: 1 as const, kind: "emoji" as const, emoji: "🏗️" };
    await expect(
      setOrgVisualIdentityHandler(
        makeEvent("/_agent-native/org/visual-identity", { icon }),
      ),
    ).resolves.toEqual({
      orgId: "org-1",
      icon,
      iconRevision: 2,
      syncPending: true,
    });
    expect(mockExecute.mock.calls[1]?.[0]).toMatchObject({
      args: [JSON.stringify(icon), 2, "org-1", 1],
    });
    expect(mockSyncOrganizationToIdentityHub).toHaveBeenCalledTimes(1);
    expect(
      mockSyncOrganizationToIdentityHub.mock.calls[0]?.[1],
    ).not.toHaveProperty("iconRevision");
  });

  it("does not advance federation when the local workspace icon write loses its revision", async () => {
    mockExecute
      .mockResolvedValueOnce({
        rows: [
          {
            name: "Example",
            icon_revision: 1,
            identity_authority: "https://dispatch.example.test",
            identity_id: "org-1",
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [], rowsAffected: 0 });

    await expect(
      setOrgVisualIdentityHandler(
        makeEvent("/_agent-native/org/visual-identity", {
          icon: { version: 1, kind: "emoji", emoji: "🏗️" },
        }),
      ),
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(mockSyncOrganizationToIdentityHub).not.toHaveBeenCalled();
  });

  it("restores the authority icon and rejects a stale replica selection", async () => {
    const selected = {
      version: 1 as const,
      kind: "emoji" as const,
      emoji: "🏗️",
    };
    const canonical = {
      version: 1 as const,
      kind: "emoji" as const,
      emoji: "📚",
    };
    mockExecute
      .mockResolvedValueOnce({
        rows: [
          {
            name: "Example",
            icon_revision: 1,
            identity_authority: "https://dispatch.example.test",
            identity_id: "org-1",
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ icon_revision: 2 }], rowsAffected: 1 })
      .mockResolvedValueOnce({ rows: [{ icon_revision: 5 }], rowsAffected: 1 });
    mockSyncOrganizationToIdentityHub.mockRejectedValueOnce(
      new MockFederatedIconConflictError(canonical, 5),
    );

    await expect(
      setOrgVisualIdentityHandler(
        makeEvent("/_agent-native/org/visual-identity", { icon: selected }),
      ),
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(mockExecute.mock.calls[2]?.[0]).toMatchObject({
      args: [
        JSON.stringify(canonical),
        5,
        "org-1",
        2,
        JSON.stringify(selected),
      ],
    });
  });

  it("refuses closed creation with no organizations and no bootstrap roster", async () => {
    process.env.ORG_CREATION = "closed";
    resetAppConfigForTests();
    mockExecute.mockResolvedValueOnce({ rows: [] });

    await expect(
      createOrgHandler(
        makeEvent("/_agent-native/org", { name: "Initial org" }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(createOrganization).not.toHaveBeenCalled();
  });

  it("waits for a configured bootstrap admin before allowing closed creation", async () => {
    process.env.ORG_CREATION = "closed";
    process.env.AUTH_BOOTSTRAP_ADMINS = "admin@example.test";
    resetAppConfigForTests();
    mockExecute.mockResolvedValueOnce({ rows: [] });

    await expect(
      createOrgHandler(makeEvent("/_agent-native/org", { name: "Seized org" })),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(createOrganization).not.toHaveBeenCalled();
  });

  it("lets a bootstrap admin initialize only the canonical org in a closed deployment", async () => {
    process.env.ORG_CREATION = "closed";
    process.env.AUTH_BOOTSTRAP_ADMINS = "member@example.test";
    resetAppConfigForTests();
    mockGetSession.mockResolvedValue({
      email: "member@example.test",
      emailVerified: true,
    });
    mockExecute.mockResolvedValueOnce({ rows: [{ id: "existing-org" }] });
    mockBootstrapAdminOrganization.mockResolvedValue(true);

    await expect(
      createOrgHandler(
        makeEvent("/_agent-native/org", { name: "Unrelated org" }),
      ),
    ).resolves.toEqual({ success: true });
    expect(mockBootstrapAdminOrganization).toHaveBeenCalledWith(
      "member@example.test",
      expect.objectContaining({ _url: expect.any(String) }),
    );
    expect(createOrganization).not.toHaveBeenCalled();
  });

  it("uses the canonical bootstrap path for a verified bootstrap admin on an empty database", async () => {
    process.env.ORG_CREATION = "closed";
    process.env.AUTH_BOOTSTRAP_ADMINS = "member@example.test";
    resetAppConfigForTests();
    mockGetSession.mockResolvedValue({
      email: "member@example.test",
      emailVerified: true,
    });
    mockExecute.mockResolvedValueOnce({ rows: [] });
    mockBootstrapAdminOrganization.mockResolvedValue(true);

    await expect(
      createOrgHandler(
        makeEvent("/_agent-native/org", { name: "Ignored by bootstrap" }),
      ),
    ).resolves.toEqual({ success: true });
    expect(mockBootstrapAdminOrganization).toHaveBeenCalledWith(
      "member@example.test",
      expect.objectContaining({ _url: expect.any(String) }),
    );
    expect(createOrganization).not.toHaveBeenCalled();
  });

  describe("restricted organization creation", () => {
    const create = () =>
      createOrgHandler(makeEvent("/_agent-native/org", { name: "Client" }));

    beforeEach(() => {
      process.env.ORG_CREATION = "restricted";
      process.env.AUTH_BOOTSTRAP_ADMINS = "operator@example.test";
      resetAppConfigForTests();
      vi.mocked(createOrganization).mockResolvedValue({
        id: "org-new",
        name: "Client",
        role: "owner",
      } as Awaited<ReturnType<typeof createOrganization>>);
    });

    afterEach(() => {
      clearOrgCreationPoliciesForTests();
    });

    it("creates an organization for an account the app's policy allows", async () => {
      registerOrgCreationPolicy({
        id: "owners",
        allow: () => ({ status: "allowed" }),
      });

      await expect(create()).resolves.toEqual({
        id: "org-new",
        name: "Client",
        role: "owner",
      });
      expect(createOrganization).toHaveBeenCalledWith(
        "Client",
        "member@example.test",
        "owner",
        expect.objectContaining({ event: expect.anything() }),
      );
    });

    it("refuses an account no policy allows", async () => {
      await expect(create()).rejects.toMatchObject({ statusCode: 403 });
      expect(createOrganization).not.toHaveBeenCalled();
    });

    it("refuses an unconfirmed account the policy would allow", async () => {
      registerOrgCreationPolicy({
        id: "owners",
        allow: () => ({ status: "allowed" }),
      });
      mockGetSession.mockResolvedValue({
        email: "member@example.test",
        emailVerified: false,
      });

      await expect(create()).rejects.toMatchObject({ statusCode: 403 });
      expect(createOrganization).not.toHaveBeenCalled();
    });

    it("refuses a bootstrap admin the app's policy refuses", async () => {
      registerOrgCreationPolicy({
        id: "owners",
        allow: () => ({ status: "refused" }),
      });
      mockGetSession.mockResolvedValue({
        email: "operator@example.test",
        emailVerified: true,
      });

      await expect(create()).rejects.toMatchObject({ statusCode: 403 });
      expect(createOrganization).not.toHaveBeenCalled();
    });

    it("lets a bootstrap admin create another organization instead of joining one", async () => {
      mockGetSession.mockResolvedValue({
        email: "operator@example.test",
        emailVerified: true,
      });
      mockExecute.mockResolvedValue({ rows: [{ id: "existing-org" }] });

      await expect(create()).resolves.toMatchObject({ id: "org-new" });
      expect(mockBootstrapAdminOrganization).not.toHaveBeenCalled();
    });
  });

  it("keeps a federated removal atomic across the local and identity rosters", async () => {
    mockExecute
      .mockResolvedValueOnce({
        rows: [{ role: "member", federation_removal_pending_at: null }],
        rowsAffected: 0,
      })
      .mockResolvedValueOnce({
        rows: [{ email: "successor@example.test" }],
        rowsAffected: 0,
      });
    mockRevokeFederatedOrganizationMember.mockResolvedValue(true);

    await expect(
      removeMemberHandler(
        makeEvent("/_agent-native/org/members/member@example.test", {
          transferTo: "successor@example.test",
        }),
      ),
    ).resolves.toEqual({ success: true });

    expect(mockRevokeFederatedOrganizationMember).toHaveBeenCalledWith(
      expect.anything(),
      {
        orgId: "org-1",
        actorEmail: "owner@example.test",
        actorRole: "owner",
        memberEmail: "member@example.test",
      },
    );
    expect(mockOffboardMember).toHaveBeenCalledWith(
      expect.anything(),
      "member@example.test",
      expect.objectContaining({
        transferTo: "successor@example.test",
        orgId: "org-1",
        actorEmail: "owner@example.test",
      }),
    );
  });

  it("revokes a deactivated federated member at the identity authority before keeping the Deactivated record", async () => {
    mockExecute
      .mockResolvedValueOnce({
        rows: [{ role: "member", federation_removal_pending_at: null }],
        rowsAffected: 0,
      })
      .mockResolvedValueOnce({
        rows: [{ email: "successor@example.test" }],
        rowsAffected: 0,
      });
    mockRevokeFederatedOrganizationMember.mockResolvedValue(true);

    await expect(
      removeMemberHandler(
        makeEvent("/_agent-native/org/members/member@example.test", {
          transferTo: "successor@example.test",
          deactivate: true,
        }),
      ),
    ).resolves.toEqual({ success: true });

    expect(mockRevokeFederatedOrganizationMember).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        orgId: "org-1",
        memberEmail: "member@example.test",
      }),
    );
    expect(mockOffboardMember).toHaveBeenCalledWith(
      expect.anything(),
      "member@example.test",
      expect.objectContaining({ orgId: "org-1", deactivate: true }),
    );
    expect(
      mockRevokeFederatedOrganizationMember.mock.invocationCallOrder[0],
    ).toBeLessThan(mockOffboardMember.mock.invocationCallOrder[0]);
  });

  it("lets an admin finish a removal whose local cleanup failed", async () => {
    mockExecute
      .mockResolvedValueOnce({
        rows: [{ role: "member", federation_removal_pending_at: 1 }],
        rowsAffected: 0,
      })
      .mockResolvedValueOnce({
        rows: [{ email: "successor@example.test" }],
        rowsAffected: 0,
      });
    mockRevokeFederatedOrganizationMember.mockResolvedValue(true);

    await expect(
      removeMemberHandler(
        makeEvent("/_agent-native/org/members/member@example.test", {
          transferTo: "successor@example.test",
        }),
      ),
    ).resolves.toEqual({ success: true });
    expect(mockRevokeFederatedOrganizationMember).toHaveBeenCalled();
    expect(mockOffboardMember).toHaveBeenCalledWith(
      expect.anything(),
      "member@example.test",
      expect.objectContaining({ transferTo: "successor@example.test" }),
    );
  });

  it("does not remove a local member when federated revocation fails", async () => {
    mockExecute
      .mockResolvedValueOnce({
        rows: [{ role: "member", federation_removal_pending_at: null }],
        rowsAffected: 0,
      })
      .mockResolvedValueOnce({
        rows: [{ email: "successor@example.test" }],
        rowsAffected: 0,
      });
    mockRevokeFederatedOrganizationMember.mockRejectedValue(
      new Error("identity authority unavailable"),
    );

    await expect(
      removeMemberHandler(
        makeEvent("/_agent-native/org/members/member@example.test", {
          transferTo: "successor@example.test",
        }),
      ),
    ).rejects.toMatchObject({ statusCode: 503 });
    expect(mockExecute).toHaveBeenCalledTimes(3);
    expect(mockExecute.mock.calls[2][0].sql).toContain(
      "SET federation_removal_pending_at = ?",
    );
  });

  it("rejects a successor outside the active organization before revocation", async () => {
    mockExecute.mockResolvedValueOnce({
      rows: [{ role: "member", federation_removal_pending_at: null }],
      rowsAffected: 0,
    });

    await expect(
      removeMemberHandler(
        makeEvent("/_agent-native/org/members/member@example.test", {
          transferTo: "outsider@example.test",
        }),
      ),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: "Transfer target must be an active member of this organization",
    });
    expect(mockRevokeFederatedOrganizationMember).not.toHaveBeenCalled();
    expect(mockOffboardMember).not.toHaveBeenCalled();
  });

  it("does not grant a domain join to a linked organization", async () => {
    mockExecute.mockResolvedValueOnce({
      rows: [
        {
          id: "org-1",
          name: "Example",
          allowed_domain: "example.test",
          identity_authority: "https://dispatch.example.test",
          identity_id: "dispatch-org-1",
        },
      ],
    });

    await expect(
      joinByDomainHandler(
        makeEvent("/_agent-native/org/join-by-domain", { orgId: "org-1" }),
      ),
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(mockExecute).toHaveBeenCalledTimes(1);
  });

  it("returns pending invitations only to organization owners and admins", async () => {
    const invitation = {
      id: "invite-1",
      email: "invited@example.test",
      invitedBy: "owner@example.test",
      createdAt: 123,
      status: "pending",
      role: "member",
      appRoles: { design: ["editor"] },
    };
    mockExecute.mockResolvedValue({
      rows: [
        {
          id: invitation.id,
          email: invitation.email,
          invitedBy: invitation.invitedBy,
          createdAt: invitation.createdAt,
          status: invitation.status,
          role: invitation.role,
          appRolesJson: JSON.stringify(invitation.appRoles),
        },
      ],
    });

    mockGetOrgContext.mockResolvedValue({
      email: "member@example.test",
      orgId: "org-1",
      orgName: "Example",
      role: "member",
    });
    await expect(
      listInvitationsHandler(makeEvent("/_agent-native/org/invitations")),
    ).resolves.toEqual({ invitations: [] });
    expect(mockExecute).not.toHaveBeenCalled();

    for (const role of ["owner", "admin"] as const) {
      mockExecute.mockClear();
      mockGetOrgContext.mockResolvedValue({
        email: `${role}@example.test`,
        orgId: "org-1",
        orgName: "Example",
        role,
      });

      await expect(
        listInvitationsHandler(makeEvent("/_agent-native/org/invitations")),
      ).resolves.toEqual({ invitations: [invitation] });
      expect(mockExecute).toHaveBeenCalledTimes(1);
      expect(mockExecute.mock.calls[0][0].args).toEqual(["org-1"]);
    }
  });

  it("refuses email-derived membership before verification", async () => {
    mockGetSession.mockResolvedValue({
      email: "member@example.test",
      emailVerified: false,
    });
    await expect(
      joinByDomainHandler(
        makeEvent("/_agent-native/org/join-by-domain", { orgId: "org-1" }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      acceptInvitationHandler(
        makeEvent("/_agent-native/org/invitations/invite-1/accept"),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(mockExecute).not.toHaveBeenCalled();
  });

  it("registers invite_sent telemetry with the event's waitUntil", async () => {
    mockExecute.mockResolvedValue({ rows: [], rowsAffected: 1 });
    const waitUntil = vi.fn();
    const event = {
      ...makeEvent("/_agent-native/org/invitations", {
        email: "new@example.test",
        role: "member",
      }),
      waitUntil,
    };

    await expect(createInvitationHandler(event)).resolves.toMatchObject({
      email: "new@example.test",
    });

    expect(waitUntil).toHaveBeenCalledTimes(1);
    expect(waitUntil.mock.calls[0][0]).toBeInstanceOf(Promise);
  });

  it("refuses an admin inviting an admin in the single-invite shape", async () => {
    mockGetOrgContext.mockResolvedValue({
      email: "admin@example.test",
      orgId: "org-1",
      orgName: "Example",
      role: "admin",
    });

    await expect(
      createInvitationHandler(
        makeEvent("/_agent-native/org/invitations", {
          email: "new@example.test",
          role: "admin",
        }),
      ),
    ).rejects.toMatchObject({
      statusCode: 403,
      message: "Only the organization owner can invite admins",
    });
    expect(mockExecute).not.toHaveBeenCalled();
  });

  it("fails only the admin entries when an admin bulk-invites", async () => {
    mockGetOrgContext.mockResolvedValue({
      email: "admin@example.test",
      orgId: "org-1",
      orgName: "Example",
      role: "admin",
    });
    mockExecute.mockResolvedValue({ rows: [], rowsAffected: 1 });

    const result = await createInvitationHandler(
      makeEvent("/_agent-native/org/invitations", {
        invites: [
          { email: "member@example.test", role: "member" },
          { email: "second-admin@example.test", role: "admin" },
        ],
      }),
    );

    expect(result).toMatchObject({
      succeeded: [{ email: "member@example.test", role: "member" }],
      failed: [
        {
          email: "second-admin@example.test",
          error: "Only the organization owner can invite admins",
        },
      ],
      total: 2,
    });
    const inserts = mockExecute.mock.calls.filter(([input]) =>
      String(input.sql).includes("INSERT INTO org_invitations"),
    );
    expect(inserts).toHaveLength(1);
    expect(inserts[0][0].args[5]).toBe("member");
  });

  it.each([
    ["from the UI as the person over http", undefined, { caller: "http" }],
    [
      "under a verified MCP credential as the agent with its OAuth client",
      "example-oauth-client",
      {
        caller: "mcp",
        mcpClient: { oauthClientId: "example-oauth-client" },
      },
    ],
  ])(
    "records each sent invitation in the organization audit log %s",
    async (_label, oauthClientId, source) => {
      mockExecute.mockResolvedValue({ rows: [], rowsAffected: 1 });
      const event = makeEvent("/_agent-native/org/invitations", {
        invites: [
          { email: "First@example.test", role: "member" },
          { email: "second@example.test", role: "admin" },
        ],
      });
      if (oauthClientId) {
        markVerifiedMcpCredentialForEvent(event, {
          userEmail: "owner@example.test",
          oauthClientId,
        });
      }

      await createInvitationHandler(event);

      expect(mockRecordOrgAdminAuditEvent).toHaveBeenCalledTimes(2);
      expect(mockRecordOrgAdminAuditEvent).toHaveBeenCalledWith({
        action: "invite-organization-member",
        targetType: "org-invitation",
        targetId: "first@example.test",
        summary: "Invited first@example.test as member",
        userEmail: "owner@example.test",
        orgId: "org-1",
        args: { email: "first@example.test", role: "member" },
        attribution: expect.objectContaining({
          mcpClient: undefined,
          ...source,
          mcpClientAccepted: undefined,
          approvedToolCallKey: undefined,
        }),
      });
    },
  );

  it("lets the owner invite an admin", async () => {
    mockExecute.mockResolvedValue({ rows: [], rowsAffected: 1 });

    await expect(
      createInvitationHandler(
        makeEvent("/_agent-native/org/invitations", {
          email: "new-admin@example.test",
          role: "admin",
        }),
      ),
    ).resolves.toMatchObject({
      email: "new-admin@example.test",
      role: "admin",
    });
  });

  it("keeps invite_sent background work pending until providers flush", async () => {
    let releaseFlush!: () => void;
    mockFlushTracking.mockImplementationOnce(
      () => new Promise((resolve) => (releaseFlush = () => resolve([]))),
    );
    mockExecute.mockResolvedValue({ rows: [], rowsAffected: 1 });
    const waitUntil = vi.fn();
    await createInvitationHandler({
      ...makeEvent("/_agent-native/org/invitations", {
        email: "new@example.test",
        role: "member",
      }),
      waitUntil,
    });
    let settled = false;
    const registered = (waitUntil.mock.calls[0][0] as Promise<void>).then(
      () => {
        settled = true;
      },
    );

    await vi.waitFor(() => expect(mockFlushTracking).toHaveBeenCalled());
    expect(mockTrack).toHaveBeenCalledWith(
      "invite_sent",
      expect.anything(),
      expect.anything(),
    );
    expect(settled).toBe(false);

    releaseFlush();
    await registered;
    expect(settled).toBe(true);
  });

  it("waits for federated invitation approval before inserting local membership", async () => {
    mockExecute.mockImplementation(async (input: { sql: string }) => {
      const sql = input.sql;
      if (sql.includes("SELECT id, org_id AS")) {
        return {
          rows: [
            {
              id: "invite-1",
              orgId: "org-1",
              role: "member",
              invitedBy: "owner@example.test",
            },
          ],
        };
      }
      if (sql.includes("SELECT role, federation_removal_pending_at")) {
        return { rows: [] };
      }
      if (sql.includes("SELECT name, identity_authority")) {
        return {
          rows: [
            {
              name: "Example",
              identity_authority: "https://dispatch.example.test",
              identity_id: "dispatch-org-1",
            },
          ],
        };
      }
      if (sql.includes("SELECT role FROM org_members")) {
        return { rows: [{ role: "owner" }] };
      }
      return { rows: [], rowsAffected: 1 };
    });
    mockEvaluateFeatureFlagStrict.mockResolvedValue(true);
    mockAddFederatedOrganizationMember.mockImplementation(async () => {
      expect(
        mockExecute.mock.calls.some(([input]) =>
          input.sql.includes("INSERT INTO org_members"),
        ),
      ).toBe(false);
      return true;
    });

    const event = {
      ...makeEvent("/_agent-native/org/invitations/invite-1/accept"),
      waitUntil: vi.fn(),
    };

    await expect(acceptInvitationHandler(event)).resolves.toMatchObject({
      orgId: "org-1",
      role: "member",
    });
    expect(mockAddFederatedOrganizationMember).toHaveBeenCalled();
    expect(mockTrackInviteAccepted).toHaveBeenCalledWith({
      email: "member@example.test",
      orgId: "org-1",
      role: "member",
      invitedBy: "owner@example.test",
      federated: true,
      event,
    });
    expect(
      mockExecute.mock.calls.some(([input]) =>
        input.sql.includes("INSERT INTO org_members"),
      ),
    ).toBe(true);
  });

  it("refuses an explicit accept while an admin's removal marker exists", async () => {
    mockExecute.mockImplementation(async (input: { sql: string }) => {
      const sql = input.sql;
      if (sql.includes("SELECT id, org_id AS")) {
        return {
          rows: [
            {
              id: "invite-1",
              orgId: "org-1",
              role: "member",
              invitedBy: "member@example.test",
            },
          ],
        };
      }
      if (sql.includes("status = 'deactivated'") && sql.includes("SELECT 1")) {
        return { rows: [{ 1: 1 }] };
      }
      return { rows: [], rowsAffected: 1 };
    });

    await expect(
      acceptInvitationHandler(
        makeEvent("/_agent-native/org/invitations/invite-1/accept"),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(
      mockExecute.mock.calls.some(([input]) =>
        input.sql.includes("INSERT INTO org_members"),
      ),
    ).toBe(false);
  });

  it("sees a removal that commits while the membership is read", async () => {
    let removed = false;
    mockExecute.mockImplementation(async (input: { sql: string }) => {
      const sql = input.sql;
      if (sql.includes("SELECT id, org_id AS")) {
        return {
          rows: [
            {
              id: "invite-1",
              orgId: "org-1",
              role: "member",
              invitedBy: "owner@example.test",
            },
          ],
        };
      }
      if (sql.includes("status = 'deactivated'") && sql.includes("SELECT 1")) {
        return { rows: removed ? [{ 1: 1 }] : [] };
      }
      if (sql.includes("SELECT role, federation_removal_pending_at")) {
        removed = true;
        return { rows: [] };
      }
      if (sql.includes("SELECT name, identity_authority")) {
        return { rows: [{ name: "Example" }] };
      }
      if (sql.includes("SELECT role FROM org_members")) {
        return { rows: [{ role: "owner" }] };
      }
      return { rows: [], rowsAffected: 1 };
    });

    await expect(
      acceptInvitationHandler(
        makeEvent("/_agent-native/org/invitations/invite-1/accept"),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(
      mockExecute.mock.calls.some(([input]) =>
        input.sql.includes("INSERT INTO org_members"),
      ),
    ).toBe(false);
  });

  it("refuses an existing member whose removal cancels the invitation before its claim", async () => {
    let removed = false;
    mockExecute.mockImplementation(async (input: { sql: string }) => {
      const sql = input.sql;
      if (sql.includes("SELECT id, org_id AS")) {
        return {
          rows: [
            {
              id: "invite-1",
              orgId: "org-1",
              role: "member",
              invitedBy: "owner@example.test",
            },
          ],
        };
      }
      if (sql.includes("status = 'deactivated'") && sql.includes("SELECT 1")) {
        return { rows: removed ? [{ 1: 1 }] : [] };
      }
      if (sql.includes("SELECT role, federation_removal_pending_at")) {
        return { rows: [{ role: "member" }] };
      }
      if (sql.includes("SELECT name, identity_authority")) {
        return { rows: [{ name: "Example" }] };
      }
      if (sql.includes("UPDATE org_invitations SET status = 'accepted'")) {
        removed = true;
        return { rows: [], rowsAffected: 0 };
      }
      return { rows: [], rowsAffected: 1 };
    });

    await expect(
      acceptInvitationHandler(
        makeEvent("/_agent-native/org/invitations/invite-1/accept"),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(mockTrackInviteAccepted).not.toHaveBeenCalled();
    expect(putUserSetting).not.toHaveBeenCalledWith(
      expect.anything(),
      "active-org-id",
      expect.anything(),
    );
  });

  it("accepts linked invitations locally when federation is disabled", async () => {
    mockExecute.mockImplementation(async (input: { sql: string }) => {
      const sql = input.sql;
      if (sql.includes("SELECT id, org_id AS")) {
        return {
          rows: [
            {
              id: "invite-1",
              orgId: "org-1",
              role: "member",
              invitedBy: "owner@example.test",
            },
          ],
        };
      }
      if (sql.includes("SELECT role, federation_removal_pending_at")) {
        return { rows: [] };
      }
      if (sql.includes("SELECT name, identity_authority")) {
        return {
          rows: [
            {
              name: "Example",
              identity_authority: "https://dispatch.example.test",
              identity_id: "dispatch-org-1",
            },
          ],
        };
      }
      if (sql.includes("SELECT role FROM org_members")) {
        return { rows: [{ role: "owner" }] };
      }
      return { rows: [], rowsAffected: 1 };
    });

    await expect(
      acceptInvitationHandler(
        makeEvent("/_agent-native/org/invitations/invite-1/accept"),
      ),
    ).resolves.toMatchObject({ orgId: "org-1", role: "member" });
    expect(mockAddFederatedOrganizationMember).not.toHaveBeenCalled();
    expect(
      mockExecute.mock.calls.some(([input]) =>
        input.sql.includes("INSERT INTO org_members"),
      ),
    ).toBe(true);
  });

  it("leaves a new member invitation pending when app-role assignment fails", async () => {
    mockExecute.mockImplementation(async (input: { sql: string }) => {
      const sql = input.sql;
      if (sql.includes("SELECT id, org_id AS")) {
        return {
          rows: [
            {
              id: "invite-1",
              orgId: "org-1",
              role: "member",
              invitedBy: "owner@example.test",
              appRolesJson: "{invalid",
            },
          ],
        };
      }
      if (sql.includes("SELECT role, federation_removal_pending_at")) {
        return { rows: [] };
      }
      if (sql.includes("SELECT name, identity_authority")) {
        return { rows: [{ name: "Example" }] };
      }
      if (sql.includes("SELECT role FROM org_members")) {
        return { rows: [{ role: "owner" }] };
      }
      return { rows: [], rowsAffected: 1 };
    });

    await expect(
      acceptInvitationHandler(
        makeEvent("/_agent-native/org/invitations/invite-1/accept"),
      ),
    ).rejects.toThrow();
    expect(
      mockExecute.mock.calls.some(([input]) =>
        input.sql.includes("UPDATE org_invitations SET status = 'accepted'"),
      ),
    ).toBe(false);
    expect(
      mockExecute.mock.calls.some(([input]) =>
        input.sql.includes("INSERT INTO org_members"),
      ),
    ).toBe(true);
  });

  it("leaves an existing member invitation pending when app-role assignment fails", async () => {
    mockExecute.mockImplementation(async (input: { sql: string }) => {
      const sql = input.sql;
      if (sql.includes("SELECT id, org_id AS")) {
        return {
          rows: [
            {
              id: "invite-1",
              orgId: "org-1",
              role: "member",
              invitedBy: "owner@example.test",
              appRolesJson: "{invalid",
            },
          ],
        };
      }
      if (sql.includes("SELECT role, federation_removal_pending_at")) {
        return { rows: [{ role: "member" }] };
      }
      if (sql.includes("SELECT name, identity_authority")) {
        return { rows: [{ name: "Example" }] };
      }
      return { rows: [], rowsAffected: 1 };
    });

    await expect(
      acceptInvitationHandler(
        makeEvent("/_agent-native/org/invitations/invite-1/accept"),
      ),
    ).rejects.toThrow();
    expect(
      mockExecute.mock.calls.some(([input]) =>
        input.sql.includes("UPDATE org_invitations SET status = 'accepted'"),
      ),
    ).toBe(false);
  });

  it("lets a pending member finish local cleanup after authority confirmation", async () => {
    mockExecute
      .mockResolvedValueOnce({ rows: [{ role: "member", name: "Example" }] })
      .mockResolvedValueOnce({ rows: [], rowsAffected: 1 })
      .mockResolvedValueOnce({ rows: [], rowsAffected: 0 });
    mockRevokeFederatedOrganizationMember.mockResolvedValue(true);

    const leaveEvent = makeEvent(
      "/_agent-native/org/federation-removal/retry",
      {
        orgId: "org-1",
        transferTo: "successor@example.test",
      },
    );
    await expect(
      retryPendingFederatedRemovalHandler(leaveEvent),
    ).resolves.toEqual({ success: true, orgId: "org-1" });
    expect(mockRevokeFederatedOrganizationMember).toHaveBeenCalledWith(
      expect.anything(),
      {
        orgId: "org-1",
        actorEmail: "member@example.test",
        actorRole: "member",
        memberEmail: "member@example.test",
      },
    );
    expect(putUserSetting).toHaveBeenCalledWith(
      "member@example.test",
      "active-org-id",
      { orgId: null },
    );
    // The member's own request: its next requests read the cleared selection
    // on every instance.
    expect(mockMarkActiveOrgSelectionChanged).toHaveBeenCalledWith(leaveEvent);
    expect(mockOffboardMember).toHaveBeenCalledWith(
      expect.anything(),
      "member@example.test",
      expect.objectContaining({
        transferTo: "successor@example.test",
        orgId: "org-1",
        actorEmail: "member@example.test",
      }),
    );
  });

  it("keeps pending cleanup retryable when the authority is still unavailable", async () => {
    mockExecute.mockResolvedValueOnce({
      rows: [{ role: "member", name: "Example" }],
      rowsAffected: 0,
    });
    mockRevokeFederatedOrganizationMember.mockRejectedValue(
      new Error("identity authority unavailable"),
    );

    await expect(
      retryPendingFederatedRemovalHandler(
        makeEvent("/_agent-native/org/federation-removal/retry", {
          orgId: "org-1",
          transferTo: "successor@example.test",
        }),
      ),
    ).rejects.toMatchObject({ statusCode: 503 });
    expect(mockOffboardMember).not.toHaveBeenCalled();
  });

  it("reports when each member was last active from the usage ledger", async () => {
    mockExecute
      .mockResolvedValueOnce({
        rows: [
          {
            email: "bob@example.test",
            role: "member",
            joinedAt: 2,
            totalCount: 2,
          },
          {
            email: "alice@example.test",
            role: "admin",
            joinedAt: 1,
            totalCount: 2,
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [{ email: "bob@example.test", lastActiveAt: 1_700_000_000_000 }],
      });
    mockGetUserProfiles.mockResolvedValue(new Map());

    const answer = await listMembersHandler(
      makeEvent("/_agent-native/org/members"),
    );

    const byEmail = new Map(
      (
        answer as {
          members: Array<{ email: string; lastActiveAt: number | null }>;
        }
      ).members.map((member) => [member.email, member.lastActiveAt]),
    );
    expect(byEmail.get("bob@example.test")).toBe(1_700_000_000_000);
    // A member the ledger has never seen is "never active", not missing.
    expect(byEmail.get("alice@example.test")).toBeNull();
    const lastActiveSql = mockExecute.mock.calls
      .map(([call]) => String(call.sql))
      .find((sql) => sql.includes("token_usage"));
    expect(lastActiveSql).toContain("MAX(created_at)");
  });

  it("answers members with no last-active when the usage ledger does not exist", async () => {
    mockExecute
      .mockResolvedValueOnce({
        rows: [{ email: "bob@example.test", role: "member", joinedAt: 2 }],
      })
      .mockRejectedValueOnce(new Error("no such table: token_usage"));
    mockGetUserProfiles.mockResolvedValue(new Map());

    await expect(
      listMembersHandler(makeEvent("/_agent-native/org/members")),
    ).resolves.toMatchObject({
      members: [{ email: "bob@example.test", lastActiveAt: null }],
    });
  });

  it("falls back to session activity for members the token ledger never saw", async () => {
    mockExecute
      .mockResolvedValueOnce({
        rows: [
          {
            email: "bob@example.test",
            role: "member",
            joinedAt: 2,
            totalCount: 2,
          },
          {
            email: "alice@example.test",
            role: "admin",
            joinedAt: 1,
            totalCount: 2,
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [
          { email: "bob@example.test", lastActiveAt: 1_700_000_000_000 },
          { email: "alice@example.test", lastActiveAt: 1_600_000_000_000 },
        ],
      });
    mockGetUserProfiles.mockResolvedValue(new Map());

    const answer = await listMembersHandler(
      makeEvent("/_agent-native/org/members"),
    );

    const byEmail = new Map(
      (
        answer as {
          members: Array<{ email: string; lastActiveAt: number | null }>;
        }
      ).members.map((member) => [member.email, member.lastActiveAt]),
    );
    expect(byEmail.get("bob@example.test")).toBe(1_700_000_000_000);
    expect(byEmail.get("alice@example.test")).toBe(1_600_000_000_000);
    const sessionSql = mockExecute.mock.calls
      .map(([call]) => String(call.sql))
      .find((sql) => sql.includes("FROM session"));
    expect(sessionSql).toContain('JOIN "user"');
  });

  it("searches organization members by profile name as well as email", async () => {
    mockExecute.mockResolvedValueOnce({
      rows: [
        {
          email: "bob@example.test",
          role: "member",
          joinedAt: 2,
          totalCount: 1,
        },
      ],
    });
    mockGetUserProfiles.mockResolvedValue(
      new Map([
        [
          "alice@example.test",
          { email: "alice@example.test", name: "Alice Jones" },
        ],
        ["bob@example.test", { email: "bob@example.test", name: "Bob Smith" }],
      ]),
    );

    await expect(
      listMembersHandler(
        makeEvent("/_agent-native/org/members?search=smith&limit=1&offset=0"),
      ),
    ).resolves.toMatchObject({
      totalCount: 1,
      hasMore: false,
      nextOffset: null,
      members: [
        {
          email: "bob@example.test",
          name: "Bob Smith",
        },
      ],
    });
    // The search runs one member query; the member list also asks the usage
    // ledger when each member was last active, so this
    // pins the member query itself rather than the total call count.
    const searchStatements = mockExecute.mock.calls.map(([call]) =>
      String(call.sql),
    );
    expect(
      searchStatements.filter((sql) => sql.includes("FROM org_members m")),
    ).toHaveLength(1);
    expect(
      searchStatements.filter((sql) => sql.includes("token_usage")),
    ).toHaveLength(1);
    expect(searchStatements[0]).toContain("LOWER(COALESCE(u.name, '')) LIKE");
    expect(mockGetUserProfiles).toHaveBeenCalledWith(["bob@example.test"]);
  });

  it("never lists a member whose removal is pending, paged or searched", async () => {
    mockExecute.mockImplementation(async ({ sql }: { sql: string }) => ({
      rows: sql.includes("COUNT(*) AS") ? [{ totalCount: 0 }] : [],
    }));
    mockGetUserProfiles.mockResolvedValue(new Map());

    await listMembersHandler(makeEvent("/_agent-native/org/members?limit=25"));
    await listMembersHandler(
      makeEvent("/_agent-native/org/members?search=smith&limit=25"),
    );

    const statements = mockExecute.mock.calls.map(([call]) => call.sql);
    expect(statements.length).toBeGreaterThanOrEqual(3);
    for (const sql of statements) {
      expect(sql).toContain("federation_removal_pending_at IS NULL");
    }
  });

  it("keeps SQL name matches when profile hydration is partial", async () => {
    mockExecute.mockResolvedValueOnce({
      rows: [
        {
          email: "bob@example.test",
          role: "member",
          joinedAt: 2,
          totalCount: 1,
        },
      ],
    });
    mockGetUserProfiles.mockResolvedValue(new Map());

    await expect(
      listMembersHandler(
        makeEvent("/_agent-native/org/members?search=smith&limit=1"),
      ),
    ).resolves.toMatchObject({
      totalCount: 1,
      members: [{ email: "bob@example.test", image: null }],
    });
  });

  it("rejects malformed workspace app visibility defaults", async () => {
    await expect(
      setWorkspaceAppDefaultVisibilityHandler(
        makeEvent("/_agent-native/org/workspace-app-default-visibility", {
          visibility: "everyone",
        }),
      ),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: "visibility must be either private or org.",
    });
    expect(mockExecute).not.toHaveBeenCalled();
  });

  it("returns a total count with a paginated member page", async () => {
    mockExecute
      .mockResolvedValueOnce({ rows: [{ totalCount: 31 }] })
      .mockResolvedValueOnce({
        rows: [
          { email: "alice@example.test", role: "owner", joinedAt: 1 },
          { email: "bob@example.test", role: "member", joinedAt: 2 },
          { email: "carol@example.test", role: "member", joinedAt: 3 },
        ],
      });

    await expect(
      listMembersHandler(
        makeEvent("/_agent-native/org/members?limit=2&offset=0"),
      ),
    ).resolves.toMatchObject({
      totalCount: 31,
      hasMore: true,
      nextOffset: 2,
      members: [
        { email: "alice@example.test", role: "owner", joinedAt: 1 },
        { email: "bob@example.test", role: "member", joinedAt: 2 },
      ],
    });
  });

  describe("switchOrgHandler", () => {
    it("points the caller's later requests at the new selection on every instance", async () => {
      mockExecute.mockResolvedValueOnce({
        rows: [{ role: "member", orgName: "Second" }],
        rowsAffected: 0,
      });
      const event = makeEvent("/_agent-native/org/switch", { orgId: "org-2" });

      await expect(switchOrgHandler(event)).resolves.toMatchObject({
        orgId: "org-2",
      });

      expect(putUserSetting).toHaveBeenCalledWith(
        "member@example.test",
        "active-org-id",
        { orgId: "org-2" },
      );
      expect(mockMarkActiveOrgSelectionChanged).toHaveBeenCalledWith(event);
    });

    it("answers a null switch with the current org without storing it", async () => {
      mockGetOrgContext.mockResolvedValueOnce({
        email: "member@example.test",
        orgId: "org-1",
        orgName: "First",
        role: "member",
      });
      const event = makeEvent("/_agent-native/org/switch", { orgId: null });

      await expect(switchOrgHandler(event)).resolves.toEqual({
        orgId: "org-1",
        orgName: "First",
        role: "member",
      });

      expect(putUserSetting).not.toHaveBeenCalled();
      expect(mockMarkActiveOrgSelectionChanged).not.toHaveBeenCalled();
    });

    it("leaves the selection alone when the caller is not a member", async () => {
      mockExecute.mockResolvedValueOnce({ rows: [], rowsAffected: 0 });

      await expect(
        switchOrgHandler(
          makeEvent("/_agent-native/org/switch", { orgId: "org-9" }),
        ),
      ).rejects.toMatchObject({ statusCode: 403 });

      expect(putUserSetting).not.toHaveBeenCalled();
      expect(mockMarkActiveOrgSelectionChanged).not.toHaveBeenCalled();
    });
  });

  describe("deleteOrgHandler", () => {
    it("deletes invitations, settings, members, and the org, then repoints active-org-id", async () => {
      mockExecute
        .mockResolvedValueOnce({ rows: [{ name: "Example" }], rowsAffected: 0 })
        .mockResolvedValueOnce({ rows: [], rowsAffected: 2 })
        .mockResolvedValueOnce({ rows: [], rowsAffected: 4 })
        .mockResolvedValueOnce({ rows: [], rowsAffected: 5 })
        .mockResolvedValueOnce({ rows: [], rowsAffected: 3 })
        .mockResolvedValueOnce({ rows: [], rowsAffected: 1 })
        .mockResolvedValueOnce({ rows: [{ orgId: "org-2" }], rowsAffected: 0 });

      const event = makeEvent("/_agent-native/org", { name: "  example  " });
      const result = await deleteOrgHandler(event);

      expect(result).toEqual({
        success: true,
        orgId: "org-1",
        nextOrgId: "org-2",
      });

      expect(mockTransaction).toHaveBeenCalledTimes(1);
      expect(mockExecute).toHaveBeenCalledTimes(7);
      expect(mockExecute.mock.calls[1][0].sql).toContain(
        "DELETE FROM org_invitations WHERE org_id = ?",
      );
      expect(mockExecute.mock.calls[1][0].args).toEqual(["org-1"]);
      expect(mockExecute.mock.calls[2][0].sql).toContain(
        "DELETE FROM app_secrets WHERE scope IN ('org', 'workspace') AND scope_id = ?",
      );
      expect(mockExecute.mock.calls[2][0].args).toEqual(["org-1"]);
      expect(mockExecute.mock.calls[3][0].sql).toContain(
        "DELETE FROM public.settings WHERE key LIKE ? ESCAPE '!'",
      );
      expect(mockExecute.mock.calls[3][0].args).toEqual(["o:org-1:%"]);
      expect(mockExecute.mock.calls[4][0].sql).toContain(
        "DELETE FROM org_members WHERE org_id = ?",
      );
      expect(mockExecute.mock.calls[4][0].args).toEqual(["org-1"]);
      expect(mockExecute.mock.calls[5][0].sql).toContain(
        "DELETE FROM organizations WHERE id = ?",
      );
      expect(mockExecute.mock.calls[5][0].args).toEqual(["org-1"]);

      expect(putUserSetting).toHaveBeenCalledWith(
        "owner@example.test",
        "active-org-id",
        {
          orgId: "org-2",
        },
      );
      expect(mockMarkActiveOrgSelectionChanged).toHaveBeenCalledWith(event);
    });

    it("repoints active-org-id to null (Personal) when the caller has no other org", async () => {
      mockExecute
        .mockResolvedValueOnce({ rows: [{ name: "Example" }], rowsAffected: 0 })
        .mockResolvedValueOnce({ rows: [], rowsAffected: 2 })
        .mockResolvedValueOnce({ rows: [], rowsAffected: 4 })
        .mockResolvedValueOnce({ rows: [], rowsAffected: 5 })
        .mockResolvedValueOnce({ rows: [], rowsAffected: 3 })
        .mockResolvedValueOnce({ rows: [], rowsAffected: 1 })
        .mockResolvedValueOnce({ rows: [], rowsAffected: 0 });

      const result = await deleteOrgHandler(
        makeEvent("/_agent-native/org", { name: "Example" }),
      );

      expect(result).toEqual({
        success: true,
        orgId: "org-1",
        nextOrgId: null,
      });
      expect(putUserSetting).toHaveBeenCalledWith(
        "owner@example.test",
        "active-org-id",
        {
          orgId: null,
        },
      );
    });

    it("rejects a non-owner with 403 and performs no queries", async () => {
      mockGetOrgContext.mockResolvedValue({
        email: "admin@example.test",
        orgId: "org-1",
        orgName: "Example",
        role: "admin",
      });

      await expect(
        deleteOrgHandler(makeEvent("/_agent-native/org", { name: "Example" })),
      ).rejects.toMatchObject({
        statusCode: 403,
        message: "Only the organization owner can delete an organization",
      });
      expect(mockExecute).not.toHaveBeenCalled();
      expect(putUserSetting).not.toHaveBeenCalled();
    });

    it("rejects a mismatched confirmation name with 400 and performs no deletes", async () => {
      mockExecute.mockResolvedValueOnce({
        rows: [{ name: "Example" }],
        rowsAffected: 0,
      });

      await expect(
        deleteOrgHandler(
          makeEvent("/_agent-native/org", { name: "Not The Org Name" }),
        ),
      ).rejects.toMatchObject({
        statusCode: 400,
        message: "Organization name does not match",
      });
      expect(mockExecute).toHaveBeenCalledTimes(1);
      expect(mockTransaction).not.toHaveBeenCalled();
      expect(putUserSetting).not.toHaveBeenCalled();
    });

    it("rejects deletion of a linked organization", async () => {
      mockExecute.mockResolvedValueOnce({
        rows: [
          {
            name: "Example",
            identity_authority: "https://dispatch.agent-native.com",
            identity_id: "canonical-org-1",
          },
        ],
      });

      await expect(
        deleteOrgHandler(makeEvent("/_agent-native/org", { name: "Example" })),
      ).rejects.toMatchObject({
        statusCode: 409,
        message:
          "Federated organizations cannot be deleted from an individual app",
      });
      expect(mockTransaction).not.toHaveBeenCalled();
    });

    it("rejects with 400 when there is no active organization", async () => {
      mockGetOrgContext.mockResolvedValue({
        email: "owner@example.test",
        orgId: null,
        orgName: null,
        role: null,
      });

      await expect(
        deleteOrgHandler(makeEvent("/_agent-native/org", { name: "Example" })),
      ).rejects.toMatchObject({ statusCode: 400 });
      expect(mockExecute).not.toHaveBeenCalled();
    });
  });

  describe("setDomainHandler", () => {
    it("lets an admin turn on auto-join for their own domain", async () => {
      mockGetOrgContext.mockResolvedValue({
        email: "admin@example.test",
        orgId: "org-1",
        orgName: "Example",
        role: "admin",
      });

      await expect(
        setDomainHandler(
          makeEvent("/_agent-native/org/domain", { domain: "example.test" }),
        ),
      ).resolves.toEqual({ domain: "example.test" });
      expect(mockExecute).toHaveBeenCalledWith(
        expect.objectContaining({
          sql: expect.stringContaining(
            "UPDATE organizations SET allowed_domain",
          ),
          args: ["example.test", "org-1"],
        }),
      );
      expect(mockExecute.mock.calls[0][0]).toEqual({
        sql: "SELECT pg_advisory_xact_lock(hashtextextended(?, 0::bigint))",
        args: ["agent-native:org-domain:example.test"],
      });
      expect(mockTransaction).toHaveBeenCalledTimes(1);
    });

    it("rejects a domain already assigned to another organization inside the lock", async () => {
      mockExecute
        .mockResolvedValueOnce({ rows: [], rowsAffected: 0 })
        .mockResolvedValueOnce({ rows: [{ id: "org-2" }], rowsAffected: 0 });

      await expect(
        setDomainHandler(
          makeEvent("/_agent-native/org/domain", { domain: "example.test" }),
        ),
      ).rejects.toMatchObject({ statusCode: 409 });

      expect(mockExecute).toHaveBeenCalledTimes(2);
      expect(mockExecute.mock.calls[0][0].sql).toContain(
        "pg_advisory_xact_lock",
      );
      expect(mockTransaction).toHaveBeenCalledTimes(1);
    });

    it("rejects setting a domain when the caller's email is unverified", async () => {
      mockGetSession.mockResolvedValue({
        email: "owner@example.test",
        emailVerified: false,
      });

      await expect(
        setDomainHandler(
          makeEvent("/_agent-native/org/domain", { domain: "example.test" }),
        ),
      ).rejects.toMatchObject({ statusCode: 403 });
      expect(mockExecute).not.toHaveBeenCalled();
    });

    it("lets an unverified owner clear the domain", async () => {
      mockGetSession.mockResolvedValue({
        email: "owner@example.test",
        emailVerified: false,
      });

      await expect(
        setDomainHandler(
          makeEvent("/_agent-native/org/domain", { domain: null }),
        ),
      ).resolves.toEqual({ domain: null });
    });

    it("rejects a member", async () => {
      mockGetOrgContext.mockResolvedValue({
        email: "member@example.test",
        orgId: "org-1",
        orgName: "Example",
        role: "member",
      });

      await expect(
        setDomainHandler(
          makeEvent("/_agent-native/org/domain", { domain: "example.test" }),
        ),
      ).rejects.toMatchObject({ statusCode: 403 });
      expect(mockExecute).not.toHaveBeenCalled();
    });
  });

  describe("receiveA2ASecretHandler", () => {
    it("rejects ambiguous organization domains before verifying or updating a secret", async () => {
      mockExecute.mockResolvedValueOnce({
        rows: [{ id: "org-1" }, { id: "org-2" }],
        rowsAffected: 0,
      });
      const event = {
        _url: "https://app.example.test/_agent-native/org/a2a-secret/receive",
        _headers: { authorization: "Bearer token" },
        _body: { secret: "new-secret", orgDomain: "example.test" },
      } as any;

      await expect(receiveA2ASecretHandler(event)).rejects.toMatchObject({
        statusCode: 409,
        message: "Multiple local organizations match that domain",
      });

      expect(mockExecute.mock.calls[0][0].sql).toContain("LIMIT 2");
      expect(mockVerifyA2AToken).not.toHaveBeenCalled();
      expect(mockExecute).toHaveBeenCalledTimes(1);
    });
  });

  describe("leaveOrgHandler", () => {
    function leaveScript(rows: {
      role?: string;
      other?: boolean;
      successor?: string;
      nextOrg?: string;
    }) {
      mockGetOrgContext.mockResolvedValue({
        email: "Member@Example.test",
        orgId: "org-1",
        orgName: "Example",
        role: rows.role ?? "member",
      });
      mockExecute.mockImplementation(async ({ sql }: { sql: string }) => {
        if (sql.includes("SELECT role FROM org_members"))
          return {
            rows: rows.role === "none" ? [] : [{ role: rows.role ?? "member" }],
          };
        if (sql.includes("SELECT 1 FROM org_members"))
          return { rows: rows.other === false ? [] : [{ 1: 1 }] };
        if (sql.includes("SELECT email FROM org_members"))
          return {
            rows: rows.successor ? [{ email: ` ${rows.successor} ` }] : [],
          };
        if (sql.includes('AS "orgId"'))
          return { rows: rows.nextOrg ? [{ orgId: rows.nextOrg }] : [] };
        return { rows: [], rowsAffected: 1 };
      });
    }
    const updates = () =>
      mockExecute.mock.calls.filter(([q]) =>
        String(q.sql).includes("UPDATE org_members"),
      );

    it("rejects a caller with no live membership", async () => {
      leaveScript({ role: "none" });
      await expect(
        leaveOrgHandler(makeEvent("/_agent-native/org/leave")),
      ).rejects.toMatchObject({ statusCode: 404 });
    });

    it("rejects the owner", async () => {
      leaveScript({ role: "owner" });
      await expect(
        leaveOrgHandler(makeEvent("/_agent-native/org/leave")),
      ).rejects.toMatchObject({ statusCode: 403 });
      expect(updates()).toHaveLength(0);
    });

    it("rejects leaving the only organization", async () => {
      leaveScript({ other: false, successor: "owner@example.test" });
      await expect(
        leaveOrgHandler(makeEvent("/_agent-native/org/leave")),
      ).rejects.toMatchObject({ statusCode: 409 });
      expect(updates()).toHaveLength(0);
    });

    it("finds a successor before marking the caller pending", async () => {
      leaveScript({});
      await expect(
        leaveOrgHandler(makeEvent("/_agent-native/org/leave")),
      ).rejects.toMatchObject({ statusCode: 409 });
      expect(updates()).toHaveLength(0);
      expect(mockRevokeFederatedOrganizationMember).not.toHaveBeenCalled();
    });

    it("transfers to the successor and returns the next org", async () => {
      leaveScript({ successor: "owner@example.test", nextOrg: "org-2" });
      await expect(
        leaveOrgHandler(makeEvent("/_agent-native/org/leave")),
      ).resolves.toEqual({ success: true, orgId: "org-1", nextOrgId: "org-2" });
      expect(updates()).toHaveLength(1);
      expect(mockRevokeFederatedOrganizationMember).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          orgId: "org-1",
          actorEmail: "member@example.test",
          memberEmail: "member@example.test",
        }),
      );
      expect(mockOffboardMember).toHaveBeenCalledWith(
        expect.anything(),
        "member@example.test",
        expect.objectContaining({
          transferTo: "owner@example.test",
          orgId: "org-1",
        }),
      );
    });

    it("keeps the removal pending when the identity authority fails", async () => {
      leaveScript({ successor: "owner@example.test", nextOrg: "org-2" });
      mockRevokeFederatedOrganizationMember.mockRejectedValueOnce(
        new Error("down"),
      );
      await expect(
        leaveOrgHandler(makeEvent("/_agent-native/org/leave")),
      ).rejects.toMatchObject({ statusCode: 503 });
      expect(mockOffboardMember).not.toHaveBeenCalled();
    });

    it("reports pending cleanup when local offboarding fails", async () => {
      leaveScript({ successor: "owner@example.test", nextOrg: "org-2" });
      mockOffboardMember.mockRejectedValueOnce(new Error("db"));
      await expect(
        leaveOrgHandler(makeEvent("/_agent-native/org/leave")),
      ).rejects.toMatchObject({ statusCode: 503 });
    });
  });

  describe("membership cache invalidation", () => {
    function seedCachedMemberships() {
      const load = vi.fn(async () => [{ orgId: "org-1", role: "admin" }]);
      return {
        load,
        prime: () => cachedMemberships("member@example.test", load),
      };
    }

    beforeEach(() => {
      __resetProcessMemberOrgCacheForTests();
    });

    it("evicts the cached role when a member is demoted", async () => {
      const { load, prime } = seedCachedMemberships();
      await prime();
      await prime();
      expect(load).toHaveBeenCalledTimes(1);

      mockExecute.mockResolvedValue({ rows: [{ role: "admin" }] });
      await changeMemberRoleHandler(
        makeEvent("/_agent-native/org/members/member@example.test/role", {
          role: "member",
        }),
      );

      await prime();
      expect(load).toHaveBeenCalledTimes(2);
    });

    it("propagates a role change before updating the local roster", async () => {
      mockExecute.mockResolvedValue({ rows: [{ role: "member" }] });
      mockUpdateFederatedOrganizationMemberRole.mockResolvedValue(true);

      await changeMemberRoleHandler(
        makeEvent("/_agent-native/org/members/member@example.test/role", {
          role: "admin",
        }),
      );

      expect(mockUpdateFederatedOrganizationMemberRole).toHaveBeenCalledWith(
        expect.anything(),
        {
          orgId: "org-1",
          actorEmail: "owner@example.test",
          actorRole: "owner",
          memberEmail: "member@example.test",
          memberRole: "admin",
        },
      );
    });

    it("records the role change in the organization audit log", async () => {
      mockExecute.mockResolvedValue({ rows: [{ role: "member" }] });
      mockUpdateFederatedOrganizationMemberRole.mockResolvedValue(true);

      await changeMemberRoleHandler(
        makeEvent("/_agent-native/org/members/member@example.test/role", {
          role: "admin",
        }),
      );

      expect(mockRecordOrgAdminAuditEvent).toHaveBeenCalledWith({
        action: "change-member-role",
        targetType: "org-member-role",
        targetId: "member@example.test",
        summary: "Changed member@example.test from member to admin",
        userEmail: "owner@example.test",
        orgId: "org-1",
        args: {
          email: "member@example.test",
          previousRole: "member",
          role: "admin",
        },
        attribution: expect.objectContaining({
          caller: "http",
          mcpClient: undefined,
          mcpClientAccepted: undefined,
          approvedToolCallKey: undefined,
        }),
      });
    });

    it("evicts the cached org name when the org is renamed", async () => {
      const { load, prime } = seedCachedMemberships();
      await prime();
      expect(load).toHaveBeenCalledTimes(1);

      await updateOrgHandler(
        makeEvent("/_agent-native/org", { name: "Renamed" }),
      );

      await prime();
      expect(load).toHaveBeenCalledTimes(2);
    });

    it("evicts the cached allowed domain when domain auto-join is set", async () => {
      const { load, prime } = seedCachedMemberships();
      await prime();
      expect(load).toHaveBeenCalledTimes(1);

      await setDomainHandler(
        makeEvent("/_agent-native/org/domain", { domain: "example.test" }),
      );

      await prime();
      expect(load).toHaveBeenCalledTimes(2);
    });

    it("clears cached memberships when a member removal fails after its offboard committed", async () => {
      const { load, prime } = seedCachedMemberships();
      await prime();
      mockExecute
        .mockResolvedValueOnce({
          rows: [{ role: "member", federation_removal_pending_at: null }],
          rowsAffected: 0,
        })
        .mockResolvedValueOnce({
          rows: [{ email: "successor@example.test" }],
          rowsAffected: 0,
        });
      mockOffboardMember.mockRejectedValueOnce(new Error("reply lost"));

      await expect(
        removeMemberHandler(
          makeEvent("/_agent-native/org/members/member@example.test", {
            transferTo: "successor@example.test",
          }),
        ),
      ).rejects.toMatchObject({ statusCode: 503 });

      await prime();
      expect(load).toHaveBeenCalledTimes(2);
    });

    it("clears cached memberships when a leave fails after its offboard committed", async () => {
      const { load, prime } = seedCachedMemberships();
      await prime();
      mockExecute.mockResolvedValueOnce({
        rows: [{ role: "member", name: "Example" }],
        rowsAffected: 0,
      });
      mockOffboardMember.mockRejectedValueOnce(new Error("reply lost"));

      await expect(
        retryPendingFederatedRemovalHandler(
          makeEvent("/_agent-native/org/leave", {
            orgId: "org-1",
            transferTo: "successor@example.test",
          }),
        ),
      ).rejects.toMatchObject({ statusCode: 503 });

      await prime();
      expect(load).toHaveBeenCalledTimes(2);
    });
  });
  it("cancels a pending invitation and reports the id", async () => {
    mockExecute.mockResolvedValue({ rows: [], rowsAffected: 1 });
    await expect(
      cancelInvitationHandler(
        makeEvent("/_agent-native/org/invitations/invite-9"),
      ),
    ).resolves.toEqual({ id: "invite-9", status: "canceled" });
    const statement = mockExecute.mock.calls
      .map(([input]) => input.sql)
      .find((sql) => sql.includes("UPDATE org_invitations"));
    expect(statement).toContain("status = 'canceled'");
    expect(statement).toContain("status = 'pending'");
  });

  it("reads the invitation id from a path the org plugin already stripped", async () => {
    mockExecute.mockResolvedValue({ rows: [], rowsAffected: 1 });
    await expect(
      cancelInvitationHandler(makeEvent("/invite-7")),
    ).resolves.toMatchObject({ id: "invite-7" });
  });

  it("refuses a non-admin cancel and an unknown invitation", async () => {
    mockGetOrgContext.mockResolvedValue({
      email: "member@example.test",
      orgId: "org-1",
      orgName: "Example",
      role: "member",
    });
    await expect(
      cancelInvitationHandler(
        makeEvent("/_agent-native/org/invitations/invite-9"),
      ),
    ).rejects.toThrow(/Only owners and admins/);

    mockGetOrgContext.mockResolvedValue({
      email: "owner@example.test",
      orgId: "org-1",
      orgName: "Example",
      role: "owner",
    });
    mockExecute.mockResolvedValue({ rows: [], rowsAffected: 0 });
    await expect(
      cancelInvitationHandler(makeEvent("/_agent-native/org/invitations/gone")),
    ).rejects.toThrow(/No pending invitation/);
  });

  describe("cancelOrgInvitation", () => {
    const admin = { orgId: "org-1", role: "admin" as const };

    it("requires an organization", async () => {
      await expect(
        cancelOrgInvitation({ orgId: null, role: "owner" }, "inv-1"),
      ).rejects.toMatchObject({
        statusCode: 400,
        message: "You must belong to an organization to cancel an invitation",
      });
      expect(mockExecute).not.toHaveBeenCalled();
    });

    it("limits cancelling to owners and admins", async () => {
      for (const role of ["member", null] as const) {
        await expect(
          cancelOrgInvitation({ orgId: "org-1", role }, "inv-1"),
        ).rejects.toMatchObject({
          statusCode: 403,
          message: "Only owners and admins can cancel invitations",
        });
      }
      expect(mockExecute).not.toHaveBeenCalled();
    });

    it("requires an invitation id", async () => {
      await expect(cancelOrgInvitation(admin, undefined)).rejects.toMatchObject(
        { statusCode: 400, message: "Invitation ID required" },
      );
      await expect(cancelOrgInvitation(admin, "")).rejects.toMatchObject({
        statusCode: 400,
      });
      expect(mockExecute).not.toHaveBeenCalled();
    });

    it("scopes the update to the pending invitation in the caller's org", async () => {
      mockExecute.mockResolvedValue({ rows: [], rowsAffected: 1 });
      await expect(
        cancelOrgInvitation({ orgId: "org-1", role: "owner" }, "inv-1"),
      ).resolves.toEqual({ id: "inv-1", status: "canceled" });
      expect(mockExecute).toHaveBeenCalledTimes(1);
      const [{ sql, args }] = mockExecute.mock.calls[0];
      expect(sql).toContain("UPDATE org_invitations SET status = 'canceled'");
      expect(sql).toContain("id = ? AND org_id = ? AND status = 'pending'");
      expect(args).toEqual(["inv-1", "org-1"]);
    });

    it("answers 404 when nothing matched", async () => {
      mockExecute.mockResolvedValue({ rows: [], rowsAffected: 0 });
      await expect(cancelOrgInvitation(admin, "gone")).rejects.toMatchObject({
        statusCode: 404,
        message: "No pending invitation with that id",
      });
    });
  });

  describe("changeOrgMemberRole", () => {
    const owner = {
      email: "Owner@Example.test",
      orgId: "org-1",
      role: "owner" as const,
    };
    const admin = {
      email: "Admin@Example.test",
      orgId: "org-1",
      role: "admin" as const,
    };
    const updates = () =>
      mockExecute.mock.calls.filter(([q]) =>
        String(q.sql).startsWith("UPDATE org_members"),
      );

    function currentRole(role: string | null) {
      mockExecute.mockImplementation(async ({ sql }: { sql: string }) =>
        String(sql).startsWith("SELECT role")
          ? { rows: role ? [{ role }] : [], rowsAffected: 0 }
          : { rows: [], rowsAffected: 1 },
      );
    }

    beforeEach(() => {
      currentRole("member");
    });

    it("requires an organization", async () => {
      await expect(
        changeOrgMemberRole(
          { ...owner, orgId: null },
          "a@example.test",
          "admin",
        ),
      ).rejects.toMatchObject({
        statusCode: 400,
        message: "No organization found",
      });
      expect(mockExecute).not.toHaveBeenCalled();
    });

    it("limits role changes to owners and admins", async () => {
      for (const role of ["member", null] as const) {
        await expect(
          changeOrgMemberRole({ ...owner, role }, "a@example.test", "admin"),
        ).rejects.toMatchObject({
          statusCode: 403,
          message: "Only owners and admins can change member roles",
        });
      }
      expect(mockExecute).not.toHaveBeenCalled();
    });

    it("requires an email", async () => {
      for (const email of [undefined, ""]) {
        await expect(
          changeOrgMemberRole(owner, email, "admin"),
        ).rejects.toMatchObject({
          statusCode: 400,
          message: "Email is required",
        });
      }
      expect(mockExecute).not.toHaveBeenCalled();
    });

    it("looks the member up case-insensitively within the org and skips pending removals", async () => {
      await changeOrgMemberRole(owner, "MiXed@Example.TEST", "admin");
      const [{ sql, args }] = mockExecute.mock.calls[0];
      expect(sql).toContain("SELECT role FROM org_members");
      expect(sql).toContain("org_id = ? AND LOWER(email) = ?");
      expect(sql).toContain("federation_removal_pending_at IS NULL");
      expect(args).toEqual(["org-1", "mixed@example.test"]);
    });

    it("answers 404 for an unknown member without syncing", async () => {
      currentRole(null);
      await expect(
        changeOrgMemberRole(owner, "x@example.test", "admin"),
      ).rejects.toMatchObject({ statusCode: 404, message: "Member not found" });
      expect(mockUpdateFederatedOrganizationMemberRole).not.toHaveBeenCalled();
      expect(updates()).toHaveLength(0);
    });

    it("never changes the owner's role", async () => {
      currentRole("owner");
      await expect(
        changeOrgMemberRole(owner, "o@example.test", "member"),
      ).rejects.toMatchObject({
        statusCode: 400,
        message: "Cannot change the organization owner's role",
      });
      expect(mockUpdateFederatedOrganizationMemberRole).not.toHaveBeenCalled();
      expect(updates()).toHaveLength(0);
    });

    it("keeps admins from promoting to admin or touching existing admins", async () => {
      await expect(
        changeOrgMemberRole(admin, "m@example.test", "admin"),
      ).rejects.toMatchObject({
        statusCode: 403,
        message: "Only the organization owner can manage admins",
      });
      currentRole("admin");
      await expect(
        changeOrgMemberRole(admin, "other@example.test", "member"),
      ).rejects.toMatchObject({
        statusCode: 403,
        message: "Only the organization owner can manage admins",
      });
      expect(updates()).toHaveLength(0);
    });

    it("lets an admin keep a plain member as a member", async () => {
      currentRole("member");
      await expect(
        changeOrgMemberRole(admin, "m@example.test", "member"),
      ).resolves.toEqual({
        email: "m@example.test",
        role: "member",
        previousRole: "member",
      });
      expect(updates()).toHaveLength(1);
    });

    it("stops an admin from changing their own role, matching case-insensitively", async () => {
      currentRole("member");
      await expect(
        changeOrgMemberRole(admin, "ADMIN@example.test", "member"),
      ).rejects.toMatchObject({
        statusCode: 400,
        message: "Use the owner account to change your own admin role",
      });
      expect(updates()).toHaveLength(0);
    });

    it("exempts the owner from the self-change guard", async () => {
      currentRole("member");
      await expect(
        changeOrgMemberRole(owner, "owner@example.test", "admin"),
      ).resolves.toMatchObject({ email: "owner@example.test", role: "admin" });
    });

    it("syncs the authority with the original email before the local update", async () => {
      const order: string[] = [];
      mockUpdateFederatedOrganizationMemberRole.mockImplementation(async () => {
        order.push("sync");
        return true;
      });
      mockExecute.mockImplementation(async ({ sql }: { sql: string }) => {
        order.push(String(sql).split(" ")[0]);
        return String(sql).startsWith("SELECT")
          ? { rows: [{ role: "member" }] }
          : { rows: [], rowsAffected: 1 };
      });
      const event = makeEvent("/x");
      await changeOrgMemberRole(owner, "A@Example.test", "admin", event);
      expect(order).toEqual(["SELECT", "sync", "UPDATE"]);
      expect(mockUpdateFederatedOrganizationMemberRole).toHaveBeenCalledWith(
        event,
        {
          orgId: "org-1",
          actorEmail: "Owner@Example.test",
          actorRole: "owner",
          memberEmail: "A@Example.test",
          memberRole: "admin",
        },
      );
    });

    it("answers 503 and leaves the roster alone when the authority sync fails", async () => {
      const spy = vi.spyOn(console, "error").mockImplementation(() => {});
      mockUpdateFederatedOrganizationMemberRole.mockRejectedValueOnce(
        new Error("down"),
      );
      await expect(
        changeOrgMemberRole(owner, "a@example.test", "admin"),
      ).rejects.toMatchObject({
        statusCode: 503,
        message:
          "Could not synchronize this member role with the identity authority.",
      });
      expect(updates()).toHaveLength(0);
      spy.mockRestore();
    });

    it("writes the lowercased email and role scoped to the org, and reports the previous role", async () => {
      currentRole("admin");
      await expect(
        changeOrgMemberRole(owner, "A@Example.test", "member"),
      ).resolves.toEqual({
        email: "a@example.test",
        role: "member",
        previousRole: "admin",
      });
      const [[{ sql, args }]] = updates();
      expect(sql).toBe(
        "UPDATE org_members SET role = ? WHERE org_id = ? AND LOWER(email) = ?",
      );
      expect(args).toEqual(["member", "org-1", "a@example.test"]);
    });

    it.each(["owner", "root", undefined, null, 1, true])(
      "coerces the unrecognised role %s to member",
      async (raw) => {
        await expect(
          changeOrgMemberRole(owner, "a@example.test", raw),
        ).resolves.toMatchObject({ role: "member" });
        expect(updates()[0][0].args[0]).toBe("member");
      },
    );

    it("keeps a requested admin role", async () => {
      await expect(
        changeOrgMemberRole(owner, "a@example.test", "admin"),
      ).resolves.toMatchObject({ role: "admin" });
      expect(updates()[0][0].args[0]).toBe("admin");
    });

    it("evicts cached memberships after the update", async () => {
      __resetProcessMemberOrgCacheForTests();
      const load = vi.fn(async () => [{ orgId: "org-1", role: "member" }]);
      await cachedMemberships("a@example.test", load);
      await changeOrgMemberRole(owner, "a@example.test", "admin");
      await cachedMemberships("a@example.test", load);
      expect(load).toHaveBeenCalledTimes(2);
    });
  });

  describe("changeMemberRoleHandler responses", () => {
    it("defaults to the member role when the body has none, and returns only email and role", async () => {
      mockExecute.mockResolvedValue({ rows: [{ role: "admin" }] });
      const result = await changeMemberRoleHandler(
        makeEvent("/_agent-native/org/members/Member@Example.test/role"),
      );
      expect(result).toEqual({ email: "member@example.test", role: "member" });
      expect(mockRecordOrgAdminAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          args: {
            email: "member@example.test",
            previousRole: "admin",
            role: "member",
          },
        }),
      );
    });

    it("does not audit a refused change", async () => {
      mockExecute.mockResolvedValue({ rows: [] });
      await expect(
        changeMemberRoleHandler(
          makeEvent("/_agent-native/org/members/x@example.test/role", {
            role: "admin",
          }),
        ),
      ).rejects.toMatchObject({ statusCode: 404 });
      expect(mockRecordOrgAdminAuditEvent).not.toHaveBeenCalled();
    });
  });
});

describe("member invitations", () => {
  const memberContext = {
    email: "member@example.test",
    orgId: "org-1",
    orgName: "Example",
    role: "member",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockExecute.mockReset();
    mockExecute.mockResolvedValue({ rows: [], rowsAffected: 1 });
    mockGetOrgSetting.mockReset();
    mockGetOrgSetting.mockResolvedValue(null);
    resetAppConfigForTests();
    mockGetOrgContext.mockResolvedValue(memberContext);
  });

  const single = (body: Record<string, unknown> = {}) =>
    makeEvent("/_agent-native/org/invitations", {
      email: "new@example.test",
      ...body,
    });

  it("keeps invitations admin-only for apps that do not opt in", async () => {
    await expect(createInvitationHandler(single())).rejects.toMatchObject({
      statusCode: 403,
    });
    expect(mockExecute).not.toHaveBeenCalled();
    expect(mockGetOrgSetting).not.toHaveBeenCalled();
  });

  it("does not let the request body pick a permissive policy", async () => {
    await expect(
      createInvitationHandler(
        single({ appId: "notes", memberInvitations: "members" }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(mockExecute).not.toHaveBeenCalled();
  });

  it("lets a member invite when the app opts in and no admin restricted it", async () => {
    defineAppConfig({ access: { memberInvitations: "org-setting" } });
    await expect(createInvitationHandler(single())).resolves.toMatchObject({
      email: "new@example.test",
      role: "member",
    });
    expect(mockGetOrgSetting).toHaveBeenCalledWith(
      "org-1",
      "only-admins-can-invite",
    );
    expect(mockRecordOrgAdminAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userEmail: "member@example.test",
        orgId: "org-1",
      }),
    );
  });

  it("blocks members once an admin turns on only-admins-can-invite", async () => {
    defineAppConfig({ access: { memberInvitations: "org-setting" } });
    mockGetOrgSetting.mockResolvedValue({ onlyAdminsCanInvite: true });
    await expect(createInvitationHandler(single())).rejects.toMatchObject({
      statusCode: 403,
    });
    expect(mockExecute).not.toHaveBeenCalled();
  });

  it("fails loudly instead of defaulting open when the setting cannot be read", async () => {
    defineAppConfig({ access: { memberInvitations: "org-setting" } });
    mockGetOrgSetting.mockRejectedValue(new Error("settings unavailable"));
    await expect(createInvitationHandler(single())).rejects.toThrow(
      "settings unavailable",
    );
    expect(mockExecute).not.toHaveBeenCalled();
  });

  it("still lets admins invite when only-admins-can-invite is on", async () => {
    defineAppConfig({ access: { memberInvitations: "org-setting" } });
    mockGetOrgSetting.mockResolvedValue({ onlyAdminsCanInvite: true });
    mockGetOrgContext.mockResolvedValue({ ...memberContext, role: "admin" });
    await expect(createInvitationHandler(single())).resolves.toMatchObject({
      role: "member",
    });
  });

  it("refuses a caller with no membership role in the active org", async () => {
    defineAppConfig({ access: { memberInvitations: "members" } });
    mockGetOrgContext.mockResolvedValue({ ...memberContext, role: null });
    await expect(createInvitationHandler(single())).rejects.toMatchObject({
      statusCode: 403,
    });
    expect(mockExecute).not.toHaveBeenCalled();
  });

  it("refuses a caller with no active org", async () => {
    defineAppConfig({ access: { memberInvitations: "members" } });
    mockGetOrgContext.mockResolvedValue({ ...memberContext, orgId: null });
    await expect(createInvitationHandler(single())).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it("reads the policy of the caller's org, never another org's", async () => {
    defineAppConfig({ access: { memberInvitations: "org-setting" } });
    mockGetOrgSetting.mockImplementation(async (orgId: string) =>
      orgId === "org-foreign" ? null : { onlyAdminsCanInvite: true },
    );
    await expect(
      createInvitationHandler(single({ orgId: "org-foreign" })),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(mockGetOrgSetting).toHaveBeenCalledTimes(1);
    expect(mockGetOrgSetting.mock.calls[0][0]).toBe("org-1");
  });

  it("never lets a member invite an admin, even with member invitations on", async () => {
    defineAppConfig({ access: { memberInvitations: "members" } });
    await expect(
      createInvitationHandler(single({ role: "admin" })),
    ).rejects.toMatchObject({
      statusCode: 403,
      message: "Only the organization owner can invite admins",
    });
    expect(mockExecute).not.toHaveBeenCalled();
  });

  it("refuses a member's app-role grant on a single invite, however the app is named", async () => {
    defineAppConfig({ access: { memberInvitations: "members" } });
    for (const extra of [
      { appId: "notes", appRoles: ["admin"] },
      { appRoles: ["admin"] },
      { appId: "notes" },
    ]) {
      await expect(
        createInvitationHandler(single(extra)),
      ).rejects.toMatchObject({ statusCode: 403 });
    }
    expect(mockExecute).not.toHaveBeenCalled();
  });

  it("fails only a member's app-role entries in a batch and keeps plain ones", async () => {
    defineAppConfig({ access: { memberInvitations: "members" } });
    const result = await createInvitationHandler(
      makeEvent("/_agent-native/org/invitations", {
        invites: [
          { email: "plain@example.test" },
          { email: "boost@example.test", appId: "notes", appRoles: ["admin"] },
        ],
      }),
    );
    expect(result).toMatchObject({
      succeeded: [{ email: "plain@example.test", role: "member" }],
      failed: [{ email: "boost@example.test" }],
    });
    const inserts = mockExecute.mock.calls.filter(([q]) =>
      String(q?.sql).includes("INSERT INTO org_invitations"),
    );
    expect(inserts).toHaveLength(1);
    expect(inserts[0][0].args.at(-1)).toBeNull();
  });

  it("fails closed when the stored setting is present but not a boolean", async () => {
    defineAppConfig({ access: { memberInvitations: "org-setting" } });
    for (const bad of ["false", 0, null, {}]) {
      mockGetOrgSetting.mockResolvedValue({ onlyAdminsCanInvite: bad });
      await expect(createInvitationHandler(single())).rejects.toThrow();
    }
    expect(mockExecute).not.toHaveBeenCalled();
    mockGetOrgSetting.mockResolvedValue({});
    await expect(createInvitationHandler(single())).rejects.toThrow();
    expect(mockExecute).not.toHaveBeenCalled();
  });

  describe("deactivated invitees", () => {
    const isDeactivatedLookup = (sql: unknown) =>
      String(sql).includes("status = 'deactivated'") &&
      String(sql).includes("SELECT");
    const deleteCalls = () =>
      mockExecute.mock.calls.filter(
        ([q]) =>
          String(q?.sql).includes("DELETE FROM org_invitations") &&
          String(q?.sql).includes("'deactivated'"),
      );

    it("keeps a member from re-inviting someone an admin removed", async () => {
      defineAppConfig({ access: { memberInvitations: "members" } });
      mockExecute.mockImplementation(async (q: { sql?: string }) =>
        isDeactivatedLookup(q.sql)
          ? { rows: [{ 1: 1 }], rowsAffected: 0 }
          : { rows: [], rowsAffected: 1 },
      );
      await expect(createInvitationHandler(single())).rejects.toMatchObject({
        statusCode: 403,
      });
      expect(deleteCalls()).toHaveLength(0);
      expect(
        mockExecute.mock.calls.filter(([q]) =>
          String(q?.sql).includes("INSERT INTO org_invitations"),
        ),
      ).toHaveLength(0);
    });

    it("never emits a deactivation delete for a member's normal invitation", async () => {
      defineAppConfig({ access: { memberInvitations: "members" } });
      await createInvitationHandler(single());
      expect(deleteCalls()).toHaveLength(0);
    });

    it("lets an admin re-invite and lift the deactivation", async () => {
      defineAppConfig({ access: { memberInvitations: "members" } });
      mockGetOrgContext.mockResolvedValue({ ...memberContext, role: "admin" });
      mockExecute.mockImplementation(async (q: { sql?: string }) =>
        isDeactivatedLookup(q.sql)
          ? { rows: [{ 1: 1 }], rowsAffected: 0 }
          : { rows: [], rowsAffected: 1 },
      );
      await expect(createInvitationHandler(single())).resolves.toMatchObject({
        email: "new@example.test",
      });
      expect(deleteCalls()).toHaveLength(1);
    });
  });

  describe("delegated org-member identities", () => {
    const delegated = <T>(fn: () => Promise<T>) =>
      runWithRequestContext(
        {
          userEmail: "member@example.test",
          orgId: "org-1",
          a2aIdentityAssurance: "org-member",
        },
        fn,
      );

    it.each(["members", "org-setting"] as const)(
      "cannot invite under %s through a single request",
      async (mode) => {
        defineAppConfig({ access: { memberInvitations: mode } });
        await expect(
          delegated(() => createInvitationHandler(single())),
        ).rejects.toMatchObject({ statusCode: 403 });
        expect(mockExecute).not.toHaveBeenCalled();
      },
    );

    it("cannot invite through a batch request", async () => {
      defineAppConfig({ access: { memberInvitations: "members" } });
      const event = makeEvent("/_agent-native/org/invitations", {
        invites: [{ email: "a@example.test", role: "member" }],
      });
      await expect(
        delegated(() => createInvitationHandler(event)),
      ).rejects.toMatchObject({ statusCode: 403 });
      expect(mockExecute).not.toHaveBeenCalled();
    });
  });

  it("applies the same rules to each entry of a batch", async () => {
    defineAppConfig({ access: { memberInvitations: "members" } });
    const result = await createInvitationHandler(
      makeEvent("/_agent-native/org/invitations", {
        invites: [
          { email: "a@example.test", role: "member" },
          { email: "b@example.test", role: "admin" },
        ],
      }),
    );
    expect(result).toMatchObject({
      succeeded: [{ email: "a@example.test", role: "member" }],
      failed: [
        {
          email: "b@example.test",
          error: "Only the organization owner can invite admins",
        },
      ],
    });
  });

  it("refuses a whole batch from a member when the policy denies", async () => {
    defineAppConfig({ access: { memberInvitations: "org-setting" } });
    mockGetOrgSetting.mockResolvedValue({ onlyAdminsCanInvite: true });
    await expect(
      createInvitationHandler(
        makeEvent("/_agent-native/org/invitations", {
          invites: [{ email: "a@example.test" }],
        }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(mockExecute).not.toHaveBeenCalled();
  });

  describe("setOrgInvitationPolicyHandler", () => {
    const policyEvent = (body: unknown) =>
      makeEvent("/_agent-native/org/invitation-policy", body);

    it("lets an admin store the org's setting when the app opted in", async () => {
      defineAppConfig({ access: { memberInvitations: "org-setting" } });
      mockGetOrgContext.mockResolvedValue({ ...memberContext, role: "admin" });
      await expect(
        setOrgInvitationPolicyHandler(
          policyEvent({ onlyAdminsCanInvite: true }),
        ),
      ).resolves.toEqual({ onlyAdminsCanInvite: true });
      expect(mockPutOrgSetting).toHaveBeenCalledWith(
        "org-1",
        "only-admins-can-invite",
        { onlyAdminsCanInvite: true },
      );
    });

    it("refuses members", async () => {
      defineAppConfig({ access: { memberInvitations: "org-setting" } });
      await expect(
        setOrgInvitationPolicyHandler(
          policyEvent({ onlyAdminsCanInvite: false }),
        ),
      ).rejects.toMatchObject({ statusCode: 403 });
      expect(mockPutOrgSetting).not.toHaveBeenCalled();
    });

    it("refuses when the app did not opt into an admin-controlled setting", async () => {
      mockGetOrgContext.mockResolvedValue({ ...memberContext, role: "owner" });
      await expect(
        setOrgInvitationPolicyHandler(
          policyEvent({ onlyAdminsCanInvite: false }),
        ),
      ).rejects.toMatchObject({ statusCode: 409 });
      expect(mockPutOrgSetting).not.toHaveBeenCalled();
    });

    it("rejects a non-boolean value", async () => {
      defineAppConfig({ access: { memberInvitations: "org-setting" } });
      mockGetOrgContext.mockResolvedValue({ ...memberContext, role: "owner" });
      await expect(
        setOrgInvitationPolicyHandler(
          policyEvent({ onlyAdminsCanInvite: "no" }),
        ),
      ).rejects.toMatchObject({ statusCode: 400 });
    });
  });
});
