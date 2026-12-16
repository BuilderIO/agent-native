import { and, eq } from "drizzle-orm";

import {
  ContactProfileSchema,
  type ContactProfile,
} from "../../shared/contact-profile.js";
import { getDb } from "../db/index.js";
import { mailContactProfileCache } from "../db/schema.js";

export type StoredContactProfile =
  | { status: "found"; profile: ContactProfile; fetchedAt: number }
  | { status: "not_found"; fetchedAt: number };

export type ContactProfileKey = {
  connectionId: string;
  scopeKey: string;
  contactEmail: string;
};

const keyFilter = (key: ContactProfileKey) =>
  and(
    eq(mailContactProfileCache.connectionId, key.connectionId),
    eq(mailContactProfileCache.scopeKey, key.scopeKey),
    eq(mailContactProfileCache.contactEmail, key.contactEmail),
  );

/** `null` is a cache miss; a database failure throws. */
export async function readStoredContactProfile(
  key: ContactProfileKey,
): Promise<StoredContactProfile | null> {
  const [row] = await getDb()
    .select()
    .from(mailContactProfileCache)
    .where(keyFilter(key))
    .limit(1);
  if (!row) return null;
  if (row.status === "not_found")
    return { status: "not_found", fetchedAt: row.fetchedAt };
  const profile = ContactProfileSchema.safeParse(row.profile);
  // A row that no longer parses is a stale shape, not an answer: refetch.
  if (row.status !== "found" || !profile.success) return null;
  return { status: "found", profile: profile.data, fetchedAt: row.fetchedAt };
}

export async function writeStoredContactProfile(
  key: ContactProfileKey,
  value: { status: "found"; profile: ContactProfile } | { status: "not_found" },
  fetchedAt: number,
): Promise<void> {
  const row = {
    ...key,
    status: value.status,
    profile: value.status === "found" ? value.profile : null,
    fetchedAt,
  };
  await getDb()
    .insert(mailContactProfileCache)
    .values(row)
    .onConflictDoUpdate({
      target: [
        mailContactProfileCache.connectionId,
        mailContactProfileCache.scopeKey,
        mailContactProfileCache.contactEmail,
      ],
      set: {
        status: row.status,
        profile: row.profile,
        fetchedAt: row.fetchedAt,
      },
    });
}
