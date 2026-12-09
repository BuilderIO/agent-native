import { randomUUID } from "node:crypto";

import { getDbExec, type DbExec } from "../db/client.js";
import { ensureTableExists } from "../db/ddl-guard.js";
import { sql, type SqlFragment } from "../db/sql.js";
import { defineStore } from "../db/store-registry.js";

export const IDENTITY_SUBJECTS_CREATE_SQL = `CREATE TABLE IF NOT EXISTS identity_subjects (
  email TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL UNIQUE,
  created_at BIGINT NOT NULL
)`;

export const identitySubjectsStore = defineStore({
  id: "identity_subjects",
  after: ["app_secrets"],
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
 * the subject's row: reads already return that one.
 */
export async function backfillUserSecretSubjects(exec: DbExec): Promise<void> {
  const { rows } = await exec.execute({
    sql: `SELECT to_regclass('app_secrets') IS NOT NULL AS present`,
    args: [],
  });
  const present = rows[0]?.present;
  if (typeof present !== "boolean")
    throw new Error("Could not tell whether app_secrets exists.");
  if (!present) return;
  await exec.execute({
    sql: `WITH emails AS (
            SELECT DISTINCT LOWER(s.scope_id) AS email FROM app_secrets s
             WHERE s.scope = 'user'
               AND NOT EXISTS (SELECT 1 FROM identity_subjects i WHERE i.subject_id = s.scope_id)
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

export function ensureIdentitySubjectsTable(): Promise<void> {
  return identitySubjectsStore.ready();
}

export function normalizeSubjectEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * The `scope_id` the user's rows are under: their `subject_id` once they have
 * one, else their email, which keys rows written before subjects existed.
 * Reads never create a subject.
 */
export function userScopeId(email: string): SqlFragment {
  return sql`COALESCE((SELECT subject_id FROM identity_subjects WHERE email = ${sql.value(normalizeSubjectEmail(email))}), ${sql.value(email)})`;
}

/**
 * The user's `subject_id`, created on first use. One statement creates it and
 * moves the user's email-keyed `app_secrets` rows onto it, so no reader ever
 * sees a subject whose user's older secrets are still keyed by email. Callers
 * must have ensured the `app_secrets` table.
 */
export async function resolveSubjectId(email: string): Promise<string> {
  const normalized = normalizeSubjectEmail(email);
  if (!normalized) throw new Error("resolveSubjectId requires an email");
  await ensureIdentitySubjectsTable();
  const db = getDbExec();
  const existing = await readSubjectId(normalized);
  if (existing) return existing;
  const { rows } = await db.execute({
    sql: `WITH created AS (
            INSERT INTO identity_subjects (email, subject_id, created_at)
            VALUES (?, ?, ?)
            ON CONFLICT (email) DO NOTHING
            RETURNING subject_id
          ), adopted AS (
            UPDATE app_secrets SET scope_id = (SELECT subject_id FROM created)
             WHERE EXISTS (SELECT 1 FROM created) AND id IN (
               SELECT DISTINCT ON (key) id FROM app_secrets
                WHERE scope = 'user' AND LOWER(scope_id) = ?
                ORDER BY key, updated_at DESC)
            RETURNING id
          )
          SELECT subject_id FROM created`, // guard:allow-unbounded-read — the one row this statement inserted
    args: [normalized, randomUUID(), Date.now(), normalized],
  });
  const created = rows[0]?.subject_id;
  if (typeof created === "string" && created) return created;
  const raced = await readSubjectId(normalized);
  if (raced) return raced;
  throw new Error("identity_subjects has no row after creating one.");
}

/** The user's `subject_id`, or null when they have none yet. */
export function findSubjectId(email: string): Promise<string | null> {
  return readSubjectId(normalizeSubjectEmail(email));
}

async function readSubjectId(email: string): Promise<string | null> {
  const { rows } = await getDbExec().execute({
    sql: `SELECT subject_id FROM identity_subjects WHERE email = ?`,
    args: [email],
  });
  if (!rows.length) return null;
  const subjectId = rows[0].subject_id;
  if (typeof subjectId !== "string" || !subjectId)
    throw new Error("identity_subjects.subject_id is unreadable.");
  return subjectId;
}
