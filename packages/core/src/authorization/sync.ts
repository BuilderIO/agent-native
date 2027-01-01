import { getDbExec, type DbExec } from "../db/client.js";
import {
  appObjectId,
  appRoleRelation,
  appTypeName,
  getRegisteredAppPermissions,
} from "./manifest.js";
import { formatOpenFgaObject, formatOpenFgaSubject } from "./openfga-model.js";
import {
  invalidateAuthzCache,
  replaceAuthzTuplesForObjectRelation,
  writeAuthzTuple,
} from "./postgres-provider.js";
import { ensureAuthorizationTables } from "./store.js";

function runInTx<T>(exec: DbExec, fn: (tx: DbExec) => Promise<T>): Promise<T> {
  return exec.transaction ? exec.transaction(fn) : fn(exec);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function syncOrgMemberTuple(
  orgId: string,
  email: string,
  role: "owner" | "admin" | "member",
  opts?: { tx?: DbExec | undefined; createdBy?: string | undefined },
): Promise<void> {
  const normalizedOrgId = orgId.trim();
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedOrgId || !normalizedEmail) return;
  if (!opts?.tx) await ensureAuthorizationTables();
  const exec = opts?.tx ?? getDbExec();
  await exec.execute({
    sql: `DELETE FROM authz_tuples
          WHERE org_id = ?
            AND object_type = 'org'
            AND object_id = ?
            AND relation IN ('owner', 'admin', 'member')
            AND principal_type = 'user'
            AND LOWER(principal_id) = LOWER(?)`,
    args: [normalizedOrgId, normalizedOrgId, normalizedEmail],
  });
  await writeAuthzTuple(
    normalizedOrgId,
    {
      object: formatOpenFgaObject("org", normalizedOrgId),
      relation: role,
      user: formatOpenFgaSubject("user", normalizedEmail),
    },
    { createdBy: opts?.createdBy, tx: exec },
  );
  if (!opts?.tx) {
    invalidateAuthzCache(normalizedOrgId);
  }
}

export async function removeOrgMemberTuples(
  orgId: string,
  email: string,
  opts?: { tx?: DbExec },
): Promise<void> {
  const normalizedOrgId = orgId.trim();
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedOrgId || !normalizedEmail) return;
  if (!opts?.tx) await ensureAuthorizationTables();
  const exec = opts?.tx ?? getDbExec();
  await exec.execute({
    sql: `DELETE FROM org_group_members
          WHERE org_id = ?
            AND principal_type = 'user'
            AND LOWER(principal_id) = LOWER(?)`,
    args: [normalizedOrgId, normalizedEmail],
  });
  await exec.execute({
    sql: `DELETE FROM authz_tuples
          WHERE org_id = ?
            AND principal_type = 'user'
            AND LOWER(principal_id) = LOWER(?)`,
    args: [normalizedOrgId, normalizedEmail],
  });
  if (!opts?.tx) {
    invalidateAuthzCache(normalizedOrgId);
  }
}

export async function syncGroupMembers(
  orgId: string,
  groupId: string,
  memberEmails: readonly string[],
  opts?: { tx?: DbExec | undefined; createdBy?: string | undefined },
): Promise<void> {
  const normalizedOrgId = orgId.trim();
  const normalizedGroupId = groupId.trim();
  if (!normalizedOrgId || !normalizedGroupId) return;
  const uniqueEmails = [
    ...new Set(memberEmails.map(normalizeEmail).filter(Boolean)),
  ];
  const groupObjId = `${normalizedOrgId}/${normalizedGroupId}`;
  const groupObj = formatOpenFgaObject("group", groupObjId);
  const run = async (exec: DbExec): Promise<void> => {
    await exec.execute({
      sql: `DELETE FROM org_group_members WHERE org_id = ? AND group_id = ?`,
      args: [normalizedOrgId, normalizedGroupId],
    });
    const now = Date.now();
    for (const email of uniqueEmails) {
      await exec.execute({
        sql: `INSERT INTO org_group_members (org_id, group_id, principal_type, principal_id, created_at)
              VALUES (?, ?, 'user', ?, ?)
              ON CONFLICT DO NOTHING`,
        args: [normalizedOrgId, normalizedGroupId, email, now],
      });
    }
    await writeAuthzTuple(
      normalizedOrgId,
      {
        object: groupObj,
        relation: "org",
        user: formatOpenFgaObject("org", normalizedOrgId),
      },
      { createdBy: opts?.createdBy, tx: exec },
    );
    await replaceAuthzTuplesForObjectRelation(
      normalizedOrgId,
      groupObj,
      "member",
      uniqueEmails.map((email) => formatOpenFgaSubject("user", email)),
      { createdBy: opts?.createdBy, tx: exec },
    );
  };
  if (opts?.tx) {
    await run(opts.tx);
  } else {
    await ensureAuthorizationTables();
    await runInTx(getDbExec(), run);
    invalidateAuthzCache(normalizedOrgId);
  }
}

export async function removeGroupTuples(
  orgId: string,
  groupId: string,
  opts?: { tx?: DbExec },
): Promise<void> {
  const normalizedOrgId = orgId.trim();
  const normalizedGroupId = groupId.trim();
  if (!normalizedOrgId || !normalizedGroupId) return;
  const groupObjId = `${normalizedOrgId}/${normalizedGroupId}`;
  if (!opts?.tx) await ensureAuthorizationTables();
  const exec = opts?.tx ?? getDbExec();
  await exec.execute({
    sql: `DELETE FROM org_group_members WHERE org_id = ? AND group_id = ?`,
    args: [normalizedOrgId, normalizedGroupId],
  });
  await exec.execute({
    sql: `DELETE FROM authz_tuples
          WHERE org_id = ?
            AND (
              (object_type = 'group' AND object_id = ?)
              OR (principal_type = 'group' AND principal_id = ?)
            )`,
    args: [normalizedOrgId, groupObjId, groupObjId],
  });
  if (!opts?.tx) {
    invalidateAuthzCache(normalizedOrgId);
  }
}

export async function syncAppMemberRolesTuples(
  orgId: string,
  appId: string,
  email: string,
  roles: readonly string[],
  opts?: { tx?: DbExec | undefined; createdBy?: string | undefined },
): Promise<void> {
  const normalizedOrgId = orgId.trim();
  const normalizedAppId = appId.trim();
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedOrgId || !normalizedAppId || !normalizedEmail) return;
  if (!opts?.tx) await ensureAuthorizationTables();
  const exec = opts?.tx ?? getDbExec();

  const objectType = appTypeName(normalizedAppId);
  const objectId = appObjectId(normalizedOrgId, normalizedAppId);

  await exec.execute({
    sql: `DELETE FROM authz_tuples
          WHERE org_id = ?
            AND object_type = ?
            AND object_id = ?
            AND relation LIKE 'role_%'
            AND principal_type = 'user'
            AND LOWER(principal_id) = LOWER(?)`,
    args: [normalizedOrgId, objectType, objectId, normalizedEmail],
  });

  await writeAuthzTuple(
    normalizedOrgId,
    {
      object: formatOpenFgaObject(objectType, objectId),
      relation: "org",
      user: formatOpenFgaObject("org", normalizedOrgId),
    },
    { createdBy: opts?.createdBy, tx: exec },
  );

  for (const role of new Set(roles)) {
    await writeAuthzTuple(
      normalizedOrgId,
      {
        object: formatOpenFgaObject(objectType, objectId),
        relation: appRoleRelation(role),
        user: formatOpenFgaSubject("user", normalizedEmail),
      },
      { createdBy: opts?.createdBy, tx: exec },
    );
  }
  if (!opts?.tx) {
    invalidateAuthzCache(normalizedOrgId);
  }
}

export async function syncOrgAppEntitlement(
  orgId: string,
  appId: string,
  input: {
    ownerEmail: string;
    status?: "active" | "disabled";
    accessMode?: "restricted" | "all";
    updatedBy?: string;
  },
  opts?: { tx?: DbExec },
): Promise<void> {
  const normalizedOrgId = orgId.trim();
  const normalizedAppId = appId.trim();
  const ownerEmail = normalizeEmail(input.ownerEmail);
  if (!normalizedOrgId || !normalizedAppId || !ownerEmail) return;
  const status = input.status ?? "active";
  const accessMode = input.accessMode ?? "restricted";
  const updatedBy = normalizeEmail(input.updatedBy ?? ownerEmail);
  const now = Date.now();
  const objectId = appObjectId(normalizedOrgId, normalizedAppId);
  const objectType = appTypeName(normalizedAppId);
  const orgObj = formatOpenFgaObject("org", normalizedOrgId);
  const creatorUser = formatOpenFgaSubject("user", ownerEmail);

  const run = async (exec: DbExec): Promise<void> => {
    await exec.execute({
      sql: `INSERT INTO org_app_entitlements (
              org_id, app_id, owner_email, status, access_mode,
              created_at, updated_at, updated_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (org_id, app_id) DO UPDATE SET
              owner_email = EXCLUDED.owner_email,
              status = CASE WHEN ?::text IS NULL THEN org_app_entitlements.status ELSE ?::text END,
              access_mode = CASE WHEN ?::text IS NULL THEN org_app_entitlements.access_mode ELSE ?::text END,
              updated_at = EXCLUDED.updated_at,
              updated_by = EXCLUDED.updated_by`,
      args: [
        normalizedOrgId,
        normalizedAppId,
        ownerEmail,
        status,
        accessMode,
        now,
        now,
        updatedBy,
        input.status ?? null,
        input.status ?? null,
        input.accessMode ?? null,
        input.accessMode ?? null,
      ],
    });
    const types = getRegisteredAppPermissions(normalizedAppId)
      ? ["app_installation", objectType]
      : ["app_installation"];
    for (const type of types) {
      const obj = formatOpenFgaObject(type, objectId);
      await writeAuthzTuple(
        normalizedOrgId,
        { object: obj, relation: "org", user: orgObj },
        { createdBy: updatedBy, tx: exec },
      );
      await replaceAuthzTuplesForObjectRelation(
        normalizedOrgId,
        obj,
        "creator",
        [creatorUser],
        { createdBy: updatedBy, tx: exec },
      );
    }
  };

  if (opts?.tx) {
    await run(opts.tx);
  } else {
    await ensureAuthorizationTables();
    await runInTx(getDbExec(), run);
    invalidateAuthzCache(normalizedOrgId);
  }
}

export interface BackfillOrgAuthzResult {
  orgMembers: number;
  groups: number;
  appEntitlements: number;
  appMemberRoles: number;
}

async function tableExists(exec: DbExec, tableName: string): Promise<boolean> {
  const { rows } = await exec.execute({
    sql: `SELECT 1 FROM information_schema.tables
          WHERE table_schema = 'public' AND table_name = ? LIMIT 1`,
    args: [tableName],
  });
  return rows.length > 0;
}

export async function backfillOrgAuthorizationState(
  orgId: string,
  opts?: { tx?: DbExec },
): Promise<BackfillOrgAuthzResult> {
  const normalizedOrgId = orgId.trim();
  const result: BackfillOrgAuthzResult = {
    orgMembers: 0,
    groups: 0,
    appEntitlements: 0,
    appMemberRoles: 0,
  };
  if (!normalizedOrgId) return result;

  const run = async (exec: DbExec): Promise<void> => {
    const hasOrgMembersTable = await tableExists(exec, "org_members");
    const activeMembers = new Set<string>();
    if (hasOrgMembersTable) {
      const { rows } = await exec.execute({
        sql: `SELECT email, role FROM org_members
              WHERE org_id = ? AND federation_removal_pending_at IS NULL`,
        args: [normalizedOrgId],
      });
      for (const row of rows.filter(isRecord)) {
        const email = normalizeEmail(String(row.email ?? ""));
        const rawRole = String(row.role ?? "member");
        const role: "owner" | "admin" | "member" =
          rawRole === "owner" || rawRole === "admin" ? rawRole : "member";
        if (!email) continue;
        activeMembers.add(email);
        await syncOrgMemberTuple(normalizedOrgId, email, role, { tx: exec });
        result.orgMembers += 1;
      }
    }

    if (await tableExists(exec, "workspace_user_groups")) {
      const { rows } = await exec.execute({
        sql: `SELECT id, member_emails_json FROM workspace_user_groups WHERE org_id = ?`,
        args: [normalizedOrgId],
      });
      for (const row of rows.filter(isRecord)) {
        const groupId = String(row.id ?? "").trim();
        if (!groupId) continue;
        let parsed: unknown = [];
        const raw = row.member_emails_json;
        if (typeof raw === "string") {
          parsed = JSON.parse(raw);
        }
        const members = Array.isArray(parsed)
          ? parsed
              .filter((m): m is string => typeof m === "string")
              .filter(
                (m) =>
                  !hasOrgMembersTable || activeMembers.has(normalizeEmail(m)),
              )
          : [];
        await syncGroupMembers(normalizedOrgId, groupId, members, { tx: exec });
        result.groups += 1;
      }
    }

    if (await tableExists(exec, "workspace_apps")) {
      const { rows } = await exec.execute({
        sql: `SELECT id, owner_email, org_enabled, visibility FROM workspace_apps WHERE org_id = ?`,
        args: [normalizedOrgId],
      });
      for (const row of rows.filter(isRecord)) {
        const appId = String(row.id ?? "").trim();
        const ownerEmail = normalizeEmail(String(row.owner_email ?? ""));
        if (!appId || !ownerEmail) continue;
        const orgEnabled = row.org_enabled !== false && row.org_enabled !== 0;
        const accessMode = row.visibility === "org" ? "all" : "restricted";
        await syncOrgAppEntitlement(
          normalizedOrgId,
          appId,
          {
            ownerEmail,
            status: orgEnabled ? "active" : "disabled",
            accessMode,
          },
          { tx: exec },
        );
        result.appEntitlements += 1;
      }
    }

    if (await tableExists(exec, "app_member_roles")) {
      const { rows } = await exec.execute({
        sql: `SELECT app_id, LOWER(email) AS email, role FROM app_member_roles WHERE org_id = ?`,
        args: [normalizedOrgId],
      });
      const grouped = new Map<string, string[]>();
      for (const row of rows.filter(isRecord)) {
        const appId = String(row.app_id ?? "").trim();
        const email = normalizeEmail(String(row.email ?? ""));
        const role = String(row.role ?? "").trim();
        if (!appId || !email || !role) continue;
        if (hasOrgMembersTable && !activeMembers.has(email)) continue;
        const key = `${appId}\0${email}`;
        const list = grouped.get(key) ?? [];
        list.push(role);
        grouped.set(key, list);
      }
      for (const [key, roles] of grouped.entries()) {
        const [appId = "", email = ""] = key.split("\0");
        await syncAppMemberRolesTuples(normalizedOrgId, appId, email, roles, {
          tx: exec,
        });
        result.appMemberRoles += roles.length;
      }
    }
  };

  if (opts?.tx) {
    await run(opts.tx);
  } else {
    await ensureAuthorizationTables();
    await runInTx(getDbExec(), run);
    invalidateAuthzCache(normalizedOrgId);
  }
  return result;
}
