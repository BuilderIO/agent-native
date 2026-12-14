import {
  defineEventHandler,
  getRouterParam,
  getRequestURL,
  createError,
  type H3Event,
} from "h3";

function extractInvitationId(event: H3Event): string | undefined {
  const fromRouter = getRouterParam(event, "id");
  if (fromRouter) return fromRouter;
  const path = getRequestURL(event).pathname;
  // Inside the mounted org plugin the path is already stripped to its own tail
  // (`/<id>`, `/<id>/accept`); un-mounted callers see the whole path.
  const match =
    path.match(/^\/([^/]+)\/accept\/?$/) ??
    path.match(/\/org\/invitations\/([^/]+)\/accept\/?$/) ??
    path.match(/\/org\/invitations\/([^/]+)\/?$/) ??
    path.match(/^\/([^/]+)\/?$/);
  return match?.[1] ? decodeURIComponent(match[1]) : undefined;
}

function extractMemberEmail(event: H3Event): string | undefined {
  const fromRouter = getRouterParam(event, "email");
  if (fromRouter) return fromRouter;
  const path = getRequestURL(event).pathname;
  const match =
    path.match(/^\/([^/]+)\/role\/?$/) ??
    path.match(/^\/([^/]+)\/?$/) ??
    path.match(/\/org\/members\/([^/]+)(?:\/role)?\/?$/);
  return match?.[1] ? decodeURIComponent(match[1]) : undefined;
}
const nanoid = (): string =>
  globalThis.crypto?.randomUUID?.().replace(/-/g, "") ??
  Math.random().toString(36).slice(2) + Date.now().toString(36);
import { workspacePrivateOrigins } from "../a2a/workspace-private-origins.js";
import { warnAgent } from "../agent/action-warnings.js";
import { isFirstPartyApp } from "../app-config/app-identity.js";
import { getAppConfig } from "../app-config/index.js";
import { routeAuditAttribution } from "../audit/attribution.js";
import { recordOrgAdminAuditEvent } from "../audit/org-admin.js";
import { getDbExec } from "../db/client.js";
import { CORE_INVITE_EMAIL_ID } from "../email-catalog/system-emails.js";
import { renderTransactionalEmail } from "../email-catalog/templates.js";
import { ssrfSafeFetch } from "../extensions/url-safety.js";
import { evaluateFeatureFlagStrict } from "../feature-flags/store.js";
import { verifyFederatedWorkspaceIconOwner } from "../icon-assets/workspace-transport.js";
import { offboardMember } from "../identity/offboard.js";
import { normalizeAppBasePath } from "../server/app-base-path.js";
import {
  getAppProductionUrl,
  resolveAppRuntimeUrl,
} from "../server/app-url.js";
import {
  isTrustedSelfHostedRuntime,
  resolveVercelDeploymentProtectionHeaders,
} from "../server/credential-provider.js";
import {
  sendEmail,
  isEmailConfigured,
  type SendEmailResult,
} from "../server/email.js";
import { readBody } from "../server/h3-helpers.js";
import { effectiveOrgMemberRole } from "../server/personal-provider-key-policy.js";
import { getRequestContext } from "../server/request-context.js";
import { resolveDeploymentSignInMethods } from "../server/social-sign-in-providers.js";
import { getOrgSetting, putOrgSetting } from "../settings/org-settings.js";
import { isEmailDerivedName } from "../user-profile/shared.js";
import { getUserProfiles } from "../user-profile/store.js";
import { setActiveOrgId } from "./active-org.js";
import { applyInvitationAppRoles, getRegisteredAppRoles } from "./app-roles.js";
import { setRequiredAuthProvider } from "./auth-policy.js";
import { invalidateDomainMatchCache } from "./auto-join-domain.js";
import {
  bootstrapAdminOrganization,
  getOrgContext,
  createOrganization,
} from "./context.js";
import { CROSS_APP_ORG_FEDERATION_FLAG } from "./feature-flags.js";
import {
  FederatedIconConflictError,
  addFederatedOrganizationMember,
  updateFederatedOrganizationMemberRole,
  revokeFederatedOrganizationMember,
  syncOrganizationToIdentityHub,
} from "./federation.js";
import { isFreeEmailProvider } from "./free-email-providers.js";
import {
  canRoleInviteInOrg,
  ORG_INVITE_DENIED_MESSAGE,
  ORG_ONLY_ADMINS_CAN_INVITE_KEY,
  readOrgInvitationPolicyForDisplay,
} from "./invitation-policy.js";
import {
  canCreateOrganization,
  ORG_CREATION_REFUSED_MESSAGE,
} from "./org-creation.js";
import {
  canInviteOrgMembersUnderPolicy,
  canManageOrgA2ASecret,
  canManageOrgDomain,
} from "./permissions.js";
import {
  assertOwnedLocalWorkspaceIcon,
  requirePrivateWorkspaceIconId,
} from "./private-icon-handlers.js";
import { invalidateMemberOrgCaches } from "./request-org-cache.js";
import { isBootstrapAdmin } from "./signup-admission.js";
import {
  registerBackgroundWork,
  trackInviteAccepted,
} from "./track-invite-accepted.js";
import type {
  OrgDeactivatedMember,
  OrgRole,
  RequiredAuthProvider,
  WorkspaceAppDefaultVisibility,
} from "./types.js";
import {
  parseOrganizationIconJson,
  requireOrganizationIconValue,
  serializeOrganizationIcon,
} from "./visual-identity.js";
import { parseWorkspaceUrl } from "./workspace-url.js";

const WORKSPACE_APP_DEFAULT_VISIBILITY_KEY = "workspace-app-default-visibility";
const pendingFederatedOrgSyncs = new Map<string, Promise<void>>();

function isSameDeploymentWorkspaceAgent(agentUrl: string): boolean {
  const runtimeUrl = resolveAppRuntimeUrl();
  if (!runtimeUrl) return false;
  try {
    const agent = new URL(agentUrl);
    const runtime = new URL(runtimeUrl);
    return (
      (agent.protocol === "https:" || agent.protocol === "http:") &&
      agent.origin === runtime.origin
    );
  } catch {
    // coercion-ok: Invalid URLs cannot be trusted as secret-sync recipients.
    return false;
  }
}

function parseRequiredAuthProvider(value: unknown): RequiredAuthProvider {
  if (value === null || value === undefined) return null;
  if (value === "google") return "google";
  if (typeof value === "string" && value.startsWith("sso:") && value.slice(4))
    return value as `sso:${string}`;
  throw new Error(`Unsupported organization auth provider: ${String(value)}`);
}

async function syncFederatedOrgBestEffort(
  event: H3Event,
  input: {
    email: string;
    orgId: string | null;
    orgName: string | null;
    role: OrgRole | null;
    icon: ReturnType<typeof parseOrganizationIconJson>;
    iconRevision: number;
  },
): Promise<void> {
  if (!input.orgId || !input.orgName || !input.role) return;
  await syncOrganizationToIdentityHub(event, {
    id: input.orgId,
    name: input.orgName,
    role: input.role,
    email: input.email,
    icon: input.icon,
    iconRevision: input.iconRevision,
  }).catch((error) => {
    console.warn("[org] cross-app organization sync failed", error);
    warnAgent({
      severity: "advisory",
      code: "cross-app-organization-sync-failed",
      message:
        "Cross-app organization sync did not complete; local organization access remains unchanged.",
    });
  });
}

function scheduleFederatedOrgSync(
  event: H3Event,
  input: {
    email: string;
    orgId: string | null;
    orgName: string | null;
    role: OrgRole | null;
    icon: ReturnType<typeof parseOrganizationIconJson>;
    iconRevision: number;
  },
): void {
  if (!input.orgId || !input.orgName || !input.role) return;
  const key = `${input.orgId}:${input.email.toLowerCase()}`;
  if (pendingFederatedOrgSyncs.has(key)) return;
  const sync = syncFederatedOrgBestEffort(event, input).finally(() => {
    pendingFederatedOrgSyncs.delete(key);
  });
  pendingFederatedOrgSyncs.set(key, sync);
  registerBackgroundWork(event, sync);
}

function normalizeWorkspaceAppDefaultVisibility(
  value: unknown,
): WorkspaceAppDefaultVisibility {
  if (value === "private" || value === "org") return value;
  if (value == null) return "org";
  throw new Error(
    "Workspace app default visibility is invalid; refusing to widen access.",
  );
}

// Agent calls have no event, so they get the configured app URL. Do not fall
// back to the request context's `requestOrigin`: some paths fill it from an
// unchecked x-forwarded-host, which would put a caller-chosen host in the email.
function getInviteAppUrl(event?: H3Event): string {
  return getAppProductionUrl(event);
}

async function exec() {
  return getDbExec();
}

function requireAuthEmail(session: { email?: string } | null): string {
  const email = session?.email;
  if (!email) {
    throw createError({ statusCode: 401, message: "Authentication required" });
  }
  return email;
}

function requireVerifiedEmail(
  session: { email?: string; emailVerified?: boolean } | null,
): string {
  const email = requireAuthEmail(session);
  if (session?.emailVerified !== true) {
    throw createError({
      statusCode: 403,
      message: "Verify your email before joining an organization.",
    });
  }
  return email;
}

async function getSessionForEvent(event: H3Event) {
  const { getSession } = await import("../server/auth.js");
  return getSession(event);
}

export const getMyOrgHandler = defineEventHandler(async (event: H3Event) => {
  const ctx = await getOrgContext(event);
  const requestContext = getRequestContext();
  const delegatedOrgMember =
    requestContext?.a2aIdentityAssurance === "org-member";
  const emailVerified =
    !delegatedOrgMember &&
    (await getSessionForEvent(event))?.emailVerified === true;
  // Asks the app's policy under restricted creation; runs beside the reads below.
  const canCreateOrg = canCreateOrganization({
    email: ctx.email,
    emailVerified,
  });
  const delegatedEmail = requestContext?.userEmail?.trim().toLowerCase();
  const delegatedOrgId = delegatedOrgMember
    ? requestContext.orgId?.trim()
    : undefined;
  const scopedDelegatedOrgId =
    delegatedEmail &&
    delegatedEmail === ctx.email.trim().toLowerCase() &&
    delegatedOrgId &&
    ctx.orgId === delegatedOrgId
      ? delegatedOrgId
      : null;
  const visibleOrgId = delegatedOrgMember ? scopedDelegatedOrgId : ctx.orgId;
  const visibleOrgName = visibleOrgId ? ctx.orgName : null;
  const visibleRole = delegatedOrgMember
    ? visibleOrgId
      ? "member"
      : null
    : ctx.role;

  const e = await exec();
  const allOrgsRes = delegatedOrgMember
    ? scopedDelegatedOrgId
      ? await e.execute({
          sql: `SELECT m.org_id AS "orgId", m.role AS role, o.name AS "orgName",
                       o.icon_json AS "iconJson", o.icon_revision AS "iconRevision"
                FROM org_members m
                INNER JOIN organizations o ON m.org_id = o.id
                WHERE LOWER(m.email) = ? AND m.org_id = ?
                  AND m.federation_removal_pending_at IS NULL`,
          args: [ctx.email.toLowerCase(), scopedDelegatedOrgId],
        })
      : { rows: [] }
    : await e.execute({
        sql: `SELECT m.org_id AS "orgId", m.role AS role, o.name AS "orgName",
                     o.icon_json AS "iconJson", o.icon_revision AS "iconRevision"
              FROM org_members m
              INNER JOIN organizations o ON m.org_id = o.id
              WHERE LOWER(m.email) = ?
                AND m.federation_removal_pending_at IS NULL`,
        args: [ctx.email.toLowerCase()],
      });
  const orgs = allOrgsRes.rows.flatMap((r: any) => {
    const orgId = String(r.orgId ?? r.org_id);
    const role = delegatedOrgMember
      ? effectiveOrgMemberRole(r.role, orgId, ctx.email)
      : (String(r.role) as OrgRole);
    return role
      ? [
          {
            orgId,
            role,
            orgName: String(r.orgName ?? r.org_name),
            icon: parseOrganizationIconJson(r.iconJson ?? r.icon_json),
            iconRevision: Number(r.iconRevision ?? r.icon_revision ?? 0),
          },
        ]
      : [];
  });

  const pendingRemovalRes = delegatedOrgMember
    ? { rows: [] }
    : await e.execute({
        sql: `SELECT m.org_id AS "orgId", o.name AS "orgName"
              FROM org_members m
              INNER JOIN organizations o ON m.org_id = o.id
              WHERE LOWER(m.email) = ?
                AND m.federation_removal_pending_at IS NOT NULL`,
        args: [ctx.email.toLowerCase()],
      });
  const pendingRemovals = pendingRemovalRes.rows.map((r: any) => ({
    orgId: String(r.orgId ?? r.org_id),
    orgName: String(r.orgName ?? r.org_name),
  }));

  let domainMatches: Array<{ orgId: string; orgName: string }> = [];
  const domain = emailVerified
    ? ctx.email.split("@")[1]?.toLowerCase()
    : undefined;
  if (domain) {
    try {
      const dmRes = await e.execute({
        sql: `SELECT o.id, o.name
              FROM organizations o
              WHERE LOWER(o.allowed_domain) = ?
                AND NOT EXISTS (
                  SELECT 1
                  FROM org_members m
                  WHERE m.org_id = o.id
                    AND LOWER(m.email) = ?
                    AND m.federation_removal_pending_at IS NULL
                )`,
        args: [domain, ctx.email.toLowerCase()],
      });
      domainMatches = dmRes.rows.map((r: any) => ({
        orgId: String(r.id),
        orgName: String(r.name),
      }));
    } catch {
      // allowed_domain column may not exist yet if migration hasn't run
    }
  }

  let allowedDomain: string | null = null;
  let workspaceUrl: string | null = null;
  let requiredAuthProvider: RequiredAuthProvider = null;
  let a2aSecretSet = false;
  let a2aMemberDelegationEnabled = false;
  let icon = null;
  let iconRevision = 0;
  if (visibleOrgId) {
    const adRes = await e.execute({
      sql: `SELECT allowed_domain, a2a_secret, a2a_member_delegation_enabled,
                   workspace_url, required_auth_provider,
                   icon_json, icon_revision
            FROM organizations WHERE id = ? LIMIT 1`,
      args: [visibleOrgId],
    });
    if (adRes.rows[0]) {
      allowedDomain =
        String((adRes.rows[0] as any).allowed_domain ?? "") || null;
      workspaceUrl = String((adRes.rows[0] as any).workspace_url ?? "") || null;
      requiredAuthProvider = parseRequiredAuthProvider(
        (adRes.rows[0] as any).required_auth_provider ?? null,
      );
      a2aSecretSet = Boolean(
        String((adRes.rows[0] as any).a2a_secret ?? "").trim(),
      );
      a2aMemberDelegationEnabled =
        (adRes.rows[0] as any).a2a_member_delegation_enabled === true;
      icon = parseOrganizationIconJson((adRes.rows[0] as any).icon_json);
      iconRevision = Number((adRes.rows[0] as any).icon_revision ?? 0);
    }
  }

  const isOwnerOrAdmin = visibleRole === "owner" || visibleRole === "admin";
  let workspaceAppDefaultVisibility: WorkspaceAppDefaultVisibility = "org";
  if (visibleOrgId) {
    const setting = await getOrgSetting(
      visibleOrgId,
      WORKSPACE_APP_DEFAULT_VISIBILITY_KEY,
    );
    workspaceAppDefaultVisibility = normalizeWorkspaceAppDefaultVisibility(
      setting?.visibility,
    );
  }

  const invitationPolicy = visibleOrgId
    ? await readOrgInvitationPolicyForDisplay(visibleOrgId)
    : null;
  const canInviteMembers =
    !delegatedOrgMember &&
    invitationPolicy !== null &&
    canInviteOrgMembersUnderPolicy(visibleRole, invitationPolicy);

  const invitesRes = emailVerified
    ? await e.execute({
        sql: `SELECT i.id AS id, i.org_id AS "orgId", o.name AS "orgName", i.invited_by AS "invitedBy"
              FROM org_invitations i
              INNER JOIN organizations o ON i.org_id = o.id
              WHERE LOWER(i.email) = ? AND i.status = 'pending'`,
        args: [ctx.email.toLowerCase()],
      })
    : { rows: [] };
  const pendingInvitations = invitesRes.rows.map((r: any) => ({
    id: String(r.id),
    orgId: String(r.orgId ?? r.org_id),
    orgName: String(r.orgName ?? r.org_name),
    invitedBy: String(r.invitedBy ?? r.invited_by),
  }));

  if (!delegatedOrgMember) {
    scheduleFederatedOrgSync(event, { ...ctx, icon, iconRevision });
  }

  return {
    email: delegatedOrgMember ? (delegatedEmail ?? "") : ctx.email,
    orgId: visibleOrgId,
    orgName: visibleOrgName,
    role: visibleRole,
    icon,
    iconRevision,
    emailConfigured: await isEmailConfigured(),
    access: {
      signup: getAppConfig().access.signup,
      orgCreation: getAppConfig().access.orgCreation,
      canCreateOrg: await canCreateOrg,
      sso: { enabled: getAppConfig().access.sso.enabled },
      scim: { enabled: getAppConfig().access.scim.enabled },
    },
    orgs,
    pendingRemovals,
    pendingInvitations,
    domainMatches,
    allowedDomain,
    workspaceUrl,
    requiredAuthProvider,
    workspaceAppDefaultVisibility,
    canInviteMembers,
    memberInvitations: invitationPolicy ?? undefined,
    // Deployment configuration, so only the people who manage sign-in see it.
    signInMethods: isOwnerOrAdmin
      ? resolveDeploymentSignInMethods()
      : undefined,
    // Never serialize the A2A secret here. This route runs on every page load,
    // so the value would sit in JSON any script on the page can read, and it
    // signs the JWTs peers accept as first-party callers. Reveal is an explicit
    // owner GET on /_agent-native/org/a2a-secret.
    a2aSecretSet: canManageOrgA2ASecret(visibleRole) ? a2aSecretSet : undefined,
    a2aMemberDelegationEnabled:
      visibleRole === "owner" ? a2aMemberDelegationEnabled : undefined,
    soloDeploymentAdmin: delegatedOrgMember
      ? undefined
      : visibleOrgId
        ? undefined
        : isTrustedSelfHostedRuntime(),
  };
});

export const retryPendingFederatedRemovalHandler = defineEventHandler(
  async (event: H3Event) => {
    const session = await getSessionForEvent(event);
    const email = requireAuthEmail(session).trim().toLowerCase();
    const body = await readBody(event);
    const orgId = typeof body?.orgId === "string" ? body.orgId.trim() : "";
    const requestedTransferTo =
      typeof body?.transferTo === "string" ? body.transferTo.trim() : "";
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(orgId)) {
      throw createError({ statusCode: 400, message: "orgId is required" });
    }

    const e = await exec();
    const pending = await e.execute({
      sql: `SELECT m.role, o.name
            FROM org_members m
            INNER JOIN organizations o ON m.org_id = o.id
            WHERE m.org_id = ? AND LOWER(m.email) = ?
              AND m.federation_removal_pending_at IS NOT NULL
            LIMIT 1`,
      args: [orgId, email],
    });
    if (pending.rows.length === 0) {
      throw createError({
        statusCode: 404,
        message: "Pending organization removal not found",
      });
    }
    const role = String((pending.rows[0] as any).role) as OrgRole;
    if (role === "owner") {
      throw createError({
        statusCode: 409,
        message: "The organization owner cannot be removed",
      });
    }

    await completeSelfRemoval(event, {
      email,
      orgId,
      role,
      requestedTransferTo,
      reason: "completed pending organization removal",
    });
    return { success: true, orgId };
  },
);

async function findSelfRemovalSuccessor(
  e: Awaited<ReturnType<typeof exec>>,
  orgId: string,
  email: string,
): Promise<string> {
  const successor = await e.execute({
    sql: `SELECT email FROM org_members
          WHERE org_id = ? AND LOWER(email) <> ?
            AND federation_removal_pending_at IS NULL
            AND role IN ('owner', 'admin', 'member')
          ORDER BY CASE WHEN role = 'owner' THEN 0
                        WHEN role = 'admin' THEN 1 ELSE 2 END,
                   joined_at ASC, LOWER(email) ASC
          LIMIT 1`,
    args: [orgId, email],
  });
  return String(successor.rows[0]?.email ?? "").trim();
}

/**
 * Ends the caller's own membership, whose row is already marked
 * `federation_removal_pending_at`, and moves only the caller's active org.
 */
async function completeSelfRemoval(
  event: H3Event,
  input: {
    email: string;
    orgId: string;
    role: OrgRole;
    requestedTransferTo: string;
    reason: string;
  },
): Promise<string | null> {
  const { email, orgId, role, requestedTransferTo } = input;
  const e = await exec();
  const transferTo =
    requestedTransferTo || (await findSelfRemovalSuccessor(e, orgId, email));
  if (!transferTo) {
    throw createError({
      statusCode: 409,
      message: "An active organization member is required as a successor",
    });
  }

  try {
    await revokeFederatedOrganizationMember(event, {
      orgId,
      actorEmail: email,
      actorRole: role,
      memberEmail: email,
    });
  } catch (error) {
    console.error("[org] leave: identity authority revoke failed", error);
    throw createError({
      statusCode: 503,
      message:
        "Could not confirm removal with the identity authority; local cleanup remains pending.",
    });
  }

  try {
    await offboardMember(e, email, {
      transferTo,
      orgId,
      actorEmail: email,
    });
  } catch (error) {
    console.error("[org] leave: local offboard cleanup failed", error);
    throw createError({
      statusCode: 503,
      message: "Identity removal succeeded but local cleanup is pending.",
    });
  } finally {
    // Also on failure: a commit whose reply is lost has already removed the
    // membership rows, and cached memberships would keep granting access.
    invalidateMemberOrgCaches();
  }

  const nextOrg = await e.execute({
    sql: `SELECT org_id AS "orgId" FROM org_members
          WHERE LOWER(email) = ?
            AND federation_removal_pending_at IS NULL
          ORDER BY joined_at ASC, org_id ASC
          LIMIT 1`,
    args: [email],
  });
  const nextOrgRow: { orgId?: string; org_id?: string } | undefined =
    nextOrg.rows[0];
  const nextOrgId = nextOrgRow
    ? String(nextOrgRow.orgId ?? nextOrgRow.org_id)
    : null;
  await setActiveOrgId(email, nextOrgId, input.reason, event);
  return nextOrgId;
}

export const leaveOrgHandler = defineEventHandler(async (event: H3Event) => {
  const ctx = await getOrgContext(event);
  if (!ctx.orgId) {
    throw createError({ statusCode: 400, message: "No active organization" });
  }
  const email = ctx.email.trim().toLowerCase();
  const e = await exec();
  const membership = await e.execute({
    sql: `SELECT role FROM org_members
          WHERE org_id = ? AND LOWER(email) = ?
            AND federation_removal_pending_at IS NULL
          LIMIT 1`,
    args: [ctx.orgId, email],
  });
  const role: OrgRole | undefined = membership.rows[0]?.role;
  if (!role) {
    throw createError({ statusCode: 404, message: "Membership not found" });
  }
  if (role === "owner") {
    throw createError({
      statusCode: 403,
      message: "The organization owner cannot leave it",
    });
  }
  const otherMembership = await e.execute({
    sql: `SELECT 1 FROM org_members
          WHERE LOWER(email) = ? AND org_id <> ?
            AND federation_removal_pending_at IS NULL
          LIMIT 1`,
    args: [email, ctx.orgId],
  });
  if (otherMembership.rows.length === 0) {
    throw createError({
      statusCode: 409,
      message: "You can't leave your only organization",
    });
  }

  // Resolved before the row is marked pending: a 409 afterwards would leave
  // the caller locked out of an org they never left.
  const successor = await findSelfRemovalSuccessor(e, ctx.orgId, email);
  if (!successor) {
    throw createError({
      statusCode: 409,
      message: "An active organization member is required as a successor",
    });
  }
  await e.execute({
    sql: `UPDATE org_members SET federation_removal_pending_at = ?
          WHERE org_id = ? AND LOWER(email) = ?
            AND federation_removal_pending_at IS NULL`,
    args: [Date.now(), ctx.orgId, email],
  });
  const nextOrgId = await completeSelfRemoval(event, {
    email,
    orgId: ctx.orgId,
    role,
    requestedTransferTo: successor,
    reason: "left organization",
  });
  return { success: true, orgId: ctx.orgId, nextOrgId };
});

export const setWorkspaceAppDefaultVisibilityHandler = defineEventHandler(
  async (event: H3Event) => {
    const ctx = await getOrgContext(event);
    if (ctx.role !== "owner" && ctx.role !== "admin") {
      throw createError({
        statusCode: 403,
        message: "Only organization admins can change app defaults.",
      });
    }
    if (!ctx.orgId) {
      throw createError({
        statusCode: 400,
        message: "Join an organization before changing app defaults.",
      });
    }
    const body = await readBody(event);
    if (body?.visibility !== "private" && body?.visibility !== "org") {
      throw createError({
        statusCode: 400,
        message: "visibility must be either private or org.",
      });
    }
    const visibility: WorkspaceAppDefaultVisibility = body.visibility;
    await putOrgSetting(ctx.orgId, WORKSPACE_APP_DEFAULT_VISIBILITY_KEY, {
      visibility,
    });
    return { visibility };
  },
);

export const setOrgInvitationPolicyHandler = defineEventHandler(
  async (event: H3Event) => {
    const ctx = await getOrgContext(event);
    if (ctx.role !== "owner" && ctx.role !== "admin") {
      throw createError({
        statusCode: 403,
        message: "Only organization admins can change who may invite.",
      });
    }
    if (!ctx.orgId) {
      throw createError({
        statusCode: 400,
        message: "Join an organization before changing who may invite.",
      });
    }
    if (getAppConfig().access.memberInvitations !== "org-setting") {
      throw createError({
        statusCode: 409,
        message:
          "This app does not have an admin-controlled invitation setting.",
      });
    }
    const body = await readBody(event);
    if (typeof body?.onlyAdminsCanInvite !== "boolean") {
      throw createError({
        statusCode: 400,
        message: "onlyAdminsCanInvite must be a boolean.",
      });
    }
    const onlyAdminsCanInvite: boolean = body.onlyAdminsCanInvite;
    await putOrgSetting(ctx.orgId, ORG_ONLY_ADMINS_CAN_INVITE_KEY, {
      onlyAdminsCanInvite,
    });
    await recordOrgAdminAuditEvent({
      action: "set-organization-invitation-policy",
      targetType: "org-invitation-policy",
      targetId: ctx.orgId,
      summary: onlyAdminsCanInvite
        ? "Restricted invitations to owners and admins"
        : "Allowed members to invite",
      userEmail: ctx.email,
      orgId: ctx.orgId,
      args: { onlyAdminsCanInvite },
      attribution: routeAuditAttribution(event),
    });
    return { onlyAdminsCanInvite };
  },
);

export const createOrgHandler = defineEventHandler(async (event: H3Event) => {
  const session = await getSessionForEvent(event);
  const email = requireAuthEmail(session);
  const emailVerified = session?.emailVerified === true;
  const access = getAppConfig().access;

  if (access.orgCreation === "closed") {
    const orgs = await getDbExec().execute({
      sql: "SELECT id FROM organizations LIMIT 1",
      args: [],
    });
    if (orgs.rows.length > 0) {
      const bootstrapped =
        emailVerified &&
        isBootstrapAdmin(email) &&
        (await bootstrapAdminOrganization(email, event));
      if (!bootstrapped) {
        throw createError({
          statusCode: 403,
          message:
            "Organization creation is disabled. Ask an administrator for access.",
        });
      }
      return { success: true };
    }

    if (isBootstrapAdmin(email)) {
      if (!emailVerified) {
        throw createError({
          statusCode: 403,
          message: "Verify your email before bootstrapping this workspace.",
        });
      }
      if (!(await bootstrapAdminOrganization(email, event))) {
        throw createError({
          statusCode: 403,
          message:
            "Organization creation is disabled. Ask an administrator for access.",
        });
      }
      return { success: true };
    }

    throw createError({
      statusCode: 403,
      message:
        "Organization creation is disabled. Configure AUTH_BOOTSTRAP_ADMINS so a workspace administrator can create the first organization.",
    });
  }
  if (!(await canCreateOrganization({ email, emailVerified }))) {
    throw createError({
      statusCode: 403,
      message: ORG_CREATION_REFUSED_MESSAGE,
    });
  }

  const body = await readBody(event);
  const name = body?.name?.trim();
  if (!name) {
    throw createError({
      statusCode: 400,
      message: "Organization name is required",
    });
  }

  const {
    id,
    name: createdName,
    role,
  } = await createOrganization(name, email, "owner", { event });
  await syncFederatedOrgBestEffort(event, {
    email,
    orgId: id,
    orgName: createdName,
    role,
    icon: null,
    iconRevision: 0,
  });
  return { id, name: createdName, role };
});

export const listMembersHandler = defineEventHandler(async (event: H3Event) => {
  const ctx = await getOrgContext(event);
  if (!ctx.orgId) {
    return { members: [], totalCount: 0, hasMore: false, nextOffset: null };
  }

  const url = getRequestURL(event);
  const search = (
    url.searchParams.get("search") ??
    url.searchParams.get("q") ??
    ""
  )
    .trim()
    .toLowerCase();
  const hasLimit = url.searchParams.has("limit");
  const hasOffset = url.searchParams.has("offset");
  const shouldPaginate = hasLimit || hasOffset || search.length > 0;
  const limit = shouldPaginate
    ? clampInteger(url.searchParams.get("limit"), 25, 1, 100)
    : null;
  const offset = shouldPaginate
    ? clampInteger(url.searchParams.get("offset"), 0, 0, 100_000)
    : 0;

  const e = await exec();
  const baseSql = `SELECT email, role, joined_at AS "joinedAt" FROM org_members
                   WHERE org_id = ? AND federation_removal_pending_at IS NULL`;
  let pageRows: any[];
  let profiles: Awaited<ReturnType<typeof getUserProfiles>>;
  let totalCount: number;
  let hasMore = false;

  if (search) {
    const searchPattern = `%${escapeLike(search)}%`;
    const pageLimit = limit ?? 25;
    const { rows } = await e.execute({
      sql: `SELECT m.email, m.role, m.joined_at AS "joinedAt",
                   COUNT(*) OVER() AS "totalCount"
            FROM org_members m
            LEFT JOIN "user" u ON LOWER(u.email) = LOWER(m.email)
            WHERE m.org_id = ? AND m.federation_removal_pending_at IS NULL
              AND (LOWER(m.email) LIKE ? ESCAPE '!'
                   OR LOWER(COALESCE(u.name, '')) LIKE ? ESCAPE '!')
            ORDER BY LOWER(m.email) ASC
            LIMIT ? OFFSET ?`,
      args: [ctx.orgId, searchPattern, searchPattern, pageLimit + 1, offset],
    });
    pageRows = rows.slice(0, pageLimit);
    totalCount = Number((rows[0] as any)?.totalCount ?? 0);
    hasMore = rows.length > pageLimit;
    profiles = await getUserProfiles(pageRows.map((r: any) => String(r.email)));
  } else {
    const args: unknown[] = [ctx.orgId];
    let sql = `${baseSql} ORDER BY LOWER(email) ASC`;
    if (limit !== null) {
      sql += ` LIMIT ? OFFSET ?`;
      args.push(limit + 1, offset);
    }

    const totalCountResult =
      limit === null
        ? undefined
        : await e.execute({
            sql: `SELECT COUNT(*) AS "totalCount" FROM org_members
                  WHERE org_id = ? AND federation_removal_pending_at IS NULL`,
            args: [ctx.orgId],
          });
    const { rows } = await e.execute({ sql, args });
    pageRows = limit !== null ? rows.slice(0, limit) : rows;
    hasMore = limit !== null && rows.length > limit;
    totalCount =
      totalCountResult === undefined
        ? pageRows.length
        : Number((totalCountResult.rows[0] as any)?.totalCount);
    profiles = await getUserProfiles(pageRows.map((r: any) => String(r.email)));
  }

  if (!Number.isSafeInteger(totalCount) || totalCount < 0) {
    throw new Error("Organization member count was not returned");
  }
  const members = pageRows.map((r: any) => ({
    email: String(r.email),
    role: String(r.role) as OrgRole,
    joinedAt: Number(r.joinedAt ?? r.joined_at),
  }));
  const membersWithProfiles = members.map((member) => {
    const profile = profiles.get(member.email.toLowerCase());
    const name = profile?.name;
    return {
      ...member,
      ...(name && !isEmailDerivedName(name, member.email) ? { name } : {}),
      image: profile?.image ?? null,
    };
  });
  // When each member was last active, from the usage ledger the app already
  // writes. The members list is the one place a workspace admin looks this up,
  // and it used to show name/email/role only.
  const lastActive = await memberLastActive(
    ctx.orgId,
    membersWithProfiles.map((member) => member.email),
  );
  return {
    members: membersWithProfiles.map((member) => ({
      ...member,
      lastActiveAt: lastActive.get(member.email.toLowerCase()) ?? null,
    })),
    totalCount,
    hasMore,
    nextOffset: hasMore ? offset + membersWithProfiles.length : null,
  };
});

/**
 * Email → last usage timestamp for the given members, in one query.
 *
 * The usage ledger is created on first write, so a workspace that has not run
 * anything yet answers with no rows at all: that is "never active", not an
 * error, and it must not make the members list fail.
 */
async function memberLastActive(
  orgId: string,
  emails: readonly string[],
): Promise<Map<string, number>> {
  const wanted = [...new Set(emails.map((email) => email.trim().toLowerCase()))]
    .filter(Boolean)
    .slice(0, 500);
  if (wanted.length === 0) return new Map();
  try {
    const e = await exec();
    // raw-sql-ok: interpolates only a generated ? placeholder list; emails are bound
    const { rows } = await e.execute({
      sql: `SELECT LOWER(owner_email) AS email, MAX(created_at) AS lastActiveAt
            FROM token_usage
            WHERE org_id = ? AND LOWER(owner_email) IN (${wanted.map(() => "?").join(", ")})
            GROUP BY LOWER(owner_email)`,
      args: [orgId, ...wanted],
    });
    const result = new Map<string, number>();
    for (const row of rows as Record<string, unknown>[]) {
      const email = String(row.email ?? "").toLowerCase();
      const at = Number(row.lastActiveAt ?? row.last_active_at);
      if (email && Number.isFinite(at) && at > 0) result.set(email, at);
    }
    // The token ledger only sees members who used the agent. A workspace whose
    // people use the app itself still has sign-in activity, and the reference
    // states when each member was last active regardless, so fall back to the
    // last time their session was touched.
    const missing = wanted.filter((email) => !result.has(email));
    if (missing.length > 0) {
      await fillFromSessions(missing, result);
    }
    return result;
  } catch {
    return new Map();
  }
}

/**
 * Last session activity per member, as epoch ms, for members the token ledger
 * has never seen. Split out so the merge rule is testable without a database.
 */
export function mergeLastActive(
  target: Map<string, number>,
  rows: readonly unknown[],
): Map<string, number> {
  for (const row of rows as Record<string, unknown>[]) {
    const email = String(row.email ?? "").toLowerCase();
    const at = Number(row.lastActiveAt ?? row.last_active_at);
    if (!email || !Number.isFinite(at) || at <= 0) continue;
    const current = target.get(email);
    target.set(email, current === undefined ? at : Math.max(current, at));
  }
  return target;
}

async function fillFromSessions(
  missing: readonly string[],
  result: Map<string, number>,
): Promise<void> {
  // Two auth layouts exist across deployments: the current session table with a
  // user_id join, and the older token/email table. Neither is guaranteed, so
  // each is tried on its own and a failure just leaves that source silent.
  const marks = missing.map(() => "?").join(", ");
  // raw-sql-ok: interpolates only a generated ? placeholder list; emails are bound
  const queries: { sql: string; args: unknown[] }[] = [
    {
      sql: `SELECT LOWER(u.email) AS email,
                   MAX(EXTRACT(EPOCH FROM s.updated_at) * 1000) AS lastActiveAt
            FROM session s
            JOIN "user" u ON u.id = s.user_id
            WHERE LOWER(u.email) IN (${marks})
            GROUP BY LOWER(u.email)`,
      args: [...missing],
    },
    {
      sql: `SELECT LOWER("email") AS email, MAX(created_at) AS lastActiveAt
            FROM sessions
            WHERE LOWER("email") IN (${marks})
            GROUP BY LOWER("email")`,
      args: [...missing],
    },
    // A per-app schema can hide the shared auth tables from an unqualified name.
    {
      sql: `SELECT LOWER(u.email) AS email,
                   MAX(EXTRACT(EPOCH FROM s.updated_at) * 1000) AS lastActiveAt
            FROM public.session s
            JOIN public."user" u ON u.id = s.user_id
            WHERE LOWER(u.email) IN (${marks})
            GROUP BY LOWER(u.email)`,
      args: [...missing],
    },
  ];
  for (const query of queries) {
    try {
      const e = await exec();
      const { rows } = await e.execute(query);
      mergeLastActive(result, rows as unknown[]);
      // coercion-ok: probing optional auth table layouts; a missing table is no source
    } catch {
      // A deployment without this auth table simply has no source here.
    }
  }
}

function clampInteger(
  input: string | null,
  fallback: number,
  min: number,
  max: number,
): number {
  const value = input === null ? fallback : Number.parseInt(input, 10);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function escapeLike(value: string): string {
  return value.replace(/[!%_]/g, (match) => `!${match}`);
}

function normalizeInviteRole(input: unknown): "member" | "admin" {
  return input === "admin" ? "admin" : "member";
}

function assertCanInviteRole(
  inviterRole: OrgRole | null,
  role: "member" | "admin",
  appAccess: { appId?: unknown; appRoles?: unknown } = {},
): void {
  if (role === "admin" && inviterRole !== "owner") {
    throw createError({
      statusCode: 403,
      message: "Only the organization owner can invite admins",
    });
  }
  if (
    inviterRole !== "owner" &&
    inviterRole !== "admin" &&
    (appAccess.appId !== undefined || appAccess.appRoles !== undefined)
  ) {
    throw createError({
      statusCode: 403,
      message: "Only owners and admins can assign app roles on an invitation",
    });
  }
}

export interface SingleInviteResult {
  id: string;
  email: string;
  role: "member" | "admin";
  status: "pending";
  emailSent: boolean;
  emailError?: string;
}

export interface SingleInviteFailure {
  email: string;
  error: string;
}

export async function inviteOne(
  ctx: {
    orgId: string;
    orgName: string | null;
    email: string;
    role: OrgRole | null | undefined;
  },
  rawEmail: string,
  role: "member" | "admin",
  event?: H3Event,
  appId?: string,
  appRoles?: string[],
): Promise<SingleInviteResult> {
  const email = rawEmail.trim().toLowerCase();
  if (!email) {
    throw createError({ statusCode: 400, message: "Email is required" });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw createError({
      statusCode: 400,
      message: `Invalid email: ${rawEmail}`,
    });
  }

  const e = await exec();

  const existingMember = await e.execute({
    sql: `SELECT 1 FROM org_members WHERE org_id = ? AND LOWER(email) = ? LIMIT 1`,
    args: [ctx.orgId, email],
  });
  if (existingMember.rows.length > 0) {
    throw createError({
      statusCode: 409,
      message: `${email} is already a member`,
    });
  }

  const existingInvite = await e.execute({
    sql: `SELECT 1 FROM org_invitations WHERE org_id = ? AND LOWER(email) = ? AND status = 'pending' LIMIT 1`,
    args: [ctx.orgId, email],
  });
  if (existingInvite.rows.length > 0) {
    throw createError({
      statusCode: 409,
      message: `An invitation is already pending for ${email}`,
    });
  }

  const id = nanoid();
  let appRolesJson: string | null = null;
  if (appId !== undefined || appRoles !== undefined) {
    const descriptor = appId ? getRegisteredAppRoles(appId) : undefined;
    if (
      !descriptor ||
      !Array.isArray(appRoles) ||
      appRoles.some((item) => !descriptor.roles.includes(item))
    ) {
      throw createError({
        statusCode: 400,
        message:
          "Invitation app roles must use a registered app and declared roles",
      });
    }
    appRolesJson = JSON.stringify({
      [descriptor.appId]: [...new Set(appRoles)],
    });
  }
  // An explicit admin invitation lifts a prior deactivation. Both writes commit together: a
  // failed insert must leave the member excluded from domain auto-join, and a failed delete
  // must not leave a pending invitation behind that makes a retry look like a duplicate.
  const writeInvitation = async (tx: typeof e) => {
    if (ctx.role !== "owner" && ctx.role !== "admin") {
      const removed = await tx.execute({
        sql: `SELECT 1 FROM org_invitations WHERE org_id = ? AND LOWER(email) = ? AND status = 'deactivated' LIMIT 1`,
        args: [ctx.orgId, email],
      });
      if (removed.rows.length > 0) {
        throw createError({
          statusCode: 403,
          message: "Only owners and admins can re-invite a removed member",
        });
      }
    }
    await tx.execute({
      sql: `INSERT INTO org_invitations (id, org_id, email, invited_by, created_at, status, role, app_roles_json) VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`,
      args: [id, ctx.orgId, email, ctx.email, Date.now(), role, appRolesJson],
    });
    if (ctx.role === "owner" || ctx.role === "admin") {
      await tx.execute({
        sql: `DELETE FROM org_invitations
              WHERE org_id = ? AND LOWER(email) = ? AND status = 'deactivated'`,
        args: [ctx.orgId, email],
      });
    }
  };
  if (e.transaction) await e.transaction(writeInvitation);
  else await writeInvitation(e);

  try {
    const inviteSentPromise = import("../tracking/registry.js")
      .then(async ({ track, flushTracking }) => {
        const app = getAppConfig().app.slug ?? "unknown";
        track(
          "invite_sent",
          { app, template: app, org_id: ctx.orgId, role },
          { userId: ctx.email },
        );
        await flushTracking();
      })
      .catch(() => {});
    // coercion-ok: telemetry must never block or fail an invite.
    registerBackgroundWork(event, inviteSentPromise);
  } catch (error) {
    console.warn("[org] Could not emit invite_sent telemetry", error);
  }

  let emailSent = false;
  let emailError: string | undefined;
  if (!(await isEmailConfigured())) {
    emailError = "Email delivery is not configured";
  } else {
    try {
      const delivery = await sendOrgInvitationEmail(
        { orgId: ctx.orgId, orgName: ctx.orgName, inviter: ctx.email, email },
        event,
      );
      emailSent = delivery.status === "sent";
      if (!emailSent) emailError = "The invitation email was not delivered";
    } catch (err) {
      emailError = err instanceof Error ? err.message : String(err);
      console.error("[org/invitations] failed to send invite email", err);
    }
  }

  return { id, email, role, status: "pending", emailSent, emailError };
}

/** Sends the framework invitation email for an invite; throws when the send fails, and returns the transport result so callers can tell a suppressed send from a delivered one. */
export async function sendOrgInvitationEmail(
  invite: {
    orgId: string;
    orgName: string | null;
    inviter: string;
    email: string;
  },
  event?: H3Event,
): Promise<SendEmailResult> {
  const { subject, html, text } = await renderTransactionalEmail(
    CORE_INVITE_EMAIL_ID,
    {
      invitee: invite.email,
      orgName: invite.orgName || "your team",
      acceptUrl: getInviteAppUrl(event),
      inviter: invite.inviter,
    },
  );
  return sendEmail({
    to: invite.email,
    subject,
    html,
    text,
    templateId: CORE_INVITE_EMAIL_ID,
    orgId: invite.orgId,
    authCritical: true,
  });
}

export const createInvitationHandler = defineEventHandler(
  async (event: H3Event) => {
    const ctx = await getOrgContext(event);
    if (!ctx.orgId) {
      throw createError({
        statusCode: 400,
        message: "You must belong to an organization to invite members",
      });
    }
    if (!(await canRoleInviteInOrg(ctx.orgId, ctx.role))) {
      throw createError({
        statusCode: 403,
        message: ORG_INVITE_DENIED_MESSAGE,
      });
    }

    const body = await readBody(event);

    const invitesInput: Array<{
      email: string;
      role?: string;
      appId?: string;
      appRoles?: string[];
    }> | null = Array.isArray(body?.invites)
      ? body.invites.map((inv: any) => ({
          email: String(inv?.email ?? ""),
          role: inv?.role,
          appId: inv?.appId,
          appRoles: inv?.appRoles,
        }))
      : null;

    if (invitesInput) {
      const succeeded: SingleInviteResult[] = [];
      const failed: SingleInviteFailure[] = [];
      const seen = new Set<string>();

      for (const inv of invitesInput) {
        const lower = inv.email.trim().toLowerCase();
        if (!lower) continue;
        if (seen.has(lower)) continue;
        seen.add(lower);

        try {
          const role = normalizeInviteRole(inv.role);
          assertCanInviteRole(ctx.role, role, inv);
          const result = await inviteOne(
            {
              orgId: ctx.orgId,
              orgName: ctx.orgName,
              email: ctx.email,
              role: ctx.role,
            },
            inv.email,
            role,
            event,
            inv.appId,
            inv.appRoles,
          );
          succeeded.push(result);
          await auditInvitation(event, ctx, result);
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          failed.push({ email: lower, error: message });
        }
      }

      return {
        succeeded,
        failed,
        total: succeeded.length + failed.length,
      };
    }

    const role = normalizeInviteRole(body?.role);
    assertCanInviteRole(ctx.role, role, {
      appId: body?.appId,
      appRoles: body?.appRoles,
    });
    const result = await inviteOne(
      {
        orgId: ctx.orgId,
        orgName: ctx.orgName,
        email: ctx.email,
        role: ctx.role,
      },
      body?.email ?? "",
      role,
      event,
      body?.appId,
      body?.appRoles,
    );
    await auditInvitation(event, ctx, result);
    return result;
  },
);

function auditInvitation(
  event: H3Event,
  ctx: { orgId: string | null; email: string },
  invite: SingleInviteResult,
): Promise<void> {
  return recordOrgAdminAuditEvent({
    action: "invite-organization-member",
    targetType: "org-invitation",
    targetId: invite.email,
    summary: `Invited ${invite.email} as ${invite.role}`,
    userEmail: ctx.email,
    orgId: ctx.orgId,
    args: { email: invite.email, role: invite.role },
    attribution: routeAuditAttribution(event),
  });
}

export const listInvitationsHandler = defineEventHandler(
  async (event: H3Event) => {
    const ctx = await getOrgContext(event);
    if (!ctx.orgId || (ctx.role !== "owner" && ctx.role !== "admin")) {
      return { invitations: [] };
    }

    const e = await exec();
    const { rows } = await e.execute({
      sql: `SELECT id, email, invited_by AS "invitedBy", created_at AS "createdAt", status, role, app_roles_json AS "appRolesJson"
            FROM org_invitations
            WHERE org_id = ? AND status = 'pending'`,
      args: [ctx.orgId],
    });
    const invitations = rows.map((r: any) => ({
      id: String(r.id),
      email: String(r.email),
      invitedBy: String(r.invitedBy ?? r.invited_by),
      createdAt: Number(r.createdAt ?? r.created_at),
      status: String(r.status),
      role:
        (String(r.role ?? "member") as OrgRole) === "admin"
          ? "admin"
          : "member",
      appRoles: r.appRolesJson ? JSON.parse(String(r.appRolesJson)) : {},
    }));
    return { invitations };
  },
);

export async function cancelOrgInvitation(
  ctx: { orgId: string | null; role: OrgRole | null },
  invitationId: string | undefined,
): Promise<{ id: string; status: "canceled" }> {
  if (!ctx.orgId) {
    throw createError({
      statusCode: 400,
      message: "You must belong to an organization to cancel an invitation",
    });
  }
  if (ctx.role !== "owner" && ctx.role !== "admin") {
    throw createError({
      statusCode: 403,
      message: "Only owners and admins can cancel invitations",
    });
  }
  if (!invitationId) {
    throw createError({
      statusCode: 400,
      message: "Invitation ID required",
    });
  }

  const e = await exec();
  const result = await e.execute({
    sql: `UPDATE org_invitations SET status = 'canceled'
          WHERE id = ? AND org_id = ? AND status = 'pending'`,
    args: [invitationId, ctx.orgId],
  });
  if (Number(result.rowsAffected) === 0) {
    throw createError({
      statusCode: 404,
      message: "No pending invitation with that id",
    });
  }
  return { id: invitationId, status: "canceled" };
}

/**
 * Cancel a pending invitation. An invite that cannot be withdrawn leaves a person in
 * the roster who was never asked twice, and there was no way back from a typo.
 */
export const cancelInvitationHandler = defineEventHandler(
  async (event: H3Event) =>
    cancelOrgInvitation(await getOrgContext(event), extractInvitationId(event)),
);

export const acceptInvitationHandler = defineEventHandler(
  async (event: H3Event) => {
    const session = await getSessionForEvent(event);
    const email = requireVerifiedEmail(session);

    const invitationId = extractInvitationId(event);
    if (!invitationId) {
      throw createError({
        statusCode: 400,
        message: "Invitation ID required",
      });
    }

    const e = await exec();

    const invRes = await e.execute({
      sql: `SELECT id, org_id AS "orgId", role, invited_by AS "invitedBy", app_roles_json AS "appRolesJson" FROM org_invitations
            WHERE id = ? AND LOWER(email) = ? AND status = 'pending' LIMIT 1`,
      args: [invitationId, email.toLowerCase()],
    });
    if (invRes.rows.length === 0) {
      throw createError({
        statusCode: 404,
        message: "Invitation not found or already used",
      });
    }
    const inv = invRes.rows[0] as any;
    const invOrgId = String(inv.orgId ?? inv.org_id);
    const inviteRole: OrgRole = inv.role === "admin" ? "admin" : "member";

    const existingMembership = await e.execute({
      sql: `SELECT role, federation_removal_pending_at FROM org_members
            WHERE org_id = ? AND LOWER(email) = ? LIMIT 1`,
      args: [invOrgId, email.toLowerCase()],
    });

    const removalMarker = await e.execute({
      sql: `SELECT 1 FROM org_invitations WHERE org_id = ? AND LOWER(email) = ? AND status = 'deactivated' LIMIT 1`,
      args: [invOrgId, email.toLowerCase()],
    });
    if (removalMarker.rows.length > 0) {
      throw createError({
        statusCode: 403,
        message: "An admin removed this address; ask an admin to re-invite it.",
      });
    }

    if ((existingMembership.rows[0] as any)?.federation_removal_pending_at) {
      throw createError({
        statusCode: 503,
        message: "This membership is pending identity-authority cleanup.",
      });
    }

    const orgRes = await e.execute({
      sql: `SELECT name, identity_authority, identity_id
            FROM organizations WHERE id = ? LIMIT 1`,
      args: [invOrgId],
    });
    const organization = orgRes.rows[0] as any;
    const orgName = String(organization?.name ?? "");
    const linked =
      String(organization?.identity_authority ?? "").trim() ||
      String(organization?.identity_id ?? "").trim();

    if (existingMembership.rows.length > 0) {
      await applyInvitationAppRoles({
        appRolesJson: inv.appRolesJson ? String(inv.appRolesJson) : null,
        orgId: invOrgId,
        email,
        updatedBy: String(inv.invitedBy ?? inv.invited_by),
      });
      const updated = await e.execute({
        sql: `UPDATE org_invitations SET status = 'accepted' WHERE id = ? AND status = 'pending'`,
        args: [invitationId],
      });
      if (Number(updated.rowsAffected ?? 0) === 1) {
        trackInviteAccepted({
          email,
          orgId: invOrgId,
          role: inv.role == null ? null : String(inv.role),
          invitedBy: String(inv.invitedBy ?? inv.invited_by ?? ""),
          federated: Boolean(linked),
          event,
        });
      } else {
        const removedMeanwhile = await e.execute({
          sql: `SELECT 1 FROM org_invitations WHERE org_id = ? AND LOWER(email) = ? AND status = 'deactivated' LIMIT 1`,
          args: [invOrgId, email.toLowerCase()],
        });
        if (removedMeanwhile.rows.length > 0) {
          throw createError({
            statusCode: 403,
            message:
              "An admin removed this address; ask an admin to re-invite it.",
          });
        }
      }
      await setActiveOrgId(email, invOrgId, "accepted invitation", event);
      return {
        orgId: invOrgId,
        orgName,
        role: String((existingMembership.rows[0] as any).role) as OrgRole,
      };
    }

    const inviterEmail = String(inv.invitedBy ?? inv.invited_by ?? "");
    const inviterRes = await e.execute({
      sql: `SELECT role FROM org_members
            WHERE org_id = ? AND LOWER(email) = ?
              AND federation_removal_pending_at IS NULL
            LIMIT 1`,
      args: [invOrgId, inviterEmail.toLowerCase()],
    });
    const inviterRole = String((inviterRes.rows[0] as any)?.role ?? "");

    let federationEnabled = false;
    if (linked) {
      try {
        federationEnabled = await evaluateFeatureFlagStrict(
          CROSS_APP_ORG_FEDERATION_FLAG.key,
          {
            userEmail: email,
            userKey: email,
            orgId: invOrgId,
          },
        );
      } catch (error) {
        console.error(
          "[org] invitation: federation rollout state unreadable",
          error,
        );
        throw createError({
          statusCode: 503,
          message:
            "Could not determine whether identity federation is enabled.",
        });
      }
    }

    if (federationEnabled) {
      try {
        await addFederatedOrganizationMember(event, {
          orgId: invOrgId,
          actorEmail: inviterEmail,
          actorRole:
            inviterRole === "owner" || inviterRole === "admin"
              ? inviterRole
              : "member",
          memberEmail: email,
          memberRole: inviteRole,
        });
      } catch (error) {
        console.error(
          "[org] invitation: identity authority sync failed",
          error,
        );
        throw createError({
          statusCode: 503,
          message:
            "Could not synchronize this invitation with the identity authority.",
        });
      }
    }

    await e.execute({
      sql: `INSERT INTO org_members (id, org_id, email, role, joined_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT (org_id, LOWER(email)) DO NOTHING`,
      args: [nanoid(), invOrgId, email, inviteRole, Date.now()],
    });
    invalidateMemberOrgCaches();

    await applyInvitationAppRoles({
      appRolesJson: inv.appRolesJson ? String(inv.appRolesJson) : null,
      orgId: invOrgId,
      email,
      updatedBy: inviterEmail,
    });

    const updated = await e.execute({
      sql: `UPDATE org_invitations SET status = 'accepted' WHERE id = ? AND status = 'pending'`,
      args: [invitationId],
    });
    if (Number(updated.rowsAffected ?? 0) === 1) {
      trackInviteAccepted({
        email,
        orgId: invOrgId,
        role: inv.role == null ? null : String(inv.role),
        invitedBy: inviterEmail,
        federated: Boolean(linked),
        event,
      });
    }

    await setActiveOrgId(email, invOrgId, "accepted invitation", event);

    return { orgId: invOrgId, orgName, role: inviteRole };
  },
);

export const removeMemberHandler = defineEventHandler(
  async (event: H3Event) => {
    const ctx = await getOrgContext(event);
    if (!ctx.orgId) {
      throw createError({ statusCode: 400, message: "No organization found" });
    }
    if (ctx.role !== "owner" && ctx.role !== "admin") {
      throw createError({
        statusCode: 403,
        message: "Only owners and admins can remove members",
      });
    }

    const memberEmail = extractMemberEmail(event);
    if (!memberEmail) {
      throw createError({ statusCode: 400, message: "Email is required" });
    }
    type RemoveMemberBody = { transferTo?: string; deactivate?: boolean };
    const body: RemoveMemberBody = await readBody<RemoveMemberBody>(
      event,
    ).catch(() => ({}) as RemoveMemberBody);
    if (!body.transferTo) {
      throw createError({
        statusCode: 400,
        message: "A transferTo successor is required when removing a member",
      });
    }
    const transferTo = body.transferTo.trim().toLowerCase();
    if (!transferTo || transferTo === memberEmail.trim().toLowerCase()) {
      throw createError({
        statusCode: 400,
        message: "A different successor is required when removing a member",
      });
    }

    const memberEmailLower = memberEmail.toLowerCase();
    if (memberEmailLower === ctx.email.toLowerCase() && ctx.role === "owner") {
      throw createError({
        statusCode: 400,
        message: "Organization owner cannot remove themselves",
      });
    }
    const e = await exec();
    const targetRows = await e.execute({
      sql: `SELECT role, federation_removal_pending_at FROM org_members
            WHERE org_id = ? AND LOWER(email) = ?`,
      args: [ctx.orgId, memberEmailLower],
    });
    if (targetRows.rows.length === 0) {
      throw createError({ statusCode: 404, message: "Member not found" });
    }
    if (
      targetRows.rows.some(
        (row: any) => row.federation_removal_pending_at != null,
      )
    ) {
      throw createError({
        statusCode: 503,
        message: "This membership is pending identity-authority cleanup.",
      });
    }
    if (targetRows.rows.some((row: any) => row.role === "owner")) {
      throw createError({
        statusCode: 403,
        message: "Cannot remove the organization owner",
      });
    }

    const successor = await e.execute({
      sql: `SELECT 1 FROM org_members
            WHERE org_id = ? AND LOWER(email) = ?
              AND federation_removal_pending_at IS NULL
            LIMIT 1`,
      args: [ctx.orgId, transferTo],
    });
    if (successor.rows.length === 0) {
      throw createError({
        statusCode: 400,
        message:
          "Transfer target must be an active member of this organization",
      });
    }

    await e.execute({
      sql: `UPDATE org_members SET federation_removal_pending_at = ?
            WHERE org_id = ? AND LOWER(email) = ?
              AND federation_removal_pending_at IS NULL`,
      args: [Date.now(), ctx.orgId, memberEmailLower],
    });

    try {
      await revokeFederatedOrganizationMember(event, {
        orgId: ctx.orgId,
        actorEmail: ctx.email,
        actorRole: ctx.role,
        memberEmail,
      });
    } catch (error) {
      console.error(
        "[org] member removal: identity authority revoke failed",
        error,
      );
      throw createError({
        statusCode: 503,
        message:
          "Could not synchronize this member removal with the identity authority.",
      });
    }

    try {
      await offboardMember(e, memberEmail, {
        transferTo,
        orgId: ctx.orgId,
        actorEmail: ctx.email,
        deactivate: body.deactivate === true,
      });
    } catch (error) {
      console.error(
        "[org] member removal: local offboard cleanup failed",
        error,
      );
      throw createError({
        statusCode: 503,
        message:
          "The member was revoked from the identity authority but local cleanup is pending.",
      });
    } finally {
      // Also on failure: a commit whose reply is lost has already removed the
      // membership rows, and cached memberships would keep granting access.
      invalidateMemberOrgCaches();
    }

    return { success: true };
  },
);

export const listDeactivatedMembersHandler = defineEventHandler(
  async (event: H3Event) => {
    const ctx = await getOrgContext(event);
    if (!ctx.orgId) return { members: [] };
    const e = await exec();
    const { rows } = await e.execute({
      sql: `SELECT i.email, i.role, i.created_at AS "deactivatedAt"
            FROM org_invitations i
            WHERE i.org_id = ? AND i.status = 'deactivated'
              AND NOT EXISTS (
                SELECT 1 FROM org_members m
                WHERE m.org_id = i.org_id AND LOWER(m.email) = LOWER(i.email)
              )
            ORDER BY LOWER(i.email) ASC`,
      args: [ctx.orgId],
    });
    const members: OrgDeactivatedMember[] = rows.map((r) => ({
      email: String(r.email),
      role: String(r.role) as OrgDeactivatedMember["role"],
      deactivatedAt: Number(r.deactivatedAt ?? r.deactivated_at),
    }));
    return { members };
  },
);

export async function changeOrgMemberRole(
  ctx: { email: string; orgId: string | null; role: OrgRole | null },
  rawMemberEmail: string | undefined,
  rawRole: unknown,
  event?: H3Event,
): Promise<{ email: string; role: "admin" | "member"; previousRole: OrgRole }> {
  if (!ctx.orgId) {
    throw createError({ statusCode: 400, message: "No organization found" });
  }
  if (ctx.role !== "owner" && ctx.role !== "admin") {
    throw createError({
      statusCode: 403,
      message: "Only owners and admins can change member roles",
    });
  }

  const memberEmail = rawMemberEmail;
  if (!memberEmail) {
    throw createError({ statusCode: 400, message: "Email is required" });
  }
  const memberEmailLower = memberEmail.toLowerCase();
  const role = rawRole === "admin" ? "admin" : "member";

  const e = await exec();

  const current = await e.execute({
    sql: `SELECT role FROM org_members
          WHERE org_id = ? AND LOWER(email) = ?
            AND federation_removal_pending_at IS NULL
          LIMIT 1`,
    args: [ctx.orgId, memberEmailLower],
  });
  if (current.rows.length === 0) {
    throw createError({ statusCode: 404, message: "Member not found" });
  }
  const currentRole = String(current.rows[0].role) as OrgRole;

  if (currentRole === "owner") {
    throw createError({
      statusCode: 400,
      message: "Cannot change the organization owner's role",
    });
  }

  if (ctx.role === "admin" && (currentRole === "admin" || role === "admin")) {
    throw createError({
      statusCode: 403,
      message: "Only the organization owner can manage admins",
    });
  }

  if (memberEmailLower === ctx.email.toLowerCase() && ctx.role === "admin") {
    throw createError({
      statusCode: 400,
      message: "Use the owner account to change your own admin role",
    });
  }

  try {
    await updateFederatedOrganizationMemberRole(event, {
      orgId: ctx.orgId,
      actorEmail: ctx.email,
      actorRole: ctx.role,
      memberEmail,
      memberRole: role,
    });
  } catch (error) {
    console.error("[org] member role: identity authority sync failed", error);
    throw createError({
      statusCode: 503,
      message:
        "Could not synchronize this member role with the identity authority.",
    });
  }

  await e.execute({
    sql: `UPDATE org_members SET role = ? WHERE org_id = ? AND LOWER(email) = ?`,
    args: [role, ctx.orgId, memberEmailLower],
  });
  invalidateMemberOrgCaches();
  return { email: memberEmailLower, role, previousRole: currentRole };
}

export const changeMemberRoleHandler = defineEventHandler(
  async (event: H3Event) => {
    const ctx = await getOrgContext(event);
    const body = await readBody(event);
    const result = await changeOrgMemberRole(
      ctx,
      extractMemberEmail(event),
      body?.role,
      event,
    );
    await recordOrgAdminAuditEvent({
      action: "change-member-role",
      targetType: "org-member-role",
      targetId: result.email,
      summary: `Changed ${result.email} from ${result.previousRole} to ${result.role}`,
      userEmail: ctx.email,
      orgId: ctx.orgId,
      args: {
        email: result.email,
        previousRole: result.previousRole,
        role: result.role,
      },
      attribution: routeAuditAttribution(event),
    });
    return { email: result.email, role: result.role };
  },
);

export const updateOrgHandler = defineEventHandler(async (event: H3Event) => {
  const ctx = await getOrgContext(event);
  if (!ctx.orgId) {
    throw createError({ statusCode: 400, message: "No organization found" });
  }
  if (ctx.role !== "owner" && ctx.role !== "admin") {
    throw createError({
      statusCode: 403,
      message: "Only owners and admins can update the organization",
    });
  }

  const body = await readBody(event);
  const name = body?.name?.trim();
  if (!name) {
    throw createError({
      statusCode: 400,
      message: "Organization name is required",
    });
  }

  const e = await exec();
  await e.execute({
    sql: `UPDATE organizations SET name = ? WHERE id = ?`,
    args: [name, ctx.orgId],
  });
  invalidateMemberOrgCaches();

  return { orgId: ctx.orgId, name };
});

export const setOrgVisualIdentityHandler = defineEventHandler(
  async (event: H3Event) => {
    const ctx = await getOrgContext(event);
    if (!ctx.orgId) {
      throw createError({ statusCode: 400, message: "No organization found" });
    }
    if (ctx.role !== "owner" && ctx.role !== "admin") {
      throw createError({
        statusCode: 403,
        message: "Only owners and admins can change the workspace icon",
      });
    }

    const body = await readBody(event);
    if (!body || !("icon" in body)) {
      throw createError({
        statusCode: 400,
        message: "Workspace icon must be provided; use null to remove it",
      });
    }
    let icon = null;
    if (body.icon !== null) {
      try {
        icon = requireOrganizationIconValue(body.icon);
      } catch (error) {
        throw createError({
          statusCode: 400,
          message:
            error instanceof Error ? error.message : "Invalid workspace icon",
        });
      }
    }

    const e = await exec();
    const currentResult = await e.execute({
      sql: `SELECT name, icon_revision, identity_authority, identity_id, allowed_domain
            FROM organizations WHERE id = ? LIMIT 1`,
      args: [ctx.orgId],
    });
    const current = currentResult.rows[0] as any;
    if (!current) {
      throw createError({ statusCode: 404, message: "Organization not found" });
    }
    const iconRevision = Number(current.icon_revision ?? 0) + 1;
    const isFederated = Boolean(
      String(current.identity_authority ?? "").trim() ||
      String(current.identity_id ?? "").trim(),
    );
    if (icon?.kind === "image") {
      if (icon.authority !== "private-icon") {
        throw createError({
          statusCode: 400,
          message: "Workspace images must use private icon storage",
        });
      }
      requirePrivateWorkspaceIconId(icon.assetId);
      if (isFederated) {
        const owned = await verifyFederatedWorkspaceIconOwner(
          event,
          {
            identityAuthority: String(current.identity_authority ?? "") || null,
            identityId: String(current.identity_id ?? "") || null,
            allowedDomain: String(current.allowed_domain ?? "") || null,
          },
          ctx.email,
          icon.assetId,
        );
        if (!owned) {
          throw createError({
            statusCode: 403,
            message:
              "Workspace icon asset is not owned by this organization administrator",
          });
        }
      } else {
        await assertOwnedLocalWorkspaceIcon(icon.assetId, ctx.email, ctx.orgId);
      }
    }
    const updated = await e.execute({
      sql: `UPDATE organizations
            SET icon_json = ?, icon_revision = ?
            WHERE id = ? AND icon_revision = ?
            RETURNING icon_revision`,
      args: [
        serializeOrganizationIcon(icon),
        iconRevision,
        ctx.orgId,
        iconRevision - 1,
      ],
    });
    if (updated.rows.length !== 1) {
      throw createError({
        statusCode: 409,
        message: "The workspace icon changed elsewhere; retry your selection",
      });
    }
    invalidateMemberOrgCaches();
    let syncPending = false;
    if (isFederated) {
      try {
        syncPending = !(await syncOrganizationToIdentityHub(event, {
          id: ctx.orgId,
          name: String(current.name ?? ctx.orgName ?? ""),
          role: ctx.role,
          email: ctx.email,
        }));
      } catch (error) {
        if (error instanceof FederatedIconConflictError) {
          await e.execute({
            sql: `UPDATE organizations
                  SET icon_json = ?, icon_revision = ?
                  WHERE id = ? AND icon_revision = ?
                    AND icon_json IS NOT DISTINCT FROM ?`,
            args: [
              serializeOrganizationIcon(error.icon),
              error.iconRevision,
              ctx.orgId,
              iconRevision,
              serializeOrganizationIcon(icon),
            ],
          });
          invalidateMemberOrgCaches();
          throw createError({ statusCode: 409, message: error.message });
        }
        console.warn("Workspace icon federation sync failed", error);
        syncPending = true;
      }
    }
    return { orgId: ctx.orgId, icon, iconRevision, syncPending };
  },
);

export const deleteOrgHandler = defineEventHandler(async (event: H3Event) => {
  const ctx = await getOrgContext(event);
  if (!ctx.orgId) {
    throw createError({ statusCode: 400, message: "No active organization" });
  }
  if (ctx.role !== "owner") {
    throw createError({
      statusCode: 403,
      message: "Only the organization owner can delete an organization",
    });
  }

  const body = await readBody(event);
  const confirmName = String(body?.name ?? "").trim();

  const e = await exec();
  const orgRes = await e.execute({
    sql: `SELECT name, identity_authority, identity_id
          FROM organizations WHERE id = ? LIMIT 1`,
    args: [ctx.orgId],
  });
  if (orgRes.rows.length === 0) {
    throw createError({ statusCode: 404, message: "Organization not found" });
  }
  const actualName = String((orgRes.rows[0] as any).name ?? "").trim();
  const identityAuthority = String(
    (orgRes.rows[0] as any).identity_authority ?? "",
  ).trim();
  const identityId = String((orgRes.rows[0] as any).identity_id ?? "").trim();
  if (identityAuthority || identityId) {
    throw createError({
      statusCode: 409,
      message:
        "Federated organizations cannot be deleted from an individual app",
    });
  }

  if (confirmName.toLowerCase() !== actualName.toLowerCase()) {
    throw createError({
      statusCode: 400,
      message: "Organization name does not match",
    });
  }

  const settingsTable = "public.settings";
  const settingsPrefix = `o:${ctx.orgId}:`.replace(
    /[!%_]/g,
    (character) => `!${character}`,
  );
  const deleteStatements = [
    {
      sql: `DELETE FROM org_invitations WHERE org_id = ?`,
      args: [ctx.orgId],
    },
    {
      sql: `DELETE FROM app_secrets WHERE scope IN ('org', 'workspace') AND scope_id = ?`,
      args: [ctx.orgId],
    },
    {
      sql: `DELETE FROM ${settingsTable} WHERE key LIKE ? ESCAPE '!'`,
      args: [`${settingsPrefix}%`],
    },
    {
      sql: `DELETE FROM org_members WHERE org_id = ?`,
      args: [ctx.orgId],
    },
    {
      sql: `DELETE FROM organizations WHERE id = ?`,
      args: [ctx.orgId],
    },
  ];

  if (e.transaction) {
    await e.transaction(async (tx) => {
      for (const statement of deleteStatements) await tx.execute(statement);
    });
  } else if (e.atomicBatch) {
    await e.atomicBatch(deleteStatements);
  } else {
    throw createError({
      statusCode: 503,
      message: "Organization deletion requires atomic database support",
    });
  }

  invalidateMemberOrgCaches();

  const nextRes = await e.execute({
    sql: `SELECT org_id AS "orgId" FROM org_members
          WHERE LOWER(email) = ?
            AND federation_removal_pending_at IS NULL
          LIMIT 1`,
    args: [ctx.email.toLowerCase()],
  });
  const nextOrgId =
    nextRes.rows.length > 0
      ? String(
          (nextRes.rows[0] as any).orgId ?? (nextRes.rows[0] as any).org_id,
        )
      : null;

  await setActiveOrgId(
    ctx.email,
    nextOrgId,
    "deleted active organization",
    event,
  );

  return { success: true, orgId: ctx.orgId, nextOrgId };
});

export const switchOrgHandler = defineEventHandler(async (event: H3Event) => {
  const session = await getSessionForEvent(event);
  const email = requireAuthEmail(session);

  const body = await readBody(event);
  const orgId = body?.orgId;

  if (!orgId) {
    const ctx = await getOrgContext(event);
    return { orgId: ctx.orgId, orgName: ctx.orgName, role: ctx.role };
  }

  const e = await exec();
  const membership = await e.execute({
    sql: `SELECT m.role AS role, o.name AS "orgName"
          FROM org_members m
          INNER JOIN organizations o ON m.org_id = o.id
          WHERE m.org_id = ? AND LOWER(m.email) = ?
            AND m.federation_removal_pending_at IS NULL
          LIMIT 1`,
    args: [orgId, email.toLowerCase()],
  });

  if (membership.rows.length === 0) {
    throw createError({
      statusCode: 403,
      message: "You are not a member of that organization",
    });
  }

  await setActiveOrgId(email, orgId, "user switched organization", event);

  const row = membership.rows[0] as any;
  return {
    orgId,
    orgName: String(row.orgName ?? row.org_name),
    role: String(row.role) as OrgRole,
  };
});

export const joinByDomainHandler = defineEventHandler(
  async (event: H3Event) => {
    const session = await getSessionForEvent(event);
    const email = requireVerifiedEmail(session);

    const body = await readBody(event);
    const orgId = body?.orgId;
    if (!orgId) {
      throw createError({ statusCode: 400, message: "orgId is required" });
    }

    const e = await exec();

    const orgRes = await e.execute({
      sql: `SELECT id, name, allowed_domain, identity_authority, identity_id
            FROM organizations WHERE id = ? LIMIT 1`,
      args: [orgId],
    });
    if (orgRes.rows.length === 0) {
      throw createError({ statusCode: 404, message: "Organization not found" });
    }
    const org = orgRes.rows[0] as any;
    const allowedDomain = String(org.allowed_domain || "").toLowerCase();
    const userDomain = email.split("@")[1]?.toLowerCase();

    if (!allowedDomain || allowedDomain !== userDomain) {
      throw createError({
        statusCode: 403,
        message:
          "Your email domain does not match this organization's allowed domain",
      });
    }

    const identityAuthority = String(org.identity_authority ?? "").trim();
    const identityId = String(org.identity_id ?? "").trim();
    if (identityAuthority || identityId) {
      if (!identityAuthority || !identityId) {
        throw createError({
          statusCode: 409,
          message: "Organization has an invalid identity mapping",
        });
      }
      throw createError({
        statusCode: 409,
        message:
          "Federated organizations must be joined through the identity authority",
      });
    }

    const existing = await e.execute({
      sql: `SELECT 1 FROM org_members WHERE org_id = ? AND LOWER(email) = ? LIMIT 1`,
      args: [orgId, email.toLowerCase()],
    });
    if (existing.rows.length > 0) {
      throw createError({
        statusCode: 409,
        message: "Already a member of this organization",
      });
    }

    await e.execute({
      sql: `INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES (?, ?, ?, 'member', ?)`,
      args: [nanoid(), orgId, email, Date.now()],
    });
    invalidateMemberOrgCaches();

    await setActiveOrgId(
      email,
      orgId,
      "joined domain-matched organization",
      event,
    );

    return {
      orgId,
      orgName: String(org.name),
      role: "member" as OrgRole,
    };
  },
);

export const setDomainHandler = defineEventHandler(async (event: H3Event) => {
  const ctx = await getOrgContext(event);
  if (!ctx.orgId) {
    throw createError({ statusCode: 400, message: "No active organization" });
  }
  if (!canManageOrgDomain(ctx.role)) {
    throw createError({
      statusCode: 403,
      message: "Only owners and admins can set the allowed domain",
    });
  }

  const body = await readBody(event);
  const raw = body?.domain?.trim()?.toLowerCase() || null;

  if (raw && !/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(raw)) {
    throw createError({
      statusCode: 400,
      message: "Invalid domain format",
    });
  }

  if (raw) {
    requireVerifiedEmail(await getSessionForEvent(event));
    if (isFreeEmailProvider(raw)) {
      throw createError({
        statusCode: 400,
        message:
          "Free email providers (gmail.com, outlook.com, etc.) cannot be used as an auto-join domain. Use your company's own domain.",
      });
    }

    const ownDomain = ctx.email.split("@")[1]?.toLowerCase() ?? "";
    if (raw !== ownDomain) {
      throw createError({
        statusCode: 400,
        message: `You can only auto-join your own email domain (${ownDomain}).`,
      });
    }
  }

  const e = await exec();
  if (!e.transaction) {
    throw createError({
      statusCode: 503,
      message: "Organization domain updates require transaction support",
    });
  }

  await e.transaction(async (tx) => {
    if (raw) {
      await tx.execute({
        sql: `SELECT pg_advisory_xact_lock(hashtextextended(?, 0::bigint))`,
        args: [`agent-native:org-domain:${raw}`],
      });

      const existing = await tx.execute({
        sql: `SELECT id FROM organizations WHERE LOWER(allowed_domain) = ? AND id != ? LIMIT 1`,
        args: [raw, ctx.orgId],
      });
      if (existing.rows.length > 0) {
        throw createError({
          statusCode: 409,
          message: "Another organization already uses this domain",
        });
      }
    }

    await tx.execute({
      sql: `UPDATE organizations SET allowed_domain = ? WHERE id = ?`,
      args: [raw, ctx.orgId],
    });
  });
  invalidateDomainMatchCache();
  invalidateMemberOrgCaches();

  return { domain: raw };
});

export const setWorkspaceUrlHandler = defineEventHandler(
  async (event: H3Event) => {
    const ctx = await getOrgContext(event);
    if (!ctx.orgId) {
      throw createError({ statusCode: 400, message: "No active organization" });
    }
    if (ctx.role !== "owner" && ctx.role !== "admin") {
      throw createError({
        statusCode: 403,
        message: "Only owners and admins can set the workspace URL",
      });
    }

    const body = await readBody(event);
    const raw = typeof body?.url === "string" ? body.url.trim() : "";

    let workspaceUrl: string | null = null;
    if (raw) {
      const parsed = parseWorkspaceUrl(raw);
      if (!parsed.ok) {
        throw createError({ statusCode: 400, message: parsed.reason });
      }
      workspaceUrl = parsed.url;
    }

    const e = await exec();
    await e.execute({
      sql: `UPDATE organizations SET workspace_url = ? WHERE id = ?`,
      args: [workspaceUrl, ctx.orgId],
    });

    return { url: workspaceUrl };
  },
);

export const setRequiredAuthProviderHandler = defineEventHandler(
  async (event: H3Event) => {
    const ctx = await getOrgContext(event);
    if (!ctx.orgId) {
      throw createError({ statusCode: 400, message: "No active organization" });
    }
    if (ctx.role !== "owner" && ctx.role !== "admin") {
      throw createError({
        statusCode: 403,
        message:
          "Only owners and admins can require an organization sign-in provider",
      });
    }

    const body = await readBody(event);
    let provider: RequiredAuthProvider;
    try {
      provider = parseRequiredAuthProvider(body?.provider);
    } catch {
      throw createError({
        statusCode: 400,
        message: 'Provider must be "google", "sso:<providerId>", or null',
      });
    }

    const result = await setRequiredAuthProvider(ctx.orgId, provider);
    return { provider, ...result };
  },
);

export const setA2AMemberDelegationHandler = defineEventHandler(
  async (event: H3Event) => {
    const ctx = await getOrgContext(event);
    if (!ctx.orgId) {
      throw createError({ statusCode: 400, message: "No active organization" });
    }
    if (ctx.role !== "owner") {
      throw createError({
        statusCode: 403,
        message: "Only the organization owner can manage member delegation",
      });
    }

    const body = await readBody(event);
    if (typeof body?.enabled !== "boolean") {
      throw createError({
        statusCode: 400,
        message: "enabled must be a boolean",
      });
    }

    const e = await exec();
    await e.execute({
      sql: `UPDATE organizations
            SET a2a_member_delegation_enabled = ?
            WHERE id = ?`,
      args: [body.enabled, ctx.orgId],
    });
    return { enabled: body.enabled };
  },
);

export const revealA2ASecretHandler = defineEventHandler(
  async (event: H3Event) => {
    const ctx = await getOrgContext(event);
    if (!ctx.orgId) {
      throw createError({
        statusCode: 400,
        message: "No active organization",
      });
    }
    if (!canManageOrgA2ASecret(ctx.role)) {
      throw createError({
        statusCode: 403,
        message: "Only the organization owner can read the A2A secret",
      });
    }

    const e = await exec();
    const res = await e.execute({
      sql: `SELECT a2a_secret FROM organizations WHERE id = ? LIMIT 1`,
      args: [ctx.orgId],
    });

    return {
      a2aSecret: String((res.rows[0] as any)?.a2a_secret ?? "") || null,
    };
  },
);

// An org secret equal to the deploy-wide A2A_SECRET makes the receiver treat
// every verified user call from that org as an organization principal.
async function isDeploymentA2ASecret(secret: string): Promise<boolean> {
  const { getGlobalA2ASecret } = await import("../a2a/client.js");
  const deploymentSecret = getGlobalA2ASecret();
  return deploymentSecret !== undefined && secret.trim() === deploymentSecret;
}

/** PUT /_agent-native/org/a2a-secret — regenerate or set the org's A2A secret (owner only) */
export const setA2ASecretHandler = defineEventHandler(
  async (event: H3Event) => {
    const ctx = await getOrgContext(event);
    if (!ctx.orgId) {
      throw createError({
        statusCode: 400,
        message: "No active organization",
      });
    }
    if (!canManageOrgA2ASecret(ctx.role)) {
      throw createError({
        statusCode: 403,
        message: "Only the organization owner can manage the A2A secret",
      });
    }

    const body = await readBody(event);
    let secret = body?.secret?.trim() || null;

    if (!secret) {
      const { randomBytes } = await import("node:crypto");
      secret = randomBytes(32).toString("base64url");
    }
    if (await isDeploymentA2ASecret(secret)) {
      throw createError({
        statusCode: 400,
        message:
          "The organization A2A secret must differ from this app's A2A_SECRET, otherwise verified user calls from this organization are downgraded to organization-level access. Choose a different secret.",
      });
    }

    const e = await exec();
    const prevRes = await e.execute({
      sql: `SELECT a2a_secret FROM organizations WHERE id = ? LIMIT 1`,
      args: [ctx.orgId],
    });
    const previousSecret =
      String((prevRes.rows[0] as any)?.a2a_secret ?? "") || null;

    await e.execute({
      sql: `UPDATE organizations SET a2a_secret = ? WHERE id = ?`,
      args: [secret, ctx.orgId],
    });
    invalidateMemberOrgCaches();

    return { a2aSecret: secret, previousSecret };
  },
);

/**
 * POST /_agent-native/org/a2a-secret/sync — push the org's A2A secret to all
 * connected apps so cross-app delegation works without manual copy/paste.
 *
 * Auth: standard session — owner only.
 *
 * For each discovered agent, signs a JWT with the org's CURRENT a2a_secret
 * and POSTs to `<app>/_agent-native/org/a2a-secret/receive` with the same
 * secret + the org's domain. The receiving app verifies the JWT using its
 * own copy of the secret (peers must already share a secret to be trusted)
 * — for the first-ever sync this means at least one peer must already hold
 * the secret, which is the bootstrap. For ongoing rotation, regenerate
 * locally and call sync immediately; sync signs with the secret that's
 * currently in DB, which the peers still have.
 *
 * Body (optional): { signSecret?: string } — sign the outbound JWTs with
 * this secret instead of the org's current secret. Used by the regenerate-
 * then-sync flow: regenerate stores the NEW secret, but sync needs to
 * authenticate using the OLD one that peers still hold. Owner only, gated by
 * the session.
 */
export const syncA2ASecretHandler = defineEventHandler(
  async (event: H3Event) => {
    const ctx = await getOrgContext(event);
    if (!ctx.orgId) {
      throw createError({
        statusCode: 400,
        message: "No active organization",
      });
    }
    if (!canManageOrgA2ASecret(ctx.role)) {
      throw createError({
        statusCode: 403,
        message: "Only the organization owner can sync the A2A secret",
      });
    }

    const body = await readBody(event).catch(() => null);
    const overrideSignSecret =
      typeof body?.signSecret === "string" && body.signSecret.trim()
        ? body.signSecret.trim()
        : null;

    const e = await exec();
    const orgRes = await e.execute({
      sql: `SELECT a2a_secret, allowed_domain FROM organizations WHERE id = ? LIMIT 1`,
      args: [ctx.orgId],
    });
    if (orgRes.rows.length === 0) {
      throw createError({
        statusCode: 404,
        message: "Organization not found",
      });
    }
    const orgRow = orgRes.rows[0] as any;
    const secret = String(orgRow.a2a_secret ?? "") || null;
    const orgDomain = String(orgRow.allowed_domain ?? "");

    if (!secret) {
      throw createError({
        statusCode: 400,
        message: "Org has no A2A secret. Generate one first before syncing.",
      });
    }
    if (!orgDomain) {
      throw createError({
        statusCode: 400,
        message:
          "Org has no allowed domain set. Set the email domain first so connected apps can identify which org to update.",
      });
    }

    const signSecret = overrideSignSecret || secret;

    const {
      discoverAgents,
      getBuiltinAgentsForSeeding,
      loadWorkspaceAppsManifest,
    } = await import("../server/agent-discovery.js");
    const [{ signA2AOrganizationToken }, { canonicalA2AAudience }] =
      await Promise.all([
        import("../a2a/client.js"),
        import("../a2a/audience.js"),
      ]);

    // Only first-party built-ins and apps mounted on this deployment may receive
    // the organization secret. A workspace manifest can contain external URLs.
    const app = getAppConfig().app;
    // Use one strict workspace snapshot for both sender identity and discovery.
    // Other agent sources remain best-effort; they are not workspace recipients.
    const workspaceApps = await loadWorkspaceAppsManifest(true);
    const matchingMounts = app.basePath
      ? (workspaceApps ?? []).filter(
          (entry) =>
            typeof entry.path === "string" &&
            entry.path.startsWith("/") &&
            !entry.path.startsWith("//") &&
            normalizeAppBasePath(entry.path) ===
              normalizeAppBasePath(app.basePath),
        )
      : [];
    const selfAppId =
      app.workspaceId ??
      (matchingMounts.length === 1 ? matchingMounts[0]?.id : undefined) ??
      (!workspaceApps?.length && isFirstPartyApp(app) ? app.slug : undefined);
    const [discoveredAgents, builtins] = await Promise.all([
      discoverAgents(selfAppId, {
        workspaceAppsManifest: workspaceApps,
        requireResolvableWorkspaceUrls: true,
      }),
      Promise.resolve(getBuiltinAgentsForSeeding()),
    ]);
    const registeredBuiltins = new Map(
      builtins.map((agent) => [agent.id, agent.url]),
    );
    const registeredWorkspacePaths = new Map<string, string>();
    for (const app of workspaceApps ?? []) {
      try {
        const path = app.path;
        if (path) registeredWorkspacePaths.set(app.id, path);
      } catch (error) {
        console.warn(
          "[org] skipped malformed workspace app during A2A secret sync",
          { errorType: error instanceof Error ? error.name : "unknown" },
        );
      }
    }
    const matchesPath = (url: string, registeredPath: string): boolean => {
      try {
        const actual = new URL(url);
        const expectedPath = new URL(
          registeredPath,
          `${resolveAppRuntimeUrl()?.replace(/\/$/, "") ?? ""}/`,
        );
        return (
          actual.origin === expectedPath.origin &&
          actual.pathname.replace(/\/$/, "") ===
            expectedPath.pathname.replace(/\/$/, "")
        );
      } catch (error) {
        console.warn("[org] skipped invalid A2A secret sync recipient URL", {
          errorType: error instanceof Error ? error.name : "unknown",
        });
        return false;
      }
    };
    const agents = discoveredAgents.filter((agent) => {
      if (agent.source === "builtin") {
        if (isFirstPartyApp(app) && agent.id === app.slug) return false;
        const trustedUrl = registeredBuiltins.get(agent.id);
        return Boolean(trustedUrl && matchesPath(agent.url, trustedUrl));
      }
      if (
        agent.source !== "workspace" ||
        !isSameDeploymentWorkspaceAgent(agent.url)
      )
        return false;
      const registeredPath = registeredWorkspacePaths.get(agent.id);
      return Boolean(registeredPath && matchesPath(agent.url, registeredPath));
    });
    if (!selfAppId && agents.some((agent) => agent.source === "workspace")) {
      throw createError({
        statusCode: 503,
        message:
          "Cannot sync workspace A2A secrets without a workspace app ID or a unique configured app base path",
      });
    }

    const results: Array<{
      id: string;
      name: string;
      url: string;
      ok: boolean;
      status?: number;
      error?: string;
    }> = [];

    await Promise.all(
      agents.map(async (agent) => {
        try {
          const target = `${agent.url.replace(/\/$/, "")}/_agent-native/org/a2a-secret/receive`;
          const token = await signA2AOrganizationToken(
            orgDomain,
            signSecret,
            undefined,
            {
              preferGlobalSecret: false,
              audience: canonicalA2AAudience(agent.url),
            },
          );
          const protectionHeaders =
            resolveVercelDeploymentProtectionHeaders(target);
          const recipient = new URL(agent.url);
          const recipientOrigin = recipient.origin;
          const loopbackHost =
            /^https?:\/\/(?:127\.0\.0\.1|\[::1\]|localhost)(?=[:/?#]|$)/i;
          const configuredLoopback =
            agent.source === "workspace" &&
            loopbackHost.test(agent.url) &&
            workspacePrivateOrigins().some(
              (configured) =>
                loopbackHost.test(configured) &&
                URL.canParse(configured) &&
                new URL(configured).origin === recipientOrigin,
            );
          const allowedLocalhostOrigin =
            configuredLoopback && recipient.hostname === "localhost"
              ? recipientOrigin
              : undefined;
          const allowedPrivateOrigins =
            configuredLoopback && !allowedLocalhostOrigin
              ? [recipientOrigin]
              : [];
          const res = await ssrfSafeFetch(
            target,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
                ...protectionHeaders,
              },
              body: JSON.stringify({ secret, orgDomain }),
            },
            {
              maxRedirects: 0,
              followRedirects: false,
              requireDispatcher: true,
              allowedPrivateOrigins,
              ...(allowedLocalhostOrigin ? { allowedLocalhostOrigin } : {}),
            },
          );

          if (!res.ok) {
            const text = await res.text().catch(() => "");
            results.push({
              id: agent.id,
              name: agent.name,
              url: agent.url,
              ok: false,
              status: res.status,
              error: text || res.statusText,
            });
            return;
          }
          results.push({
            id: agent.id,
            name: agent.name,
            url: agent.url,
            ok: true,
            status: res.status,
          });
        } catch (err) {
          results.push({
            id: agent.id,
            name: agent.name,
            url: agent.url,
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }),
    );

    const succeeded = results.filter((r) => r.ok).length;
    return {
      total: results.length,
      succeeded,
      failed: results.length - succeeded,
      results,
    };
  },
);

export const receiveA2ASecretHandler = defineEventHandler(
  async (event: H3Event) => {
    const { getRequestHeader } = await import("h3");
    const jose = await import("jose");
    const { verifyA2AToken } = await import("../a2a/server.js");

    const authHeader = getRequestHeader(event, "authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw createError({
        statusCode: 401,
        message: "Bearer token required",
      });
    }
    const token = authHeader.slice("Bearer ".length);

    const body = await readBody(event);
    const newSecret =
      typeof body?.secret === "string" ? body.secret.trim() : "";
    const orgDomain =
      typeof body?.orgDomain === "string"
        ? body.orgDomain.trim().toLowerCase()
        : "";
    if (!newSecret || !orgDomain) {
      throw createError({
        statusCode: 400,
        message: "secret and orgDomain are required",
      });
    }

    let claimedDomain: string | undefined;
    try {
      const unverified = jose.decodeJwt(token);
      claimedDomain =
        (unverified.org_domain as string | undefined) || undefined;
    } catch {
      throw createError({
        statusCode: 401,
        message: "Malformed JWT",
      });
    }
    if (
      !claimedDomain ||
      claimedDomain.toLowerCase() !== orgDomain.toLowerCase()
    ) {
      throw createError({
        statusCode: 401,
        message: "JWT org_domain does not match request body",
      });
    }

    const e = await exec();
    const orgRes = await e.execute({
      sql: `SELECT id, a2a_secret FROM organizations WHERE LOWER(allowed_domain) = ? LIMIT 2`,
      args: [orgDomain],
    });
    if (orgRes.rows.length === 0) {
      throw createError({
        statusCode: 404,
        message: "No local org matches that domain",
      });
    }
    if (orgRes.rows.length > 1) {
      throw createError({
        statusCode: 409,
        message: "Multiple local organizations match that domain",
      });
    }
    const row = orgRes.rows[0] as any;
    const localOrgId = String(row.id);
    const existingSecret = String(row.a2a_secret ?? "") || null;

    if (!existingSecret) {
      // Bootstrap requires an existing shared secret to verify the caller.
      // If we have nothing on file, we can't verify trust — refuse.
      throw createError({
        statusCode: 401,
        message:
          "Local org has no A2A secret yet — cannot verify caller. Set the secret manually for the first time.",
      });
    }

    let verified;
    try {
      verified = await verifyA2AToken(token, event, {
        globalSecretOnly: true,
        verificationSecret: existingSecret,
      });
    } catch {
      verified = null;
    }
    if (
      !verified ||
      verified.identityAssurance !== "organization" ||
      verified.orgId !== localOrgId ||
      verified.orgDomain?.trim().toLowerCase() !== orgDomain
    ) {
      throw createError({
        statusCode: 401,
        message: "Invalid or expired organization token",
      });
    }

    // Checked only after the caller is verified so an unauthenticated request
    // cannot probe whether a value equals this deployment's A2A_SECRET.
    if (await isDeploymentA2ASecret(newSecret)) {
      throw createError({
        statusCode: 409,
        message:
          "The pushed organization A2A secret equals this app's A2A_SECRET, so verified user calls from this organization would be downgraded to organization-level access. Use a distinct organization secret.",
      });
    }

    await e.execute({
      sql: `UPDATE organizations SET a2a_secret = ? WHERE id = ?`,
      args: [newSecret, localOrgId],
    });
    invalidateMemberOrgCaches();

    return { ok: true, orgId: localOrgId };
  },
);
