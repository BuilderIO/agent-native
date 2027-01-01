import type { DbExec } from "../db/client.js";
import { DEFAULT_DB_SCHEMA } from "../db/schema-name.js";
import {
  IDENTITY_COLUMNS_SETTING_PREFIX,
  IDENTITY_SCHEMA_COLUMNS_QUERY,
  extractOwnedSchemasFromSettingsKeys,
  filterOwnedIdentitySchemaRows,
  parsePersistedIdentityColumnsRows,
  resolveIdentityColumns,
  type AppIdentityColumn,
} from "../identity/rekey.js";
import { DATABASE_IDENTITY_SETTING_KEY } from "../server/database-identity.js";

function lazyFunction<TModule, TKey extends keyof TModule>(
  load: () => Promise<TModule>,
  name: TKey,
): TModule[TKey] {
  return ((...args: any[]) =>
    load().then((module) => {
      const implementation = module[name];
      if (typeof implementation !== "function") {
        throw new Error(`Org export ${String(name)} is not callable`);
      }
      return Reflect.apply(implementation, undefined, args);
    })) as TModule[TKey];
}

const loadOrgContext = () => import("./context.js");
const loadOrgFederation = () => import("./federation.js");
const loadOrgHandlers = () => import("./handlers.js");
const loadOrgAppRolesHandlers = () => import("./app-roles-handlers.js");
const loadOrgEnterpriseHandlers = () => import("./enterprise-auth-handlers.js");
const loadOrgPlugin = () => import("./plugin.js");

export type {
  OrgRole,
  OrgContext,
  OrgSummary,
  OrgInvitationSummary,
  OrgPendingRemoval,
  OrgInfo,
  OrgMember,
  OrgDeactivatedMember,
  OrgPendingInvitation,
  RequiredAuthProvider,
  WorkspaceAppDefaultVisibility,
} from "./types.js";

export {
  SIGN_IN_METHOD_ENV_VARS,
  type OrgSignInMethods,
  type SocialSignInMethod,
} from "./sign-in-methods.js";

export {
  canInviteOrgMembers,
  canInviteOrgMembersUnderPolicy,
  canManageOrg,
  canManageOrgA2ASecret,
  canManageOrgDomain,
  orgRoleAtLeast,
  orgRoleRank,
  type OrgInvitationPolicy,
  type OrgMemberInvitationMode,
} from "./permissions.js";
const loadOrgInvitationPolicy = () => import("./invitation-policy.js");
export const canRoleInviteInOrg = lazyFunction(
  loadOrgInvitationPolicy,
  "canRoleInviteInOrg",
);
export const readOrgInvitationPolicy = lazyFunction(
  loadOrgInvitationPolicy,
  "readOrgInvitationPolicy",
);

export const getOrgContext = lazyFunction(loadOrgContext, "getOrgContext");
export const getOrgDomain = lazyFunction(loadOrgContext, "getOrgDomain");
export const getOrgA2ASecret = lazyFunction(loadOrgContext, "getOrgA2ASecret");
export const getA2ASecretByDomain = lazyFunction(
  loadOrgContext,
  "getA2ASecretByDomain",
);
export const isSoleOrgDomain = lazyFunction(loadOrgContext, "isSoleOrgDomain");
export const resolveOrgByDomain = lazyFunction(
  loadOrgContext,
  "resolveOrgByDomain",
);
export const lookupOrgByDomain = lazyFunction(
  loadOrgContext,
  "lookupOrgByDomain",
);
export const resolveOrgIdForEmail = lazyFunction(
  loadOrgContext,
  "resolveOrgIdForEmail",
);
export const resolveActiveOrgIdForStorageCredential = lazyFunction(
  loadOrgContext,
  "resolveActiveOrgIdForStorageCredential",
);
export const createOrganization = lazyFunction(
  loadOrgContext,
  "createOrganization",
);

export {
  implicitServiceOrgRole,
  parseServiceIdentityEmail,
} from "./service-identity.js";
export { verifiedChannelMemberOrgRole } from "../a2a/channel-requester.js";

export { acceptPendingInvitationsForEmail } from "./accept-pending.js";
export type { AcceptPendingResult } from "./accept-pending.js";

export { autoJoinDomainMatchingOrgs } from "./auto-join-domain.js";
export type { AutoJoinDomainResult } from "./auto-join-domain.js";
export { registerSignupAdmission } from "./signup-policies.js";
export type {
  SignupAdmissionDecision,
  SignupAdmissionPolicy,
  SignupAdmissionRequest,
} from "./signup-policies.js";
export { setActiveOrgId } from "./active-org.js";
export { invalidateMemberOrgCaches } from "./request-org-cache.js";
export { isMissingOrganizationTableError } from "./membership.js";
export {
  isWorkspaceAccessRecordFailure,
  workspaceAppAccessFailure,
  workspaceAccessFailureDiagnostic,
} from "./workspace-app-access-outcome.js";
export {
  offboardMember,
  registerOffboardPrepareHook,
} from "../identity/offboard.js";
export type {
  OffboardMemberOptions,
  OffboardMemberResult,
  OffboardPrepareHook,
} from "../identity/offboard.js";
export { registerIdentityColumns } from "../identity/rekey.js";
export type {
  AppIdentityColumn,
  IdentityEmailChange,
  IdentityOffboard,
  IdentityOrgScope,
} from "../identity/rekey.js";

/** Validate a migrated app database after its identity policies are registered. */
export async function assertIdentityColumnsRegistered(
  db: DbExec,
): Promise<void> {
  // raw-sql-ok: this imported fragment contains only the fixed schema query shared with rekey.
  const { rows } = await db.execute(IDENTITY_SCHEMA_COLUMNS_QUERY);
  const settingsCols = new Set(
    rows
      .filter((row) => {
        const schema =
          typeof row.table_schema === "string" && row.table_schema
            ? row.table_schema
            : DEFAULT_DB_SCHEMA;
        return schema === DEFAULT_DB_SCHEMA && row.table_name === "settings";
      })
      .map((row) => String(row.column_name ?? "")),
  );
  let persisted: AppIdentityColumn[] = [];
  const ownedKeys: string[] = [];
  if (settingsCols.has("key") && settingsCols.has("value")) {
    const settingsRes = await db.execute({
      sql: `SELECT key, value FROM public.settings WHERE key LIKE ? OR key LIKE ?`,
      args: [
        `${IDENTITY_COLUMNS_SETTING_PREFIX}%`,
        `${DATABASE_IDENTITY_SETTING_KEY}:%`,
      ],
    });
    const settingsRows = settingsRes.rows as Array<Record<string, unknown>>;
    const policyRows = settingsRows.filter((row) =>
      String(row.key ?? "").startsWith(IDENTITY_COLUMNS_SETTING_PREFIX),
    );
    persisted = parsePersistedIdentityColumnsRows(policyRows);
    for (const row of settingsRows) ownedKeys.push(String(row.key ?? ""));
  }
  const ownedSchemas = extractOwnedSchemasFromSettingsKeys(ownedKeys);
  resolveIdentityColumns(
    filterOwnedIdentitySchemaRows(rows, ownedSchemas),
    persisted,
  );
}
export {
  checkWorkspaceAppAccess,
  checkWorkspaceAppAccessFromRows,
  checkWorkspaceAppAccessFromRowsOutcome,
  claimWorkspaceAppForOrganization,
  isStandaloneDispatchRuntime,
  isWorkspaceAppAccessAllowed,
  isWorkspaceAppAccessUnavailable,
  type WorkspaceAppAccessCheck,
  type WorkspaceAppAccessOutcome,
  type WorkspaceAppAccessUnavailable,
} from "./workspace-app-access.js";

export {
  defineAppRoles,
  getRegisteredAppRoles,
  listRegisteredAppRoles,
  listAppMemberRoles,
  resolveAppRole,
  setAppMemberRole,
  setAppMemberRoles,
  applyInvitationAppRoles,
  getAppPermissionOverrides,
  setAppPermissionRoles,
  resolveAppAuthorizationContext,
} from "./app-roles.js";
export type {
  AppRoles,
  AppRolesDescriptor,
  AppRoleCaller,
  AppPermissionPolicy,
  AppRoleLookup,
  AppMemberRoleRow,
  AppAuthorizationContext,
} from "./app-roles.js";

export { ORG_MIGRATIONS } from "./migrations.js";

export {
  CROSS_APP_ORG_FEDERATION_FLAG,
  CROSS_APP_ORG_FEDERATION_SCOPE,
} from "./feature-flags.js";

export const withFederatedMembershipSnapshot = lazyFunction(
  loadOrgFederation,
  "withFederatedMembershipSnapshot",
);
export const addFederatedOrganizationMember = lazyFunction(
  loadOrgFederation,
  "addFederatedOrganizationMember",
);
export const provisionFederatedOrganization = lazyFunction(
  loadOrgFederation,
  "provisionFederatedOrganization",
);
export const revokeFederatedOrganizationMember = lazyFunction(
  loadOrgFederation,
  "revokeFederatedOrganizationMember",
);
export const syncOrganizationToIdentityHub = lazyFunction(
  loadOrgFederation,
  "syncOrganizationToIdentityHub",
);
export const validateFederatedOrganizationMembership = lazyFunction(
  loadOrgFederation,
  "validateFederatedOrganizationMembership",
);
export const validateFederatedOrganizationMembershipForCurrentRequest =
  lazyFunction(
    loadOrgFederation,
    "validateFederatedOrganizationMembershipForCurrentRequest",
  );
export const updateFederatedOrganizationMemberRole = lazyFunction(
  loadOrgFederation,
  "updateFederatedOrganizationMemberRole",
);
export type {
  FederatedOrganizationIdentity,
  FederatedMembershipValidation,
  FederatedOrganizationSyncInput,
} from "./federation.js";

export {
  getRequiredAuthProviderForEmail,
  getRequiredAuthProviderForOrg,
  isGoogleSignInRequiredForEmail,
  setRequiredAuthProvider,
} from "./auth-policy.js";

export const createOrgPlugin: (typeof import("./plugin.js"))["createOrgPlugin"] =
  ((...args: any[]) =>
    (...nitroArgs: any[]) =>
      loadOrgPlugin().then(({ createOrgPlugin }) => {
        const plugin = Reflect.apply(createOrgPlugin, undefined, args) as (
          ...args: any[]
        ) => unknown;
        return Reflect.apply(plugin, undefined, nitroArgs);
      })) as (typeof import("./plugin.js"))["createOrgPlugin"];
export const defaultOrgPlugin = createOrgPlugin();

export {
  organizations,
  orgMembers,
  orgInvitations,
  appMemberRoles,
  appPermissionOverrides,
  orgScimMemberships,
  workspaceApps,
  workspaceAppShares,
} from "./schema.js";

export const listSSOProvidersHandler = lazyFunction(
  loadOrgEnterpriseHandlers,
  "listSSOProvidersHandler",
);
export const createSSOProviderHandler = lazyFunction(
  loadOrgEnterpriseHandlers,
  "createSSOProviderHandler",
);
export const verifySSOProviderHandler = lazyFunction(
  loadOrgEnterpriseHandlers,
  "verifySSOProviderHandler",
);
export const deleteSSOProviderHandler = lazyFunction(
  loadOrgEnterpriseHandlers,
  "deleteSSOProviderHandler",
);
export const getSCIMHandler = lazyFunction(
  loadOrgEnterpriseHandlers,
  "getSCIMHandler",
);
export const createSCIMHandler = lazyFunction(
  loadOrgEnterpriseHandlers,
  "createSCIMHandler",
);
export const deleteSCIMHandler = lazyFunction(
  loadOrgEnterpriseHandlers,
  "deleteSCIMHandler",
);

export const getMyOrgHandler = lazyFunction(loadOrgHandlers, "getMyOrgHandler");
export const createOrgHandler = lazyFunction(
  loadOrgHandlers,
  "createOrgHandler",
);
export const updateOrgHandler = lazyFunction(
  loadOrgHandlers,
  "updateOrgHandler",
);
export const switchOrgHandler = lazyFunction(
  loadOrgHandlers,
  "switchOrgHandler",
);
export const listMembersHandler = lazyFunction(
  loadOrgHandlers,
  "listMembersHandler",
);
export const removeMemberHandler = lazyFunction(
  loadOrgHandlers,
  "removeMemberHandler",
);
export const retryPendingFederatedRemovalHandler = lazyFunction(
  loadOrgHandlers,
  "retryPendingFederatedRemovalHandler",
);
export const changeMemberRoleHandler = lazyFunction(
  loadOrgHandlers,
  "changeMemberRoleHandler",
);
export const listInvitationsHandler = lazyFunction(
  loadOrgHandlers,
  "listInvitationsHandler",
);
export const createInvitationHandler: (typeof import("./handlers.js"))["createInvitationHandler"] =
  lazyFunction(loadOrgHandlers, "createInvitationHandler");
export const inviteOrganizationAdmin: (typeof import("./invite-organization-admin.js"))["inviteOrganizationAdmin"] =
  lazyFunction(
    () => import("./invite-organization-admin.js"),
    "inviteOrganizationAdmin",
  );
export const sendOrgInvitationEmail: (typeof import("./handlers.js"))["sendOrgInvitationEmail"] =
  lazyFunction(loadOrgHandlers, "sendOrgInvitationEmail");
export const acceptInvitationHandler = lazyFunction(
  loadOrgHandlers,
  "acceptInvitationHandler",
);
export const cancelInvitationHandler = lazyFunction(
  loadOrgHandlers,
  "cancelInvitationHandler",
);
export const setA2ASecretHandler = lazyFunction(
  loadOrgHandlers,
  "setA2ASecretHandler",
);
export const syncA2ASecretHandler = lazyFunction(
  loadOrgHandlers,
  "syncA2ASecretHandler",
);
export const receiveA2ASecretHandler = lazyFunction(
  loadOrgHandlers,
  "receiveA2ASecretHandler",
);
export const setRequiredAuthProviderHandler = lazyFunction(
  loadOrgHandlers,
  "setRequiredAuthProviderHandler",
);
export const setWorkspaceAppDefaultVisibilityHandler = lazyFunction(
  loadOrgHandlers,
  "setWorkspaceAppDefaultVisibilityHandler",
);
export const setOrgInvitationPolicyHandler = lazyFunction(
  loadOrgHandlers,
  "setOrgInvitationPolicyHandler",
);
export const setOrgVisualIdentityHandler = lazyFunction(
  loadOrgHandlers,
  "setOrgVisualIdentityHandler",
);

export const listAppRolesHandler = lazyFunction(
  loadOrgAppRolesHandlers,
  "listAppRolesHandler",
);
export const setAppRoleHandler = lazyFunction(
  loadOrgAppRolesHandlers,
  "setAppRoleHandler",
);

export {
  FREE_EMAIL_PROVIDER_DOMAINS,
  isFreeEmailProvider,
} from "./free-email-providers.js";

export { isOrgMember } from "./membership.js";
