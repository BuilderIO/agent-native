import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AGENT_TEAM_PROCESS_RUN_PATH,
  isAgentChatDurableBackgroundEnabled,
} from "../agent/durable-background.js";
import { resetAppConfigForTests } from "../app-config/index.js";
import { WORKSPACE_DEPLOY_BUILD_ENV } from "../cli/process.js";
import { workspaceAppAddressProblem } from "../shared/workspace-links.js";
import { addVercelSweepCron } from "./build.js";
import {
  IMMUTABLE_ASSET_CACHE_CONTROL,
  IMMUTABLE_ASSET_PATH_PATTERN,
} from "./immutable-assets.js";
import {
  buildStart,
  isDurableBackgroundWorkspaceDeployEnabled,
  recurringJobsSweepSchedule,
  runWorkspaceDeploy,
  spawnBuild,
} from "./workspace-deploy.js";

const INVALID_DIRECTORY_BASE_LOG = Symbol.for(
  "agent-native.workspace.invalid-directory-base",
);

let tmpDir: string;
let previousAppBasePath: string | undefined;
let previousAppUrl: string | undefined;
let previousA2ASecret: string | undefined;
let previousBetterAuthUrl: string | undefined;
let previousDeployUrl: string | undefined;
let previousUrl: string | undefined;
let previousCfPages: string | undefined;
let previousDatabaseUrl: string | undefined;
let previousUnpooledDatabaseUrl: string | undefined;
let previousNetlify: string | undefined;
let previousNetlifyLocal: string | undefined;
let previousIntegrationDurableDispatch: string | undefined;
let previousDisableRecurringJobs: string | undefined;
let previousNitroPreset: string | undefined;
let previousVercel: string | undefined;
let previousVercelEnv: string | undefined;
let previousVercelUrl: string | undefined;
let previousVercelBranchUrl: string | undefined;
let previousVercelProjectProductionUrl: string | undefined;
let previousViteWorkspaceAppsJson: string | undefined;
let previousViteAgentNativeFeedbackUrl: string | undefined;
let previousViteAppBasePath: string | undefined;
let previousViteWorkspaceAppAudience: string | undefined;
let previousViteWorkspaceAppProtectedPaths: string | undefined;
let previousViteWorkspaceAppPublicPaths: string | undefined;
let previousViteWorkspaceGatewayUrl: string | undefined;
let previousViteWorkspaceOAuthOrigin: string | undefined;
let previousWorkspaceAppAudience: string | undefined;
let previousWorkspaceAppProtectedPaths: string | undefined;
let previousWorkspaceAppPublicPaths: string | undefined;
let previousWorkspaceGatewayUrl: string | undefined;
let previousWorkspaceOAuthOrigin: string | undefined;
let previousWorkspaceAppsJson: string | undefined;
let previousOrgDirectoryUrl: string | undefined;
let previousFrameworkRoutePrefix: string | undefined;
let previousDurableBackground: string | undefined;
let execFile: ReturnType<typeof vi.fn>;

beforeEach(() => {
  delete (globalThis as Record<PropertyKey, unknown>)[
    INVALID_DIRECTORY_BASE_LOG
  ];
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-workspace-deploy-"));
  execFile = vi.fn(((_cmd, args, options) => {
    if (Array.isArray(args) && args[0] === "--filter") {
      const preset = (options as { env?: NodeJS.ProcessEnv } | undefined)?.env
        ?.NITRO_PRESET;
      if (preset === "vercel") {
        writeVercelAppBuildOutput(
          tmpDir,
          String(args[1]),
          (options as { env?: NodeJS.ProcessEnv }).env ?? {},
        );
      } else {
        writeAppBuildOutput(tmpDir, String(args[1]));
      }
    }
    return Buffer.from("");
  }) as typeof execFileSync);
  previousAppBasePath = process.env.APP_BASE_PATH;
  previousAppUrl = process.env.APP_URL;
  previousA2ASecret = process.env.A2A_SECRET;
  previousBetterAuthUrl = process.env.BETTER_AUTH_URL;
  previousDeployUrl = process.env.DEPLOY_URL;
  previousUrl = process.env.URL;
  previousCfPages = process.env.CF_PAGES;
  previousDatabaseUrl = process.env.DATABASE_URL;
  previousUnpooledDatabaseUrl = process.env.NETLIFY_DATABASE_URL_UNPOOLED;
  previousNetlify = process.env.NETLIFY;
  previousNetlifyLocal = process.env.NETLIFY_LOCAL;
  previousIntegrationDurableDispatch =
    process.env.AGENT_INTEGRATION_DURABLE_DISPATCH;
  previousDisableRecurringJobs =
    process.env.AGENT_NATIVE_DISABLE_RECURRING_JOBS;
  previousNitroPreset = process.env.NITRO_PRESET;
  previousVercel = process.env.VERCEL;
  previousVercelEnv = process.env.VERCEL_ENV;
  previousVercelUrl = process.env.VERCEL_URL;
  previousVercelBranchUrl = process.env.VERCEL_BRANCH_URL;
  previousVercelProjectProductionUrl =
    process.env.VERCEL_PROJECT_PRODUCTION_URL;
  previousViteWorkspaceAppsJson =
    process.env.VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON;
  previousViteAgentNativeFeedbackUrl =
    process.env.VITE_AGENT_NATIVE_FEEDBACK_URL;
  previousViteAppBasePath = process.env.VITE_APP_BASE_PATH;
  previousViteWorkspaceAppAudience =
    process.env.VITE_AGENT_NATIVE_WORKSPACE_APP_AUDIENCE;
  previousViteWorkspaceAppProtectedPaths =
    process.env.VITE_AGENT_NATIVE_WORKSPACE_APP_PROTECTED_PATHS;
  previousViteWorkspaceAppPublicPaths =
    process.env.VITE_AGENT_NATIVE_WORKSPACE_APP_PUBLIC_PATHS;
  previousViteWorkspaceGatewayUrl = process.env.VITE_WORKSPACE_GATEWAY_URL;
  previousViteWorkspaceOAuthOrigin = process.env.VITE_WORKSPACE_OAUTH_ORIGIN;
  previousWorkspaceAppAudience =
    process.env.AGENT_NATIVE_WORKSPACE_APP_AUDIENCE;
  previousWorkspaceAppProtectedPaths =
    process.env.AGENT_NATIVE_WORKSPACE_APP_PROTECTED_PATHS;
  previousWorkspaceAppPublicPaths =
    process.env.AGENT_NATIVE_WORKSPACE_APP_PUBLIC_PATHS;
  previousWorkspaceGatewayUrl = process.env.WORKSPACE_GATEWAY_URL;
  previousWorkspaceOAuthOrigin = process.env.WORKSPACE_OAUTH_ORIGIN;
  previousWorkspaceAppsJson = process.env.AGENT_NATIVE_WORKSPACE_APPS_JSON;
  previousOrgDirectoryUrl = process.env.AGENT_NATIVE_ORG_DIRECTORY_URL;
  previousFrameworkRoutePrefix =
    process.env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX;
  previousDurableBackground = process.env.AGENT_CHAT_DURABLE_BACKGROUND;
  delete process.env.APP_BASE_PATH;
  delete process.env.APP_URL;
  delete process.env.A2A_SECRET;
  delete process.env.BETTER_AUTH_URL;
  delete process.env.DEPLOY_URL;
  delete process.env.URL;
  delete process.env.CF_PAGES;
  delete process.env.DATABASE_URL;
  delete process.env.NETLIFY_DATABASE_URL_UNPOOLED;
  delete process.env.NETLIFY;
  delete process.env.NETLIFY_LOCAL;
  delete process.env.AGENT_INTEGRATION_DURABLE_DISPATCH;
  delete process.env.AGENT_NATIVE_DISABLE_RECURRING_JOBS;
  delete process.env.NITRO_PRESET;
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  delete process.env.VERCEL_URL;
  delete process.env.VERCEL_BRANCH_URL;
  delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
  delete process.env.VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON;
  delete process.env.VITE_AGENT_NATIVE_FEEDBACK_URL;
  delete process.env.VITE_APP_BASE_PATH;
  delete process.env.VITE_AGENT_NATIVE_WORKSPACE_APP_AUDIENCE;
  delete process.env.VITE_AGENT_NATIVE_WORKSPACE_APP_PROTECTED_PATHS;
  delete process.env.VITE_AGENT_NATIVE_WORKSPACE_APP_PUBLIC_PATHS;
  delete process.env.VITE_WORKSPACE_GATEWAY_URL;
  delete process.env.VITE_WORKSPACE_OAUTH_ORIGIN;
  delete process.env.AGENT_NATIVE_WORKSPACE_APP_AUDIENCE;
  delete process.env.AGENT_NATIVE_WORKSPACE_APP_PROTECTED_PATHS;
  delete process.env.AGENT_NATIVE_WORKSPACE_APP_PUBLIC_PATHS;
  delete process.env.WORKSPACE_GATEWAY_URL;
  delete process.env.WORKSPACE_OAUTH_ORIGIN;
  delete process.env.AGENT_NATIVE_WORKSPACE_APPS_JSON;
  delete process.env.AGENT_NATIVE_ORG_DIRECTORY_URL;
  delete process.env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX;
  delete process.env.AGENT_CHAT_DURABLE_BACKGROUND;
});

afterEach(() => {
  vi.unstubAllEnvs();
  delete (globalThis as Record<PropertyKey, unknown>)[
    INVALID_DIRECTORY_BASE_LOG
  ];
  restoreEnv("APP_BASE_PATH", previousAppBasePath);
  restoreEnv("APP_URL", previousAppUrl);
  restoreEnv("A2A_SECRET", previousA2ASecret);
  restoreEnv("BETTER_AUTH_URL", previousBetterAuthUrl);
  restoreEnv("DEPLOY_URL", previousDeployUrl);
  restoreEnv("URL", previousUrl);
  restoreEnv("CF_PAGES", previousCfPages);
  restoreEnv("DATABASE_URL", previousDatabaseUrl);
  restoreEnv("NETLIFY_DATABASE_URL_UNPOOLED", previousUnpooledDatabaseUrl);
  restoreEnv("NETLIFY", previousNetlify);
  restoreEnv("NETLIFY_LOCAL", previousNetlifyLocal);
  restoreEnv(
    "AGENT_INTEGRATION_DURABLE_DISPATCH",
    previousIntegrationDurableDispatch,
  );
  restoreEnv(
    "AGENT_NATIVE_DISABLE_RECURRING_JOBS",
    previousDisableRecurringJobs,
  );
  restoreEnv("NITRO_PRESET", previousNitroPreset);
  restoreEnv("VERCEL", previousVercel);
  restoreEnv("VERCEL_ENV", previousVercelEnv);
  restoreEnv("VERCEL_URL", previousVercelUrl);
  restoreEnv("VERCEL_BRANCH_URL", previousVercelBranchUrl);
  restoreEnv(
    "VERCEL_PROJECT_PRODUCTION_URL",
    previousVercelProjectProductionUrl,
  );
  restoreEnv(
    "VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON",
    previousViteWorkspaceAppsJson,
  );
  restoreEnv(
    "VITE_AGENT_NATIVE_FEEDBACK_URL",
    previousViteAgentNativeFeedbackUrl,
  );
  restoreEnv("VITE_APP_BASE_PATH", previousViteAppBasePath);
  restoreEnv(
    "VITE_AGENT_NATIVE_WORKSPACE_APP_AUDIENCE",
    previousViteWorkspaceAppAudience,
  );
  restoreEnv(
    "VITE_AGENT_NATIVE_WORKSPACE_APP_PROTECTED_PATHS",
    previousViteWorkspaceAppProtectedPaths,
  );
  restoreEnv(
    "VITE_AGENT_NATIVE_WORKSPACE_APP_PUBLIC_PATHS",
    previousViteWorkspaceAppPublicPaths,
  );
  restoreEnv("VITE_WORKSPACE_GATEWAY_URL", previousViteWorkspaceGatewayUrl);
  restoreEnv("VITE_WORKSPACE_OAUTH_ORIGIN", previousViteWorkspaceOAuthOrigin);
  restoreEnv(
    "AGENT_NATIVE_WORKSPACE_APP_AUDIENCE",
    previousWorkspaceAppAudience,
  );
  restoreEnv(
    "AGENT_NATIVE_WORKSPACE_APP_PROTECTED_PATHS",
    previousWorkspaceAppProtectedPaths,
  );
  restoreEnv(
    "AGENT_NATIVE_WORKSPACE_APP_PUBLIC_PATHS",
    previousWorkspaceAppPublicPaths,
  );
  restoreEnv("WORKSPACE_GATEWAY_URL", previousWorkspaceGatewayUrl);
  restoreEnv("WORKSPACE_OAUTH_ORIGIN", previousWorkspaceOAuthOrigin);
  restoreEnv("AGENT_NATIVE_WORKSPACE_APPS_JSON", previousWorkspaceAppsJson);
  restoreEnv("AGENT_NATIVE_ORG_DIRECTORY_URL", previousOrgDirectoryUrl);
  restoreEnv(
    "AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX",
    previousFrameworkRoutePrefix,
  );
  restoreEnv("AGENT_CHAT_DURABLE_BACKGROUND", previousDurableBackground);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("workspace deploy", () => {
  it("reports its progress and keeps app builds from reporting for themselves", async () => {
    makeWorkspaceApp(tmpDir, "dispatch");
    const progress: Array<{ step: string; preset?: string }> = [];

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      args: ["--preset=netlify", "--build-only"],
      execFile: execFile as typeof execFileSync,
      onProgress: (update) => progress.push(update),
    });

    expect(progress).toEqual([
      { step: "build", preset: "netlify" },
      { step: "package" },
    ]);
    expect(buildCallForApp("dispatch")?.env).toMatchObject({
      [WORKSPACE_DEPLOY_BUILD_ENV]: "1",
    });
  });

  it("preserves an explicitly configured hosted feedback URL", async () => {
    process.env.VITE_AGENT_NATIVE_FEEDBACK_URL =
      "https://feedback.example.com/f/workspace/form-id";
    makeWorkspaceApp(tmpDir, "dispatch");

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      args: ["--preset=netlify", "--build-only"],
      execFile: execFile as typeof execFileSync,
    });

    expect(buildCallForApp("dispatch")?.env).toMatchObject({
      VITE_AGENT_NATIVE_FEEDBACK_URL:
        "https://feedback.example.com/f/workspace/form-id",
    });
  });

  it("sends / to WORKSPACE_DEFAULT_APP from the root .env while keeping Dispatch redirects", async () => {
    const previous = process.env.WORKSPACE_DEFAULT_APP;
    delete process.env.WORKSPACE_DEFAULT_APP;
    try {
      makeWorkspaceApp(tmpDir, "dispatch");
      makeWorkspaceApp(tmpDir, "programs");
      fs.writeFileSync(
        path.join(tmpDir, ".env"),
        "WORKSPACE_DEFAULT_APP=programs\n",
      );

      await runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        preset: "netlify",
        buildOnly: true,
        execFile: execFile as typeof execFileSync,
      });
      const redirects = fs.readFileSync(
        path.join(tmpDir, "dist", "_redirects"),
        "utf-8",
      );
      const lines = redirects.split("\n");
      expect(lines).toContain("/ /programs/ 302");
      expect(lines).not.toContain("/ /dispatch/overview 302");
      expect(redirects).toContain("/dispatch /dispatch/overview 302");
      expect(redirects).toContain("/dispatch/ /dispatch/overview 302");

      await runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        preset: "vercel",
        buildOnly: true,
        execFile: execFile as typeof execFileSync,
      });
      const config = JSON.parse(
        fs.readFileSync(
          path.join(tmpDir, ".vercel", "output", "config.json"),
          "utf-8",
        ),
      );
      expect(config.routes).toContainEqual({
        src: "/",
        status: 302,
        headers: { Location: "/programs/" },
      });
      expect(config.routes).toContainEqual({
        src: "/dispatch",
        status: 302,
        headers: { Location: "/dispatch/overview" },
      });
    } finally {
      restoreEnv("WORKSPACE_DEFAULT_APP", previous);
    }
  });

  it("omits an empty framework route prefix and forwards a configured prefix", async () => {
    makeWorkspaceApp(tmpDir, "dispatch");
    process.env.AGENT_CHAT_DURABLE_BACKGROUND = "true";
    process.env.AGENT_INTEGRATION_DURABLE_DISPATCH = "true";

    let importId = 0;
    const assertRuntimePrefix = async (
      entry: string,
      expectedPrefix: string | undefined,
    ) => {
      if (expectedPrefix) {
        delete process.env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX;
      } else {
        process.env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX = "";
      }
      await import(
        `${pathToFileURL(entry).href}?t=${Date.now()}-${importId++}`
      );
      if (expectedPrefix) {
        expect(
          process.env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX,
        ).toBe(expectedPrefix);
      } else {
        expect(process.env).not.toHaveProperty(
          "AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX",
        );
      }
    };

    const netlifyEntries = [
      path.join(
        tmpDir,
        ".netlify",
        "functions-internal",
        "dispatch-server",
        "dispatch-server.mjs",
      ),
      path.join(
        tmpDir,
        ".netlify",
        "functions-internal",
        "dispatch-agent-background",
        "dispatch-agent-background.mjs",
      ),
      path.join(
        tmpDir,
        ".netlify",
        "functions-internal",
        "dispatch-integration-recovery",
        "dispatch-integration-recovery.mjs",
      ),
    ];

    for (const configuredPrefix of ["  ", " /_platform "]) {
      process.env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX =
        configuredPrefix;
      const expectedPrefix = configuredPrefix.trim() || undefined;
      execFile.mockClear();
      await runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        preset: "netlify",
        buildOnly: true,
        execFile: execFile as typeof execFileSync,
      });

      const netlifyBuildEnv = buildCallForApp("dispatch")?.env;
      if (expectedPrefix) {
        expect(
          netlifyBuildEnv?.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX,
        ).toBe(expectedPrefix);
      } else {
        expect(netlifyBuildEnv).not.toHaveProperty(
          "AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX",
        );
      }
      for (const entry of netlifyEntries) {
        await assertRuntimePrefix(entry, expectedPrefix);
      }

      process.env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX =
        configuredPrefix;
      execFile.mockClear();
      await runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        preset: "vercel",
        buildOnly: true,
        execFile: execFile as typeof execFileSync,
      });

      const vercelBuildEnv = buildCallForApp("dispatch")?.env;
      if (expectedPrefix) {
        expect(
          vercelBuildEnv?.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX,
        ).toBe(expectedPrefix);
      } else {
        expect(vercelBuildEnv).not.toHaveProperty(
          "AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX",
        );
      }
      await assertRuntimePrefix(
        path.join(
          tmpDir,
          ".vercel",
          "output",
          "functions",
          "dispatch-server.func",
          "index.mjs",
        ),
        expectedPrefix,
      );
      // A custom prefix 404s `/_agent-native/*`, so the cron must name the
      // public path or the sweep never runs.
      const vercelConfig = JSON.parse(
        fs.readFileSync(
          path.join(tmpDir, ".vercel", "output", "config.json"),
          "utf-8",
        ),
      );
      expect(vercelConfig.crons).toEqual([
        {
          path: `/dispatch${expectedPrefix ?? "/_agent-native"}/jobs/_process-sweep`,
          schedule: "* * * * *",
        },
      ]);
    }
  });

  // An app build can resolve the prefix from config files the workspace build
  // never reads, so each cron must come from the app's own build.
  it("schedules the sweep path each Vercel app build resolved", async () => {
    makeWorkspaceApp(tmpDir, "alpha");
    delete process.env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX;
    execFile.mockImplementation(((_cmd, args, options) => {
      writeVercelAppBuildOutput(tmpDir, String(args[1]), {
        ...(options as { env?: NodeJS.ProcessEnv }).env,
        AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX: "/_framework",
      });
      return Buffer.from("");
    }) as typeof execFileSync);

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "vercel",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    const config = JSON.parse(
      fs.readFileSync(
        path.join(tmpDir, ".vercel", "output", "config.json"),
        "utf-8",
      ),
    );
    expect(config.crons).toEqual([
      { path: "/alpha/_framework/jobs/_process-sweep", schedule: "* * * * *" },
    ]);
  });

  it("fails the build when a Vercel app build scheduled no sweep", async () => {
    makeWorkspaceApp(tmpDir, "alpha");
    execFile.mockImplementation(((_cmd, args, options) => {
      writeVercelAppBuildOutput(
        tmpDir,
        String(args[1]),
        (options as { env?: NodeJS.ProcessEnv }).env ?? {},
      );
      fs.writeFileSync(
        path.join(tmpDir, "apps", "alpha", ".vercel", "output", "config.json"),
        JSON.stringify({ version: 3 }),
      );
      return Buffer.from("");
    }) as typeof execFileSync);

    await expect(
      runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        preset: "vercel",
        buildOnly: true,
        execFile: execFile as typeof execFileSync,
      }),
    ).rejects.toThrow("Expected one recurring-jobs sweep cron under /alpha");
  });

  it("keeps one short immutable-asset route for a Vercel app with thousands of assets", async () => {
    makeWorkspaceApp(tmpDir, "alpha");
    execFile.mockImplementation(((_cmd, args, options) => {
      writeVercelAppBuildOutput(
        tmpDir,
        String(args[1]),
        (options as { env?: NodeJS.ProcessEnv }).env ?? {},
      );
      const assetsDir = path.join(
        tmpDir,
        "apps",
        "alpha",
        ".vercel",
        "output",
        "static",
        "alpha",
        "assets",
      );
      for (let i = 0; i < 3000; i++) {
        fs.writeFileSync(
          path.join(assetsDir, `chunk${i}-${String(i).padStart(8, "0")}.js`),
          "export {};",
        );
      }
      return Buffer.from("");
    }) as typeof execFileSync);

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "vercel",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    const config = JSON.parse(
      fs.readFileSync(
        path.join(tmpDir, ".vercel", "output", "config.json"),
        "utf-8",
      ),
    );
    expect(config.routes.length).toBeLessThanOrEqual(2048);
    for (const route of config.routes) {
      expect(route.src?.length ?? 0).toBeLessThanOrEqual(4096);
    }
    expect(
      config.routes.filter(
        (route: { headers?: Record<string, string> }) =>
          route.headers?.["cache-control"] === IMMUTABLE_ASSET_CACHE_CONTROL,
      ),
    ).toEqual([
      expect.objectContaining({
        src: IMMUTABLE_ASSET_PATH_PATTERN.replace(
          "^/assets/",
          "^/alpha/assets/",
        ),
      }),
    ]);
  });

  it("rejects database app access before building isolated-auth apps", async () => {
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ACCESS_STORE", "database");
    fs.writeFileSync(
      path.join(tmpDir, "agent-native.mts"),
      'export default { deployment: { workspace: { appsDirectory: ".", authMode: "isolated" } } };',
    );
    await expect(
      runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        args: ["--preset=netlify", "--build-only"],
        execFile: execFile as typeof execFileSync,
      }),
    ).rejects.toThrow("shared workspace authentication");
    expect(execFile).not.toHaveBeenCalled();
  });

  it("builds direct-child apps with isolated workspace auth", async () => {
    const appDir = path.join(tmpDir, "account-tiering");
    fs.mkdirSync(appDir, { recursive: true });
    fs.writeFileSync(
      path.join(appDir, "package.json"),
      JSON.stringify({
        name: "account-tiering",
        displayName: "Account Tiering",
        scripts: { build: "agent-native build" },
      }),
    );
    fs.writeFileSync(
      path.join(tmpDir, "agent-native.mts"),
      'export default { deployment: { workspace: { appsDirectory: ".", authMode: "isolated" } } };\n',
    );

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      args: ["--preset=netlify", "--build-only"],
      execFile: execFile as typeof execFileSync,
    });

    expect(buildCallForApp("account-tiering")?.env).toMatchObject({
      AGENT_NATIVE_WORKSPACE_AUTH_MODE: "isolated",
      VITE_AGENT_NATIVE_WORKSPACE_AUTH_MODE: "isolated",
      APP_BASE_PATH: "/account-tiering",
    });
    expect(
      fs.existsSync(
        path.join(
          tmpDir,
          ".netlify",
          "functions-internal",
          "account-tiering-server",
          "account-tiering-server.mjs",
        ),
      ),
    ).toBe(true);
    expect(
      fs.readFileSync(
        path.join(
          tmpDir,
          ".netlify",
          "functions-internal",
          "account-tiering-server",
          "account-tiering-server.mjs",
        ),
        "utf8",
      ),
    ).toContain('AGENT_NATIVE_WORKSPACE_AUTH_MODE: "isolated"');
  });

  it("routes embedded HTML and PCK assets without replacing the app root shell", async () => {
    makeWorkspaceApp(tmpDir, "dispatch");
    execFile.mockImplementation(((_cmd, args) => {
      const app = String(args[1]);
      writeAppBuildOutput(tmpDir, app);
      const publicDir = path.join(tmpDir, "apps", app, "dist", app);
      const rendererDir = path.join(publicDir, "living-world", "godot");
      fs.mkdirSync(rendererDir, { recursive: true });
      fs.writeFileSync(path.join(publicDir, "index.html"), "root shell");
      fs.writeFileSync(path.join(rendererDir, "index.html"), "renderer entry");
      fs.writeFileSync(path.join(rendererDir, "index.pck"), "renderer payload");
      return Buffer.from("");
    }) as typeof execFileSync);

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      args: ["--preset=netlify", "--build-only"],
      execFile: execFile as typeof execFileSync,
    });

    const redirects = fs.readFileSync(
      path.join(tmpDir, "dist", "_redirects"),
      "utf8",
    );
    for (const file of ["index.html", "index.pck"]) {
      const publicPath = `/dispatch/living-world/godot/${file}`;
      expect(redirects).toContain(
        `${publicPath} /_workspace_static${publicPath} 200`,
      );
    }
    expect(redirects).not.toContain(
      "/dispatch/index.html /_workspace_static/dispatch/index.html 200",
    );

    const entry = await import(
      pathToFileURL(
        path.join(
          tmpDir,
          ".netlify",
          "functions-internal",
          "dispatch-server",
          "dispatch-server.mjs",
        ),
      ).href
    );
    expect(entry.config.excludedPath).toContain(
      "/dispatch/living-world/godot/index.html",
    );
    expect(entry.config.excludedPath).toContain(
      "/dispatch/living-world/godot/index.pck",
    );
    expect(entry.config.excludedPath).not.toContain("/dispatch/index.html");
  });

  it.each([
    { app: "assets", mounted: true },
    { app: "starter", mounted: true },
    { app: "starter", mounted: false },
  ])(
    "preserves Netlify client files for $app (mounted=$mounted)",
    async ({ app, mounted }) => {
      makeWorkspaceApp(tmpDir, app);
      execFile.mockImplementation(((_cmd, args) => {
        const name = String(args[1]);
        writeAppBuildOutput(tmpDir, name);
        if (!mounted) {
          const dist = path.join(tmpDir, "apps", name, "dist");
          const unmounted = path.join(tmpDir, "unmounted-output");
          fs.rmSync(path.join(dist, name, name), {
            recursive: true,
            force: true,
          });
          fs.renameSync(path.join(dist, name), unmounted);
          fs.rmSync(dist, { recursive: true, force: true });
          fs.renameSync(unmounted, dist);
        }
        return Buffer.from("");
      }) as typeof execFileSync);

      await runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        args: ["--preset=netlify", "--build-only"],
        execFile: execFile as typeof execFileSync,
      });

      const target = path.join(tmpDir, "dist", "_workspace_static", app);
      for (const file of ["app.js", "app-aB12_cdE.js"]) {
        expect(fs.readFileSync(path.join(target, "assets", file), "utf8")).toBe(
          "export {};",
        );
      }
      expect(fs.readFileSync(path.join(target, "favicon.svg"), "utf8")).toBe(
        "<svg></svg>",
      );
      expect(
        fs.readFileSync(path.join(tmpDir, "dist", "_redirects"), "utf8"),
      ).toContain(
        `/${app}/assets/* /_workspace_static/${app}/assets/:splat 200`,
      );
      if (app !== "assets") {
        expect(fs.existsSync(path.join(target, app))).toBe(false);
      }
    },
  );

  it("collects Netlify static assets, functions, and redirects for a workspace", async () => {
    vi.stubEnv("AGENT_NATIVE_BUILD_ID", "a".repeat(40));
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ACCESS_STORE", "database");
    makeWorkspaceApp(tmpDir, "dispatch");
    makeWorkspaceApp(tmpDir, "starter");

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      args: ["--preset=netlify", "--build-only"],
      execFile: execFile as typeof execFileSync,
    });

    const calls = execFile.mock.calls;
    expect(calls).toHaveLength(2);

    const dispatchCall = buildCallForApp("dispatch");
    expect(dispatchCall?.env).toMatchObject({
      NITRO_PRESET: "netlify",
      APP_BASE_PATH: "/dispatch",
      VITE_APP_BASE_PATH: "/dispatch",
      VITE_AGENT_NATIVE_FEEDBACK_URL:
        "https://forms.agent-native.com/f/agent-native-feedback/_16ewV",
      VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON:
        dispatchCall?.env?.AGENT_NATIVE_WORKSPACE_APPS_JSON,
    });
    expect(
      JSON.parse(dispatchCall?.env?.AGENT_NATIVE_WORKSPACE_APPS_JSON ?? "[]"),
    ).toEqual([
      {
        id: "dispatch",
        name: "Dispatch",
        description: "",
        path: "/dispatch",
        homePath: "/home",
        isDispatch: true,
        audience: "internal",
        publicPaths: [],
        protectedPaths: [],
      },
      {
        id: "starter",
        name: "Starter",
        description: "",
        path: "/starter",
        homePath: "/home",
        isDispatch: false,
        audience: "internal",
        publicPaths: [],
        protectedPaths: [],
      },
    ]);

    const starterCall = buildCallForApp("starter");
    expect(starterCall?.env).toMatchObject({
      NITRO_PRESET: "netlify",
      APP_BASE_PATH: "/starter",
      VITE_APP_BASE_PATH: "/starter",
    });

    expect(
      fs.existsSync(
        path.join(
          tmpDir,
          "dist",
          "_workspace_static",
          "dispatch",
          "assets",
          "app.js",
        ),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(
          tmpDir,
          "dist",
          "_workspace_static",
          "starter",
          "assets",
          "app.js",
        ),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(
          tmpDir,
          "dist",
          "_workspace_static",
          "starter",
          "favicon.svg",
        ),
      ),
    ).toBe(true);
    expect(fs.existsSync(path.join(tmpDir, "dist", "dispatch"))).toBe(false);
    expect(fs.existsSync(path.join(tmpDir, "dist", "starter"))).toBe(false);
    expect(
      fs.existsSync(
        path.join(
          tmpDir,
          "dist",
          "_workspace_static",
          "dispatch",
          "dispatch",
          "assets",
          "app.js",
        ),
      ),
    ).toBe(false);
    expect(
      fs.existsSync(
        path.join(tmpDir, "dist", "_workspace_static", "dispatch", "dispatch"),
      ),
    ).toBe(false);
    expect(
      fs.existsSync(
        path.join(
          tmpDir,
          ".netlify",
          "functions-internal",
          "dispatch-server",
          "dispatch-server.mjs",
        ),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(
          tmpDir,
          ".netlify",
          "functions-internal",
          "starter-server",
          "starter-server.mjs",
        ),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(
          tmpDir,
          ".netlify",
          "functions-internal",
          "dispatch-server",
          "main.mjs",
        ),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(
          tmpDir,
          ".netlify",
          "functions-internal",
          "dispatch-server",
          "server.mjs",
        ),
      ),
    ).toBe(false);

    const dispatchManifest = JSON.parse(
      fs.readFileSync(
        path.join(
          tmpDir,
          ".netlify",
          "functions-internal",
          "dispatch-server",
          ".agent-native",
          "workspace-apps.json",
        ),
        "utf-8",
      ),
    );
    expect(dispatchManifest).toEqual({
      version: 1,
      apps: [
        {
          id: "dispatch",
          name: "Dispatch",
          description: "",
          path: "/dispatch",
          homePath: "/home",
          isDispatch: true,
          audience: "internal",
          publicPaths: [],
          protectedPaths: [],
        },
        {
          id: "starter",
          name: "Starter",
          description: "",
          path: "/starter",
          homePath: "/home",
          isDispatch: false,
          audience: "internal",
          publicPaths: [],
          protectedPaths: [],
        },
      ],
    });

    const dispatchServer = fs.readFileSync(
      path.join(
        tmpDir,
        ".netlify",
        "functions-internal",
        "dispatch-server",
        "dispatch-server.mjs",
      ),
      "utf-8",
    );
    expect(dispatchServer).toContain('const basePath = "/dispatch";');
    expect(dispatchServer).toContain("x-agent-native-build-sha");
    expect(dispatchServer).toContain("a".repeat(40));
    expect(dispatchServer).toContain(
      'AGENT_NATIVE_WORKSPACE_APP_ACCESS_STORE ??= "database";',
    );
    vi.unstubAllEnvs();
    expect(dispatchServer).toContain("Object.assign(processRef.env");
    expect(dispatchServer).toContain('AGENT_NATIVE_WORKSPACE: "1"');
    expect(dispatchServer).toContain("APP_BASE_PATH: basePath");
    expect(dispatchServer).toContain('VITE_AGENT_NATIVE_WORKSPACE: "1"');
    expect(dispatchServer).toContain("AGENT_NATIVE_WORKSPACE_APPS_JSON");
    expect(dispatchServer).toContain("AGENT_NATIVE_ORG_DIRECTORY_URL");
    expect(dispatchServer).toContain('\\"path\\":\\"/starter\\"');
    expect(dispatchServer).toContain('await import("./main.mjs")');
    expect(dispatchServer).toContain(
      'path: ["/_agent-native/*","/.well-known/*","/dispatch","/dispatch.data","/dispatch/*"]',
    );
    expect(dispatchServer).toContain('"/dispatch/assets/*"');
    expect(dispatchServer).toContain('"/dispatch/favicon.svg"');
    expect(dispatchServer).toContain('"/dispatch/manifest.json"');
    expect(dispatchServer).toContain('"/dispatch/robots.txt"');
    expect(dispatchServer).toContain('"/dispatch/site.webmanifest"');
    expect(dispatchServer).not.toContain('"/dispatch/*.json"');
    expect(dispatchServer).not.toContain('"/dispatch/*.svg"');
    expect(dispatchServer).toContain('"/.netlify/*"');
    // Netlify resolves overlapping function paths by function name, so
    // dispatch-server must not also claim starter's discovery paths.
    for (const discoveryPath of [
      "/.well-known/oauth-authorization-server/starter",
      "/.well-known/openid-configuration/starter",
      "/.well-known/oauth-protected-resource/starter",
      "/.well-known/oauth-protected-resource/starter/*",
    ]) {
      expect(dispatchServer).toContain(`"${discoveryPath}"`);
    }
    expect(dispatchServer).not.toContain(
      '"/.well-known/oauth-authorization-server/dispatch"',
    );
    expect(dispatchServer).toContain("preferStatic: false");

    const starterServer = fs.readFileSync(
      path.join(
        tmpDir,
        ".netlify",
        "functions-internal",
        "starter-server",
        "starter-server.mjs",
      ),
      "utf-8",
    );
    expect(starterServer).toContain(
      'path: ["/starter","/starter.data","/starter/*","/.well-known/oauth-authorization-server/starter","/.well-known/openid-configuration/starter","/.well-known/oauth-protected-resource/starter","/.well-known/oauth-protected-resource/starter/*"]',
    );
    expect(starterServer).toContain("normalizeBasePathArgs");
    expect(starterServer).toContain('"/starter/assets/*"');
    expect(starterServer).toContain('"/starter/feed.xml"');
    expect(starterServer).toContain('"/starter/favicon.svg"');
    expect(starterServer).toContain('"/starter/icon-192.png"');
    expect(starterServer).toContain('"/starter/site.webmanifest"');
    expect(starterServer).not.toContain('"/starter/*.json"');
    expect(starterServer).not.toContain('"/starter/*.webmanifest"');
    expect(starterServer).toContain("preferStatic: false");

    const dispatchModule = await import(
      `${
        pathToFileURL(
          path.join(
            tmpDir,
            ".netlify",
            "functions-internal",
            "dispatch-server",
            "dispatch-server.mjs",
          ),
        ).href
      }?t=${Date.now()}`
    );
    process.env.APP_BASE_PATH = "/wrong";
    process.env.VITE_APP_BASE_PATH = "/wrong";
    process.env.VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON = "[]";
    await dispatchModule.default();
    // oracle-change: the mounted Dispatch index now follows the sibling-app request contract.
    const dispatchRootResponse = await dispatchModule.default(
      new Request("https://example.test/dispatch"),
    );
    expect(await dispatchRootResponse.text()).toBe(
      "https://example.test/dispatch//",
    );
    expect(process.env.APP_BASE_PATH).toBe("/dispatch");
    expect(process.env.VITE_APP_BASE_PATH).toBe("/dispatch");
    expect(process.env.VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON).toBe(
      process.env.AGENT_NATIVE_WORKSPACE_APPS_JSON,
    );
    expect(
      JSON.parse(process.env.AGENT_NATIVE_WORKSPACE_APPS_JSON ?? "[]").map(
        (app: { id: string; path: string }) => [app.id, app.path],
      ),
    ).toEqual([
      ["dispatch", "/dispatch"],
      ["starter", "/starter"],
    ]);

    const starterModule = await import(
      `${
        pathToFileURL(
          path.join(
            tmpDir,
            ".netlify",
            "functions-internal",
            "starter-server",
            "starter-server.mjs",
          ),
        ).href
      }?t=${Date.now()}-starter`
    );
    const starterResponse = await starterModule.default(
      new Request("https://example.test/starter"),
    );
    expect(await starterResponse.text()).toBe("https://example.test/starter//");
    const starterDataResponse = await starterModule.default(
      new Request("https://example.test/starter.data?_routes=root"),
    );
    expect(await starterDataResponse.text()).toBe(
      "https://example.test/starter/.data?_routes=root",
    );

    const redirects = fs.readFileSync(
      path.join(tmpDir, "dist", "_redirects"),
      "utf-8",
    );
    expect(redirects).toContain(
      "/dispatch/assets/* /_workspace_static/dispatch/assets/:splat 200",
    );
    expect(redirects).toContain(
      "/dispatch/favicon.svg /_workspace_static/dispatch/favicon.svg 200",
    );
    expect(redirects).toContain(
      "/dispatch/manifest.json /_workspace_static/dispatch/manifest.json 200",
    );
    expect(redirects).toContain(
      "/dispatch/robots.txt /_workspace_static/dispatch/robots.txt 200",
    );
    expect(redirects).toContain(
      "/starter/feed.xml /_workspace_static/starter/feed.xml 200",
    );
    expect(redirects).toContain(
      "/starter/icon-192.png /_workspace_static/starter/icon-192.png 200",
    );
    expect(redirects).toContain(
      "/starter/poster.avif /_workspace_static/starter/poster.avif 200",
    );
    expect(redirects).toContain(
      "/starter/site.webmanifest /_workspace_static/starter/site.webmanifest 200",
    );
    expect(redirects).not.toContain("/:file.json");
    expect(redirects).not.toContain("/:file.svg");
    expect(redirects).not.toContain("/:file.webmanifest");
    expect(redirects).toContain(
      "/_agent-native/* /.netlify/functions/dispatch-server 200",
    );
    expect(redirects).toContain(
      "/.well-known/* /.netlify/functions/dispatch-server 200",
    );
    expect(redirects).toContain(
      "/.well-known/oauth-authorization-server/starter /.netlify/functions/starter-server 200",
    );
    expect(redirects).toContain(
      "/.well-known/oauth-protected-resource/starter/* /.netlify/functions/starter-server 200",
    );
    expect(
      redirects.indexOf(
        "/.well-known/oauth-authorization-server/starter /.netlify/functions/starter-server 200",
      ),
    ).toBeLessThan(
      redirects.indexOf(
        "/.well-known/* /.netlify/functions/dispatch-server 200",
      ),
    );
    expect(redirects).toContain("/favicon.ico /dispatch/favicon.ico 302");
    expect(redirects).toContain("/ /dispatch/overview 302");
    expect(redirects).toContain("/dispatch /dispatch/overview 302");
    expect(redirects).toContain("/dispatch/ /dispatch/overview 302");
    expect(redirects).toContain("/login /dispatch/login 302");
    expect(redirects).toContain("/signup /dispatch/signup 302");
    expect(redirects).toContain("/apps /dispatch/apps 302");
    expect(redirects).toContain("/apps/new-app /dispatch/new-app 302");
    expect(redirects).toContain("/apps/* /dispatch/apps/:splat 302");
    expect(redirects).toContain("/new-app /dispatch/new-app 302");
    expect(redirects).toContain("/approval /dispatch/approval 302");
    expect(redirects).toContain("/extensions /dispatch/extensions 302");
    expect(redirects).toContain("/thread-debug /dispatch/thread-debug 302");
    expect(redirects).not.toMatch(/^\/dispatch\/\* .* 200$/m);
    expect(redirects).not.toMatch(/^\/starter .* 200$/m);
    expect(redirects).not.toMatch(/^\/starter\/\* .* 200$/m);
    expect(redirects).not.toContain("!");
    expect(redirects).not.toMatch(
      /^\/\* \/.netlify\/functions\/dispatch-server 200$/m,
    );
    expect(redirects).not.toContain(
      "/unknown /.netlify/functions/dispatch-server",
    );
    const headers = fs.readFileSync(
      path.join(tmpDir, "dist", "_headers"),
      "utf-8",
    );
    expect(headers).toContain("/dispatch/assets/app-aB12_cdE.js");
    expect(headers).toContain(
      "/_workspace_static/dispatch/assets/app-aB12_cdE.js",
    );
    expect(headers).toContain("/starter/assets/app-aB12_cdE.js");
    expect(headers).toContain(
      `cache-control: ${IMMUTABLE_ASSET_CACHE_CONTROL}`,
    );
    expect(headers).toContain(
      `cdn-cache-control: ${IMMUTABLE_ASSET_CACHE_CONTROL}`,
    );
    expect(headers).toContain(
      `netlify-cdn-cache-control: ${IMMUTABLE_ASSET_CACHE_CONTROL}`,
    );
    // Panels in MCP hosts import these chunks from the host's sandbox origin.
    expect(headers).toContain("access-control-allow-origin: *");
    expect(headers).not.toContain("/dispatch/assets/app.js\n");
    expect(fs.existsSync(path.join(tmpDir, "dist", "_routes.json"))).toBe(
      false,
    );
    expect(fs.existsSync(path.join(tmpDir, "dist", "_worker.js"))).toBe(false);
  });

  it("writes a directory root page without redirecting the workspace root", async () => {
    makeWorkspaceApp(tmpDir, "alpha");
    makeWorkspaceApp(tmpDir, "beta");
    fs.writeFileSync(
      path.join(tmpDir, "agent-native.mts"),
      'export default { deployment: { workspace: { rootPage: "directory" } } };\n',
    );

    for (const preset of ["netlify", "vercel"] as const) {
      await runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        preset,
        buildOnly: true,
        execFile: execFile as typeof execFileSync,
      });

      const outputDir =
        preset === "vercel"
          ? path.join(tmpDir, ".vercel", "output", "static")
          : path.join(tmpDir, "dist");
      const directoryPage = fs.readFileSync(
        path.join(outputDir, "index.html"),
        "utf-8",
      );
      expect(directoryPage).toContain("Pick the right app for the work ahead.");
      expect(directoryPage).toContain('href="/alpha/"');
      expect(directoryPage).toContain('href="/beta/"');

      if (preset === "netlify") {
        expect(
          fs.readFileSync(path.join(tmpDir, "dist", "_redirects"), "utf-8"),
        ).not.toContain("/ /alpha/ 302");
      }
      if (preset === "vercel") {
        const vercelConfig = JSON.parse(
          fs.readFileSync(
            path.join(tmpDir, ".vercel", "output", "config.json"),
            "utf-8",
          ),
        ) as {
          routes: Array<{ src?: string; headers?: { Location?: string } }>;
        };
        expect(vercelConfig.routes).not.toContainEqual(
          expect.objectContaining({
            src: "/",
            headers: { Location: "/alpha/" },
          }),
        );
      }
    }
  });

  it("renders Tabler icons with varied accents for Community directory apps", async () => {
    const appIds = [
      "account-expert",
      "account-tiering",
      "call-follow-up-drafter",
      "churn-early-warning",
      "demo-clip-library",
      "linkedin-icp-prospect-tracker",
      "linkedin-signal-watch",
      "outbound-in-your-voice",
      "win-loss-memo",
    ];
    for (const appId of appIds) makeWorkspaceApp(tmpDir, appId);
    fs.writeFileSync(
      path.join(tmpDir, "agent-native.mts"),
      'export default { deployment: { workspace: { rootPage: "directory" } } };\n',
    );

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "netlify",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    const directoryPage = fs.readFileSync(
      path.join(tmpDir, "dist", "index.html"),
      "utf-8",
    );
    const iconMarks = [
      ...directoryPage.matchAll(
        /<span class="app-card__mark"[^>]*>(.*?)<\/span>/gs,
      ),
    ];
    expect(iconMarks).toHaveLength(appIds.length);
    for (const [, mark] of iconMarks) expect(mark).toContain("<svg ");
    for (const appId of appIds)
      expect(directoryPage).toContain(`href="/${appId}/"`);
    for (const accent of [
      "AccentColor",
      "LinkText",
      "Mark",
      "Highlight",
      "ButtonText",
    ]) {
      expect(directoryPage).toContain(`--accent:${accent}`);
    }
  });

  it("routes the root Google OAuth callback without a Dispatch app", async () => {
    makeWorkspaceApp(tmpDir, "alpha", { displayName: "Zulu" });
    makeWorkspaceApp(tmpDir, "beta", { displayName: "Alpha" });

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "netlify",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    const redirects = fs.readFileSync(
      path.join(tmpDir, "dist", "_redirects"),
      "utf-8",
    );
    expect(redirects).toContain(
      "/_agent-native/google/callback /.netlify/functions/beta-server 200",
    );
    const alphaServer = fs.readFileSync(
      path.join(
        tmpDir,
        ".netlify",
        "functions-internal",
        "alpha-server",
        "alpha-server.mjs",
      ),
      "utf-8",
    );
    const betaServer = fs.readFileSync(
      path.join(
        tmpDir,
        ".netlify",
        "functions-internal",
        "beta-server",
        "beta-server.mjs",
      ),
      "utf-8",
    );
    expect(alphaServer).not.toContain('"/_agent-native/google/callback"');
    expect(betaServer).toContain('"/_agent-native/google/callback"');

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "vercel",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    const config = JSON.parse(
      fs.readFileSync(
        path.join(tmpDir, ".vercel", "output", "config.json"),
        "utf-8",
      ),
    );
    expect(config.routes).toContainEqual({
      src: "/_agent-native/google/callback",
      dest: "/beta-server",
    });
    expect(config.crons).toEqual(
      ["alpha", "beta"].map((app) => ({
        path: `/${app}/_agent-native/jobs/_process-sweep`,
        schedule: "* * * * *",
      })),
    );
  });

  it("propagates workspace app route access into manifests and app env", async () => {
    makeWorkspaceApp(tmpDir, "dispatch");
    makeWorkspaceApp(tmpDir, "portal", {
      audience: "public",
      publicPaths: ["/", "/pricing"],
      protectedPaths: ["/admin"],
    });

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      args: ["--preset=netlify", "--build-only"],
      execFile: execFile as typeof execFileSync,
    });

    const portalCall = buildCallForApp("portal");
    expect(portalCall?.env).toMatchObject({
      AGENT_NATIVE_WORKSPACE_APP_AUDIENCE: "public",
      AGENT_NATIVE_WORKSPACE_APP_PUBLIC_PATHS: '["/","/pricing"]',
      AGENT_NATIVE_WORKSPACE_APP_PROTECTED_PATHS: '["/admin"]',
      VITE_AGENT_NATIVE_WORKSPACE_APP_AUDIENCE: "public",
      VITE_AGENT_NATIVE_WORKSPACE_APP_PUBLIC_PATHS: '["/","/pricing"]',
      VITE_AGENT_NATIVE_WORKSPACE_APP_PROTECTED_PATHS: '["/admin"]',
    });
    const manifest = JSON.parse(
      portalCall?.env?.AGENT_NATIVE_WORKSPACE_APPS_JSON ?? "[]",
    );
    expect(manifest.find((app: any) => app.id === "portal")).toMatchObject({
      id: "portal",
      homePath: "/home",
      audience: "public",
      publicPaths: ["/", "/pricing"],
      protectedPaths: ["/admin"],
    });

    const portalServer = fs.readFileSync(
      path.join(
        tmpDir,
        ".netlify",
        "functions-internal",
        "portal-server",
        "portal-server.mjs",
      ),
      "utf-8",
    );
    expect(portalServer).toContain(
      'AGENT_NATIVE_WORKSPACE_APP_AUDIENCE: "public"',
    );
    expect(portalServer).toContain(
      'AGENT_NATIVE_WORKSPACE_APP_PUBLIC_PATHS: "[\\"/\\",\\"/pricing\\"]"',
    );
    expect(portalServer).toContain(
      'AGENT_NATIVE_WORKSPACE_APP_PROTECTED_PATHS: "[\\"/admin\\"]"',
    );
    expect(portalServer).toContain(
      'VITE_AGENT_NATIVE_WORKSPACE_APP_AUDIENCE: "public"',
    );
  });

  it("uses Netlify unpooled database URLs for apps that request them", async () => {
    process.env.DATABASE_URL = "postgres://pooled";
    process.env.NETLIFY_DATABASE_URL_UNPOOLED = "postgres://unpooled";
    makeWorkspaceApp(tmpDir, "mail", { usesUnpooledDatabaseUrl: true });

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "netlify",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    expect(buildCallForApp("mail")?.env).toMatchObject({
      DATABASE_URL: "postgres://unpooled",
      NITRO_PRESET: "netlify",
      APP_BASE_PATH: "/mail",
      VITE_APP_BASE_PATH: "/mail",
    });
  });

  it("collects Vercel static assets, functions, and routing config for a workspace", async () => {
    makeWorkspaceApp(tmpDir, "dispatch");
    makeWorkspaceApp(tmpDir, "starter");
    const starterPackagePath = path.join(
      tmpDir,
      "apps",
      "starter",
      "package.json",
    );
    const starterPackage = JSON.parse(
      fs.readFileSync(starterPackagePath, "utf-8"),
    );
    starterPackage.description = "  A focused starter app  ";
    starterPackage["agent-native"] = {
      whenToUse: ["  Draft a starter brief  "],
      aliases: ["  Starter  ", "starter", "Brief Writer"],
    };
    fs.writeFileSync(starterPackagePath, JSON.stringify(starterPackage));

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      args: ["--preset=vercel", "--build-only"],
      execFile: execFile as typeof execFileSync,
    });

    const dispatchCall = buildCallForApp("dispatch");
    expect(dispatchCall?.env).toMatchObject({
      NITRO_PRESET: "vercel",
      APP_BASE_PATH: "/dispatch",
      VITE_APP_BASE_PATH: "/dispatch",
    });

    const starterCall = buildCallForApp("starter");
    expect(starterCall?.env).toMatchObject({
      NITRO_PRESET: "vercel",
      APP_BASE_PATH: "/starter",
      VITE_APP_BASE_PATH: "/starter",
    });

    expect(
      fs.existsSync(
        path.join(
          tmpDir,
          ".vercel",
          "output",
          "static",
          "dispatch",
          "assets",
          "app.js",
        ),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(
          tmpDir,
          ".vercel",
          "output",
          "static",
          "starter",
          "assets",
          "app.js",
        ),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(
          tmpDir,
          ".vercel",
          "output",
          "static",
          "dispatch",
          "dispatch",
        ),
      ),
    ).toBe(false);

    const dispatchFunc = path.join(
      tmpDir,
      ".vercel",
      "output",
      "functions",
      "dispatch-server.func",
    );
    const starterFunc = path.join(
      tmpDir,
      ".vercel",
      "output",
      "functions",
      "starter-server.func",
    );
    expect(fs.existsSync(path.join(dispatchFunc, "index.mjs"))).toBe(true);
    expect(fs.existsSync(path.join(dispatchFunc, "main.mjs"))).toBe(true);
    expect(fs.existsSync(path.join(starterFunc, "index.mjs"))).toBe(true);
    expect(fs.existsSync(path.join(starterFunc, "main.mjs"))).toBe(true);

    const dispatchWrapper = fs.readFileSync(
      path.join(dispatchFunc, "index.mjs"),
      "utf-8",
    );
    expect(dispatchWrapper).toContain('const basePath = "/dispatch";');
    expect(dispatchWrapper).toContain("Object.assign(processRef.env");
    expect(dispatchWrapper).toContain('AGENT_NATIVE_WORKSPACE: "1"');
    expect(dispatchWrapper).toContain("APP_BASE_PATH: basePath");
    expect(dispatchWrapper).toContain('VITE_AGENT_NATIVE_WORKSPACE: "1"');
    expect(dispatchWrapper).toContain("AGENT_NATIVE_WORKSPACE_APPS_JSON");
    expect(dispatchWrapper).toContain("AGENT_NATIVE_ORG_DIRECTORY_URL");
    expect(dispatchWrapper).toContain('\\"path\\":\\"/starter\\"');
    expect(dispatchWrapper).toContain('await import("./main.mjs")');

    const manifest = JSON.parse(
      fs.readFileSync(
        path.join(dispatchFunc, ".agent-native", "workspace-apps.json"),
        "utf-8",
      ),
    );
    expect(manifest.apps.map((app: { id: string }) => app.id)).toEqual([
      "dispatch",
      "starter",
    ]);
    expect(
      manifest.apps.find((app: { id: string }) => app.id === "starter"),
    ).toMatchObject({
      description: "A focused starter app",
      "agent-native": {
        whenToUse: ["Draft a starter brief"],
        aliases: ["Starter", "Brief Writer"],
      },
    });

    const starterModule = await import(
      `${pathToFileURL(path.join(starterFunc, "index.mjs")).href}?t=${Date.now()}-vercel-starter`
    );
    const req = new Request("https://example.test/starter");
    await expect(starterModule.default.fetch(req, {})).resolves.toBe(
      "/starter//",
    );
    await expect(
      starterModule.default.fetch(
        new Request("https://example.test/starter.data?_routes=root"),
        {},
      ),
    ).resolves.toBe("/starter/.data");

    const config = JSON.parse(
      fs.readFileSync(
        path.join(tmpDir, ".vercel", "output", "config.json"),
        "utf-8",
      ),
    );
    expect(config.version).toBe(3);
    expect(config.routes).toContainEqual({ handle: "filesystem" });
    expect(config.routes.length).toBeLessThanOrEqual(2048);
    for (const route of config.routes) {
      expect(route.src?.length ?? 0).toBeLessThanOrEqual(4096);
    }
    const immutableAssetRoutes = config.routes.filter(
      (route: { headers?: Record<string, string> }) =>
        route.headers?.["cache-control"] === IMMUTABLE_ASSET_CACHE_CONTROL,
    );
    const hitIndex = config.routes.findIndex(
      (route: { handle?: string }) => route.handle === "hit",
    );
    expect(hitIndex).toBe(config.routes.length - 3);
    expect(config.routes.slice(hitIndex + 1)).toEqual(immutableAssetRoutes);
    expect(immutableAssetRoutes).toEqual([
      {
        src: IMMUTABLE_ASSET_PATH_PATTERN.replace(
          "^/assets/",
          "^/dispatch/assets/",
        ),
        headers: {
          "cache-control": IMMUTABLE_ASSET_CACHE_CONTROL,
          "cdn-cache-control": IMMUTABLE_ASSET_CACHE_CONTROL,
          "netlify-cdn-cache-control": IMMUTABLE_ASSET_CACHE_CONTROL,
          "access-control-allow-origin": "*",
        },
        continue: true,
      },
      {
        src: IMMUTABLE_ASSET_PATH_PATTERN.replace(
          "^/assets/",
          "^/starter/assets/",
        ),
        headers: {
          "cache-control": IMMUTABLE_ASSET_CACHE_CONTROL,
          "cdn-cache-control": IMMUTABLE_ASSET_CACHE_CONTROL,
          "netlify-cdn-cache-control": IMMUTABLE_ASSET_CACHE_CONTROL,
          "access-control-allow-origin": "*",
        },
        continue: true,
      },
    ]);
    expect(immutableAssetRoutes).toHaveLength(2);
    expect(
      immutableAssetRoutes.map((route: { src: string }) =>
        new RegExp(route.src).test("/dispatch/assets/chunks/chunk-12345678.js"),
      ),
    ).toEqual([true, false]);
    expect(
      immutableAssetRoutes.map((route: { src: string }) =>
        new RegExp(route.src).test("/starter/assets/app-aB12_cdE.js"),
      ),
    ).toEqual([false, true]);
    expect(
      immutableAssetRoutes.map((route: { src: string }) =>
        new RegExp(route.src).test("/dispatch/assets/app.js"),
      ),
    ).toEqual([false, false]);
    expect(config.routes).not.toContainEqual(
      expect.objectContaining({ src: "/dispatch/assets/app\\.js" }),
    );
    expect(config.routes).toContainEqual({
      src: "/_agent-native/(.*)",
      dest: "/dispatch-server",
    });
    expect(config.routes).toContainEqual({
      src: "/\\.well-known/oauth-authorization-server/starter",
      dest: "/starter-server",
    });
    expect(config.routes).toContainEqual({
      src: "/\\.well-known/oauth-protected-resource/starter/(.*)",
      dest: "/starter-server",
    });
    expect(
      config.routes.findIndex(
        (route: { src?: string }) =>
          route.src === "/\\.well-known/oauth-authorization-server/starter",
      ),
    ).toBeLessThan(
      config.routes.findIndex(
        (route: { src?: string }) => route.src === "/\\.well-known/(.*)",
      ),
    );
    expect(config.routes).toContainEqual({
      src: "/\\.well-known/(.*)",
      dest: "/dispatch-server",
    });
    expect(config.routes).toContainEqual({
      src: "/",
      status: 302,
      headers: { Location: "/dispatch/overview" },
    });
    expect(config.routes).toContainEqual({
      src: "/dispatch",
      status: 302,
      headers: { Location: "/dispatch/overview" },
    });
    expect(config.routes).toContainEqual({
      src: "/dispatch/",
      status: 302,
      headers: { Location: "/dispatch/overview" },
    });
    expect(config.routes).toContainEqual({
      src: "/login",
      status: 302,
      headers: { Location: "/dispatch/login" },
    });
    expect(config.routes).toContainEqual({
      src: "/apps/(.*)",
      status: 302,
      headers: { Location: "/dispatch/apps/$1" },
    });
    expect(config.routes).toContainEqual({
      src: "/dispatch/(.*)",
      dest: "/dispatch-server",
    });
    expect(config.routes).toContainEqual({
      src: "/starter",
      dest: "/starter-server",
    });
    expect(config.routes).toContainEqual({
      src: "/starter\\.data",
      dest: "/starter-server",
    });
    expect(config.routes).toContainEqual({
      src: "/starter/(.*)",
      dest: "/starter-server",
    });
  });

  it("drops malformed package profile fields without aborting deploy", async () => {
    makeWorkspaceApp(tmpDir, "dispatch");
    makeWorkspaceApp(tmpDir, "starter");
    const starterPackagePath = path.join(
      tmpDir,
      "apps",
      "starter",
      "package.json",
    );
    const starterPackage = JSON.parse(
      fs.readFileSync(starterPackagePath, "utf-8"),
    );
    starterPackage.description = "A valid description";
    starterPackage["agent-native"] = {
      whenToUse: ["x".repeat(141)],
      aliases: ["Starter"],
    };
    fs.writeFileSync(starterPackagePath, JSON.stringify(starterPackage));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(
      runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        args: ["--preset=vercel", "--build-only"],
        execFile: execFile as typeof execFileSync,
      }),
    ).resolves.toBeUndefined();

    const manifest = JSON.parse(
      fs.readFileSync(
        path.join(
          tmpDir,
          ".vercel",
          "output",
          "functions",
          "dispatch-server.func",
          ".agent-native",
          "workspace-apps.json",
        ),
        "utf-8",
      ),
    );
    expect(
      manifest.apps.find((app: { id: string }) => app.id === "starter"),
    ).toMatchObject({
      description: "A valid description",
      "agent-native": { aliases: ["Starter"] },
    });
    expect(warn).toHaveBeenCalledWith(
      "[workspace] Ignoring invalid agent profile metadata in starter: whenToUse",
    );
    warn.mockRestore();
  });

  it("keeps Vite assets when the app id is assets", async () => {
    makeWorkspaceApp(tmpDir, "assets");

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      args: ["--preset=vercel", "--build-only"],
      execFile: execFile as typeof execFileSync,
    });

    const assetsDir = path.join(
      tmpDir,
      ".vercel",
      "output",
      "static",
      "assets",
      "assets",
    );
    expect(fs.existsSync(path.join(assetsDir, "app.js"))).toBe(true);
    expect(fs.existsSync(path.join(assetsDir, "app-aB12_cdE.js"))).toBe(true);
  });

  it.each([
    [undefined, "false"],
    ["true", "true"],
  ])(
    "allows local build-only deploy checks without A2A_SECRET (override %s)",
    async (override, expected) => {
      vi.stubEnv("AGENT_NATIVE_CONFIG_DIAGNOSTICS_FAIL_ON_BUILD", override);
      makeWorkspaceApp(tmpDir, "dispatch");

      await runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        preset: "netlify",
        buildOnly: true,
        execFile: execFile as typeof execFileSync,
      });

      expect(execFile).toHaveBeenCalledTimes(1);
      expect(
        buildCallForApp("dispatch")?.env
          ?.AGENT_NATIVE_CONFIG_DIAGNOSTICS_FAIL_ON_BUILD,
      ).toBe(expected);
    },
  );

  describe("split builds", () => {
    afterEach(() => {
      vi.unstubAllEnvs();
      resetAppConfigForTests();
    });

    function select(env: { only?: string; prebuilt?: string }) {
      if (env.only) vi.stubEnv("AGENT_NATIVE_DEPLOY_ONLY_APPS", env.only);
      if (env.prebuilt) {
        vi.stubEnv("AGENT_NATIVE_DEPLOY_PREBUILT_APPS", env.prebuilt);
      }
      resetAppConfigForTests();
    }

    function deploy() {
      return runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        preset: "netlify",
        buildOnly: true,
        execFile: execFile as typeof execFileSync,
      });
    }

    const builtApps = () =>
      execFile.mock.calls
        .filter(([, args]) => Array.isArray(args) && args[0] === "--filter")
        .map(([, args]) => String((args as string[])[1]));

    it("builds only the selected apps, records each build id, and leaves packaging to the assembling job", async () => {
      for (const app of ["alpha", "beta"]) makeWorkspaceApp(tmpDir, app);
      select({ only: "alpha" });

      await deploy();

      expect(builtApps()).toEqual(["alpha"]);
      const recorded = fs
        .readFileSync(
          path.join(tmpDir, "apps", "alpha", ".agent-native-app-build-id"),
          "utf8",
        )
        .trim();
      expect(recorded).not.toBe("");
      expect(
        fs.existsSync(path.join(tmpDir, "dist", "_workspace_static")),
      ).toBe(false);
    });

    it("packages prebuilt apps with the id their leg recorded and builds the rest", async () => {
      for (const app of ["alpha", "beta"]) makeWorkspaceApp(tmpDir, app);
      writeAppBuildOutput(tmpDir, "alpha");
      fs.writeFileSync(
        path.join(tmpDir, "apps", "alpha", ".agent-native-app-build-id"),
        "leg-build-alpha\n",
      );
      select({ prebuilt: "alpha" });

      await deploy();

      expect(builtApps()).toEqual(["beta"]);
      for (const app of ["alpha", "beta"]) {
        expect(
          fs.existsSync(path.join(tmpDir, "dist", "_workspace_static", app)),
        ).toBe(true);
      }
    });

    it("refuses a prebuilt app whose leg recorded no build id", async () => {
      for (const app of ["alpha", "beta"]) makeWorkspaceApp(tmpDir, app);
      writeAppBuildOutput(tmpDir, "alpha");
      select({ prebuilt: "alpha" });

      await expect(deploy()).rejects.toThrow(
        /Expected \.agent-native-app-build-id under .*alpha/,
      );
    });

    it.each([
      [{ only: "alpha", prebuilt: "beta" }, /cannot both be set/],
      [
        { only: "alpha,gamma" },
        /names "gamma", which is not in this workspace/,
      ],
    ])("rejects the selection %j before building", async (env, message) => {
      for (const app of ["alpha", "beta"]) makeWorkspaceApp(tmpDir, app);
      select(env);

      await expect(deploy()).rejects.toThrow(message);
      expect(builtApps()).toEqual([]);
    });
  });

  it("builds apps in parallel up to AGENT_NATIVE_DEPLOY_CONCURRENCY", async () => {
    const apps = ["alpha", "beta", "gamma"];
    for (const app of apps) makeWorkspaceApp(tmpDir, app);
    vi.stubEnv("AGENT_NATIVE_DEPLOY_CONCURRENCY", "2");
    let inFlight = 0;
    let maxInFlight = 0;
    const asyncBuild = vi.fn(async (_cmd: string, args: string[]) => {
      maxInFlight = Math.max(maxInFlight, ++inFlight);
      await new Promise((resolve) => setTimeout(resolve, 10));
      writeAppBuildOutput(tmpDir, String(args[1]));
      inFlight--;
    });

    try {
      await runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        preset: "netlify",
        buildOnly: true,
        execFile: asyncBuild as unknown as typeof execFileSync,
      });
    } finally {
      vi.unstubAllEnvs();
    }

    expect(maxInFlight).toBe(2);
    for (const app of apps) {
      expect(
        fs.existsSync(path.join(tmpDir, "dist", "_workspace_static", app)),
      ).toBe(true);
    }
  });

  it("waits for in-flight builds and reports every failure", async () => {
    for (const app of ["alpha", "beta", "gamma"]) makeWorkspaceApp(tmpDir, app);
    vi.stubEnv("AGENT_NATIVE_DEPLOY_CONCURRENCY", "2");
    const finished: string[] = [];
    const failingBuild = vi.fn(async (_cmd: string, args: string[]) => {
      const app = String(args[1]);
      await new Promise((resolve) =>
        setTimeout(resolve, app === "alpha" ? 5 : 20),
      );
      finished.push(app);
      throw new Error(`${app} build failed`);
    });

    try {
      await expect(
        runWorkspaceDeploy({
          workspaceRoot: tmpDir,
          preset: "netlify",
          buildOnly: true,
          execFile: failingBuild as unknown as typeof execFileSync,
        }),
      ).rejects.toThrow(/alpha build failed\nbeta build failed/);
    } finally {
      vi.unstubAllEnvs();
    }

    expect(finished).toEqual(["alpha", "beta"]);
    expect(failingBuild).toHaveBeenCalledTimes(2);
  });

  it("requires A2A_SECRET for hosted Netlify workspace deploy builds", async () => {
    process.env.NETLIFY = "true";
    makeWorkspaceApp(tmpDir, "dispatch");

    await expect(
      runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        preset: "netlify",
        buildOnly: true,
        execFile: execFile as typeof execFileSync,
      }),
    ).rejects.toThrow(/A2A_SECRET is required/);
    expect(execFile).not.toHaveBeenCalled();
  });

  it("requires A2A_SECRET for hosted Vercel workspace deploy builds", async () => {
    process.env.VERCEL = "1";
    makeWorkspaceApp(tmpDir, "dispatch");

    await expect(
      runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        preset: "vercel",
        buildOnly: true,
        execFile: execFile as typeof execFileSync,
      }),
    ).rejects.toThrow(/A2A_SECRET is required/);
    expect(execFile).not.toHaveBeenCalled();
  });

  it("requires A2A_SECRET for publish-oriented workspace deploys", async () => {
    makeWorkspaceApp(tmpDir, "dispatch");

    await expect(
      runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        preset: "netlify",
        buildOnly: false,
        execFile: execFile as typeof execFileSync,
      }),
    ).rejects.toThrow(/A2A_SECRET is required/);
    expect(execFile).not.toHaveBeenCalled();
  });

  it("continues production workspace deploys when A2A_SECRET is configured", async () => {
    process.env.NETLIFY = "true";
    process.env.A2A_SECRET = "secret";
    vi.stubEnv("AGENT_NATIVE_CONFIG_DIAGNOSTICS_FAIL_ON_BUILD", undefined);
    makeWorkspaceApp(tmpDir, "dispatch");

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "netlify",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    expect(execFile).toHaveBeenCalledTimes(1);
    expect(
      buildCallForApp("dispatch")?.env
        ?.AGENT_NATIVE_CONFIG_DIAGNOSTICS_FAIL_ON_BUILD,
    ).toBeUndefined();
  });

  it("writes workspace app URLs and preserves explicit manifest metadata", async () => {
    process.env.APP_URL = "https://workspace.example.test/dispatch";
    process.env.AGENT_NATIVE_ORG_DIRECTORY_URL =
      "https://directory.example.test";
    process.env.AGENT_NATIVE_WORKSPACE_APPS_JSON = JSON.stringify({
      version: 1,
      apps: [
        {
          id: "mail",
          path: "/mail",
          homePath: "/inbox",
          url: "https://mail.custom.example.test/",
        },
      ],
    });
    makeWorkspaceApp(tmpDir, "dispatch");
    makeWorkspaceApp(tmpDir, "mail");

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "netlify",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    const dispatchCall = buildCallForApp("dispatch");
    expect(dispatchCall?.env?.AGENT_NATIVE_ORG_DIRECTORY_URL).toBe(
      "https://directory.example.test",
    );
    expect(dispatchCall?.env?.VITE_WORKSPACE_OAUTH_ORIGIN).toBe(
      "https://workspace.example.test",
    );
    expect(
      JSON.parse(dispatchCall?.env?.AGENT_NATIVE_WORKSPACE_APPS_JSON ?? "[]"),
    ).toEqual([
      {
        id: "dispatch",
        name: "Dispatch",
        description: "",
        path: "/dispatch",
        homePath: "/home",
        url: "https://workspace.example.test/dispatch",
        isDispatch: true,
        audience: "internal",
        publicPaths: [],
        protectedPaths: [],
      },
      {
        id: "mail",
        name: "Mail",
        description: "",
        path: "/mail",
        homePath: "/inbox",
        url: "https://mail.custom.example.test",
        isDispatch: false,
        audience: "internal",
        publicPaths: [],
        protectedPaths: [],
      },
    ]);
    for (const app of JSON.parse(
      dispatchCall?.env?.AGENT_NATIVE_WORKSPACE_APPS_JSON ?? "[]",
    )) {
      expect(workspaceAppAddressProblem(app)).toBeNull();
    }

    const manifest = JSON.parse(
      fs.readFileSync(
        path.join(
          tmpDir,
          ".netlify",
          "functions-internal",
          "mail-server",
          ".agent-native",
          "workspace-apps.json",
        ),
        "utf-8",
      ),
    );
    expect(
      manifest.apps.map((app: { id: string; url: string }) => [
        app.id,
        app.url,
      ]),
    ).toEqual([
      ["dispatch", "https://workspace.example.test/dispatch"],
      ["mail", "https://mail.custom.example.test"],
    ]);
  });

  it("publishes configured app home paths while preserving manifest overrides", async () => {
    process.env.APP_URL = "https://workspace.example.test/dispatch";
    process.env.AGENT_NATIVE_WORKSPACE_APPS_JSON = JSON.stringify({
      version: 1,
      apps: [
        {
          id: "mail",
          name: "Inbox",
          description: "",
          homePath: "/compose",
          icon: "users",
        },
      ],
    });
    makeWorkspaceApp(tmpDir, "dispatch");
    makeWorkspaceApp(tmpDir, "calendar", { homePath: "/dashboard" });
    makeWorkspaceApp(tmpDir, "mail", { homePath: "/inbox" });
    const mailPackage = path.join(tmpDir, "apps", "mail", "package.json");
    fs.writeFileSync(
      mailPackage,
      JSON.stringify({
        ...JSON.parse(fs.readFileSync(mailPackage, "utf8")),
        description: "A starter description",
      }),
    );

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "netlify",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    const dispatchCall = buildCallForApp("dispatch");
    expect(
      JSON.parse(dispatchCall?.env?.AGENT_NATIVE_WORKSPACE_APPS_JSON ?? "[]"),
    ).toEqual([
      expect.objectContaining({ id: "dispatch", homePath: "/home" }),
      expect.objectContaining({ id: "calendar", homePath: "/dashboard" }),
      expect.objectContaining({
        id: "mail",
        name: "Inbox",
        description: "",
        homePath: "/compose",
        icon: "users",
      }),
    ]);
  }, 30_000);

  it("infers a root home path when an app has no home route", async () => {
    makeWorkspaceApp(tmpDir, "dispatch");
    makeWorkspaceApp(tmpDir, "root-app", { rootRoute: true });
    makeWorkspaceApp(tmpDir, "configured-root", {
      homePath: "/inbox",
      rootRoute: true,
    });
    makeWorkspaceApp(tmpDir, "standard", {
      homeRoute: true,
      rootRoute: true,
    });

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "netlify",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    const apps = JSON.parse(
      buildCallForApp("dispatch")?.env?.AGENT_NATIVE_WORKSPACE_APPS_JSON ??
        "[]",
    );
    expect(apps).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "root-app", homePath: "/" }),
        expect.objectContaining({
          id: "configured-root",
          homePath: "/inbox",
        }),
        expect.objectContaining({ id: "standard", homePath: "/home" }),
      ]),
    );
  });

  it("uses public workspace URLs before loopback gateways when building apps", async () => {
    process.env.APP_URL = "https://workspace.example.test";
    process.env.WORKSPACE_GATEWAY_URL = "http://127.0.0.1:8080";
    process.env.VITE_WORKSPACE_GATEWAY_URL = "http://127.0.0.1:8080";
    makeWorkspaceApp(tmpDir, "dispatch");
    makeWorkspaceApp(tmpDir, "mail");

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "netlify",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    const dispatchCall = buildCallForApp("dispatch");
    expect(dispatchCall?.env?.WORKSPACE_GATEWAY_URL).toBe(
      "http://127.0.0.1:8080",
    );
    expect(dispatchCall?.env?.VITE_WORKSPACE_GATEWAY_URL).toBe(
      "https://workspace.example.test",
    );
    expect(dispatchCall?.env?.VITE_WORKSPACE_OAUTH_ORIGIN).toBe(
      "https://workspace.example.test",
    );
    expect(dispatchCall?.env?.AGENT_NATIVE_ORG_DIRECTORY_URL).toBeUndefined();
    const dispatchServer = fs.readFileSync(
      path.join(
        tmpDir,
        ".netlify",
        "functions-internal",
        "dispatch-server",
        "dispatch-server.mjs",
      ),
      "utf8",
    );
    expect(dispatchServer).toContain('new URL("/dispatch", baseUrl)');
    expect(
      JSON.parse(dispatchCall?.env?.AGENT_NATIVE_WORKSPACE_APPS_JSON ?? "[]"),
    ).toEqual([
      {
        id: "dispatch",
        name: "Dispatch",
        description: "",
        path: "/dispatch",
        homePath: "/home",
        url: "https://workspace.example.test/dispatch",
        isDispatch: true,
        audience: "internal",
        publicPaths: [],
        protectedPaths: [],
      },
      {
        id: "mail",
        name: "Mail",
        description: "",
        path: "/mail",
        homePath: "/home",
        url: "https://workspace.example.test/mail",
        isDispatch: false,
        audience: "internal",
        publicPaths: [],
        protectedPaths: [],
      },
    ]);
    for (const app of JSON.parse(
      dispatchCall?.env?.AGENT_NATIVE_WORKSPACE_APPS_JSON ?? "[]",
    )) {
      expect(workspaceAppAddressProblem(app)).toBeNull();
    }
  });

  it("uses the deployed URL when a build used a loopback URL", async () => {
    process.env.APP_URL = "http://127.0.0.2:8888";
    makeWorkspaceApp(tmpDir, "dispatch");

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "netlify",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    expect(
      buildCallForApp("dispatch")?.env?.AGENT_NATIVE_ORG_DIRECTORY_URL,
    ).toBeUndefined();
    process.env.URL = "https://beta.example.test";
    const dispatchEntry = path.join(
      tmpDir,
      ".netlify",
      "functions-internal",
      "dispatch-server",
      "dispatch-server.mjs",
    );
    await import(
      `${pathToFileURL(dispatchEntry).href}?runtime-url=${Date.now()}`
    );

    expect(process.env.AGENT_NATIVE_ORG_DIRECTORY_URL).toBe(
      "https://beta.example.test/dispatch",
    );
  });

  it("skips local and unspecified addresses in favor of a public URL", async () => {
    makeWorkspaceApp(tmpDir, "dispatch");

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "netlify",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    process.env.URL = "https://beta.example.test";
    const dispatchEntry = path.join(
      tmpDir,
      ".netlify",
      "functions-internal",
      "dispatch-server",
      "dispatch-server.mjs",
    );
    const localUrls = [
      "http://localhost.",
      "http://api.localhost.",
      "http://127.0.0.2",
      "http://[::ffff:127.0.0.2]",
      "http://0.0.0.0:8888",
      "http://[::]:8888",
    ];

    for (const [index, localUrl] of localUrls.entries()) {
      process.env.APP_URL = localUrl;
      delete process.env.AGENT_NATIVE_ORG_DIRECTORY_URL;
      await import(
        `${pathToFileURL(dispatchEntry).href}?loopback-alias=${index}`
      );

      expect(process.env.AGENT_NATIVE_ORG_DIRECTORY_URL).toBe(
        "https://beta.example.test/dispatch",
      );
    }
  });

  it("prefers the Dispatch URL over a separate OAuth origin", async () => {
    makeWorkspaceApp(tmpDir, "dispatch");

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "netlify",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    process.env.WORKSPACE_OAUTH_ORIGIN = "https://oauth.example.test";
    process.env.VITE_WORKSPACE_OAUTH_ORIGIN = "https://oauth.example.test";
    process.env.URL = "https://dispatch.example.test";
    const dispatchEntry = path.join(
      tmpDir,
      ".netlify",
      "functions-internal",
      "dispatch-server",
      "dispatch-server.mjs",
    );
    await import(
      `${pathToFileURL(dispatchEntry).href}?oauth-origin=${Date.now()}`
    );

    expect(process.env.AGENT_NATIVE_ORG_DIRECTORY_URL).toBe(
      "https://dispatch.example.test/dispatch",
    );
  });

  it("skips an invalid runtime URL and uses the gateway alias", async () => {
    makeWorkspaceApp(tmpDir, "dispatch");

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "netlify",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    process.env.APP_URL = "not-a-url";
    process.env.VITE_WORKSPACE_GATEWAY_URL = "https://beta.example.test";
    const dispatchEntry = path.join(
      tmpDir,
      ".netlify",
      "functions-internal",
      "dispatch-server",
      "dispatch-server.mjs",
    );
    await expect(
      import(`${pathToFileURL(dispatchEntry).href}?invalid-url=${Date.now()}`),
    ).resolves.toBeDefined();

    expect(process.env.AGENT_NATIVE_ORG_DIRECTORY_URL).toBe(
      "https://beta.example.test/dispatch",
    );
  });

  it("uses the Vercel deployment URL when no public base is configured", async () => {
    makeWorkspaceApp(tmpDir, "dispatch");

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "vercel",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    process.env.VERCEL = "1";
    process.env.VERCEL_URL = "workspace-abc.vercel.app";
    const dispatchEntry = path.join(
      tmpDir,
      ".vercel",
      "output",
      "functions",
      "dispatch-server.func",
      "index.mjs",
    );
    await import(
      `${pathToFileURL(dispatchEntry).href}?vercel-url=${Date.now()}`
    );

    expect(process.env.AGENT_NATIVE_ORG_DIRECTORY_URL).toBe(
      "https://workspace-abc.vercel.app/dispatch",
    );
  });

  it("uses the project production URL for Vercel production deployments", async () => {
    makeWorkspaceApp(tmpDir, "dispatch");

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "vercel",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    process.env.VERCEL = "1";
    process.env.VERCEL_ENV = "production";
    process.env.VERCEL_URL = "workspace-deployment-abc.vercel.app";
    process.env.VERCEL_BRANCH_URL = "workspace-branch.vercel.app";
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "workspace.example.com";
    const dispatchEntry = path.join(
      tmpDir,
      ".vercel",
      "output",
      "functions",
      "dispatch-server.func",
      "index.mjs",
    );
    await import(
      `${pathToFileURL(dispatchEntry).href}?vercel-production-url=${Date.now()}`
    );

    expect(process.env.AGENT_NATIVE_ORG_DIRECTORY_URL).toBe(
      "https://workspace.example.com/dispatch",
    );
  });

  it("logs invalid runtime URLs once while serving requests", async () => {
    makeWorkspaceApp(tmpDir, "dispatch");

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "netlify",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    process.env.APP_URL = "not-a-url";
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const dispatchEntry = path.join(
      tmpDir,
      ".netlify",
      "functions-internal",
      "dispatch-server",
      "dispatch-server.mjs",
    );
    const module = await import(
      `${pathToFileURL(dispatchEntry).href}?invalid-runtime=${Date.now()}`
    );
    try {
      await module.default(
        new Request("https://workspace.example.test/dispatch"),
      );
      await module.default(
        new Request("https://workspace.example.test/dispatch"),
      );

      expect(log).toHaveBeenCalledTimes(1);
    } finally {
      log.mockRestore();
    }
    expect(process.env).not.toHaveProperty("AGENT_NATIVE_ORG_DIRECTORY_URL");
  });

  it("does not synthesize a Dispatch directory for a workspace without Dispatch", async () => {
    process.env.APP_URL = "https://community.example.test";
    makeWorkspaceApp(tmpDir, "account-expert");

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      preset: "netlify",
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    expect(
      buildCallForApp("account-expert")?.env?.AGENT_NATIVE_ORG_DIRECTORY_URL,
    ).toBeUndefined();
    const server = fs.readFileSync(
      path.join(
        tmpDir,
        ".netlify",
        "functions-internal",
        "account-expert-server",
        "account-expert-server.mjs",
      ),
      "utf8",
    );
    expect(server).not.toContain("directoryOrigin");
  });

  it.each(["netlify", "vercel"] as const)(
    "embeds an explicit directory URL in %s runtimes without Dispatch",
    async (preset) => {
      const orgDirectoryUrl = "https://directory.example.test";
      process.env.AGENT_NATIVE_ORG_DIRECTORY_URL = orgDirectoryUrl;
      makeWorkspaceApp(tmpDir, "account-expert");

      await runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        preset,
        buildOnly: true,
        execFile: execFile as typeof execFileSync,
      });

      expect(
        buildCallForApp("account-expert")?.env?.AGENT_NATIVE_ORG_DIRECTORY_URL,
      ).toBe(orgDirectoryUrl);
      const runtimeEntry =
        preset === "netlify"
          ? path.join(
              tmpDir,
              ".netlify",
              "functions-internal",
              "account-expert-server",
              "account-expert-server.mjs",
            )
          : path.join(
              tmpDir,
              ".vercel",
              "output",
              "functions",
              "account-expert-server.func",
              "index.mjs",
            );
      const server = fs.readFileSync(runtimeEntry, "utf8");
      expect(server).toContain(`    "${orgDirectoryUrl}" ||`);
    },
  );

  it("rejects app ids that conflict with reserved workspace routes", async () => {
    makeWorkspaceApp(tmpDir, "dispatch");
    makeWorkspaceApp(tmpDir, "login");

    await expect(
      runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        args: ["--preset=netlify", "--build-only"],
        execFile: execFile as typeof execFileSync,
      }),
    ).rejects.toThrow(/reserved workspace routes/);
    expect(execFile).not.toHaveBeenCalled();
  });

  it("rejects dotted app ids that collide with root data routes", async () => {
    makeWorkspaceApp(tmpDir, "starter");
    makeWorkspaceApp(tmpDir, "starter.data");

    await expect(
      runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        args: ["--preset=vercel", "--build-only"],
        execFile: execFile as typeof execFileSync,
      }),
    ).rejects.toThrow(/must use lowercase letters, numbers, and hyphens/);
    expect(execFile).not.toHaveBeenCalled();
  });

  it("defaults to Netlify when no preset is provided", async () => {
    makeWorkspaceApp(tmpDir, "alpha");
    delete process.env.NITRO_PRESET;

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      buildOnly: true,
      execFile: execFile as typeof execFileSync,
    });

    expect(execFile).toHaveBeenCalledWith(
      "pnpm",
      ["--filter", "alpha", "build"],
      expect.objectContaining({
        env: expect.objectContaining({ NITRO_PRESET: "netlify" }),
      }),
    );
    expect(fs.existsSync(path.join(tmpDir, "dist", "_redirects"))).toBe(true);
  });

  it("rejects the removed Cloudflare Pages workspace preset", async () => {
    makeWorkspaceApp(tmpDir, "alpha");

    await expect(
      runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        args: ["--preset", "cloudflare_pages"],
        buildOnly: true,
        execFile: execFile as typeof execFileSync,
      }),
    ).rejects.toThrow(/Cloudflare Pages was removed/);
    expect(execFile).not.toHaveBeenCalled();
  });
});

describe("buildStart", () => {
  it("starts a command directly outside Windows", () => {
    expect(
      buildStart("pnpm", ["--filter", "my app", "build"], "linux"),
    ).toEqual({
      command: "pnpm",
      args: ["--filter", "my app", "build"],
      shell: false,
    });
  });

  it("starts a line through a shell on Windows, arguments quoted", () => {
    expect(
      buildStart("pnpm", ["--filter", "my app", "build"], "win32"),
    ).toEqual({
      command: 'pnpm "--filter" "my app" "build"',
      args: [],
      shell: true,
    });
  });

  it("quotes a command path on Windows", () => {
    expect(
      buildStart("C:\\Program Files\\nodejs\\node.exe", ["-v"], "win32")
        .command,
    ).toBe('"C:\\Program Files\\nodejs\\node.exe" "-v"');
  });
});

describe("spawnBuild", () => {
  it("starts in its directory and keeps a spaced argument whole", async () => {
    await spawnBuild(
      process.execPath,
      [
        "-e",
        "require('fs').writeFileSync('args.json', JSON.stringify(process.argv.slice(1)))",
        "my app",
      ],
      { cwd: tmpDir, env: process.env, stdio: "pipe" },
    );

    expect(
      JSON.parse(fs.readFileSync(path.join(tmpDir, "args.json"), "utf8")),
    ).toEqual(["my app"]);
  });
});

describe("durable-background Netlify function emit (workspace, flag-gated)", () => {
  let previousFlag: string | undefined;

  beforeEach(() => {
    previousFlag = process.env.AGENT_CHAT_DURABLE_BACKGROUND;
    delete process.env.AGENT_CHAT_DURABLE_BACKGROUND;
  });

  afterEach(() => {
    if (previousFlag === undefined)
      delete process.env.AGENT_CHAT_DURABLE_BACKGROUND;
    else process.env.AGENT_CHAT_DURABLE_BACKGROUND = previousFlag;
  });

  function backgroundFuncDir(app: string): string {
    return path.join(
      tmpDir,
      ".netlify",
      "functions-internal",
      `${app}-agent-background`,
    );
  }

  function recurringFuncDir(app: string): string {
    return path.join(
      tmpDir,
      ".netlify",
      "functions-internal",
      `${app}-agent-recurring-jobs`,
    );
  }

  it("emits for exactly the env inputs the workspace runtime gate enables", async () => {
    vi.stubEnv("SITE_ID", "site-123");
    vi.stubEnv("A2A_SECRET", "shhh");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", "starter");
    try {
      for (const value of [undefined, "", "true", "1", "false", "off", "?"]) {
        if (value === undefined)
          delete process.env.AGENT_CHAT_DURABLE_BACKGROUND;
        else process.env.AGENT_CHAT_DURABLE_BACKGROUND = value;
        expect(isDurableBackgroundWorkspaceDeployEnabled()).toBe(
          isAgentChatDurableBackgroundEnabled({ appOptIn: true }),
        );
      }
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("emits NO -background function when the flag is EXPLICITLY opted out (false)", async () => {
    process.env.AGENT_CHAT_DURABLE_BACKGROUND = "false";
    process.env.AGENT_NATIVE_DISABLE_RECURRING_JOBS = "true";
    makeWorkspaceApp(tmpDir, "dispatch");
    makeWorkspaceApp(tmpDir, "starter");

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      args: ["--preset=netlify", "--build-only"],
      execFile: execFile as typeof execFileSync,
    });

    expect(
      fs.existsSync(
        path.join(
          tmpDir,
          ".netlify",
          "functions-internal",
          "starter-server",
          "starter-server.mjs",
        ),
      ),
    ).toBe(true);
    expect(fs.existsSync(backgroundFuncDir("dispatch"))).toBe(false);
    expect(fs.existsSync(backgroundFuncDir("starter"))).toBe(false);
  });

  it.each([true, false])(
    "keeps per-app chat recovery independent of disabled jobs (%s)",
    async (durableChat) => {
      process.env.AGENT_NATIVE_DISABLE_RECURRING_JOBS = "true";
      process.env.AGENT_CHAT_DURABLE_BACKGROUND = String(durableChat);
      makeWorkspaceApp(tmpDir, "dispatch");
      makeWorkspaceApp(tmpDir, "starter");

      await runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        args: ["--preset=netlify", "--build-only"],
        execFile: execFile as typeof execFileSync,
      });

      for (const app of ["dispatch", "starter"]) {
        expect(fs.existsSync(recurringFuncDir(app))).toBe(durableChat);
      }
    },
  );

  it("emits scoped integration background and scheduled recovery functions when opted in", async () => {
    process.env.AGENT_CHAT_DURABLE_BACKGROUND = "false";
    process.env.AGENT_NATIVE_DISABLE_RECURRING_JOBS = "true";
    process.env.AGENT_INTEGRATION_DURABLE_DISPATCH = "true";
    makeWorkspaceApp(tmpDir, "dispatch");
    makeWorkspaceApp(tmpDir, "starter");

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      args: ["--preset=netlify", "--build-only"],
      execFile: execFile as typeof execFileSync,
    });

    const backgroundEntry = fs.readFileSync(
      path.join(backgroundFuncDir("dispatch"), "dispatch-agent-background.mjs"),
      "utf8",
    );
    expect(backgroundEntry).toContain(
      'const BACKGROUND_PROCESSOR_INTEGRATION = "integration"',
    );
    expect(backgroundEntry).toContain(
      'const INTEGRATION_PROCESS_TASK_PATH = "/dispatch/_agent-native/integrations/process-task"',
    );

    const recoveryDir = path.join(
      tmpDir,
      ".netlify",
      "functions-internal",
      "dispatch-integration-recovery",
    );
    const recoveryEntry = fs.readFileSync(
      path.join(recoveryDir, "dispatch-integration-recovery.mjs"),
      "utf8",
    );
    expect(recoveryEntry).toContain('schedule: "* * * * *"');
    expect(recoveryEntry).toContain(
      'const SWEEP_PATH = "/dispatch/_agent-native/integrations/retry-stuck-tasks"',
    );
    expect(recoveryEntry).toContain(
      "globalThis.__AGENT_NATIVE_INTEGRATION_RECOVERY_RUNTIME__ = true",
    );
    const generated = await import(
      `${pathToFileURL(path.join(recoveryDir, "dispatch-integration-recovery.mjs")).href}?t=${Date.now()}`
    );
    expect(generated.config.schedule).toBe("* * * * *");
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await generated.default(
      new Request("https://app.test/.netlify/functions/recovery"),
      {},
    );
    expect(response.status).toBe(204);
    expect(consoleSpy).toHaveBeenCalledWith(
      "[integration-recovery] A2A_SECRET is required; sweep skipped",
    );
    consoleSpy.mockRestore();
    expect(fs.existsSync(backgroundFuncDir("starter"))).toBe(false);
    expect(
      fs.existsSync(
        path.join(
          tmpDir,
          ".netlify",
          "functions-internal",
          "starter-integration-recovery",
        ),
      ),
    ).toBe(false);
  });

  it("emits a per-app -background function BY DEFAULT (flag unset) at its DEFAULT url (no custom path)", async () => {
    makeWorkspaceApp(tmpDir, "dispatch");
    makeWorkspaceApp(tmpDir, "starter");

    await runWorkspaceDeploy({
      workspaceRoot: tmpDir,
      args: ["--preset=netlify", "--build-only"],
      execFile: execFile as typeof execFileSync,
    });

    for (const app of ["dispatch", "starter"]) {
      const dest = backgroundFuncDir(app);
      expect(path.basename(dest).endsWith("-background")).toBe(true);
      expect(fs.existsSync(path.join(dest, "main.mjs"))).toBe(true);
      expect(fs.existsSync(path.join(dest, "server.mjs"))).toBe(false);

      const entry = fs.readFileSync(
        path.join(dest, `${app}-agent-background.mjs`),
        "utf8",
      );
      expect(entry).toContain('await import("./main.mjs")');
      expect(entry).toContain("background: true");
      expect(entry).not.toMatch(/^\s*path:/m);
      expect(entry).toContain(
        `const PROCESS_RUN_PATH = ${JSON.stringify(
          `/${app}/_agent-native/agent-chat/_process-run`,
        )}`,
      );
      expect(entry).toContain(
        "url.pathname = processorPathFromBody(body) || PROCESS_RUN_PATH",
      );
      expect(entry).toContain(
        `const A2A_PROCESS_TASK_PATH = ${JSON.stringify(
          `/${app}/_agent-native/a2a/_process-task`,
        )}`,
      );
      expect(entry).toContain(
        `const AGENT_TEAM_PROCESS_RUN_PATH = ${JSON.stringify(
          `/${app}${AGENT_TEAM_PROCESS_RUN_PATH}`,
        )}`,
      );
      expect(entry).toContain(
        'const BACKGROUND_PROCESSOR_AGENT_TEAM = "agent-team"',
      );
      expect(entry).toContain(
        'const BACKGROUND_PROCESSOR_FIELD = "__agentNativeProcessor"',
      );
      expect(entry).toContain('const BACKGROUND_PROCESSOR_ROUTE = "route"');
      expect(entry).toContain(
        'const BACKGROUND_PROCESSOR_ROUTE_FIELD = "__agentNativeProcessorRoute"',
      );
      expect(entry).toContain("function processorPathFromBody(body)");
      expect(entry).toContain(
        'route.startsWith(basePath + "/api/_agent-native-background/")',
      );
      // The HMAC Authorization header + body must survive the rewrite.
      expect(entry).toContain("await request.text()");
      expect(entry).toContain("headers: request.headers");
      expect(entry).toContain(
        "globalThis.__AGENT_NATIVE_BACKGROUND_RUNTIME__ = true",
      );
      expect(entry).toContain('includedFiles: ["**"]');

      const recurringDir = recurringFuncDir(app);
      const recurringEntry = fs.readFileSync(
        path.join(recurringDir, `${app}-agent-recurring-jobs.mjs`),
        "utf8",
      );
      expect(recurringEntry).toContain('schedule: "* * * * *"');
      expect(recurringEntry).toContain(
        `const BACKGROUND_PATH = ${JSON.stringify(`/.netlify/functions/${app}-agent-background`)}`,
      );
      expect(recurringEntry).toContain(
        `const SWEEP_PATH = ${JSON.stringify(`/${app}/_agent-native/jobs/_process-sweep`)}`,
      );
      expect(recurringEntry).toContain("return new URL(request.url).origin");
      expect(recurringEntry).toContain(
        'import { createHmac } from "node:crypto"',
      );
      expect(recurringEntry).toContain('includedFiles: ["**"]');
      const recurringModule = await import(
        `${pathToFileURL(path.join(recurringDir, `${app}-agent-recurring-jobs.mjs`)).href}?t=${Date.now()}-${app}`
      );
      expect(recurringModule.config.schedule).toBe("* * * * *");
    }

    expect(
      fs.existsSync(
        path.join(
          tmpDir,
          ".netlify",
          "functions-internal",
          "starter-server",
          "starter-server.mjs",
        ),
      ),
    ).toBe(true);
  });

  it("staggers the per-app recurring-jobs sweep over distinct minute phases when configured", async () => {
    const previous = process.env.AGENT_NATIVE_SWEEP_STAGGER_MINUTES;
    process.env.AGENT_NATIVE_SWEEP_STAGGER_MINUTES = "5";
    try {
      const apps = ["dispatch", "starter", "calendar"];
      for (const app of apps) makeWorkspaceApp(tmpDir, app);
      await runWorkspaceDeploy({
        workspaceRoot: tmpDir,
        args: ["--preset=netlify", "--build-only"],
        execFile: execFile as typeof execFileSync,
      });

      const schedules = new Map<string, string>();
      for (const app of apps) {
        const dir = recurringFuncDir(app);
        const entryName = `${app}-agent-recurring-jobs.mjs`;
        const entry = fs.readFileSync(path.join(dir, entryName), "utf8");
        expect(entry).toMatch(/schedule: "[0-4]-59\/5 \* \* \* \*"/);
        const mod = await import(
          `${pathToFileURL(path.join(dir, entryName)).href}?t=${Date.now()}-stagger-${app}`
        );
        expect(mod.config.schedule).toMatch(/^[0-4]-59\/5 \* \* \* \*$/);
        schedules.set(app, mod.config.schedule);
      }
      // Deterministic: the same app always gets the same phase.
      for (const [app, schedule] of schedules) {
        expect(recurringJobsSweepSchedule(app, 5)).toBe(schedule);
      }
      // The default (unset/0/1) is the historical every-minute cron.
      expect(recurringJobsSweepSchedule("dispatch", 0)).toBe("* * * * *");
      expect(recurringJobsSweepSchedule("dispatch", 1)).toBe("* * * * *");
    } finally {
      if (previous === undefined) {
        delete process.env.AGENT_NATIVE_SWEEP_STAGGER_MINUTES;
      } else {
        process.env.AGENT_NATIVE_SWEEP_STAGGER_MINUTES = previous;
      }
    }
  });
});

function makeWorkspaceApp(
  workspaceRoot: string,
  app: string,
  opts: {
    audience?: "internal" | "public";
    displayName?: string;
    homeRoute?: boolean;
    homePath?: string;
    protectedPaths?: string[];
    publicPaths?: string[];
    rootRoute?: boolean;
    usesUnpooledDatabaseUrl?: boolean;
  } = {},
): void {
  const appDir = path.join(workspaceRoot, "apps", app);
  fs.mkdirSync(appDir, { recursive: true });
  const pkg: Record<string, unknown> = {
    name: app,
    scripts: { build: "agent-native build" },
    ...(opts.displayName ? { displayName: opts.displayName } : {}),
  };
  if (opts.audience || opts.protectedPaths || opts.publicPaths) {
    pkg["agent-native"] = {
      workspaceApp: {
        ...(opts.audience ? { audience: opts.audience } : {}),
        ...(opts.publicPaths ? { publicPaths: opts.publicPaths } : {}),
        ...(opts.protectedPaths ? { protectedPaths: opts.protectedPaths } : {}),
      },
    };
  }
  fs.writeFileSync(path.join(appDir, "package.json"), JSON.stringify(pkg));

  if (opts.homePath) {
    const coreConfigPath = pathToFileURL(
      path.join(
        path.dirname(fileURLToPath(import.meta.url)),
        "../app-config/index.ts",
      ),
    ).href;
    const pluginsDir = path.join(appDir, "server", "plugins");
    fs.mkdirSync(pluginsDir, { recursive: true });
    fs.writeFileSync(
      path.join(pluginsDir, "config.ts"),
      [
        `import { defineAppConfig } from ${JSON.stringify(coreConfigPath)};`,
        `export default defineAppConfig({ app: { homePath: ${JSON.stringify(opts.homePath)} } });`,
        "",
      ].join("\n"),
    );
  }

  if (opts.rootRoute || opts.homeRoute) {
    const routesDir = path.join(appDir, "app", "routes");
    fs.mkdirSync(routesDir, { recursive: true });
    if (opts.rootRoute) {
      fs.writeFileSync(
        path.join(routesDir, "_index.tsx"),
        "export default function RootRoute() { return null; }\n",
      );
    }
    if (opts.homeRoute) {
      fs.writeFileSync(
        path.join(routesDir, "_app.home.tsx"),
        "export default function HomeRoute() { return null; }\n",
      );
    }
  }

  if (opts.usesUnpooledDatabaseUrl) {
    fs.writeFileSync(
      path.join(appDir, "netlify.toml"),
      [
        "[build]",
        '  command = "DATABASE_URL=${NETLIFY_DATABASE_URL_UNPOOLED:-$DATABASE_URL} NITRO_PRESET=netlify pnpm build"',
        "",
      ].join("\n"),
    );
  }
}

function writeAppBuildOutput(workspaceRoot: string, app: string): void {
  const appDir = fs.existsSync(path.join(workspaceRoot, app, "package.json"))
    ? path.join(workspaceRoot, app)
    : path.join(workspaceRoot, "apps", app);
  fs.mkdirSync(path.join(appDir, "dist", app, "assets"), { recursive: true });
  fs.mkdirSync(path.join(appDir, ".netlify", "functions-internal", "server"), {
    recursive: true,
  });
  fs.writeFileSync(
    path.join(appDir, "dist", app, "assets", "app.js"),
    "export {};",
  );
  fs.writeFileSync(
    path.join(appDir, "dist", app, "assets", "app-aB12_cdE.js"),
    "export {};",
  );
  fs.writeFileSync(
    path.join(appDir, "dist", app, "favicon.svg"),
    "<svg></svg>",
  );
  fs.writeFileSync(path.join(appDir, "dist", app, "favicon.ico"), "");
  fs.writeFileSync(path.join(appDir, "dist", app, "feed.xml"), "<feed />");
  fs.writeFileSync(path.join(appDir, "dist", app, "icon-192.png"), "");
  fs.writeFileSync(path.join(appDir, "dist", app, "manifest.json"), "{}");
  fs.writeFileSync(path.join(appDir, "dist", app, "poster.avif"), "");
  fs.writeFileSync(path.join(appDir, "dist", app, "robots.txt"), "");
  fs.writeFileSync(path.join(appDir, "dist", app, "site.webmanifest"), "{}");
  fs.mkdirSync(path.join(appDir, "dist", app, app, "assets"), {
    recursive: true,
  });
  fs.writeFileSync(
    path.join(appDir, "dist", app, app, "assets", "duplicate.js"),
    "export {};",
  );
  fs.writeFileSync(
    path.join(appDir, ".netlify", "functions-internal", "server", "main.mjs"),
    "export default async function handler(request) { return new Response(request?.url ?? 'ok'); }\n",
  );
  fs.writeFileSync(
    path.join(appDir, ".netlify", "functions-internal", "server", "server.mjs"),
    [
      'export { default } from "./main.mjs";',
      "export const config = {",
      '  name: "server handler",',
      '  path: "/*",',
      "  preferStatic: true,",
      "};",
      "",
    ].join("\n"),
  );
}

function writeVercelAppBuildOutput(
  workspaceRoot: string,
  app: string,
  env: NodeJS.ProcessEnv,
): void {
  const appDir = fs.existsSync(path.join(workspaceRoot, app, "package.json"))
    ? path.join(workspaceRoot, app)
    : path.join(workspaceRoot, "apps", app);
  const staticDir = path.join(appDir, ".vercel", "output", "static", app);
  const functionDir = path.join(
    appDir,
    ".vercel",
    "output",
    "functions",
    "__server.func",
  );
  fs.mkdirSync(path.join(staticDir, "assets"), { recursive: true });
  fs.mkdirSync(functionDir, { recursive: true });
  fs.writeFileSync(path.join(staticDir, "assets", "app.js"), "export {};");
  fs.writeFileSync(
    path.join(staticDir, "assets", "app-aB12_cdE.js"),
    "export {};",
  );
  fs.mkdirSync(path.join(staticDir, "assets", "chunks"), { recursive: true });
  fs.writeFileSync(
    path.join(staticDir, "assets", "chunks", "chunk-12345678.js"),
    "export {};",
  );
  fs.writeFileSync(path.join(staticDir, "favicon.ico"), "");
  fs.writeFileSync(path.join(staticDir, "favicon.svg"), "<svg></svg>");
  fs.writeFileSync(path.join(staticDir, "manifest.json"), "{}");
  fs.mkdirSync(path.join(staticDir, app, "assets"), { recursive: true });
  fs.writeFileSync(
    path.join(staticDir, app, "assets", "duplicate.js"),
    "export {};",
  );
  fs.writeFileSync(
    path.join(functionDir, "index.mjs"),
    "export default { async fetch(request) { return new URL(request.url).pathname; } };\n",
  );
  fs.writeFileSync(
    path.join(functionDir, ".vc-config.json"),
    JSON.stringify({ handler: "index.mjs", runtime: "nodejs24.x" }),
  );
  const outputDir = path.join(appDir, ".vercel", "output");
  fs.writeFileSync(
    path.join(outputDir, "config.json"),
    JSON.stringify({ version: 3 }),
  );
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  try {
    addVercelSweepCron(outputDir, env);
  } finally {
    log.mockRestore();
  }
}

function buildCallForApp(app: string): { env?: NodeJS.ProcessEnv } | undefined {
  const call = vi
    .mocked(execFile)
    .mock.calls.find(([, args]) => Array.isArray(args) && args[1] === app);
  return call?.[2] as { env?: NodeJS.ProcessEnv } | undefined;
}

function restoreEnv(key: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[key];
  } else {
    process.env[key] = value;
  }
}
