import { defineCache, requestScopedMap } from "../cache/index.js";
import { getDbExec, type DbExec } from "../db/client.js";
import { registerMemberOrgCacheInvalidator } from "../org/request-org-cache.js";
import {
  evaluateBoundedOpenFgaCheck,
  evaluateBoundedOpenFgaExpand,
  type BoundedCheckQuery,
  type BoundedCheckResult,
  type OpenFgaExpandNode,
} from "./fga-yaml-runner.js";
import {
  getCompiledWorkspaceAuthorizationModel,
  type CompiledWorkspaceAuthorizationModel,
} from "./manifest.js";
import {
  checkAdditiveModelEvolution,
  formatOpenFgaObject,
  formatOpenFgaSubject,
  InvalidAuthorizationModelError,
  parseOpenFgaRef,
  type OpenFgaAuthorizationModel,
  type OpenFgaTupleKey,
} from "./openfga-model.js";
import { ensureAuthorizationTables } from "./store.js";

const AUTHZ_CACHE_TTL_MS = 15_000;

const requestOrgTuples = requestScopedMap<Promise<OpenFgaTupleKey[]>>();
const processOrgTuples = defineCache<OpenFgaTupleKey[]>({
  name: "authz.org-tuples",
  ttlMs: AUTHZ_CACHE_TTL_MS,
  maxEntries: 2_048,
});

const requestOrgGroupMembers = requestScopedMap<Promise<string[]>>();
const processOrgGroupMembers = defineCache<string[]>({
  name: "authz.org-group-members",
  ttlMs: AUTHZ_CACHE_TTL_MS,
  maxEntries: 4_096,
});

export function invalidateAuthzCache(orgId?: string): void {
  const normalizedOrgId = orgId?.trim();
  const tupleReq = requestOrgTuples();
  const groupReq = requestOrgGroupMembers();
  if (normalizedOrgId) {
    tupleReq?.delete(normalizedOrgId);
    void processOrgTuples.delete(normalizedOrgId);
    if (groupReq) {
      for (const key of groupReq.keys()) {
        if (key.startsWith(`${normalizedOrgId}\0`)) {
          groupReq.delete(key);
        }
      }
    }
    void processOrgGroupMembers.clear();
    return;
  }
  tupleReq?.clear();
  groupReq?.clear();
  void processOrgTuples.clear();
  void processOrgGroupMembers.clear();
}

registerMemberOrgCacheInvalidator(() => {
  invalidateAuthzCache();
});

function normalizePrincipalId(type: string, id: string): string {
  return type === "user" ? id.trim().toLowerCase() : id.trim();
}

interface ParsedTupleColumns {
  objectType: string;
  objectId: string;
  relation: string;
  principalType: string;
  principalId: string;
  principalRelation: string;
}

function tupleToColumns(tuple: OpenFgaTupleKey): ParsedTupleColumns {
  const obj = parseOpenFgaRef(tuple.object);
  const sub = parseOpenFgaRef(tuple.user);
  return {
    objectType: obj.type,
    objectId: obj.id,
    relation: tuple.relation,
    principalType: sub.type,
    principalId: normalizePrincipalId(sub.type, sub.id),
    principalRelation: sub.wildcard ? "*" : (sub.relation ?? ""),
  };
}

function rowToTuple(row: Record<string, unknown>): OpenFgaTupleKey {
  const objectType = String(row.object_type ?? "");
  const objectId = String(row.object_id ?? "");
  const relation = String(row.relation ?? "");
  const principalType = String(row.principal_type ?? "");
  const principalId = String(row.principal_id ?? "");
  const principalRelation = String(row.principal_relation ?? "");
  const user =
    principalRelation === "*"
      ? formatOpenFgaSubject(principalType, "*")
      : principalRelation
        ? formatOpenFgaSubject(principalType, principalId, principalRelation)
        : formatOpenFgaSubject(principalType, principalId);
  return {
    object: formatOpenFgaObject(objectType, objectId),
    relation,
    user,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function writeAuthzTuple(
  orgId: string,
  tuple: OpenFgaTupleKey,
  opts?: { createdBy?: string | undefined; tx?: DbExec | undefined },
): Promise<void> {
  const normalizedOrgId = orgId.trim();
  const cols = tupleToColumns(tuple);
  if (!opts?.tx) await ensureAuthorizationTables();
  const exec = opts?.tx ?? getDbExec();
  await exec.execute({
    sql: `INSERT INTO authz_tuples (
            org_id, object_type, object_id, relation,
            principal_type, principal_id, principal_relation,
            created_by, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT DO NOTHING`,
    args: [
      normalizedOrgId,
      cols.objectType,
      cols.objectId,
      cols.relation,
      cols.principalType,
      cols.principalId,
      cols.principalRelation,
      opts?.createdBy?.trim().toLowerCase() ?? "",
      Date.now(),
    ],
  });
  if (!opts?.tx) {
    invalidateAuthzCache(normalizedOrgId);
  }
}

export async function deleteAuthzTuple(
  orgId: string,
  tuple: OpenFgaTupleKey,
  opts?: { tx?: DbExec | undefined },
): Promise<number> {
  const normalizedOrgId = orgId.trim();
  const cols = tupleToColumns(tuple);
  if (!opts?.tx) await ensureAuthorizationTables();
  const exec = opts?.tx ?? getDbExec();
  const result =
    cols.principalType === "user"
      ? await exec.execute({
          sql: `DELETE FROM authz_tuples
                WHERE org_id = ?
                  AND object_type = ?
                  AND object_id = ?
                  AND relation = ?
                  AND principal_type = ?
                  AND LOWER(principal_id) = LOWER(?)
                  AND principal_relation = ?`,
          args: [
            normalizedOrgId,
            cols.objectType,
            cols.objectId,
            cols.relation,
            cols.principalType,
            cols.principalId,
            cols.principalRelation,
          ],
        })
      : await exec.execute({
          sql: `DELETE FROM authz_tuples
                WHERE org_id = ?
                  AND object_type = ?
                  AND object_id = ?
                  AND relation = ?
                  AND principal_type = ?
                  AND principal_id = ?
                  AND principal_relation = ?`,
          args: [
            normalizedOrgId,
            cols.objectType,
            cols.objectId,
            cols.relation,
            cols.principalType,
            cols.principalId,
            cols.principalRelation,
          ],
        });
  if (!opts?.tx) {
    invalidateAuthzCache(normalizedOrgId);
  }
  return result.rowsAffected;
}

function runInTx<T>(exec: DbExec, fn: (tx: DbExec) => Promise<T>): Promise<T> {
  return exec.transaction ? exec.transaction(fn) : fn(exec);
}

export async function replaceAuthzTuplesForObjectRelation(
  orgId: string,
  object: string,
  relation: string,
  users: readonly string[],
  opts?: { createdBy?: string | undefined; tx?: DbExec | undefined },
): Promise<void> {
  const normalizedOrgId = orgId.trim();
  const obj = parseOpenFgaRef(object);
  const run = async (exec: DbExec): Promise<void> => {
    await exec.execute({
      sql: `DELETE FROM authz_tuples
            WHERE org_id = ? AND object_type = ? AND object_id = ? AND relation = ?`,
      args: [normalizedOrgId, obj.type, obj.id, relation],
    });
    const now = Date.now();
    const createdBy = opts?.createdBy?.trim().toLowerCase() ?? "";
    const uniqueUsers = [...new Set(users)];
    for (const user of uniqueUsers) {
      const sub = parseOpenFgaRef(user);
      await exec.execute({
        sql: `INSERT INTO authz_tuples (
                org_id, object_type, object_id, relation,
                principal_type, principal_id, principal_relation,
                created_by, created_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT DO NOTHING`,
        args: [
          normalizedOrgId,
          obj.type,
          obj.id,
          relation,
          sub.type,
          normalizePrincipalId(sub.type, sub.id),
          sub.wildcard ? "*" : (sub.relation ?? ""),
          createdBy,
          now,
        ],
      });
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

async function loadOrgAuthzTuples(
  orgId: string,
  exec: DbExec,
): Promise<OpenFgaTupleKey[]> {
  const { rows } = await exec.execute({
    sql: `SELECT object_type, object_id, relation, principal_type, principal_id, principal_relation
          FROM authz_tuples
          WHERE org_id = ?`,
    args: [orgId],
  });
  return rows.filter(isRecord).map(rowToTuple);
}

export async function readOrgAuthzTuples(
  orgId: string,
  opts?: { tx?: DbExec | undefined; bypassCache?: boolean | undefined },
): Promise<OpenFgaTupleKey[]> {
  const normalizedOrgId = orgId.trim();
  if (!normalizedOrgId) return [];

  if (opts?.tx || opts?.bypassCache) {
    if (!opts.tx) await ensureAuthorizationTables();
    return loadOrgAuthzTuples(normalizedOrgId, opts.tx ?? getDbExec());
  }

  const reqMap = requestOrgTuples();
  const cachedReq = reqMap?.get(normalizedOrgId);
  if (cachedReq) return cachedReq;

  const promise = processOrgTuples
    .getOrLoad(normalizedOrgId, async () => {
      await ensureAuthorizationTables();
      return loadOrgAuthzTuples(normalizedOrgId, getDbExec());
    })
    .catch((err) => {
      reqMap?.delete(normalizedOrgId);
      throw err;
    });

  reqMap?.set(normalizedOrgId, promise);
  return promise;
}

export async function publishWorkspaceAuthorizationModel(
  compiled: CompiledWorkspaceAuthorizationModel,
  opts?: { scope?: string; enforceAdditive?: boolean; tx?: DbExec },
): Promise<{ modelId: string; activated: boolean }> {
  const scope = opts?.scope?.trim() || "workspace";
  const run = async (
    exec: DbExec,
  ): Promise<{ modelId: string; activated: boolean }> => {
    if (opts?.enforceAdditive) {
      const active = await exec.execute({
        sql: `SELECT model_json FROM authz_models WHERE scope = ? AND is_active = TRUE LIMIT 1`,
        args: [scope],
      });
      const prevRow = active.rows[0];
      if (isRecord(prevRow) && typeof prevRow.model_json === "string") {
        const previousModel = JSON.parse(
          prevRow.model_json,
        ) as OpenFgaAuthorizationModel;
        const evolution = checkAdditiveModelEvolution(
          previousModel,
          compiled.model,
        );
        if (!evolution.compatible) {
          throw new InvalidAuthorizationModelError(
            "breaking_evolution",
            `Cannot activate model "${compiled.modelId}": ${evolution.breakingChanges.join(" ")}`,
          );
        }
      }
    }

    const rowId =
      scope === "workspace" ? compiled.modelId : `${scope}:${compiled.modelId}`;
    await exec.execute({
      sql: `INSERT INTO authz_models (
              id, scope, schema_version, model_json, catalog_json, dsl, created_at, is_active
            ) VALUES (?, ?, ?, ?, ?, ?, ?, FALSE)
            ON CONFLICT (id) DO NOTHING`,
      args: [
        rowId,
        scope,
        compiled.model.schema_version,
        JSON.stringify(compiled.model),
        JSON.stringify(compiled.catalog),
        compiled.dsl,
        Date.now(),
      ],
    });
    await exec.execute({
      sql: `UPDATE authz_models SET is_active = FALSE WHERE scope = ? AND id <> ? AND is_active = TRUE`,
      args: [scope, rowId],
    });
    await exec.execute({
      sql: `UPDATE authz_models SET is_active = TRUE WHERE id = ? AND scope = ?`,
      args: [rowId, scope],
    });
    return { modelId: compiled.modelId, activated: true };
  };

  if (opts?.tx) {
    return run(opts.tx);
  }
  await ensureAuthorizationTables();
  return runInTx(getDbExec(), run);
}

export async function getActiveAuthorizationModel(opts?: {
  scope?: string;
  tx?: DbExec;
}): Promise<OpenFgaAuthorizationModel> {
  const scope = opts?.scope?.trim() || "workspace";
  if (!opts?.tx) await ensureAuthorizationTables();
  const exec = opts?.tx ?? getDbExec();
  const { rows } = await exec.execute({
    sql: `SELECT model_json FROM authz_models WHERE scope = ? AND is_active = TRUE LIMIT 1`,
    args: [scope],
  });
  const row = rows[0];
  if (isRecord(row) && typeof row.model_json === "string") {
    return JSON.parse(row.model_json) as OpenFgaAuthorizationModel;
  }
  return getCompiledWorkspaceAuthorizationModel().model;
}

export interface AuthzEvalOptions {
  model?: OpenFgaAuthorizationModel | undefined;
  contextualTuples?: readonly OpenFgaTupleKey[] | undefined;
  tx?: DbExec | undefined;
  bypassCache?: boolean | undefined;
}

function filterTuplesForModel(
  model: OpenFgaAuthorizationModel,
  tuples: readonly OpenFgaTupleKey[],
): OpenFgaTupleKey[] {
  const typeMap = new Map(model.type_definitions.map((t) => [t.type, t]));
  return tuples.filter((tuple) => {
    let objRef: ReturnType<typeof parseOpenFgaRef>;
    let userRef: ReturnType<typeof parseOpenFgaRef>;
    try {
      objRef = parseOpenFgaRef(tuple.object);
      userRef = parseOpenFgaRef(tuple.user);
    } catch (error) {
      if (error instanceof InvalidAuthorizationModelError) {
        // coercion-ok: skip stale malformed stored tuples from older models
        return false;
      }
      throw error;
    }
    if (objRef.relation || objRef.wildcard) return false;
    const relations = typeMap.get(objRef.type)?.metadata?.relations;
    if (!relations) return false;
    const allowed = new Map(Object.entries(relations)).get(
      tuple.relation,
    )?.directly_related_user_types;
    if (!allowed || allowed.length === 0) return false;
    return allowed.some((ref) => {
      if (ref.type !== userRef.type) return false;
      if (userRef.wildcard) return ref.wildcard !== undefined;
      if (ref.wildcard !== undefined) return false;
      return (ref.relation ?? undefined) === (userRef.relation ?? undefined);
    });
  });
}

export async function checkAuthz(
  orgId: string,
  query: BoundedCheckQuery,
  opts?: AuthzEvalOptions,
): Promise<BoundedCheckResult> {
  const model = opts?.model ?? getCompiledWorkspaceAuthorizationModel().model;
  const rawTuples = await readOrgAuthzTuples(orgId, {
    tx: opts?.tx,
    bypassCache: opts?.bypassCache,
  });
  const tuples = filterTuplesForModel(model, rawTuples);
  return evaluateBoundedOpenFgaCheck(
    model,
    tuples,
    query,
    opts?.contextualTuples !== undefined
      ? { contextualTuples: opts.contextualTuples }
      : undefined,
  );
}

export async function batchCheckAuthz(
  orgId: string,
  queries: readonly BoundedCheckQuery[],
  opts?: AuthzEvalOptions,
): Promise<BoundedCheckResult[]> {
  if (queries.length === 0) return [];
  const model = opts?.model ?? getCompiledWorkspaceAuthorizationModel().model;
  const rawTuples = await readOrgAuthzTuples(orgId, {
    tx: opts?.tx,
    bypassCache: opts?.bypassCache,
  });
  const tuples = filterTuplesForModel(model, rawTuples);
  const evalOpts =
    opts?.contextualTuples !== undefined
      ? { contextualTuples: opts.contextualTuples }
      : undefined;
  return queries.map((query) =>
    evaluateBoundedOpenFgaCheck(model, tuples, query, evalOpts),
  );
}

export async function expandAuthz(
  orgId: string,
  query: { relation: string; object: string },
  opts?: Omit<AuthzEvalOptions, "contextualTuples">,
): Promise<OpenFgaExpandNode> {
  const model = opts?.model ?? getCompiledWorkspaceAuthorizationModel().model;
  const rawTuples = await readOrgAuthzTuples(orgId, {
    tx: opts?.tx,
    bypassCache: opts?.bypassCache,
  });
  const tuples = filterTuplesForModel(model, rawTuples);
  return evaluateBoundedOpenFgaExpand(model, tuples, query);
}

export async function listAuthzObjects(
  orgId: string,
  query: { user: string; relation: string; objectType: string },
  opts?: AuthzEvalOptions,
): Promise<string[]> {
  const model = opts?.model ?? getCompiledWorkspaceAuthorizationModel().model;
  const rawTuples = await readOrgAuthzTuples(orgId, {
    tx: opts?.tx,
    bypassCache: opts?.bypassCache,
  });
  const tuples = filterTuplesForModel(model, rawTuples);
  const allTuples = opts?.contextualTuples?.length
    ? [...tuples, ...opts.contextualTuples]
    : tuples;
  const prefix = `${query.objectType}:`;
  const candidateObjects = new Set<string>();
  for (const tuple of allTuples) {
    if (tuple.object.startsWith(prefix)) {
      candidateObjects.add(tuple.object);
    }
  }
  const evalOpts =
    opts?.contextualTuples !== undefined
      ? { contextualTuples: opts.contextualTuples }
      : undefined;
  const results: string[] = [];
  for (const object of [...candidateObjects].sort()) {
    const decision = evaluateBoundedOpenFgaCheck(
      model,
      tuples,
      { user: query.user, relation: query.relation, object },
      evalOpts,
    );
    if (decision.allowed) results.push(object);
  }
  return results;
}

export async function listAuthzPrincipals(
  orgId: string,
  query: {
    object: string;
    relation: string;
    subjectTypes?: readonly ("user" | "service_principal")[];
  },
  opts?: AuthzEvalOptions,
): Promise<string[]> {
  const model = opts?.model ?? getCompiledWorkspaceAuthorizationModel().model;
  const rawTuples = await readOrgAuthzTuples(orgId, {
    tx: opts?.tx,
    bypassCache: opts?.bypassCache,
  });
  const tuples = filterTuplesForModel(model, rawTuples);
  const allTuples = opts?.contextualTuples?.length
    ? [...tuples, ...opts.contextualTuples]
    : tuples;
  const allowedTypes = new Set<string>(
    query.subjectTypes ?? ["user", "service_principal"],
  );
  const candidates = new Set<string>();
  for (const tuple of allTuples) {
    const ref = parseOpenFgaRef(tuple.user);
    if (!ref.relation && !ref.wildcard && allowedTypes.has(ref.type)) {
      candidates.add(formatOpenFgaSubject(ref.type, ref.id));
    }
  }
  const evalOpts =
    opts?.contextualTuples !== undefined
      ? { contextualTuples: opts.contextualTuples }
      : undefined;
  const results: string[] = [];
  for (const user of [...candidates].sort()) {
    const decision = evaluateBoundedOpenFgaCheck(
      model,
      tuples,
      { user, relation: query.relation, object: query.object },
      evalOpts,
    );
    if (decision.allowed) results.push(user);
  }
  return results;
}

async function loadOrgGroupIdsForPrincipal(
  orgId: string,
  principalType: string,
  principalId: string,
  exec: DbExec,
): Promise<string[]> {
  const { rows } =
    principalType === "user"
      ? await exec.execute({
          sql: `SELECT group_id
                FROM org_group_members
                WHERE org_id = ? AND principal_type = ? AND LOWER(principal_id) = LOWER(?)
                ORDER BY group_id ASC`,
          args: [orgId, principalType, principalId],
        })
      : await exec.execute({
          sql: `SELECT group_id
                FROM org_group_members
                WHERE org_id = ? AND principal_type = ? AND principal_id = ?
                ORDER BY group_id ASC`,
          args: [orgId, principalType, principalId],
        });
  return rows
    .filter(isRecord)
    .map((r) => String(r.group_id ?? ""))
    .filter(Boolean);
}

export async function listOrgGroupIdsForPrincipal(
  orgId: string,
  principalType: "user" | "service_principal",
  principalId: string,
  opts?: { tx?: DbExec | undefined; bypassCache?: boolean | undefined },
): Promise<string[]> {
  const normalizedOrgId = orgId.trim();
  const normalizedPrincipal = normalizePrincipalId(principalType, principalId);
  if (!normalizedOrgId || !normalizedPrincipal) return [];

  if (opts?.tx || opts?.bypassCache) {
    if (!opts.tx) await ensureAuthorizationTables();
    return loadOrgGroupIdsForPrincipal(
      normalizedOrgId,
      principalType,
      normalizedPrincipal,
      opts.tx ?? getDbExec(),
    );
  }

  const cacheKey = `${normalizedOrgId}\0${principalType}\0${normalizedPrincipal}`;
  const reqMap = requestOrgGroupMembers();
  const cachedReq = reqMap?.get(cacheKey);
  if (cachedReq) return cachedReq;

  const promise = processOrgGroupMembers
    .getOrLoad(cacheKey, async () => {
      await ensureAuthorizationTables();
      return loadOrgGroupIdsForPrincipal(
        normalizedOrgId,
        principalType,
        normalizedPrincipal,
        getDbExec(),
      );
    })
    .catch((err) => {
      reqMap?.delete(cacheKey);
      throw err;
    });

  reqMap?.set(cacheKey, promise);
  return promise;
}

export interface Tier1CallerPrincipals {
  orgRole: "owner" | "admin" | "member" | null;
  isOrgAdmin: boolean;
  groupIds: string[];
}

export async function resolveCallerTier1Principals(
  orgId: string,
  userEmail: string,
  opts?: { tx?: DbExec | undefined; bypassCache?: boolean | undefined },
): Promise<Tier1CallerPrincipals> {
  const normalizedOrgId = orgId.trim();
  const normalizedEmail = userEmail.trim().toLowerCase();
  if (!normalizedOrgId || !normalizedEmail) {
    return { orgRole: null, isOrgAdmin: false, groupIds: [] };
  }
  const userRef = formatOpenFgaSubject("user", normalizedEmail);
  const orgRef = formatOpenFgaObject("org", normalizedOrgId);
  const model = getCompiledWorkspaceAuthorizationModel().model;

  const [roleChecks, groupIds] = await Promise.all([
    batchCheckAuthz(
      normalizedOrgId,
      [
        { user: userRef, relation: "owner", object: orgRef },
        { user: userRef, relation: "admin", object: orgRef },
        { user: userRef, relation: "member", object: orgRef },
      ],
      { model, tx: opts?.tx, bypassCache: opts?.bypassCache },
    ),
    listOrgGroupIdsForPrincipal(normalizedOrgId, "user", normalizedEmail, {
      tx: opts?.tx,
      bypassCache: opts?.bypassCache,
    }),
  ]);

  const orgRole = roleChecks[0]?.allowed
    ? "owner"
    : roleChecks[1]?.allowed
      ? "admin"
      : roleChecks[2]?.allowed
        ? "member"
        : null;

  return {
    orgRole,
    isOrgAdmin: orgRole === "owner" || orgRole === "admin",
    groupIds,
  };
}
