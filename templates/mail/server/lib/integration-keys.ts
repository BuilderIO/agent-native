/**
 * API keys for Mail's optional contact-sidebar integrations (Apollo, HubSpot,
 * Gong, Pylon).
 *
 * Keys live in the encrypted credential store, which `db-query` and the
 * application-state routes cannot read. Rows an older version saved to
 * `application_state` under a bare email carry no organization, so they cannot
 * be attributed to one: they are never read, copied, or deleted here, and the
 * key has to be saved again.
 */
import {
  deleteCredential,
  resolveCredential,
  saveCredential,
  type CredentialContext,
} from "@agent-native/core/credentials";
import { getSession } from "@agent-native/core/server";
import type { H3Event } from "h3";

export const INTEGRATION_PROVIDERS = [
  "apollo",
  "hubspot",
  "gong",
  "pylon",
] as const;
export type IntegrationProvider = (typeof INTEGRATION_PROVIDERS)[number];

const CREDENTIAL_KEYS: Record<IntegrationProvider, string> = {
  apollo: "APOLLO_API_KEY",
  hubspot: "HUBSPOT_PRIVATE_APP_TOKEN",
  gong: "GONG_API_KEY",
  pylon: "PYLON_API_KEY",
};

export async function integrationContextFor(
  event: H3Event,
): Promise<CredentialContext | null> {
  const session = await getSession(event);
  return session
    ? { userEmail: session.email, orgId: session.orgId ?? null }
    : null;
}

/** The key the credential store holds for this person in this organization. */
export async function readIntegrationKey(
  provider: IntegrationProvider,
  ctx: CredentialContext | null,
): Promise<string | undefined> {
  if (!ctx) return undefined;
  return (await resolveCredential(CREDENTIAL_KEYS[provider], ctx)) || undefined;
}

export async function readIntegrationStatuses(
  ctx: CredentialContext,
): Promise<Record<IntegrationProvider, boolean>> {
  const entries = await Promise.all(
    INTEGRATION_PROVIDERS.map(
      async (provider) =>
        [
          provider,
          (await resolveCredential(CREDENTIAL_KEYS[provider], ctx)) !==
            undefined,
        ] as const,
    ),
  );
  return Object.fromEntries(entries) as Record<IntegrationProvider, boolean>;
}

export async function saveIntegrationKey(
  provider: IntegrationProvider,
  apiKey: string,
  ctx: CredentialContext,
): Promise<void> {
  await saveCredential(CREDENTIAL_KEYS[provider], apiKey, {
    ...ctx,
    scope: "user",
  });
}

export async function deleteIntegrationKey(
  provider: IntegrationProvider,
  ctx: CredentialContext,
): Promise<void> {
  await deleteCredential(CREDENTIAL_KEYS[provider], {
    ...ctx,
    scope: "user",
  });
}
