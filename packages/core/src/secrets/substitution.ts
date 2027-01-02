/**
 * Server-side key substitution for automation tools.
 *
 * Resolves `${keys.NAME}` references in user-supplied strings (URLs, headers,
 * bodies, etc.) by looking up the named secret at tool-dispatch time. The
 * raw secret value NEVER enters the model's context — substitution happens
 * after the agent emits its tool call and before the request is dispatched.
 *
 * SECURITY — workspace-scope fallback (audit 05 H2):
 *
 * The user→workspace fallback is OPT-IN via the
 * `AGENT_NATIVE_KEYS_WORKSPACE_FALLBACK=1` env flag. Default OFF.
 *
 * When a user (any org member) writes a workspace-scoped `OPENAI_API_KEY`,
 * a default-on fallback would let every other org member's tools that
 * reference `${keys.OPENAI_API_KEY}` start using the malicious key
 * (key-skimming, mirror requests, billing hijack). The previous
 * fix-wave gated workspace-scope WRITES behind an org-admin check; this
 * file is the read-side defense-in-depth.
 *
 * When the env flag is unset, `resolveKeyReferences("user", scopeId)`
 * queries ONLY user-scope rows. Tools/automations that need shared
 * defaults must explicitly look up via `scope: "workspace"`. Most
 * installs benefit from the stricter default — opt in only after the
 * org-admin write-gate is verified to be active.
 */

import { resolveCredentialForScope } from "../credentials/index.js";
import { orderCredentialScopes } from "../server/credential-read-order.js";
import { isLoopbackHost } from "../server/origin-allowlist.js";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "../server/request-context.js";
import { GEMINI_API_KEY, LEGACY_GEMINI_API_KEY } from "./key-aliases.js";
import { KEY_REFERENCE_PATTERN } from "./key-reference.js";
import { getRequiredSecret, type SecretScope } from "./register.js";
import { readAppSecret, readAppSecretMeta } from "./storage.js";

const KEY_REFERENCE_REGEX = new RegExp(KEY_REFERENCE_PATTERN, "g");

function isWorkspaceFallbackEnabled(): boolean {
  const v = process.env.AGENT_NATIVE_KEYS_WORKSPACE_FALLBACK;
  if (!v) return false;
  const normalized = v.trim().toLowerCase();
  return (
    normalized === "1" ||
    normalized === "true" ||
    normalized === "yes" ||
    normalized === "on"
  );
}

export interface ResolveKeyReferencesResult {
  resolved: string;
  usedKeys: string[];
  secretValues: string[];
  resolvedKeys?: ResolvedKeyReference[];
}

export interface ResolvedKeyReference {
  name: string;
  scope: SecretScope;
  scopeId: string;
}

export async function resolveKeyReferences(
  text: string,
  scope: SecretScope,
  scopeId: string,
): Promise<ResolveKeyReferencesResult> {
  const usedKeys: string[] = [];
  const matches = Array.from(text.matchAll(KEY_REFERENCE_REGEX));
  if (matches.length === 0) {
    return { resolved: text, usedKeys, secretValues: [] };
  }

  const resolutions = new Map<string, string>();
  const secretValues: string[] = [];
  const workspaceFallbackEnabled = isWorkspaceFallbackEnabled();
  for (const match of matches) {
    const name = match[1];
    if (resolutions.has(name)) continue;

    let result = await readAppSecret({ key: name, scope, scopeId });
    if (!result && scope === "user" && workspaceFallbackEnabled) {
      result = await readAppSecret({
        key: name,
        scope: "workspace",
        scopeId: getWorkspaceScopeId(scopeId),
      });
    }
    if (!result) {
      throw new Error(
        `Referenced key "${name}" is not defined for scope "${scope}". Create it in the Dispatch Vault, app Settings, or via the secrets API before using this automation.`,
      );
    }
    resolutions.set(name, result.value);
    usedKeys.push(name);
    if (result.value) secretValues.push(result.value);
  }

  const resolved = text.replace(KEY_REFERENCE_REGEX, (_, name: string) => {
    const value = resolutions.get(name);
    if (value === undefined) {
      throw new Error(`Referenced key "${name}" was not resolved`);
    }
    return value;
  });

  return { resolved, usedKeys, secretValues };
}

export async function resolveKeyReferencesWithRequestScopes(
  text: string,
  userScopeId: string,
): Promise<ResolveKeyReferencesResult> {
  const usedKeys: string[] = [];
  const matches = Array.from(text.matchAll(KEY_REFERENCE_REGEX));
  if (matches.length === 0) {
    return { resolved: text, usedKeys, secretValues: [], resolvedKeys: [] };
  }

  const resolutions = new Map<string, string>();
  const resolvedKeys: ResolvedKeyReference[] = [];
  const secretValues: string[] = [];
  for (const match of matches) {
    const name = match[1];
    if (resolutions.has(name)) continue;

    const result = await readRequestScopedSecret(name, userScopeId);
    if (!result) {
      throw new Error(
        `Referenced key "${name}" is not defined for this user or active workspace. Create it in the Dispatch Vault or app Settings before using this extension.`,
      );
    }
    resolutions.set(name, result.value);
    usedKeys.push(name);
    resolvedKeys.push(result.ref);
    if (result.value) secretValues.push(result.value);
  }

  const resolved = text.replace(KEY_REFERENCE_REGEX, (_, name: string) => {
    const value = resolutions.get(name);
    if (value === undefined) {
      throw new Error(`Referenced key "${name}" was not resolved`);
    }
    return value;
  });

  return { resolved, usedKeys, secretValues, resolvedKeys };
}

async function readRequestScopedSecret(
  name: string,
  userScopeId: string,
): Promise<{ value: string; ref: ResolvedKeyReference } | null> {
  const candidates = await orderCredentialScopes(
    requestSecretCandidates(userScopeId),
    name,
    getRequestOrgId(),
    userScopeId,
  );
  for (const ref of candidates) {
    const result = await readAppSecret({ key: name, ...ref });
    if (result) return { value: result.value, ref: { name, ...ref } };
  }
  const legacyCredential = await readLegacyCredential(name, userScopeId);
  if (legacyCredential) return legacyCredential;
  return null;
}

async function readLegacyCredential(
  name: string,
  userScopeId: string,
): Promise<{ value: string; ref: ResolvedKeyReference } | null> {
  const orgId = getRequestOrgId();
  const candidates = await orderCredentialScopes(
    [
      { scope: "user" as const, scopeId: userScopeId },
      ...(orgId ? [{ scope: "org" as const, scopeId: orgId }] : []),
    ],
    name,
    orgId,
    userScopeId,
  );
  for (const ref of candidates) {
    const value = await resolveCredentialForScope(name, {
      userEmail: userScopeId,
      orgId,
      scope: ref.scope,
    });
    if (value) return { value, ref: { name, ...ref } };
  }
  return null;
}

function requestSecretCandidates(
  userScopeId: string,
): Array<{ scope: SecretScope; scopeId: string }> {
  const orgId = getRequestOrgId();
  if (orgId) {
    return [
      { scope: "user", scopeId: userScopeId },
      { scope: "org", scopeId: orgId },
      { scope: "workspace", scopeId: orgId },
    ];
  }

  const email = getRequestUserEmail() || userScopeId;
  return [
    { scope: "user", scopeId: userScopeId },
    { scope: "workspace", scopeId: `solo:${email}` },
  ];
}

const DEFAULT_PROVIDER_ORIGINS: Partial<Record<string, readonly string[]>> = {
  OPENAI_API_KEY: ["https://api.openai.com"],
  ANTHROPIC_API_KEY: ["https://api.anthropic.com"],
  GITHUB_TOKEN: ["https://api.github.com"],
  FIGMA_ACCESS_TOKEN: ["https://api.figma.com"],
  JEV_API_KEY: ["https://api.typesafe.ai"],
  OPENROUTER_API_KEY: ["https://openrouter.ai"],
  [GEMINI_API_KEY]: ["https://generativelanguage.googleapis.com"],
  [LEGACY_GEMINI_API_KEY]: ["https://generativelanguage.googleapis.com"],
  GROQ_API_KEY: ["https://api.groq.com"],
  MISTRAL_API_KEY: ["https://api.mistral.ai"],
  COHERE_API_KEY: ["https://api.cohere.com"],
  BRAVE_SEARCH_API_KEY: ["https://api.search.brave.com"],
  TAVILY_API_KEY: ["https://api.tavily.com"],
  EXA_API_KEY: ["https://api.exa.ai"],
  FIRECRAWL_API_KEY: ["https://api.firecrawl.dev"],
  KEENABLE_API_KEY: ["https://api.keenable.ai"],
  STRIPE_SECRET_KEY: ["https://api.stripe.com"],
  SLACK_BOT_TOKEN: ["https://slack.com"],
  NOTION_API_KEY: ["https://api.notion.com"],
  BUILDER_PUBLIC_KEY: ["https://cdn.builder.io"],
  HUBSPOT_PRIVATE_APP_TOKEN: ["https://api.hubapi.com"],
  HUBSPOT_ACCESS_TOKEN: ["https://api.hubapi.com"],
  CLAY_PUBLIC_API_KEY: ["https://api.clay.com"],
  GONG_ACCESS_KEY: ["https://api.gong.io"],
  GONG_ACCESS_SECRET: ["https://api.gong.io"],
  SENTRY_AUTH_TOKEN: ["https://sentry.io"],
  TWITTER_BEARER_TOKEN: ["https://api.twitterapi.io"],
};

export function registeredUrlAllowlist(name: string): string[] | null {
  const configured = getRequiredSecret(name)?.urlAllowlist;
  const origins =
    configured ??
    (Object.hasOwn(DEFAULT_PROVIDER_ORIGINS, name)
      ? DEFAULT_PROVIDER_ORIGINS[name]
      : undefined);
  return origins ? [...origins] : null;
}

export function validateUrlAllowlist(
  url: string,
  allowlist: readonly string[] | null,
): boolean {
  if (!allowlist || allowlist.length === 0) return false;
  let origin: string;
  try {
    const target = new URL(url);
    if (!usesSecureSecretTransport(target)) return false;
    origin = target.origin;
  } catch {
    return false;
  }
  let matched = false;
  for (const entry of allowlist) {
    try {
      const policyUrl = new URL(entry);
      if (
        !usesSecureSecretTransport(policyUrl) ||
        policyUrl.username ||
        policyUrl.password
      ) {
        return false;
      }
      matched ||= policyUrl.origin === origin;
    } catch {
      return false;
    }
  }
  return matched;
}

function usesSecureSecretTransport(url: URL): boolean {
  return (
    url.protocol === "https:" ||
    (url.protocol === "http:" && isLoopbackHost(url.host))
  );
}

function effectiveUrlAllowlist(
  name: string,
  stored: string[] | null | undefined,
): string[] | null {
  const registered = registeredUrlAllowlist(name);
  if (!registered) return stored ?? null;
  if (!stored) return registered;
  return stored.filter((origin) => validateUrlAllowlist(origin, registered));
}

/**
 * Convenience helper: look up a key's allowlist by name+scope. Returns null
 * when the key doesn't exist or has no allowlist configured.
 *
 * SECURITY: workspace fallback obeys the same opt-in flag as
 * `resolveKeyReferences` so the allowlist check stays consistent with the
 * resolved secret. If a future caller queries the allowlist for a key the
 * resolver wouldn't return, we'd risk allowing requests that the resolver
 * would refuse — keep them aligned.
 */
export async function getKeyAllowlist(
  name: string,
  scope: SecretScope,
  scopeId: string,
): Promise<string[] | null> {
  let meta = await readAppSecretMeta({ key: name, scope, scopeId });
  if (!meta && scope === "user" && isWorkspaceFallbackEnabled()) {
    meta = await readAppSecretMeta({
      key: name,
      scope: "workspace",
      scopeId: getWorkspaceScopeId(scopeId),
    });
  }
  return effectiveUrlAllowlist(name, meta?.urlAllowlist);
}

export async function getResolvedKeyAllowlist(
  ref: ResolvedKeyReference,
): Promise<string[] | null> {
  const meta = await readAppSecretMeta({
    key: ref.name,
    scope: ref.scope,
    scopeId: ref.scopeId,
  });
  return effectiveUrlAllowlist(ref.name, meta?.urlAllowlist);
}

/**
 * What a key's address settings say about sending it to `url`. "refused"
 * means a person chose addresses for this key and `url` isn't one of them.
 * "unlisted" means `url` is outside the key's known provider and no choice
 * rules it out, so the caller needs its own approval to send it there.
 */
export async function keyAddressPolicy(
  ref: ResolvedKeyReference,
  url: string,
): Promise<"allowed" | "refused" | "unlisted"> {
  const meta = await readAppSecretMeta({
    key: ref.name,
    scope: ref.scope,
    scopeId: ref.scopeId,
  });
  const stored = meta?.urlAllowlist;
  if (validateUrlAllowlist(url, effectiveUrlAllowlist(ref.name, stored))) {
    return "allowed";
  }
  return stored?.length && !validateUrlAllowlist(url, stored)
    ? "refused"
    : "unlisted";
}

function getWorkspaceScopeId(userScopeId: string): string {
  const orgId = getRequestOrgId();
  if (orgId) return orgId;
  const email = getRequestUserEmail() || userScopeId;
  return `solo:${email}`;
}
