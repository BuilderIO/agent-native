import { and, eq, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { drizzle as drizzleProxy } from "drizzle-orm/pg-proxy";

import { verifiedChannelMemberOrgRole } from "../a2a/channel-requester.js";
import { getScopedDbExec, withDbExec, type DbExec } from "../db/client.js";
import { evaluateFeatureFlagStrict } from "../feature-flags/store.js";
import { CROSS_APP_ORG_FEDERATION_FLAG } from "../org/feature-flags.js";
import { orgMembers, organizations } from "../org/schema.js";
import { implicitServiceOrgRole } from "../org/service-identity.js";
import {
  getRequestAuthCapability,
  getRequestContext,
  getRequestUserEmail,
  getRequestOrgId,
} from "../server/request-context.js";
import {
  workspaceUserGroupsIncludeUser,
  workspaceUserGroupsTable,
} from "../workspace-connections/groups.js";
import { ForbiddenError } from "./errors.js";
import {
  listShareableResources,
  requireShareableResource,
  type ShareableResourceRegistration,
} from "./registry.js";
export { ForbiddenError } from "./errors.js";
import {
  LINK_PRINCIPAL_ID,
  LINK_PRINCIPAL_TYPE,
  LINK_ROLES,
  ROLE_RANK,
  type ShareRole,
  type Visibility,
} from "./schema.js";

function findRegistrationByTable(
  resourceTable: any,
): ShareableResourceRegistration | undefined {
  for (const reg of listShareableResources()) {
    if (reg.resourceTable === resourceTable) return reg;
  }
  return undefined;
}

/**
 * Thrown by `assertAccess` when the caller could open the resource but it is
 * soft-deleted, so "in the trash" stays distinguishable from "no access".
 * It extends ForbiddenError so existing not-found handling still applies.
 */
export class TrashedResourceError extends ForbiddenError {
  constructor(message: string) {
    super(message);
    this.name = "TrashedResourceError";
  }
}

function isStamped(
  reg: ShareableResourceRegistration,
  resource: Record<string, unknown>,
) {
  const column = reg.deletedAtColumn;
  return column !== undefined && resource[column] != null;
}

export interface AccessContext {
  transaction?: DbExec;
  userEmail?: string;
  orgId?: string;
  authCapability?: string;
  federationMembershipValidated?: boolean;
}

export function currentAccess(): AccessContext {
  return {
    userEmail: getRequestUserEmail(),
    orgId: getRequestOrgId(),
    authCapability: getRequestAuthCapability(),
    federationMembershipValidated:
      getRequestContext()?.federationMembershipValidated,
  };
}

export function resolveRegisteredAccessContext(
  reg: ShareableResourceRegistration | undefined,
  ctx: AccessContext,
): AccessContext {
  if (!reg?.resolveAccessContext) return ctx;
  const resolved = reg.resolveAccessContext(ctx);
  const preserved = ctx.authCapability
    ? {
        ...resolved,
        authCapability: ctx.authCapability,
        ...(ctx.federationMembershipValidated === undefined
          ? {}
          : {
              federationMembershipValidated: ctx.federationMembershipValidated,
            }),
      }
    : ctx.federationMembershipValidated === undefined
      ? resolved
      : {
          ...resolved,
          federationMembershipValidated: ctx.federationMembershipValidated,
        };
  return ctx.transaction
    ? { ...preserved, transaction: ctx.transaction }
    : preserved;
}

function normalizeEmailForAccess(email: string | undefined): string | null {
  const normalized = email?.trim().toLowerCase();
  return normalized || null;
}

function emailColumnMatches(column: any, email: string): SQL {
  return sql`lower(${column}) = ${email}`;
}

function orgMembershipScope(ctx: AccessContext, orgId: string): SQL {
  const requestContext = getRequestContext();
  const serviceIdentity = requestContext?.verifiedServiceIdentity;
  const normalizedUserEmail = normalizeEmailForAccess(ctx.userEmail);
  if (serviceIdentity) {
    if (
      normalizeEmailForAccess(serviceIdentity.userEmail) !==
        normalizedUserEmail ||
      serviceIdentity.orgId !== orgId ||
      requestContext.orgId !== orgId ||
      ctx.orgId !== orgId ||
      !implicitServiceOrgRole({
        email: serviceIdentity.userEmail,
        orgId,
        requestOrgId: requestContext.orgId,
      })
    ) {
      return sql`1=0`;
    }
    return sql`exists (
      select 1 from organizations as service_org
      where service_org.id = ${orgId}
        and coalesce(trim(service_org.identity_authority), '') = ''
        and coalesce(trim(service_org.identity_id), '') = ''
    )`;
  }

  if (
    implicitServiceOrgRole({
      email: ctx.userEmail,
      orgId,
      requestOrgId: ctx.orgId,
    })
  ) {
    const federationGuard =
      ctx.federationMembershipValidated === true
        ? sql`1=1`
        : sql`not exists (
            select 1 from organizations as federation_org
            where federation_org.id = ${orgId}
              and (
                coalesce(trim(federation_org.identity_authority), '') <> ''
                or coalesce(trim(federation_org.identity_id), '') <> ''
              )
          )`;
    return sql`exists (
      select 1 from org_members as service_alias_member
      where service_alias_member.org_id = ${orgId}
        and lower(service_alias_member.email) = ${normalizedUserEmail}
        and service_alias_member.federation_removal_pending_at is null
    ) and ${federationGuard}`;
  }

  return sql`1=1`;
}

export async function hasCurrentOrgMembership(
  reg: Pick<ShareableResourceRegistration, "getDb">,
  memberOrgId: string,
  email: string,
  ctx: AccessContext,
): Promise<boolean> {
  const normalizedEmail = normalizeEmailForAccess(email);
  if (!memberOrgId || !normalizedEmail) return false;
  if (verifiedChannelMemberOrgRole(normalizedEmail, memberOrgId)) return true;
  const transaction = ctx.transaction ?? getScopedDbExec();
  const membershipContext = transaction ? { ...ctx, transaction } : ctx;
  return inAccessTransaction(membershipContext, async () => {
    const requestContext = getRequestContext();
    const verifiedServiceIdentity = requestContext?.verifiedServiceIdentity;
    const db = transaction
      ? drizzleProxy(async (query, params) => {
          const result = await transaction.execute({
            sql: query,
            args: params,
          });
          return { rows: result.rows.map((row) => Object.values(row)) };
        })
      : (reg.getDb() as any);
    const verifiedLocalService =
      normalizeEmailForAccess(requestContext?.userEmail) === normalizedEmail &&
      normalizeEmailForAccess(verifiedServiceIdentity?.userEmail) ===
        normalizedEmail &&
      implicitServiceOrgRole({
        email: verifiedServiceIdentity?.userEmail,
        orgId: memberOrgId,
        requestOrgId: requestContext?.orgId,
      }) &&
      verifiedServiceIdentity?.orgId === memberOrgId;

    const loadOrganization = async (): Promise<{
      identityAuthority: string | null;
      identityId: string | null;
    }> => {
      const [organization] = await db
        .select({
          identityAuthority: organizations.identityAuthority,
          identityId: organizations.identityId,
        })
        .from(organizations)
        .where(eq(organizations.id, memberOrgId))
        .limit(1);
      if (!organization) {
        throw new Error(
          "Organization metadata is unavailable for access validation",
        );
      }
      return organization;
    };
    let organization:
      | { identityAuthority: string | null; identityId: string | null }
      | undefined;
    if (verifiedLocalService) {
      organization = await loadOrganization();
      if (
        !organization.identityAuthority?.trim() &&
        !organization.identityId?.trim()
      ) {
        return true;
      }
    }

    const rows = await db
      .select({ id: orgMembers.id })
      .from(orgMembers)
      .where(
        and(
          eq(orgMembers.orgId, memberOrgId),
          emailColumnMatches(orgMembers.email, normalizedEmail),
          isNull(orgMembers.federationRemovalPendingAt),
        ),
      )
      .limit(1);
    if (rows.length === 0) return false;
    organization ??= await loadOrganization();
    if (
      !organization.identityAuthority?.trim() &&
      !organization.identityId?.trim()
    ) {
      return true;
    }
    if (
      !(await evaluateFeatureFlagStrict(CROSS_APP_ORG_FEDERATION_FLAG.key, {
        userEmail: normalizedEmail,
        userKey: normalizedEmail,
        orgId: memberOrgId,
        transaction,
      }))
    ) {
      return true;
    }
    const { validateFederatedOrganizationMembershipForCurrentRequest } =
      await import("../org/federation.js");
    const validation =
      await validateFederatedOrganizationMembershipForCurrentRequest({
        orgId: memberOrgId,
        email: normalizedEmail,
      });
    return validation.active;
  });
}

export function accessFilter(
  resourceTable: any,
  sharesTable: any,
  rawCtx: AccessContext = currentAccess(),
  minRole: ShareRole = "viewer",
  options: { includePublic?: boolean; includeDeleted?: boolean } = {},
): SQL {
  const reg = findRegistrationByTable(resourceTable);
  const ctx = resolveRegisteredAccessContext(reg, rawCtx);
  const { userEmail, orgId } = ctx;
  const normalizedUserEmail = normalizeEmailForAccess(userEmail);
  const publicAllowed = reg?.allowPublic !== false;
  const includePublic = (options.includePublic ?? false) && publicAllowed;
  const clauses: SQL[] = [];
  // A resource-specific manager callback cannot be evaluated by this SQL
  // filter, so admin queries must not admit raw share roles for that policy.
  const shareRoleFilter =
    minRole === "admin" && reg?.canManageAccess
      ? sql`1=0`
      : minRoleSql(minRole);
  const orgMembership = orgId ? orgMembershipScope(ctx, orgId) : sql`1=1`;

  if (normalizedUserEmail) {
    clauses.push(
      and(
        emailColumnMatches(resourceTable.ownerEmail, normalizedUserEmail),
        ownerScopeFilter(reg, resourceTable, ctx),
      )!,
    );
  }
  if (minRole === "viewer") {
    if (includePublic) {
      clauses.push(eq(resourceTable.visibility, "public"));
    }
    if (orgId) {
      clauses.push(
        and(
          eq(resourceTable.visibility, "org"),
          eq(resourceTable.orgId, orgId),
          orgMembership,
        )!,
      );
    }
  }
  if (normalizedUserEmail) {
    const shareScope = restrictedShareScopeSql(reg, resourceTable, ctx);
    clauses.push(
      sql`exists (select 1 from ${sharesTable}
                  where ${sharesTable.resourceId} = ${resourceTable.id}
                    and ${sharesTable.principalType} = 'user'
                    and lower(${sharesTable.principalId}) = ${normalizedUserEmail}
                    and ${shareScope}
                    and ${shareRoleFilter})`,
    );
  }
  if (orgId) {
    const shareScope = restrictedShareScopeSql(reg, resourceTable, ctx);
    clauses.push(
      sql`exists (select 1 from ${sharesTable}
                  where ${sharesTable.resourceId} = ${resourceTable.id}
                    and ${sharesTable.principalType} = 'org'
                    and ${sharesTable.principalId} = ${orgId}
                    and ${orgMembership}
                    and ${shareScope}
                    and ${shareRoleFilter})`,
    );
  }

  if (reg?.supportsGroupShares && normalizedUserEmail && orgId) {
    const groupTable = sql.raw(workspaceUserGroupsTable());
    const federationGuard =
      ctx.federationMembershipValidated === true
        ? sql`1=1`
        : sql`not exists (
            select 1 from organizations as federation_org
            where federation_org.id = ${resourceTable.orgId}
              and (
                coalesce(trim(federation_org.identity_authority), '') <> ''
                or coalesce(trim(federation_org.identity_id), '') <> ''
              )
          )`;
    const groupMemberPredicate = sql`exists (
          select 1
          from jsonb_array_elements_text(
            workspace_group.member_emails_json::jsonb
          ) as group_member(email)
          where lower(group_member.email) = ${normalizedUserEmail}
        )`;
    clauses.push(
      sql`exists (select 1 from ${sharesTable}
                  where ${sharesTable.resourceId} = ${resourceTable.id}
                    and ${sharesTable.principalType} = 'group'
                    and ${shareRoleFilter}
                    and exists (
                      select 1 from ${groupTable} as workspace_group
                      where workspace_group.id = ${sharesTable.principalId}
                        and workspace_group.org_id = ${resourceTable.orgId}
                        and workspace_group.org_id = ${orgId}
                        and ${orgMembership}
                        and ${federationGuard}
                        and exists (
                          select 1 from ${orgMembers} as workspace_member
                          where workspace_member.org_id = workspace_group.org_id
                            and lower(workspace_member.email) = ${normalizedUserEmail}
                            and workspace_member.federation_removal_pending_at is null
                        )
                        and ${groupMemberPredicate}
                    ))`,
    );
  }

  const visible = or(...clauses) ?? sql`1=0`;
  return reg?.deletedAtColumn && !options.includeDeleted
    ? sql`(${isNull(resourceTable[reg.deletedAtColumn])} and ${visible})`
    : visible;
}

function ownerScopeFilter(
  reg: ShareableResourceRegistration | undefined,
  resourceTable: any,
  ctx: AccessContext,
): SQL {
  if (reg?.ownerAccessIgnoresOrg === true) return sql`1=1`;
  if (ctx.orgId) {
    return or(
      eq(resourceTable.orgId, ctx.orgId),
      sql`${resourceTable.orgId} IS NULL`,
    )!;
  }
  return sql`${resourceTable.orgId} IS NULL`;
}

function ownerMatchesActiveScope(
  reg: ShareableResourceRegistration | undefined,
  resource: any,
  ctx: AccessContext,
): boolean {
  if (reg?.ownerAccessIgnoresOrg === true) return true;
  const resourceOrgId = resource?.orgId ?? null;
  if (!resourceOrgId) return true;
  return ctx.orgId === resourceOrgId;
}

function minRoleSql(minRole: ShareRole): SQL {
  if (minRole === "viewer") {
    return sql`1=1`;
  }
  if (minRole === "commenter") {
    return sql`role in ('commenter','editor','admin')`;
  }
  if (minRole === "editor") {
    return sql`role in ('editor','admin')`;
  }
  return sql`role = 'admin'`;
}

function restrictedShareScopeSql(
  reg: ShareableResourceRegistration | undefined,
  resourceTable: any,
  ctx: AccessContext,
): SQL {
  if (reg?.requireOrgMemberForUserShares !== true) return sql`1=1`;
  if (!ctx.orgId) return sql`1=0`;
  return eq(resourceTable.orgId, ctx.orgId);
}

function explicitSharesAllowedForResource(
  reg: ShareableResourceRegistration,
  resource: any,
  ctx: AccessContext,
): boolean {
  if (reg.requireOrgMemberForUserShares !== true) return true;
  const resourceOrgId = resource?.orgId ?? null;
  return !!resourceOrgId && !!ctx.orgId && resourceOrgId === ctx.orgId;
}

export interface ResolvedAccess {
  role: "owner" | ShareRole;
  resource: any;
}

/**
 * Minimal resource shape returned when a caller opts into a projected access
 * load via `{ skipResourceBody: true }`. Contains exactly the columns the
 * access-decision logic itself reads — identity, ownership, org scope, and
 * visibility, plus any columns the registration's availability rule reads —
 * never a resource type's heavy body columns (`data`, `content`, and similar
 * blobs).
 */
export interface AccessProjectedResource {
  id: string;
  ownerEmail: string;
  orgId: string | null;
  visibility: Visibility;
}

export interface ResolvedAccessProjected {
  role: "owner" | ShareRole;
  resource: AccessProjectedResource;
}

export interface ResolveAccessOptions {
  skipResourceBody?: boolean;
  includeDeleted?: boolean;
}

async function publicAccessRoleForResource(
  reg: ShareableResourceRegistration,
  resource: any,
  ctx: AccessContext,
): Promise<ShareRole> {
  const roleResolver = reg.publicAccessRole;
  if (!roleResolver) return "viewer";
  return typeof roleResolver === "function"
    ? await roleResolver(resource, ctx)
    : roleResolver;
}

async function capabilityAccessRoleForResource(
  reg: ShareableResourceRegistration,
  resource: Record<string, unknown>,
  ctx: AccessContext,
): Promise<ShareRole | null> {
  if (!reg.capabilityAccessRole || !ctx.authCapability) return null;
  return (
    (await reg.capabilityAccessRole(resource, {
      userEmail: ctx.userEmail,
      orgId: ctx.orgId,
      authCapability: ctx.authCapability,
    })) ?? null
  );
}

/** The "Anyone with the link" role, for signed-in callers only. */
async function linkShareRole(
  reg: ShareableResourceRegistration,
  resourceId: string,
  ctx: AccessContext,
  batch?: AccessBatch,
): Promise<ShareRole | null> {
  if (!normalizeEmailForAccess(ctx.userEmail)) return null;
  const row = batch
    ? batch.shares
        .get(resourceId)
        ?.find((share) => share.principalType === LINK_PRINCIPAL_TYPE)
    : (
        await reg
          .getDb()
          .select({ role: reg.sharesTable.role })
          .from(reg.sharesTable)
          .where(
            and(
              eq(reg.sharesTable.resourceId, resourceId),
              eq(reg.sharesTable.principalType, LINK_PRINCIPAL_TYPE),
              eq(reg.sharesTable.principalId, LINK_PRINCIPAL_ID),
            ),
          )
          .limit(1)
      )[0];
  if (!row) return null;
  const role = row.role as ShareRole;
  return (LINK_ROLES as readonly ShareRole[]).includes(role)
    ? role
    : "commenter";
}

function higherShareRole(a: ShareRole, b: ShareRole | null): ShareRole {
  if (!b) return a;
  return ROLE_RANK[b] > ROLE_RANK[a] ? b : a;
}

function columnName(column: unknown): string | null {
  const candidate = column as
    | {
        name?: unknown;
        config?: { name?: unknown };
        _: { name?: unknown };
      }
    | undefined;
  const name = candidate?.name ?? candidate?.config?.name ?? candidate?._?.name;
  return typeof name === "string" && name ? name : null;
}

function missingColumnName(err: unknown): string | null {
  let current = err as
    | { code?: unknown; message?: unknown; cause?: unknown }
    | undefined;
  for (let attempt = 0; current && attempt < 4; attempt++) {
    const code = typeof current.code === "string" ? current.code : "";
    const message = typeof current.message === "string" ? current.message : "";
    if (code === "42703" || /column .* does not exist/i.test(message)) {
      return message.match(/column ["']?([\w.]+)["']?/i)?.[1] ?? null;
    }
    current =
      current.cause && typeof current.cause === "object"
        ? (current.cause as typeof current)
        : undefined;
  }
  return null;
}

function selectExistingColumns(
  columns: Record<string, unknown>,
  omittedColumnNames: Set<string>,
): Record<string, unknown> {
  const selection: Record<string, unknown> = {};
  for (const [key, column] of Object.entries(columns)) {
    const name = columnName(column);
    if (!name || omittedColumnNames.has(name)) continue;
    selection[key] = column;
  }
  return selection;
}

function projectedAccessColumns(
  reg: ShareableResourceRegistration,
): Record<string, unknown> {
  const resourceTable = reg.resourceTable;
  const columns: Record<string, unknown> = {
    id: resourceTable.id,
    ownerEmail: resourceTable.ownerEmail,
    orgId: resourceTable.orgId,
    visibility: resourceTable.visibility,
  };
  for (const key of [
    ...(reg.availability?.columns ?? []),
    ...(reg.fallbackAccessContext?.columns ?? []),
    ...(reg.deletedAtColumn ? [reg.deletedAtColumn] : []),
  ]) {
    if (resourceTable[key]) columns[key] = resourceTable[key];
  }
  return columns;
}

/**
 * Whether a loaded row passes its registration's availability rule. A row
 * loaded without an availability column (an older schema) counts as
 * available, the same as a registration without a rule.
 */
export function isResourceAvailable(
  reg: ShareableResourceRegistration,
  resource: any,
): boolean {
  if (isStamped(reg, resource)) return false;
  if (!reg.availability) return true;
  if (reg.availability.columns.some((column) => !(column in resource))) {
    return true;
  }
  return reg.availability.isAvailable(resource);
}

function hasDynamicPublicAccessRoleResolver(
  reg: ShareableResourceRegistration,
): boolean {
  return (
    typeof reg.publicAccessRole === "function" || !!reg.capabilityAccessRole
  );
}

interface AccessRow {
  id: string;
  orgId?: string | null;
  [column: string]: unknown;
}

async function loadRowsForAccess(
  reg: ShareableResourceRegistration,
  where: SQL,
  options: ResolveAccessOptions = {},
): Promise<AccessRow[]> {
  const db = reg.getDb();
  // Hooks that receive the row may read any column, so they get all of it.
  const useProjection =
    options.skipResourceBody === true &&
    !hasDynamicPublicAccessRoleResolver(reg) &&
    !reg.canManageAccess;
  const projectedColumns = useProjection ? projectedAccessColumns(reg) : null;
  const omittedColumnNames = new Set<string>();

  for (let attempt = 0; attempt < 12; attempt++) {
    try {
      const query =
        !projectedColumns && omittedColumnNames.size === 0
          ? db.select()
          : db.select(
              selectExistingColumns(
                projectedColumns ?? reg.resourceTable,
                omittedColumnNames,
              ),
            );
      return await query.from(reg.resourceTable).where(where);
    } catch (err) {
      const missing = missingColumnName(err);
      if (!missing || omittedColumnNames.has(missing)) throw err;
      omittedColumnNames.add(missing);
      console.warn(
        `[sharing] ${reg.type} access lookup omitted missing column ${missing}`,
      );
    }
  }

  throw new Error(
    `Could not load ${reg.type} rows: too many missing resource columns`,
  );
}

export async function resolveAccess(
  resourceType: string,
  resourceId: string,
  rawCtx?: AccessContext,
  options?: { skipResourceBody?: false; includeDeleted?: boolean },
): Promise<ResolvedAccess | null>;
export async function resolveAccess(
  resourceType: string,
  resourceId: string,
  rawCtx: AccessContext | undefined,
  options: { skipResourceBody: true; includeDeleted?: boolean },
): Promise<ResolvedAccessProjected | null>;
export async function resolveAccess(
  resourceType: string,
  resourceId: string,
  rawCtx: AccessContext = currentAccess(),
  options: ResolveAccessOptions = {},
): Promise<ResolvedAccess | ResolvedAccessProjected | null> {
  const { access } = await inAccessTransaction(rawCtx, () =>
    loadAndResolveAccess(resourceType, resourceId, rawCtx, options),
  );
  return access;
}

function inAccessTransaction<T>(
  ctx: AccessContext,
  run: () => Promise<T>,
): Promise<T> {
  return ctx.transaction ? withDbExec(ctx.transaction, run) : run();
}

interface LoadedAccess {
  access: ResolvedAccess | null;
  /** The row is soft-deleted and the caller could otherwise open it. */
  trashed?: boolean;
  /** The row access was resolved against, kept even when access is denied. */
  resource: any;
  reg: ShareableResourceRegistration;
}

function scopeAccess(
  resourceType: string,
  rawCtx: AccessContext,
): { reg: ShareableResourceRegistration; ctx: AccessContext } {
  const registered = requireShareableResource(resourceType);
  const transaction = rawCtx.transaction ?? getScopedDbExec();
  const transactionDb = transaction
    ? drizzleProxy(async (query, params) => {
        const result = await transaction.execute({ sql: query, args: params });
        return { rows: result.rows.map((row) => Object.values(row)) };
      })
    : null;
  const transactionCtx = transaction ? { ...rawCtx, transaction } : rawCtx;
  const reg = transactionDb
    ? { ...registered, getDb: () => transactionDb }
    : registered;
  return { reg, ctx: resolveRegisteredAccessContext(reg, transactionCtx) };
}

async function loadAndResolveAccess(
  resourceType: string,
  resourceId: string,
  rawCtx: AccessContext,
  options: ResolveAccessOptions,
): Promise<LoadedAccess> {
  const { reg, ctx } = scopeAccess(resourceType, rawCtx);
  const [resource] = await loadRowsForAccess(
    reg,
    eq(reg.resourceTable.id, resourceId),
    options,
  );
  if (!resource) return { access: null, resource: null, reg };
  const access = await accessToResource(reg, resourceId, resource, ctx);
  if (!options.includeDeleted && isStamped(reg, resource)) {
    return { access: null, trashed: access !== null, resource, reg };
  }
  return { access, resource, reg };
}

const RESOLVE_MANY_ROW_CHUNK = 500;
const RESOLVE_MANY_CONCURRENCY = 8;

/**
 * What one {@link resolveAccessMany} call learns once and reuses for every
 * resource: the viewer's org memberships, their group memberships, the share
 * rows for all resources, and registration-level manager answers.
 */
interface AccessBatch {
  memberships: Map<string, Promise<boolean>>;
  groupMemberships: Map<string, Promise<boolean>>;
  managers: Map<string, Promise<boolean>>;
  shares: Map<string, SharePrincipalRow[]>;
}

interface SharePrincipalRow {
  resourceId: string;
  principalType: string;
  principalId: string;
  role: ShareRole;
}

/**
 * {@link resolveAccess} for a list of resources of one type: the ids the
 * viewer can open, mapped to their access. Each decision is the same one
 * `resolveAccess` makes. What changes is the reads: one query loads the rows,
 * one loads their shares, and org membership, group membership, and a
 * registration's `canManageAccessKey` answers are looked up once, not once per
 * resource. Ids that do not exist or that the viewer cannot open are left out.
 */
export async function resolveAccessMany(
  resourceType: string,
  resourceIds: string[],
  rawCtx?: AccessContext,
  options?: { skipResourceBody?: false },
): Promise<Map<string, ResolvedAccess>>;
export async function resolveAccessMany(
  resourceType: string,
  resourceIds: string[],
  rawCtx: AccessContext | undefined,
  options: { skipResourceBody: true },
): Promise<Map<string, ResolvedAccessProjected>>;
export async function resolveAccessMany(
  resourceType: string,
  resourceIds: string[],
  rawCtx: AccessContext = currentAccess(),
  options: ResolveAccessOptions = {},
): Promise<Map<string, ResolvedAccess | ResolvedAccessProjected>> {
  return inAccessTransaction(rawCtx, async () => {
    const { reg, ctx } = scopeAccess(resourceType, rawCtx);
    const ids = [...new Set(resourceIds)];
    const resources: AccessRow[] = [];
    for (let start = 0; start < ids.length; start += RESOLVE_MANY_ROW_CHUNK) {
      resources.push(
        ...(await loadRowsForAccess(
          reg,
          inArray(
            reg.resourceTable.id,
            ids.slice(start, start + RESOLVE_MANY_ROW_CHUNK),
          ),
          options,
        )),
      );
    }

    const batch: AccessBatch = {
      memberships: new Map(),
      groupMemberships: new Map(),
      managers: new Map(),
      shares: await loadSharesForAccess(
        reg,
        resources.map((resource) => resource.id),
        ctx,
      ),
    };
    const access = new Map<string, ResolvedAccess | ResolvedAccessProjected>();
    for (
      let start = 0;
      start < resources.length;
      start += RESOLVE_MANY_CONCURRENCY
    ) {
      await Promise.all(
        resources
          .slice(start, start + RESOLVE_MANY_CONCURRENCY)
          .map(async (resource) => {
            const resolved = await accessToResource(
              reg,
              resource.id,
              resource,
              ctx,
              batch,
            );
            if (resolved) access.set(resource.id, resolved);
          }),
      );
    }
    return access;
  });
}

/**
 * The grants {@link highestShareRole} reads, for many resources at once: the
 * viewer's own user grants, their org's grants, and every group grant.
 */
async function loadSharesForAccess(
  reg: ShareableResourceRegistration,
  resourceIds: string[],
  ctx: AccessContext,
): Promise<Map<string, SharePrincipalRow[]>> {
  const byResource = new Map<string, SharePrincipalRow[]>();
  const normalizedUserEmail = normalizeEmailForAccess(ctx.userEmail);
  const principalClauses = principalShareClauses(reg, ctx);
  if (reg.supportsGroupShares && normalizedUserEmail) {
    principalClauses.push(eq(reg.sharesTable.principalType, "group"));
  }
  if (normalizedUserEmail) {
    principalClauses.push(
      eq(reg.sharesTable.principalType, LINK_PRINCIPAL_TYPE),
    );
  }
  if (resourceIds.length === 0 || principalClauses.length === 0) {
    return byResource;
  }
  const db = reg.getDb();
  for (
    let start = 0;
    start < resourceIds.length;
    start += RESOLVE_MANY_ROW_CHUNK
  ) {
    const rows = (await db
      .select({
        resourceId: reg.sharesTable.resourceId,
        principalType: reg.sharesTable.principalType,
        principalId: reg.sharesTable.principalId,
        role: reg.sharesTable.role,
      })
      .from(reg.sharesTable)
      .where(
        and(
          inArray(
            reg.sharesTable.resourceId,
            resourceIds.slice(start, start + RESOLVE_MANY_ROW_CHUNK),
          ),
          or(...principalClauses),
        ),
      )) as SharePrincipalRow[];
    for (const row of rows) {
      const list = byResource.get(row.resourceId) ?? [];
      list.push(row);
      byResource.set(row.resourceId, list);
    }
  }
  return byResource;
}

function memoized<T>(
  cache: Map<string, Promise<T>>,
  key: string,
  load: () => Promise<T>,
): Promise<T> {
  let value = cache.get(key);
  if (!value) {
    value = load();
    cache.set(key, value);
  }
  return value;
}

/**
 * Host hook: for resources that live inside another product (a design bound
 * to a Builder project), the host is the authority on who may open them. The
 * resolver returns a role, `null` to deny, or `undefined` to fall through to
 * AN's own owner/org/share rules. AN keeps no copy of the host's members,
 * orgs or roles: it asks, per resource, per request. It is asked only about
 * signed-in requests unless registered with `includeSignedOut`.
 */
export type HostAccessResolver = (
  resource: any,
  ctx: AccessContext,
) => Promise<ResolvedAccess["role"] | null | undefined>;

export interface HostAccessResolverOptions {
  /**
   * Also ask about signed-out requests, with `ctx.userEmail` unset. Only a
   * resolver written to vouch for someone with no identity may set this: any
   * role it returns then goes to an anonymous request.
   */
  includeSignedOut?: boolean;
}

const hostAccessResolvers = new Map<
  string,
  { resolve: HostAccessResolver; includeSignedOut: boolean }
>();

export function registerHostAccessResolver(
  resourceType: string,
  resolver: HostAccessResolver | null,
  options?: HostAccessResolverOptions,
): void {
  if (resolver) {
    hostAccessResolvers.set(resourceType, {
      resolve: resolver,
      includeSignedOut: options?.includeSignedOut === true,
    });
  } else {
    hostAccessResolvers.delete(resourceType);
  }
}

/** Whether a host access resolver is registered for `resourceType`. */
export function hasHostAccessResolver(resourceType: string): boolean {
  return hostAccessResolvers.has(resourceType);
}

async function ownerOrAdminRole(
  reg: ShareableResourceRegistration,
  resource: any,
  ctx: AccessContext,
  normalizedUserEmail: string | null | undefined,
  batch?: AccessBatch,
): Promise<"owner" | "admin" | undefined> {
  if (
    normalizedUserEmail &&
    normalizeEmailForAccess(resource.ownerEmail) === normalizedUserEmail &&
    ownerMatchesActiveScope(reg, resource, ctx)
  ) {
    return "owner";
  }
  if (reg.canManageAccess) {
    const manage = reg.canManageAccess;
    const key = batch && reg.canManageAccessKey?.(resource, ctx);
    const manages =
      batch && key != null
        ? await memoized(batch.managers, key, async () =>
            Boolean(await manage(resource, ctx)),
          )
        : await manage(resource, ctx);
    if (manages) return "admin";
  }
  return undefined;
}

async function accessToResource(
  reg: ShareableResourceRegistration,
  resourceId: string,
  resource: any,
  ctx: AccessContext,
  batch?: AccessBatch,
): Promise<ResolvedAccess | null> {
  const { userEmail } = ctx;
  const normalizedUserEmail = normalizeEmailForAccess(userEmail);
  const memberships = batch?.memberships ?? new Map<string, Promise<boolean>>();
  const isOrgMember = (orgId: string): Promise<boolean> => {
    let membership = memberships.get(orgId);
    if (!membership) {
      membership = normalizedUserEmail
        ? hasCurrentOrgMembership(reg, orgId, normalizedUserEmail, ctx)
        : Promise.resolve(false);
      memberships.set(orgId, membership);
    }
    return membership;
  };

  // A host can deny outright. When it grants access, the resource's owner
  // and admins keep their own roles; the host's role covers everyone else.
  const host = hostAccessResolvers.get(reg.type);
  const hosted =
    host && (normalizedUserEmail || host.includeSignedOut)
      ? await host.resolve(resource, ctx)
      : undefined;
  if (hosted === null) return null;

  const managingRole = await ownerOrAdminRole(
    reg,
    resource,
    ctx,
    normalizedUserEmail,
    batch,
  );
  if (managingRole) return { role: managingRole, resource };
  if (hosted !== undefined) return { role: hosted, resource };
  const role = await highestShareRole(
    reg,
    resourceId,
    ctx,
    resource,
    isOrgMember,
    batch,
  );
  const grantedRole = role === "admin" && reg.canManageAccess ? "editor" : role;
  const capabilityRole = await capabilityAccessRoleForResource(
    reg,
    resource,
    ctx,
  );
  const shareRole = capabilityRole
    ? higherShareRole(capabilityRole, grantedRole)
    : grantedRole;
  if (resource.visibility === "public" && reg.allowPublic !== false) {
    const publicRole = higherShareRole(
      await publicAccessRoleForResource(reg, resource, ctx),
      await linkShareRole(reg, resourceId, ctx, batch),
    );
    const effectivePublicRole =
      publicRole === "admin" && reg.canManageAccess ? "editor" : publicRole;
    return { role: higherShareRole(effectivePublicRole, shareRole), resource };
  }
  if (shareRole) return { role: shareRole, resource };
  if (
    resource.visibility === "org" &&
    resource.orgId &&
    normalizedUserEmail &&
    (await isOrgMember(resource.orgId))
  ) {
    return { role: "viewer", resource };
  }
  return null;
}

/**
 * What a link to a shareable resource can honestly say to the person who
 * opened it.
 *
 * - `allowed`: they can open it.
 * - `trashed`: they could open it, but it fails the registration's
 *   availability rule (for example it is in the trash).
 * - `denied`: they are signed in, can't open it, and it exists.
 * - `missing`: they are signed in and it doesn't exist, or it is unavailable
 *   and they can't open it, so trash looks the same as deleted.
 * - `signed-out`: nobody is signed in, so nothing about it is revealed, not
 *   even whether it exists or is public.
 */
export type ResourceAccessState =
  | "allowed"
  | "trashed"
  | "denied"
  | "missing"
  | "signed-out";

export interface ResourceAccessStatus {
  state: ResourceAccessState;
  /** The viewer's role, only when they can open the resource. */
  role?: ResolvedAccess["role"];
}

/**
 * Resolves a link's {@link ResourceAccessState} for the current viewer. It
 * never returns the resource's title, owner, visibility, or workspace, and
 * database failures stay errors rather than reading as `missing`. A
 * signed-out visitor gets `signed-out` before any row is read, so nothing
 * about the link, including whether it exists, depends on the resource.
 */
export async function resolveAccessStatus(
  resourceType: string,
  resourceId: string,
  ctx: AccessContext = currentAccess(),
): Promise<ResourceAccessStatus> {
  requireShareableResource(resourceType);
  if (!normalizeEmailForAccess(ctx.userEmail)) return { state: "signed-out" };
  return inAccessTransaction(ctx, async () => {
    const loaded = await loadAndResolveAccess(resourceType, resourceId, ctx, {
      skipResourceBody: true,
      includeDeleted: true,
    });
    const { resource, reg } = loaded;
    if (!resource) return { state: "missing" };
    let access = loaded.access;
    if (!access && reg.fallbackAccessContext) {
      const fallback = await reg.fallbackAccessContext.resolve(resource, ctx);
      if (fallback) {
        access = await accessToResource(
          reg,
          resourceId,
          resource,
          resolveRegisteredAccessContext(reg, fallback),
        );
      }
    }
    const available = isResourceAvailable(reg, resource);
    if (!access) return { state: available ? "denied" : "missing" };
    return { state: available ? "allowed" : "trashed", role: access.role };
  });
}

function principalShareClauses(
  reg: ShareableResourceRegistration,
  ctx: AccessContext,
): ReturnType<typeof and>[] {
  const normalizedUserEmail = normalizeEmailForAccess(ctx.userEmail);
  const clauses: ReturnType<typeof and>[] = [];
  if (normalizedUserEmail) {
    clauses.push(
      and(
        eq(reg.sharesTable.principalType, "user"),
        emailColumnMatches(reg.sharesTable.principalId, normalizedUserEmail),
      ),
    );
  }
  if (ctx.orgId) {
    clauses.push(
      and(
        eq(reg.sharesTable.principalType, "org"),
        eq(reg.sharesTable.principalId, ctx.orgId),
      ),
    );
  }
  return clauses;
}

async function highestShareRole(
  reg: ShareableResourceRegistration,
  resourceId: string,
  ctx: AccessContext,
  resource: AccessRow,
  isOrgMember: (orgId: string) => Promise<boolean>,
  batch?: AccessBatch,
): Promise<ShareRole | null> {
  const { userEmail, orgId } = ctx;
  const normalizedUserEmail = normalizeEmailForAccess(userEmail);
  if (!normalizedUserEmail && !orgId) return null;
  if (!explicitSharesAllowedForResource(reg, resource, ctx)) return null;
  const db = reg.getDb();

  const principalClauses = principalShareClauses(reg, ctx);
  if (principalClauses.length === 0) return null;
  const prefetched = batch?.shares.get(resourceId) ?? [];
  const rows = batch
    ? prefetched.filter((row) => row.principalType !== "group")
    : await db
        .select({
          role: reg.sharesTable.role,
          principalType: reg.sharesTable.principalType,
        })
        .from(reg.sharesTable)
        .where(
          and(
            eq(reg.sharesTable.resourceId, resourceId),
            or(...principalClauses),
          ),
        )
        .limit(10);

  let best: ShareRole | null = null;
  const grantRows = rows as Array<{ role: ShareRole; principalType: string }>;
  for (const row of grantRows) {
    if (row.principalType === "user") best = higherShareRole(row.role, best);
  }
  // Direct admin grants are already maximal and do not depend on organization health.
  if (best === "admin") return best;
  if (
    orgId &&
    grantRows.some((row) => row.principalType === "org") &&
    (await isOrgMember(orgId))
  ) {
    for (const row of grantRows) {
      if (row.principalType === "org") best = higherShareRole(row.role, best);
    }
  }

  if (reg.supportsGroupShares && normalizedUserEmail && resource.orgId) {
    const groupRows = batch
      ? prefetched.filter((row) => row.principalType === "group")
      : await db
          .select({
            principalId: reg.sharesTable.principalId,
            role: reg.sharesTable.role,
          })
          .from(reg.sharesTable)
          .where(
            and(
              eq(reg.sharesTable.resourceId, resourceId),
              eq(reg.sharesTable.principalType, "group"),
            ),
          );
    if (groupRows.length > 0 && (await isOrgMember(resource.orgId))) {
      for (const row of groupRows as Array<{
        principalId: string;
        role: ShareRole;
      }>) {
        const includesUser = () =>
          workspaceUserGroupsIncludeUser(
            resource.orgId,
            [row.principalId],
            normalizedUserEmail,
          );
        const member = batch
          ? await memoized(
              batch.groupMemberships,
              `${resource.orgId}\u0000${row.principalId}`,
              includesUser,
            )
          : await includesUser();
        if (member) best = higherShareRole(row.role, best);
      }
    }
  }
  return best;
}

export async function assertAccess(
  resourceType: string,
  resourceId: string,
  minRole?: ShareRole | "owner",
  ctx?: AccessContext,
  options?: { skipResourceBody?: false; includeDeleted?: boolean },
): Promise<ResolvedAccess>;
export async function assertAccess(
  resourceType: string,
  resourceId: string,
  minRole: ShareRole | "owner" | undefined,
  ctx: AccessContext | undefined,
  options: { skipResourceBody: true; includeDeleted?: boolean },
): Promise<ResolvedAccessProjected>;
export async function assertAccess(
  resourceType: string,
  resourceId: string,
  minRole: ShareRole | "owner" = "viewer",
  ctx: AccessContext = currentAccess(),
  options: ResolveAccessOptions = {},
): Promise<ResolvedAccess | ResolvedAccessProjected> {
  const { access, trashed } = await loadAndResolveAccess(
    resourceType,
    resourceId,
    ctx,
    options,
  );
  if (!access) {
    if (trashed) {
      throw new TrashedResourceError(
        `${resourceType} ${resourceId} is in the trash`,
      );
    }
    throw new ForbiddenError(`No access to ${resourceType} ${resourceId}`);
  }
  if (ROLE_RANK[access.role] < ROLE_RANK[minRole]) {
    throw new ForbiddenError(
      `Requires ${minRole} role on ${resourceType} ${resourceId} (have ${access.role})`,
    );
  }
  return access;
}
