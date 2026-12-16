import { eq } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";
import { listMail2GmailConnections } from "./gmail-connection.js";
import { readMailSplitSettings } from "./mail-split-settings.js";

/**
 * True when an account's saved split setup was finished. Cache and sync rows
 * can appear during first-run, so they identify accounts but do not prove setup
 * is complete. This read does not call the provider.
 */
export async function hasEstablishedMailbox(
  ownerEmail: string,
): Promise<boolean> {
  const owner = ownerEmail.trim().toLowerCase();
  const db = getDb();
  const accounts = new Set<string>();
  // A failed connection lookup (store down, Gmail paused) must not hide an account whose sync
  // row proves it exists; it only fails the read when nothing else shows a finished mailbox.
  let lookupError: unknown;
  let lookupFailed = false;
  try {
    for (const connection of await listMail2GmailConnections(owner)) {
      if (connection.accountId)
        accounts.add(connection.accountId.toLowerCase());
    }
  } catch (error) {
    lookupFailed = true;
    lookupError = error;
  }
  const knownAccounts = await db
    .select({ accountEmail: schema.mailSyncAccounts.accountEmail })
    .from(schema.mailSyncAccounts)
    .where(eq(schema.mailSyncAccounts.ownerEmail, owner));
  for (const row of knownAccounts) accounts.add(row.accountEmail.toLowerCase());
  const accountList = [...accounts];
  let settingsFailed = false;
  let settingsError: unknown;
  const SETTINGS_CONCURRENCY = 3;
  for (
    let offset = 0;
    offset < accountList.length;
    offset += SETTINGS_CONCURRENCY
  ) {
    const batch = accountList.slice(offset, offset + SETTINGS_CONCURRENCY);
    const results = await Promise.allSettled(
      batch.map((account) => readMailSplitSettings(owner, account)),
    );
    for (const result of results) {
      if (result.status === "fulfilled") {
        if (result.value.onboardingComplete) return true;
      } else if (!settingsFailed) {
        settingsFailed = true;
        settingsError = result.reason;
      }
    }
  }
  if (settingsFailed) throw settingsError;
  if (lookupFailed) throw lookupError;
  return false;
}
