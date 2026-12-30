import { z } from "zod";

import { defineAction, fail } from "../../action.js";
import {
  AGENT_PROVIDER_CATALOG,
  type AgentProviderId,
} from "../../client/agent-provider-catalog.js";
import { canManageOrg } from "../../org/permissions.js";
import { AppSecretDecryptionError } from "../../secrets/errors.js";
import { secretKeyNames } from "../../secrets/key-aliases.js";
import {
  readAppSecret,
  readAppSecrets,
  type ReadSecretResult,
} from "../../secrets/storage.js";
import { readProviderCredentialRejections } from "../../server/credential-provider.js";
import {
  choosesSharedCredential,
  readSharedCredentialChoices,
} from "../../server/credential-read-order.js";
import {
  isPersonalProviderKeyUseRestricted,
  readOrgMemberRole,
} from "../../server/personal-provider-key-policy.js";
import { getRequestContext } from "../../server/request-context.js";
import {
  readDefaultAgentEngineSettingDetailed,
  resolveDefaultAgentEngineAuthority,
  type DefaultAgentEngineSource,
} from "../default-agent-engine.js";
import { registerBuiltinEngines } from "../engine/builtin.js";
import {
  getAgentEngineEntry,
  isDeploymentEngineUsableForRequest,
} from "../engine/registry.js";

export type ModelProviderKeyScope = "user" | "org";

export interface ModelProviderKey {
  scope: ModelProviderKeyScope;
  /**
   * Last four characters behind a mask, e.g. "••••x9a2". Absent on
   * organization keys for members, who only see that one exists.
   */
  masked?: string;
  /**
   * Ollama's endpoint URL, or the OpenAI-compatible gateway saved with an
   * OpenAI key. Absent where `masked` is.
   */
  endpoint?: string;
  updatedAt: number | null;
  /** When the provider last rejected this key (ms); chats that use it stop. */
  rejectedAt?: number;
  /** The rejection markers couldn't be read, so nobody knows if it works. */
  rejectionUnknown?: true;
  /** A saved key or endpoint exists but could not be decrypted. */
  unreadable?: true;
  /** At least one stored API key name could not be decrypted. */
  unreadableKey?: true;
  /** The stored OpenAI-compatible endpoint could not be decrypted. */
  unreadableEndpoint?: true;
  /**
   * Stored in a legacy `workspace` row: the organization's (`workspace` /
   * orgId) for `scope: "org"`, the pre-organization solo row
   * (`workspace` / `solo:<email>`) for `scope: "user"`. Chats resolve it like
   * a key at `scope`, and removing the provider at `scope` deletes it.
   */
  legacyWorkspaceRow?: true;
}

export interface ModelProviderEntry {
  provider: AgentProviderId;
  label: string;
  /** A usable deployment fallback when no saved key at the default-model scope takes precedence. */
  deploymentConfigured: boolean;
  /** The organization's key, or null when it has none. */
  org: ModelProviderKey | null;
  /** The caller's own key, or null when they have none. */
  personal: ModelProviderKey | null;
  /**
   * With both keys saved, the one the caller's chats run on
   * (`set-credential-choice` switches it). Absent while personal keys are
   * restricted for them.
   */
  inUse?: ModelProviderKeyScope;
}

export interface ModelProvidersListing {
  providers: ModelProviderEntry[];
  hasOrganization: boolean;
  /** Owner or admin of the active organization. */
  canManageOrg: boolean;
  /**
   * The organization restricts personal API keys and the caller is a member,
   * so their personal keys are stored but not used, and they can't add more.
   */
  personalKeysRestricted: boolean;
  /** The stored default model, or null when chats fall back to detection. */
  defaultModel: { engine: string; model: string | null } | null;
  defaultModelSource: DefaultAgentEngineSource;
  canUpdateDefault: boolean;
}

interface ProviderKeyNames {
  option: (typeof AGENT_PROVIDER_CATALOG)[number];
  /** The key whose presence adds the provider: its API key, or Ollama's URL. */
  primary: readonly string[];
  endpoint?: string;
}

function providerKeyNames(): ProviderKeyNames[] {
  return AGENT_PROVIDER_CATALOG.map((option) => {
    if (option.id === "ollama") {
      return { option, primary: [option.endpointKey!] };
    }
    return {
      option,
      primary: secretKeyNames(option.key!),
      ...(option.endpointKey ? { endpoint: option.endpointKey } : {}),
    };
  });
}

function firstPresent(
  rows: Map<string, ReadSecretResult>,
  names: readonly string[],
): ReadSecretResult | null {
  for (const name of names) {
    const row = rows.get(name);
    if (row?.value) return row;
  }
  return null;
}

interface StoredRow {
  scope: "user" | "org" | "workspace";
  scopeId: string;
}

interface ScopeProviderKeys {
  keys: Map<AgentProviderId, ModelProviderKey>;
  endpointProviders: Set<AgentProviderId>;
}

interface ScopeSecretRead {
  rows: Map<string, ReadSecretResult>;
  unreadableKeys: Set<string>;
}

async function readScopeSecrets(
  source: StoredRow,
  keys: readonly string[],
): Promise<ScopeSecretRead> {
  try {
    return {
      rows: await readAppSecrets({ keys, ...source }),
      unreadableKeys: new Set(),
    };
  } catch (error) {
    if (
      !(error instanceof AppSecretDecryptionError) ||
      error.scope !== source.scope ||
      error.scopeId !== source.scopeId
    ) {
      throw error;
    }
  }

  const rows = new Map<string, ReadSecretResult>();
  const unreadableKeys = new Set<string>();
  await Promise.all(
    keys.map(async (key) => {
      try {
        const row = await readAppSecret({ key, ...source });
        if (row) rows.set(key, row);
      } catch (error) {
        if (
          error instanceof AppSecretDecryptionError &&
          error.scope === source.scope &&
          error.scopeId === source.scopeId
        ) {
          unreadableKeys.add(key);
          return;
        }
        throw error;
      }
    }),
  );
  return { rows, unreadableKeys };
}

/**
 * The stored rows the credential resolver reads for one listing scope, in its
 * precedence order. Legacy `workspace` rows power chats like the first-class
 * row ahead of them, so a key there must list as present.
 */
function storedRowsFor(
  scope: ModelProviderKeyScope,
  scopeId: string,
): StoredRow[] {
  return scope === "org"
    ? [
        { scope: "org", scopeId },
        { scope: "workspace", scopeId },
      ]
    : [
        { scope: "user", scopeId },
        { scope: "workspace", scopeId: `solo:${scopeId}` },
      ];
}

async function readScopeKeys(
  scope: ModelProviderKeyScope,
  scopeId: string,
  reveal: boolean,
): Promise<ScopeProviderKeys> {
  const names = providerKeyNames();
  const keys = names.flatMap(({ primary, endpoint }) =>
    endpoint ? [...primary, endpoint] : primary,
  );
  const sources = storedRowsFor(scope, scopeId);
  const reads = await Promise.all(
    sources.map((source) => readScopeSecrets(source, keys)),
  );

  const found: Array<{
    names: ProviderKeyNames;
    row: ReadSecretResult | null;
    endpoint: ReadSecretResult | null;
    legacy: boolean;
    unreadableKey: boolean;
    unreadableEndpoint: boolean;
  }> = [];
  const endpointProviders = new Set<AgentProviderId>();
  for (const entry of names) {
    let unreadableEndpointIndex: number | null = null;
    let resolved = false;
    for (const [index, read] of reads.entries()) {
      const { rows, unreadableKeys } = read;
      const endpoint = entry.endpoint
        ? firstPresent(rows, [entry.endpoint])
        : null;
      const unreadablePrimary = entry.primary.some((key) =>
        unreadableKeys.has(key),
      );
      const unreadableEndpoint =
        !!entry.endpoint && unreadableKeys.has(entry.endpoint);
      if (unreadableEndpoint && unreadableEndpointIndex === null) {
        unreadableEndpointIndex = index;
      }
      if (endpoint || unreadableEndpoint) {
        endpointProviders.add(entry.option.id);
      }
      const row = firstPresent(rows, entry.primary);
      if (row) {
        found.push({
          names: entry,
          row,
          endpoint,
          legacy: sources[index]!.scope === "workspace",
          unreadableKey: unreadablePrimary,
          unreadableEndpoint:
            unreadableEndpoint || unreadableEndpointIndex !== null,
        });
        resolved = true;
        break;
      }
      if (unreadablePrimary) {
        found.push({
          names: entry,
          row: null,
          endpoint: null,
          legacy: sources[index]!.scope === "workspace",
          unreadableKey: true,
          unreadableEndpoint: unreadableEndpointIndex !== null,
        });
        resolved = true;
        break;
      }
    }
    if (!resolved && unreadableEndpointIndex !== null) {
      found.push({
        names: entry,
        row: null,
        endpoint: null,
        legacy: sources[unreadableEndpointIndex]!.scope === "workspace",
        unreadableKey: false,
        unreadableEndpoint: true,
      });
    }
  }

  // Markers are fingerprinted with the canonical key name, the one the
  // runtime records a rejection under, whichever alias the value is stored as.
  const checkable = found.flatMap(({ names, row }) =>
    names.option.id !== "ollama" && row
      ? [{ key: names.option.key!, value: row.value }]
      : [],
  );
  let rejections: Awaited<
    ReturnType<typeof readProviderCredentialRejections>
  > | null;
  try {
    rejections = await readProviderCredentialRejections(checkable);
  } catch (error) {
    console.warn("[list-model-providers] could not read rejection markers", {
      error: error instanceof Error ? error.message : String(error),
    });
    rejections = null;
  }

  const result = new Map<AgentProviderId, ModelProviderKey>();
  for (const {
    names: entry,
    row,
    endpoint,
    legacy,
    unreadableKey,
    unreadableEndpoint,
  } of found) {
    const id = entry.option.id;
    const isOllama = id === "ollama";
    const rejection =
      !isOllama && row && rejections
        ? rejections.get(entry.option.key!)
        : undefined;
    result.set(id, {
      scope,
      ...(row && reveal
        ? {
            ...(isOllama ? { endpoint: row.value } : { masked: row.last4 }),
            ...(endpoint?.value ? { endpoint: endpoint.value } : {}),
          }
        : {}),
      updatedAt: row?.updatedAt || null,
      ...(unreadableKey || unreadableEndpoint
        ? {
            unreadable: true as const,
            ...(unreadableKey ? { unreadableKey: true as const } : {}),
            ...(unreadableEndpoint
              ? { unreadableEndpoint: true as const }
              : {}),
          }
        : {}),
      ...(rejection ? { rejectedAt: rejection.at } : {}),
      ...(!isOllama && row && !rejections
        ? { rejectionUnknown: true as const }
        : {}),
      ...(legacy ? { legacyWorkspaceRow: true as const } : {}),
    });
  }
  return { keys: result, endpointProviders };
}

export default defineAction({
  description:
    "List the model providers on Settings › Model: for each provider (OpenRouter, Ollama, Anthropic, OpenAI, Google Gemini, Groq, Mistral, Cohere), the organization's key and the caller's personal key, masked, with the endpoint URL saved for Ollama or an OpenAI-compatible gateway and when the provider rejected the key (rejectedAt: chats that use it stop until someone replaces it). A key entry marked unreadable means saved provider data could not be decrypted; unreadableKey and unreadableEndpoint identify which value. Owners and admins can replace or clear the unreadable value from the row. Members see only that an organization key exists, not its mask. A key in a legacy workspace row (the organization's, or the caller's pre-organization solo row) lists at the scope chats resolve it as, marked legacyWorkspaceRow; removing the provider at that scope deletes it. With both keys saved, inUse says which one the caller's chats run on (\"user\" or \"org\"); set-credential-choice switches it, given the provider's key name as list-api-keys lists it. inUse is absent when the caller's own key is a pre-organization solo row, which always runs after the organization's. Also returns whether the caller can manage organization providers, whether personal API keys are restricted for them (their personal keys are then stored but unused), and the stored default model. Builder.io connections come from the Builder.io status, not here. Never returns a key value. Related: get-provider-models and manage-provider-models (which models each provider shows), manage-agent-engine (the default model), manage-provider-key-policy (Restrict personal API keys), preview-secret-removal (what removing a key stops).",
  schema: z.object({}),
  http: { method: "GET" },
  readOnly: true,
  mcpTool: false,
  run: async (_args, ctx): Promise<ModelProvidersListing> => {
    const email = ctx?.userEmail?.trim().toLowerCase();
    if (!email) fail("Not authenticated.", { statusCode: 401 });
    const orgId = ctx?.orgId?.trim() || null;

    const role = orgId ? await readOrgMemberRole(orgId, email) : null;
    const manages = orgId ? canManageOrg(role) : false;
    registerBuiltinEngines();

    const [
      personal,
      org,
      restricted,
      defaultRead,
      authority,
      deploymentStates,
    ] = await Promise.all([
      readScopeKeys("user", email, true),
      orgId
        ? readScopeKeys("org", orgId, manages)
        : Promise.resolve({
            keys: new Map<AgentProviderId, ModelProviderKey>(),
            endpointProviders: new Set<AgentProviderId>(),
          }),
      orgId
        ? isPersonalProviderKeyUseRestricted({ email, orgId, role })
        : Promise.resolve(false),
      readDefaultAgentEngineSettingDetailed({
        userEmail: email,
        orgId,
        ...(getRequestContext()?.orgScope === "personal"
          ? { orgScope: "personal" as const }
          : {}),
      }),
      resolveDefaultAgentEngineAuthority({
        userEmail: email,
        orgId,
        ...(getRequestContext()?.orgScope === "personal"
          ? { orgScope: "personal" as const }
          : {}),
      }),
      Promise.all(
        AGENT_PROVIDER_CATALOG.map(async (option) => {
          const engine = getAgentEngineEntry(option.engine);
          return [
            option.id,
            engine ? await isDeploymentEngineUsableForRequest(engine) : false,
          ] as const;
        }),
      ),
    ]);
    const deploymentConfigured = new Map(
      deploymentStates.map(([provider, configured]) => {
        const defaultScope = orgId ? org : personal;
        return [
          provider,
          configured &&
            !defaultScope.keys.has(provider) &&
            !defaultScope.endpointProviders.has(provider),
        ] as const;
      }),
    );

    const stored = defaultRead.value;
    const engine =
      typeof stored?.engine === "string" && stored.engine.trim()
        ? stored.engine.trim()
        : null;
    const model =
      typeof stored?.model === "string" && stored.model.trim()
        ? stored.model.trim()
        : null;

    // A solo row is read after the org's whatever the choice.
    const bothSaved = AGENT_PROVIDER_CATALOG.filter(
      (option) =>
        org.keys.has(option.id) &&
        personal.keys.has(option.id) &&
        !personal.keys.get(option.id)?.legacyWorkspaceRow,
    );
    const shared =
      orgId && !restricted && bothSaved.length > 0
        ? await readSharedCredentialChoices(orgId, email)
        : null;

    return {
      providers: AGENT_PROVIDER_CATALOG.map((option) => ({
        provider: option.id,
        label: option.label,
        deploymentConfigured: deploymentConfigured.get(option.id) ?? false,
        org: org.keys.get(option.id) ?? null,
        personal: personal.keys.get(option.id) ?? null,
        ...(shared && bothSaved.includes(option)
          ? {
              inUse: choosesSharedCredential(
                shared,
                option.key ?? option.endpointKey ?? option.id,
              )
                ? ("org" as const)
                : ("user" as const),
            }
          : {}),
      })),
      hasOrganization: !!orgId,
      canManageOrg: manages,
      personalKeysRestricted: restricted,
      defaultModel: engine ? { engine, model } : null,
      defaultModelSource: defaultRead.source,
      canUpdateDefault: authority.allowed,
    };
  },
});
