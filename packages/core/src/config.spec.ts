import { describe, expect, it } from "vitest";

import { resolveThemeFamilyConfig } from "./appearance/theme-family.js";
import {
  agentNativeConfigEnvName,
  defineAgentNativeConfig,
  inferAgentNativeDeploymentEnvironment,
  isFirstRunOnboardingModeActive,
  mergeAgentNativeConfigs,
  normalizeAgentNativeConfig,
  readAgentNativeConfigEnv,
  resolveAgentNativeConfig,
  resolveEffectiveFirstRunOnboardingMode,
  type AgentNativeConfigContext,
} from "./config.js";

const devContext: AgentNativeConfigContext = {
  command: "serve",
  mode: "development",
  isDev: true,
  isBuild: false,
};

const buildContext: AgentNativeConfigContext = {
  command: "build",
  mode: "production",
  isDev: false,
  isBuild: true,
};

describe("agent-native app config", () => {
  it("keeps the authoring helper type-safe and identity-like", () => {
    const config = defineAgentNativeConfig({
      version: 1,
      onboarding: { firstRun: "connect" },
    });

    expect(config).toEqual({
      version: 1,
      onboarding: { firstRun: "connect" },
    });
  });

  it("resolves development and production defaults from one JSON-shaped config", () => {
    const config = {
      version: 1 as const,
      onboarding: {
        firstRun: {
          development: "connect" as const,
          production: "connect-and-integrations" as const,
        },
      },
    };

    expect(resolveAgentNativeConfig(config, devContext).onboarding).toEqual({
      firstRun: "connect",
    });
    expect(resolveAgentNativeConfig(config, buildContext).onboarding).toEqual({
      firstRun: "connect-and-integrations",
    });
  });

  it("supports a typed dynamic config factory", () => {
    const config = resolveAgentNativeConfig(
      ({ isDev }) => ({
        version: 1,
        onboarding: {
          firstRun: isDev ? "connect" : "connect-and-integrations",
        },
      }),
      buildContext,
    );

    expect(config.onboarding?.firstRun).toBe("connect-and-integrations");
  });

  it("keeps translations and changelog generation opt-in", () => {
    expect(normalizeAgentNativeConfig({})).toEqual({});
    expect(
      normalizeAgentNativeConfig({
        translations: { locales: ["en-US", " es-ES", "en-US"] },
        changelog: { enabled: false },
      }),
    ).toEqual({
      translations: { locales: ["en-US", "es-ES"] },
      changelog: { enabled: false },
    });
  });

  it("keeps the query params an app reserves for itself", () => {
    expect(
      normalizeAgentNativeConfig({ appQueryParams: [" thread ", "thread"] }),
    ).toEqual({ appQueryParams: ["thread"] });
    expect(
      mergeAgentNativeConfigs({ appQueryParams: ["thread"] }, {})
        .appQueryParams,
    ).toEqual(["thread"]);
    expect(() =>
      normalizeAgentNativeConfig({ appQueryParams: ["thread", ""] }),
    ).toThrow("appQueryParams must be an array of query param names");
  });

  it("keeps commercial surfaces shown unless billing hides them", () => {
    expect(normalizeAgentNativeConfig({}).billing).toBeUndefined();
    expect(
      normalizeAgentNativeConfig({ billing: { commercialSurfaces: "hide" } }),
    ).toEqual({ billing: { commercialSurfaces: "hide" } });
    expect(
      readAgentNativeConfigEnv({
        AGENT_NATIVE_CONFIG_BILLING_COMMERCIAL_SURFACES: "hide",
      }).billing,
    ).toEqual({ commercialSurfaces: "hide" });
    expect(
      mergeAgentNativeConfigs(
        { billing: { commercialSurfaces: "show" } },
        { billing: { commercialSurfaces: "hide" } },
      ).billing,
    ).toEqual({ commercialSurfaces: "hide" });
    expect(() =>
      readAgentNativeConfigEnv({
        AGENT_NATIVE_CONFIG_BILLING_COMMERCIAL_SURFACES: "off",
      }),
    ).toThrow('commercialSurfaces must be "show" or "hide"');
    expect(() =>
      normalizeAgentNativeConfig({ billing: { credits: false } }),
    ).toThrow("billing.credits is not a supported billing option");
  });

  it("keeps theme families opt-in and validates the configured default", () => {
    expect(normalizeAgentNativeConfig({})).toEqual({});
    expect(
      normalizeAgentNativeConfig({
        themeFamily: {
          families: ["original", "agent-native", "original"],
          defaultFamily: "agent-native",
        },
      }),
    ).toEqual({
      themeFamily: {
        families: ["original", "agent-native"],
        defaultFamily: "agent-native",
      },
    });
    expect(() =>
      normalizeAgentNativeConfig({
        themeFamily: {
          families: ["original"],
          defaultFamily: "agent-native",
        },
      }),
    ).toThrow("defaultFamily must be included in families");
  });

  it("merges the opt-in family list and its default", () => {
    expect(
      mergeAgentNativeConfigs(
        {
          themeFamily: {
            families: ["original"],
            defaultFamily: "original",
          },
        },
        {
          themeFamily: {
            families: ["agent-native"],
            defaultFamily: "agent-native",
          },
        },
      ).themeFamily,
    ).toEqual({
      families: ["original", "agent-native"],
      defaultFamily: "agent-native",
    });
  });

  it("inherits an explicit lower-layer default when the override omits one", () => {
    const lowerLayer = normalizeAgentNativeConfig({
      themeFamily: {
        families: ["original", "agent-native"],
        defaultFamily: "agent-native",
      },
    });
    const override = normalizeAgentNativeConfig({
      themeFamily: { families: ["original", "agent-native"] },
    });

    expect(override.themeFamily).toEqual({
      families: ["original", "agent-native"],
    });
    expect(mergeAgentNativeConfigs(lowerLayer, override).themeFamily).toEqual({
      families: ["original", "agent-native"],
      defaultFamily: "agent-native",
    });
  });

  it("falls back when a replacing family list excludes the inherited default", () => {
    const lowerLayer = normalizeAgentNativeConfig({
      themeFamily: {
        families: ["original", "agent-native"],
        defaultFamily: "agent-native",
      },
    });
    const override = normalizeAgentNativeConfig({
      themeFamily: { families: ["original"] },
    });

    const merged = mergeAgentNativeConfigs(lowerLayer, override, {
      arrayStrategy: "replace",
    });

    expect(merged.themeFamily).toEqual({ families: ["original"] });
    expect(resolveThemeFamilyConfig(merged.themeFamily)).toEqual({
      families: ["original"],
      defaultFamily: "original",
    });
  });

  it("normalizes and merges the public deployment environment", () => {
    expect(
      normalizeAgentNativeConfig({ deployment: { environment: "beta" } }),
    ).toEqual({ deployment: { environment: "beta" } });
    expect(
      mergeAgentNativeConfigs(
        { deployment: { environment: "production" } },
        { deployment: { environment: "beta" } },
      ),
    ).toEqual({ deployment: { environment: "beta" } });
  });

  it("supports an alternate workspace app root and isolated auth", () => {
    expect(
      normalizeAgentNativeConfig({
        deployment: {
          workspace: {
            appsDirectory: ".",
            authMode: "isolated",
            rootPage: "directory",
          },
        },
      }),
    ).toEqual({
      deployment: {
        workspace: {
          appsDirectory: ".",
          authMode: "isolated",
          rootPage: "directory",
        },
      },
    });
    expect(
      mergeAgentNativeConfigs(
        { deployment: { workspace: { appsDirectory: "apps" } } },
        {
          deployment: {
            workspace: { authMode: "isolated", rootPage: "directory" },
          },
        },
      ),
    ).toEqual({
      deployment: {
        workspace: {
          appsDirectory: "apps",
          authMode: "isolated",
          rootPage: "directory",
        },
      },
    });
  });

  it.each([
    [
      {
        AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT: "beta",
        BRANCH: "beta",
        CONTEXT: "production",
      },
      "beta",
    ],
    [{ BRANCH: "beta", CONTEXT: "branch-deploy" }, "beta"],
    [{ BRANCH: "main", CONTEXT: "branch-deploy" }, "beta"],
    [{ BRANCH: "beta", CONTEXT: "production" }, "beta"],
    [{ BRANCH: "production", CONTEXT: "production" }, "production"],
    [{ BRANCH: "feature/auth", CONTEXT: "deploy-preview" }, "preview"],
    [{ BRANCH: "feature/auth", VERCEL_ENV: "preview" }, "preview"],
    [{}, "local"],
  ] as const)(
    "infers deployment environment from hosting facts",
    (env, expected) => {
      expect(inferAgentNativeDeploymentEnvironment(env, "development")).toBe(
        expected,
      );
    },
  );

  it("rejects unsupported explicit deployment environments", () => {
    expect(() =>
      inferAgentNativeDeploymentEnvironment(
        { AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT: "staging" },
        "development",
      ),
    ).toThrow(
      'AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT must be "local", "beta", "production", or "preview"',
    );
  });

  it("normalizes hosted harness capabilities and runtimes", () => {
    expect(normalizeAgentNativeConfig({ harness: true })).toEqual({
      harness: true,
    });
    expect(
      normalizeAgentNativeConfig({
        harness: {
          runtimes: ["claude-code", "codex", "claude-code"],
        },
      }),
    ).toEqual({
      harness: {
        runtimes: ["claude-code", "codex"],
      },
    });
    expect(
      mergeAgentNativeConfigs(
        { harness: { runtimes: ["claude-code"] } },
        { harness: { runtimes: ["codex"] } },
      ),
    ).toEqual({
      harness: {
        runtimes: ["claude-code", "codex"],
      },
    });
  });

  it("lets an app replace the inherited locale allowlist", () => {
    expect(
      mergeAgentNativeConfigs(
        { translations: { locales: ["en-US"] } },
        { translations: { locales: ["en-US", "fr-FR"] } },
      ),
    ).toEqual({
      translations: { locales: ["en-US", "fr-FR"] },
    });
  });

  it.each([
    { translations: { locales: ["en-US", ""] } },
    { translations: { locales: ["en-US", 42] } },
    { changelog: { enabled: "yes" } },
    { deployment: { environment: "staging" } },
    { deployment: { workspace: { rootPage: "landing" } } },
    { harness: { runtimes: ["shell"] } },
    { harness: { enabled: true } },
    { harness: { ui: "desktop" } },
  ])("rejects invalid lightweight policy config: %o", (config) => {
    expect(() => normalizeAgentNativeConfig(config)).toThrow();
  });

  it.each([true, false, "hosted"])(
    "accepts diagnostics.failOnBuild %s in config and the environment",
    (failOnBuild) => {
      const config = { diagnostics: { failOnBuild } };
      expect(normalizeAgentNativeConfig(config)).toEqual(config);
      expect(
        readAgentNativeConfigEnv({
          AGENT_NATIVE_CONFIG_DIAGNOSTICS_FAIL_ON_BUILD: String(failOnBuild),
        }),
      ).toEqual(config);
    },
  );

  it("rejects unknown build settings policies without echoing the input", () => {
    const reason = 'diagnostics.failOnBuild must be true, false, or "hosted"';
    expect(() =>
      normalizeAgentNativeConfig({ diagnostics: { failOnBuild: "sometimes" } }),
    ).toThrow(new Error(`agent-native config.${reason}`));
    expect(() =>
      readAgentNativeConfigEnv({
        AGENT_NATIVE_CONFIG_DIAGNOSTICS_FAIL_ON_BUILD: "sometimes",
      }),
    ).toThrow(new Error(`Agent-Native config environment.${reason}`));
  });

  it("rejects unsupported onboarding modes", () => {
    expect(() =>
      normalizeAgentNativeConfig({
        onboarding: { firstRun: "show-me-the-app" },
      }),
    ).toThrow('must be "off", "app", "connect", or "connect-and-integrations"');
  });

  it("deep merges runtime and diagnostics config from JSON and typed overrides", () => {
    expect(
      mergeAgentNativeConfigs(
        {
          runtime: {
            auth: { enabled: true },
            environment: { required: ["NOTION_API_KEY"] },
          },
          diagnostics: { failOnBuild: false },
        },
        {
          runtime: {
            database: { required: false },
            environment: { required: ["GOOGLE_CLIENT_ID"] },
          },
          diagnostics: { failOnBuild: true },
        },
      ),
    ).toEqual({
      runtime: {
        auth: { enabled: true },
        database: { required: false },
        environment: { required: ["NOTION_API_KEY", "GOOGLE_CLIENT_ID"] },
      },
      diagnostics: { failOnBuild: true },
    });
  });

  it("validates the public framework route prefix", () => {
    expect(
      resolveAgentNativeConfig(
        { runtime: { frameworkRoutePrefix: " /_platform " } },
        devContext,
      ).runtime?.frameworkRoutePrefix,
    ).toBe("/_platform");
    expect(
      resolveAgentNativeConfig(
        { runtime: { auth: { enabled: true } } },
        devContext,
      ).runtime?.frameworkRoutePrefix,
    ).toBeUndefined();
    expect(() =>
      resolveAgentNativeConfig(
        { runtime: { frameworkRoutePrefix: "/api" } },
        devContext,
      ),
    ).toThrow(
      /runtime\.frameworkRoutePrefix must not use the reserved namespace/,
    );
    expect(() =>
      resolveAgentNativeConfig(
        { runtime: { frameworkRoutePrefix: "/a/b" } },
        devContext,
      ),
    ).toThrow(
      /runtime\.frameworkRoutePrefix must be one absolute path segment/,
    );
    expect(() =>
      resolveAgentNativeConfig(
        { runtime: { frameworkRoutePrefix: 7 as unknown as string } },
        devContext,
      ),
    ).toThrow("runtime.frameworkRoutePrefix must be a string");
  });

  it("keeps the framework route prefix through runtime merges", () => {
    const merged = mergeAgentNativeConfigs(
      {
        runtime: {
          frameworkRoutePrefix: "/_platform",
          auth: { enabled: true },
        },
      },
      { runtime: { database: { required: true } } },
    );
    expect(merged.runtime).toEqual({
      frameworkRoutePrefix: "/_platform",
      auth: { enabled: true },
      database: { required: true },
      environment: undefined,
    });
    expect(
      mergeAgentNativeConfigs(
        { runtime: { frameworkRoutePrefix: "/_platform" } },
        { runtime: { frameworkRoutePrefix: "/_gateway" } },
      ).runtime?.frameworkRoutePrefix,
    ).toBe("/_gateway");
  });

  it("validates non-secret runtime requirements", () => {
    expect(() =>
      normalizeAgentNativeConfig({
        runtime: { environment: { required: ["not valid"] } },
      }),
    ).toThrow("must contain valid environment variable names");
  });

  it("normalizes audience-specific instruction paths", () => {
    expect(
      normalizeAgentNativeConfig({
        instructions: {
          runtime: "app-agent/AGENTS.md",
          development: "DEVELOPING.md",
        },
      }),
    ).toEqual({
      instructions: {
        runtime: "app-agent/AGENTS.md",
        development: "DEVELOPING.md",
      },
    });
  });

  it("deep-merges instruction paths", () => {
    expect(
      mergeAgentNativeConfigs(
        { instructions: { runtime: "AGENTS.md" } },
        { instructions: { development: "DEVELOPING.md" } },
      ),
    ).toEqual({
      instructions: {
        runtime: "AGENTS.md",
        development: "DEVELOPING.md",
      },
    });
  });

  it.each(["/tmp/AGENTS.md", "../AGENTS.md", "", "C:\\AGENTS.md"])(
    "rejects unsafe instruction path %s",
    (instructionPath) => {
      expect(() =>
        normalizeAgentNativeConfig({
          instructions: { runtime: instructionPath },
        }),
      ).toThrow("must be a non-empty relative file path inside the app root");
    },
  );
});

describe("agent-native config environment aliases", () => {
  it("reads and validates the API base URL from its deployment alias", () => {
    expect(agentNativeConfigEnvName(["runtime", "apiBaseUrl"])).toBe(
      "AGENT_NATIVE_CONFIG_RUNTIME_API_BASE_URL",
    );
    expect(
      resolveAgentNativeConfig(
        readAgentNativeConfigEnv({
          AGENT_NATIVE_CONFIG_RUNTIME_API_BASE_URL:
            " https://api.example.com/mail/ ",
        }),
        devContext,
      ).runtime?.apiBaseUrl,
    ).toBe("https://api.example.com/mail");
    expect(
      resolveAgentNativeConfig({ runtime: { apiBaseUrl: "" } }, devContext)
        .runtime?.apiBaseUrl,
    ).toBeUndefined();
    for (const invalid of [
      "/api",
      "ftp://api.example.com",
      "https://user:pass@api.example.com",
      "https://api.example.com/?x=1",
      "https://api.example.com/#x",
    ]) {
      expect(() =>
        resolveAgentNativeConfig(
          { runtime: { apiBaseUrl: invalid } },
          devContext,
        ),
      ).toThrow(/runtime\.apiBaseUrl must/);
    }
  });

  it("reads the framework route prefix from its deployment alias", () => {
    expect(agentNativeConfigEnvName(["runtime", "frameworkRoutePrefix"])).toBe(
      "AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX",
    );
    expect(
      readAgentNativeConfigEnv({
        AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX: "/_platform",
      }).runtime?.frameworkRoutePrefix,
    ).toBe("/_platform");
    expect(() =>
      resolveAgentNativeConfig(
        readAgentNativeConfigEnv({
          AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX: "/",
        }),
        devContext,
      ),
    ).toThrow(/frameworkRoutePrefix must be a single absolute path segment/);
  });

  it("maps config paths to deterministic environment names", () => {
    expect(agentNativeConfigEnvName([])).toBe("AGENT_NATIVE_CONFIG");
    expect(agentNativeConfigEnvName(["runtime"])).toBe(
      "AGENT_NATIVE_CONFIG_RUNTIME",
    );
    expect(agentNativeConfigEnvName(["runtime", "auth", "enabled"])).toBe(
      "AGENT_NATIVE_CONFIG_RUNTIME_AUTH_ENABLED",
    );
    expect(agentNativeConfigEnvName(["instructions", "firstRun"])).toBe(
      "AGENT_NATIVE_CONFIG_INSTRUCTIONS_FIRST_RUN",
    );
  });

  it("accepts complete, section, and leaf JSON fragments", () => {
    expect(
      readAgentNativeConfigEnv({
        AGENT_NATIVE_CONFIG: JSON.stringify({
          version: 1,
          runtime: {
            auth: { enabled: false },
            database: { required: true },
          },
          onboarding: {
            firstRun: {
              development: "connect",
              default: "off",
            },
          },
        }),
        AGENT_NATIVE_CONFIG_RUNTIME: JSON.stringify({
          auth: { enabled: true },
          environment: { required: ["PUBLIC_API_ORIGIN"] },
        }),
        AGENT_NATIVE_CONFIG_RUNTIME_AUTH: JSON.stringify({ enabled: false }),
        AGENT_NATIVE_CONFIG_RUNTIME_AUTH_ENABLED: "true",
        AGENT_NATIVE_CONFIG_TRANSLATIONS_LOCALES: JSON.stringify([
          "en-US",
          "es-ES",
        ]),
        AGENT_NATIVE_CONFIG_INSTRUCTIONS_RUNTIME: JSON.stringify(
          "app-agent/AGENTS.md",
        ),
        AGENT_NATIVE_CONFIG_DEPLOYMENT_WORKSPACE_AUTH_MODE: "isolated",
      }),
    ).toEqual({
      version: 1,
      onboarding: {
        firstRun: { development: "connect", default: "off" },
      },
      runtime: {
        auth: { enabled: true },
        database: { required: true },
        environment: { required: ["PUBLIC_API_ORIGIN"] },
      },
      instructions: { runtime: "app-agent/AGENTS.md" },
      translations: { locales: ["en-US", "es-ES"] },
      deployment: { workspace: { authMode: "isolated" } },
    });
  });

  it("inherits configured families for a default-family-only env override", () => {
    const base = normalizeAgentNativeConfig({
      themeFamily: {
        families: ["original", "agent-native"],
        defaultFamily: "original",
      },
    });
    const override = readAgentNativeConfigEnv({
      AGENT_NATIVE_CONFIG_THEME_FAMILY_DEFAULT_FAMILY: "agent-native",
    });

    expect(override.themeFamily).toEqual({ defaultFamily: "agent-native" });
    expect(
      mergeAgentNativeConfigs(base, override, { arrayStrategy: "replace" })
        .themeFamily,
    ).toEqual({
      families: ["original", "agent-native"],
      defaultFamily: "agent-native",
    });
    expect(() =>
      mergeAgentNativeConfigs({}, override, { arrayStrategy: "replace" }),
    ).toThrow("families must be a non-empty array");
  });

  it("keeps the legacy deployment variable outside config-layer precedence", () => {
    expect(
      readAgentNativeConfigEnv({
        AGENT_NATIVE_CONFIG_DEPLOYMENT_ENVIRONMENT: " BETA ",
      }),
    ).toEqual({ deployment: { environment: "beta" } });
    expect(
      readAgentNativeConfigEnv({
        AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT: "local",
      }),
    ).toEqual({});
  });

  it("lets a specific alias replace a scalar parent fragment", () => {
    expect(
      readAgentNativeConfigEnv({
        AGENT_NATIVE_CONFIG: JSON.stringify({ harness: true }),
        AGENT_NATIVE_CONFIG_HARNESS_RUNTIMES: JSON.stringify(["codex"]),
      }),
    ).toEqual({ harness: { runtimes: ["codex"] } });
  });

  it.each([
    {
      AGENT_NATIVE_CONFIG: "true",
    },
    {
      AGENT_NATIVE_CONFIG_RUNTIME: '{"auth":',
    },
    {
      AGENT_NATIVE_CONFIG_RUNTIME_AUTH_ENABLED: "maybe",
    },
    {
      AGENT_NATIVE_CONFIG_RUNTIME_AUTH_UNKNOWN: "true",
    },
  ])("rejects invalid or unsupported aliases: %o", (env) => {
    expect(() => readAgentNativeConfigEnv(env)).toThrow();
  });

  it.each([
    {
      AGENT_NATIVE_CONFIG: JSON.stringify({
        runtime: { auth: { enabld: false } },
      }),
    },
    {
      AGENT_NATIVE_CONFIG_RUNTIME: JSON.stringify({
        auth: { enabld: false },
      }),
    },
    {
      AGENT_NATIVE_CONFIG_RUNTIME_AUTH: JSON.stringify({ enabld: false }),
    },
  ])("rejects unknown keys inside JSON fragments: %o", (env) => {
    expect(() => readAgentNativeConfigEnv(env)).toThrow(
      "unsupported Agent-Native config path",
    );
  });
});

describe("isFirstRunOnboardingModeActive", () => {
  it("is true only for the modes that actually show onboarding", () => {
    expect(isFirstRunOnboardingModeActive("connect")).toBe(true);
    expect(isFirstRunOnboardingModeActive("connect-and-integrations")).toBe(
      true,
    );
    expect(isFirstRunOnboardingModeActive("off")).toBe(false);
    expect(isFirstRunOnboardingModeActive(undefined)).toBe(false);
  });
});

describe("resolveEffectiveFirstRunOnboardingMode", () => {
  it("defaults to off with no override and no configured mode", () => {
    expect(resolveEffectiveFirstRunOnboardingMode(undefined, undefined)).toBe(
      "off",
    );
  });

  it("uses the configured mode when it is active and there is no override", () => {
    expect(resolveEffectiveFirstRunOnboardingMode(undefined, "connect")).toBe(
      "connect",
    );
    expect(
      resolveEffectiveFirstRunOnboardingMode(
        undefined,
        "connect-and-integrations",
      ),
    ).toBe("connect-and-integrations");
  });

  it("treats a configured 'off' the same as unconfigured", () => {
    expect(resolveEffectiveFirstRunOnboardingMode(undefined, "off")).toBe(
      "off",
    );
  });

  it.each(["true", "TRUE", "1", true])(
    "an env override of %s wins as 'connect' even over a configured 'off'",
    (value) => {
      expect(resolveEffectiveFirstRunOnboardingMode(value, "off")).toBe(
        "connect",
      );
    },
  );

  it.each(["false", "0", "", false])(
    "an env override of %s wins as 'off' even over an active configured mode",
    (value) => {
      expect(resolveEffectiveFirstRunOnboardingMode(value, "connect")).toBe(
        "off",
      );
    },
  );
});
