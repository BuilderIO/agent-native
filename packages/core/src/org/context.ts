import { createHash } from "node:crypto";

import { setCookie, type H3Event } from "h3";

import { warnAgent } from "../agent/action-warnings.js";
import { getAppConfig } from "../app-config/index.js";
import { appStatePut } from "../application-state/store.js";
import {
  getDbExec,
  isTransientDatabaseError,
  isUniqueViolation,
} from "../db/client.js";
import { withDatabaseErrorProvenance } from "../db/errors.js";
import { sql } from "../db/sql.js";
import { isAnonymousWaitlistSessionEmail } from "../server/anonymous-identity.js";
import { crossSiteCookieAttrs, getSession } from "../server/auth.js";
import { getEmbeddedHostOrgScope } from "../server/embedded-org-scope.js";
import { shouldWriteFirstRunOnboardingEligibility } from "../server/first-run-onboarding-build-mode.js";
import {
  effectiveOrgMemberRole,
  readOrgMemberRole,
} from "../server/personal-provider-key-policy.js";
import {
  getVerifiedServiceIdentityFromEvent,
  getRequestContext,
  hasExplicitPersonalOrgScope,
} from "../server/request-context.js";
import {
  SessionResolutionUnavailableError,
  sessionResolutionFailure,
} from "../server/session-resolution-errors.js";
import { getSetting } from "../settings/store.js";
import { getUserSetting } from "../settings/user-settings.js";
import { FIRST_RUN_ONBOARDING_ELIGIBLE_KEY } from "../shared/first-run-onboarding.js";
import { ForbiddenError } from "../sharing/errors.js";
import { setActiveOrgId } from "./active-org.js";
import { autoJoinDomainMatchingOrgs } from "./auto-join-domain.js";
import { isFreeEmailProvider } from "./free-email-providers.js";
import { isMissingOrganizationTableError } from "./membership.js";
import { assertRestrictedOrgCreationAllowed } from "./org-creation.js";
import {
  ACTIVE_ORG_SETTING_KEY,
  cachedActiveOrgSetting,
  cachedMemberships,
  invalidateMemberOrgCaches,
  newOrgSelection,
  ORG_SELECTION_COOKIE,
  orgSelectionFromCookieHeader,
  requestMemberOrgIds,
  type ActiveOrgSetting,
} from "./request-org-cache.js";
import { implicitServiceOrgRole } from "./service-identity.js";
import { isBootstrapAdmin } from "./signup-admission.js";
import type { OrgContext, OrgRole } from "./types.js";

const EMPTY_CONTEXT: OrgContext = {
  email: "",
  orgId: null,
  orgName: null,
  role: null,
};
const ORG_SCOPE_RESOLUTION_UNAVAILABLE_KEY =
  "__anOrgScopeResolutionUnavailable";
const ORG_SCOPE_RESOLUTION_ERROR_KEY = "__anOrgScopeResolutionError";
const ORG_SCOPE_FORBIDDEN_KEY = "__anOrgScopeForbidden";

export function hasForbiddenOrgScope(event: {
  context?: Record<string, unknown>;
}): boolean {
  return event.context?.[ORG_SCOPE_FORBIDDEN_KEY] === true;
}

function markForbiddenOrgScope(event: H3Event): void {
  (event.context as Record<string, unknown>)[ORG_SCOPE_FORBIDDEN_KEY] = true;
}

export function hasOrgScopeResolutionUnavailable(event: {
  context?: Record<string, unknown>;
}): boolean {
  return event.context?.[ORG_SCOPE_RESOLUTION_UNAVAILABLE_KEY] === true;
}

export function getOrgScopeResolutionError(event: {
  context?: Record<string, unknown>;
}): Error | undefined {
  const error = event.context?.[ORG_SCOPE_RESOLUTION_ERROR_KEY];
  return error instanceof Error ? error : undefined;
}

function markOrgScopeResolutionUnavailable(
  event: H3Event,
  failure?: { cause: unknown },
): Error {
  const context = event.context as Record<string, unknown>;
  const error = failure
    ? sessionResolutionFailure(failure.cause)
    : (getOrgScopeResolutionError(event) ??
      new SessionResolutionUnavailableError());
  context[ORG_SCOPE_RESOLUTION_UNAVAILABLE_KEY] = true;
  context[ORG_SCOPE_RESOLUTION_ERROR_KEY] = error;
  return error;
}

export async function queryOrgMembers(query: {
  sql: string;
  args: readonly unknown[];
}): Promise<Record<string, unknown>[]> {
  const { rows } = await withDatabaseErrorProvenance(async () =>
    getDbExec().execute({ ...query, args: [...query.args] }),
  );
  return rows as Record<string, unknown>[];
}

function delegatedOrgMemberScope(email?: string | null): string | undefined {
  const requestContext = getRequestContext();
  if (requestContext?.a2aIdentityAssurance !== "org-member") return undefined;
  const requestEmail = requestContext.userEmail?.trim().toLowerCase();
  const requestOrgId = requestContext.orgId?.trim();
  if (
    !requestEmail ||
    !requestOrgId ||
    (email && email.trim().toLowerCase() !== requestEmail)
  ) {
    throw new ForbiddenError();
  }
  return requestOrgId;
}

function scopeMembershipsForDelegatedIdentity(
  email: string,
  memberships: MembershipRow[] | null,
): MembershipRow[] | null {
  const scopedOrgId = delegatedOrgMemberScope(email);
  if (scopedOrgId === undefined || memberships === null) return memberships;
  const scopedMemberships = memberships.flatMap((membership) => {
    if (membership.orgId !== scopedOrgId) return [];
    const role = effectiveOrgMemberRole(membership.role, scopedOrgId, email);
    return role ? [{ ...membership, role }] : [];
  });
  if (scopedMemberships.length === 0) throw new ForbiddenError();
  return scopedMemberships;
}

function emailDomainOf(email: string): string | null {
  return email.split("@")[1]?.toLowerCase() || null;
}

async function isSoloOwnedWorkspace(
  exec: ReturnType<typeof getDbExec>,
  orgId: string,
  memberships: MembershipRow[],
): Promise<boolean> {
  const membership = memberships.find((m) => m.orgId === orgId);
  if (!membership || membership.role !== "owner") return false;
  try {
    const { rows } = await withDatabaseErrorProvenance(async () =>
      exec.execute({
        sql: `SELECT COUNT(*) AS "memberCount" FROM org_members
            WHERE org_id = ? AND federation_removal_pending_at IS NULL`,
        args: [orgId],
      }),
    );
    const row = rows[0] as any;
    return Number(row?.memberCount ?? row?.membercount ?? 0) <= 1;
  } catch {
    return false;
  }
}

function autoCreateDefaultOrgEnabled(): boolean {
  const access = getAppConfig().access;
  return access.orgCreation === "open" && access.autoCreateDefaultOrg;
}

const nanoid = (): string =>
  globalThis.crypto?.randomUUID?.().replace(/-/g, "") ??
  Math.random().toString(36).slice(2) + Date.now().toString(36);

export async function getOrgContext(event: H3Event): Promise<OrgContext> {
  const ctx = event.context as {
    __anOrgContextCache?: Promise<OrgContext>;
  } & Record<string, unknown>;
  if (ctx.__anOrgContextCache) return ctx.__anOrgContextCache;
  delete ctx[ORG_SCOPE_RESOLUTION_UNAVAILABLE_KEY];
  delete ctx[ORG_SCOPE_RESOLUTION_ERROR_KEY];
  return (ctx.__anOrgContextCache = resolveOrgContextUncached(event).catch(
    (err) => {
      delete ctx.__anOrgContextCache;
      throw err;
    },
  ));
}

export type OrgMembership = {
  orgId: string;
  role: OrgRole;
  orgName: string;
  allowedDomain: string | null;
  identityAuthority: string | null;
  identityId: string | null;
};

type MembershipRow = OrgMembership;

async function refreshFederatedMemberships(
  event: H3Event,
  email: string,
  memberships: MembershipRow[],
  selectedOrgId: string | null,
): Promise<MembershipRow[]> {
  const selected = selectedOrgId
    ? memberships.find((membership) => membership.orgId === selectedOrgId)
    : undefined;
  if (!selected || (!selected.identityAuthority && !selected.identityId)) {
    return memberships;
  }
  const { validateFederatedOrganizationMembership } =
    await import("./federation.js");
  const result = await validateFederatedOrganizationMembership(event, {
    orgId: selected.orgId,
    email,
  });
  if (!result.active) {
    return memberships.filter((item) => item.orgId !== selected.orgId);
  }
  const role = effectiveOrgMemberRole(result.role, selected.orgId, email);
  if (!role) return memberships.filter((item) => item.orgId !== selected.orgId);
  if (role === selected.role) {
    return memberships;
  }
  return memberships.map((item) =>
    item.orgId === selected.orgId ? { ...item, role } : item,
  );
}

const MEMBERSHIPS_CACHE_KEY = "__anOrgMembershipsCache";
const ACTIVE_ORG_SETTING_CACHE_KEY = "__anActiveOrgSettingCache";
const FEDERATION_MEMBERSHIP_VALIDATED_KEY = "__anFederationMembershipValidated";

export function isFederationMembershipValidatedForEvent(
  event: H3Event,
  email: string | undefined,
  orgId: string | undefined,
): boolean {
  const marker = (event.context as Record<string, unknown>)[
    FEDERATION_MEMBERSHIP_VALIDATED_KEY
  ] as { email?: unknown; orgId?: unknown } | undefined;
  return (
    typeof email === "string" &&
    typeof orgId === "string" &&
    marker?.email === email.trim().toLowerCase() &&
    marker?.orgId === orgId
  );
}

function markFederationMembershipValidated(
  event: H3Event,
  email: string,
  orgId: string,
): void {
  (event.context as Record<string, unknown>)[
    FEDERATION_MEMBERSHIP_VALIDATED_KEY
  ] = { email: email.trim().toLowerCase(), orgId };
}

function parseActiveOrgSetting(
  value: Record<string, unknown> | null,
): ActiveOrgSetting {
  if (!value || !("orgId" in value)) return null;
  if (value.orgId === null) return { orgId: null };
  return typeof value.orgId === "string" ? { orgId: value.orgId } : null;
}

function loadActiveOrgSettingForEvent(
  event: H3Event,
  email: string,
): Promise<ActiveOrgSetting> {
  const ctx = event.context as Record<string, unknown>;
  const cache = ((ctx[ACTIVE_ORG_SETTING_CACHE_KEY] as
    | Map<string, Promise<ActiveOrgSetting>>
    | undefined) ??
    (ctx[ACTIVE_ORG_SETTING_CACHE_KEY] = new Map<
      string,
      Promise<ActiveOrgSetting>
    >())) as Map<string, Promise<ActiveOrgSetting>>;
  const normalizedEmail = email.toLowerCase();
  let promise = cache.get(normalizedEmail);
  if (!promise) {
    promise = cachedActiveOrgSetting(
      email,
      orgSelectionFromCookieHeader(event.req?.headers?.get("cookie")),
      async () =>
        parseActiveOrgSetting(
          await withDatabaseErrorProvenance(async () =>
            getUserSetting(email, ACTIVE_ORG_SETTING_KEY),
          ),
        ),
    );
    cache.set(normalizedEmail, promise);
  }
  return promise;
}

/**
 * Point this caller's later requests at a fresh `active-org-id` read on every
 * instance. Call after the caller's own preference was written in this request.
 */
export function markActiveOrgSelectionChanged(event: H3Event): void {
  setCookie(event, ORG_SELECTION_COOKIE, newOrgSelection(), {
    ...crossSiteCookieAttrs(event),
    httpOnly: true,
    path: "/",
  });
}

function loadMembershipsForEvent(
  event: H3Event,
  email: string,
): Promise<MembershipRow[] | null> {
  const scopedOrgId = delegatedOrgMemberScope(email);
  const ctx = event.context as Record<string, unknown>;
  const cache = ((ctx[MEMBERSHIPS_CACHE_KEY] as
    | Map<string, Promise<MembershipRow[] | null>>
    | undefined) ??
    (ctx[MEMBERSHIPS_CACHE_KEY] = new Map<
      string,
      Promise<MembershipRow[] | null>
    >())) as Map<string, Promise<MembershipRow[] | null>>;
  let promise = cache.get(email);
  if (!promise) {
    promise = loadMemberships(email)
      .then((memberships) =>
        scopedOrgId === undefined
          ? memberships
          : scopeMembershipsForDelegatedIdentity(email, memberships),
      )
      .catch((err) => {
        cache.delete(email);
        throw err;
      });
    cache.set(email, promise);
  }
  return promise;
}

function updateMembershipsForEvent(
  event: H3Event,
  email: string,
  memberships: MembershipRow[] | null,
): void {
  const ctx = event.context as Record<string, unknown>;
  const cache = ctx[MEMBERSHIPS_CACHE_KEY] as
    | Map<string, Promise<MembershipRow[] | null>>
    | undefined;
  cache?.set(email, Promise.resolve(memberships));
}

async function resolveOrgContextUncached(event: H3Event): Promise<OrgContext> {
  const session = await getSession(event);
  const email = session?.email;
  if (!email) return EMPTY_CONTEXT;
  const requestContext = getRequestContext();
  const isDelegatedOrgMember =
    requestContext?.a2aIdentityAssurance === "org-member";
  const delegatedOrgId = delegatedOrgMemberScope(email);
  if (isAnonymousWaitlistSessionEmail(email)) {
    return { email, orgId: null, orgName: null, role: null };
  }
  if (!isDelegatedOrgMember && hasExplicitPersonalOrgScope(event)) {
    return { email, orgId: null, orgName: null, role: null };
  }
  const hostScope =
    !isDelegatedOrgMember && getEmbeddedHostOrgScope(event, session);
  if (hostScope) return hostScope;
  const sessionOrgId =
    delegatedOrgId ??
    (typeof session.orgId === "string" && session.orgId.trim()
      ? session.orgId.trim()
      : null);
  const verifiedServiceIdentity = getVerifiedServiceIdentityFromEvent(event);
  const serviceRole = implicitServiceOrgRole({
    email,
    orgId: sessionOrgId,
    requestOrgId:
      requestContext?.orgScope === "personal"
        ? null
        : (requestContext?.orgId ?? sessionOrgId),
  });
  if (
    serviceRole &&
    sessionOrgId &&
    verifiedServiceIdentity &&
    verifiedServiceIdentity.userEmail.trim().toLowerCase() ===
      email.trim().toLowerCase() &&
    verifiedServiceIdentity.orgId === sessionOrgId
  ) {
    const organization = await withDatabaseErrorProvenance(async () =>
      getDbExec().execute({
        sql: `SELECT identity_authority, identity_id
            FROM organizations WHERE id = ? LIMIT 1`,
        args: [sessionOrgId],
      }),
    );
    const metadata = organization.rows[0] as
      | { identity_authority?: unknown; identity_id?: unknown }
      | undefined;
    if (
      metadata &&
      !String(metadata.identity_authority ?? "").trim() &&
      !String(metadata.identity_id ?? "").trim()
    ) {
      return {
        email,
        orgId: sessionOrgId,
        orgName: null,
        role: serviceRole,
      };
    }
  }

  const exec = getDbExec();

  const activeOrgSettingPromise = isDelegatedOrgMember
    ? Promise.resolve(null)
    : loadActiveOrgSettingForEvent(event, email);
  activeOrgSettingPromise.catch(() => {});

  let memberships: MembershipRow[] | null;
  try {
    memberships = await loadMembershipsForEvent(event, email);
  } catch (err) {
    // Session claims identify the org but cannot authorize it without membership.
    if (err instanceof ForbiddenError) throw err;
    throw markOrgScopeResolutionUnavailable(event, { cause: err });
  }
  if (memberships === null) {
    // A null membership read is unavailable scope, not proof of a solo user.
    throw markOrgScopeResolutionUnavailable(event);
  }

  const activeOrgSetting = await activeOrgSettingPromise;
  const explicitPersonal =
    !isDelegatedOrgMember && activeOrgSetting?.orgId === null;
  const selectedMembership = isDelegatedOrgMember
    ? memberships.find((membership) => membership.orgId === delegatedOrgId)
    : explicitPersonal
      ? undefined
      : ((activeOrgSetting?.orgId
          ? memberships.find(
              (membership) => membership.orgId === activeOrgSetting.orgId,
            )
          : undefined) ??
        (sessionOrgId
          ? memberships.find((membership) => membership.orgId === sessionOrgId)
          : undefined) ??
        memberships[0]);
  const selectedOrgId = selectedMembership?.orgId ?? null;
  const selectedWasFederated = Boolean(
    selectedMembership?.identityAuthority || selectedMembership?.identityId,
  );
  const refreshedMemberships = await refreshFederatedMemberships(
    event,
    email,
    memberships,
    selectedOrgId,
  );
  if (refreshedMemberships !== memberships) {
    memberships = refreshedMemberships;
    updateMembershipsForEvent(event, email, memberships);
  }
  if (
    selectedWasFederated &&
    selectedOrgId &&
    !memberships.some((membership) => membership.orgId === selectedOrgId)
  ) {
    if (isDelegatedOrgMember) throw new ForbiddenError();
    markForbiddenOrgScope(event);
    return { email, orgId: null, orgName: null, role: null };
  }
  if (selectedOrgId && memberships.some((m) => m.orgId === selectedOrgId)) {
    markFederationMembershipValidated(event, email, selectedOrgId);
  }

  const emailDomain = emailDomainOf(email);
  const shouldTryDomainAutoJoin =
    !isDelegatedOrgMember &&
    !explicitPersonal &&
    session.emailVerified === true &&
    emailDomain !== null &&
    !isFreeEmailProvider(emailDomain) &&
    !memberships.some((m) => m.allowedDomain?.toLowerCase() === emailDomain);

  if (
    !explicitPersonal &&
    activeOrgSetting?.orgId &&
    !shouldTryDomainAutoJoin
  ) {
    const active = memberships.find((m) => m.orgId === activeOrgSetting.orgId);
    if (active) {
      return {
        email,
        orgId: active.orgId,
        orgName: active.orgName,
        role: active.role,
      };
    }
  }

  const sessionMembership = sessionOrgId
    ? memberships.find((m) => m.orgId === sessionOrgId)
    : null;

  if (shouldTryDomainAutoJoin) {
    const membershipsBeforeJoin = memberships;
    const joined = await autoJoinDomainMatchingOrgs(email, {
      activateJoinedOrg: "never",
      event,
    });
    const joinedOrgId = joined.joined[0]?.orgId ?? null;
    if (joinedOrgId) {
      const refreshed = await loadMemberships(email);
      if (refreshed !== null) {
        memberships = refreshed;
        updateMembershipsForEvent(event, email, refreshed);
      }

      const currentOrgId =
        activeOrgSetting?.orgId ??
        sessionOrgId ??
        membershipsBeforeJoin[0]?.orgId ??
        null;
      const shouldActivate =
        !explicitPersonal &&
        (currentOrgId === null ||
          (await isSoloOwnedWorkspace(
            exec,
            currentOrgId,
            membershipsBeforeJoin,
          )));

      if (shouldActivate) {
        await setActiveOrgId(
          email,
          joinedOrgId,
          "joined domain-matched org",
          event,
        );
        const active = memberships.find((m) => m.orgId === joinedOrgId);
        if (active) {
          return {
            email,
            orgId: active.orgId,
            orgName: active.orgName,
            role: active.role,
          };
        }
      }
    }
  }

  if (explicitPersonal) {
    return { email, orgId: null, orgName: null, role: null };
  }

  if (activeOrgSetting?.orgId) {
    const active = memberships.find((m) => m.orgId === activeOrgSetting.orgId);
    if (active) {
      return {
        email,
        orgId: active.orgId,
        orgName: active.orgName,
        role: active.role,
      };
    }
  }

  if (sessionOrgId) {
    const active =
      sessionMembership ?? memberships.find((m) => m.orgId === sessionOrgId);
    if (active) {
      return {
        email,
        orgId: active.orgId,
        orgName: active.orgName,
        role: active.role,
      };
    }
    const pending = await withDatabaseErrorProvenance(async () =>
      exec.execute({
        sql: `SELECT 1 FROM org_members
            WHERE org_id = ? AND LOWER(email) = ?
              AND federation_removal_pending_at IS NOT NULL
            LIMIT 1`,
        args: [sessionOrgId, email.toLowerCase()],
      }),
    );
    if (pending.rows.length > 0) {
      markForbiddenOrgScope(event);
      return { email, orgId: null, orgName: null, role: null };
    }
    markForbiddenOrgScope(event);
    return { email, orgId: null, orgName: null, role: null };
  }

  if (
    !isDelegatedOrgMember &&
    memberships.length === 0 &&
    autoCreateDefaultOrgEnabled()
  ) {
    const created = await tryCreateDefaultOrg(exec, email, session, event);
    if (created === "memberships-refreshed") {
      return resolveOrgContextUncached(event);
    }
    if (created) return created;
  }

  if (memberships.length === 0) {
    if (
      !isDelegatedOrgMember &&
      getAppConfig().access.orgCreation === "closed" &&
      session.emailVerified === true &&
      isBootstrapAdmin(email)
    ) {
      let refreshed: MembershipRow[] | null = null;
      try {
        if (await bootstrapEmptyOrganizationForRequest(email, event)) {
          refreshed = await loadMembershipsUncached(email);
          if (!refreshed?.length) throw new SessionResolutionUnavailableError();
        }
      } catch (cause) {
        throw markOrgScopeResolutionUnavailable(event, { cause });
      }
      if (refreshed) {
        updateMembershipsForEvent(event, email, refreshed);
        return resolveOrgContextUncached(event);
      }
    }
    if (
      getAppConfig().access.orgCreation !== "open" &&
      !hasOrgScopeResolutionUnavailable(event)
    )
      markForbiddenOrgScope(event);
    return { email, orgId: null, orgName: null, role: null };
  }

  return {
    email,
    orgId: memberships[0].orgId,
    orgName: memberships[0].orgName,
    role: memberships[0].role,
  };
}

const MEMBERSHIP_FALLBACK_ORDER_BY = sql`ORDER BY joined_at ASC, org_id ASC`;

async function loadMemberships(email: string): Promise<MembershipRow[] | null> {
  return cachedMemberships(email, () => loadMembershipsUncached(email));
}

export async function listOrgMemberships(
  email: string,
  options?: { fresh?: boolean },
): Promise<OrgMembership[] | null> {
  const memberships = options?.fresh
    ? await loadMembershipsUncached(email)
    : await loadMemberships(email);
  return scopeMembershipsForDelegatedIdentity(email, memberships);
}

export async function listOrgMembershipsForEvent(
  event: H3Event,
  email: string,
  selectedOrgId: string | null,
): Promise<OrgMembership[] | null> {
  const memberships = await loadMembershipsForEvent(event, email);
  if (memberships === null) return null;
  const refreshed = await refreshFederatedMemberships(
    event,
    email,
    memberships,
    selectedOrgId,
  );
  if (refreshed !== memberships) {
    updateMembershipsForEvent(event, email, refreshed);
  }
  return refreshed;
}

export async function getActiveOrgSettingForEvent(
  event: H3Event,
  email: string,
): Promise<{ orgId: string | null } | null> {
  return loadActiveOrgSettingForEvent(event, email);
}

async function loadMembershipsUncached(
  email: string,
): Promise<MembershipRow[] | null> {
  const rows =
    await queryOrgMembers(sql`SELECT m.org_id AS "orgId", m.role AS role, o.name AS "orgName",
                 o.allowed_domain AS "allowedDomain",
                 o.identity_authority AS "identityAuthority",
                 o.identity_id AS "identityId"
          FROM org_members m
          INNER JOIN organizations o ON m.org_id = o.id
          WHERE LOWER(m.email) = ${sql.value(email.toLowerCase())}
            AND m.federation_removal_pending_at IS NULL
          ${MEMBERSHIP_FALLBACK_ORDER_BY}`);
  return (
    rows?.map((r: any) => {
      const domain = r.allowedDomain ?? r.allowed_domain;
      return {
        orgId: String(r.orgId ?? r.org_id),
        role: String(r.role) as OrgRole,
        orgName: String(r.orgName ?? r.org_name),
        allowedDomain: domain ? String(domain) : null,
        identityAuthority:
          String(r.identityAuthority ?? r.identity_authority ?? "").trim() ||
          null,
        identityId: String(r.identityId ?? r.identity_id ?? "").trim() || null,
      };
    }) ?? null
  );
}

export type OrgScopeResolution =
  | { status: "organization"; orgId: string }
  | { status: "personal" }
  | { status: "unknown"; cause?: unknown };

export async function resolveOrgScopeForEmail(
  email: string,
): Promise<OrgScopeResolution> {
  const delegatedOrgId = delegatedOrgMemberScope(email);
  if (delegatedOrgId !== undefined) {
    const role = await readOrgMemberRole(delegatedOrgId, email);
    if (!role) throw new ForbiddenError();
    return { status: "organization", orgId: delegatedOrgId };
  }
  if (getRequestContext()?.orgScope === "personal") {
    return { status: "personal" };
  }
  return resolveMembershipOrgScope(email);
}

export async function resolveMembershipOrgScope(
  email: string,
): Promise<OrgScopeResolution> {
  let ids: string[];
  try {
    ids = await requestMemberOrgIds(email, async () => {
      const { rows } = await withDatabaseErrorProvenance(async () =>
        getDbExec().execute(sql`SELECT org_id FROM org_members
            WHERE LOWER(email) = ${sql.value(email.toLowerCase())}
              AND federation_removal_pending_at IS NULL
            ${MEMBERSHIP_FALLBACK_ORDER_BY}`),
      );
      return rows.map((r: Record<string, unknown>) => String(r.org_id));
    });
  } catch (cause) {
    if (isTransientDatabaseError(cause, { source: "database" })) throw cause;
    return { status: "unknown", cause };
  }
  if (ids.length === 0) return { status: "personal" };

  const activeOrgSetting = (await getUserSetting(
    email,
    "active-org-id",
  )) as ActiveOrgSetting;
  if (activeOrgSetting?.orgId === null) return { status: "personal" };
  if (activeOrgSetting?.orgId && ids.includes(activeOrgSetting.orgId)) {
    return { status: "organization", orgId: activeOrgSetting.orgId };
  }
  return { status: "organization", orgId: ids[0]! };
}

/**
 * The workspace a person sees in this app when they have not named one: their
 * saved choice, else the deterministic first membership (what the signed-in UI
 * resolves). Undefined for no membership or an explicit Personal choice. An app
 * without workspace tables has none.
 */
export async function resolveCallerWorkspaceForEmail(
  email: string,
): Promise<string | undefined> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return undefined;
  let rows: Array<Record<string, unknown>>;
  try {
    ({ rows } = await withDatabaseErrorProvenance(async () =>
      getDbExec().execute({
        sql: `SELECT m.org_id AS "orgId"
            FROM org_members m
            INNER JOIN organizations o ON m.org_id = o.id
            WHERE LOWER(m.email) = ?
              AND m.federation_removal_pending_at IS NULL
            ORDER BY m.joined_at ASC, m.org_id ASC`,
        args: [normalized],
      }),
    ));
  } catch (error) {
    if (isMissingOrganizationTableError(error)) return undefined;
    throw error;
  }
  const orgIds = rows
    .map((row) => String(row.orgId ?? "").trim())
    .filter(Boolean);
  if (orgIds.length === 0) return undefined;

  const activeOrgSetting = (await getUserSetting(
    normalized,
    ACTIVE_ORG_SETTING_KEY,
    { bypassCache: true },
  )) as ActiveOrgSetting;
  if (activeOrgSetting?.orgId === null) return undefined;
  if (activeOrgSetting?.orgId && orgIds.includes(activeOrgSetting.orgId)) {
    return activeOrgSetting.orgId;
  }
  return orgIds[0];
}

export async function resolveOrgIdForEmail(
  email: string,
): Promise<string | null> {
  const resolution = await resolveOrgScopeForEmail(email);
  if (resolution.status === "unknown") {
    if (resolution.cause instanceof Error) throw resolution.cause;
    throw new Error("Organization scope is unavailable", {
      cause: resolution.cause,
    });
  }
  return resolution.status === "organization" ? resolution.orgId : null;
}

export async function resolveActiveOrgIdForStorageCredential(
  email: string,
): Promise<string | null> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) return null;

  const delegatedOrgId = delegatedOrgMemberScope(normalizedEmail);
  if (delegatedOrgId !== undefined) {
    const role = await readOrgMemberRole(delegatedOrgId, normalizedEmail);
    if (!role) throw new ForbiddenError();
    return delegatedOrgId;
  }

  const { rows } = await withDatabaseErrorProvenance(async () =>
    getDbExec().execute({
      sql: `SELECT m.org_id AS "orgId"
          FROM org_members m
          INNER JOIN organizations o ON m.org_id = o.id
          WHERE LOWER(m.email) = ?
            AND m.federation_removal_pending_at IS NULL`,
      args: [normalizedEmail],
    }),
  );
  if (rows.length === 0) return null;

  const activeOrgSetting = (await getUserSetting(
    normalizedEmail,
    ACTIVE_ORG_SETTING_KEY,
    { bypassCache: true },
  )) as ActiveOrgSetting;
  const activeOrgId =
    typeof activeOrgSetting?.orgId === "string"
      ? activeOrgSetting.orgId.trim()
      : "";
  if (!activeOrgId) return null;

  return rows.some((row) => row.orgId === activeOrgId) ? activeOrgId : null;
}

export async function resolveOrgIdForEmailViaEvent(
  event: H3Event,
  email: string,
): Promise<string | null> {
  const delegatedOrgId = delegatedOrgMemberScope(email);
  if (delegatedOrgId !== undefined) {
    const memberships = await loadMembershipsForEvent(event, email);
    if (memberships === null) {
      throw new Error("Organization scope is unavailable");
    }
    const refreshed = await refreshFederatedMemberships(
      event,
      email,
      memberships,
      delegatedOrgId,
    );
    if (refreshed !== memberships) {
      updateMembershipsForEvent(event, email, refreshed);
    }
    if (!refreshed.some((m) => m.orgId === delegatedOrgId)) {
      throw new ForbiddenError();
    }
    return delegatedOrgId;
  }
  if (getRequestContext()?.orgScope === "personal") return null;
  const settingPromise = loadActiveOrgSettingForEvent(event, email);
  settingPromise.catch(() => {});
  const memberships = await loadMembershipsForEvent(event, email);
  if (!memberships || memberships.length === 0) return null;
  const activeOrgSetting = await settingPromise;
  if (activeOrgSetting?.orgId === null) return null;
  if (
    activeOrgSetting?.orgId &&
    memberships.some((m) => m.orgId === activeOrgSetting.orgId)
  ) {
    return activeOrgSetting.orgId;
  }
  return memberships[0].orgId;
}

export async function createOrganization(
  name: string,
  email: string,
  role: OrgRole = "owner",
  options: {
    id?: string;
    identityAuthority?: string;
    identityId?: string;
    /**
     * The creating caller's request; see `setActiveOrgId`. Under restricted
     * creation its session also says whether the email is confirmed, which
     * apps with their own sign-in have no account row to tell.
     */
    event?: H3Event;
    activate?: boolean;
  } = {},
): Promise<{
  id: string;
  name: string;
  role: OrgRole;
  a2aSecret: string;
  createdAt: number;
}> {
  const trimmedName = name.trim();
  const exec = getDbExec();
  const id = options.id ?? nanoid();
  if (Boolean(options.identityAuthority) !== Boolean(options.identityId)) {
    throw new Error(
      "Organization identity authority and identity id must be provided together.",
    );
  }
  // A federated organization mirrors one its identity authority already created.
  if (!options.identityAuthority) {
    await assertRestrictedOrgCreationAllowed(email, options.event);
  }
  const createdAt = Date.now();
  const { randomBytes } = await import("node:crypto");
  const a2aSecret = randomBytes(32).toString("base64url");
  const identityColumns = options.identityAuthority
    ? sql`, identity_authority, identity_id`
    : sql``;
  const identityValues = options.identityAuthority
    ? sql`, ${sql.value(options.identityAuthority)}, ${sql.value(options.identityId)}`
    : sql``;

  await withDatabaseErrorProvenance(async () =>
    exec.execute(sql`INSERT INTO organizations (id, name, created_by, created_at, a2a_secret${identityColumns})
      VALUES (${sql.value(id)}, ${sql.value(trimmedName)}, ${sql.value(email)}, ${sql.value(createdAt)}, ${sql.value(a2aSecret)}${identityValues})`),
  );

  await withDatabaseErrorProvenance(async () =>
    exec.execute({
      sql: `INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES (?, ?, ?, ?, ?)`,
      args: [nanoid(), id, email, role, createdAt],
    }),
  );
  invalidateMemberOrgCaches();

  const hasOtherMembership = await warnOnAdditionalOrganization(
    exec,
    email,
    id,
    trimmedName,
    options.activate === true,
  );
  if (options.activate ?? hasOtherMembership === false) {
    await setActiveOrgId(
      email,
      id,
      `created organization "${trimmedName}"`,
      options.event,
    );
  }

  return { id, name: trimmedName, role, a2aSecret, createdAt };
}

async function bootstrapEmptyOrganizationForRequest(
  rawEmail: string,
  event: H3Event,
): Promise<boolean> {
  const email = rawEmail.trim().toLowerCase();
  const config = getAppConfig();
  const name = config.app.name ?? config.app.id ?? "Agent-Native";
  const identity = config.app.workspaceId ?? config.app.id ?? name;
  const id = `bootstrap-${createHash("sha256").update(identity).digest("hex").slice(0, 24)}`;
  const now = Date.now();
  const { randomBytes } = await import("node:crypto");
  const exec = getDbExec();
  const inserted = await withDatabaseErrorProvenance(async () =>
    exec.execute({
      sql: `WITH new_org AS (
            INSERT INTO organizations (id, name, created_by, created_at, a2a_secret)
            SELECT ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM organizations)
            ON CONFLICT (id) DO NOTHING RETURNING id
          )
          INSERT INTO org_members (id, org_id, email, role, joined_at)
          SELECT ?, id, ?, 'owner', ? FROM new_org LIMIT 1 RETURNING org_id`,
      args: [
        id,
        name,
        email,
        now,
        randomBytes(32).toString("base64url"),
        nanoid(),
        email,
        now,
      ],
    }),
  );
  if (inserted.rows.length) {
    invalidateMemberOrgCaches();
    await setActiveOrgId(
      email,
      id,
      "bootstrap admin organization access",
      event,
    );
    return true;
  }
  // A concurrent request may have created this same admin's membership.
  const memberships = await loadMembershipsUncached(email);
  if (memberships === null) throw new SessionResolutionUnavailableError();
  return memberships.length > 0;
}

export async function bootstrapAdminOrganization(
  rawEmail: string,
  event?: H3Event,
): Promise<boolean> {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !isBootstrapAdmin(email)) return false;
  // Restricted deployments hold many organizations; joining "the" one would
  // make the operator an owner of whichever client organization exists.
  if (getAppConfig().access.orgCreation === "restricted") return false;

  const exec = getDbExec();
  const orgs = await withDatabaseErrorProvenance(async () =>
    exec.execute({
      sql: `SELECT id FROM organizations
          ORDER BY created_at ASC, id ASC
          LIMIT 2`,
      args: [],
    }),
  );
  if (orgs.rows.length > 1) {
    console.warn(
      "[org] bootstrap admin could not choose among multiple organizations",
    );
    return false;
  }

  if (orgs.rows.length === 0) {
    const config = getAppConfig();
    const name = config.app.name ?? config.app.id ?? "Agent-Native";
    const identity = config.app.workspaceId ?? config.app.id ?? name;
    const id = `bootstrap-${createHash("sha256").update(identity).digest("hex").slice(0, 24)}`;
    try {
      await createOrganization(name, email, "owner", { id, event });
      return true;
    } catch (error) {
      const existing = await withDatabaseErrorProvenance(async () =>
        exec.execute({
          sql: `SELECT id FROM organizations WHERE id = ? LIMIT 1`,
          args: [id],
        }),
      );
      if (existing.rows.length === 0) throw error;
      orgs.rows.push(existing.rows[0]);
    }
  }

  const orgId = String((orgs.rows[0] as any).id);
  const now = Date.now();
  await withDatabaseErrorProvenance(async () =>
    exec.execute({
      sql: `INSERT INTO org_members (id, org_id, email, role, joined_at)
          VALUES (?, ?, ?, 'owner', ?)
          ON CONFLICT (org_id, LOWER(email)) DO UPDATE SET role = 'owner'`,
      args: [nanoid(), orgId, email, now],
    }),
  );
  invalidateMemberOrgCaches();
  await setActiveOrgId(
    email,
    orgId,
    "bootstrap admin organization access",
    event,
  );
  return true;
}

async function warnOnAdditionalOrganization(
  exec: ReturnType<typeof getDbExec>,
  email: string,
  newOrgId: string,
  newOrgName: string,
  activate: boolean,
): Promise<boolean | null> {
  try {
    const { rows } = await withDatabaseErrorProvenance(async () =>
      exec.execute({
        sql: `SELECT 1 FROM org_members
            WHERE LOWER(email) = ? AND org_id <> ?
              AND federation_removal_pending_at IS NULL
            LIMIT 1`,
        args: [email.toLowerCase(), newOrgId],
      }),
    );
    if (rows.length === 0) return false;
  } catch {
    warnAgent({
      severity: "critical",
      code: "org-additional-org-membership-unreadable",
      message:
        `Created an organization "${newOrgName}" (${newOrgId}) but could not read whether that account ` +
        `already belonged to another organization. ${
          activate
            ? "The new organization was activated at the caller's request despite the unreadable membership check. "
            : "The new organization was not activated; the active organization was left unchanged. "
        }Confirm the account's memberships before continuing; if this came from a roster, identity, or user-list ` +
        `migration, add the members to the EXISTING organization instead.`,
    });
    return null;
  }

  warnAgent({
    severity: "critical",
    code: "org-additional-organization",
    message:
      `Created an ADDITIONAL organization "${newOrgName}" (${newOrgId}) ` +
      `for an account that already belongs to another organization. Vault credentials are scoped per ` +
      `organization and are NOT shared between them. If this ` +
      `came from a roster, identity, or user-list migration, add the members to the EXISTING organization ` +
      `instead of creating a new one.`,
  });
  return true;
}

function defaultOrgName(
  email: string,
  session: { name?: string } | null,
): string {
  const full = session?.name?.trim();
  if (full) return `${full}'s workspace`;
  const local = email.split("@")[0] ?? email;
  const cleaned = local.replace(/[._-]+/g, " ").trim();
  const titled =
    cleaned
      .split(" ")
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ") || "My";
  return `${titled}'s workspace`;
}

async function hasPendingInvitation(
  exec: ReturnType<typeof getDbExec>,
  email: string,
): Promise<boolean> {
  const { rows } = await withDatabaseErrorProvenance(async () =>
    exec.execute({
      sql: `SELECT 1 FROM org_invitations WHERE LOWER(email) = ? AND status = 'pending' LIMIT 1`,
      args: [email.toLowerCase()],
    }),
  );
  return rows.length > 0;
}

async function hasDomainMatch(
  exec: ReturnType<typeof getDbExec>,
  email: string,
): Promise<boolean> {
  const domain = email.split("@")[1]?.toLowerCase();
  if (!domain) return false;
  const { rows } = await withDatabaseErrorProvenance(async () =>
    exec.execute({
      sql: `SELECT 1 FROM organizations WHERE LOWER(allowed_domain) = ? LIMIT 1`,
      args: [domain],
    }),
  );
  return rows.length > 0;
}

const CLAIM_TTL_MS = 5 * 60 * 1000;

async function tryCreateDefaultOrg(
  exec: ReturnType<typeof getDbExec>,
  email: string,
  session: { name?: string } | null,
  event: H3Event,
): Promise<OrgContext | "memberships-refreshed" | null> {
  await getSetting("__init").catch(() => null);

  const claimKey = `u:${email.toLowerCase()}:auto-create-claim`;

  let ownsClaim = false;
  try {
    ownsClaim = await acquireClaim(exec, claimKey);
    if (!ownsClaim) {
      const deadline = Date.now() + 5_000;
      while (Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        const memberships = await loadMembershipsUncached(email);
        if (memberships === null) break;
        if (memberships.length > 0) {
          updateMembershipsForEvent(event, email, memberships);
          return "memberships-refreshed";
        }
      }
      // Another request still holds the claim; its workspace is not Personal scope.
      throw new SessionResolutionUnavailableError();
    }

    // A request may have read zero memberships before another instance finished.
    const existing = await loadMembershipsUncached(email);
    if (existing === null) throw new SessionResolutionUnavailableError();
    if (existing.length > 0) {
      await releaseClaim(exec, claimKey);
      updateMembershipsForEvent(event, email, existing);
      return "memberships-refreshed";
    }

    // Check invitations while holding the claim to narrow the race window.
    if (await hasPendingInvitation(exec, email)) {
      await releaseClaim(exec, claimKey);
      return null;
    }

    if (await hasDomainMatch(exec, email)) {
      await releaseClaim(exec, claimKey);
      return null;
    }

    const orgId = nanoid();
    const orgName = defaultOrgName(email, session);
    const now = Date.now();

    await withDatabaseErrorProvenance(async () =>
      exec.execute({
        sql: `INSERT INTO organizations (id, name, created_by, created_at) VALUES (?, ?, ?, ?)`,
        args: [orgId, orgName, email, now],
      }),
    );
    await withDatabaseErrorProvenance(async () =>
      exec.execute({
        sql: `INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES (?, ?, ?, ?, ?)`,
        args: [nanoid(), orgId, email, "owner", now],
      }),
    );
    invalidateMemberOrgCaches();
    updateMembershipsForEvent(event, email, [
      {
        orgId,
        role: "owner",
        orgName,
        allowedDomain: null,
        identityAuthority: null,
        identityId: null,
      },
    ]);

    await setActiveOrgId(
      email,
      orgId,
      "auto-created default organization",
      event,
    );
    if (shouldWriteFirstRunOnboardingEligibility()) {
      try {
        await appStatePut(
          email,
          FIRST_RUN_ONBOARDING_ELIGIBLE_KEY,
          { orgId, at: new Date(now).toISOString() },
          { requestSource: "org-auto-create" },
        );
      } catch (error) {
        warnAgent({
          severity: "advisory",
          code: "first-run-onboarding-eligibility-unreadable",
          message:
            `Auto-created organization ${orgId} for ${email}, but could not persist ` +
            `the first-run onboarding eligibility marker: ${error instanceof Error ? error.message : String(error)}`,
        });
      }
    }

    return { email, orgId, orgName, role: "owner" };
  } catch (cause) {
    const failure = markOrgScopeResolutionUnavailable(event, { cause });
    if (ownsClaim) await releaseClaim(exec, claimKey);
    throw failure;
  }
}

async function acquireClaim(
  exec: ReturnType<typeof getDbExec>,
  claimKey: string,
): Promise<boolean> {
  const now = Date.now();
  try {
    await withDatabaseErrorProvenance(async () =>
      exec.execute({
        sql: `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)`,
        args: [claimKey, JSON.stringify({ at: now }), now],
      }),
    );
    return true;
  } catch (cause) {
    if (!isUniqueViolation(cause)) throw cause;
    const staleThreshold = now - CLAIM_TTL_MS;
    const result = (await withDatabaseErrorProvenance(async () =>
      exec.execute({
        sql: `UPDATE settings SET value = ?, updated_at = ? WHERE key = ? AND updated_at <= ?`,
        args: [JSON.stringify({ at: now }), now, claimKey, staleThreshold],
      }),
    )) as { rowsAffected?: number };
    return (result.rowsAffected ?? 0) > 0;
  }
}

async function releaseClaim(
  exec: ReturnType<typeof getDbExec>,
  claimKey: string,
): Promise<void> {
  await withDatabaseErrorProvenance(async () =>
    exec.execute({
      sql: `DELETE FROM settings WHERE key = ?`,
      args: [claimKey],
    }),
  ).catch(() => {});
}

export async function getOrgDomain(orgId: string): Promise<string | null> {
  const exec = getDbExec();
  const { rows } = await withDatabaseErrorProvenance(async () =>
    exec.execute({
      sql: `SELECT allowed_domain FROM organizations WHERE id = ? LIMIT 1`,
      args: [orgId],
    }),
  );
  if (!rows[0]) return null;
  const domain = String((rows[0] as any).allowed_domain || "");
  return domain || null;
}

export async function getOrgWorkspaceUrl(
  orgId: string,
): Promise<string | null> {
  const exec = getDbExec();
  const { rows } = await withDatabaseErrorProvenance(async () =>
    exec.execute({
      sql: `SELECT workspace_url FROM organizations WHERE id = ? LIMIT 1`,
      args: [orgId],
    }),
  );
  if (!rows[0]) return null;
  const workspaceUrl = String((rows[0] as any).workspace_url ?? "").trim();
  return workspaceUrl || null;
}

export async function getOrgA2ASecret(orgId: string): Promise<string | null> {
  const exec = getDbExec();
  const { rows } = await withDatabaseErrorProvenance(async () =>
    exec.execute({
      sql: `SELECT a2a_secret FROM organizations WHERE id = ? LIMIT 1`,
      args: [orgId],
    }),
  );
  if (!rows[0]) return null;
  const secret = String((rows[0] as any).a2a_secret || "");
  return secret || null;
}

export async function getA2ASecretByDomain(
  domain: string,
): Promise<string | null> {
  const exec = getDbExec();
  const { rows } = await withDatabaseErrorProvenance(async () =>
    exec.execute({
      sql: `SELECT a2a_secret FROM organizations WHERE LOWER(allowed_domain) = ? LIMIT 2`,
      args: [domain.toLowerCase()],
    }),
  );
  if (rows.length !== 1) return null;
  const secret = String((rows[0] as any).a2a_secret || "");
  return secret || null;
}

export type OrgDomainLookup =
  | { status: "found"; org: { orgId: string; orgName: string } }
  | { status: "not-found" }
  | { status: "ambiguous" };

export async function lookupOrgByDomain(
  domain: string,
): Promise<OrgDomainLookup> {
  const exec = getDbExec();
  const { rows } = await withDatabaseErrorProvenance(async () =>
    exec.execute({
      sql: `SELECT id, name FROM organizations WHERE LOWER(allowed_domain) = ? LIMIT 2`,
      args: [domain.toLowerCase()],
    }),
  );
  if (rows.length === 0) return { status: "not-found" };
  if (rows.length > 1) return { status: "ambiguous" };
  return {
    status: "found",
    org: {
      orgId: String((rows[0] as any).id),
      orgName: String((rows[0] as any).name),
    },
  };
}

export async function resolveOrgByDomain(
  domain: string,
): Promise<{ orgId: string; orgName: string } | null> {
  const result = await lookupOrgByDomain(domain);
  return result.status === "found" ? result.org : null;
}

export async function resolveA2AOrganizationMetadataByDomain(
  domain: string,
): Promise<{ orgId: string; orgDomain: string | null } | null> {
  const normalizedDomain = domain.trim().toLowerCase();
  if (!normalizedDomain) return null;
  const { rows } = await withDatabaseErrorProvenance(async () =>
    getDbExec().execute({
      sql: `SELECT id, allowed_domain
          FROM organizations WHERE LOWER(allowed_domain) = ? LIMIT 2`,
      args: [normalizedDomain],
    }),
  );
  if (rows.length !== 1) return null;
  const row = rows[0] as any;
  if (!row) return null;
  const orgId = String(row.id ?? "").trim();
  const orgDomain = String(row.allowed_domain ?? "")
    .trim()
    .toLowerCase();
  if (!orgId || !orgDomain || orgDomain !== normalizedDomain) return null;
  return { orgId, orgDomain };
}

export async function resolveA2AOrganizationMetadataById(
  orgId: string,
): Promise<{ orgId: string; orgDomain: string | null } | null> {
  const normalizedOrgId = orgId.trim();
  if (!normalizedOrgId) return null;
  const { rows } = await withDatabaseErrorProvenance(async () =>
    getDbExec().execute({
      sql: `SELECT id, allowed_domain FROM organizations WHERE id = ? LIMIT 1`,
      args: [normalizedOrgId],
    }),
  );
  const row = rows[0] as any;
  if (!row) return null;
  const resolvedOrgId = String(row.id ?? "").trim();
  if (!resolvedOrgId || resolvedOrgId !== normalizedOrgId) return null;
  const rawDomain = String(row.allowed_domain ?? "")
    .trim()
    .toLowerCase();
  return { orgId: resolvedOrgId, orgDomain: rawDomain || null };
}

export async function resolveA2AOrganizationCredentialsByDomain(
  domain: string,
): Promise<{
  orgId: string;
  orgDomain: string;
  secret: string;
  a2aMemberDelegationEnabled: boolean;
} | null> {
  const normalizedDomain = domain.trim().toLowerCase();
  if (!normalizedDomain) return null;
  const { rows } = await withDatabaseErrorProvenance(async () =>
    getDbExec().execute({
      sql: `SELECT id, allowed_domain, a2a_secret,
                 a2a_member_delegation_enabled
          FROM organizations WHERE LOWER(allowed_domain) = ? LIMIT 2`,
      args: [normalizedDomain],
    }),
  );
  if (rows.length !== 1) return null;
  const row = rows[0] as any;
  if (!row) return null;
  const orgId = String(row.id ?? "").trim();
  const orgDomain = String(row.allowed_domain ?? "")
    .trim()
    .toLowerCase();
  const secret = String(row.a2a_secret ?? "").trim();
  if (!orgId || orgDomain !== normalizedDomain || !secret) return null;
  return {
    orgId,
    orgDomain,
    secret,
    a2aMemberDelegationEnabled: row.a2a_member_delegation_enabled === true,
  };
}

export async function isSoleOrgDomain(domain: string): Promise<boolean> {
  try {
    const exec = getDbExec();
    const { rows } = await withDatabaseErrorProvenance(async () =>
      exec.execute({
        sql: `SELECT allowed_domain FROM organizations LIMIT 2`,
        args: [],
      }),
    );
    if (rows.length !== 1) return false;
    return (
      String((rows[0] as any).allowed_domain || "").toLowerCase() ===
      domain.trim().toLowerCase()
    );
  } catch {
    // coercion-ok: an unreadable org registry denies legacy global-secret compatibility.
    return false;
  }
}
