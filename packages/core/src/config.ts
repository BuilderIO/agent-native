import { isThemeFamily, type ThemeFamily } from "./appearance/theme-family.js";
import { normalizeApiBaseUrl } from "./shared/api-base-url.js";
import { normalizeFrameworkRoutePrefix } from "./shared/framework-route-prefix.js";

export const AGENT_NATIVE_CONFIG_VERSION = 1 as const;

export type AgentNativeFirstRunOnboardingMode =
  | "off"
  | "app"
  | "connect"
  | "connect-and-integrations";

export type AgentNativeFirstRunOnboardingSetting =
  | AgentNativeFirstRunOnboardingMode
  | (Partial<Record<string, AgentNativeFirstRunOnboardingMode>> & {
      default?: AgentNativeFirstRunOnboardingMode;
    });

export interface AgentNativeOnboardingConfig {
  /** "app" uses the AppProviders.firstRunOnboarding surface with the same eligibility gate. */
  firstRun?: AgentNativeFirstRunOnboardingSetting;
}

export interface AgentNativeRuntimeAuthConfig {
  enabled?: boolean;
}

export interface AgentNativeRuntimeDatabaseConfig {
  required?: boolean;
}

export interface AgentNativeRuntimeEnvironmentConfig {
  required?: string[];
}

export interface AgentNativeRuntimeConfig {
  auth?: AgentNativeRuntimeAuthConfig;
  database?: AgentNativeRuntimeDatabaseConfig;
  environment?: AgentNativeRuntimeEnvironmentConfig;
  frameworkRoutePrefix?: string;
  /**
   * Absolute URL of the app's server when the browser loads the UI from a
   * different origin. Framework and `/api` requests go here with credentials.
   */
  apiBaseUrl?: string;
}

export type AgentNativeDeploymentEnvironment =
  | "local"
  | "beta"
  | "production"
  | "preview";

export interface AgentNativeDeploymentConfig {
  environment?: AgentNativeDeploymentEnvironment;
  badgeText?: string;
  workspace?: AgentNativeWorkspaceDeploymentConfig;
}

export type AgentNativeWorkspaceAuthMode = "shared" | "isolated";
export type AgentNativeWorkspaceRootPage = "redirect" | "directory";

export interface AgentNativeWorkspaceDeploymentConfig {
  appsDirectory?: string;
  appInclude?: string[];
  authMode?: AgentNativeWorkspaceAuthMode;
  rootPage?: AgentNativeWorkspaceRootPage;
}

export interface AgentNativeDiagnosticsConfig {
  failOnBuild?: boolean | "hosted";
}

export interface AgentNativeInstructionsConfig {
  runtime?: string;
  development?: string;
}

export interface AgentNativeTranslationsConfig {
  locales?: string[];
}

export interface AgentNativeChangelogConfig {
  enabled?: boolean;
}

export type AgentNativeCommercialSurfaces = "show" | "hide";

export interface AgentNativeBillingConfig {
  /**
   * `"hide"` removes credit units and amounts, plan upgrades, free-credit
   * offers, and referral rewards from the shipped UI; spend in dollars and
   * token counts still show. Defaults to `"show"`.
   */
  commercialSurfaces?: AgentNativeCommercialSurfaces;
}

export type AgentNativeHarnessRuntime =
  | "claude-code"
  | "codex"
  | "pi"
  | "opencode";

export interface AgentNativeHarnessConfig {
  runtimes?: AgentNativeHarnessRuntime[];
}

export type AgentNativeHarnessSetting = boolean | AgentNativeHarnessConfig;

export interface AgentNativeThemeFamilyConfig {
  families: ThemeFamily[];
  defaultFamily?: ThemeFamily;
  accountDefaultsByEmailDomain?: Record<string, ThemeFamily>;
}

export interface AgentNativeConfig {
  version?: typeof AGENT_NATIVE_CONFIG_VERSION;
  onboarding?: AgentNativeOnboardingConfig;
  runtime?: AgentNativeRuntimeConfig;
  deployment?: AgentNativeDeploymentConfig;
  badgeText?: string;
  diagnostics?: AgentNativeDiagnosticsConfig;
  instructions?: AgentNativeInstructionsConfig;
  translations?: AgentNativeTranslationsConfig;
  changelog?: AgentNativeChangelogConfig;
  billing?: AgentNativeBillingConfig;
  harness?: AgentNativeHarnessSetting;
  themeFamily?: AgentNativeThemeFamilyConfig;
  /**
   * Query params the app uses for its own state, such as `thread` for a Slack
   * thread. A legacy `?thread=` or `?threadId=` chat link is not read from a
   * param listed here.
   */
  appQueryParams?: string[];
}

type AgentNativeConfigEnvOverride = Omit<AgentNativeConfig, "themeFamily"> & {
  themeFamily?: Partial<AgentNativeThemeFamilyConfig>;
};

export interface AgentNativeConfigContext {
  command: "serve" | "build";
  mode: string;
  isDev: boolean;
  isBuild: boolean;
}

export type AgentNativeConfigFactory = (
  context: AgentNativeConfigContext,
) => AgentNativeConfig;

export type AgentNativeConfigInput =
  | AgentNativeConfig
  | AgentNativeConfigFactory;

export function defineAgentNativeConfig(
  config: AgentNativeConfigInput,
): AgentNativeConfigInput {
  return config;
}

export const AGENT_NATIVE_CONFIG_ENV_PREFIX = "AGENT_NATIVE_CONFIG" as const;

type AgentNativeConfigEnvKind =
  | "array"
  | "boolean"
  | "deployment-environment"
  | "number"
  | "object"
  | "string"
  | "union";

interface AgentNativeConfigEnvNode {
  path: readonly string[];
  kind: AgentNativeConfigEnvKind;
  aliases?: readonly string[];
  dynamicObjectKeys?: boolean;
}

const AGENT_NATIVE_CONFIG_ENV_NODES: readonly AgentNativeConfigEnvNode[] = [
  { path: [], kind: "object" },
  { path: ["version"], kind: "number" },
  { path: ["onboarding"], kind: "object" },
  {
    path: ["onboarding", "firstRun"],
    kind: "union",
    dynamicObjectKeys: true,
  },
  { path: ["runtime"], kind: "object" },
  { path: ["runtime", "auth"], kind: "object" },
  { path: ["runtime", "auth", "enabled"], kind: "boolean" },
  { path: ["runtime", "database"], kind: "object" },
  { path: ["runtime", "database", "required"], kind: "boolean" },
  { path: ["runtime", "environment"], kind: "object" },
  {
    path: ["runtime", "environment", "required"],
    kind: "array",
  },
  { path: ["runtime", "frameworkRoutePrefix"], kind: "string" },
  { path: ["runtime", "apiBaseUrl"], kind: "string" },
  { path: ["deployment"], kind: "object" },
  {
    path: ["deployment", "environment"],
    kind: "deployment-environment",
  },
  { path: ["deployment", "workspace"], kind: "object" },
  { path: ["deployment", "workspace", "appsDirectory"], kind: "string" },
  { path: ["deployment", "workspace", "authMode"], kind: "string" },
  { path: ["deployment", "workspace", "rootPage"], kind: "string" },
  { path: ["diagnostics"], kind: "object" },
  { path: ["diagnostics", "failOnBuild"], kind: "union" },
  { path: ["instructions"], kind: "object" },
  { path: ["instructions", "runtime"], kind: "string" },
  { path: ["instructions", "development"], kind: "string" },
  { path: ["translations"], kind: "object" },
  { path: ["translations", "locales"], kind: "array" },
  { path: ["changelog"], kind: "object" },
  { path: ["changelog", "enabled"], kind: "boolean" },
  { path: ["billing"], kind: "object" },
  { path: ["billing", "commercialSurfaces"], kind: "string" },
  { path: ["harness"], kind: "union" },
  { path: ["harness", "runtimes"], kind: "array" },
  { path: ["themeFamily"], kind: "object" },
  { path: ["themeFamily", "families"], kind: "array" },
  { path: ["themeFamily", "defaultFamily"], kind: "string" },
  { path: ["themeFamily", "accountDefaultsByEmailDomain"], kind: "object" },
  { path: ["appQueryParams"], kind: "array" },
];

function agentNativeConfigEnvSegment(segment: string): string {
  return segment
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .toUpperCase();
}

export function agentNativeConfigEnvName(path: readonly string[]): string {
  if (path.length === 0) return AGENT_NATIVE_CONFIG_ENV_PREFIX;
  return `${AGENT_NATIVE_CONFIG_ENV_PREFIX}_${path
    .map(agentNativeConfigEnvSegment)
    .join("_")}`;
}

function agentNativeConfigEnvKeys(node: AgentNativeConfigEnvNode): string[] {
  return [agentNativeConfigEnvName(node.path), ...(node.aliases ?? [])];
}

function isAgentNativeConfigEnvKey(key: string): boolean {
  return (
    key === AGENT_NATIVE_CONFIG_ENV_PREFIX ||
    key.startsWith(`${AGENT_NATIVE_CONFIG_ENV_PREFIX}_`)
  );
}

function normalizeThemeFamilyConfig(
  value: unknown,
  source: string,
): AgentNativeThemeFamilyConfig;
function normalizeThemeFamilyConfig(
  value: unknown,
  source: string,
  allowPartialFamilies: true,
): Partial<AgentNativeThemeFamilyConfig>;
function normalizeThemeFamilyConfig(
  value: unknown,
  source: string,
  allowPartialFamilies = false,
): AgentNativeThemeFamilyConfig | Partial<AgentNativeThemeFamilyConfig> {
  if (!isRecord(value)) {
    throw new Error(`${source} must be an object`);
  }
  if (value.families === undefined && !allowPartialFamilies) {
    throw new Error(`${source}.families must be a non-empty array`);
  }
  if (
    value.families !== undefined &&
    (!Array.isArray(value.families) || value.families.length === 0)
  ) {
    throw new Error(`${source}.families must be a non-empty array`);
  }

  const families: ThemeFamily[] = [];
  for (const family of (value.families ?? []) as unknown[]) {
    if (!isThemeFamily(family)) {
      throw new Error(
        `${source}.families contains an unsupported theme family`,
      );
    }
    if (!families.includes(family)) families.push(family);
  }

  const defaultFamily = value.defaultFamily;
  if (defaultFamily !== undefined && !isThemeFamily(defaultFamily)) {
    throw new Error(
      `${source}.defaultFamily must be a registered theme family`,
    );
  }
  if (
    defaultFamily !== undefined &&
    families.length > 0 &&
    !families.includes(defaultFamily)
  ) {
    throw new Error(`${source}.defaultFamily must be included in families`);
  }

  let accountDefaultsByEmailDomain: Record<string, ThemeFamily> | undefined;
  if (value.accountDefaultsByEmailDomain !== undefined) {
    if (!isRecord(value.accountDefaultsByEmailDomain)) {
      throw new Error(
        `${source}.accountDefaultsByEmailDomain must be an object`,
      );
    }
    accountDefaultsByEmailDomain = {};
    for (const [rawDomain, family] of Object.entries(
      value.accountDefaultsByEmailDomain,
    )) {
      const domain = rawDomain.trim().toLowerCase();
      if (!domain || domain.includes("@")) {
        throw new Error(
          `${source}.accountDefaultsByEmailDomain keys must be email domains`,
        );
      }
      if (!isThemeFamily(family)) {
        throw new Error(
          `${source}.accountDefaultsByEmailDomain values must be registered theme families`,
        );
      }
      if (families.length > 0 && !families.includes(family)) {
        throw new Error(
          `${source}.accountDefaultsByEmailDomain values must be included in families`,
        );
      }
      accountDefaultsByEmailDomain[domain] = family;
    }
  }

  return {
    ...(value.families === undefined ? {} : { families }),
    ...(defaultFamily === undefined ? {} : { defaultFamily }),
    ...(accountDefaultsByEmailDomain === undefined
      ? {}
      : { accountDefaultsByEmailDomain }),
  };
}

function parseAgentNativeConfigJson(raw: string, key: string): unknown {
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new Error(
      `${key} must contain valid JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

function parseAgentNativeConfigEnvValue(
  raw: string,
  key: string,
  kind: AgentNativeConfigEnvKind,
): unknown {
  const value = raw.trim();
  switch (kind) {
    case "object": {
      const parsed = parseAgentNativeConfigJson(value, key);
      if (!isRecord(parsed)) {
        throw new Error(`${key} must contain a JSON object`);
      }
      return parsed;
    }
    case "array": {
      const parsed = parseAgentNativeConfigJson(value, key);
      if (!Array.isArray(parsed)) {
        throw new Error(`${key} must contain a JSON array`);
      }
      return parsed;
    }
    case "boolean": {
      const normalized = value.toLowerCase();
      if (["1", "true", "yes", "on"].includes(normalized)) return true;
      if (["0", "false", "no", "off"].includes(normalized)) return false;
      throw new Error(`${key} must be a boolean`);
    }
    case "number": {
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) throw new Error(`${key} must be a number`);
      return parsed;
    }
    case "deployment-environment":
      return value.toLowerCase();
    case "string": {
      if (value.startsWith('"')) {
        const parsed = parseAgentNativeConfigJson(value, key);
        if (typeof parsed !== "string") {
          throw new Error(`${key} must contain a string`);
        }
        return parsed;
      }
      return value;
    }
    case "union": {
      if (value.startsWith("{") || value.startsWith("[")) {
        return parseAgentNativeConfigJson(value, key);
      }
      const normalized = value.toLowerCase();
      if (["1", "true", "yes", "on"].includes(normalized)) return true;
      if (["0", "false", "no", "off"].includes(normalized)) return false;
      if (value.startsWith('"')) {
        const parsed = parseAgentNativeConfigJson(value, key);
        if (typeof parsed !== "string") {
          throw new Error(`${key} must contain a string or JSON object`);
        }
        return parsed;
      }
      return value;
    }
  }
}

function agentNativeConfigEnvNodeForPath(
  path: readonly string[],
): AgentNativeConfigEnvNode | undefined {
  return AGENT_NATIVE_CONFIG_ENV_NODES.find(
    (node) =>
      node.path.length === path.length &&
      node.path.every((segment, index) => segment === path[index]),
  );
}

function agentNativeConfigEnvChildren(
  path: readonly string[],
): AgentNativeConfigEnvNode[] {
  return AGENT_NATIVE_CONFIG_ENV_NODES.filter(
    (node) =>
      node.path.length === path.length + 1 &&
      path.every((segment, index) => node.path[index] === segment),
  );
}

function validateAgentNativeConfigEnvFragment(
  value: unknown,
  path: readonly string[],
  key: string,
): void {
  const node = agentNativeConfigEnvNodeForPath(path);
  if (!node) return;

  if (node.kind === "object") {
    if (!isRecord(value)) {
      throw new Error(`${key} must contain a JSON object`);
    }
  } else if (node.kind !== "union" || !isRecord(value)) {
    return;
  }

  if (node.dynamicObjectKeys) return;

  const children = new Map(
    agentNativeConfigEnvChildren(path).map((child) => [
      child.path[child.path.length - 1],
      child,
    ]),
  );
  for (const [childKey, childValue] of Object.entries(value)) {
    const child = children.get(childKey);
    if (!child) {
      const childPath = [...path, childKey].join(".");
      throw new Error(
        `${key} contains unsupported Agent-Native config path ${childPath}`,
      );
    }
    validateAgentNativeConfigEnvFragment(childValue, child.path, key);
  }
}

function mergeAgentNativeConfigEnvFragments(
  base: Record<string, unknown>,
  override: Record<string, unknown>,
): Record<string, unknown> {
  const result = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const existing = result[key];
    result[key] =
      isRecord(existing) && isRecord(value)
        ? mergeAgentNativeConfigEnvFragments(existing, value)
        : value;
  }
  return result;
}

function assignAgentNativeConfigEnvFragment(
  target: Record<string, unknown>,
  path: readonly string[],
  value: unknown,
  key: string,
): void {
  if (path.length === 0) {
    if (!isRecord(value)) {
      throw new Error(`${key} must contain a JSON object`);
    }
    Object.assign(target, mergeAgentNativeConfigEnvFragments(target, value));
    return;
  }

  let node = target;
  for (const segment of path.slice(0, -1)) {
    const existing = node[segment];
    if (existing === undefined) {
      node[segment] = {};
    } else if (!isRecord(existing)) {
      node[segment] = {};
    }
    node = node[segment] as Record<string, unknown>;
  }

  const leaf = path[path.length - 1];
  const existing = node[leaf];
  node[leaf] =
    isRecord(existing) && isRecord(value)
      ? mergeAgentNativeConfigEnvFragments(existing, value)
      : value;
}

export function readAgentNativeConfigEnv(
  env: Record<string, string | undefined>,
): AgentNativeConfigEnvOverride {
  const known = new Map<string, AgentNativeConfigEnvNode>();
  for (const node of AGENT_NATIVE_CONFIG_ENV_NODES) {
    for (const key of agentNativeConfigEnvKeys(node)) {
      const previous = known.get(key);
      if (previous && previous.path.join(".") !== node.path.join(".")) {
        throw new Error(`Duplicate Agent-Native config environment key ${key}`);
      }
      known.set(key, node);
    }
  }

  for (const key of Object.keys(env)) {
    if (isAgentNativeConfigEnvKey(key) && !known.has(key)) {
      throw new Error(
        `${key} is not a supported Agent-Native config path. Use agent-native.config.ts or a documented config env alias.`,
      );
    }
  }

  const layer: Record<string, unknown> = {};
  const nodes = [...AGENT_NATIVE_CONFIG_ENV_NODES].sort(
    (left, right) => left.path.length - right.path.length,
  );
  for (const node of nodes) {
    for (const key of agentNativeConfigEnvKeys(node)) {
      const raw = env[key];
      if (raw === undefined || raw.trim() === "") continue;
      const value = parseAgentNativeConfigEnvValue(raw, key, node.kind);
      validateAgentNativeConfigEnvFragment(value, node.path, key);
      assignAgentNativeConfigEnvFragment(layer, node.path, value, key);
      break;
    }
  }

  const themeFamilyValue = layer.themeFamily;
  if (themeFamilyValue === undefined) {
    return normalizeAgentNativeConfig(layer, "Agent-Native config environment");
  }

  const configWithoutThemeFamily = { ...layer };
  delete configWithoutThemeFamily.themeFamily;
  return {
    ...normalizeAgentNativeConfig(
      configWithoutThemeFamily,
      "Agent-Native config environment",
    ),
    themeFamily: normalizeThemeFamilyConfig(
      themeFamilyValue,
      "Agent-Native config environment.themeFamily",
      true,
    ),
  };
}

export function normalizeAgentNativeConfig(
  input: unknown,
  source = "agent-native config",
): AgentNativeConfig {
  if (!isRecord(input)) {
    throw new Error(`${source} must export an object`);
  }

  if (
    input.version !== undefined &&
    input.version !== AGENT_NATIVE_CONFIG_VERSION
  ) {
    throw new Error(
      `${source}.version must be ${AGENT_NATIVE_CONFIG_VERSION} when provided`,
    );
  }

  const onboardingValue = input.onboarding;
  const runtimeValue = input.runtime;
  const deploymentValue = input.deployment;
  const badgeTextValue = input.badgeText;
  const diagnosticsValue = input.diagnostics;
  const instructionsValue = input.instructions;
  const translationsValue = input.translations;
  const changelogValue = input.changelog;
  const billingValue = input.billing;
  const harnessValue = input.harness;
  const themeFamilyValue = input.themeFamily;
  const appQueryParamsValue = input.appQueryParams;

  const normalized: AgentNativeConfig = {
    ...(input.version === undefined
      ? {}
      : { version: AGENT_NATIVE_CONFIG_VERSION }),
  };

  if (badgeTextValue !== undefined) {
    if (typeof badgeTextValue !== "string") {
      throw new Error(`${source}.badgeText must be a string`);
    }
    normalized.badgeText = badgeTextValue;
  }

  if (onboardingValue !== undefined) {
    if (!isRecord(onboardingValue)) {
      throw new Error(`${source}.onboarding must be an object`);
    }
    const firstRun = normalizeFirstRunSetting(
      onboardingValue.firstRun,
      `${source}.onboarding.firstRun`,
    );
    normalized.onboarding = firstRun === undefined ? {} : { firstRun };
  }

  if (runtimeValue !== undefined) {
    normalized.runtime = normalizeRuntimeConfig(
      runtimeValue,
      `${source}.runtime`,
    );
  }

  if (deploymentValue !== undefined) {
    normalized.deployment = normalizeDeploymentConfig(
      deploymentValue,
      `${source}.deployment`,
    );
  }

  if (diagnosticsValue !== undefined) {
    normalized.diagnostics = normalizeDiagnosticsConfig(
      diagnosticsValue,
      `${source}.diagnostics`,
    );
  }

  if (instructionsValue !== undefined) {
    normalized.instructions = normalizeInstructionsConfig(
      instructionsValue,
      `${source}.instructions`,
    );
  }

  if (appQueryParamsValue !== undefined) {
    if (
      !Array.isArray(appQueryParamsValue) ||
      appQueryParamsValue.some(
        (name) => typeof name !== "string" || !name.trim(),
      )
    ) {
      throw new Error(
        `${source}.appQueryParams must be an array of query param names`,
      );
    }
    normalized.appQueryParams = [
      ...new Set(appQueryParamsValue.map((name: string) => name.trim())),
    ];
  }

  if (translationsValue !== undefined) {
    normalized.translations = normalizeTranslationsConfig(
      translationsValue,
      `${source}.translations`,
    );
  }

  if (changelogValue !== undefined) {
    normalized.changelog = normalizeChangelogConfig(
      changelogValue,
      `${source}.changelog`,
    );
  }

  if (billingValue !== undefined) {
    normalized.billing = normalizeBillingConfig(
      billingValue,
      `${source}.billing`,
    );
  }

  if (harnessValue !== undefined) {
    normalized.harness = normalizeHarnessConfig(
      harnessValue,
      `${source}.harness`,
    );
  }

  if (themeFamilyValue !== undefined) {
    normalized.themeFamily = normalizeThemeFamilyConfig(
      themeFamilyValue,
      `${source}.themeFamily`,
    );
  }

  return normalized;
}

export function mergeAgentNativeConfigs(
  base: AgentNativeConfig,
  override: AgentNativeConfigEnvOverride,
  options: {
    arrayStrategy?: "merge" | "replace";
  } = {},
): AgentNativeConfig {
  const arrayStrategy = options.arrayStrategy ?? "merge";
  const themeFamilies = mergeStringLists(
    base.themeFamily?.families,
    override.themeFamily?.families,
    arrayStrategy,
  );
  const inheritedThemeFamilyDefault = base.themeFamily?.defaultFamily;
  const themeFamilyDefault =
    override.themeFamily?.defaultFamily ??
    (inheritedThemeFamilyDefault !== undefined &&
    themeFamilies?.includes(inheritedThemeFamilyDefault)
      ? inheritedThemeFamilyDefault
      : undefined);
  const accountDefaultsByEmailDomain = {
    ...base.themeFamily?.accountDefaultsByEmailDomain,
    ...override.themeFamily?.accountDefaultsByEmailDomain,
  };
  const hasAccountDefaultsByEmailDomain =
    base.themeFamily?.accountDefaultsByEmailDomain !== undefined ||
    override.themeFamily?.accountDefaultsByEmailDomain !== undefined;

  return {
    ...(base.version === undefined && override.version === undefined
      ? {}
      : {
          version:
            override.version ?? base.version ?? AGENT_NATIVE_CONFIG_VERSION,
        }),
    onboarding:
      base.onboarding || override.onboarding
        ? {
            ...base.onboarding,
            ...override.onboarding,
          }
        : undefined,
    runtime:
      base.runtime || override.runtime
        ? {
            ...base.runtime,
            ...override.runtime,
            auth:
              base.runtime?.auth || override.runtime?.auth
                ? {
                    ...base.runtime?.auth,
                    ...override.runtime?.auth,
                  }
                : undefined,
            database:
              base.runtime?.database || override.runtime?.database
                ? {
                    ...base.runtime?.database,
                    ...override.runtime?.database,
                  }
                : undefined,
            environment:
              base.runtime?.environment || override.runtime?.environment
                ? {
                    ...base.runtime?.environment,
                    ...override.runtime?.environment,
                    required: mergeStringLists(
                      base.runtime?.environment?.required,
                      override.runtime?.environment?.required,
                      arrayStrategy,
                    ),
                  }
                : undefined,
          }
        : undefined,
    deployment:
      base.deployment || override.deployment
        ? {
            ...base.deployment,
            ...override.deployment,
            workspace:
              base.deployment?.workspace || override.deployment?.workspace
                ? {
                    ...base.deployment?.workspace,
                    ...override.deployment?.workspace,
                  }
                : undefined,
          }
        : undefined,
    badgeText: override.badgeText ?? base.badgeText,
    appQueryParams: override.appQueryParams ?? base.appQueryParams,
    diagnostics:
      base.diagnostics || override.diagnostics
        ? {
            ...base.diagnostics,
            ...override.diagnostics,
          }
        : undefined,
    instructions:
      base.instructions || override.instructions
        ? {
            ...base.instructions,
            ...override.instructions,
          }
        : undefined,
    translations:
      base.translations || override.translations
        ? {
            ...base.translations,
            ...override.translations,
            ...(override.translations?.locales === undefined &&
            base.translations?.locales === undefined
              ? {}
              : {
                  locales:
                    override.translations?.locales ??
                    base.translations?.locales,
                }),
          }
        : undefined,
    changelog:
      base.changelog || override.changelog
        ? {
            ...base.changelog,
            ...override.changelog,
          }
        : undefined,
    billing:
      base.billing || override.billing
        ? {
            ...base.billing,
            ...override.billing,
          }
        : undefined,
    harness: mergeHarnessSettings(
      base.harness,
      override.harness,
      arrayStrategy,
    ),
    themeFamily:
      base.themeFamily || override.themeFamily
        ? normalizeThemeFamilyConfig(
            {
              families: themeFamilies,
              defaultFamily: themeFamilyDefault,
              ...(hasAccountDefaultsByEmailDomain
                ? { accountDefaultsByEmailDomain }
                : {}),
            },
            "merged Agent-Native config.themeFamily",
          )
        : undefined,
  };
}

export function resolveAgentNativeConfig(
  input: AgentNativeConfigInput | AgentNativeConfigEnvOverride | undefined,
  context: AgentNativeConfigContext,
): AgentNativeConfig {
  const value = typeof input === "function" ? input(context) : (input ?? {});
  const normalized = normalizeAgentNativeConfig(value);
  const firstRun = normalized.onboarding?.firstRun;

  if (firstRun === undefined) return normalized;

  return {
    ...normalized,
    onboarding: {
      ...normalized.onboarding,
      firstRun: resolveFirstRunOnboardingMode(firstRun, context),
    },
  };
}

export function resolveFirstRunOnboardingMode(
  setting: AgentNativeFirstRunOnboardingSetting,
  context: AgentNativeConfigContext,
): AgentNativeFirstRunOnboardingMode {
  if (typeof setting === "string") return setting;

  const modeValue = setting[context.mode];
  if (modeValue !== undefined) return modeValue;

  const environmentValue =
    setting[context.command === "serve" ? "development" : "production"];
  return environmentValue ?? setting.default ?? "off";
}

export function isFirstRunOnboardingModeActive(
  mode: AgentNativeFirstRunOnboardingMode | undefined,
): boolean {
  return (
    mode === "app" || mode === "connect" || mode === "connect-and-integrations"
  );
}

export const FIRST_RUN_ONBOARDING_ENV_OVERRIDE_KEY =
  "VITE_AGENT_NATIVE_FIRST_RUN_ONBOARDING";

export function resolveEffectiveFirstRunOnboardingMode(
  envOverride: string | boolean | undefined,
  configuredMode: AgentNativeFirstRunOnboardingMode | undefined,
): AgentNativeFirstRunOnboardingMode {
  if (envOverride !== undefined) {
    const enabled =
      envOverride === true ||
      (typeof envOverride === "string" &&
        ["1", "true"].includes(envOverride.trim().toLowerCase()));
    return enabled ? (configuredMode === "app" ? "app" : "connect") : "off";
  }
  if (
    configuredMode !== undefined &&
    isFirstRunOnboardingModeActive(configuredMode)
  ) {
    return configuredMode;
  }
  return "off";
}

function normalizeFirstRunSetting(
  value: unknown,
  source: string,
): AgentNativeFirstRunOnboardingSetting | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "string") {
    if (!isFirstRunMode(value)) {
      throw new Error(
        `${source} must be "off", "app", "connect", or "connect-and-integrations"`,
      );
    }
    return value;
  }
  if (!isRecord(value)) {
    throw new Error(`${source} must be a mode string or a mode map`);
  }

  const result: Record<string, AgentNativeFirstRunOnboardingMode> = {};
  for (const [key, mode] of Object.entries(value)) {
    if (!isFirstRunMode(mode)) {
      throw new Error(
        `${source}.${key} must be "off", "app", "connect", or "connect-and-integrations"`,
      );
    }
    result[key] = mode;
  }
  return result;
}

function normalizeRuntimeConfig(
  value: unknown,
  source: string,
): AgentNativeRuntimeConfig {
  if (!isRecord(value)) {
    throw new Error(`${source} must be an object`);
  }

  const result: AgentNativeRuntimeConfig = {};
  if (value.frameworkRoutePrefix !== undefined) {
    result.frameworkRoutePrefix = normalizeFrameworkRoutePrefix(
      value.frameworkRoutePrefix,
      `${source}.frameworkRoutePrefix`,
    );
  }
  const apiBaseUrl = normalizeApiBaseUrl(
    value.apiBaseUrl,
    `${source}.apiBaseUrl`,
  );
  if (apiBaseUrl !== undefined) result.apiBaseUrl = apiBaseUrl;
  for (const section of ["auth", "database", "environment"] as const) {
    const sectionValue = value[section];
    if (sectionValue === undefined) continue;
    if (!isRecord(sectionValue)) {
      throw new Error(`${source}.${section} must be an object`);
    }

    if (section === "environment") {
      const required = normalizeRequiredEnvKeys(
        sectionValue.required,
        `${source}.environment.required`,
      );
      result.environment = required === undefined ? {} : { required };
      continue;
    }

    const field = section === "auth" ? "enabled" : "required";
    const fieldValue = sectionValue[field];
    if (fieldValue !== undefined && typeof fieldValue !== "boolean") {
      throw new Error(`${source}.${section}.${field} must be a boolean`);
    }
    result[section] = fieldValue === undefined ? {} : { [field]: fieldValue };
  }
  return result;
}

function normalizeDeploymentConfig(
  value: unknown,
  source: string,
): AgentNativeDeploymentConfig {
  if (!isRecord(value)) {
    throw new Error(`${source} must be an object`);
  }
  const environment = value.environment;
  const badgeText = value.badgeText;
  const workspace = value.workspace;
  if (badgeText !== undefined && typeof badgeText !== "string") {
    throw new Error(`${source}.badgeText must be a string`);
  }
  if (
    environment !== undefined &&
    !isAgentNativeDeploymentEnvironment(environment)
  ) {
    throw new Error(
      `${source}.environment must be "local", "beta", "production", or "preview"`,
    );
  }

  let normalizedWorkspace: AgentNativeWorkspaceDeploymentConfig | undefined;
  if (workspace !== undefined) {
    if (!isRecord(workspace)) {
      throw new Error(`${source}.workspace must be an object`);
    }
    const appsDirectory = workspace.appsDirectory;
    const appInclude = workspace.appInclude;
    if (
      appInclude !== undefined &&
      (!Array.isArray(appInclude) ||
        !appInclude.every((value) => typeof value === "string"))
    ) {
      throw new Error(
        `${source}.workspace.appInclude must be an array of strings`,
      );
    }
    const authMode = workspace.authMode;
    const rootPage = workspace.rootPage;
    if (appsDirectory !== undefined && typeof appsDirectory !== "string") {
      throw new Error(`${source}.workspace.appsDirectory must be a string`);
    }
    if (
      authMode !== undefined &&
      authMode !== "shared" &&
      authMode !== "isolated"
    ) {
      throw new Error(
        `${source}.workspace.authMode must be "shared" or "isolated"`,
      );
    }
    if (
      rootPage !== undefined &&
      rootPage !== "redirect" &&
      rootPage !== "directory"
    ) {
      throw new Error(
        `${source}.workspace.rootPage must be "redirect" or "directory"`,
      );
    }
    normalizedWorkspace = {
      ...(appsDirectory === undefined
        ? {}
        : {
            appsDirectory: normalizeRelativeFilePath(
              appsDirectory,
              `${source}.workspace.appsDirectory`,
            ),
          }),
      ...(appInclude === undefined ? {} : { appInclude }),
      ...(authMode === undefined ? {} : { authMode }),
      ...(rootPage === undefined ? {} : { rootPage }),
    };
  }

  return {
    ...(environment === undefined ? {} : { environment }),
    ...(badgeText === undefined ? {} : { badgeText }),
    ...(normalizedWorkspace === undefined
      ? {}
      : { workspace: normalizedWorkspace }),
  };
}

function normalizeDiagnosticsConfig(
  value: unknown,
  source: string,
): AgentNativeDiagnosticsConfig {
  if (!isRecord(value)) {
    throw new Error(`${source} must be an object`);
  }
  if (
    value.failOnBuild !== undefined &&
    typeof value.failOnBuild !== "boolean" &&
    value.failOnBuild !== "hosted"
  ) {
    throw new Error(`${source}.failOnBuild must be true, false, or "hosted"`);
  }
  return value.failOnBuild === undefined
    ? {}
    : { failOnBuild: value.failOnBuild };
}

function normalizeInstructionsConfig(
  value: unknown,
  source: string,
): AgentNativeInstructionsConfig {
  if (!isRecord(value)) {
    throw new Error(`${source} must be an object`);
  }

  const result: AgentNativeInstructionsConfig = {};
  for (const audience of ["runtime", "development"] as const) {
    const pathValue = value[audience];
    if (pathValue === undefined) continue;
    if (typeof pathValue !== "string") {
      throw new Error(`${source}.${audience} must be a relative file path`);
    }
    result[audience] = normalizeRelativeFilePath(
      pathValue,
      `${source}.${audience}`,
    );
  }
  return result;
}

function normalizeTranslationsConfig(
  value: unknown,
  source: string,
): AgentNativeTranslationsConfig {
  if (!isRecord(value)) {
    throw new Error(`${source} must be an object`);
  }
  const locales = value.locales;
  if (locales === undefined) return {};
  if (
    !Array.isArray(locales) ||
    locales.some((locale) => typeof locale !== "string")
  ) {
    throw new Error(`${source}.locales must be an array of locale codes`);
  }
  const normalized = locales.map((locale) => locale.trim());
  if (normalized.some((locale) => !locale)) {
    throw new Error(`${source}.locales must contain non-empty locale codes`);
  }
  return { locales: [...new Set(normalized)] };
}

function normalizeChangelogConfig(
  value: unknown,
  source: string,
): AgentNativeChangelogConfig {
  if (!isRecord(value)) {
    throw new Error(`${source} must be an object`);
  }
  if (value.enabled !== undefined && typeof value.enabled !== "boolean") {
    throw new Error(`${source}.enabled must be a boolean`);
  }
  return value.enabled === undefined ? {} : { enabled: value.enabled };
}

function normalizeBillingConfig(
  value: unknown,
  source: string,
): AgentNativeBillingConfig {
  if (!isRecord(value)) {
    throw new Error(`${source} must be an object`);
  }
  for (const key of Object.keys(value)) {
    if (key !== "commercialSurfaces") {
      throw new Error(`${source}.${key} is not a supported billing option`);
    }
  }
  const commercialSurfaces = value.commercialSurfaces;
  if (commercialSurfaces === undefined) return {};
  if (commercialSurfaces !== "show" && commercialSurfaces !== "hide") {
    throw new Error(`${source}.commercialSurfaces must be "show" or "hide"`);
  }
  return { commercialSurfaces };
}

function normalizeHarnessConfig(
  value: unknown,
  source: string,
): AgentNativeHarnessSetting {
  if (typeof value === "boolean") return value;
  if (!isRecord(value)) {
    throw new Error(`${source} must be a boolean or object`);
  }
  if ("enabled" in value || "ui" in value) {
    throw new Error(`${source} must be true or an object with runtimes`);
  }

  const runtimes = value.runtimes;
  if (runtimes !== undefined) {
    if (
      !Array.isArray(runtimes) ||
      runtimes.some((runtime) => !isAgentNativeHarnessRuntime(runtime))
    ) {
      throw new Error(
        `${source}.runtimes must contain only "claude-code", "codex", "pi", or "opencode"`,
      );
    }
  }

  return {
    ...(runtimes === undefined
      ? {}
      : { runtimes: [...new Set(runtimes as AgentNativeHarnessRuntime[])] }),
  };
}

function mergeHarnessSettings(
  base: AgentNativeHarnessSetting | undefined,
  override: AgentNativeHarnessSetting | undefined,
  arrayStrategy: "merge" | "replace" = "merge",
): AgentNativeHarnessSetting | undefined {
  if (override === undefined) return base;
  if (typeof override === "boolean") return override;
  if (typeof base !== "object" || base === null) return override;
  if (base.runtimes === undefined && override.runtimes === undefined) {
    return {};
  }
  return {
    runtimes: [
      ...(arrayStrategy === "replace"
        ? (override.runtimes ?? base.runtimes ?? [])
        : new Set<AgentNativeHarnessRuntime>([
            ...(base.runtimes ?? []),
            ...(override.runtimes ?? []),
          ])),
    ],
  };
}

function normalizeRelativeFilePath(value: string, source: string): string {
  const normalized = value.trim().replaceAll("\\", "/");
  if (
    !normalized ||
    normalized.startsWith("/") ||
    /^[A-Za-z]:\//.test(normalized) ||
    normalized.split("/").some((segment) => segment === "..")
  ) {
    throw new Error(
      `${source} must be a non-empty relative file path inside the app root`,
    );
  }
  return normalized;
}

function normalizeRequiredEnvKeys(
  value: unknown,
  source: string,
): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.some((key) => typeof key !== "string")) {
    throw new Error(`${source} must be an array of environment variable names`);
  }
  const keys = value.map((key) => key.trim());
  if (keys.some((key) => !/^[A-Za-z_][A-Za-z0-9_]*$/.test(key))) {
    throw new Error(`${source} must contain valid environment variable names`);
  }
  return [...new Set(keys)];
}

function mergeStringLists(
  base: string[] | undefined,
  override: string[] | undefined,
  arrayStrategy: "merge" | "replace" = "merge",
): string[] | undefined {
  if (base === undefined && override === undefined) return undefined;
  if (arrayStrategy === "replace") return override ?? base;
  return [...new Set([...(base ?? []), ...(override ?? [])])];
}

function isFirstRunMode(
  value: unknown,
): value is AgentNativeFirstRunOnboardingMode {
  return (
    value === "off" ||
    value === "app" ||
    value === "connect" ||
    value === "connect-and-integrations"
  );
}

function isAgentNativeHarnessRuntime(
  value: unknown,
): value is AgentNativeHarnessRuntime {
  return (
    value === "claude-code" ||
    value === "codex" ||
    value === "pi" ||
    value === "opencode"
  );
}

export function isAgentNativeDeploymentEnvironment(
  value: unknown,
): value is AgentNativeDeploymentEnvironment {
  return (
    value === "local" ||
    value === "beta" ||
    value === "production" ||
    value === "preview"
  );
}

export function inferAgentNativeDeploymentEnvironment(
  env: Record<string, string | undefined>,
  mode?: string,
): AgentNativeDeploymentEnvironment | undefined {
  const explicit =
    env.AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT?.trim().toLowerCase();
  if (explicit && !isAgentNativeDeploymentEnvironment(explicit)) {
    throw new Error(
      'AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT must be "local", "beta", "production", or "preview"',
    );
  }
  if (isAgentNativeDeploymentEnvironment(explicit)) return explicit;

  const context = env.CONTEXT?.trim().toLowerCase();
  const branch = env.BRANCH?.trim().toLowerCase();
  const vercelEnv = env.VERCEL_ENV?.trim().toLowerCase();

  if (
    branch === "production" ||
    (context === "production" && branch !== "beta")
  ) {
    return "production";
  }
  if (branch === "beta" || (context === "branch-deploy" && branch === "main")) {
    return "beta";
  }
  if (vercelEnv === "preview") return "preview";
  if (
    context === "deploy-preview" ||
    context === "branch-deploy" ||
    branch?.startsWith("deploy-preview")
  ) {
    return "preview";
  }
  if (mode === "development") return "local";
  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
