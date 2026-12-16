import {
  CONTACT_PROFILE_PEOPLE_FIELDS,
  mapPersonToContactProfile,
  OTHER_CONTACT_PEOPLE_FIELDS,
  PeopleSearchResponseSchema,
  personHasEmail,
  type ContactProfile,
  type ContactProfileResult,
} from "../../shared/contact-profile.js";
import {
  readStoredContactProfile,
  writeStoredContactProfile,
  type ContactProfileKey,
} from "./contact-profile-store.js";
import { runAsGmailOpen } from "./gmail-call-source.js";
import {
  invalidGmailPayload,
  requestGmailJson,
  type Mail2ContactsAccess,
} from "./gmail-connection.js";

const PEOPLE_BASE = "https://people.googleapis.com/v1";
const PEOPLE_RESPONSE_BYTES = 64 * 1024;
// The first search after a quiet period can miss recent contacts until the
// provider cache is primed by an empty query; prime once per account.
const primedAccounts = new Set<string>();

// The contact column follows the highlighted row and every server instance
// is short-lived, so answers persist in SQL per connection, granted scopes and
// sender. Found and not_found are both answers; failures are never stored.
// Concurrent lookups for one key share a single in-flight read.
const FOUND_TTL_MS = 12 * 60 * 60_000;
const NOT_FOUND_TTL_MS = 60 * 60_000;
const inflight = new Map<string, Promise<ContactProfileResult>>();

export function clearContactProfileCache(): void {
  inflight.clear();
  primedAccounts.clear();
}

function storeKey(
  access: Mail2ContactsAccess,
  email: string,
): ContactProfileKey {
  return {
    connectionId: access.connection.id,
    scopeKey: JSON.stringify([
      access.contacts,
      access.otherContacts,
      access.partial,
    ]),
    contactEmail: email,
  };
}

async function searchPeople(
  access: Mail2ContactsAccess,
  path: string,
  query: Record<string, unknown>,
  source: ContactProfile["source"],
  email: string,
): Promise<ContactProfile | null> {
  const payload = invalidGmailPayload(
    PeopleSearchResponseSchema,
    await requestGmailJson(
      access.connection,
      `${PEOPLE_BASE}${path}`,
      query,
      PEOPLE_RESPONSE_BYTES,
    ),
  );
  for (const result of payload.results ?? []) {
    if (result.person && personHasEmail(result.person, email)) {
      return mapPersonToContactProfile(result.person, source);
    }
  }
  return null;
}

async function prime(access: Mail2ContactsAccess): Promise<void> {
  const key = access.connection.id;
  if (primedAccounts.has(key)) return;
  const calls: Promise<unknown>[] = [];
  if (access.contacts) {
    calls.push(
      requestGmailJson(
        access.connection,
        `${PEOPLE_BASE}/people:searchContacts`,
        { query: "", readMask: "names", pageSize: 1 },
        PEOPLE_RESPONSE_BYTES,
      ),
    );
  }
  if (access.otherContacts) {
    calls.push(
      requestGmailJson(
        access.connection,
        `${PEOPLE_BASE}/otherContacts:search`,
        { query: "", readMask: "names", pageSize: 1 },
        PEOPLE_RESPONSE_BYTES,
      ),
    );
  }
  await Promise.all(calls);
  primedAccounts.add(key);
}

/**
 * The sender's saved-contact details. A person highlighting a row asked for
 * them, so the People API reads run as an explicit open (never a refused
 * request-path read); repeat reads come from the persisted cache.
 */
export async function readContactProfile(
  access: Mail2ContactsAccess,
  email: string,
): Promise<ContactProfileResult> {
  const partial = access.partial ? { partial: true } : {};
  if (!access.contacts && !access.otherContacts) {
    return { status: "scope_required", ...partial };
  }
  const key = storeKey(access, email);
  const flightKey = JSON.stringify(key);
  const pending = inflight.get(flightKey);
  if (pending) return pending;
  const result = loadContactProfile(access, email, key);
  inflight.set(flightKey, result);
  const release = () => {
    if (inflight.get(flightKey) === result) inflight.delete(flightKey);
  };
  result.then(release, release);
  return result;
}

async function loadContactProfile(
  access: Mail2ContactsAccess,
  email: string,
  key: ContactProfileKey,
): Promise<ContactProfileResult> {
  const partial = access.partial ? { partial: true } : {};
  let stored: Awaited<ReturnType<typeof readStoredContactProfile>> = null;
  try {
    stored = await readStoredContactProfile(key);
  } catch (cause) {
    // An unreadable cache is not a miss to hide: say so, then read live.
    console.error("[mail-contact-profile] cache-read-failed", cause);
  }
  if (stored) {
    const ttl = stored.status === "found" ? FOUND_TTL_MS : NOT_FOUND_TTL_MS;
    if (Date.now() - stored.fetchedAt < ttl) {
      return stored.status === "found"
        ? { status: "found", profile: stored.profile }
        : { status: "not_found", ...partial };
    }
  }
  const result = await runAsGmailOpen("open:contact", () =>
    searchContactProfile(access, email),
  );
  if (result.status === "found" || result.status === "not_found") {
    try {
      await writeStoredContactProfile(
        key,
        result.status === "found"
          ? { status: "found", profile: result.profile }
          : { status: "not_found" },
        Date.now(),
      );
    } catch (cause) {
      console.error("[mail-contact-profile] cache-write-failed", cause);
    }
  }
  return result;
}

async function searchContactProfile(
  access: Mail2ContactsAccess,
  email: string,
): Promise<ContactProfileResult> {
  const partial = access.partial ? { partial: true } : {};
  await prime(access);
  if (access.contacts) {
    const saved = await searchPeople(
      access,
      "/people:searchContacts",
      {
        query: email,
        readMask: CONTACT_PROFILE_PEOPLE_FIELDS,
        pageSize: 5,
      },
      "contact",
      email,
    );
    if (saved) return { status: "found", profile: saved };
  }
  if (access.otherContacts) {
    const other = await searchPeople(
      access,
      "/otherContacts:search",
      {
        query: email,
        readMask: OTHER_CONTACT_PEOPLE_FIELDS,
        pageSize: 5,
      },
      "otherContact",
      email,
    );
    if (other) return { status: "found", profile: other };
  }
  return { status: "not_found", ...partial };
}
