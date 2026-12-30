/**
 * Who loses what when an organization restricts personal API keys: each
 * member (owners and admins keep theirs) with the provider keys and the
 * personal Builder.io connection they have stored. Presence only; no value is
 * decrypted or returned.
 */

import { AGENT_PROVIDER_CATALOG } from "../client/agent-provider-catalog.js";
import { getDbExec } from "../db/client.js";
import { sql } from "../db/sql.js";
import { ensureIdentitySubjectsTable } from "../identity/subjects.js";
import { ensureTable as ensureAppSecretsTable } from "../secrets/storage.js";
import { ForbiddenError } from "../sharing/access.js";
import { BUILDER_CREDENTIAL_KEYS } from "./builder-credential-keys.js";
import { listUsersWithStoredBuilderOAuthGrant } from "./builder-oauth.js";
import {
  listPersonalProviderPolicyKeys,
  readOrgMemberRole,
} from "./personal-provider-key-policy.js";

export interface PersonalProviderKeyHolderProvider {
  /** Provider id, e.g. "anthropic", or the key name for a provider outside the catalog. */
  provider: string;
  /** Display name, e.g. "Anthropic". */
  label: string;
  /** Stored key names for this provider, e.g. ["OPENAI_API_KEY", "OPENAI_BASE_URL"]. */
  keys: string[];
}

export interface PersonalProviderKeyHolder {
  email: string;
  providers: PersonalProviderKeyHolderProvider[];
  /** A personal Builder.io connection (OAuth grant or key pair) is stored. */
  builder: boolean;
}

const EXTRA_PROVIDERS: Record<string, { provider: string; label: string }> = {
  GEMINI_API_KEY: { provider: "google", label: "Google Gemini" },
  VOYAGE_API_KEY: { provider: "voyage", label: "Voyage AI" },
};

function providerForKey(key: string): { provider: string; label: string } {
  const option = AGENT_PROVIDER_CATALOG.find(
    (item) => item.key === key || item.endpointKey === key,
  );
  if (option) return { provider: option.id, label: option.label };
  return EXTRA_PROVIDERS[key] ?? { provider: key, label: key };
}

const BUILDER_KEYS: ReadonlySet<string> = new Set(BUILDER_CREDENTIAL_KEYS);

/**
 * Members of `orgId` whose personal provider keys or personal Builder.io
 * connection stop while the restriction is on, sorted by email. Members with
 * nothing stored are left out. Throws when a store cannot be read.
 */
export async function listPersonalProviderKeyHolders(
  orgId: string,
  actorEmail: string,
): Promise<PersonalProviderKeyHolder[]> {
  const actorRole = await readOrgMemberRole(orgId, actorEmail);
  if (actorRole !== "owner" && actorRole !== "admin") {
    throw new ForbiddenError(
      "Only organization owners and admins can view affected members.",
    );
  }
  const db = getDbExec();
  const { rows: memberRows } = await db.execute({
    sql: `SELECT email, role FROM org_members
          WHERE org_id = ? AND federation_removal_pending_at IS NULL`,
    args: [orgId],
  });
  const members = [
    ...new Set(
      memberRows
        .filter((row) => row.role !== "owner" && row.role !== "admin")
        .map((row) =>
          String(row.email ?? "")
            .trim()
            .toLowerCase(),
        )
        .filter(Boolean),
    ),
  ];
  if (members.length === 0) return [];

  await ensureAppSecretsTable();
  await ensureIdentitySubjectsTable();
  // The personal Builder key pair counts once, by its private key.
  const keys = listPersonalProviderPolicyKeys().filter(
    (key) => !BUILDER_KEYS.has(key) || key === "BUILDER_PRIVATE_KEY",
  );
  const soloIds = members.map((email) => `solo:${email}`);
  const { rows: secretRows } = await db.execute(
    sql`SELECT s.scope, COALESCE(i.email, s.scope_id) AS scope_id, s.key
          FROM app_secrets s
          LEFT JOIN identity_subjects i
            ON s.scope = 'user' AND i.subject_id = s.scope_id
         WHERE s.key IN ${sql.in(keys)}
           AND ((s.scope = 'user'
                 AND (i.email IN ${sql.in(members)}
                   OR (LOWER(s.scope_id) IN ${sql.in(members)}
                     AND NOT EXISTS (SELECT 1 FROM identity_subjects j
                                      WHERE j.email = LOWER(s.scope_id)))))
             OR (s.scope = 'workspace' AND LOWER(s.scope_id) IN ${sql.in(soloIds)}))`,
  );

  const stored = new Map<string, Set<string>>();
  for (const row of secretRows) {
    const scopeId = String(row.scope_id ?? "").toLowerCase();
    const email = scopeId.startsWith("solo:") ? scopeId.slice(5) : scopeId;
    const set = stored.get(email) ?? new Set<string>();
    set.add(String(row.key));
    stored.set(email, set);
  }

  const oauthGrants = await listUsersWithStoredBuilderOAuthGrant(members);

  const holders: PersonalProviderKeyHolder[] = [];
  for (const email of members) {
    const memberKeys = stored.get(email) ?? new Set<string>();
    const byProvider = new Map<string, PersonalProviderKeyHolderProvider>();
    for (const key of [...memberKeys].sort()) {
      if (BUILDER_KEYS.has(key)) continue;
      const { provider, label } = providerForKey(key);
      const entry = byProvider.get(provider) ?? { provider, label, keys: [] };
      entry.keys.push(key);
      byProvider.set(provider, entry);
    }
    const builder =
      oauthGrants.has(email) || memberKeys.has("BUILDER_PRIVATE_KEY");
    if (byProvider.size === 0 && !builder) continue;
    holders.push({ email, providers: [...byProvider.values()], builder });
  }
  return holders.sort((a, b) => a.email.localeCompare(b.email));
}
