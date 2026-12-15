import { readOrgMemberRole } from "@agent-native/core/server";
import { getRequestOrgId } from "@agent-native/core/server/request-context";
import { and, count, eq, inArray, ne, sql } from "drizzle-orm";
import { createError } from "h3";

import { getDb, schema } from "../db/index.js";
import { nanoid, ownerEmailMatches } from "./recordings.js";

export type VocabularyScope = "personal" | "team";

export async function requireTeamEditor(email: string) {
  const orgId = getRequestOrgId();
  if (orgId) {
    const role = await readOrgMemberRole(orgId, email);
    if (role === "owner" || role === "admin") return orgId;
  }
  throw createError({
    statusCode: 403,
    statusMessage: "Organization not found or access denied",
  });
}

export const MAX_TEAM_VOCABULARY = 1000;

function teamVocabularyFull(): Error {
  return createError({
    statusCode: 409,
    statusMessage: `An organization can have at most ${MAX_TEAM_VOCABULARY} team words. Remove some first.`,
  });
}

type Database = ReturnType<typeof getDb>;

function teamFilter(orgId: string) {
  return and(
    eq(schema.vocabulary.visibility, "org"),
    eq(schema.vocabulary.orgId, orgId),
  );
}

export function withTeamVocabulary<T>(
  orgId: string,
  write: (tx: Database) => Promise<T>,
) {
  return withVocabularyLock("clips-vocabulary:" + orgId, write);
}

function withVocabularyLock<T>(
  key: string,
  write: (tx: Database) => Promise<T>,
) {
  return getDb().transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
    );
    return write(tx);
  });
}

type VocabularyRow = typeof schema.vocabulary.$inferSelect;

export type ScopedVocabularyEntry = VocabularyRow & { scope: VocabularyScope };

export function vocabularyScope(row: {
  visibility?: string | null;
}): VocabularyScope {
  return row.visibility === "org" ? "team" : "personal";
}

export function vocabularyKey(term: typeof schema.vocabulary.term | string) {
  return sql<string>`upper(${term})`;
}

export function mergeVocabulary(
  rows: (VocabularyRow & { key: string })[],
): ScopedVocabularyEntry[] {
  const scoped = rows.map((row) => ({ ...row, scope: vocabularyScope(row) }));
  const personal = scoped.filter((row) => row.scope === "personal");
  const taken = new Set(personal.map((row) => row.key));
  const merged = [...personal];
  for (const row of scoped) {
    if (row.scope !== "team") continue;
    const { key } = row;
    if (taken.has(key)) continue;
    taken.add(key);
    merged.push(row);
  }
  return merged.map(({ key: _key, ...entry }) => entry);
}

export interface UpsertVocabularyTermInput {
  scope: VocabularyScope;
  ownerEmail: string;
  orgId: string | null;
  term: string;
  replacement: string;
  confidence: number | undefined;
  recordUse: boolean;
}

export type UpsertVocabularyTermResult =
  | { id: null; skipped: true }
  | { id: string; updated: true; scope: VocabularyScope }
  | { id: string; created: true; scope: VocabularyScope };

export async function upsertVocabularyTerm(
  input: UpsertVocabularyTermInput,
): Promise<UpsertVocabularyTermResult> {
  const term = input.term.trim();
  const replacement = input.replacement.trim();
  if (!term || !replacement) return { id: null, skipped: true };
  const { scope, ownerEmail, orgId } = input;
  if (scope === "team" && !orgId)
    throw new Error("A team word needs an organization");

  async function write(db: Database): Promise<UpsertVocabularyTermResult> {
    const now = new Date().toISOString();
    const matches = await db
      .select()
      .from(schema.vocabulary)
      .where(
        orgId
          ? and(
              teamFilter(orgId),
              eq(vocabularyKey(schema.vocabulary.term), vocabularyKey(term)),
            )
          : and(
              ownerEmailMatches(schema.vocabulary.ownerEmail, ownerEmail),
              ne(schema.vocabulary.visibility, "org"),
              eq(schema.vocabulary.term, term),
            ),
      )
      .limit(1);
    for (const existing of matches) {
      await db
        .update(schema.vocabulary)
        .set({
          replacement,
          confidence: Math.min(
            1,
            (input.confidence ?? existing.confidence) +
              (input.recordUse && existing.replacement === replacement
                ? 0.05
                : 0),
          ),
          usesCount: existing.usesCount + Number(input.recordUse),
          updatedAt: now,
        })
        .where(eq(schema.vocabulary.id, existing.id));
      return { id: existing.id, updated: true, scope };
    }
    if (orgId) {
      const totals = await db
        .select({ words: count() })
        .from(schema.vocabulary)
        .where(teamFilter(orgId));
      if (!totals.some((total) => total.words < MAX_TEAM_VOCABULARY))
        throw teamVocabularyFull();
    }
    const id = `vocab_${nanoid()}`;
    await db.insert(schema.vocabulary).values({
      id,
      term,
      replacement,
      confidence: input.confidence ?? 0.5,
      usesCount: 1,
      createdAt: now,
      updatedAt: now,
      ownerEmail,
      orgId,
      visibility: orgId ? "org" : "private",
    });
    return { id, created: true, scope };
  }
  if (orgId) return withTeamVocabulary(orgId, write);
  if (!input.recordUse) {
    return withVocabularyLock(
      JSON.stringify(["personal", ownerEmail.toLowerCase(), term]),
      write,
    );
  }
  return write(getDb());
}

export async function importTeamVocabulary(input: {
  orgId: string;
  ownerEmail: string;
  entries: Array<{ term: string; replacement?: string | undefined }>;
}) {
  const entries: Array<{ term: string; replacement: string }> = [];
  let skipped = 0;
  for (const entry of input.entries) {
    const term = entry.term.trim();
    const replacement = (entry.replacement ?? entry.term).trim();
    if (!term || !replacement) {
      skipped++;
      continue;
    }
    entries.push({ term, replacement });
  }

  return withTeamVocabulary(input.orgId, async (tx) => {
    const now = new Date().toISOString();
    const normalized = await tx
      .select({
        term: sql<string>`value ->> 'term'`,
        replacement: sql<string>`value ->> 'replacement'`,
        key: sql<string>`upper(value ->> 'term')`,
      })
      .from(
        sql`jsonb_array_elements(${JSON.stringify(entries)}::jsonb) with ordinality`,
      )
      .orderBy(sql`ordinality`)
      .limit(MAX_TEAM_VOCABULARY);
    const wanted = new Map(
      normalized.map(({ key, term, replacement }) => [
        key,
        { term, replacement },
      ]),
    );
    const rows = await tx
      .select({
        id: schema.vocabulary.id,
        key: vocabularyKey(schema.vocabulary.term),
        replacement: schema.vocabulary.replacement,
      })
      .from(schema.vocabulary)
      .where(teamFilter(input.orgId))
      .limit(MAX_TEAM_VOCABULARY + 1);
    const existing = new Map(rows.map((row) => [row.key, row]));
    const fresh: Array<typeof schema.vocabulary.$inferInsert> = [];
    const changes = new Map<string, string>();
    for (const [key, entry] of wanted) {
      const row = existing.get(key);
      if (!row) {
        fresh.push({
          ...entry,
          id: `vocab_${nanoid()}`,
          confidence: 1,
          usesCount: 1,
          createdAt: now,
          updatedAt: now,
          ownerEmail: input.ownerEmail,
          orgId: input.orgId,
          visibility: "org",
        });
      } else if (row.replacement !== entry.replacement) {
        changes.set(row.id, entry.replacement);
      }
    }
    if (rows.length + fresh.length > MAX_TEAM_VOCABULARY)
      throw teamVocabularyFull();
    if (changes.size) {
      const replacements = JSON.stringify(Object.fromEntries(changes));
      await tx
        .update(schema.vocabulary)
        .set({
          replacement: sql`${replacements}::jsonb ->> ${schema.vocabulary.id}`,
          confidence: 1,
          updatedAt: now,
        })
        .where(
          and(
            teamFilter(input.orgId),
            inArray(schema.vocabulary.id, [...changes.keys()]),
          ),
        );
    }
    if (fresh.length) await tx.insert(schema.vocabulary).values(fresh);
    return {
      created: fresh.length,
      updated: changes.size,
      unchanged: wanted.size - fresh.length - changes.size,
      skipped,
    };
  });
}
