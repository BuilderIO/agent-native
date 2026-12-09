import { randomUUID } from "node:crypto";

import { getDbExec } from "../db/client.js";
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
  ],
});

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
