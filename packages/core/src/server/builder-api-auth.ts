/**
 * Authorization for authenticated Builder.io requests.
 *
 * Two credential kinds reach these endpoints and they are not interchangeable:
 * a legacy `bpk-` private key bypasses Builder's OAuth scope middleware
 * entirely, while an OAuth access token is checked against the scopes its
 * grant was issued with. New Builder connections store only an OAuth grant, so
 * every authenticated Builder caller must share this precedence decision.
 */

import { ActionContractError } from "../action.js";
import { isTransientDatabaseError } from "../db/client.js";
import { readMcpOAuthCredentials } from "../mcp-client/oauth-client.js";
import {
  listRemoteServers,
  toHttpServerConfigAsync,
  type RemoteMcpScope,
} from "../mcp-client/remote-store.js";
import { AppSecretDecryptionError } from "../secrets/errors.js";
import {
  getBuilderOAuthSession,
  hasBuilderOAuthSession,
  hasStoredBuilderOAuthGrantForUse,
  type BuilderOAuthPermissionScope,
} from "./builder-oauth.js";
import {
  CredentialStoreUnavailableError,
  resolveBuilderCredential,
  resolveBuilderCredentials,
} from "./credential-provider.js";
import {
  getRequestBuilderStorageCredentialOrgId,
  getRequestContext,
  getRequestOrgId,
  getRequestUserEmail,
} from "./request-context.js";

export function isBuilderReauthorizationRequired(error: unknown): boolean {
  return (
    (error instanceof ActionContractError &&
      error.errorCode === "builder_oauth_reauthorization_required") ||
    error instanceof AppSecretDecryptionError ||
    (error instanceof CredentialStoreUnavailableError &&
      error.cause instanceof AppSecretDecryptionError)
  );
}

function getBuilderCredentialScope(): {
  orgId: string | null;
  storageOnly: boolean;
} {
  const requestOrgId = getRequestOrgId();
  if (requestOrgId !== undefined) {
    return { orgId: requestOrgId, storageOnly: false };
  }
  const storageOrgId = getRequestBuilderStorageCredentialOrgId();
  return storageOrgId === undefined
    ? { orgId: null, storageOnly: false }
    : { orgId: storageOrgId, storageOnly: true };
}

async function readCredentialStore<T>(
  read: () => Promise<T>,
  context?: { source: "database" },
): Promise<T> {
  try {
    return await read();
  } catch (err) {
    if (isTransientDatabaseError(err, context)) {
      throw new CredentialStoreUnavailableError(err);
    }
    throw err;
  }
}

async function readOAuthCustody(
  ownerEmail: string,
  orgId?: string | null,
  orgOnly = false,
): Promise<boolean> {
  return readCredentialStore(
    () =>
      orgOnly
        ? hasBuilderOAuthSession(ownerEmail, orgId, { orgOnly: true })
        : hasBuilderOAuthSession(ownerEmail, orgId),
    { source: "database" },
  );
}

export type BuilderLegacyCredentialKey =
  | "BUILDER_PRIVATE_KEY"
  | "BUILDER_CMS_PRIVATE_KEY";

export const BUILDER_PUBLISH_MCP_RESOURCE =
  "https://mcp.builder.io/mcp/publish";
const BUILDER_PUBLISH_MCP_ISSUER = "https://mcp.builder.io";

function isBuilderPublishResource(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return (
    url.origin === BUILDER_PUBLISH_MCP_ISSUER &&
    url.pathname.replace(/\/+$/, "") === "/mcp/publish" &&
    !url.search &&
    !url.hash
  );
}

export interface BuilderRequestAuthorization {
  token: string;
  authorization: string;
  source: "oauth" | "legacy";
  oauthScope?: RemoteMcpScope;
  oauthResource?: "general" | "publish";
  oauthConnectionId?: string;
  /**
   * Space selected during Builder OAuth. This is only a request locator; the
   * provider must verify the token and reject a different apiKey.
   */
  oauthSelectedPublicKey?: string;
  legacyCredentialKey?: BuilderLegacyCredentialKey;
  legacyPublicKey?: string;
  userId?: string;
}

function selectedPublicKeyFromBuilderAccessToken(token: string) {
  const payload = token.split(".")[1];
  if (!payload) return undefined;
  try {
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as Record<string, unknown>;
    return typeof decoded.org === "string" && decoded.org.trim()
      ? decoded.org.trim()
      : undefined;
  } catch {
    // coercion-ok: an opaque or malformed optional locator claim is absent;
    // authorization remains the provider's signed-token responsibility.
    return undefined;
  }
}

async function resolveBuilderPublishAuthorization(
  ownerEmail: string | undefined,
  orgId: string | null | undefined,
): Promise<BuilderRequestAuthorization | null> {
  const candidates: Array<{ scope: RemoteMcpScope; scopeId: string }> = orgId
    ? [{ scope: "org", scopeId: orgId }]
    : [];

  for (const candidate of candidates) {
    const server = (
      await listRemoteServers(candidate.scope, candidate.scopeId)
    ).find((entry) => {
      return isBuilderPublishResource(entry.url);
    });
    if (!server) continue;
    if (!server.oauthSecretKey) {
      throw new ActionContractError(
        "Builder.io Publish is configured without OAuth custody. Sign in to Builder.io Publish again in Settings to continue.",
        {
          errorCode: "builder_oauth_reauthorization_required",
          statusCode: 400,
        },
      );
    }
    const credentials = await readMcpOAuthCredentials({
      key: server.oauthSecretKey,
      scope: candidate.scope,
      scopeId: candidate.scopeId,
      serverUrl: server.url,
    });
    const scopes = new Set(
      credentials?.tokens.scope?.split(/\s+/).filter(Boolean) ?? [],
    );
    const discovery = credentials?.discoveryState;
    const issuer = discovery?.authorizationServerMetadata?.issuer;
    const resource = discovery?.resourceMetadata?.resource;
    const authorizationServers =
      discovery?.resourceMetadata?.authorization_servers ?? [];
    const issuerBound =
      issuer === BUILDER_PUBLISH_MCP_ISSUER &&
      discovery?.authorizationServerUrl === BUILDER_PUBLISH_MCP_ISSUER &&
      credentials?.clientInformation.issuer === BUILDER_PUBLISH_MCP_ISSUER &&
      credentials?.tokens.issuer === BUILDER_PUBLISH_MCP_ISSUER &&
      authorizationServers.includes(BUILDER_PUBLISH_MCP_ISSUER);
    const resourceBound =
      typeof resource === "string" && isBuilderPublishResource(resource);
    if (
      !credentials ||
      !issuerBound ||
      !resourceBound ||
      !scopes.has("mcp:publish:read") ||
      [...scopes].some(
        (scope) => scope !== "mcp:publish:read" && scope !== "offline_access",
      )
    ) {
      throw new ActionContractError(
        "Builder.io Publish access needs re-authorizing to grant mcp:publish:read. Open Settings and authorize Builder.io Publish again.",
        {
          errorCode: "builder_oauth_reauthorization_required",
          statusCode: 400,
        },
      );
    }
    const config = await toHttpServerConfigAsync(
      candidate.scope,
      candidate.scopeId,
      server,
    );
    const authorization = config.headers?.Authorization;
    const match = authorization?.match(/^Bearer\s+(.+)$/i);
    if (!match?.[1]) {
      throw new ActionContractError(
        "Builder.io Publish access expired. Sign in to Builder.io Publish again in Settings to continue.",
        {
          errorCode: "builder_oauth_reauthorization_required",
          statusCode: 400,
        },
      );
    }
    return {
      token: match[1],
      authorization: `Bearer ${match[1]}`,
      source: "oauth",
      oauthScope: candidate.scope,
      oauthResource: "publish",
    };
  }
  if (ownerEmail) {
    const personalServer = (await listRemoteServers("user", ownerEmail)).find(
      (entry) => isBuilderPublishResource(entry.url),
    );
    if (personalServer) {
      throw new ActionContractError(
        "Builder.io Publish is connected only for this user. Remove it and sign in to Builder.io Publish for the workspace.",
        {
          errorCode: "builder_oauth_reauthorization_required",
          statusCode: 400,
        },
      );
    }
  }
  return null;
}

export async function resolveBuilderRequestAuthorization(
  input: {
    requiredScope?: BuilderOAuthPermissionScope;
    oauthResource?: "general" | "publish";
    legacyCredentialKeys?: readonly BuilderLegacyCredentialKey[];
    /** Refresh the OAuth access token even though it has not expired. */
    forceRefresh?: boolean;
  } = {},
): Promise<BuilderRequestAuthorization | null> {
  const studioKey = getRequestContext()?.anStudio?.key;
  if (studioKey) {
    return {
      token: studioKey.privateKey,
      authorization: `Bearer ${studioKey.privateKey}`,
      source: "legacy",
      legacyPublicKey: studioKey.spaceId,
    };
  }
  const ownerEmail = getRequestUserEmail();
  const { orgId, storageOnly } = getBuilderCredentialScope();

  if (input.oauthResource === "publish") {
    const publishAuthorization = await readCredentialStore(() =>
      resolveBuilderPublishAuthorization(ownerEmail, orgId),
    );
    if (publishAuthorization) return publishAuthorization;
    if (
      ownerEmail &&
      (await readOAuthCustody(ownerEmail, orgId, storageOnly))
    ) {
      throw new ActionContractError(
        "Builder.io Publish access is not connected for this workspace. Sign in to Builder.io Publish in Settings to grant mcp:publish:read.",
        {
          errorCode: "builder_oauth_reauthorization_required",
          statusCode: 400,
        },
      );
    }
  }

  if (
    input.oauthResource !== "publish" &&
    ownerEmail &&
    (await readOAuthCustody(ownerEmail, orgId, storageOnly))
  ) {
    let session: Awaited<ReturnType<typeof getBuilderOAuthSession>>;
    try {
      session = await readCredentialStore(() =>
        getBuilderOAuthSession(ownerEmail, orgId, input.requiredScope, {
          forceRefresh: input.forceRefresh,
          ...(storageOnly ? { orgOnly: true } : {}),
        }),
      );
    } catch (err) {
      if (
        input.requiredScope &&
        err instanceof Error &&
        err.message ===
          `Builder OAuth connection does not grant ${input.requiredScope}`
      ) {
        throw new ActionContractError(
          `Builder.io access needs re-authorizing to grant ${input.requiredScope}. Open Settings and authorize Builder.io again.`,
          {
            errorCode: "builder_oauth_reauthorization_required",
            statusCode: 400,
            details: { reason: "missing_scope", scope: input.requiredScope },
          },
        );
      }
      throw err;
    }
    if (!session) {
      throw new ActionContractError(
        "Builder.io access expired. Re-authorize Builder.io in Settings to continue.",
        {
          errorCode: "builder_oauth_reauthorization_required",
          statusCode: 400,
        },
      );
    }
    if (input.requiredScope && !session.scopes.includes(input.requiredScope)) {
      throw new ActionContractError(
        `Builder.io access needs re-authorizing to grant ${input.requiredScope}. Open Settings and authorize Builder.io again.`,
        {
          errorCode: "builder_oauth_reauthorization_required",
          statusCode: 400,
          details: { reason: "missing_scope", scope: input.requiredScope },
        },
      );
    }
    return {
      token: session.accessToken,
      authorization: `Bearer ${session.accessToken}`,
      source: "oauth",
      oauthScope: session.scope,
      oauthResource: "general",
      ...(session.connectionId
        ? { oauthConnectionId: session.connectionId }
        : {}),
      oauthSelectedPublicKey: selectedPublicKeyFromBuilderAccessToken(
        session.accessToken,
      ),
    };
  }

  return resolveBuilderLegacyRequestAuthorization(input.legacyCredentialKeys);
}

/**
 * Resolve a legacy Builder key authorization, skipping OAuth entirely.
 *
 * Only for Builder surfaces that cannot accept an OAuth bearer token at all.
 * Every other caller must go through `resolveBuilderRequestAuthorization` so a
 * user's grant wins over a deploy-level key.
 */
export async function resolveBuilderLegacyRequestAuthorization(
  legacyCredentialKeys: readonly BuilderLegacyCredentialKey[] = [
    "BUILDER_PRIVATE_KEY",
  ],
): Promise<BuilderRequestAuthorization | null> {
  for (const key of legacyCredentialKeys) {
    if (key === "BUILDER_PRIVATE_KEY") {
      // Resolve the private key on its own, same as any other legacy key
      // below: a private-key-only tenant (no public key ever stored) still
      // authenticates every plain Bearer-token caller. resolveBuilderCredentials()
      // only returns a bundle when the private+public pair is complete, so it
      // is queried separately and purely to populate the public key/user id
      // that scope-gated callers (Fusion, design systems, browser) require.
      const privateKey = await resolveBuilderCredential(key);
      if (!privateKey) continue;
      const { publicKey, userId } = await resolveBuilderCredentials();
      return {
        token: privateKey,
        authorization: `Bearer ${privateKey}`,
        source: "legacy",
        legacyCredentialKey: key,
        legacyPublicKey: publicKey ?? undefined,
        userId: userId ?? undefined,
      };
    }

    const token = await resolveBuilderCredential(key);
    if (token) {
      return {
        token,
        authorization: `Bearer ${token}`,
        source: "legacy",
        legacyCredentialKey: key,
      };
    }
  }
  return null;
}

/**
 * Resolve the `Authorization` header for a Builder asset API call.
 *
 * OAuth wins whenever the request's owner has a grant. An unusable grant
 * throws rather than falling back to a private key: falling back would let a
 * deploy-level or stale `bpk-` key act for a user who never authorized it.
 *
 * @param requiredScope OAuth scope the endpoint enforces. Omit for endpoints
 * with no scope gate.
 */
export async function resolveBuilderApiAuthorization(
  requiredScope?: BuilderOAuthPermissionScope,
  options: { forceRefresh?: boolean } = {},
): Promise<string> {
  return (
    await resolveBuilderApiAuthorizationWithSource(requiredScope, options)
  ).authorization;
}

/** Keep provenance for recovery guidance without doing a second credential read. */
export async function resolveBuilderApiAuthorizationWithSource(
  requiredScope?: BuilderOAuthPermissionScope,
  options: { forceRefresh?: boolean } = {},
): Promise<Pick<BuilderRequestAuthorization, "authorization" | "source">> {
  const resolved = await resolveBuilderRequestAuthorization({
    requiredScope,
    forceRefresh: options.forceRefresh,
  });
  if (!resolved) {
    throw new ActionContractError("Builder.io is not connected.", {
      errorCode: "builder_oauth_reauthorization_required",
      statusCode: 400,
    });
  }
  return { authorization: resolved.authorization, source: resolved.source };
}

export async function hasBuilderApiCredentialCustody(): Promise<boolean> {
  const ownerEmail = getRequestUserEmail();
  const { orgId, storageOnly } = getBuilderCredentialScope();
  if (ownerEmail && (await readOAuthCustody(ownerEmail, orgId, storageOnly))) {
    return true;
  }
  return !!(await resolveBuilderCredential("BUILDER_PRIVATE_KEY"));
}

/** A Builder OAuth grant is stored for this request, readable or not. */
export async function hasStoredBuilderApiOAuthGrant(): Promise<boolean> {
  const ownerEmail = getRequestUserEmail();
  if (!ownerEmail) return false;
  const { orgId, storageOnly } = getBuilderCredentialScope();
  return readCredentialStore(() =>
    storageOnly
      ? hasStoredBuilderOAuthGrantForUse(ownerEmail, orgId, { orgOnly: true })
      : hasStoredBuilderOAuthGrantForUse(ownerEmail, orgId),
  );
}

export async function canAuthorizeBuilderApiRequest(
  requiredScope?: BuilderOAuthPermissionScope,
): Promise<boolean> {
  const ownerEmail = getRequestUserEmail();
  const { orgId, storageOnly } = getBuilderCredentialScope();

  if (ownerEmail && (await readOAuthCustody(ownerEmail, orgId, storageOnly))) {
    try {
      const session = storageOnly
        ? await getBuilderOAuthSession(ownerEmail, orgId, requiredScope, {
            orgOnly: true,
          })
        : await getBuilderOAuthSession(ownerEmail, orgId, requiredScope);
      return (
        !!session && (!requiredScope || session.scopes.includes(requiredScope))
      );
    } catch (err) {
      if (
        requiredScope &&
        err instanceof Error &&
        err.message ===
          `Builder OAuth connection does not grant ${requiredScope}`
      ) {
        return false;
      }
      throw err;
    }
  }

  return !!(await resolveBuilderCredential("BUILDER_PRIVATE_KEY"));
}
