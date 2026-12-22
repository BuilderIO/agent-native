import { createRequire } from "node:module";

import { getAppConfig } from "../../app-config/index.js";
import {
  assertCredentialCanReachEndpoint,
  type CredentialProvenance,
} from "../../credentials/index.js";
import { isBlockedExtensionUrlWithDns } from "../../extensions/url-safety.js";
import {
  resolveAnStudioChatIdentity,
  tagAnStudioChatEngine,
  isAnStudioChatEngine,
  type AnStudioChatIdentity,
} from "../../server/an-studio-service-account.js";
import {
  BUILDER_OAUTH_SCOPE,
  hasBuilderOAuthSession,
  resolveBuilderOAuthRequestAccess,
} from "../../server/builder-oauth.js";
import { hasChatGPTSubscriptionCredential } from "../../server/chatgpt-subscription-oauth.js";
import {
  assertCredentialStoreReadable,
  canUseDeployCredentialFallbackForRequest,
  getBuilderCredentialAuthFailure,
  getProviderCredentialAuthFailure,
  isTrustedSelfHostedRuntime,
  prefetchSecrets,
  readDeployCredentialEnv,
  resolveBuilderCredentialsDetailed,
  isPersonalRunBuilderLookup,
  resolveBuilderGatewayCredentialsDetailed,
  resolvePersonalRunBuilderOrgId,
  resolveSecretDetailed,
  type BuilderCredentialLookupIdentity,
} from "../../server/credential-provider.js";
import { personalRunProviderKeyOrgId } from "../../server/personal-provider-key-policy.js";
import {
  getRequestOrgId,
  getRequestContext,
  getRequestUserEmail,
} from "../../server/request-context.js";
import {
  resolveSecretWithAliasesDetailed,
  secretKeyNames,
} from "../../server/secret-key-aliases.js";
import { getAgentAppModelDefaultForCurrentRequest } from "../app-model-defaults.js";
import { CHATGPT_SUBSCRIPTION_ENGINE_NAME } from "../chatgpt-subscription-contract.js";
import { readDefaultAgentEngineSetting } from "../default-agent-engine.js";
import { normalizeModelForEngine } from "../model-version.js";
import { createProviderEndpointFetch } from "./ai-sdk-engine.js";
import {
  type EngineLlmConnectionSource,
  type EngineCredentialOwner,
  tagEngineCredentialOrg,
  tagEngineCredentialOwner,
  tagEngineLlmConnectionSource,
} from "./credential-owner.js";
import {
  AI_SDK_ANTHROPIC_DEFAULT_BASE_URL,
  OLLAMA_DEFAULT_BASE_URL,
  OLLAMA_BASE_URL_ENV_VAR,
  OPENAI_BASE_URL_ENV_VAR,
  OPENAI_DEFAULT_BASE_URL,
  isCustomOpenAiBaseUrl,
} from "./openai-compatible-endpoint.js";
import {
  isLocalNetworkOllamaEndpoint,
  validateProviderBaseUrl,
} from "./provider-endpoint-validation.js";
import type { AgentEngine, EngineCapabilities } from "./types.js";

const require = createRequire(import.meta.url);

export interface AgentEngineEnvCredentialSet {
  envVars: string[];
  /**
   * Injected by a deploy pipeline rather than configured by the owner. Selects
   * when nothing else resolves, but never outranks an owner-configured
   * credential — including the legacy Builder pair, which keeps normal priority.
   */
  deployInjected?: boolean;
}

export interface AgentEngineEntry {
  name: string;
  label: string;
  description: string;
  installPackage?: string;
  capabilities: EngineCapabilities;
  defaultModel: string;
  supportedModels: readonly string[];
  acceptsCustomModels?: boolean;
  keepsUnlistedModels?: boolean;
  requiredEnvVars: string[];
  alternateRequiredEnvVars?: AgentEngineEnvCredentialSet[];
  create(config: Record<string, unknown>): AgentEngine;
}

const _registry = new Map<string, AgentEngineEntry>();
const _packageAvailabilityCache = new Map<string, boolean>();
const AGENT_NATIVE_BUILD_ENGINE_PACKAGES_ENV_VAR =
  "AGENT_NATIVE_BUILD_ENGINE_PACKAGES";

export function registerAgentEngine(entry: AgentEngineEntry): void {
  if (_registry.has(entry.name)) {
    if (process.env.NODE_ENV === "test") {
      _registry.delete(entry.name);
      _registry.set(entry.name, entry);
      return;
    }
    console.warn(
      `[agent-engine] Engine "${entry.name}" is already registered. Skipping.`,
    );
    return;
  }
  _registry.set(entry.name, entry);
}

export function unregisterAgentEngine(name: string): void {
  _registry.delete(name);
}

export function getAgentEngineEntry(
  name: string,
): AgentEngineEntry | undefined {
  return _registry.get(name);
}

export function listAgentEngines(): AgentEngineEntry[] {
  return Array.from(_registry.values());
}

function packageNameFromInstallSpecifier(specifier: string): string | null {
  const trimmed = specifier.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("-")) return null;
  if (trimmed.startsWith("@")) {
    const slashIndex = trimmed.indexOf("/");
    if (slashIndex === -1) return trimmed;
    const versionIndex = trimmed.indexOf("@", slashIndex + 1);
    return versionIndex === -1 ? trimmed : trimmed.slice(0, versionIndex);
  }
  const versionIndex = trimmed.indexOf("@");
  return versionIndex === -1 ? trimmed : trimmed.slice(0, versionIndex);
}

function isBundledServerlessRuntime(): boolean {
  const env = process.env;
  if (isLocalNetlifyRuntime()) return false;
  if (env.VERCEL || env.NETLIFY || env.NETLIFY_FUNCTION_NAME) return true;
  if (env.SITE_ID) return true; // guard:allow-env-credential - Netlify runtime host marker, not a credential.
  // Otherwise require direct evidence that this module is running from inside a
  // bundle output directory (Vercel's `/var/task`, Nitro's `.output/server`,
  // inlined `_libs`). This is the real signal that `require.resolve` cannot be
  // trusted; it stays false for normal `node_modules` layouts (dev, tests, and
  // container/Lambda/Cloud Run deploys that ship their dependencies), so a
  // genuine "package not installed" miss still surfaces there.
  try {
    return /[\\/](?:_libs|\.vercel|\.netlify|\.output)[\\/]|\/var\/task\//.test(
      import.meta.url ?? "",
    );
  } catch {
    return false;
  }
}

function isLocalNetlifyRuntime(): boolean {
  const env = process.env;
  return (
    /^(1|true)$/i.test(env.NETLIFY_LOCAL ?? "") ||
    /^(1|true)$/i.test(env.NETLIFY_DEV ?? "")
  );
}

function resolveBuildBundledEnginePackages(): Set<string> | undefined {
  const marker = getAppConfig().agent.buildEnginePackages;
  if (marker === undefined) return undefined;

  let parsed: unknown;
  try {
    parsed = JSON.parse(marker);
  } catch {
    throw new Error(
      `[agent-engine] ${AGENT_NATIVE_BUILD_ENGINE_PACKAGES_ENV_VAR} is not valid JSON.`,
    );
  }
  if (
    !Array.isArray(parsed) ||
    parsed.some((packageName) => typeof packageName !== "string")
  ) {
    throw new Error(
      `[agent-engine] ${AGENT_NATIVE_BUILD_ENGINE_PACKAGES_ENV_VAR} must be a JSON array of package names.`,
    );
  }
  return new Set(parsed);
}

function canResolvePackage(packageName: string): boolean {
  const cached = _packageAvailabilityCache.get(packageName);
  if (cached !== undefined) return cached;
  let available = false;
  try {
    require.resolve(packageName);
    available = true;
  } catch {
    const bundledPackages = isLocalNetlifyRuntime()
      ? undefined
      : resolveBuildBundledEnginePackages();
    if (bundledPackages) {
      available = bundledPackages.has(packageName);
    } else if (isBundledServerlessRuntime()) {
      available = true;
    }
  }
  _packageAvailabilityCache.set(packageName, available);
  return available;
}

export function isAgentEnginePackageInstalled(
  entry: AgentEngineEntry,
): boolean {
  const packageNames =
    entry.installPackage
      ?.split(/\s+/)
      .map(packageNameFromInstallSpecifier)
      .filter((name): name is string => Boolean(name)) ?? [];
  return packageNames.every(canResolvePackage);
}

export {
  normalizeModelForEngine,
  type NormalizeModelOptions,
} from "../model-version.js";

type ModelResolvableEngine = Pick<
  AgentEngine,
  | "name"
  | "defaultModel"
  | "supportedModels"
  | "acceptsCustomModels"
  | "preserveCustomModels"
  | "keepsUnlistedModels"
>;

function resolveModelHintForEngine(
  engine: ModelResolvableEngine,
  hint: string | null | undefined,
): string | undefined {
  const candidate = typeof hint === "string" ? hint.trim() : "";
  if (!candidate || candidate === "auto") return undefined;
  if (engine.preserveCustomModels || engine.supportedModels.length === 0) {
    return undefined;
  }
  const normalized = normalizeModelForEngine(engine, candidate);
  const matched =
    normalized === engine.defaultModel
      ? engine.supportedModels.includes(candidate)
      : engine.supportedModels.includes(normalized);
  return matched ? normalized : undefined;
}

export function resolveDelegatedRunModel(
  engine: ModelResolvableEngine,
  options: {
    explicitModel?: string | null;
    storedModel?: string | null;
    callerModelHint?: string | null;
  },
): string {
  const own = options.explicitModel ?? options.storedModel;
  if (own) return normalizeModelForEngine(engine, own);
  const hinted = resolveModelHintForEngine(engine, options.callerModelHint);
  if (!hinted && options.callerModelHint) {
    console.log(
      `[a2a] Ignoring caller model hint "${options.callerModelHint}" — not offered by engine ${engine.name}`,
    );
  }
  return normalizeModelForEngine(engine, hinted ?? engine.defaultModel);
}

export async function resolveEnginePreservesCustomModels(
  entry: Pick<AgentEngineEntry, "name">,
): Promise<boolean> {
  if (entry.name === "ai-sdk:ollama" || entry.name === "ai-sdk:openrouter") {
    return true;
  }
  if (entry.name !== "ai-sdk:openai") return false;
  try {
    // No request key here: a deployment endpoint is in effect only when the
    // deployment has its own key to pair with it.
    const endpoint = await resolveProviderBaseUrl(
      OPENAI_BASE_URL_ENV_VAR,
      Boolean(readDeployCredentialEnv("OPENAI_API_KEY")),
    );
    return isCustomOpenAiBaseUrl(endpoint?.baseUrl);
  } catch {
    return false;
  }
}

export async function resolveEngineAcceptsCustomModels(
  entry: Pick<AgentEngineEntry, "acceptsCustomModels">,
): Promise<boolean> {
  return entry.acceptsCustomModels === true;
}

function assertAgentEnginePackageInstalled(entry: AgentEngineEntry): void {
  if (isAgentEnginePackageInstalled(entry)) return;
  const installHint = entry.installPackage
    ? ` Run: pnpm add ${entry.installPackage}`
    : "";
  throw new Error(
    `[agent-engine] Engine "${entry.name}" requires optional packages that are not installed in this app.${installHint}`,
  );
}

interface EngineEnvCredentialSet {
  envVars: readonly string[];
  deployInjected: boolean;
}

function envCredentialSetsForEntry(
  entry: AgentEngineEntry,
): EngineEnvCredentialSet[] {
  const sets: EngineEnvCredentialSet[] = [];
  if (entry.requiredEnvVars.length > 0) {
    sets.push({ envVars: entry.requiredEnvVars, deployInjected: false });
  }
  for (const alternate of entry.alternateRequiredEnvVars ?? []) {
    if (alternate.envVars.length > 0) {
      sets.push({
        envVars: alternate.envVars,
        deployInjected: alternate.deployInjected === true,
      });
    }
  }
  return sets;
}

interface DetectedEngineEnvMatch {
  entry: AgentEngineEntry;
  deployInjected: boolean;
}

function selectDetectedEngine(
  matches: readonly DetectedEngineEnvMatch[],
): AgentEngineEntry | null {
  return (
    matches.find((match) => !match.deployInjected)?.entry ??
    matches[0]?.entry ??
    null
  );
}

export function detectEngineFromEnv(): AgentEngineEntry | null {
  const preferByo = getAppConfig().agent.preferBringYourOwnKey;

  const matches: DetectedEngineEnvMatch[] = [];
  for (const entry of _registry.values()) {
    if (!isAgentEnginePackageInstalled(entry)) continue;
    const set = envCredentialSetsForEntry(entry).find((candidate) =>
      candidate.envVars.every(
        (v) =>
          canUseDeployCredentialFallbackForRequest(v) &&
          !!readDeployCredentialEnv(v),
      ),
    );
    if (set) matches.push({ entry, deployInjected: set.deployInjected });
  }

  if (preferByo) {
    const byo = matches.find((match) => match.entry.name !== "builder");
    if (byo) return byo.entry;
  }
  return selectDetectedEngine(matches);
}

async function envKeyUsableForEntry(key: string): Promise<boolean> {
  if (
    !(
      canUseDeployCredentialFallbackForRequest(key) &&
      !!readDeployCredentialEnv(key)
    )
  ) {
    return false;
  }
  const value = readDeployCredentialEnv(key);
  if (!value) return false;
  return !(await getProviderCredentialAuthFailure({ key, value }));
}

const BUILDER_LEGACY_ENV_PAIR = ["BUILDER_PRIVATE_KEY", "BUILDER_PUBLIC_KEY"];

function isBuilderLegacyEnvPair(envVars: readonly string[]): boolean {
  return BUILDER_LEGACY_ENV_PAIR.every((key) => envVars.includes(key));
}

/**
 * The legacy pair's marker is fingerprinted from both keys together, so the
 * per-var lookup in {@link envKeyUsableForEntry} can never match it and a rejected
 * pair would report "usable" forever. Selected by credential shape, not engine
 * name: every other set carries a per-var marker already.
 */
async function hasUsableBuilderLegacyEnvPair(): Promise<boolean> {
  const privateKey = canUseDeployCredentialFallbackForRequest(
    "BUILDER_PRIVATE_KEY",
  )
    ? readDeployCredentialEnv("BUILDER_PRIVATE_KEY")
    : null;
  const publicKey = canUseDeployCredentialFallbackForRequest(
    "BUILDER_PUBLIC_KEY",
  )
    ? readDeployCredentialEnv("BUILDER_PUBLIC_KEY")
    : null;
  if (!privateKey || !publicKey) return false;
  return !(await getBuilderCredentialAuthFailure({ privateKey, publicKey }));
}

async function isEnvCredentialSetUsable(
  set: EngineEnvCredentialSet,
): Promise<boolean> {
  const pairedCheck = isBuilderLegacyEnvPair(set.envVars);
  if (pairedCheck && !(await hasUsableBuilderLegacyEnvPair())) return false;
  for (const key of set.envVars) {
    if (pairedCheck && BUILDER_LEGACY_ENV_PAIR.includes(key)) continue;
    if (!(await envKeyUsableForEntry(key))) return false;
  }
  return true;
}

async function usableEnvCredentialMatch(
  entry: AgentEngineEntry,
): Promise<DetectedEngineEnvMatch | null> {
  if (!isAgentEnginePackageInstalled(entry)) return null;
  for (const set of envCredentialSetsForEntry(entry)) {
    if (await isEnvCredentialSetUsable(set)) {
      return { entry, deployInjected: set.deployInjected };
    }
  }
  return null;
}

/** Whether a deployment credential can serve this engine for the current request. */
export async function isDeploymentEngineUsableForRequest(
  entry: AgentEngineEntry,
): Promise<boolean> {
  if (!isAgentEnginePackageInstalled(entry)) return false;
  if (entry.name === "ai-sdk:ollama") {
    return isDeploymentProviderEndpointUsable(entry);
  }
  for (const set of envCredentialSetsForEntry(entry)) {
    if (
      !set.envVars.every(
        (key) =>
          canUseDeployCredentialFallbackForRequest(key) &&
          !!readDeployCredentialEnv(key),
      )
    ) {
      continue;
    }
    if (await isEnvCredentialSetUsable(set)) {
      return isDeploymentProviderEndpointUsable(entry);
    }
  }
  return false;
}

async function isDeploymentProviderEndpointUsable(
  entry: Pick<AgentEngineEntry, "name">,
): Promise<boolean> {
  const endpointConfig =
    entry.name === "ai-sdk:ollama"
      ? {
          envVar: OLLAMA_BASE_URL_ENV_VAR,
          provider: "Ollama",
          required: true,
          isOllama: true,
        }
      : entry.name === "ai-sdk:openai"
        ? {
            envVar: OPENAI_BASE_URL_ENV_VAR,
            provider: "OpenAI",
            required: false,
            isOllama: false,
          }
        : undefined;
  if (!endpointConfig) return true;

  const endpoint = canUseDeployCredentialFallbackForRequest(
    endpointConfig.envVar,
  )
    ? readDeployCredentialEnv(endpointConfig.envVar)
    : undefined;
  if (!endpoint) return !endpointConfig.required;

  try {
    await validateProviderBaseUrl(endpoint, {
      allowPrivate: true,
      isOllama: endpointConfig.isOllama,
    });
  } catch (error) {
    console.warn(
      `[agent-engine] Invalid deployment ${endpointConfig.provider} endpoint; provider unavailable.`,
      { error: error instanceof Error ? error.message : String(error) },
    );
    return false;
  }
  return true;
}

export async function detectEngineFromEnvForRequest(): Promise<AgentEngineEntry | null> {
  const preferByo = getAppConfig().agent.preferBringYourOwnKey;

  const matches: DetectedEngineEnvMatch[] = [];
  for (const entry of _registry.values()) {
    const match = await usableEnvCredentialMatch(entry);
    if (match) matches.push(match);
  }

  if (preferByo) {
    const byo = matches.find((match) => match.entry.name !== "builder");
    if (byo) return byo.entry;
  }
  return selectDetectedEngine(matches);
}

function shouldTraceEngineDetection(): boolean {
  return /^(1|true)$/i.test(
    process.env.AGENT_NATIVE_DEBUG_AGENT_ENGINE_DETECT ??
      process.env.AGENT_NATIVE_DEBUG_CREDENTIAL_RESOLVE ??
      "",
  );
}

/**
 * Detect a usable engine from the current request user's accessible
 * `app_secrets` rows. Mirrors `detectEngineFromEnv` but consults the
 * encrypted secret store instead of `process.env`, including org-scoped
 * credentials shared with the active organization.
 *
 * Required because the Builder OAuth callback (and the settings UI's
 * "paste your own key" flow) writes credentials to app_secrets, not env.
 * Without this check, a user who connected Builder would see status
 * "configured" but the next chat turn would fall through to the default
 * Anthropic engine and hit `missing_api_key` — exactly Brent's symptom
 * on the docs site (Loom 2026-04-28: "It doesn't seem to realize I'm
 * connected once I do a chat").
 *
 * Includes the local dev session (`local@localhost`): the Builder
 * OAuth flow writes credentials scoped to that email when run from
 * `pnpm dev`, so detection has to consult those rows or the dev user
 * sees the same "Connect your AI" card after they've already connected
 * (Sami, 2026-04-30). Org-scoped Builder credentials must also count here:
 * `/builder/status` resolves them via the same request org context, and the
 * chat engine picker must not disagree with that card.
 */
export async function detectEngineFromUserSecrets(
  identity?: BuilderCredentialLookupIdentity,
  options: { isBuilderConnectionUsable?: () => Promise<boolean> } = {},
): Promise<AgentEngineEntry | null> {
  const traceLookup = shouldTraceEngineDetection();
  let email = identity?.userEmail?.trim() || undefined;
  let orgId = identity?.orgId;
  try {
    const { getRequestUserEmail, getRequestOrgId } =
      await import("../../server/request-context.js");
    email ??= getRequestUserEmail();
    if (orgId === undefined) orgId = getRequestOrgId();
  } catch {
    if (!email) {
      if (traceLookup) {
        console.log(
          `[engine-detect] result=null reason=no-request-context email=(unknown) orgId=(unknown)`,
        );
      }
      return null;
    }
    if (traceLookup) {
      console.log(
        `[engine-detect] request context unavailable; using explicit identity email=${email} orgId=${orgId ?? "(none)"}`,
      );
    }
  }
  if (!email) {
    if (traceLookup) {
      console.log(
        `[engine-detect] result=null reason=no-email email=(empty) orgId=${orgId ?? "(none)"}`,
      );
    }
    return null;
  }

  const isBuilderConnectionUsable =
    options.isBuilderConnectionUsable ??
    (() => hasUsableBuilderConnection(identity));
  const firstEntry = _registry.values().next().value;
  if (
    !getAppConfig().agent.preferBringYourOwnKey &&
    firstEntry?.name === "builder" &&
    isAgentEnginePackageInstalled(firstEntry) &&
    firstEntry.requiredEnvVars.length > 0 &&
    (await isBuilderConnectionUsable())
  ) {
    return firstEntry;
  }

  let secretsPrefetch: Promise<void> | null = null;
  const prefetchCandidateSecrets = async (): Promise<void> => {
    secretsPrefetch ??= prefetchSecrets([
      ...new Set(
        [..._registry.values()]
          .filter(
            (entry) =>
              entry.name !== "builder" && isAgentEnginePackageInstalled(entry),
          )
          .flatMap((entry) => entry.requiredEnvVars.flatMap(secretKeyNames)),
      ),
    ]);
    await secretsPrefetch;
  };

  const hasAllKeys = async (entry: AgentEngineEntry): Promise<boolean> => {
    if (!isAgentEnginePackageInstalled(entry)) return false;
    if (entry.requiredEnvVars.length === 0) return false;
    if (entry.name === "builder") {
      return isBuilderConnectionUsable();
    }
    await prefetchCandidateSecrets();
    const resolvedKeys = await Promise.all(
      entry.requiredEnvVars.map((key) => resolveUsableProviderSecret(key)),
    );
    return resolvedKeys.every(Boolean);
  };

  const selectUsableEntry = async (
    candidates: AgentEngineEntry[],
  ): Promise<AgentEngineEntry | null> => {
    const results = await Promise.all(
      candidates.map(async (entry) => ({
        entry,
        usable: await hasAllKeys(entry),
      })),
    );
    return results.find((result) => result.usable)?.entry ?? null;
  };

  const preferByo = getAppConfig().agent.preferBringYourOwnKey;
  if (preferByo) {
    const byoEntry = await selectUsableEntry(
      [..._registry.values()].filter((entry) => entry.name !== "builder"),
    );
    if (byoEntry) {
      if (traceLookup) {
        console.log(
          `[engine-detect] result=${byoEntry.name} email=${email} orgId=${orgId ?? "(none)"} byo=true`,
        );
      }
      return byoEntry;
    }
    // No BYO key matched — fall through to include Builder as fallback.
  }

  const detected = await selectUsableEntry([..._registry.values()]);
  if (detected) {
    if (traceLookup) {
      console.log(
        `[engine-detect] result=${detected.name} email=${email} orgId=${orgId ?? "(none)"}`,
      );
    }
    return detected;
  }
  if (traceLookup) {
    console.log(
      `[engine-detect] result=null reason=no-engine-keys-found email=${email} orgId=${orgId ?? "(none)"}`,
    );
  }
  return null;
}

export function isAgentEngineSettingConfigured(stored: unknown): boolean {
  if (!stored || typeof stored !== "object") return false;
  const s = stored as {
    engine?: unknown;
  };
  if (typeof s.engine !== "string" || !s.engine) return false;
  return false;
}

function stripInlineApiKeyConfig(
  config: Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!config) return {};
  const { apiKey: _discardedApiKey, ...safeConfig } = config;
  return safeConfig;
}

function canUseDeployEnvForEntry(entry: AgentEngineEntry): boolean {
  if (entry.requiredEnvVars.length === 0) return true;
  return entry.requiredEnvVars.every((key) =>
    canUseDeployCredentialFallbackForRequest(key),
  );
}

function engineCreateConfig(
  entry: AgentEngineEntry,
  apiKey: string | undefined,
  extra?: Record<string, unknown>,
): Record<string, unknown> {
  return {
    apiKey,
    allowEnvFallback: canUseDeployEnvForEntry(entry),
    ...(extra ?? {}),
  };
}

interface ResolvedProviderBaseUrl {
  baseUrl: string;
  allowedPrivateOrigin?: string;
  endpointOwner: { scope: string; scopeId?: string };
}

/**
 * A deployment endpoint pairs only with the deployment's own key. Hosts inject
 * gateway URLs (Netlify AI Gateway sets OPENAI_BASE_URL at runtime) that reject
 * any other credential, so a user or org key sent there fails with a 401.
 */
function keyBelongsToDeployment(
  apiKey: string | undefined,
  provenance: CredentialProvenance | undefined,
  apiKeyEnvVar: string | undefined,
): boolean {
  if (apiKey === undefined) return true;
  if (provenance) return provenance.scope === "deployment";
  return (
    apiKeyEnvVar !== undefined && isDeploymentCredential(apiKeyEnvVar, apiKey)
  );
}

function isDeploymentCredential(key: string, value: string): boolean {
  return (
    canUseDeployCredentialFallbackForRequest(key) &&
    readDeployCredentialEnv(key) === value
  );
}

const AI_SDK_PROVIDER_DEFAULT_BASE_URLS: Readonly<Record<string, string>> = {
  openai: OPENAI_DEFAULT_BASE_URL,
  anthropic: AI_SDK_ANTHROPIC_DEFAULT_BASE_URL,
};

/**
 * `deploymentEndpointAllowed` is false when the credential that will use the
 * endpoint is not the deployment's own; a deployment value is then skipped
 * before validation rather than resolved and discarded.
 */
async function resolveProviderBaseUrl(
  envVar: string,
  deploymentEndpointAllowed: boolean,
  credential?: CredentialProvenance,
): Promise<ResolvedProviderBaseUrl | undefined> {
  const allowPrivateOpenAi =
    envVar === OPENAI_BASE_URL_ENV_VAR && isTrustedSelfHostedRuntime();
  const isOllama = envVar === OLLAMA_BASE_URL_ENV_VAR;
  // raw-sql-ok: envVar names a provider endpoint secret, never SQL.
  const resolved = await resolveSecretDetailed(
    envVar,
    credential ? { endpointForCredential: credential } : {},
  );
  const raw = resolved.value;
  const deployValue = canUseDeployCredentialFallbackForRequest(envVar)
    ? readDeployCredentialEnv(envVar)
    : undefined;

  if (!raw) {
    assertCredentialStoreReadable(resolved);
    if (!deployValue || !deploymentEndpointAllowed) return undefined;
    const baseUrl = await validateProviderBaseUrl(deployValue, {
      allowPrivate: true,
      isOllama,
    });
    return {
      baseUrl,
      allowedPrivateOrigin: (await isBlockedExtensionUrlWithDns(baseUrl))
        ? new URL(baseUrl).origin
        : undefined,
      endpointOwner: { scope: "deployment" },
    };
  }

  const isDeployValue = deployValue !== undefined && raw === deployValue;
  const endpointOwner = resolved.source
    ? {
        scope: resolved.source === "env" ? "deployment" : resolved.source,
        scopeId: resolved.scopeId,
      }
    : { scope: "unknown" };
  if (endpointOwner.scope === "deployment" && !deploymentEndpointAllowed) {
    return undefined;
  }
  const allowLocalOllama = isOllama && isTrustedSelfHostedRuntime();
  const baseUrl = await validateProviderBaseUrl(raw, {
    allowPrivate: isDeployValue || allowPrivateOpenAi,
    allowLocalOllama,
    isOllama,
  });
  const allowedPrivateOrigin =
    (isDeployValue ||
      allowPrivateOpenAi ||
      (allowLocalOllama && isLocalNetworkOllamaEndpoint(baseUrl))) &&
    (await isBlockedExtensionUrlWithDns(baseUrl))
      ? new URL(baseUrl).origin
      : undefined;
  return { baseUrl, allowedPrivateOrigin, endpointOwner };
}

async function builderOAuthLaneUsable(
  identity?: BuilderCredentialLookupIdentity,
): Promise<boolean | null> {
  const ownerEmail =
    identity?.userEmail?.trim().toLowerCase() || getRequestUserEmail();
  const orgId =
    identity?.orgId !== undefined ? identity.orgId : getRequestOrgId();
  let requestOrgId = orgId ?? null;
  if (!ownerEmail) return null;
  if (!(await hasBuilderOAuthSession(ownerEmail, requestOrgId))) {
    // A personal automation run with no sign-in of its own uses its org's.
    const fallbackOrgId = isPersonalRunBuilderLookup(identity)
      ? await resolvePersonalRunBuilderOrgId(identity)
      : undefined;
    if (
      !fallbackOrgId ||
      !(await hasBuilderOAuthSession(ownerEmail, fallbackOrgId, {
        orgOnly: true,
      }))
    ) {
      return null;
    }
    requestOrgId = fallbackOrgId;
  }
  try {
    return Boolean(
      await resolveBuilderOAuthRequestAccess({
        ownerEmail,
        requiredScope: BUILDER_OAUTH_SCOPE,
        orgId: requestOrgId,
      }),
    );
  } catch {
    // coercion-ok: custody present but unusable is "not usable", not absent;
    // reconnect UX is owned by /builder/status, not this boolean probe.
    return false;
  }
}

export async function hasUsableBuilderConnection(
  identity?: BuilderCredentialLookupIdentity,
): Promise<boolean> {
  const oauthLane = await builderOAuthLaneUsable(identity);
  if (oauthLane !== null) return oauthLane;
  const creds = await resolveBuilderCredentialsDetailed(identity);
  assertCredentialStoreReadable(creds);
  if (creds.privateKey && creds.publicKey) return true;
  if (
    !isPersonalRunBuilderLookup(identity) ||
    !(await resolvePersonalRunBuilderOrgId(identity))
  ) {
    return false;
  }
  const orgCreds = await resolveBuilderGatewayCredentialsDetailed(identity);
  assertCredentialStoreReadable(orgCreds);
  return Boolean(orgCreds.privateKey && orgCreds.publicKey);
}

async function canRunBuilderEngine(
  identity?: BuilderCredentialLookupIdentity,
): Promise<boolean> {
  const oauthLane = await builderOAuthLaneUsable(identity);
  if (oauthLane !== null) return oauthLane;
  const creds = await resolveBuilderGatewayCredentialsDetailed(identity);
  assertCredentialStoreReadable(creds);
  return Boolean(creds.privateKey && creds.publicKey);
}

async function resolveUsableProviderSecret(
  key: string,
): Promise<string | null> {
  const resolved = await resolveUsableProviderSecretDetailed(key);
  if (!resolved) return null;
  return resolved.value;
}

async function resolveUsableProviderSecretDetailed(
  key: string,
): Promise<{ value: string; provenance: CredentialProvenance } | null> {
  const resolved = await resolveSecretWithAliasesDetailed(key);
  const value = resolved.value;
  if (!value) {
    assertCredentialStoreReadable(resolved);
    return null;
  }
  const authFailure = await getProviderCredentialAuthFailure({ key, value });
  if (authFailure) return null;
  const source = resolved.source;
  return {
    value,
    provenance: {
      scope: source === "env" ? "deployment" : (source ?? "deployment"),
      source: source === "env" ? "env" : "app_secrets",
      ...(resolved.scopeId ? { scopeId: resolved.scopeId } : {}),
    },
  };
}

function identityUserEmail(
  identity?: BuilderCredentialLookupIdentity,
): string | undefined {
  const explicit = identity?.userEmail?.trim();
  if (explicit) return explicit;
  return getRequestUserEmail()?.trim() || undefined;
}

async function chatGPTSubscriptionUsableForRequest(
  identity?: BuilderCredentialLookupIdentity,
): Promise<boolean> {
  if (identity?.orgId || getRequestOrgId()) return false;
  const email = identityUserEmail(identity);
  if (!email) return false;
  return hasChatGPTSubscriptionCredential(email);
}

export async function getChatGPTSubscriptionFallback(
  identity?: BuilderCredentialLookupIdentity,
): Promise<AgentEngineEntry | null> {
  const context = getRequestContext();
  if (context?.orgScope !== "personal" || context.isSyntheticTraffic === true) {
    return null;
  }
  const entry = _registry.get(CHATGPT_SUBSCRIPTION_ENGINE_NAME);
  const ownerEmail = getRequestUserEmail()?.trim();
  if (
    !entry ||
    !ownerEmail ||
    (identity && identityUserEmail(identity) !== ownerEmail)
  ) {
    return null;
  }
  return (await chatGPTSubscriptionUsableForRequest(identity)) ? entry : null;
}

/**
 * Return true only when the supplied key can be positively identified as a
 * usable credential for a different registered provider.
 *
 * `ResolveEngineConfig.apiKey` is public and may be an opaque caller-provided
 * key, so automatic selection must not silently replace it merely because a
 * stored credential also exists. Delegated/internal callers, however,
 * historically pass the current "active" provider key before the registry
 * selects an app-default engine. Exact in-memory comparison lets us correct
 * that proven mismatch without guessing from provider-specific key prefixes
 * or exposing either value.
 */
async function apiKeyBelongsToDifferentProvider(
  apiKey: string,
  selectedEntry: AgentEngineEntry,
): Promise<boolean> {
  const selectedEnvVars = new Set(selectedEntry.requiredEnvVars);
  const checkedEnvVars = new Set<string>();
  for (const entry of _registry.values()) {
    if (entry === selectedEntry || entry.name === "builder") continue;
    for (const key of entry.requiredEnvVars) {
      if (selectedEnvVars.has(key) || checkedEnvVars.has(key)) continue;
      checkedEnvVars.add(key);
      try {
        if ((await resolveUsableProviderSecret(key)) === apiKey) return true;
      } catch {
        // An unrelated provider store failure is not proof that the explicit
        // key belongs elsewhere. Preserve the caller's key and let the
        // selected provider's own preflight report any relevant failure.
      }
    }
  }
  return false;
}

type CredentialResolutionMode = "explicit" | "automatic";

/** @internal exported for unit tests only */
export function credentialOwnerForEntry(
  entry: AgentEngineEntry,
  apiKey: string | undefined,
  provenance: CredentialProvenance | undefined,
  config: Record<string, unknown>,
): EngineCredentialOwner | undefined {
  if (entry.name === "builder") return "builder";
  if (entry.name === CHATGPT_SUBSCRIPTION_ENGINE_NAME) return "customer";
  const envVar = entry.requiredEnvVars[0];
  // With no key the engine falls back to the deployment key, if one is usable.
  if (apiKey === undefined) {
    return envVar &&
      config.allowEnvFallback !== false &&
      canUseDeployCredentialFallbackForRequest(envVar) &&
      readDeployCredentialEnv(envVar)
      ? "deployment"
      : undefined;
  }
  // The key's value wins over its provenance: a scoped vault entry holding the
  // deployment key is still funded by the deployment.
  if (envVar && isDeploymentCredential(envVar, apiKey)) return "deployment";
  // Only a stored, scoped credential proves the customer owns the key; a
  // host-supplied key with no provenance may be the deployment's own.
  if (!provenance) return undefined;
  return provenance.scope === "deployment" ? "deployment" : "customer";
}

/**
 * The org whose stored key a customer-funded engine uses: an org row or that
 * org's workspace row, never a solo workspace.
 */
function credentialOrgIdFor(
  owner: EngineCredentialOwner | undefined,
  provenance: CredentialProvenance | undefined,
): string | undefined {
  if (owner !== "customer" || !provenance?.scopeId) return undefined;
  if (provenance.scope === "org") return provenance.scopeId;
  return provenance.scope === "workspace" &&
    !provenance.scopeId.startsWith("solo:")
    ? provenance.scopeId
    : undefined;
}

export function createAnStudioChatEngine(
  identity: AnStudioChatIdentity,
): AgentEngine {
  const entry = _registry.get("builder");
  if (!entry)
    throw new Error("[agent-engine] Builder engine is not registered.");
  const engine = entry.create({
    credentials: { privateKey: null, publicKey: null },
    anStudio: identity,
  });
  tagEngineCredentialOwner(engine, "builder");
  tagAnStudioChatEngine(engine, identity);
  return engine;
}

async function createEngineForEntry(
  ...args: Parameters<typeof engineCreateConfigForEntry>
): Promise<AgentEngine> {
  const { config, credentialOwner, credentialOrgId, connectionSource } =
    await engineCreateConfigForEntry(...args);
  const engine = args[0].create(config);
  tagEngineCredentialOwner(engine, credentialOwner);
  tagEngineCredentialOrg(engine, credentialOrgId);
  tagEngineLlmConnectionSource(engine, connectionSource);
  return engine;
}

function connectionSourceForProvenance(
  provenance: CredentialProvenance | undefined,
): EngineLlmConnectionSource | undefined {
  if (
    provenance?.source === "app_secrets" ||
    provenance?.source === "settings" ||
    provenance?.source === "env"
  ) {
    return provenance.source;
  }
  if (provenance?.scope === "deployment") return "env";
  if (
    provenance?.scope === "user" ||
    provenance?.scope === "org" ||
    provenance?.scope === "workspace"
  ) {
    return "app_secrets";
  }
  return undefined;
}

export interface OwnerSettingEngineBinding {
  engineName: string;
  orgId: string | null;
  orgScope: "personal" | null;
  providerKeyOrgId: string | null;
}

function matchesTaggedOwnerSettingKey(
  entry: AgentEngineEntry,
  apiKeyEnvVar: string | undefined,
  apiKeyEngineBinding: OwnerSettingEngineBinding | undefined,
  provenance: CredentialProvenance | undefined,
  identity: BuilderCredentialLookupIdentity | undefined,
): boolean {
  return (
    getRequestContext()?.isSyntheticTraffic !== true &&
    apiKeyEngineBinding?.engineName === entry.name &&
    apiKeyEngineBinding.orgId === (getRequestOrgId() ?? null) &&
    apiKeyEngineBinding.orgScope === (getRequestContext()?.orgScope ?? null) &&
    apiKeyEngineBinding.providerKeyOrgId ===
      (apiKeyEnvVar
        ? (personalRunProviderKeyOrgId(apiKeyEnvVar) ?? null)
        : null) &&
    (identity?.orgId === undefined ||
      identity.orgId === apiKeyEngineBinding.orgId) &&
    entry.requiredEnvVars.length === 1 &&
    entry.requiredEnvVars[0] === apiKeyEnvVar &&
    provenance?.source === "settings" &&
    provenance.scope === "user" &&
    !!provenance.scopeId &&
    provenance.scopeId ===
      (identity === undefined
        ? getRequestUserEmail()?.trim()
        : identity.userEmail?.trim())
  );
}

async function engineCreateConfigForEntry(
  entry: AgentEngineEntry,
  apiKey: string | undefined,
  extra?: Record<string, unknown>,
  credentialResolution: CredentialResolutionMode = "explicit",
  apiKeyEnvVar?: string,
  credentialIdentity?: BuilderCredentialLookupIdentity,
  apiKeyProvenance?: CredentialProvenance,
  apiKeyEngineBinding?: OwnerSettingEngineBinding,
): Promise<{
  config: Record<string, unknown>;
  credentialOwner: EngineCredentialOwner | undefined;
  credentialOrgId: string | undefined;
  connectionSource: EngineLlmConnectionSource | undefined;
}> {
  const safeExtra = { ...(extra ?? {}) };
  let connectionSource: EngineLlmConnectionSource | undefined;
  if (entry.name === CHATGPT_SUBSCRIPTION_ENGINE_NAME) {
    const email = identityUserEmail(credentialIdentity);
    if (
      !email ||
      !(await chatGPTSubscriptionUsableForRequest(credentialIdentity))
    ) {
      throw new Error(
        "Connect a ChatGPT account with direct model access before using this engine.",
      );
    }
    safeExtra.userEmail = email;
  }
  let matchingApiKey = apiKey;
  let matchingApiKeyProvenance = apiKeyProvenance;
  if (
    apiKeyEngineBinding !== undefined &&
    (!matchesTaggedOwnerSettingKey(
      entry,
      apiKeyEnvVar,
      apiKeyEngineBinding,
      apiKeyProvenance,
      credentialIdentity,
    ) ||
      (apiKey &&
        apiKeyEnvVar &&
        (await getProviderCredentialAuthFailure({
          key: apiKeyEnvVar,
          value: apiKey,
        }))))
  ) {
    matchingApiKey = undefined;
    matchingApiKeyProvenance = undefined;
  }
  if (
    matchingApiKey === undefined &&
    typeof safeExtra.apiKey === "string" &&
    safeExtra.apiKey.trim()
  ) {
    matchingApiKey = safeExtra.apiKey;
    matchingApiKeyProvenance = undefined;
  }
  // A declared provenance settles the question without inspecting values: a
  // credential issued for another provider's env var is never this entry's
  // key, so drop it on explicit branches too. Value comparison below cannot
  // cover this — a host-supplied key (plugin `options.apiKey`) matches no
  // stored secret, so it would otherwise reach whichever provider was picked.
  if (
    apiKeyEnvVar !== undefined &&
    !entry.requiredEnvVars.includes(apiKeyEnvVar)
  ) {
    matchingApiKey = undefined;
    matchingApiKeyProvenance = undefined;
  }
  // Engine selection must also select that engine's credential. Callers
  // historically passed one untagged "active" key before the registry chose
  // an engine, which could hand an Anthropic key to an OpenAI engine (or vice
  // versa). Explicit engine options can also arrive without a key when the
  // owner resolver missed a shared vault row, so resolve those missing keys at
  // this construction boundary too. Opaque caller-supplied keys remain intact
  // unless they are proven to belong to another configured provider.
  if (
    (credentialResolution === "automatic" || matchingApiKey === undefined) &&
    entry.name !== "builder" &&
    entry.requiredEnvVars.length > 0
  ) {
    let resolvedMatchingCredential:
      | { value: string; provenance: CredentialProvenance }
      | undefined;
    let matchingCredentialUsesDeployFallback = false;
    for (const key of entry.requiredEnvVars) {
      const resolved =
        (await resolveUsableProviderSecretDetailed(key)) ?? undefined;
      if (!resolved) continue;
      resolvedMatchingCredential = resolved;
      matchingCredentialUsesDeployFallback = isDeploymentCredential(
        key,
        resolved.value,
      );
      break;
    }

    const suppliedKeyMatchesSelected =
      matchingApiKey !== undefined &&
      matchingApiKey === resolvedMatchingCredential?.value;
    const suppliedKeyBelongsElsewhere =
      matchingApiKey !== undefined &&
      !suppliedKeyMatchesSelected &&
      (await apiKeyBelongsToDifferentProvider(matchingApiKey, entry));

    if (matchingApiKey === undefined || suppliedKeyBelongsElsewhere) {
      matchingApiKey =
        resolvedMatchingCredential && !matchingCredentialUsesDeployFallback
          ? resolvedMatchingCredential.value
          : undefined;
      matchingApiKeyProvenance = resolvedMatchingCredential?.provenance;
    } else if (suppliedKeyMatchesSelected) {
      matchingApiKeyProvenance ??= resolvedMatchingCredential?.provenance;
    }
  }
  connectionSource ??= connectionSourceForProvenance(matchingApiKeyProvenance);
  const aiSdkProvider = entry.name.startsWith("ai-sdk:")
    ? entry.name.slice("ai-sdk:".length)
    : undefined;
  if (aiSdkProvider) {
    const isOllama = aiSdkProvider === "ollama";
    const allowLocalOllama = isOllama && isTrustedSelfHostedRuntime();
    const usesDeploymentKey = keyBelongsToDeployment(
      matchingApiKey,
      matchingApiKeyProvenance,
      entry.requiredEnvVars[0],
    );
    let resolvedEndpoint: ResolvedProviderBaseUrl | undefined;
    if (safeExtra.baseUrl == null && typeof safeExtra.baseURL !== "string") {
      const envVar =
        aiSdkProvider === "ollama"
          ? OLLAMA_BASE_URL_ENV_VAR
          : aiSdkProvider === "openai"
            ? OPENAI_BASE_URL_ENV_VAR
            : undefined;
      if (envVar) {
        // raw-sql-ok: envVar names a provider endpoint secret, never SQL.
        resolvedEndpoint = await resolveProviderBaseUrl(
          envVar,
          usesDeploymentKey,
          matchingApiKeyProvenance,
        );
      }
      if (resolvedEndpoint) safeExtra.baseUrl = resolvedEndpoint.baseUrl;
    }

    if (safeExtra.baseUrl == null && typeof safeExtra.baseURL === "string") {
      safeExtra.baseUrl = safeExtra.baseURL;
    }

    if (typeof safeExtra.baseUrl === "string") {
      const baseUrl = safeExtra.baseUrl;
      const endpointOwner = resolvedEndpoint?.endpointOwner ?? {
        scope: "deployment",
      };
      const validatedBaseUrl =
        resolvedEndpoint?.baseUrl ??
        (await validateProviderBaseUrl(baseUrl, {
          allowLocalOllama,
          isOllama,
        }));
      safeExtra.baseUrl = validatedBaseUrl;
      const allowedPrivateOrigin =
        resolvedEndpoint?.allowedPrivateOrigin ??
        (allowLocalOllama &&
        isLocalNetworkOllamaEndpoint(validatedBaseUrl) &&
        (await isBlockedExtensionUrlWithDns(validatedBaseUrl))
          ? new URL(validatedBaseUrl).origin
          : undefined);
      if (endpointOwner.scope !== "deployment") {
        safeExtra.allowEnvFallback = false;
      }
      if (matchingApiKey !== undefined || matchingApiKeyProvenance) {
        assertCredentialCanReachEndpoint(
          endpointOwner,
          matchingApiKeyProvenance,
          entry.requiredEnvVars[0],
        );
      }
      safeExtra.requestFetch = createProviderEndpointFetch(
        validatedBaseUrl,
        allowedPrivateOrigin ? [allowedPrivateOrigin] : [],
      );
    } else if (isOllama) {
      const allowedPrivateOrigins =
        isTrustedSelfHostedRuntime() &&
        isLocalNetworkOllamaEndpoint(OLLAMA_DEFAULT_BASE_URL)
          ? [new URL(OLLAMA_DEFAULT_BASE_URL).origin]
          : [];
      safeExtra.requestFetch = createProviderEndpointFetch(
        OLLAMA_DEFAULT_BASE_URL,
        allowedPrivateOrigins,
      );
    } else if (
      !usesDeploymentKey &&
      AI_SDK_PROVIDER_DEFAULT_BASE_URLS[aiSdkProvider]
    ) {
      // The deployment's own key keeps the SDK's env endpoint (a self-hosted
      // ANTHROPIC_BASE_URL proxy, which this resolver does not read).
      safeExtra.baseUrl = AI_SDK_PROVIDER_DEFAULT_BASE_URLS[aiSdkProvider];
    }
  }
  if (
    entry.name === "builder" &&
    (credentialIdentity !== undefined || safeExtra.credentials == null)
  ) {
    // Builder authentication is a token plus space id, not the single provider
    // key carried by ResolveEngineConfig. Capture the gateway-lane pair while
    // the verified request identity is available so a later stream or detached
    // run cannot resolve credentials from the wrong ambient context.
    const creds =
      await resolveBuilderGatewayCredentialsDetailed(credentialIdentity);
    assertCredentialStoreReadable(creds);
    if (
      credentialIdentity !== undefined ||
      creds.source !== null ||
      creds.lookupFailed
    ) {
      safeExtra.credentials = {
        privateKey: creds.privateKey,
        publicKey: creds.publicKey,
        userId: creds.userId,
        orgName: creds.orgName,
        lane: creds.lane,
      };
    }
    connectionSource =
      creds.source === "env" ? "env" : creds.source ? "app_secrets" : undefined;
  }
  const config = engineCreateConfig(entry, matchingApiKey, safeExtra);
  const credentialOwner = credentialOwnerForEntry(
    entry,
    matchingApiKey,
    matchingApiKeyProvenance,
    config,
  );
  // A personal run on its org's Builder connection is paid for by that org.
  const builderOrgId =
    entry.name === "builder" && isPersonalRunBuilderLookup(credentialIdentity)
      ? await resolvePersonalRunBuilderOrgId(credentialIdentity)
      : undefined;
  return {
    config,
    credentialOwner,
    credentialOrgId:
      builderOrgId ??
      credentialOrgIdFor(credentialOwner, matchingApiKeyProvenance),
    connectionSource:
      connectionSource ??
      (matchingApiKey === undefined &&
      entry.requiredEnvVars.some((key) =>
        canUseDeployCredentialFallbackForRequest(key),
      )
        ? "env"
        : undefined),
  };
}

export function isStoredEngineUsable(
  stored: unknown,
  entry: AgentEngineEntry,
): boolean {
  if (!isAgentEnginePackageInstalled(entry)) return false;
  if (isAgentEngineSettingConfigured(stored)) return true;
  if (entry.requiredEnvVars.length === 0) return true;
  const sets = envCredentialSetsForEntry(entry);
  if (sets.length === 0) return true;
  return sets.some((set) =>
    set.envVars.every(
      (v) =>
        canUseDeployCredentialFallbackForRequest(v) &&
        !!readDeployCredentialEnv(v),
    ),
  );
}

export async function isStoredEngineUsableForRequest(
  stored: unknown,
  entry: AgentEngineEntry,
  options: { credentialIdentity?: BuilderCredentialLookupIdentity } = {},
): Promise<boolean> {
  if (entry.name === CHATGPT_SUBSCRIPTION_ENGINE_NAME) {
    return chatGPTSubscriptionUsableForRequest(options.credentialIdentity);
  }
  if (!isAgentEnginePackageInstalled(entry)) return false;
  if (isAgentEngineSettingConfigured(stored)) return true;
  if (entry.requiredEnvVars.length === 0) return true;
  if (entry.name === "builder") {
    return canRunBuilderEngine(options.credentialIdentity);
  }
  for (const key of entry.requiredEnvVars) {
    if (!(await resolveUsableProviderSecret(key))) return false;
  }
  return true;
}

export async function isResolvedEngineUsableForRequest(
  engine: AgentEngine,
  options: {
    apiKey?: string;
    apiKeyEnvVar?: string;
    apiKeyEngineBinding?: OwnerSettingEngineBinding;
    apiKeyProvenance?: CredentialProvenance;
    credentialIdentity?: BuilderCredentialLookupIdentity;
  } = {},
): Promise<boolean> {
  if (isAnStudioChatEngine(engine)) return true;
  const entry = _registry.get(engine.name);
  // Custom engines may have their own credential contract outside the core
  // registry metadata, so do not block them speculatively.
  if (!entry) return true;
  if (entry.name === CHATGPT_SUBSCRIPTION_ENGINE_NAME) {
    return chatGPTSubscriptionUsableForRequest(options.credentialIdentity);
  }
  if (!isAgentEnginePackageInstalled(entry)) return false;
  if (entry.requiredEnvVars.length === 0) return true;

  if (entry.name === "builder") {
    return canRunBuilderEngine(options.credentialIdentity);
  }

  if (
    options.apiKey?.trim() &&
    (options.apiKeyEnvVar === undefined ||
      entry.requiredEnvVars.includes(options.apiKeyEnvVar)) &&
    (options.apiKeyEngineBinding === undefined ||
      matchesTaggedOwnerSettingKey(
        entry,
        options.apiKeyEnvVar,
        options.apiKeyEngineBinding,
        options.apiKeyProvenance,
        options.credentialIdentity,
      ))
  ) {
    const key = entry.requiredEnvVars[0];
    if (!key) return true;
    return !(await getProviderCredentialAuthFailure({
      key,
      value: options.apiKey,
    }));
  }

  for (const key of entry.requiredEnvVars) {
    if (!(await resolveUsableProviderSecret(key))) return false;
  }
  return true;
}

export interface ResolveEngineConfig {
  engineOption?:
    | string
    | AgentEngine
    | { name: string; config: Record<string, unknown> };
  apiKey?: string;
  apiKeyEnvVar?: string;
  apiKeyEngineBinding?: OwnerSettingEngineBinding;
  apiKeyProvenance?: CredentialProvenance;
  model?: string;
  appId?: string;
  credentialIdentity?: BuilderCredentialLookupIdentity;
}

export function explicitEngineName(
  engineOption: ResolveEngineConfig["engineOption"],
): string | undefined {
  if (!engineOption) return undefined;
  if (typeof engineOption === "string") return engineOption;
  if (
    typeof engineOption === "object" &&
    !("stream" in engineOption) &&
    typeof engineOption.name === "string"
  ) {
    return engineOption.name;
  }
  return undefined;
}

export async function getConfiguredEngineNameForRequest(
  options: { appId?: string } = {},
): Promise<string | undefined> {
  const appDefault = await getAgentAppModelDefaultForCurrentRequest(
    options.appId,
  ).catch(() => null);
  if (appDefault?.engine) {
    const entry = _registry.get(appDefault.engine);
    if (entry && (await isStoredEngineUsableForRequest(appDefault, entry))) {
      return entry.name;
    }
  }

  let stored: { engine?: unknown; config?: unknown } | null = null;
  try {
    stored = (await readDefaultAgentEngineSetting()) as {
      engine?: unknown;
      config?: unknown;
    } | null;
  } catch {
    return undefined;
  }
  if (typeof stored?.engine !== "string") return undefined;
  const entry = _registry.get(stored.engine);
  if (!entry || !(await isStoredEngineUsableForRequest(stored, entry))) {
    return undefined;
  }
  return entry.name;
}

export async function resolveEngine(
  config: ResolveEngineConfig,
): Promise<AgentEngine> {
  const {
    engineOption,
    apiKey,
    apiKeyEnvVar,
    apiKeyEngineBinding,
    apiKeyProvenance,
    model: _model,
    appId,
    credentialIdentity,
  } = config;

  if (
    engineOption &&
    typeof engineOption === "object" &&
    "stream" in engineOption
  ) {
    if (
      engineOption.name === CHATGPT_SUBSCRIPTION_ENGINE_NAME &&
      !(await chatGPTSubscriptionUsableForRequest(credentialIdentity))
    ) {
      throw new Error(
        "Connect a ChatGPT account with direct model access before using this engine.",
      );
    }
    return engineOption as AgentEngine;
  }

  const anStudio = await resolveAnStudioChatIdentity();
  if (anStudio) return createAnStudioChatEngine(anStudio);

  if (
    engineOption &&
    typeof engineOption === "object" &&
    "name" in engineOption
  ) {
    const { name, config: engineConfig } = engineOption as {
      name: string;
      config: Record<string, unknown>;
    };
    const entry = _registry.get(name);
    if (!entry)
      throw new Error(
        `[agent-engine] Unknown engine: "${name}". Registered: ${[..._registry.keys()].join(", ")}`,
      );
    assertAgentEnginePackageInstalled(entry);
    return await createEngineForEntry(
      entry,
      apiKey,
      engineConfig,
      "explicit",
      apiKeyEnvVar,
      credentialIdentity,
      apiKeyProvenance,
      apiKeyEngineBinding,
    );
  }

  if (typeof engineOption === "string") {
    const entry = _registry.get(engineOption);
    if (!entry)
      throw new Error(
        `[agent-engine] Unknown engine: "${engineOption}". Registered: ${[..._registry.keys()].join(", ")}`,
      );
    assertAgentEnginePackageInstalled(entry);
    return await createEngineForEntry(
      entry,
      apiKey,
      undefined,
      "explicit",
      apiKeyEnvVar,
      credentialIdentity,
      apiKeyProvenance,
      apiKeyEngineBinding,
    );
  }

  const envEngine = getAppConfig().agent.engine;
  if (envEngine) {
    const entry = _registry.get(envEngine);
    if (entry) {
      assertAgentEnginePackageInstalled(entry);
      // Synthetic checks cannot use deploy-wide credentials, but may validate
      // the dedicated user-scoped credential they install for the request.
      const canUseConfiguredEngine =
        getRequestContext()?.isSyntheticTraffic !== true ||
        (await isStoredEngineUsableForRequest({ engine: entry.name }, entry, {
          credentialIdentity,
        }));
      if (canUseConfiguredEngine) {
        return await createEngineForEntry(
          entry,
          apiKey,
          undefined,
          "automatic",
          apiKeyEnvVar,
          credentialIdentity,
          apiKeyProvenance,
          apiKeyEngineBinding,
        );
      }
    }
  }

  const appDefault = await getAgentAppModelDefaultForCurrentRequest(appId);
  if (appDefault?.engine) {
    const entry = _registry.get(appDefault.engine);
    if (
      entry &&
      (await isStoredEngineUsableForRequest(appDefault, entry, {
        credentialIdentity,
      }))
    ) {
      return await createEngineForEntry(
        entry,
        apiKey,
        undefined,
        "automatic",
        apiKeyEnvVar,
        credentialIdentity,
        apiKeyProvenance,
        apiKeyEngineBinding,
      );
    }
  }

  let stored: { engine?: unknown; config?: unknown } | null = null;
  try {
    stored = (await readDefaultAgentEngineSetting()) as typeof stored;
  } catch {
    // Settings not available — fall through
  }

  const detectedFromUser =
    await detectEngineFromUserSecrets(credentialIdentity);

  const storedRaw = stored as { engine?: unknown; config?: unknown } | null;
  const storedEngine = storedRaw?.engine;
  const storedConfig = storedRaw?.config;
  if (storedRaw && typeof storedEngine === "string") {
    const entry = _registry.get(storedEngine);
    if (
      entry &&
      ((apiKey?.trim() &&
        apiKeyEnvVar &&
        matchesTaggedOwnerSettingKey(
          entry,
          apiKeyEnvVar,
          apiKeyEngineBinding,
          apiKeyProvenance,
          credentialIdentity,
        ) &&
        isAgentEnginePackageInstalled(entry) &&
        !(await getProviderCredentialAuthFailure({
          key: apiKeyEnvVar,
          value: apiKey,
        }))) ||
        (await isStoredEngineUsableForRequest(storedRaw, entry, {
          ...(credentialIdentity ? { credentialIdentity } : {}),
        })))
    ) {
      return await createEngineForEntry(
        entry,
        apiKey,
        stripInlineApiKeyConfig(
          storedConfig as Record<string, unknown> | undefined,
        ),
        "automatic",
        apiKeyEnvVar,
        credentialIdentity,
        apiKeyProvenance,
        apiKeyEngineBinding,
      );
    }
  }

  if (detectedFromUser) {
    return await createEngineForEntry(
      detectedFromUser,
      apiKey,
      undefined,
      "automatic",
      apiKeyEnvVar,
      credentialIdentity,
      apiKeyProvenance,
      apiKeyEngineBinding,
    );
  }

  const detected = await detectEngineFromEnvForRequest();
  if (detected) {
    return await createEngineForEntry(
      detected,
      apiKey,
      undefined,
      "automatic",
      apiKeyEnvVar,
      credentialIdentity,
      apiKeyProvenance,
      apiKeyEngineBinding,
    );
  }

  const fallback =
    (!apiKey && (await getChatGPTSubscriptionFallback(credentialIdentity))) ||
    _registry.get("anthropic");
  if (!fallback) {
    throw new Error(
      "[agent-engine] Default Anthropic engine is not registered. Did builtin.ts fail to load?",
    );
  }
  return await createEngineForEntry(
    fallback,
    apiKey,
    undefined,
    "automatic",
    apiKeyEnvVar,
    credentialIdentity,
    apiKeyProvenance,
    apiKeyEngineBinding,
  );
}

export async function getStoredModelForEngine(
  engine: AgentEngine | string,
  options: { appId?: string } = {},
): Promise<string | undefined> {
  const engineName = typeof engine === "string" ? engine : engine.name;
  try {
    const appDefault = await getAgentAppModelDefaultForCurrentRequest(
      options.appId,
    );
    if (
      appDefault?.engine === engineName &&
      typeof appDefault.model === "string" &&
      appDefault.model.length > 0
    ) {
      return appDefault.model;
    }
  } catch {
    // Settings/request context may not be available — fall through.
  }

  try {
    const stored = await readDefaultAgentEngineSetting();
    if (
      stored &&
      typeof stored.engine === "string" &&
      stored.engine === engineName &&
      typeof stored.model === "string" &&
      stored.model.length > 0
    ) {
      return stored.model;
    }
  } catch {
    // Settings store not ready (fresh install, migration pending) — skip.
  }
  return undefined;
}
