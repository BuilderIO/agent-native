import { randomUUID } from "node:crypto";

import {
  getDbExec,
  getEnclosingTransactionDbExec,
  type DbExec,
} from "../db/client.js";
import { ensureTableExists } from "../db/ddl-guard.js";
import { sql, type SqlFragment } from "../db/sql.js";
import { defineStore } from "../db/store-registry.js";
import { identityRekeysStore } from "./rekey-ledger.js";
import {
  ensureTable as ensureRetiredEmailsTable,
  identityCredentialLockKey,
  readEmailRetiredAt,
} from "./retired-emails.js";

export const IDENTITY_SUBJECTS_CREATE_SQL = `CREATE TABLE IF NOT EXISTS identity_subjects (
  email TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL UNIQUE,
  created_at BIGINT NOT NULL
)`;

export const identitySubjectsStore = defineStore({
  id: "identity_subjects",
  after: ["app_secrets", "identity_retired_emails", "identity_rekeys"],
  migrations: [
    {
      name: "baseline",
      run: async () => {
        await ensureTableExists(
          "identity_subjects",
          IDENTITY_SUBJECTS_CREATE_SQL,
        );
      },
    },
    {
      name: "backfill-user-secrets",
      kind: "data",
      run: async (exec) => {
        await backfillUserSecretSubjects(exec);
      },
    },
  ],
});

/**
 * Gives every email that keys user-scope `app_secrets` rows a subject and
 * moves the newest row per key onto it. A key the subject already holds keeps
 * the subject's row: reads already return that one. A retired address gets no
 * subject: its rows belong to whoever rekeyed away, not its next holder.
 */
export async function backfillUserSecretSubjects(exec: DbExec): Promise<void> {
  if (!(await tableExists(exec, "app_secrets"))) return;
  const notRetired = (await tableExists(exec, "identity_retired_emails"))
    ? "AND NOT EXISTS (SELECT 1 FROM identity_retired_emails r WHERE r.email = LOWER(s.scope_id))"
    : "";
  // raw-sql-ok: notRetired is one of two constant clauses, never input
  await exec.execute({
    sql: `WITH emails AS (
            SELECT DISTINCT LOWER(s.scope_id) AS email FROM app_secrets s
             WHERE s.scope = 'user'
               AND NOT EXISTS (SELECT 1 FROM identity_subjects i WHERE i.subject_id = s.scope_id)
               ${notRetired}
          ), created AS (
            INSERT INTO identity_subjects (email, subject_id, created_at)
            SELECT email, gen_random_uuid()::text, ? FROM emails
            ON CONFLICT (email) DO NOTHING
            RETURNING email, subject_id
          ), subjects AS (
            SELECT email, subject_id FROM created
            UNION ALL
            SELECT i.email, i.subject_id FROM identity_subjects i JOIN emails e ON e.email = i.email
          ), moves AS (
            SELECT DISTINCT ON (sub.subject_id, s.key) s.id, sub.subject_id
              FROM app_secrets s JOIN subjects sub ON sub.email = LOWER(s.scope_id)
             WHERE s.scope = 'user'
               AND NOT EXISTS (SELECT 1 FROM app_secrets k WHERE k.scope = 'user' AND k.scope_id = sub.subject_id AND k.key = s.key)
             ORDER BY sub.subject_id, s.key, s.updated_at DESC
          )
          UPDATE app_secrets t SET scope_id = moves.subject_id FROM moves WHERE t.id = moves.id`, // guard:allow-unbounded-read — the emails of user-scope rows, read once per database
    args: [Date.now()],
  });
}

async function tableExists(exec: DbExec, table: string): Promise<boolean> {
  const { rows } = await exec.execute({
    sql: `SELECT to_regclass(?) IS NOT NULL AS present`,
    args: [table],
  });
  const present = rows[0]?.present;
  if (typeof present !== "boolean")
    throw new Error(`Could not tell whether ${table} exists.`);
  return present;
}

export async function ensureIdentitySubjectsTable(): Promise<void> {
  await Promise.all([
    identitySubjectsStore.ready(),
    ensureRetiredEmailsTable(),
    identityRekeysStore.ready(),
  ]);
}

export function normalizeSubjectEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Matches the `scope_id` of the user's rows: their `subject_id` once they have
 * one, else their email in either the casing given or lowercase, which keys
 * rows written before subjects existed. A retired address has no email
 * fallback, and the old address of a pending rekey matches nothing, so
 * whoever holds an address next never reads rows left under it. Reads never
 * create a subject.
 */
export function userScopeMatch(email: string): SqlFragment {
  const normalized = sql.value(normalizeSubjectEmail(email));
  return sql`(NOT EXISTS (SELECT 1 FROM identity_rekeys WHERE status = 'pending' AND LOWER(old_email) = ${normalized}) AND (scope_id = (SELECT subject_id FROM identity_subjects WHERE email = ${normalized}) OR (NOT EXISTS (SELECT 1 FROM identity_subjects WHERE email = ${normalized}) AND NOT EXISTS (SELECT 1 FROM identity_retired_emails WHERE email = ${normalized}) AND scope_id IN (${sql.value(email)}, ${normalized}))))`;
}

/**
 * The user's `subject_id`, created on first use. One statement creates it and
 * moves the user's email-keyed `app_secrets` rows onto it, so no reader ever
 * sees a subject whose user's older secrets are still keyed by email. Creation
 * takes the identity credential lock, as rekey and offboarding do, and refuses
 * an address a rekey retired until an account holds it again; a new holder
 * adopts nothing left under it. Either address of a pending rekey is refused
 * until the rekey completes. A caller's open transaction is used as is: a
 * handle that cannot open a transaction is one. Callers must have ensured the
 * `app_secrets` table.
 */
export async function resolveSubjectId(email: string): Promise<string> {
  const normalized = normalizeSubjectEmail(email);
  if (!normalized) throw new Error("resolveSubjectId requires an email");
  await ensureIdentitySubjectsTable();
  await assertNoPendingRekey(getDbExec(), normalized);
  const existing = await readSubjectId(getDbExec(), normalized);
  if (existing) return existing;
  const db =
    getEnclosingTransactionDbExec({ allowUnscoped: true }) ?? getDbExec();
  return db.transaction
    ? db.transaction((tx) => createSubject(tx, normalized))
    : createSubject(db, normalized);
}

async function createSubject(tx: DbExec, normalized: string): Promise<string> {
  await tx.execute({
    sql: "SELECT pg_advisory_xact_lock(hashtextextended(?, 0::bigint))",
    args: [identityCredentialLockKey(normalized)],
  });
  await assertNoPendingRekey(tx, normalized);
  const raced = await readSubjectId(tx, normalized);
  if (raced) return raced;
  const retired = (await readEmailRetiredAt(tx, normalized)) !== null;
  if (retired) {
    const { rows } = await tx.execute({
      sql: `SELECT 1 FROM "user" WHERE LOWER("email") = ? LIMIT 1`,
      args: [normalized],
    });
    if (!rows.length)
      throw new Error(
        "This address moved to another account and has no account of its own.",
      );
  }
  const subjectId = randomUUID();
  await tx.execute({
    sql: `INSERT INTO identity_subjects (email, subject_id, created_at) VALUES (?, ?, ?)`,
    args: [normalized, subjectId, Date.now()],
  });
  if (!retired)
    await tx.execute({
      sql: `UPDATE app_secrets SET scope_id = ?
             WHERE id IN (
               SELECT DISTINCT ON (key) id FROM app_secrets
                WHERE scope = 'user' AND LOWER(scope_id) = ?
                ORDER BY key, updated_at DESC)`, // guard:allow-unbounded-read — one row per key of this user
      args: [subjectId, normalized],
    });
  return subjectId;
}

/**
 * The user's `subject_id`, or null when they have none yet or the address is
 * the old one of a pending rekey.
 */
export function findSubjectId(email: string): Promise<string | null> {
  return readSubjectId(getDbExec(), normalizeSubjectEmail(email));
}

async function readSubjectId(
  exec: DbExec,
  email: string,
): Promise<string | null> {
  const { rows } = await exec.execute({
    sql: `SELECT subject_id FROM identity_subjects WHERE email = ? AND NOT EXISTS (SELECT 1 FROM identity_rekeys WHERE status = 'pending' AND LOWER(old_email) = ?)`,
    args: [email, email],
  });
  if (!rows.length) return null;
  const subjectId = rows[0].subject_id;
  if (typeof subjectId !== "string" || !subjectId)
    throw new Error("identity_subjects.subject_id is unreadable.");
  return subjectId;
}

async function assertNoPendingRekey(
  exec: DbExec,
  email: string,
): Promise<void> {
  const { rows } = await exec.execute({
    sql: `SELECT 1 FROM identity_rekeys WHERE status = 'pending' AND (LOWER(old_email) = ? OR LOWER(new_email) = ?) LIMIT 1`,
    args: [email, email],
  });
  if (rows.length)
    throw new Error(
      "An email change for this address is still being applied. Try again shortly.",
    );
}
