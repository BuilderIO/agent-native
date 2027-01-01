import type { ActionRunContext } from "../action.js";
import { getDbExec } from "../db/client.js";
import {
  getAppPermissionOverrides,
  getRegisteredAppRolePolicy,
  getRegisteredAppRoles,
  resolveAppRole,
} from "../org/app-roles.js";
import { validateFederatedOrganizationMembershipForCurrentRequest } from "../org/federation.js";
import { isMissingOrganizationTableError } from "../org/membership.js";
import { workspaceAccessCache } from "../org/request-org-cache.js";
import {
  implicitServiceOrgRole,
  parseServiceIdentityEmail,
} from "../org/service-identity.js";
import {
  isWorkspaceAppAccessUnavailable,
  WORKSPACE_APP_ACCESS_UNAVAILABLE_MESSAGE,
} from "../org/workspace-app-access-outcome.js";
import { checkWorkspaceAppAccess } from "../org/workspace-app-access.js";
import { resolveWorkspaceAccessAppId } from "../org/workspace-app-identity.js";
import { effectiveOrgMemberRole } from "../server/personal-provider-key-policy.js";
import { getRequestContext } from "../server/request-context.js";
import { ForbiddenError, resolveAccess } from "../sharing/access.js";
import { ROLE_RANK, type ShareRole } from "../sharing/schema.js";
import { registerActionAccessChecker } from "./action-access-runtime.js";
import {
  AuthorizationUnavailableError,
  type AuthorizationApprover,
  type AuthorizationDenialCode,
} from "./errors.js";
import {
  appObjectId,
  appPermissionRelation,
  appRoleRelation,
  appTypeName,
  getCompiledWorkspaceAuthorizationModel,
  getRegisteredAppPermissions,
} from "./manifest.js";
import { formatOpenFgaObject, formatOpenFgaSubject } from "./openfga-model.js";
import {
  batchCheckAuthz,
  checkAuthz,
  readOrgAuthzTuples,
} from "./postgres-provider.js";

export type ActionAccessScope =
  | "public"
  | "authenticated"
  | "app"
  | "org"
  | "resource"
  | "scoped-in-handler";
export type ActionResourceAccessLevel = ShareRole | "owner";

export interface ActionResourceAccess {
  type: string;
  idFrom: string;
  level?: ActionResourceAccessLevel;
}

interface ActionAccessConfigBase {
  scope?: Exclude<ActionAccessScope, "resource">;
  permission?: string;
  resource?: ActionResourceAccess;
  allowUnauthenticated?: boolean;
  allowOwnerBypass?: boolean;
}

export type ActionAccessConfig =
  | ActionAccessConfigBase
  | (Omit<ActionAccessConfigBase, "scope" | "resource"> & {
      scope: "resource";
      resource: ActionResourceAccess;
    });

export interface ActionAccessDecision {
  allowed: boolean;
  reason: string;
  appId?: string | undefined;
  permission?: string | undefined;
  roles?: string[] | undefined;
  resourceRole?: ActionResourceAccessLevel | undefined;
  denialCode?: AuthorizationDenialCode | undefined;
  approver?: AuthorizationApprover | undefined;
  provider?: "postgres-openfga" | "legacy" | undefined;
  modelId?: string | undefined;
  trace?: string[] | undefined;
}

export interface ActionAccessTarget {
  appId?: string;
  userEmail?: string | null;
  orgId?: string | null;
}

function normalizedIdentity(ctx?: ActionRunContext): ActionAccessTarget {
  return {
    appId: ctx?.appId?.trim() || undefined,
    userEmail: ctx?.userEmail?.trim() || null,
    orgId: ctx?.orgId?.trim() || null,
  };
}

function valueAtPath(input: unknown, path: string): unknown {
  let current: unknown = input;
  for (const part of path.split(".")) {
    if (!current || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

interface OrgMembershipCheck {
  isMember: boolean;
  effectiveRole: "owner" | "admin" | "member" | null;
}

async function verifyOrgMembership(
  target: ActionAccessTarget,
): Promise<OrgMembershipCheck> {
  if (!target.userEmail || !target.orgId) {
    return { isMember: false, effectiveRole: null };
  }

  const serviceRole = implicitServiceOrgRole({
    email: target.userEmail,
    orgId: target.orgId,
    requestOrgId: getRequestContext()?.orgId,
  });
  if (serviceRole) {
    return { isMember: true, effectiveRole: serviceRole };
  }

  const normalizedEmail = target.userEmail.trim().toLowerCase();
  type CachedOrgMember = {
    role: string;
    identityAuthority?: string | null;
    identityId?: string | null;
  };
  const memberRow =
    await workspaceAccessCache<CachedOrgMember | null>().getOrLoad(
      `member:${target.orgId}:${normalizedEmail}`,
      async () => {
        let rows: Record<string, unknown>[];
        try {
          ({ rows } = await getDbExec().execute({
            sql: `SELECT m.role,
                       o.identity_authority AS "identityAuthority",
                       o.identity_id AS "identityId"
                FROM org_members m
                LEFT JOIN organizations o ON o.id = m.org_id
                WHERE m.org_id = ? AND LOWER(m.email) = LOWER(?)
                  AND m.federation_removal_pending_at IS NULL
                LIMIT 1`,
            args: [target.orgId, target.userEmail],
          }));
        } catch (error) {
          if (!isMissingOrganizationTableError(error)) throw error;
          ({ rows } = await getDbExec().execute({
            sql: `SELECT role FROM org_members
                WHERE org_id = ? AND LOWER(email) = LOWER(?)
                  AND federation_removal_pending_at IS NULL
                LIMIT 1`,
            args: [target.orgId, target.userEmail],
          }));
        }
        const row = rows[0] as
          | {
              role?: unknown;
              identityAuthority?: unknown;
              identityId?: unknown;
            }
          | undefined;
        if (!row) return null;
        return {
          role: String(row.role ?? "member"),
          identityAuthority:
            typeof row.identityAuthority === "string" &&
            row.identityAuthority.trim()
              ? row.identityAuthority.trim()
              : null,
          identityId:
            typeof row.identityId === "string" && row.identityId.trim()
              ? row.identityId.trim()
              : null,
        };
      },
      { cacheIf: (member) => member !== null },
    );
  if (!memberRow) {
    return { isMember: false, effectiveRole: null };
  }

  const isFederatedOrg = Boolean(
    memberRow.identityAuthority || memberRow.identityId,
  );
  let resolvedRole = memberRow.role;
  if (isFederatedOrg) {
    const federated =
      await validateFederatedOrganizationMembershipForCurrentRequest({
        orgId: target.orgId,
        email: target.userEmail,
      });
    if (!federated.active) {
      return { isMember: false, effectiveRole: null };
    }
    resolvedRole = federated.role;
  }

  const effectiveRole = effectiveOrgMemberRole(
    resolvedRole,
    target.orgId,
    target.userEmail,
  );
  return {
    isMember: effectiveRole !== null,
    effectiveRole,
  };
}

function subjectRefForIdentity(userEmail: string, orgId: string): string {
  const service = parseServiceIdentityEmail(userEmail);
  if (service && service.orgId === orgId) {
    return formatOpenFgaSubject(
      "service_principal",
      `${service.orgId}/${service.serviceName}`,
    );
  }
  return formatOpenFgaSubject("user", userEmail.trim().toLowerCase());
}

function deny(
  reason: string,
  denialCode: AuthorizationDenialCode,
  extra?: Partial<ActionAccessDecision>,
): ActionAccessDecision {
  return {
    allowed: false,
    reason,
    denialCode,
    ...extra,
  };
}

export async function checkAction(
  config: ActionAccessConfig | undefined,
  args: unknown,
  ctx?: ActionRunContext,
  target?: ActionAccessTarget,
): Promise<ActionAccessDecision> {
  if (!config) return { allowed: true, reason: "No action access policy." };

  if (config.scope === "public") {
    if (config.permission || config.resource) {
      return deny(
        "Public actions cannot declare permission or resource requirements.",
        "invalid_policy",
      );
    }
    return { allowed: true, reason: "Public action." };
  }

  if (config.scope === "resource" && !config.resource) {
    return deny(
      "This action has an invalid resource access policy.",
      "invalid_policy",
    );
  }

  const identity = {
    ...normalizedIdentity(ctx),
    ...target,
  };
  const appId = identity.appId;
  const permission = config.permission?.trim() || undefined;

  if (config.scope === "authenticated") {
    if (!identity.userEmail) {
      return deny("An authenticated user is required.", "unauthenticated", {
        appId,
      });
    }
    if (!permission && !config.resource) {
      return { allowed: true, reason: "Authenticated caller.", appId };
    }
  }

  if (
    config.scope === "scoped-in-handler" &&
    !config.allowUnauthenticated &&
    !identity.userEmail
  ) {
    return deny("An authenticated user is required.", "unauthenticated", {
      appId,
    });
  }

  if (config.scope === "app" || permission) {
    if (!appId) {
      return deny(
        "This action has no resolved application identity.",
        "missing_app_identity",
        { permission },
      );
    }
    if (!identity.userEmail) {
      return deny("An authenticated user is required.", "unauthenticated", {
        appId,
        permission,
      });
    }
    const workspaceAppId = resolveWorkspaceAccessAppId(appId);
    const appAllowed = workspaceAppId
      ? await checkWorkspaceAppAccess(workspaceAppId, {
          email: identity.userEmail,
          orgId: identity.orgId,
        })
      : true;
    if (isWorkspaceAppAccessUnavailable(appAllowed)) {
      throw new AuthorizationUnavailableError(
        WORKSPACE_APP_ACCESS_UNAVAILABLE_MESSAGE,
        {
          reason: appAllowed.reason,
          provider: "workspace-directory",
          upstreamStatus: appAllowed.upstreamStatus,
          detail: appAllowed.detail,
        },
      );
    }
    if (!appAllowed) {
      return deny(
        `The ${appId} app is not available to this organization member.`,
        "app_entitlement",
        { appId, permission, approver: "org_admin" },
      );
    }
  }

  let membership: OrgMembershipCheck | undefined;
  const getMembership = async (): Promise<OrgMembershipCheck> => {
    membership ??= await verifyOrgMembership(identity);
    return membership;
  };

  if (config.scope === "org") {
    const check = await getMembership();
    if (!check.isMember) {
      return deny(
        "The caller is not an active member of this organization.",
        "org_membership",
        { appId, permission, approver: "org_admin" },
      );
    }
  }

  // Resolve resource access early when both permission and resource are declared
  // so resource owners can act on their own items without needing an app role.
  let preResolvedAccess: Awaited<ReturnType<typeof resolveAccess>> | undefined;
  let resourceId: string | undefined;
  if (config.resource) {
    const rawId = valueAtPath(args, config.resource.idFrom);
    if (typeof rawId !== "string" || !rawId.trim()) {
      return deny(
        `The action did not provide ${config.resource.idFrom} for ${config.resource.type}.`,
        "invalid_policy",
        { appId, permission },
      );
    }
    resourceId = rawId;
    preResolvedAccess = await resolveAccess(
      config.resource.type,
      resourceId,
      {
        userEmail: identity.userEmail ?? undefined,
        orgId: identity.orgId ?? undefined,
      },
      { skipResourceBody: true },
    );
  }

  const isOwnerBypass =
    Boolean(config.resource) &&
    config.allowOwnerBypass !== false &&
    preResolvedAccess?.role === "owner";

  let roles: string[] | undefined;
  let provider: "postgres-openfga" | "legacy" | undefined;
  let modelId: string | undefined;
  let trace: string[] | undefined;

  if (isOwnerBypass && permission && identity.orgId) {
    const orgMembership = await getMembership();
    if (!orgMembership.isMember) {
      return deny(
        "The caller is not an active member of this organization.",
        "org_membership",
        { appId, permission, approver: "org_admin" },
      );
    }
  }

  if (permission && !isOwnerBypass) {
    if (!identity.orgId || !identity.userEmail) {
      return deny(
        `The ${permission} permission requires an organization member.`,
        "org_membership",
        { appId, permission, approver: "org_admin" },
      );
    }

    const appRefId = appId ?? "";
    const manifestFragment = getRegisteredAppPermissions(appRefId);
    const hasManifestPerm = Boolean(
      manifestFragment && permission in manifestFragment.manifest.permissions,
    );
    const orgMembership = await getMembership();
    if (!orgMembership.isMember) {
      return deny(
        "The caller is not an active member of this organization.",
        "org_membership",
        { appId, permission, approver: "org_admin" },
      );
    }

    if (hasManifestPerm && manifestFragment) {
      const tuples = await readOrgAuthzTuples(identity.orgId);
      const legacyDescriptor = getRegisteredAppRoles(appRefId);
      const targetAppObject = formatOpenFgaObject(
        appTypeName(appRefId),
        appObjectId(identity.orgId, appRefId),
      );
      const hasAppTuples = tuples.some((t) => t.object === targetAppObject);
      const useManifestEngine = hasAppTuples || !legacyDescriptor;

      if (useManifestEngine) {
        provider = "postgres-openfga";
        const compiled = getCompiledWorkspaceAuthorizationModel();
        modelId = compiled.modelId;
        const isDelegatedA2A =
          getRequestContext()?.a2aIdentityAssurance === "org-member";

        if (
          manifestFragment.manifest.allowOrgAdmins &&
          !isDelegatedA2A &&
          (orgMembership.effectiveRole === "owner" ||
            orgMembership.effectiveRole === "admin")
        ) {
          trace = ["org_admin_role"];
        } else {
          const overrides = await getAppPermissionOverrides(
            appRefId,
            identity.orgId,
          );
          const overrideRoles = new Map(Object.entries(overrides)).get(
            permission,
          );
          const subjectRef = subjectRefForIdentity(
            identity.userEmail,
            identity.orgId,
          );
          if (overrideRoles !== undefined) {
            if (overrideRoles.length === 0) {
              return deny(
                `Requires the ${permission} permission in ${appRefId}.`,
                "app_permission",
                {
                  appId,
                  permission,
                  approver: "org_admin",
                  provider,
                  modelId,
                  trace: ["permission_override_empty"],
                },
              );
            }
            const results = await batchCheckAuthz(
              identity.orgId,
              overrideRoles.map((role) => ({
                user: subjectRef,
                relation: appRoleRelation(role),
                object: targetAppObject,
              })),
              { model: compiled.model },
            );
            const matched = results.find(
              (r) =>
                r.allowed &&
                !(
                  isDelegatedA2A &&
                  r.trace.some((step) => step.includes("#admin via "))
                ),
            );
            trace = matched?.trace ?? results.flatMap((r) => r.trace);
            if (!matched) {
              return deny(
                `Requires the ${permission} permission in ${appRefId}.`,
                "app_permission",
                {
                  appId,
                  permission,
                  approver: "org_admin",
                  provider,
                  modelId,
                  trace,
                },
              );
            }
          } else {
            const check = await checkAuthz(
              identity.orgId,
              {
                user: subjectRef,
                relation: appPermissionRelation(permission),
                object: targetAppObject,
              },
              { model: compiled.model },
            );
            trace = check.trace;
            const deniedByDelegationCap =
              isDelegatedA2A &&
              check.trace.some((step) => step.includes("#admin via "));
            if (!check.allowed || deniedByDelegationCap) {
              return deny(
                `Requires the ${permission} permission in ${appRefId}.`,
                "app_permission",
                {
                  appId,
                  permission,
                  approver: "org_admin",
                  provider,
                  modelId,
                  trace: check.trace,
                },
              );
            }
          }
        }
      }
    }

    if (!provider) {
      provider = "legacy";
      const descriptor = getRegisteredAppRoles(appRefId);
      if (!descriptor || !descriptor.permissions?.[permission]) {
        return deny(
          `The ${permission} permission is not declared by ${appRefId}.`,
          "invalid_policy",
          { appId, permission, provider },
        );
      }
      const policy = getRegisteredAppRolePolicy(appRefId);
      if (
        policy?.allowOrgAdmins &&
        (orgMembership.effectiveRole === "owner" ||
          orgMembership.effectiveRole === "admin")
      ) {
        roles = [];
      } else {
        const roleResult = await resolveAppRole(descriptor, {
          userEmail: identity.userEmail,
          orgId: identity.orgId,
        });
        if (roleResult.status === "assigned") {
          roles = roleResult.roles;
        } else if (
          roleResult.status === "unassigned" &&
          policy?.unassignedRole &&
          !roleResult.hasAssignments
        ) {
          roles = [policy.unassignedRole];
        } else {
          roles = [];
        }
        const overrides = await getAppPermissionOverrides(
          appRefId,
          identity.orgId,
        );
        const grants =
          overrides[permission] ?? descriptor.permissions[permission];
        if (!roles.some((role) => grants.includes(role))) {
          return deny(
            `Requires the ${permission} permission in ${appRefId}.`,
            "app_permission",
            {
              appId,
              permission,
              roles,
              approver: "org_admin",
              provider,
            },
          );
        }
      }
    }
  }

  let resourceRole: ActionResourceAccessLevel | undefined;
  if (config.resource && resourceId) {
    const level = config.resource.level ?? "viewer";
    if (
      !preResolvedAccess ||
      ROLE_RANK[preResolvedAccess.role] < ROLE_RANK[level]
    ) {
      return deny(
        `Requires ${level} access to ${config.resource.type} ${resourceId}.`,
        "resource_access",
        {
          appId,
          permission,
          roles,
          approver: "resource_owner",
          provider,
          modelId,
          ...(preResolvedAccess
            ? { resourceRole: preResolvedAccess.role }
            : {}),
        },
      );
    }
    resourceRole = preResolvedAccess.role;
  }

  return {
    allowed: true,
    reason: "The caller satisfies the action access policy.",
    appId,
    permission,
    roles,
    resourceRole,
    provider,
    modelId,
    trace,
  };
}

export async function assertActionAccess(
  config: ActionAccessConfig | undefined,
  args: unknown,
  ctx?: ActionRunContext,
): Promise<ActionAccessDecision> {
  const decision = await checkAction(config, args, ctx);
  if (!decision.allowed) {
    throw new ForbiddenError(decision.reason, {
      denialCode: decision.denialCode,
      approver: decision.approver,
    });
  }
  return decision;
}

registerActionAccessChecker(assertActionAccess);
