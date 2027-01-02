import { execFileSync } from "child_process";
import fs from "fs";
import { createRequire } from "module";
import { randomBytes } from "node:crypto";
import os from "os";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";

import { build as esbuildBuild, transform } from "esbuild";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  AGENT_CHAT_PROCESS_RUN_PATH,
  AGENT_TEAM_PROCESS_RUN_PATH,
  isAgentChatDurableBackgroundEnabled,
} from "../agent/durable-background.js";
import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";
import { loadDrizzleMigrations } from "../db/drizzle-migrations.js";
import {
  extractBearerToken,
  verifyInternalToken,
} from "../integrations/internal-token.js";
import {
  RECURRING_JOBS_SWEEP_PATH,
  RECURRING_JOBS_SWEEP_TOKEN_SUBJECT,
} from "../jobs/scheduler-dispatch.js";
import { signEmbedSessionToken } from "../server/embed-session.js";
import {
  CHUNK_RECOVERY_BROWSER_CACHE_CONTROL,
  DEFAULT_SSR_CACHE_HEADERS,
  DISABLED_SSR_CACHE_HEADERS,
  parseSsrCacheSetting,
  SSR_MAX_AGE_HEADER,
  SSR_QUERY_CACHE_KEY_HEADER,
  ssrCacheHeadersForPolicy,
  ssrCacheHeadersWithin,
} from "../shared/cache-control.js";
import {
  EMBED_SESSION_COOKIE,
  EMBED_TARGET_QUERY_PARAM,
  EMBED_TOKEN_QUERY_PARAM,
} from "../shared/embed-auth.js";
import {
  CHUNK_RECOVERY_CACHE_BUSTER_PARAM,
  CHUNK_RECOVERY_PATH_SUFFIX,
  CHUNK_RECOVERY_QUERY_PARAM,
  CHUNK_RECOVERY_QUERY_VALUE,
} from "../shared/route-chunk-recovery-bootstrap.js";
import {
  AGENT_NATIVE_SOCIAL_IMAGE_CACHE_BUSTER,
  AGENT_NATIVE_SOCIAL_IMAGE_PATH,
} from "../shared/social-meta.js";
import {
  addImmutableAssetRouteRulesForClientBuild,
  addVercelSweepCron,
  assertEmittedBackgroundFunctionOnDisk,
  assertNoCloudflareWorkerStubDynamicImports,
  assertSingleTemplateNetlifyBuildOutput,
  bundleYjsRuntimeForServerlessOutput,
  prepareVercelFunctionOutputs,
  CLOUDFLARE_SWEEP_CRON,
  CLOUDFLARE_WORKER_ESBUILD_EXTERNALS,
  CLOUDFLARE_MODULE_STUB_MODULES,
  CLOUDFLARE_WORKER_NODE_BUILTIN_STUB_MODULES,
  CLOUDFLARE_WORKER_STUB_MODULES,
  CLOUDFLARE_WORKER_STUB_SUBPATH_MODULES,
  cloudflareWorkerStubAliasArgs,
  configureCloudflareModuleWorkerOutput,
  copyInstalledBrowserRuntimePackages,
  copyInstalledExternalSsrPackages,
  copyPresetRuntimePackages,
  shouldCopyOnlyUndiciForPreset,
  resolveCoreUndiciPackageDir,
  copyDrizzleMigrationAssets,
  copyDir,
  createCloudflareModuleStubPlugin,
  createServerIconEsmPlugin,
  emitSingleTemplateNetlifyBackgroundFunction,
  emitSingleTemplateNetlifyIntegrationRecoveryFunction,
  emitSingleTemplateNetlifyKeepWarmFunction,
  emitSingleTemplateNetlifyRecurringJobsFunction,
  resolveEsbuildCommand,
  copyInstalledFfmpegStaticPackage,
  findInstalledFfmpegStaticPackage,
  findInstalledPackageRoot,
  findInstalledResvgPackages,
  findServerlessBrowserRuntimeConsumer,
  isServerlessNativePlatformPackage,
  generateCloudflareModuleWorkerEntry,
  patchCloudflareModuleServerOutput,
  collectNamedImportsFrom,
  rewriteModuleImportSpecifier,
  cloudflareExternalBundleEntry,
  generateProvidedPluginsNitroPluginSource,
  generateAwsLambdaStreamingRuntimeEntry,
  generateWorkerEntry,
  assertCloudflarePagesPresetRemoved,
  shimCloudflarePagesModuleTimers,
  isAwsAmplifyPreset,
  configureAwsLambdaRuntimeOutput,
  isCloudflareModulePreset,
  configureAwsAmplifyRuntimeOutput,
  isDurableBackgroundDeployEnabled,
  isIntegrationDurableDispatchDeployEnabled,
  isKeepWarmBackgroundDeployEnabled,
  isKeepWarmDeployEnabled,
  resolveKeepWarmSchedule,
  resolveVercelSweepCronSchedule,
  NETLIFY_RECURRING_JOBS_FUNCTION_NAME,
  NITRO_RUNTIME_IGNORE_PATTERNS,
  nitroNoExternalsForPreset,
  nitroServerRolldownConfigForPreset,
  nitroServerCodeSplittingGroupsForPreset,
  patchCloudflareModuleNitroEntry,
  publicRecurringJobsSweepPath,
  pruneServerlessFunctionDeadWeight,
  readVercelSweepCron,
  removeNetlifyStaticRootShell,
  resolveNitroBundledYjsEntry,
  resolveNitroBuildReplacements,
  runNitroBuildPipeline,
  sanitizeServerlessFunctionPackageManifest,
  shouldBundleYjsRuntimeForPreset,
  shouldBundleFfmpegStaticForServerless,
  writeSingleTemplateNetlifyRedirects,
  shouldRemoveNetlifyStaticRootShell,
  shouldPreserveNetlifyStaticRootShell,
  vercelSweepCrons,
} from "./build.js";
import {
  pruneBrowserRuntimeFromNonAgentClone,
  pruneSsrIslandFromRewritingClone,
} from "./function-bundle.js";
import { IMMUTABLE_ASSET_CACHE_CONTROL } from "./immutable-assets.js";
import {
  renderNetlifyStaticHeaders,
  writeNetlifyStaticHeaders,
} from "./netlify-static-headers.js";

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("nitroNoExternalsForPreset", () => {
  it("bundles all Amplify dependencies and leaves Yjs external elsewhere", () => {
    expect(nitroNoExternalsForPreset("netlify")).toEqual([]);
    expect(nitroNoExternalsForPreset("vercel")).toEqual([]);
    expect(nitroNoExternalsForPreset("aws-lambda")).toEqual([]);
    expect(nitroNoExternalsForPreset("aws_amplify")).toBe(true);
    expect(nitroNoExternalsForPreset("aws-amplify")).toBe(true);
    expect(nitroNoExternalsForPreset("awsAmplify")).toBe(true);
    expect(nitroNoExternalsForPreset("node")).toEqual([]);
    expect(nitroNoExternalsForPreset("node-server")).toEqual([]);
  });

  it("bundles every dependency for edge output", () => {
    expect(nitroNoExternalsForPreset("cloudflare-pages")).toBe(true);
    expect(nitroNoExternalsForPreset("cloudflare_module")).toBe(true);
    expect(nitroNoExternalsForPreset("deno-deploy")).toBe(true);
  });
});

describe("shouldBundleYjsRuntimeForPreset", () => {
  it("covers Node and serverless output but leaves self-contained edge presets to Nitro", () => {
    for (const preset of [
      "node",
      "node-server",
      "netlify",
      "vercel",
      "aws-lambda",
      "aws_lambda",
      "awsLambda",
    ]) {
      expect(shouldBundleYjsRuntimeForPreset(preset)).toBe(true);
    }
    expect(shouldBundleYjsRuntimeForPreset("cloudflare-pages")).toBe(false);
    expect(shouldBundleYjsRuntimeForPreset("deno-deploy")).toBe(false);
  });
});

describe("nitroServerCodeSplittingGroupsForPreset", () => {
  it("co-locates Core and Creative Context for Node-style output", () => {
    for (const preset of [
      "vercel",
      "netlify",
      "aws_amplify",
      "aws-amplify",
      "awsAmplify",
    ]) {
      const groups = nitroServerCodeSplittingGroupsForPreset(preset);
      const coreGroup = groups.find(
        (group) => group.name("") === "agent-native-core",
      );
      expect(
        coreGroup?.test.test("/node_modules/@agent-native/core/server.js"),
      ).toBe(true);
      expect(
        coreGroup?.test.test(
          "/node_modules/@agent-native/creative-context/server.js",
        ),
      ).toBe(true);
      expect(
        coreGroup?.test.test("/node_modules/@agent-native/toolkit/server.js"),
      ).toBe(false);
    }
    expect(nitroServerCodeSplittingGroupsForPreset("cloudflare-pages")).toEqual(
      [],
    );
  });

  it("keeps drizzle-orm in one chunk, above every other group", () => {
    const groups = nitroServerCodeSplittingGroupsForPreset("netlify");
    const drizzle = groups.find(
      (group) => group.name("") === "_libs/drizzle-orm",
    );
    expect(
      drizzle?.test.test(
        "/repo/node_modules/.pnpm/drizzle-orm@0.45.2/node_modules/drizzle-orm/pg-core/query-builders/delete.js",
      ),
    ).toBe(true);
    expect(
      drizzle?.test.test("C:\\repo\\node_modules\\drizzle-orm\\index.js"),
    ).toBe(true);
    expect(
      drizzle?.test.test("/repo/node_modules/drizzle-orm-extras/index.js"),
    ).toBe(false);
    expect(drizzle && "entriesAware" in drizzle).toBe(false);
    const otherPriorities = groups
      .filter((group) => group !== drizzle)
      .map((group) => ("priority" in group ? Number(group.priority) : 0));
    expect(Math.max(0, ...otherPriorities)).toBeLessThan(
      Number(drizzle && "priority" in drizzle ? drizzle.priority : 0),
    );
  });

  it("passes the groups through Nitro's Rolldown configuration", () => {
    const config = nitroServerRolldownConfigForPreset("vercel");

    expect(
      config.output?.codeSplitting?.groups.map((group) => group.name("")),
    ).toEqual(["_libs/drizzle-orm", "server-initial", "agent-native-core"]);
    expect(
      config.output?.codeSplitting?.groups.map((group) => group.debugName),
    ).toEqual(["drizzle-orm", "server-initial", "agent-native-core"]);
  });
});

describe("Nitro server code-splitting output", { timeout: 30_000 }, () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const dir of dirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("emits Core and Creative Context in the configured package chunk", async () => {
    const appDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "agent-native-nitro-chunk-test-"),
    );
    dirs.push(appDir);

    for (const [packageName, source] of [
      [
        "core",
        'import { creativeMarker } from "@agent-native/creative-context"; export const coreMarker = "core-marker"; export const coreValue = coreMarker + creativeMarker;\n',
      ],
      [
        "creative-context",
        'import { coreMarker } from "@agent-native/core"; export const creativeMarker = "creative-marker"; export const contextValue = coreMarker + creativeMarker;\n',
      ],
    ]) {
      const packageDir = path.join(
        appDir,
        "node_modules",
        "@agent-native",
        packageName,
      );
      fs.mkdirSync(packageDir, { recursive: true });
      fs.writeFileSync(
        path.join(packageDir, "package.json"),
        JSON.stringify({ type: "module", exports: "./index.js" }),
      );
      fs.writeFileSync(path.join(packageDir, "index.js"), source);
    }

    const routesDir = path.join(appDir, "server", "routes");
    fs.mkdirSync(routesDir, { recursive: true });
    fs.writeFileSync(
      path.join(routesDir, "index.ts"),
      'import { coreValue } from "@agent-native/core"; export default defineEventHandler(() => coreValue);\n',
    );

    const { build, createNitro, prepare } = await import("nitro/builder");
    const nitro = await createNitro({
      rootDir: appDir,
      preset: "node",
      dev: false,
      minify: false,
      noExternals: true,
      serverDir: "./server",
      rolldownConfig: nitroServerRolldownConfigForPreset("node"),
    });
    await prepare(nitro);
    await build(nitro);

    const outputDir = nitro.options.output.serverDir;
    const packageChunks = fs
      .readdirSync(outputDir)
      .filter(
        (file) => /^agent-native-core[+~]/.test(file) && file.endsWith(".mjs"),
      );

    expect(packageChunks).toHaveLength(1);
    const packageChunk = fs.readFileSync(
      path.join(outputDir, packageChunks[0]!),
      "utf8",
    );
    expect(packageChunk).toContain("core-marker");
    expect(packageChunk).toContain("creative-marker");
    await nitro.close();
  });
});

describe("Nitro server function names", { timeout: 30_000 }, () => {
  it("keeps function names through minification", async () => {
    const appDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "agent-native-nitro-names-test-"),
    );
    try {
      const routesDir = path.join(appDir, "server", "routes");
      fs.mkdirSync(routesDir, { recursive: true });
      fs.writeFileSync(
        path.join(routesDir, "index.ts"),
        "function readSettingRawForTest() { return new Error().stack; }\nexport default defineEventHandler(() => readSettingRawForTest());\n",
      );

      const { build, createNitro, prepare } = await import("nitro/builder");
      const nitro = await createNitro({
        rootDir: appDir,
        preset: "node",
        dev: false,
        minify: true,
        noExternals: true,
        serverDir: "./server",
        rolldownConfig: nitroServerRolldownConfigForPreset("node"),
      });
      await prepare(nitro);
      await build(nitro);

      const outputDir = nitro.options.output.serverDir;
      const output = fs
        .readdirSync(outputDir, { recursive: true })
        .map(String)
        .filter((file) => file.endsWith(".mjs"))
        .map((file) => fs.readFileSync(path.join(outputDir, file), "utf8"))
        .join("\n");
      expect(output).toContain("readSettingRawForTest");
      await nitro.close();
    } finally {
      fs.rmSync(appDir, { recursive: true, force: true });
    }
  });
});

describe("serverless lazy framework chunks", { timeout: 30_000 }, () => {
  it("keeps optional framework code out of the initial entry graph", async () => {
    const dir = fs.mkdtempSync(
      path.join(os.tmpdir(), "lazy-framework-chunks-"),
    );
    try {
      const core = path.join(dir, "node_modules/@agent-native/core");
      fs.mkdirSync(core, { recursive: true });
      fs.writeFileSync(
        path.join(core, "package.json"),
        JSON.stringify({
          type: "module",
          exports: "./index.js",
        }),
      );
      fs.writeFileSync(
        path.join(core, "index.js"),
        'export const ready = "ready"; export const optional = () => import("./optional.js");',
      );
      fs.writeFileSync(
        path.join(core, "optional.js"),
        'globalThis.__optionalFrameworkLoaded = (globalThis.__optionalFrameworkLoaded || 0) + 1; export const value = "optional-framework-marker";',
      );
      fs.writeFileSync(
        path.join(dir, "entry.js"),
        'export { ready, optional } from "@agent-native/core";',
      );
      fs.writeFileSync(
        path.join(dir, "second.js"),
        'export { ready, optional } from "@agent-native/core";',
      );
      const { rolldown } = await import(
        createRequire(import.meta.resolve("nitro/builder")).resolve("rolldown")
      );
      const bundle = await rolldown({
        input: {
          first: path.join(dir, "entry.js"),
          second: path.join(dir, "second.js"),
        },
      });
      try {
        const { output } = await bundle.generate({
          format: "esm",
          ...nitroServerRolldownConfigForPreset("netlify").output,
        });
        const chunks = new Map(
          output
            .filter((item) => item.type === "chunk")
            .map((item) => [item.fileName, item]),
        );
        const entries = [...chunks.values()].filter((item) => item.isEntry);
        expect(entries).toHaveLength(2);
        const visited = new Set<string>();
        const visit = (name: string) => {
          if (visited.has(name)) return;
          visited.add(name);
          const chunk = chunks.get(name)!;
          expect(chunk.code).not.toContain("optional-framework-marker");
          for (const dependency of chunk.imports) visit(dependency);
        };
        for (const entry of entries) visit(entry.fileName);
        expect(
          [...chunks.values()].some((chunk) =>
            chunk.code.includes("optional-framework-marker"),
          ),
        ).toBe(true);
        const out = path.join(dir, "built");
        fs.mkdirSync(out);
        for (const chunk of chunks.values()) {
          fs.writeFileSync(path.join(out, chunk.fileName), chunk.code);
        }
        const urls = entries.map(
          (entry) => pathToFileURL(path.join(out, entry.fileName)).href,
        );
        const observed = JSON.parse(
          execFileSync(
            process.execPath,
            [
              "--input-type=module",
              "-e",
              `
            const [first, second] = await Promise.all(${JSON.stringify(urls)}.map(url => import(url)));
            const before = globalThis.__optionalFrameworkLoaded || 0;
            const [one, two] = await Promise.all([first.optional(), second.optional()]);
            console.log(JSON.stringify({before, after: globalThis.__optionalFrameworkLoaded,
              same: one === two, value: one.value, ready: first.ready === second.ready}));`,
            ],
            { encoding: "utf8" },
          ),
        );
        expect(observed).toEqual({
          before: 0,
          after: 1,
          same: true,
          value: "optional-framework-marker",
          ready: true,
        });
      } finally {
        await bundle.close();
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("server icon ESM resolution", () => {
  it("uses each importer's installed ESM entry without changing package versions", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "server-icon-esm-"));
    try {
      const plugin = createServerIconEsmPlugin(dir);
      for (const app of ["first", "second"]) {
        const root = path.join(dir, app);
        const pkg = path.join(root, "node_modules/@tabler/icons-react");
        fs.mkdirSync(pkg, { recursive: true });
        fs.writeFileSync(
          path.join(pkg, "package.json"),
          JSON.stringify({
            main: "all.cjs",
            module: "selected.mjs",
          }),
        );
        fs.writeFileSync(
          path.join(pkg, "all.cjs"),
          'exports.IconSelected = "selected"; exports.IconUnused = "unused-icon-marker";',
        );
        fs.writeFileSync(
          path.join(pkg, "selected.mjs"),
          'export const IconSelected = "selected"; export const IconUnused = "unused-icon-marker";',
        );
        const entry = path.join(root, "entry.mjs");
        fs.writeFileSync(
          entry,
          'export { IconSelected } from "@tabler/icons-react";',
        );
        expect(plugin.resolveId("@tabler/icons-react", entry)).toBe(
          fs.realpathSync(path.join(pkg, "selected.mjs")),
        );
        const { rolldown } = await import(
          createRequire(import.meta.resolve("nitro/builder")).resolve(
            "rolldown",
          )
        );
        const bundle = await rolldown({ input: entry, plugins: [plugin] });
        try {
          const result = await bundle.generate({ format: "esm" });
          const code = result.output
            .filter((x) => x.type === "chunk")
            .map((x) => x.code)
            .join("\n");
          expect(code).toContain("selected");
          expect(code).not.toContain("unused-icon-marker");
        } finally {
          await bundle.close();
        }
      }
      expect(plugin.resolveId("react", path.join(dir, "entry.mjs"))).toBeNull();
      const noEsm = path.join(dir, "no-esm/node_modules/@tabler/icons-react");
      fs.mkdirSync(noEsm, { recursive: true });
      fs.writeFileSync(
        path.join(noEsm, "package.json"),
        JSON.stringify({ main: "index.cjs" }),
      );
      fs.writeFileSync(path.join(noEsm, "index.cjs"), "module.exports = {};");
      expect(
        plugin.resolveId(
          "@tabler/icons-react",
          path.join(dir, "no-esm/entry.mjs"),
        ),
      ).toBeNull();
      for (const [app, module] of [
        ["directory", "."],
        ["escape", "../../../outside.mjs"],
      ]) {
        const pkg = path.join(dir, app!, "node_modules/@tabler/icons-react");
        fs.mkdirSync(pkg, { recursive: true });
        fs.writeFileSync(
          path.join(pkg, "package.json"),
          JSON.stringify({ module }),
        );
        fs.writeFileSync(
          path.join(dir, app!, "outside.mjs"),
          "export default 'outside';",
        );
        expect(
          plugin.resolveId(
            "@tabler/icons-react",
            path.join(dir, app!, "entry.mjs"),
          ),
        ).toBeNull();
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("isAwsAmplifyPreset", () => {
  it("accepts Nitro's standard name and alias", () => {
    expect(isAwsAmplifyPreset("aws_amplify")).toBe(true);
    expect(isAwsAmplifyPreset("aws-amplify")).toBe(true);
    expect(isAwsAmplifyPreset("awsAmplify")).toBe(true);
    expect(isAwsAmplifyPreset("node")).toBe(false);
  });
});

describe("AWS Lambda streaming runtime output", () => {
  it("loads env before lazily importing Nitro's streaming handler", async () => {
    const appDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "agent-native-lambda-stream-test-"),
    );
    tempDirs.push(appDir);
    const serverDir = path.join(appDir, "server");
    fs.mkdirSync(serverDir, { recursive: true });
    fs.writeFileSync(
      path.join(serverDir, "index.mjs"),
      "export const handler = () => {};\n",
    );

    configureAwsLambdaRuntimeOutput(serverDir, appDir, {
      APP_URL: "https://calendar.example.test",
      AGENT_NATIVE_AGENT_CHAT_STREAM_RUNTIME: "1",
      BETTER_AUTH_SECRET: "lambda-example-secret",
      UNDECLARED_SECRET: "must-not-ship",
    });

    expect(fs.readFileSync(path.join(serverDir, ".env"), "utf8")).toContain(
      'AGENT_NATIVE_AGENT_CHAT_STREAM_RUNTIME="1"',
    );
    expect(fs.readFileSync(path.join(serverDir, ".env"), "utf8")).toContain(
      'APP_URL="https://calendar.example.test"',
    );
    expect(fs.readFileSync(path.join(serverDir, ".env"), "utf8")).toContain(
      'BETTER_AUTH_SECRET="lambda-example-secret"',
    );
    expect(fs.readFileSync(path.join(serverDir, ".env"), "utf8")).not.toContain(
      "UNDECLARED_SECRET",
    );
    expect(fs.readFileSync(path.join(serverDir, "server.js"), "utf8")).toBe(
      "// AWS Lambda loads env vars before evaluating Nitro's ESM handler.\n" +
        'import { dirname, join } from "node:path";\n' +
        'import { fileURLToPath } from "node:url";\n' +
        'process.loadEnvFile(join(dirname(fileURLToPath(import.meta.url)), ".env"));\n' +
        'const { handler } = await import("./index.mjs");\n' +
        "export { handler };\n",
    );
    expect(
      JSON.parse(fs.readFileSync(path.join(serverDir, "package.json"), "utf8")),
    ).toMatchObject({ type: "module" });
    const archiveHandler = await import(
      pathToFileURL(path.join(serverDir, "server.js")).href
    );
    expect(typeof archiveHandler.handler).toBe("function");
  });

  it("writes response metadata through Nitro's Lambda stream wrapper", () => {
    const runtime = generateAwsLambdaStreamingRuntimeEntry();

    expect(runtime).toContain("awslambda.HttpResponseStream.from");
    expect(runtime).toContain("streamToNodeStream(body.getReader(), writer)");
    expect(runtime).not.toContain("streamToNodeStream(reader, responseStream)");
  });
});

describe("AWS Amplify runtime output", () => {
  it("keeps workspace app-scoped database URLs in the runtime env", () => {
    const appDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "agent-native-amplify-workspace-test-"),
    );
    tempDirs.push(appDir);
    const serverDir = path.join(appDir, "compute");
    fs.mkdirSync(serverDir, { recursive: true });
    fs.writeFileSync(path.join(serverDir, "index.mjs"), "");

    configureAwsAmplifyRuntimeOutput(serverDir, appDir, {
      APP_NAME: "",
      AGENT_NATIVE_WORKSPACE_APP_ID: "account-expert",
      ACCOUNT_EXPERT_DATABASE_URL: "postgres://account-expert.example/db",
      ACCOUNT_EXPERT_DATABASE_URL_UNPOOLED:
        "postgres://account-expert-direct.example/db",
    });

    const runtimeEnv = fs.readFileSync(path.join(serverDir, ".env"), "utf8");
    expect(runtimeEnv).toContain(
      'AGENT_NATIVE_WORKSPACE_APP_ID="account-expert"',
    );
    expect(runtimeEnv).toContain(
      'ACCOUNT_EXPERT_DATABASE_URL="postgres://account-expert.example/db"',
    );
    expect(runtimeEnv).toContain(
      'ACCOUNT_EXPERT_DATABASE_URL_UNPOOLED="postgres://account-expert-direct.example/db"',
    );
  });

  it("uses the VITE workspace app ID for app-scoped database URLs", () => {
    const appDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "agent-native-amplify-vite-workspace-test-"),
    );
    tempDirs.push(appDir);
    const serverDir = path.join(appDir, "compute");
    fs.mkdirSync(serverDir, { recursive: true });
    fs.writeFileSync(path.join(serverDir, "index.mjs"), "");

    configureAwsAmplifyRuntimeOutput(serverDir, appDir, {
      APP_NAME: "",
      VITE_AGENT_NATIVE_WORKSPACE_APP_ID: "account-expert",
      ACCOUNT_EXPERT_DATABASE_URL: "postgres://account-expert.example/db",
      ACCOUNT_EXPERT_DATABASE_URL_UNPOOLED:
        "postgres://account-expert-direct.example/db",
    });

    const runtimeEnv = fs.readFileSync(path.join(serverDir, ".env"), "utf8");
    expect(runtimeEnv).toContain(
      'VITE_AGENT_NATIVE_WORKSPACE_APP_ID="account-expert"',
    );
    expect(runtimeEnv).toContain(
      'ACCOUNT_EXPERT_DATABASE_URL="postgres://account-expert.example/db"',
    );
    expect(runtimeEnv).toContain(
      'ACCOUNT_EXPERT_DATABASE_URL_UNPOOLED="postgres://account-expert-direct.example/db"',
    );
  });

  it.each([
    ["trims a padded primary workspace ID", " account-expert ", "ignored"],
    ["skips a blank primary ID", "   ", "account-expert"],
  ])("%s", (_name, workspaceAppId, viteWorkspaceAppId) => {
    const appDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "agent-native-amplify-normalized-workspace-test-"),
    );
    tempDirs.push(appDir);
    const serverDir = path.join(appDir, "compute");
    fs.mkdirSync(serverDir, { recursive: true });
    fs.writeFileSync(path.join(serverDir, "index.mjs"), "");

    configureAwsAmplifyRuntimeOutput(serverDir, appDir, {
      APP_NAME: "",
      AGENT_NATIVE_WORKSPACE_APP_ID: workspaceAppId,
      VITE_AGENT_NATIVE_WORKSPACE_APP_ID: viteWorkspaceAppId,
      ACCOUNT_EXPERT_DATABASE_URL: "postgres://account-expert.example/db",
      ACCOUNT_EXPERT_DATABASE_URL_UNPOOLED:
        "postgres://account-expert-direct.example/db",
    });

    const runtimeEnv = fs.readFileSync(path.join(serverDir, ".env"), "utf8");
    expect(runtimeEnv).toContain(
      'ACCOUNT_EXPERT_DATABASE_URL="postgres://account-expert.example/db"',
    );
    expect(runtimeEnv).toContain(
      'ACCOUNT_EXPERT_DATABASE_URL_UNPOOLED="postgres://account-expert-direct.example/db"',
    );
  });

  it("loads declared env keys before Nitro's compute entry", () => {
    const appDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "agent-native-amplify-test-"),
    );
    tempDirs.push(appDir);
    const serverDir = path.join(appDir, "compute");
    fs.mkdirSync(serverDir, { recursive: true });
    fs.writeFileSync(
      path.join(appDir, ".env.example"),
      "# DECLARED_SECRET=\n# VITE_PUBLIC=value\n",
    );
    fs.writeFileSync(
      path.join(serverDir, "index.mjs"),
      'if (process.env.DECLARED_SECRET !== "line1\\nline2") process.exit(1);\n',
    );

    configureAwsAmplifyRuntimeOutput(serverDir, appDir, {
      APP_URL: "https://example.test",
      DECLARED_SECRET: "line1\nline2",
      VITE_PUBLIC: "public",
      RESEND_API_KEY: "resend-example-key",
      SENDGRID_API_KEY: "sendgrid-example-key",
      EMAIL_FROM: "Calendar <calendar@example.test>",
      OPENAI_API_KEY: "openai-example-key",
      APP_NAME: "my-calendar",
      MY_CALENDAR_SECRETS_ENCRYPTION_KEY: "app-scoped-example-key",
      MY_CALENDAR_DATABASE_URL: "postgres://calendar.example/db",
      MY_CALENDAR_DATABASE_URL_UNPOOLED:
        "postgres://calendar.example/direct-db",
      SECRETS_ENCRYPTION_KEY: "generic-encryption-key",
      WORKSPACE_SECRETS_ENCRYPTION_KEY: "workspace-encryption-key",
      WORKSPACE_SECRETS_ENCRYPTION_KEY_PREVIOUS:
        "previous-workspace-encryption-key",
      AGENT_ENGINE: "ai-sdk:openai",
      AGENT_NATIVE_WORKSPACE: "true",
      WEBHOOK_BASE_URL: "https://example.test/webhooks",
      AUTH_REQUIRE_EMAIL_VERIFICATION: "1",
      AGENT_NATIVE_BUILDER_RELAY_SECRET: "relay-example-secret",
      AGENT_NATIVE_BUILDER_RELAY_TARGET_ORIGINS: "https://preview.example.test",
      AGENT_NATIVE_BUILDER_RELAY_TARGET_DOMAIN_SUFFIXES:
        ".builder-preview.example",
      UNDECLARED_SECRET: "must-not-ship",
      AWS_SECRET_ACCESS_KEY: "must-not-ship",
    });

    const runtimeEnv = fs.readFileSync(path.join(serverDir, ".env"), "utf8");
    expect(runtimeEnv).toContain('APP_URL="https://example.test"');
    expect(runtimeEnv).toContain('DECLARED_SECRET="line1\\nline2"');
    expect(runtimeEnv).toContain('VITE_PUBLIC="public"');
    expect(runtimeEnv).toContain('RESEND_API_KEY="resend-example-key"');
    expect(runtimeEnv).toContain('SENDGRID_API_KEY="sendgrid-example-key"');
    expect(runtimeEnv).toContain(
      'EMAIL_FROM="Calendar <calendar@example.test>"',
    );
    expect(runtimeEnv).toContain('OPENAI_API_KEY="openai-example-key"');
    expect(runtimeEnv).toContain(
      'MY_CALENDAR_SECRETS_ENCRYPTION_KEY="app-scoped-example-key"',
    );
    expect(runtimeEnv).toContain(
      'MY_CALENDAR_DATABASE_URL="postgres://calendar.example/db"',
    );
    expect(runtimeEnv).toContain(
      'MY_CALENDAR_DATABASE_URL_UNPOOLED="postgres://calendar.example/direct-db"',
    );
    expect(runtimeEnv).toContain(
      'SECRETS_ENCRYPTION_KEY="generic-encryption-key"',
    );
    expect(runtimeEnv).toContain(
      'WORKSPACE_SECRETS_ENCRYPTION_KEY="workspace-encryption-key"',
    );
    expect(runtimeEnv).toContain(
      'WORKSPACE_SECRETS_ENCRYPTION_KEY_PREVIOUS="previous-workspace-encryption-key"',
    );
    expect(runtimeEnv).toContain('AGENT_ENGINE="ai-sdk:openai"');
    expect(runtimeEnv).toContain('AGENT_NATIVE_WORKSPACE="true"');
    expect(runtimeEnv).toContain(
      'WEBHOOK_BASE_URL="https://example.test/webhooks"',
    );
    expect(runtimeEnv).toContain('AUTH_REQUIRE_EMAIL_VERIFICATION="1"');
    expect(runtimeEnv).toContain(
      'AGENT_NATIVE_BUILDER_RELAY_SECRET="relay-example-secret"',
    );
    expect(runtimeEnv).toContain(
      'AGENT_NATIVE_BUILDER_RELAY_TARGET_ORIGINS="https://preview.example.test"',
    );
    expect(runtimeEnv).toContain(
      'AGENT_NATIVE_BUILDER_RELAY_TARGET_DOMAIN_SUFFIXES=".builder-preview.example"',
    );
    expect(runtimeEnv).not.toContain("UNDECLARED_SECRET");
    expect(runtimeEnv).not.toContain("AWS_SECRET_ACCESS_KEY");
    expect(fs.readFileSync(path.join(serverDir, "server.js"), "utf8")).toBe(
      "// Amplify Hosting exposes env vars during build, not to SSR compute.\n" +
        'process.loadEnvFile(require("node:path").join(__dirname, ".env"));\n' +
        'import("./index.mjs");\n',
    );
    execFileSync(process.execPath, [path.join(serverDir, "server.js")], {
      cwd: serverDir,
      env: {},
    });
  });
});

describe("resolveNitroBuildReplacements", () => {
  it("falls back to the source build id before Netlify assigns a deploy id", () => {
    expect(
      resolveNitroBuildReplacements({
        DEPLOY_ID: "0",
        AGENT_NATIVE_BUILD_ID: "source-sha",
      })["process.env.AGENT_NATIVE_BUILD_ID"],
    ).toBe(JSON.stringify("source-sha"));
    expect(
      resolveNitroBuildReplacements({
        DEPLOY_ID: "deploy-id",
        AGENT_NATIVE_BUILD_ID: "source-sha",
      })["process.env.AGENT_NATIVE_BUILD_ID"],
    ).toBe(JSON.stringify("deploy-id"));
  });

  // Bare Node/Docker has no platform marker, so the hosted-database refusal
  // recognizes the deployed server by this marker plus a booted server.
  it("marks every production server bundle for the hosted-database refusal", () => {
    expect(
      resolveNitroBuildReplacements({})[
        "process.env.AGENT_NATIVE_BUILD_PRODUCTION_SERVER"
      ],
    ).toBe(JSON.stringify("true"));
  });

  it("embeds release migration ownership into the Nitro server bundle", () => {
    const replacements = resolveNitroBuildReplacements({
      AGENT_NATIVE_RELEASE_MIGRATIONS: " 1 ",
      AGENT_NATIVE_BETA_SCHEMA_OWNER: " production ",
    });

    expect(replacements["process.env.AGENT_NATIVE_RELEASE_MIGRATIONS"]).toBe(
      JSON.stringify("1"),
    );
    expect(replacements["process.env.AGENT_NATIVE_BETA_SCHEMA_OWNER"]).toBe(
      JSON.stringify("production"),
    );
  });

  it("embeds the build's recurring-jobs decision into the Nitro server bundle", () => {
    expect(
      resolveNitroBuildReplacements({})[
        "process.env.AGENT_NATIVE_BUILD_RECURRING_JOBS"
      ],
    ).toBe(JSON.stringify("enabled"));
    expect(
      resolveNitroBuildReplacements({
        AGENT_NATIVE_DISABLE_RECURRING_JOBS: "true",
      })["process.env.AGENT_NATIVE_BUILD_RECURRING_JOBS"],
    ).toBe(JSON.stringify("disabled"));
  });

  it("embeds the configured deployment lane into the Nitro server bundle", () => {
    const replacements = resolveNitroBuildReplacements({}, " beta ");

    expect(
      replacements["process.env.AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT"],
    ).toBe(JSON.stringify("beta"));
  });

  it("marks enterprise auth adapters only when enabled at build time", () => {
    const marker = "process.env.AGENT_NATIVE_BUILD_ENTERPRISE_AUTH";
    expect(resolveNitroBuildReplacements({})[marker]).toBe(
      JSON.stringify("false"),
    );
    expect(resolveNitroBuildReplacements({ AUTH_SSO: "true" })[marker]).toBe(
      JSON.stringify("true"),
    );
    expect(resolveNitroBuildReplacements({ AUTH_SCIM: "true" })[marker]).toBe(
      JSON.stringify("true"),
    );
    expect(resolveNitroBuildReplacements({ AUTH_SSO: "1" })[marker]).toBe(
      JSON.stringify("true"),
    );
    expect(resolveNitroBuildReplacements({ AUTH_SCIM: "on" })[marker]).toBe(
      JSON.stringify("true"),
    );
  });

  it("falls back to the source revision for the server build id", () => {
    const replacements = resolveNitroBuildReplacements({
      COMMIT_REF: "commit-auth-client-123",
    });

    expect(replacements["process.env.AGENT_NATIVE_BUILD_ID"]).toBe(
      JSON.stringify("commit-auth-client-123"),
    );
  });

  it("uses the client build fallback when no server build metadata exists", () => {
    const replacements = resolveNitroBuildReplacements({});

    expect(replacements["process.env.AGENT_NATIVE_BUILD_ID"]).toBe(
      JSON.stringify("development"),
    );
  });

  it("prefers the shared Agent-Native build id over source revisions", () => {
    const replacements = resolveNitroBuildReplacements({
      AGENT_NATIVE_BUILD_ID: " agent-build-123 ",
      COMMIT_REF: "commit-auth-client-123",
    });

    expect(replacements["process.env.AGENT_NATIVE_BUILD_ID"]).toBe(
      JSON.stringify("agent-build-123"),
    );
  });

  it("embeds only the app's runtime package declarations for bundled engine checks", () => {
    const projectCwd = fs.mkdtempSync(
      path.join(process.cwd(), ".tmp-engine-package-marker-"),
    );
    try {
      fs.writeFileSync(
        path.join(projectCwd, "package.json"),
        JSON.stringify({
          dependencies: {
            ai: "^7",
            "@ai-sdk/openai": "^4",
          },
          optionalDependencies: { "optional-provider": "^1" },
          devDependencies: { "dev-only-provider": "^1" },
        }),
      );

      const replacements = resolveNitroBuildReplacements(
        {},
        undefined,
        projectCwd,
      );

      expect(
        replacements["process.env.AGENT_NATIVE_BUILD_ENGINE_PACKAGES"],
      ).toBe(
        JSON.stringify(
          JSON.stringify(["@ai-sdk/openai", "ai", "optional-provider"]),
        ),
      );
    } finally {
      fs.rmSync(projectCwd, { recursive: true, force: true });
    }
  });

  it("does not infer optional engine packages from a core-only app", () => {
    const projectCwd = fs.mkdtempSync(
      path.join(process.cwd(), ".tmp-engine-package-core-"),
    );
    try {
      fs.writeFileSync(
        path.join(projectCwd, "package.json"),
        JSON.stringify({
          dependencies: { "@agent-native/core": "workspace:*" },
        }),
      );

      const marker = JSON.parse(
        JSON.parse(
          resolveNitroBuildReplacements({}, undefined, projectCwd)[
            "process.env.AGENT_NATIVE_BUILD_ENGINE_PACKAGES"
          ],
        ),
      ) as string[];

      expect(marker).toContain("@agent-native/core");
      expect(marker).not.toContain("ai");
      expect(marker).not.toContain("@ai-sdk/openai");
    } finally {
      fs.rmSync(projectCwd, { recursive: true, force: true });
    }
  });

  it("embeds the first-run onboarding mode resolved from the app config", () => {
    expect(
      resolveNitroBuildReplacements({}, undefined, undefined, "off")[
        "process.env.AGENT_NATIVE_BUILD_FIRST_RUN_ONBOARDING"
      ],
    ).toBe(JSON.stringify("off"));
    expect(
      resolveNitroBuildReplacements({})[
        "process.env.AGENT_NATIVE_BUILD_FIRST_RUN_ONBOARDING"
      ],
    ).toBe(JSON.stringify(""));
  });

  it("embeds the hosted harness setting resolved from the app config", () => {
    expect(
      resolveNitroBuildReplacements({}, undefined, undefined, "", "true")[
        "process.env.AGENT_NATIVE_BUILD_HARNESS"
      ],
    ).toBe(JSON.stringify("true"));
    expect(
      resolveNitroBuildReplacements({})[
        "process.env.AGENT_NATIVE_BUILD_HARNESS"
      ],
    ).toBe(JSON.stringify(""));
  });

  it("embeds the app's required env names for the configuration probe", () => {
    expect(
      resolveNitroBuildReplacements(
        {},
        undefined,
        undefined,
        "",
        "",
        '["NOTION_API_KEY"]',
      )["process.env.AGENT_NATIVE_BUILD_REQUIRED_ENV"],
    ).toBe(JSON.stringify('["NOTION_API_KEY"]'));
    expect(
      resolveNitroBuildReplacements({})[
        "process.env.AGENT_NATIVE_BUILD_REQUIRED_ENV"
      ],
    ).toBe(JSON.stringify(""));
  });
});

describe("isCloudflareModulePreset", () => {
  it("recognizes Nitro's module preset and its CLI spelling", () => {
    expect(isCloudflareModulePreset("cloudflare_module")).toBe(true);
    expect(isCloudflareModulePreset("cloudflare-module")).toBe(true);
    expect(isCloudflareModulePreset("cloudflare_pages")).toBe(false);
  });
});

describe("assertCloudflarePagesPresetRemoved", () => {
  it("exits when the removed Cloudflare Pages preset is requested", () => {
    const exit = vi.spyOn(process, "exit").mockImplementation(() => {
      throw new Error("exit");
    });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(() =>
        assertCloudflarePagesPresetRemoved("cloudflare_pages"),
      ).toThrow("exit");
      expect(() =>
        assertCloudflarePagesPresetRemoved("cloudflare-pages"),
      ).toThrow("exit");
      expect(error).toHaveBeenCalledWith(
        expect.stringContaining("Cloudflare Pages was removed"),
      );
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });
});

describe("Cloudflare module Worker entry", () => {
  afterEach(() => {
    Reflect.deleteProperty(
      globalThis as Record<string, unknown>,
      "__AGENT_NATIVE_CLOUDFLARE_PRODUCTION__",
    );
  });

  it("defers Nitro's handler and lifecycle initialization", () => {
    const source =
      'function ki(e){let t=Ei(),n=Di();return{async fetch(n,r,i){globalThis.__env__=r,g(n,{env:r,context:i});return await t.fetch(n)},scheduled(e,t,r){r.waitUntil(n.callHook("scheduled",e))}}';

    const patched = patchCloudflareModuleNitroEntry(source);

    expect(patched).toContain("let t,n;");
    expect(patched).toContain("t??=Ei();");
    expect(patched).toContain('(n??=Di()).callHook("scheduled",e)');
    expect(patched).not.toContain("let t=Ei(),n=Di();");
  });

  it("defers Nitro initialization until bindings are available", () => {
    const entry = generateCloudflareModuleWorkerEntry();

    expect(entry).toContain("globalThis.__env__ = env;");
    expect(entry).toContain('process.env.NODE_ENV === "production";\n}');
    expect(entry).not.toContain("globalThis.__cf_ctx");
    expect(entry).toContain(
      "const requestWithWaitUntil = copyCloudflareRequestMetadata(",
    );
    expect(entry).toContain(
      'import { runWithRequestDbPoolScope } from "@agent-native/core/db/request-pool-context";',
    );
    expect(entry).toContain("function createRequestDbPoolScopeContext(ctx)");
    expect(entry).toContain(
      "return runWithRequestDbPoolScope(true, scopedCtx, async () => {",
    );
    expect(entry).toContain(
      "requestWithWaitUntil.waitUntil = ctx.waitUntil.bind(ctx);",
    );
    expect(entry).toContain("function initializeBindings(env)");
    expect(entry).not.toContain("export * from");
    expect(entry).toContain(
      "const h = await loadHandler();\n    __cfRestoreModuleTimers();\n    return h.fetch",
    );
    expect(entry).toContain('await import("./index.mjs")');
    expect(entry).toContain("async scheduled(controller, env, ctx)");
    expect(entry).toContain("async queue(batch, env, ctx)");
    expect(entry).toContain("async email(message, env, ctx)");
    expect(entry).toContain("async tail(traces, env, ctx)");
    expect(entry).toContain("async trace(traces, env, ctx)");
  });

  it("restores the real setInterval before the loaded handler runs, even on a cold isolate", async () => {
    const dir = makeTempDir();
    linkCorePackageForWorker(dir);
    const marker = "__test_captured_set_interval__";
    fs.writeFileSync(
      path.join(dir, "index.mjs"),
      `
// A module-scope timer, the same shape patchCloudflareModuleServerOutput
// shims in a real Nitro dependency chunk.
setInterval(() => {}, 60_000).unref?.();

export default {
  async fetch() {
    globalThis.${marker} = setInterval;
    return new Response("ok");
  },
};
`,
    );
    patchCloudflareModuleServerOutput(dir);

    const entryPath = path.join(dir, "worker.mjs");
    fs.writeFileSync(entryPath, generateCloudflareModuleWorkerEntry());

    const realSetIntervalBefore = globalThis.setInterval;
    try {
      const worker = (
        await import(`${pathToFileURL(entryPath).href}?t=${Date.now()}`)
      ).default;

      await worker.fetch(new Request("https://app.test/"), {}, {});

      expect((globalThis as Record<string, unknown>)[marker]).toBe(
        realSetIntervalBefore,
      );
    } finally {
      globalThis.setInterval = realSetIntervalBefore;
      Reflect.deleteProperty(globalThis as Record<string, unknown>, marker);
      Reflect.deleteProperty(
        globalThis as Record<string, unknown>,
        "__cfModuleOrigSetInterval",
      );
    }
  });

  it("copies immutable incoming Requests before attaching waitUntil", async () => {
    const dir = makeTempDir();
    linkCorePackageForWorker(dir);
    const marker = "__test_cloudflare_module_request__";
    fs.writeFileSync(
      path.join(dir, "index.mjs"),
      `
export default {
  async fetch(request) {
    const reader = request.body.getReader();
    const firstChunk = await reader.read();
    void reader.cancel("test complete");
    const body = new TextDecoder().decode(firstChunk.value);
    globalThis.${marker} = {
      request,
      cf: request.cf,
      url: request.url,
      method: request.method,
      contentType: request.headers.get("content-type"),
      body,
      waitUntil: typeof request.waitUntil,
      waitUntilConfigurable: Object.getOwnPropertyDescriptor(request, "waitUntil")?.configurable,
    };
    request.waitUntil(Promise.resolve("module-background-work"));
    return new Response("ok");
  },
};
`,
    );
    const entryPath = path.join(dir, "worker.mjs");
    fs.writeFileSync(entryPath, generateCloudflareModuleWorkerEntry());

    let bodySourceCancelled = false;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("module-payload"));
      },
      cancel() {
        bodySourceCancelled = true;
      },
    });
    const request = new Request("https://app.test/api/pools?mode=module", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body,
      duplex: "half",
    } as RequestInit);
    const cf = { colo: "SJC", asn: 15169 };
    Object.defineProperty(request, "cf", { configurable: true, value: cf });
    Object.freeze(request);
    const waitUntilPromises: Promise<unknown>[] = [];
    const ctx = {
      waitUntil(promise: Promise<unknown>) {
        waitUntilPromises.push(promise);
      },
    };

    try {
      const worker = (
        await import(`${pathToFileURL(entryPath).href}?t=${Date.now()}`)
      ).default;
      const response = await worker.fetch(request, {}, ctx);

      expect(await response.text()).toBe("ok");
      const observed = (globalThis as Record<string, unknown>)[marker] as {
        request: Request;
        cf: unknown;
        url: string;
        method: string;
        contentType: string | null;
        body: string;
        waitUntil: string;
        waitUntilConfigurable: boolean;
      };
      expect(observed.request).not.toBe(request);
      expect(observed.cf).toBe(cf);
      expect(observed.url).toBe("https://app.test/api/pools?mode=module");
      expect(observed.method).toBe("POST");
      expect(observed.contentType).toBe("text/plain");
      expect(observed.body).toBe("module-payload");
      await vi.waitFor(() => expect(bodySourceCancelled).toBe(true));
      expect(observed.waitUntil).toBe("function");
      expect(observed.waitUntilConfigurable).toBe(true);
      expect(request.waitUntil).toBeUndefined();
      expect(waitUntilPromises).toHaveLength(1);
      await expect(waitUntilPromises[0]).resolves.toBe(
        "module-background-work",
      );
    } finally {
      Reflect.deleteProperty(globalThis as Record<string, unknown>, marker);
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("scopes non-HTTP events across bundled copies and retains pools through waitUntil", async () => {
    const dir = makeTempDir();
    linkCorePackageForWorker(dir);
    const marker = "__test_cloudflare_event_scopes__";
    fs.writeFileSync(
      path.join(dir, "index.mjs"),
      `
import * as entryPoolContext from "@agent-native/core/db/request-pool-context";
const bundledPoolContext = await import(
  import.meta.resolve("@agent-native/core/db/request-pool-context") + "?bundled-handler-copy"
);
if (entryPoolContext.getCurrentRequestDbPoolScope === bundledPoolContext.getCurrentRequestDbPoolScope) {
  throw new Error("test requires a duplicate bundled request-pool module");
}
const { getCurrentRequestDbPoolScope, getOrCreateRequestDbPool } = bundledPoolContext;

function record(name, ctx) {
  const scope = getCurrentRequestDbPoolScope();
  if (!scope) throw new Error("missing request pool scope: " + name);
  const pool = getOrCreateRequestDbPool("event-test", () => ({ ended: false, async end() { this.ended = true; } }));
  globalThis.${marker}.events.push({ name, scope, pool });
  if (name === "queue" && !(ctx instanceof globalThis.${marker}.Context)) {
    throw new Error("event context lost its host prototype");
  }
  if (name === "queue") {
    ctx.waitUntil(new Promise((resolve) => {
      globalThis.${marker}.finishQueue = resolve;
    }).then(() => {
      if (getCurrentRequestDbPoolScope() !== scope) {
        throw new Error("waitUntil lost the event scope");
      }
      if (pool.ended) throw new Error("event pool closed before waitUntil work");
    }));
  }
}

export default {
  async fetch() { return new Response("ok"); },
  scheduled(_controller, _env, ctx) { record("scheduled", ctx); },
  email(_message, _env, ctx) { record("email", ctx); },
  queue(_batch, _env, ctx) { record("queue", ctx); },
  tail(_traces, _env, ctx) { record("tail", ctx); },
  trace(_traces, _env, ctx) { record("trace", ctx); },
};
`,
    );
    const entryPath = path.join(dir, "worker.mjs");
    fs.writeFileSync(entryPath, generateCloudflareModuleWorkerEntry());

    const waitUntilPromises: Promise<unknown>[] = [];
    class MockExecutionContext {
      waitUntil(promise: Promise<unknown>) {
        if (!Object.isFrozen(this)) {
          throw new Error("waitUntil was not bound to the host context");
        }
        waitUntilPromises.push(promise);
      }
    }
    const ctx = Object.freeze(new MockExecutionContext());
    const state = {
      events: [] as Array<{
        name: string;
        scope: object;
        pool: { ended: boolean };
      }>,
      finishQueue: undefined as (() => void) | undefined,
      Context: MockExecutionContext,
    };
    (globalThis as Record<string, unknown>)[marker] = state;

    try {
      const worker = (
        await import(`${pathToFileURL(entryPath).href}?t=${Date.now()}`)
      ).default;
      await worker.scheduled({ cron: "manual" }, {}, {});
      await worker.email({}, {}, {});
      await worker.queue({}, {}, ctx);
      await worker.tail([], {}, {});
      await worker.trace([], {}, {});

      expect(state.events.map(({ name }) => name)).toEqual([
        "scheduled",
        "email",
        "queue",
        "tail",
        "trace",
      ]);
      expect(new Set(state.events.map(({ scope }) => scope)).size).toBe(5);
      expect(waitUntilPromises).toHaveLength(1);
      expect(ctx).toBeInstanceOf(MockExecutionContext);
      expect(state.events[2].pool.ended).toBe(false);

      state.finishQueue?.();
      await expect(waitUntilPromises[0]).resolves.toBeUndefined();
      expect(state.events[2].pool.ended).toBe(true);
    } finally {
      Reflect.deleteProperty(globalThis as Record<string, unknown>, marker);
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("points Wrangler at the lazy entry while retaining the Nitro server", () => {
    const serverDir = makeTempDir();
    fs.writeFileSync(
      path.join(serverDir, "wrangler.json"),
      JSON.stringify({ main: "index.mjs", assets: { binding: "ASSETS" } }),
    );
    fs.writeFileSync(
      path.join(serverDir, "index.mjs"),
      'function ki(e){let t=Ei(),n=Di();return{async fetch(n,r,i){globalThis.__env__=r,g(n,{env:r,context:i});return await t.fetch(n)},scheduled(e,t,r){r.waitUntil(n.callHook("scheduled",e))}}',
    );

    configureCloudflareModuleWorkerOutput(serverDir);
    const outputConfig = JSON.parse(
      fs.readFileSync(path.join(serverDir, "wrangler.json"), "utf8"),
    );

    expect(outputConfig).toMatchObject({
      main: "worker.mjs",
      assets: { binding: "ASSETS" },
    });
    expect(outputConfig.compatibility_flags).toContain("nodejs_als");
    expect(outputConfig.triggers).toEqual({ crons: [CLOUDFLARE_SWEEP_CRON] });
    expect(
      fs.readFileSync(path.join(serverDir, "worker.mjs"), "utf8"),
    ).toContain('await import("./index.mjs")');
    expect(
      fs.readFileSync(path.join(serverDir, "index.mjs"), "utf8"),
    ).toContain("t??=Ei();");
  });

  it("adds the sweep cron once and keeps the app's own Cron Triggers", () => {
    const serverDir = makeTempDir();
    fs.writeFileSync(
      path.join(serverDir, "wrangler.json"),
      JSON.stringify({
        main: "index.mjs",
        triggers: { crons: ["0 0 * * *", CLOUDFLARE_SWEEP_CRON] },
      }),
    );
    fs.writeFileSync(
      path.join(serverDir, "index.mjs"),
      'function ki(e){let t=Ei(),n=Di();return{async fetch(n,r,i){globalThis.__env__=r,g(n,{env:r,context:i});return await t.fetch(n)},scheduled(e,t,r){r.waitUntil(n.callHook("scheduled",e))}}',
    );

    configureCloudflareModuleWorkerOutput(serverDir);
    const outputConfig = JSON.parse(
      fs.readFileSync(path.join(serverDir, "wrangler.json"), "utf8"),
    );

    expect(outputConfig.triggers).toEqual({
      crons: ["0 0 * * *", CLOUDFLARE_SWEEP_CRON],
    });
  });

  it("sweeps on the sweep cron with a token the sweep route accepts", async () => {
    const dir = makeTempDir();
    linkCorePackageForWorker(dir);
    fs.writeFileSync(
      path.join(dir, "index.mjs"),
      `
export default {
  async fetch(request) {
    globalThis.__test_sweep_requests__.push({
      url: request.url,
      method: request.method,
      authorization: request.headers.get("authorization"),
    });
    return new Response("{}", { status: globalThis.__test_sweep_status__ });
  },
  scheduled(controller) {
    globalThis.__test_scheduled_crons__.push(controller.cron);
  },
};
`,
    );
    const entryPath = path.join(dir, "worker.mjs");
    fs.writeFileSync(entryPath, generateCloudflareModuleWorkerEntry());

    const testGlobals = globalThis as Record<string, unknown>;
    const requests: Array<{
      url: string;
      method: string;
      authorization: string | null;
    }> = [];
    const scheduledCrons: string[] = [];
    testGlobals.__test_sweep_requests__ = requests;
    testGlobals.__test_scheduled_crons__ = scheduledCrons;
    testGlobals.__test_sweep_status__ = 200;
    const secret = "test-secret-do-not-use-in-prod";
    // The worker entry copies its bindings into process.env, as on Cloudflare.
    vi.stubEnv("A2A_SECRET", secret);
    vi.stubEnv("APP_URL", "https://app.example.com");
    const ctx = { waitUntil: () => {} };
    try {
      const worker = (
        await import(`${pathToFileURL(entryPath).href}?t=${Date.now()}`)
      ).default;
      const env = { A2A_SECRET: secret, APP_URL: "https://app.example.com" };

      await worker.scheduled({ cron: "0 0 * * *" }, env, ctx);
      expect(scheduledCrons).toEqual(["0 0 * * *"]);
      expect(requests).toHaveLength(0);

      await worker.scheduled({ cron: CLOUDFLARE_SWEEP_CRON }, env, ctx);
      expect(scheduledCrons).toEqual(["0 0 * * *", CLOUDFLARE_SWEEP_CRON]);
      expect(requests).toHaveLength(1);
      expect(requests[0]).toMatchObject({
        url: `https://app.example.com${RECURRING_JOBS_SWEEP_PATH}`,
        method: "POST",
      });
      const token = extractBearerToken(requests[0].authorization ?? undefined);
      expect(token).toBeTruthy();
      expect(
        verifyInternalToken(RECURRING_JOBS_SWEEP_TOKEN_SUBJECT, token!),
      ).toBe(true);

      testGlobals.__test_sweep_status__ = 401;
      await expect(
        worker.scheduled({ cron: CLOUDFLARE_SWEEP_CRON }, env, ctx),
      ).rejects.toThrow("Scheduled sweep failed (401)");

      await expect(
        worker.scheduled(
          { cron: CLOUDFLARE_SWEEP_CRON },
          { APP_URL: "https://app.example.com" },
          ctx,
        ),
      ).rejects.toThrow("A2A_SECRET is required");
    } finally {
      vi.unstubAllEnvs();
      for (const key of [
        "__test_sweep_requests__",
        "__test_scheduled_crons__",
        "__test_sweep_status__",
        "__env__",
        "__AGENT_NATIVE_CLOUDFLARE_PRODUCTION__",
      ]) {
        Reflect.deleteProperty(testGlobals, key);
      }
    }
  });

  it("keeps the scheduled pool open until both the app handler and sweep settle", async () => {
    const dir = makeTempDir();
    linkCorePackageForWorker(dir);
    const marker = "__test_scheduled_sweep_pool_lifetime__";
    fs.writeFileSync(
      path.join(dir, "index.mjs"),
      `
import {
  getCurrentRequestDbPoolScope,
  getOrCreateRequestDbPool,
} from "@agent-native/core/db/request-pool-context";

export default {
  async fetch() {
    const scope = getCurrentRequestDbPoolScope();
    const pool = getOrCreateRequestDbPool("scheduled-sweep-test", () => ({
      ended: false,
      async end() { this.ended = true; },
    }));
    globalThis.${marker}.pool = pool;
    globalThis.${marker}.releaseScheduled();
    await new Promise((resolve) => {
      globalThis.${marker}.finishSweep = resolve;
    });
    const samePool = getOrCreateRequestDbPool("scheduled-sweep-test", () => {
      throw new Error("the scheduled pool scope was replaced");
    });
    globalThis.${marker}.sweepPoolAlive = !pool.ended;
    globalThis.${marker}.sweepPoolSame = samePool === pool;
    globalThis.${marker}.sweepScopeSame = getCurrentRequestDbPoolScope() === scope;
    return new Response("{}");
  },
  scheduled() {
    return new Promise((resolve) => {
      globalThis.${marker}.releaseScheduled = resolve;
    }).then(() => {
      globalThis.${marker}.scheduledFailureReached = true;
      throw new Error("app scheduled handler failed");
    });
  },
};
`,
    );
    const entryPath = path.join(dir, "worker.mjs");
    fs.writeFileSync(entryPath, generateCloudflareModuleWorkerEntry());

    const state = {
      finishSweep: undefined as (() => void) | undefined,
      pool: undefined as { ended: boolean } | undefined,
      releaseScheduled: undefined as (() => void) | undefined,
      scheduledFailureReached: false,
      sweepPoolAlive: undefined as boolean | undefined,
      sweepPoolSame: undefined as boolean | undefined,
      sweepScopeSame: undefined as boolean | undefined,
    };
    const testGlobals = globalThis as Record<string, unknown>;
    testGlobals[marker] = state;
    const secret = "test-secret-do-not-use-in-prod";
    vi.stubEnv("A2A_SECRET", secret);

    let invocation: Promise<unknown> | undefined;
    try {
      const worker = (
        await import(`${pathToFileURL(entryPath).href}?t=${Date.now()}`)
      ).default;
      let settled = false;
      invocation = worker
        .scheduled({ cron: CLOUDFLARE_SWEEP_CRON }, { A2A_SECRET: secret }, {})
        .finally(() => {
          settled = true;
        });
      void invocation.catch(() => {});

      await vi.waitFor(() => expect(state.scheduledFailureReached).toBe(true));
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(state.pool).toBeDefined();
      expect(state.pool?.ended).toBe(false);
      expect(settled).toBe(false);

      state.finishSweep?.();
      await expect(invocation).rejects.toThrow("app scheduled handler failed");
      expect(state.sweepPoolAlive).toBe(true);
      expect(state.sweepPoolSame).toBe(true);
      expect(state.sweepScopeSame).toBe(true);
      expect(state.pool?.ended).toBe(true);
    } finally {
      state.finishSweep?.();
      await invocation?.catch(() => {});
      vi.unstubAllEnvs();
      for (const key of [
        marker,
        "__env__",
        "__AGENT_NATIVE_CLOUDFLARE_PRODUCTION__",
      ]) {
        Reflect.deleteProperty(testGlobals, key);
      }
    }
  });
});

describe("Cloudflare module bare externals", () => {
  const poolContext = "@agent-native/core/db/request-pool-context";

  it("finds and rewrites the Worker entry's own core import", () => {
    const entry = generateCloudflareModuleWorkerEntry();

    expect(collectNamedImportsFrom(entry, poolContext)).toEqual([
      "runWithRequestDbPoolScope",
    ]);
    const rewritten = rewriteModuleImportSpecifier(
      entry,
      poolContext,
      "./_libs/_agent-native_core_db_request-pool-context.mjs",
    );
    expect(rewritten).toContain(
      'from"./_libs/_agent-native_core_db_request-pool-context.mjs";',
    );
    expect(rewritten).not.toContain(`"${poolContext}"`);
  });

  it("finds named imports next to a default import", () => {
    expect(
      collectNamedImportsFrom('import Def, { a, b as c } from "pkg";', "pkg"),
    ).toEqual(["a", "b"]);
    expect(
      collectNamedImportsFrom(
        'import Def,{a}from"pkg";import{d}from"pkg";',
        "pkg",
      ),
    ).toEqual(["a", "d"]);
  });

  it("leaves out a default export imported by name", () => {
    expect(
      collectNamedImportsFrom('import{default as d,a}from"pkg";', "pkg"),
    ).toEqual(["a"]);
  });

  it("still matches minified imports", () => {
    const code = 'import{a,b as c}from"pkg";export*from"pkg";';

    expect(collectNamedImportsFrom(code, "pkg")).toEqual(["a", "b"]);
    expect(rewriteModuleImportSpecifier(code, "pkg", "./_libs/pkg.mjs")).toBe(
      'import{a,b as c}from"./_libs/pkg.mjs";export*from"./_libs/pkg.mjs";',
    );
  });

  it("bundles ES modules without a default export and CommonJS modules", async () => {
    const dir = makeTempDir();
    const esm = path.join(dir, "no-default.mjs");
    const cjs = path.join(dir, "legacy.cjs");
    fs.writeFileSync(esm, "export function run() { return 'esm'; }\n");
    fs.writeFileSync(cjs, "module.exports = { run() { return 'cjs'; } };\n");
    const esbuild = resolveEsbuildCommand();
    const bundle = async (name: string, entryCode: string) => {
      const outFile = path.join(dir, `${name}.mjs`);
      execFileSync(
        esbuild.executable,
        [
          ...esbuild.args,
          "--bundle",
          `--outfile=${outFile}`,
          "--format=esm",
          "--platform=neutral",
          "--target=es2022",
          "--log-level=error",
        ],
        { input: entryCode, cwd: dir, stdio: ["pipe", "pipe", "pipe"] },
      );
      return import(pathToFileURL(outFile).href);
    };

    const named = await bundle(
      "named",
      cloudflareExternalBundleEntry(esm, ["run"]),
    );
    expect(named.run()).toBe("esm");
    const star = await bundle("star", cloudflareExternalBundleEntry(esm, []));
    expect(star.run()).toBe("esm");
    const legacy = await bundle(
      "legacy",
      cloudflareExternalBundleEntry(cjs, ["run"]),
    );
    expect(legacy.run()).toBe("cjs");
    expect(legacy.default.run()).toBe("cjs");
  });

  it("bundles a module whose exports share names with the entry's own bindings", async () => {
    const dir = makeTempDir();
    const esm = path.join(dir, "colliding.mjs");
    fs.writeFileSync(
      esm,
      "export const _ns = 'ns';\nexport const _mod = 'mod';\nexport const __ns = 'ns2';\n",
    );
    const outFile = path.join(dir, "colliding-bundle.mjs");
    const esbuild = resolveEsbuildCommand();
    execFileSync(
      esbuild.executable,
      [
        ...esbuild.args,
        "--bundle",
        `--outfile=${outFile}`,
        "--format=esm",
        "--platform=neutral",
        "--target=es2022",
        "--log-level=error",
      ],
      {
        input: cloudflareExternalBundleEntry(esm, ["_ns", "_mod", "__ns"]),
        cwd: dir,
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
    const mod = await import(pathToFileURL(outFile).href);

    expect(mod._ns).toBe("ns");
    expect(mod._mod).toBe("mod");
    expect(mod.__ns).toBe("ns2");
  });

  it("keeps a named export whose value is null instead of the default export's property", async () => {
    const dir = makeTempDir();
    const esm = path.join(dir, "null-named.mjs");
    fs.writeFileSync(
      esm,
      "export const value = null;\nexport default { value: 'default', other: 'fallback' };\n",
    );
    const outFile = path.join(dir, "null-named-bundle.mjs");
    const esbuild = resolveEsbuildCommand();
    execFileSync(
      esbuild.executable,
      [
        ...esbuild.args,
        "--bundle",
        `--outfile=${outFile}`,
        "--format=esm",
        "--platform=neutral",
        "--target=es2022",
        "--log-level=error",
      ],
      {
        input: cloudflareExternalBundleEntry(esm, ["value", "other"]),
        cwd: dir,
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
    const mod = await import(pathToFileURL(outFile).href);

    expect(mod.value).toBeNull();
    expect(mod.other).toBe("fallback");
  });

  it("keeps a default export whose value is null", async () => {
    const dir = makeTempDir();
    const esm = path.join(dir, "null-default.mjs");
    fs.writeFileSync(
      esm,
      "export const value = 'named';\nexport default null;\n",
    );
    const outFile = path.join(dir, "null-default-bundle.mjs");
    const esbuild = resolveEsbuildCommand();
    execFileSync(
      esbuild.executable,
      [
        ...esbuild.args,
        "--bundle",
        `--outfile=${outFile}`,
        "--format=esm",
        "--platform=neutral",
        "--target=es2022",
        "--log-level=error",
      ],
      {
        input: cloudflareExternalBundleEntry(esm, ["value"]),
        cwd: dir,
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
    const mod = await import(pathToFileURL(outFile).href);

    expect(mod.default).toBeNull();
    expect(mod.value).toBe("named");
  });

  it("re-exports names that are reserved words", async () => {
    const dir = makeTempDir();
    const esm = path.join(dir, "reserved.mjs");
    fs.writeFileSync(
      esm,
      "const c = 'class';\nconst d = 'delete';\nexport { c as class, d as delete };\n",
    );
    const entry = 'import{class as C,delete as D}from"pkg";';
    const names = collectNamedImportsFrom(entry, "pkg");
    expect(names).toEqual(["class", "delete"]);
    const outFile = path.join(dir, "reserved-bundle.mjs");
    const esbuild = resolveEsbuildCommand();
    execFileSync(
      esbuild.executable,
      [
        ...esbuild.args,
        "--bundle",
        `--outfile=${outFile}`,
        "--format=esm",
        "--platform=neutral",
        "--target=es2022",
        "--log-level=error",
      ],
      {
        input: cloudflareExternalBundleEntry(esm, names),
        cwd: dir,
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
    const mod = await import(pathToFileURL(outFile).href);

    expect(mod.class).toBe("class");
    expect(mod.delete).toBe("delete");
  });
});

describe("Vercel sweep cron", () => {
  it("adds the sweep cron to Nitro's Build Output config without duplicating it", () => {
    const outputDir = makeTempDir();
    fs.writeFileSync(
      path.join(outputDir, "config.json"),
      JSON.stringify({
        version: 3,
        routes: [{ handle: "filesystem" }],
        crons: [
          { path: "/api/report", schedule: "0 0 * * *" },
          { path: RECURRING_JOBS_SWEEP_PATH, schedule: "0 9 * * *" },
        ],
      }),
    );
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    try {
      addVercelSweepCron(outputDir, {});
    } finally {
      log.mockRestore();
    }
    const config = JSON.parse(
      fs.readFileSync(path.join(outputDir, "config.json"), "utf8"),
    );

    expect(config.routes).toEqual([{ handle: "filesystem" }]);
    expect(config.crons).toEqual([
      { path: "/api/report", schedule: "0 0 * * *" },
      { path: RECURRING_JOBS_SWEEP_PATH, schedule: "* * * * *" },
    ]);
  });

  it("fails the build when Nitro produced no Build Output config", () => {
    expect(() => addVercelSweepCron(makeTempDir(), {})).toThrow(
      "Nitro did not generate",
    );
  });

  // Hobby rejects any cron that runs more than once a day, and the build
  // cannot see the plan, so the operator's schedule wins.
  it("uses the operator's schedule so a Hobby project can deploy", () => {
    expect(
      vercelSweepCrons(["/alpha/_agent-native/jobs/_process-sweep"], {
        AGENT_NATIVE_VERCEL_CRON_SCHEDULE: " 0 9 * * * ",
      }),
    ).toEqual([
      {
        path: "/alpha/_agent-native/jobs/_process-sweep",
        schedule: "0 9 * * *",
      },
    ]);
  });

  it("rejects a schedule that is not a five-field cron expression", () => {
    for (const schedule of ["every minute", "*/5 * * * * *", "61 * * * *"]) {
      expect(() =>
        resolveVercelSweepCronSchedule({
          AGENT_NATIVE_VERCEL_CRON_SCHEDULE: schedule,
        }),
      ).toThrow("AGENT_NATIVE_VERCEL_CRON_SCHEDULE");
    }
  });

  // cron-parser accepts all of these, but Vercel rejects the deployment.
  it("rejects schedules outside Vercel's cron grammar", () => {
    for (const [schedule, reason] of [
      ["0 9 * * MON", "not names"],
      ["0 9 * JAN *", "not names"],
      ["0 9 1 * 1", "day of the month and a day of the week"],
      ["0 9 * * 7", "weekdays 0-6"],
      ["0 9 * * 1-7", "weekdays 0-6"],
    ]) {
      expect(() =>
        resolveVercelSweepCronSchedule({
          AGENT_NATIVE_VERCEL_CRON_SCHEDULE: schedule,
        }),
      ).toThrow(reason);
    }
    expect(
      resolveVercelSweepCronSchedule({
        AGENT_NATIVE_VERCEL_CRON_SCHEDULE: "*/15 9-17 * * 1-5",
      }),
    ).toBe("*/15 9-17 * * 1-5");
  });

  // A custom prefix 404s `/_agent-native/*` before any route runs, and the
  // server is mounted under the base path.
  it("points the cron at the public sweep path", () => {
    const outputDir = makeTempDir();
    fs.writeFileSync(
      path.join(outputDir, "config.json"),
      JSON.stringify({ version: 3 }),
    );
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    try {
      addVercelSweepCron(outputDir, {
        AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX: "/_framework",
        VITE_APP_BASE_PATH: "/mail/",
      });
    } finally {
      log.mockRestore();
    }
    const config = JSON.parse(
      fs.readFileSync(path.join(outputDir, "config.json"), "utf8"),
    );

    expect(config.crons).toEqual([
      { path: "/mail/_framework/jobs/_process-sweep", schedule: "* * * * *" },
    ]);
  });

  it("reads back the app's sweep cron among its other crons", () => {
    const outputDir = makeTempDir();
    const sweep = {
      path: "/mail/_framework/jobs/_process-sweep",
      schedule: "0 9 * * *",
    };
    fs.writeFileSync(
      path.join(outputDir, "config.json"),
      JSON.stringify({
        version: 3,
        crons: [
          { path: "/mail/api/report", schedule: "0 0 * * *" },
          { path: "/mail/a/b/jobs/_process-sweep", schedule: "0 0 * * *" },
          sweep,
        ],
      }),
    );

    expect(readVercelSweepCron(outputDir, "/mail")).toEqual(sweep);
    expect(() => readVercelSweepCron(outputDir, "/tasks")).toThrow("found 0");
  });
});

describe("publicRecurringJobsSweepPath", () => {
  it("keeps the internal path when nothing is configured", () => {
    expect(publicRecurringJobsSweepPath({})).toBe(RECURRING_JOBS_SWEEP_PATH);
  });

  it("maps the sweep onto the public prefix and base path", () => {
    expect(
      publicRecurringJobsSweepPath({
        AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX: " /_framework ",
      }),
    ).toBe("/_framework/jobs/_process-sweep");
    expect(publicRecurringJobsSweepPath({ APP_BASE_PATH: "/mail" })).toBe(
      `/mail${RECURRING_JOBS_SWEEP_PATH}`,
    );
  });

  it("bakes the public path into the Cloudflare sweep trigger", () => {
    const entry = generateCloudflareModuleWorkerEntry({
      AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX: "/_framework",
      VITE_APP_BASE_PATH: "/mail",
    });

    expect(entry).toContain(
      'const SWEEP_PATH = "/mail/_framework/jobs/_process-sweep";',
    );
  });
});

describe("patchCloudflareModuleServerOutput", () => {
  it.each([
    [
      "const alias",
      'import {createRequire} from "node:module"; const f = createRequire;',
      'f(import.meta.url)("process")',
    ],
    [
      "destructured alias",
      'import * as module from "node:module"; const {createRequire: factory} = module;',
      'factory(import.meta.url)("process")',
    ],
    [
      "let alias",
      'import {createRequire} from "node:module"; let factory = createRequire;',
      'factory(import.meta.url)("process")',
    ],
    [
      "assigned let alias",
      'import {createRequire} from "node:module"; let factory; factory = createRequire;',
      'factory(import.meta.url)("process")',
    ],
    [
      "let alias changed from module",
      'import * as module from "node:module"; let factory = module; factory = module.createRequire;',
      'factory(import.meta.url)("process")',
    ],
    [
      "multiple star relay",
      'import {createRequire} from "./multi.mjs";',
      'createRequire(import.meta.url)("process")',
    ],
    [
      "direct factory export",
      'import {factory} from "./direct.mjs";',
      'factory(import.meta.url)("process")',
    ],
    [
      "computed member",
      'import * as module from "node:module";',
      'module["createRequire"](import.meta.url)("process")',
    ],
    [
      "star relay",
      'import {createRequire} from "./relay.mjs";',
      'createRequire(import.meta.url)("process")',
    ],
    [
      "parenthesized callee",
      'import {createRequire} from "node:module";',
      '(createRequire)(import.meta.url)("process")',
    ],
    [
      "chained member alias",
      'import * as module from "node:module"; const m = module; const f = m["createRequire"]; const g = f;',
      'g(import.meta.url)("process")',
    ],
    [
      "parenthesized computed member",
      'import * as module from "node:module";',
      '((module["createRequire"])) /* separator */ (import.meta.url)("process")',
    ],
  ])(
    "loads process through %s in workerd",
    async (_name, imports, expression) => {
      const requireFromWrangler = createRequire(
        createRequire(import.meta.url).resolve("wrangler/package.json"),
      );
      const { Miniflare } = requireFromWrangler("miniflare") as {
        Miniflare: new (options: {
          modules: boolean;
          scriptPath: string;
          modulesRoot: string;
          compatibilityDate: string;
          compatibilityFlags: string[];
        }) => {
          dispatchFetch(url: string): Promise<Response>;
          dispose(): Promise<void>;
        };
      };
      const dir = makeTempDir();
      fs.writeFileSync(
        path.join(dir, "relay.mjs"),
        'export * from "node:module";',
      );
      fs.writeFileSync(path.join(dir, "other.mjs"), "export const other = 1;");
      fs.writeFileSync(
        path.join(dir, "direct.mjs"),
        'import {createRequire} from "node:module"; export const factory = createRequire;',
      );
      fs.writeFileSync(
        path.join(dir, "multi.mjs"),
        'export * from "./other.mjs"; export * from "./relay.mjs";',
      );
      const entry = path.join(dir, "worker.mjs");
      fs.writeFileSync(
        entry,
        `${imports}
      import process from "node:process";
      export default {fetch() {return Response.json({same: ${expression} === process});}};`,
      );
      patchCloudflareModuleServerOutput(dir);
      const worker = new Miniflare({
        modules: true,
        scriptPath: entry,
        modulesRoot: dir,
        compatibilityDate: "2026-04-01",
        compatibilityFlags: ["nodejs_compat"],
      });
      try {
        const response = await worker.dispatchFetch("http://localhost/");
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ same: true });
      } finally {
        await worker.dispose();
      }
    },
  );

  it("handles native factories passed to local helper parameters without changing custom calls or shadowed bindings in workerd", async () => {
    const requireFromWrangler = createRequire(
      createRequire(import.meta.url).resolve("wrangler/package.json"),
    );
    const { Miniflare } = requireFromWrangler("miniflare") as {
      Miniflare: new (options: {
        modules: boolean;
        scriptPath: string;
        modulesRoot: string;
        compatibilityDate: string;
        compatibilityFlags: string[];
      }) => {
        dispatchFetch(url: string): Promise<Response>;
        dispose(): Promise<void>;
      };
    };
    const dir = makeTempDir();
    const entry = path.join(dir, "worker.mjs");
    fs.writeFileSync(
      entry,
      `
      import {createRequire as native} from "node:module";
      import process from "node:process";
      const alias = native;
      const events = [];
      function helper(label, factory) {
        const local = factory;
        return local((events.push(label), import.meta.url))("process");
      }
      const arrow = (factory) => factory(import.meta.url)("node:process");
      function relay(factory) { return helper("relay", factory); }
      function recursive(factory, recurse) {
        return recurse ? recursive(factory, false) : factory(import.meta.url)("process");
      }
      const custom = function(base) {
        events.push(this === undefined ? "unbound" : "bound");
        return (name) => "custom:" + name + ":" + (typeof base);
      };
      function shadow() {
        function helper(label, factory) { return factory(label)("process"); }
        return helper("shadow", (base) => (name) => base + ":" + name);
      }
      const direct = helper("direct", native) === process;
      const aliased = helper("alias", alias) === process;
      const forwarded = relay(native) === process;
      const arrowResult = arrow(native) === process;
      const recursiveResult = recursive(native, true) === process;
      const customResult = helper("custom", custom);
      const apply = Reflect.apply;
      let shadowWraps = 0;
      Reflect.apply = (...args) => { shadowWraps++; return apply(...args); };
      const shadowResult = shadow();
      Reflect.apply = apply;
      export default {fetch() {return Response.json({direct, aliased, forwarded, arrowResult, recursiveResult, customResult, shadowResult, shadowWraps, events});}};
    `,
    );
    patchCloudflareModuleServerOutput(dir);
    const worker = new Miniflare({
      modules: true,
      scriptPath: entry,
      modulesRoot: dir,
      compatibilityDate: "2026-04-01",
      compatibilityFlags: ["nodejs_compat"],
    });
    try {
      const response = await worker.dispatchFetch("http://localhost/");
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        direct: true,
        aliased: true,
        forwarded: true,
        arrowResult: true,
        recursiveResult: true,
        customResult: "custom:process:string",
        shadowResult: "shadow:process",
        shadowWraps: 0,
        events: ["direct", "alias", "relay", "custom", "unbound"],
      });
    } finally {
      await worker.dispose();
    }
  });

  it.each([
    "receiver.createRequire",
    'receiver["createRequire"]',
    "(receiver.createRequire)",
  ])(
    "preserves getter receiver and evaluation order for %s in workerd",
    async (callee) => {
      const requireFromWrangler = createRequire(
        createRequire(import.meta.url).resolve("wrangler/package.json"),
      );
      const { Miniflare } = requireFromWrangler("miniflare") as {
        Miniflare: new (options: {
          modules: boolean;
          scriptPath: string;
          modulesRoot: string;
          compatibilityDate: string;
          compatibilityFlags: string[];
        }) => {
          dispatchFetch(url: string): Promise<Response>;
          dispose(): Promise<void>;
        };
      };
      const dir = makeTempDir();
      const entry = path.join(dir, "worker.mjs");
      fs.writeFileSync(
        entry,
        `
        import module from "node:module";
        let receiver = module;
        const events = [];
        const old = { get createRequire() {
          events.push("getter");
          receiver = { marker: "new" };
          return function(arg) {
            events.push(this === old ? "old" : "new");
            return (name) => arg + ":" + name;
          };
        } };
        receiver = old;
        function argument() { events.push("argument"); return "base"; }
        const value = ${callee}(argument())("process");
        export default {fetch() { return Response.json({events, value}); }};
      `,
      );
      patchCloudflareModuleServerOutput(dir);
      const worker = new Miniflare({
        modules: true,
        scriptPath: entry,
        modulesRoot: dir,
        compatibilityDate: "2026-04-01",
        compatibilityFlags: ["nodejs_compat"],
      });
      try {
        const response = await worker.dispatchFetch("http://localhost/");
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({
          events: ["getter", "argument", "old"],
          value: "base:process",
        });
      } finally {
        await worker.dispose();
      }
    },
  );

  it("preserves a custom factory that overrides a star export in workerd", async () => {
    const requireFromWrangler = createRequire(
      createRequire(import.meta.url).resolve("wrangler/package.json"),
    );
    const { Miniflare } = requireFromWrangler("miniflare") as {
      Miniflare: new (options: {
        modules: boolean;
        scriptPath: string;
        modulesRoot: string;
        compatibilityDate: string;
        compatibilityFlags: string[];
      }) => {
        dispatchFetch(url: string): Promise<Response>;
        dispose(): Promise<void>;
      };
    };
    const dir = makeTempDir();
    fs.writeFileSync(path.join(dir, "other.mjs"), "export const other = 1;");
    fs.writeFileSync(
      path.join(dir, "live.mjs"),
      `
      import {createRequire} from "node:module";
      export let factory = createRequire;
      export function setFactory(value) { factory = value; }
    `,
    );
    fs.writeFileSync(
      path.join(dir, "relay.mjs"),
      `
      export * from "node:module";
      export * from "./other.mjs";
      export const createRequire = () => (name) => "custom:" + name;
    `,
    );
    const entry = path.join(dir, "worker.mjs");
    fs.writeFileSync(
      entry,
      `
      import {createRequire} from "./relay.mjs";
      import {createRequire as native} from "node:module";
      import {factory as live, setFactory} from "./live.mjs";
      import process from "node:process";
      const alias = createRequire;
      let mutable = native;
      mutable = () => (name) => "reassigned:" + name;
      const reassigned = mutable("base")("process");
      mutable = native;
      const restored = mutable(import.meta.url)("process") === process;
      setFactory(() => (name) => "live:" + name);
      const liveCustom = live("base")("process");
      setFactory(native);
      const liveRestored = live(import.meta.url)("node:process") === process;
      export default {fetch() {return Response.json({value: alias("base")("process"), reassigned, restored, liveCustom, liveRestored});}};
    `,
    );
    patchCloudflareModuleServerOutput(dir);
    const worker = new Miniflare({
      modules: true,
      scriptPath: entry,
      modulesRoot: dir,
      compatibilityDate: "2026-04-01",
      compatibilityFlags: ["nodejs_compat"],
    });
    try {
      const response = await worker.dispatchFetch("http://localhost/");
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        value: "custom:process",
        reassigned: "reassigned:process",
        restored: true,
        liveCustom: "live:process",
        liveRestored: true,
      });
    } finally {
      await worker.dispose();
    }
  });

  it("preserves cyclic exports and module identity while handling re-exported createRequire in workerd", async () => {
    const requireFromWrangler = createRequire(
      createRequire(import.meta.url).resolve("wrangler/package.json"),
    );
    const { Miniflare } = requireFromWrangler("miniflare") as {
      Miniflare: new (options: {
        modules: boolean;
        scriptPath: string;
        modulesRoot: string;
        compatibilityDate: string;
        compatibilityFlags: string[];
      }) => {
        dispatchFetch(url: string): Promise<Response>;
        dispose(): Promise<void>;
      };
    };
    const dir = makeTempDir();
    const relay = await transform(
      'export { createRequire as factory } from "node:module";',
      { format: "esm", minify: true },
    );
    fs.writeFileSync(path.join(dir, "relay.mjs"), relay.code);
    fs.writeFileSync(
      path.join(dir, "cycle-a.mjs"),
      `
      import { early } from "./cycle-b.mjs";
      import { createRequire } from "node:module";
      export { createRequire };
      export function earlyProcess() { return createRequire(import.meta.url)("process"); }
      export const cycle = early;
    `,
    );
    fs.writeFileSync(
      path.join(dir, "cycle-b.mjs"),
      `
      import { createRequire, earlyProcess } from "./cycle-a.mjs";
      import process from "node:process";
      export const early = { factory: typeof createRequire, process: earlyProcess() === process };
    `,
    );
    const entry = path.join(dir, "worker.mjs");
    fs.writeFileSync(
      entry,
      `
      import * as first from "node:module";
      import * as second from "node:module";
      import defaultFirst from "node:module";
      import defaultSecond from "node:module";
      import { factory } from "./relay.mjs";
      import { cycle } from "./cycle-a.mjs";
      import process from "node:process";
      const require = factory(import.meta.url);
      const shadowRequire = (require) => require("process");
      export default { fetch() { return Response.json({
        shadowRequire: shadowRequire((value) => "custom:" + value),
        namespaceIdentity: first === second,
        defaultIdentity: defaultFirst === defaultSecond,
        cycle,
        process: require("process") === process,
        buffer: typeof require("node:buffer").Buffer,
      }); } };
    `,
    );
    patchCloudflareModuleServerOutput(dir);
    const worker = new Miniflare({
      modules: true,
      scriptPath: entry,
      modulesRoot: dir,
      compatibilityDate: "2026-04-01",
      compatibilityFlags: ["nodejs_compat"],
    });
    try {
      const response = await worker.dispatchFetch("http://localhost/");
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        shadowRequire: "custom:process",
        namespaceIdentity: true,
        defaultIdentity: true,
        cycle: { factory: "function", process: true },
        process: true,
        buffer: "function",
      });
    } finally {
      await worker.dispose();
    }
  });

  it.each(["a", "z"])(
    "rewrites calls through a long cyclic export chain when the consumer sorts %s",
    async (consumerPrefix) => {
      const requireFromWrangler = createRequire(
        createRequire(import.meta.url).resolve("wrangler/package.json"),
      );
      const { Miniflare } = requireFromWrangler("miniflare") as {
        Miniflare: new (options: {
          modules: boolean;
          scriptPath: string;
          modulesRoot: string;
          compatibilityDate: string;
          compatibilityFlags: string[];
        }) => {
          dispatchFetch(url: string): Promise<Response>;
          dispose(): Promise<void>;
        };
      };
      const dir = makeTempDir();
      for (let i = 0; i < 16; i++) {
        fs.writeFileSync(
          path.join(dir, `relay-${i}.mjs`),
          `${i === 7 ? 'export * from "./relay-0.mjs";\n' : ""}export * from "./relay-${(i + 1) % 16}.mjs";${
            i === 15
              ? '\nexport { createRequire as factory } from "node:module";'
              : ""
          }`,
        );
      }
      const shared = path.join(dir, "shared.mjs");
      const sharedSource = `import {factory} from "./relay-0.mjs";
         import process from "node:process";
         export {factory};
         export function check() { return factory(import.meta.url)("process") === process; }`;
      fs.writeFileSync(shared, sharedSource);
      const entry = path.join(dir, `${consumerPrefix}-worker.mjs`);
      fs.writeFileSync(
        entry,
        `import {factory, check} from "./shared.mjs";
         import process from "node:process";
         export default {fetch() {return Response.json({
           shared: check(),
           consumer: [${Array.from({ length: 100 }, () => 'factory(import.meta.url)("node:process") === process').join(",")}].every(Boolean),
           buffer: typeof factory(import.meta.url)("node:buffer").Buffer,
         });}};`,
      );
      const reads = vi.spyOn(fs, "readFileSync");
      let sharedReads: unknown[];
      try {
        patchCloudflareModuleServerOutput(dir);
        sharedReads = reads.mock.calls.flatMap((args, index) =>
          args[0] === shared ? [reads.mock.results[index]?.value] : [],
        );
      } finally {
        reads.mockRestore();
      }
      expect(sharedReads.length).toBeGreaterThanOrEqual(2);
      expect(sharedReads).toEqual(sharedReads.map(() => sharedSource));
      const worker = new Miniflare({
        modules: true,
        scriptPath: entry,
        modulesRoot: dir,
        compatibilityDate: "2026-04-01",
        compatibilityFlags: ["nodejs_compat"],
      });
      try {
        const response = await worker.dispatchFetch("http://localhost/");
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({
          shared: true,
          consumer: true,
          buffer: "function",
        });
      } finally {
        await worker.dispose();
      }
    },
  );

  it.each([
    [
      "require function",
      'import {createRequire} from "node:module"; export const factory = createRequire(import.meta.url);',
      'factory("process")',
      'factory("node:process")',
    ],
    [
      "factory alias",
      'import {createRequire} from "node:module"; export const factory = createRequire;',
      'factory(import.meta.url)("process")',
      'factory(import.meta.url)("node:process")',
    ],
  ])(
    "loads process through a %s exported from an esbuild split chunk",
    async (_name, shared, bare, node) => {
      const requireFromWrangler = createRequire(
        createRequire(import.meta.url).resolve("wrangler/package.json"),
      );
      const { Miniflare } = requireFromWrangler("miniflare") as {
        Miniflare: new (options: {
          modules: boolean;
          scriptPath: string;
          modulesRoot: string;
          compatibilityDate: string;
          compatibilityFlags: string[];
        }) => {
          dispatchFetch(url: string): Promise<Response>;
          dispose(): Promise<void>;
        };
      };
      const dir = makeTempDir();
      fs.writeFileSync(path.join(dir, "shared.mjs"), shared);
      fs.writeFileSync(
        path.join(dir, "one.mjs"),
        `import {factory} from "./shared.mjs"; import process from "node:process"; export default {fetch() {return Response.json({process: ${bare} === process});}};`,
      );
      fs.writeFileSync(
        path.join(dir, "two.mjs"),
        `import {factory} from "./shared.mjs"; export const value = () => ${node};`,
      );
      const output = path.join(dir, "output");
      await esbuildBuild({
        entryPoints: [path.join(dir, "one.mjs"), path.join(dir, "two.mjs")],
        outdir: output,
        outExtension: { ".js": ".mjs" },
        bundle: true,
        splitting: true,
        format: "esm",
        platform: "node",
        minify: true,
      });
      patchCloudflareModuleServerOutput(output);
      const worker = new Miniflare({
        modules: true,
        scriptPath: path.join(output, "one.mjs"),
        modulesRoot: output,
        compatibilityDate: "2026-04-01",
        compatibilityFlags: ["nodejs_compat"],
      });
      try {
        const response = await worker.dispatchFetch("http://localhost/");
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ process: true });
      } finally {
        await worker.dispose();
      }
    },
  );

  it("preserves native require properties and escaped identifiers", async () => {
    const serverDir = makeTempDir();
    const file = path.join(serverDir, "properties.mjs");
    fs.writeFileSync(
      file,
      `import { createRequire as create } from "node:module";
       import process from "node:process";
       const __cf_\\u0070rocess = "original";
       const Proxy = 1, Reflect = 2, WeakMap = 3;
       const require = create(import.meta.url);
       export const result = {
         process: require("process") === process,
         resolve: require.resolve("node:buffer"),
         cache: typeof require.cache,
         extensions: typeof require.extensions,
         collision: __cf_\\u0070rocess,
       };`,
    );
    patchCloudflareModuleServerOutput(serverDir);
    const result = (await import(pathToFileURL(file).href)).result;
    expect(result).toEqual({
      process: true,
      resolve: "node:buffer",
      cache: "object",
      extensions: "object",
      collision: "original",
    });

    const override = path.join(serverDir, "override.mjs");
    fs.writeFileSync(
      override,
      `
      import module from "node:module";
      const original = module.createRequire;
      try {
        module.createRequire = function(value) {
          const receiver = this === module;
          return (specifier) => [receiver, value, specifier];
        };
        const customRequire = module.createRequire /* preserve */ ("value");
        globalThis.__cfOverrideResult = customRequire("process");
      } finally { module.createRequire = original; }
      export const result = globalThis.__cfOverrideResult;
      delete globalThis.__cfOverrideResult;
    `,
    );
    patchCloudflareModuleServerOutput(serverDir);
    const overrideResult = (await import(pathToFileURL(override).href)).result;
    expect(overrideResult).toEqual([true, "value", "process"]);
  });

  it("recurses into nested dependency paths a flat scan would miss", () => {
    const serverDir = makeTempDir();
    const nestedDir = path.join(serverDir, "_libs", "@agent-native");
    fs.mkdirSync(nestedDir, { recursive: true });
    const nestedFile = path.join(nestedDir, "core.mjs");
    fs.writeFileSync(
      nestedFile,
      "setInterval(() => cleanup(), 60_000).unref?.();\nexport const cleanup = () => {};",
    );

    patchCloudflareModuleServerOutput(serverDir);

    const patched = fs.readFileSync(nestedFile, "utf8");
    expect(patched).toContain("__cf_module_timer_shim__");
    expect(patched).toContain("globalThis.setInterval=function()");
    expect(patched.indexOf("globalThis.setInterval=function()")).toBeLessThan(
      patched.indexOf("setInterval(() => cleanup()"),
    );
    expect(patched.trimEnd().endsWith("export const cleanup = () => {};")).toBe(
      true,
    );
  });

  it("is idempotent across repeated patch passes", () => {
    const serverDir = makeTempDir();
    const file = path.join(serverDir, "index.mjs");
    fs.writeFileSync(file, "setInterval(() => {}, 1000);");

    patchCloudflareModuleServerOutput(serverDir);
    const once = fs.readFileSync(file, "utf8");
    patchCloudflareModuleServerOutput(serverDir);
    const twice = fs.readFileSync(file, "utf8");

    expect(twice).toBe(once);
    expect(once.match(/__cf_module_timer_shim__/g)).toHaveLength(1);
  });

  it("shares its globalThis capture key with the worker entry's restore helper", () => {
    const serverDir = makeTempDir();
    fs.mkdirSync(path.join(serverDir, "_libs"), { recursive: true });
    fs.writeFileSync(
      path.join(serverDir, "_libs", "core.mjs"),
      "setInterval(() => {}, 1000);",
    );

    patchCloudflareModuleServerOutput(serverDir);
    const shimmed = fs.readFileSync(
      path.join(serverDir, "_libs", "core.mjs"),
      "utf8",
    );
    const captureKeyMatch = shimmed.match(
      /globalThis\.(\w+)===["']undefined["']/,
    );
    expect(captureKeyMatch).not.toBeNull();

    const entry = generateCloudflareModuleWorkerEntry();
    expect(entry).toContain(`globalThis.${captureKeyMatch![1]}`);
  });
});

describe("Cloudflare module preset stubs", () => {
  it("intercepts only the edge-incompatible package roots", async () => {
    const plugin = createCloudflareModuleStubPlugin();
    const sentryStub = plugin.resolveId("@sentry/node");

    expect(CLOUDFLARE_MODULE_STUB_MODULES).toContain("@sentry/node");
    expect(sentryStub).toMatch(/^\0agent-native-cloudflare-module-stub:/);
    expect(plugin.load(sentryStub as string)).toContain("captureException");
    expect(plugin.resolveId("@sentry/node/internals")).toBeNull();
    expect(plugin.resolveId("@anthropic-ai/sdk")).toBeNull();
  });
});

describe("cloudflareWorkerStubAliasArgs", () => {
  it("routes known package subpaths to exact stubs before package aliases", () => {
    const stubDir = path.join("tmp", "worker-stubs");
    const aliases = cloudflareWorkerStubAliasArgs(stubDir);
    const workerAlias = aliases.find((alias) =>
      alias.startsWith("--alias:pdf-parse/worker="),
    );
    const pdfJsAlias = aliases.find((alias) =>
      alias.startsWith("--alias:pdfjs-dist/legacy/build/pdf.mjs="),
    );
    const packageAlias = aliases.find((alias) =>
      alias.startsWith("--alias:pdf-parse="),
    );
    const playwrightAlias = aliases.find((alias) =>
      alias.startsWith("--alias:playwright="),
    );

    expect(CLOUDFLARE_WORKER_STUB_SUBPATH_MODULES).toHaveProperty(
      "pdf-parse/worker",
    );
    expect(CLOUDFLARE_WORKER_STUB_SUBPATH_MODULES).toHaveProperty(
      "pdfjs-dist/legacy/build/pdf.mjs",
    );
    expect(workerAlias).toBe(
      `--alias:pdf-parse/worker=${path.join(stubDir, "pdf-parse__worker.js")}`,
    );
    expect(pdfJsAlias).toBe(
      `--alias:pdfjs-dist/legacy/build/pdf.mjs=${path.join(
        stubDir,
        "pdfjs-dist__legacy__build__pdf.mjs.js",
      )}`,
    );
    expect(packageAlias).toBe(
      `--alias:pdf-parse=${path.join(stubDir, "pdf-parse", "index.js")}`,
    );
    expect(CLOUDFLARE_WORKER_STUB_MODULES).toHaveProperty("playwright");
    expect(playwrightAlias).toBe(
      `--alias:playwright=${path.join(stubDir, "playwright", "index.js")}`,
    );
    expect(aliases.indexOf(workerAlias!)).toBeLessThan(
      aliases.indexOf(packageAlias!),
    );
  });

  it("rejects dynamic imports that bypass fail-closed package stubs", () => {
    expect(() =>
      assertNoCloudflareWorkerStubDynamicImports(
        'const moduleName = "playwright"; import("playwright");',
        "worker.js",
      ),
    ).toThrow(/stubbed module "playwright"/);
    expect(() =>
      assertNoCloudflareWorkerStubDynamicImports(
        "throw new Error('playwright unavailable in Cloudflare Pages worker')",
        "worker.js",
      ),
    ).not.toThrow();
  });
});

describe("resolveNitroBundledYjsEntry", () => {
  it("resolves the complete core-owned ESM export surface", () => {
    const entry = resolveNitroBundledYjsEntry();
    expect(entry).toMatch(/[/\\]yjs[/\\]dist[/\\]yjs\.mjs$/);
    expect(fs.readFileSync(entry, "utf-8")).toMatch(
      /YText as Text[\s\S]*UndoManager[\s\S]*YXmlElement as XmlElement/,
    );
  });
});

function expectDefaultWorkerSsrCacheHeaders(response: Response) {
  for (const [name, value] of Object.entries(DEFAULT_SSR_CACHE_HEADERS)) {
    expect(response.headers.get(name)).toBe(value);
  }
}

function makeTempDir(): string {
  const root = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../../../..",
    ".tmp",
  );
  fs.mkdirSync(root, { recursive: true });
  const dir = fs.mkdtempSync(path.join(root, "worker-test-"));
  tempDirs.push(dir);
  return dir;
}

const corePackageRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

const COLD_SETUP_TIMEOUT_MS = 120_000;

function linkCorePackageForWorker(dir: string): void {
  // The plain Node worker needs built exports, which Stryker's sandbox omits.
  const packageRootForWorker = corePackageRoot.includes(
    `${path.sep}.stryker-tmp${path.sep}`,
  )
    ? path.resolve(corePackageRoot, "../..")
    : corePackageRoot;
  const packageLink = path.join(dir, "node_modules", "@agent-native", "core");
  fs.mkdirSync(path.dirname(packageLink), { recursive: true });
  fs.symlinkSync(packageRootForWorker, packageLink, "dir");
}

describe("Netlify static cache headers", () => {
  it("writes the shared SWR policy and preserves app-owned headers", () => {
    const publishDir = fs.mkdtempSync(
      path.join(process.cwd(), ".tmp-netlify-headers-test-"),
    );
    try {
      fs.writeFileSync(
        path.join(publishDir, "_headers"),
        '/*\n  Link: </llms.txt>; rel="llms-txt"\n',
      );

      writeNetlifyStaticHeaders(publishDir, {
        AGENT_NATIVE_SSR_CACHE: "5m",
      });

      const headers = fs.readFileSync(
        path.join(publishDir, "_headers"),
        "utf8",
      );
      expect(headers).toContain('Link: </llms.txt>; rel="llms-txt"');
      expect(headers).toContain(
        "Cache-Control: public, max-age=300, stale-while-revalidate=300, stale-if-error=3600",
      );
      expect(headers).toContain(
        "Netlify-CDN-Cache-Control: public, durable, s-maxage=300, stale-while-revalidate=300, stale-if-error=3600",
      );
      expect(headers).toContain(
        "Cache-Control: public, max-age=31536000, immutable",
      );
      expect(headers.match(/Generated by @agent-native\/core/g)).toHaveLength(
        1,
      );
    } finally {
      fs.rmSync(publishDir, { recursive: true, force: true });
    }
  });

  it("renders a no-store static shell only for the explicit deployment override", () => {
    const headers = renderNetlifyStaticHeaders({
      AGENT_NATIVE_SSR_CACHE: "off",
    });

    expect(headers).toContain("/*\n  Cache-Control: no-store");
    expect(headers).toContain("/_agent-native/*");
    expect(headers).toContain("max-age=31536000, immutable");
  });
});

describe("Netlify static root shell", () => {
  it("keeps a public prerendered root shell available to the CDN", () => {
    const projectCwd = makeTempDir();
    fs.writeFileSync(
      path.join(projectCwd, "package.json"),
      JSON.stringify({
        "agent-native": { workspaceApp: { audience: "public" } },
      }),
    );

    expect(shouldRemoveNetlifyStaticRootShell(projectCwd)).toBe(false);
  });

  it("removes the root shell for internal apps", () => {
    const projectCwd = makeTempDir();
    fs.writeFileSync(path.join(projectCwd, "package.json"), "{}");

    expect(shouldRemoveNetlifyStaticRootShell(projectCwd)).toBe(true);
  });

  it("keeps the internal-app default when a public app protects root", () => {
    const projectCwd = makeTempDir();
    fs.writeFileSync(
      path.join(projectCwd, "package.json"),
      JSON.stringify({
        "agent-native": {
          workspaceApp: { audience: "public", protectedPaths: ["/"] },
        },
      }),
    );

    expect(shouldRemoveNetlifyStaticRootShell(projectCwd)).toBe(true);
  });

  it("honors restrictive effective environment overrides", () => {
    const projectCwd = makeTempDir();
    fs.writeFileSync(
      path.join(projectCwd, "package.json"),
      JSON.stringify({
        "agent-native": { workspaceApp: { audience: "public" } },
      }),
    );

    expect(
      shouldRemoveNetlifyStaticRootShell(projectCwd, {
        AGENT_NATIVE_WORKSPACE_APP_AUDIENCE: "internal",
      }),
    ).toBe(true);
    expect(
      shouldRemoveNetlifyStaticRootShell(projectCwd, {
        AGENT_NATIVE_WORKSPACE_APP_AUDIENCE: "public",
        AGENT_NATIVE_WORKSPACE_APP_PROTECTED_PATHS: '["/"]',
      }),
    ).toBe(true);
  });

  it("does not treat environment-only public audience as sufficient", () => {
    const projectCwd = makeTempDir();
    fs.writeFileSync(path.join(projectCwd, "package.json"), "{}");

    expect(
      shouldRemoveNetlifyStaticRootShell(projectCwd, {
        AGENT_NATIVE_WORKSPACE_APP_AUDIENCE: "public",
      }),
    ).toBe(true);
  });

  it("requires the prerendered root artifact before preserving it", () => {
    const projectCwd = makeTempDir();
    const publishDir = makeTempDir();
    fs.writeFileSync(
      path.join(projectCwd, "package.json"),
      JSON.stringify({
        "agent-native": { workspaceApp: { audience: "public" } },
      }),
    );

    expect(shouldPreserveNetlifyStaticRootShell(projectCwd, publishDir)).toBe(
      false,
    );
    fs.writeFileSync(path.join(publishDir, "index.html"), "<html></html>");
    expect(shouldPreserveNetlifyStaticRootShell(projectCwd, publishDir)).toBe(
      true,
    );
  });

  it("leaves the root request to the SSR auth handler", () => {
    const publishDir = makeTempDir();
    fs.writeFileSync(path.join(publishDir, "index.html"), "<html></html>");
    fs.mkdirSync(path.join(publishDir, "assets"));
    fs.writeFileSync(path.join(publishDir, "assets", "app.js"), "export {};");

    removeNetlifyStaticRootShell(publishDir);

    expect(fs.existsSync(path.join(publishDir, "index.html"))).toBe(false);
    expect(fs.existsSync(path.join(publishDir, "assets", "app.js"))).toBe(true);
  });
});

async function importGeneratedWorker(
  entrySource: string,
  options: {
    responseHeaders?: Record<string, string>;
    rootDataLocation?: string;
    frameworkEdgeStub?: boolean;
    requestObserverMarker?: string;
    requestBodyObserverMarker?: string;
  } = {},
) {
  const dir = makeTempDir();
  const tempNodeModules = path.join(dir, "node_modules");
  const scopedNodeModules = path.join(tempNodeModules, "@agent-native");
  fs.mkdirSync(scopedNodeModules, { recursive: true });
  fs.symlinkSync(
    path.join(process.cwd(), "packages/core/node_modules/h3"),
    path.join(tempNodeModules, "h3"),
    "dir",
  );
  if (options.frameworkEdgeStub) {
    const packageDir = path.join(scopedNodeModules, "core");
    fs.mkdirSync(packageDir, { recursive: true });
    fs.writeFileSync(
      path.join(packageDir, "package.json"),
      JSON.stringify({
        name: "@agent-native/core",
        type: "module",
        exports: { "./server/edge": "./server-edge.js" },
      }),
    );
    fs.writeFileSync(
      path.join(packageDir, "server-edge.js"),
      `export function getAppConfig() { return { app: { homePath: "/home" }, analytics: {} }; }
export function getFrameworkRoutePrefix() { return ""; }
export function getSsrAuthRedirectScript() { return ""; }
export function resolveAppHomePath() { return "/home"; }
export function runWithRequestContext(_context, callback) { return callback(); }
`,
    );
  } else {
    fs.symlinkSync(
      corePackageRoot,
      path.join(scopedNodeModules, "core"),
      "dir",
    );
  }
  const nodeModules = path.join(dir, "node_modules", "react-router");
  fs.mkdirSync(nodeModules, { recursive: true });
  fs.writeFileSync(
    path.join(nodeModules, "package.json"),
    JSON.stringify({ type: "module", main: "index.js" }),
  );
  fs.writeFileSync(
    path.join(nodeModules, "index.js"),
    `
export function createRequestHandler() {
  return async (request) => {
    const requestObserverMarker = ${JSON.stringify(options.requestObserverMarker ?? null)};
    const requestBodyObserverMarker = ${JSON.stringify(options.requestBodyObserverMarker ?? null)};
    if (requestObserverMarker) {
      globalThis[requestObserverMarker] = {
        cf: request.cf,
        url: request.url,
        method: request.method,
        cookie: request.headers.get("cookie"),
        authorization: request.headers.get("authorization"),
        waitUntil: typeof request.waitUntil,
      };
      request.waitUntil?.(Promise.resolve("pages-ssr-background-work"));
    }
    if (requestBodyObserverMarker && request.body) {
      const reader = request.body.getReader();
      const firstChunk = await reader.read();
      await reader.cancel("test request handler stopped reading");
      globalThis[requestBodyObserverMarker] = firstChunk.done
        ? null
        : new TextDecoder().decode(firstChunk.value);
    }
    const url = new URL(request.url);
    if (url.pathname.endsWith(".data")) {
      if (url.pathname === "/.data") {
        const rootDataLocation = ${JSON.stringify(options.rootDataLocation ?? null)};
        if (rootDataLocation) {
          return new Response(null, {
            status: 302,
            headers: { location: rootDataLocation },
          });
        }
        return new Response(url.pathname, {
          headers: { "content-type": "text/x-script" },
        });
      }
      if (url.pathname === "/custom.data") {
        return new Response('{"ok":true}', {
          headers: {
            "cache-control": "no-cache",
            "content-type": "application/json",
          },
        });
      }
      if (url.pathname === "/private-json.data") {
        return new Response('{"private":true}', {
          headers: {
            "cache-control": "private, no-store",
            "content-type": "application/json",
          },
        });
      }
      return new Response('["data"]', {
        headers: {
          "cache-control": url.pathname === "/private.data" ? "private, no-store" : "no-cache",
          "content-type": "text/x-script",
          "x-remix-response": "yes",
        },
      });
    }
    if (url.pathname === "/redirect") {
      return new Response(null, {
        status: 302,
        headers: {
          location: "/login",
          "content-type": "text/html",
          ...${JSON.stringify(options.responseHeaders ?? {})},
        },
      });
    }
    if (url.pathname === "/missing") {
      return new Response("missing", {
        status: 404,
        headers: {
          "content-type": "text/html; charset=utf-8",
          ...${JSON.stringify(options.responseHeaders ?? {})},
        },
      });
    }
    if (url.pathname === "/private-html") {
      return new Response("<html></html>", {
        headers: {
          "cache-control": "private, no-store",
          "content-type": "text/html; charset=utf-8",
          "set-cookie": "viewer=private; Path=/",
          "vary": "Cookie, Accept-Encoding, Authorization",
        },
      });
    }
    if (url.pathname === "/request-headers") {
      return new Response(
        '<html><body>' + (request.headers.get("cookie") || "no-cookie") + ':' + (request.headers.get("authorization") || "no-auth") + '</body></html>',
        { headers: { "content-type": "text/html; charset=utf-8" } },
      );
    }
    return new Response(
      '<html><head></head><body><a href="/next">next</a><form action="/api/search"></form><style>.hero{background:url("/hero.png")}</style>' +
        request.method + ' ' + url.pathname + '</body></html>',
      { headers: { "content-type": "text/html; charset=utf-8" } },
    );
  };
}
`,
  );
  fs.writeFileSync(path.join(dir, "server-build.js"), "export default {};\n");
  const entryPath = path.join(dir, "entry.mjs");
  fs.writeFileSync(entryPath, entrySource);
  return (await import(`${pathToFileURL(entryPath).href}?t=${Date.now()}`))
    .default;
}

describe("generateWorkerEntry", () => {
  beforeAll(async () => {
    await import(
      /* @vite-ignore */ pathToFileURL(
        path.join(corePackageRoot, "dist/server/edge.js"),
      ).href
    );
  }, COLD_SETUP_TIMEOUT_MS);

  beforeEach(() => {
    resetAppConfigForTests();
    defineAppConfig({ app: { homePath: "/home" } });
  });

  afterEach(() => {
    resetAppConfigForTests();
    vi.unstubAllEnvs();
  });

  it("pins generated React Router SSR to an anonymous request context", () => {
    const source = generateWorkerEntry([], []);

    expect(source).toContain(
      'import { runWithRequestContext } from "@agent-native/core/server/edge";',
    );
    expect(source).toContain(
      "const anonymousContext = { userEmail: undefined, orgId: undefined };",
    );
    expect(source).toContain(
      "runWithRequestContext(anonymousContext, () => rrHandler(request))",
    );
  });

  describe("Cloudflare Pages worker entry", () => {
    afterEach(() => {
      Reflect.deleteProperty(globalThis as Record<string, unknown>, "__env__");
      Reflect.deleteProperty(
        globalThis as Record<string, unknown>,
        "__AGENT_NATIVE_CLOUDFLARE_PRODUCTION__",
      );
    });

    it("sets globalThis.__env__ from the same shared helper as the Module entry", () => {
      const source = generateWorkerEntry([], []);

      expect(source).toContain("function initializeBindings(env)");
      expect(source).toContain("globalThis.__env__ = env;");
      expect(source).toContain("initializeBindings(env);");
    });

    it("sets the production marker from bindings when process.env starts empty", async () => {
      vi.stubEnv("NODE_ENV", "");
      const worker = await importGeneratedWorker(generateWorkerEntry([], []));
      const bindings = {
        DATABASE_URL: "postgres://example.test/db",
        NODE_ENV: "production",
      };

      await worker.fetch(new Request("https://app.test/"), bindings, {});

      expect((globalThis as Record<string, unknown>).__env__).toBe(bindings);
      expect(
        (globalThis as Record<string, unknown>)[
          "__AGENT_NATIVE_CLOUDFLARE_PRODUCTION__"
        ],
      ).toBe(true);
    });

    it("copies immutable incoming Requests and preserves waitUntil through mounted path rewrites", async () => {
      const dir = makeTempDir();
      const routePath = path.join(dir, "pools.post.mjs");
      const marker = "__test_cloudflare_pages_request__";
      fs.writeFileSync(
        routePath,
        `
export default async (event) => {
  const request = event.req;
  const reader = request.body.getReader();
  const firstChunk = await reader.read();
  void reader.cancel("test complete");
  const body = new TextDecoder().decode(firstChunk.value);
  globalThis.${marker} = {
    request,
    cf: request.cf,
    url: request.url,
    method: request.method,
    contentType: request.headers.get("content-type"),
    body,
    waitUntil: typeof request.waitUntil,
    waitUntilConfigurable: Object.getOwnPropertyDescriptor(request, "waitUntil")?.configurable,
  };
  request.waitUntil(Promise.resolve("pages-background-work"));
  return new Response("ok");
};
`,
      );
      const worker = await importGeneratedWorker(
        generateWorkerEntry(
          [
            {
              method: "post",
              route: "/api/pools",
              filePath: "api/pools.post.ts",
              absPath: routePath,
            },
          ],
          [],
          [],
          [],
          null,
          [],
          "/docs",
          { includeReactRouterSsr: false },
        ),
        { frameworkEdgeStub: true },
      );
      let bodySourceCancelled = false;
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("pages-payload"));
        },
        cancel() {
          bodySourceCancelled = true;
        },
      });
      const request = new Request(
        "https://app.test/docs/api/pools?mode=pages",
        {
          method: "POST",
          headers: { "content-type": "text/plain" },
          body,
          duplex: "half",
        } as RequestInit,
      );
      const cf = { colo: "LAX", asn: 64512 };
      Object.defineProperty(request, "cf", { configurable: true, value: cf });
      Object.freeze(request);
      const waitUntilPromises: Promise<unknown>[] = [];
      const ctx = {
        waitUntil(promise: Promise<unknown>) {
          waitUntilPromises.push(promise);
        },
      };

      try {
        const response = await worker.fetch(request, {}, ctx);

        expect(await response.text()).toBe("ok");
        const observed = (globalThis as Record<string, unknown>)[marker] as {
          request: Request;
          cf: unknown;
          url: string;
          method: string;
          contentType: string | null;
          body: string;
          waitUntil: string;
          waitUntilConfigurable: boolean;
        };
        expect(observed.request).not.toBe(request);
        expect(observed.cf).toBe(cf);
        expect(observed.url).toBe("https://app.test/api/pools?mode=pages");
        expect(observed.method).toBe("POST");
        expect(observed.contentType).toBe("text/plain");
        expect(observed.body).toBe("pages-payload");
        await vi.waitFor(() => expect(bodySourceCancelled).toBe(true));
        expect(observed.waitUntil).toBe("function");
        expect(observed.waitUntilConfigurable).toBe(true);
        expect(request.waitUntil).toBeUndefined();
        expect(waitUntilPromises).toHaveLength(1);
        await expect(waitUntilPromises[0]).resolves.toBe(
          "pages-background-work",
        );
      } finally {
        Reflect.deleteProperty(globalThis as Record<string, unknown>, marker);
      }
    }, 60_000);

    it("preserves Cloudflare metadata through anonymous Pages SSR request rewrites", async () => {
      const marker = "__test_cloudflare_pages_ssr_request__";
      const worker = await importGeneratedWorker(
        generateWorkerEntry([], [], [], [], null, [], "/docs", {
          includeReactRouterSsr: true,
        }),
        { frameworkEdgeStub: true, requestObserverMarker: marker },
      );
      const request = new Request("https://app.test/docs/private-json.data", {
        method: "HEAD",
        headers: {
          cookie: "session=private",
          authorization: "Bearer private",
        },
      });
      const cf = { colo: "SJC", asn: 15169 };
      Object.defineProperty(request, "cf", { configurable: true, value: cf });
      Object.freeze(request);
      const waitUntilPromises: Promise<unknown>[] = [];
      const ctx = {
        waitUntil(promise: Promise<unknown>) {
          waitUntilPromises.push(promise);
        },
      };

      try {
        const response = await worker.fetch(request, {}, ctx);
        const observed = (globalThis as Record<string, unknown>)[marker] as {
          cf: unknown;
          url: string;
          method: string;
          cookie: string | null;
          authorization: string | null;
          waitUntil: string;
        };

        expect(response.status).toBe(200);
        expect(observed.cf).toBe(cf);
        expect(observed.url).toBe("https://app.test/private-json.data");
        expect(observed.method).toBe("GET");
        expect(observed.cookie).toBeNull();
        expect(observed.authorization).toBeNull();
        expect(observed.waitUntil).toBe("function");
        expect(request.waitUntil).toBeUndefined();
        expect(waitUntilPromises).toHaveLength(1);
        await expect(waitUntilPromises[0]).resolves.toBe(
          "pages-ssr-background-work",
        );
      } finally {
        Reflect.deleteProperty(globalThis as Record<string, unknown>, marker);
      }
    });

    it("does not tee streamed request bodies while stripping anonymous SSR credentials", async () => {
      const marker = "__test_cloudflare_pages_ssr_stream_body__";
      const observerMarker = "__test_cloudflare_pages_ssr_stream_request__";
      const workerSource = generateWorkerEntry(
        [],
        [],
        [],
        [],
        null,
        [],
        "/docs",
        {
          includeReactRouterSsr: true,
        },
      );
      const worker = await importGeneratedWorker(workerSource, {
        frameworkEdgeStub: true,
        requestObserverMarker: observerMarker,
        requestBodyObserverMarker: marker,
      });
      let bodySourceCancelled = false;
      const request = new Request("https://app.test/docs/private-json.data", {
        method: "POST",
        headers: {
          "content-type": "application/octet-stream",
          cookie: "session=private",
          authorization: "Bearer private",
        },
        body: new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode("ssr-stream"));
          },
          cancel() {
            bodySourceCancelled = true;
          },
        }),
        duplex: "half",
      } as RequestInit & { duplex: "half" });
      const waitUntilPromises: Promise<unknown>[] = [];
      const ctx = {
        waitUntil(promise: Promise<unknown>) {
          waitUntilPromises.push(promise);
        },
      };

      try {
        const response = await worker.fetch(request, {}, ctx);
        const observed = (globalThis as Record<string, unknown>)[
          observerMarker
        ] as {
          method: string;
          cookie: string | null;
          authorization: string | null;
        };

        expect(response.status).toBe(200);
        expect(observed.method).toBe("POST");
        expect(observed.cookie).toBeNull();
        expect(observed.authorization).toBeNull();
        expect((globalThis as Record<string, unknown>)[marker]).toBe(
          "ssr-stream",
        );
        await vi.waitFor(() => expect(bodySourceCancelled).toBe(true));
        await expect(waitUntilPromises[0]).resolves.toBe(
          "pages-ssr-background-work",
        );
      } finally {
        Reflect.deleteProperty(globalThis as Record<string, unknown>, marker);
        Reflect.deleteProperty(
          globalThis as Record<string, unknown>,
          observerMarker,
        );
      }
    }, 60_000);

    it("restores the real setInterval once patched dependencies share the Module preset's timer capture", async () => {
      const dir = makeTempDir();
      linkCorePackageForWorker(dir);
      const actionPath = path.join(dir, "keep-alive-action.mjs");
      const rawAction = `
// A module-scope timer, the same shape a dependency chunk gets after
// shimCloudflarePagesModuleTimers().
setInterval(() => {}, 60_000).unref?.();

export default { run: async () => ({ ok: true }) };
`;
      fs.writeFileSync(actionPath, shimCloudflarePagesModuleTimers(rawAction));

      const entrySource = generateWorkerEntry(
        [],
        [],
        [],
        [{ name: "keep-alive", absPath: actionPath, method: "post" }],
        null,
        [],
        "",
        { includeReactRouterSsr: false },
      );
      const entryPath = path.join(dir, "entry.mjs");
      fs.writeFileSync(entryPath, entrySource);

      const realSetIntervalBefore = globalThis.setInterval;
      try {
        const worker = (
          await import(`${pathToFileURL(entryPath).href}?t=${Date.now()}`)
        ).default;

        expect(globalThis.setInterval).not.toBe(realSetIntervalBefore);

        await worker.fetch(new Request("https://app.test/"), {}, {});

        expect(globalThis.setInterval).toBe(realSetIntervalBefore);
      } finally {
        globalThis.setInterval = realSetIntervalBefore;
        Reflect.deleteProperty(
          globalThis as Record<string, unknown>,
          "__cfModuleOrigSetInterval",
        );
      }
    });
  });

  it("guards UI-only actions in generated workers", () => {
    const source = generateWorkerEntry(
      [],
      [],
      [],
      [
        {
          name: "delete-data",
          absPath: "/tmp/delete-data.ts",
          method: "post",
          uiOnly: true,
        },
      ],
    );

    // oracle-change: Browser-cookie/origin route tests replace assertions about the generated helper's internal name.
    expect(source).toContain(
      "hasUiActionCapability as hasGeneratedUiActionCapability",
    );
    expect(source).toContain(
      "mountUiActionCapabilityRoute as mountGeneratedUiActionCapabilityRoute",
    );
    expect(source).toContain(
      'setResponseHeader(event, "Cache-Control", "no-" + "store");',
    );
    expect(source).toContain(
      "resolveOrgIdForEmailViaEvent as resolveGeneratedOrgId",
    );
    expect(source).toContain(
      "runWithRequestContext as runWithGeneratedRequestContext",
    );
    expect(source).toContain('errorCode: "ui_capability_required"');

    const dynamicSource = generateWorkerEntry(
      [],
      [],
      [],
      [
        {
          name: "dynamic-delete-data",
          absPath: "/tmp/dynamic-delete-data.ts",
          method: "post",
        },
      ],
    );
    expect(dynamicSource).toContain(
      "const actionIsUiOnly = action_0.uiOnly === true;",
    );
    expect(dynamicSource).toContain(
      'mountGeneratedUiActionCapabilityRoute(nitroApp, "/_agent-native", "");',
    );

    const mountedSource = generateWorkerEntry(
      [],
      [],
      [],
      [
        {
          name: "mounted-delete-data",
          absPath: "/tmp/mounted-delete-data.ts",
          method: "post",
          uiOnly: true,
        },
      ],
      null,
      [],
      "/docs",
    );
    expect(mountedSource).toContain(
      'mountGeneratedUiActionCapabilityRoute(nitroApp, "/_agent-native", "/docs");',
    );
  });

  it("passes authenticated caller context to generated action handlers", () => {
    const source = generateWorkerEntry(
      [],
      [],
      [],
      [
        {
          name: "create-org-service-token",
          absPath: "/tmp/action.ts",
          method: "post",
        },
      ],
    );

    expect(source).toContain(
      "const actionSession = action_0.requiresAuth === true",
    );
    expect(source).toContain("await getGeneratedSession(event)");
    expect(source).toContain("action_0.requiresAuth === true");
    expect(source).toContain('JSON.stringify({ error: "Unauthorized" })');
    expect(source).toContain("userEmail: actionSession.email");
    expect(source).toContain("orgId: actionSession.orgId ?? null");
    expect(source).toContain(
      "runWithGeneratedRequestContext(actionContext, runAction)",
    );
  });

  it("mounts the generated UI capability route when actions are discovered", async () => {
    const dir = makeTempDir();
    const actionPath = path.join(dir, "delete-action.mjs");
    fs.writeFileSync(
      actionPath,
      `
export default {
  uiOnly: true,
  run: async () => ({ ok: true }),
};
`,
    );
    const worker = await importGeneratedWorker(
      generateWorkerEntry(
        [],
        [],
        [],
        [{ name: "delete-data", absPath: actionPath, method: "post" }],
      ),
    );

    const capability = await worker.fetch(
      new Request("https://app.test/_agent-native/ui-capability", {
        method: "GET",
        headers: { origin: "https://app.test" },
      }),
      {},
      {},
    );
    expect(capability.status).toBe(401);
  });

  it.each([
    ["needsApproval: true", "frontend", 403, "ui_capability_required"],
    ["needsApproval: true", "http", 409, "approval_required"],
    [
      'needsApproval: (_args, ctx) => ctx.caller !== "frontend"',
      "frontend bearer",
      409,
      "approval_required",
    ],
    [
      'needsApproval: (_args, ctx) => ctx.caller !== "frontend"',
      "frontend",
      403,
      "ui_capability_required",
    ],
    [
      'needsApproval: () => { throw new Error("x"); }',
      "http",
      409,
      "approval_required",
    ],
    ["needsApproval: () => false", "http", 200, undefined],
  ] as const)(
    "gates %s for a %s caller in generated workers",
    async (gate, caller, status, errorCode) => {
      const dir = makeTempDir();
      const actionPath = path.join(dir, "revoke-action.mjs");
      fs.writeFileSync(
        actionPath,
        `
export default {
  ${gate},
  run: async () => ({ revoked: true }),
};
`,
      );
      const worker = await importGeneratedWorker(
        generateWorkerEntry(
          [],
          [],
          [],
          [{ name: "revoke-thing", absPath: actionPath, method: "post" }],
        ),
      );

      const response = await worker.fetch(
        new Request("https://app.test/_agent-native/actions/revoke-thing", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            ...(caller.startsWith("frontend")
              ? { "x-agent-native-frontend": "1" }
              : {}),
            ...(caller === "frontend bearer"
              ? { authorization: "Bearer test-session" }
              : {}),
          },
          body: JSON.stringify({ id: "thing-1" }),
        }),
        {},
        {},
      );
      expect(response.status).toBe(status);
      const body = await response.json();
      if (errorCode) {
        expect(body).toMatchObject({ errorCode });
      } else {
        expect(body).toEqual({ revoked: true });
      }
    },
  );

  it.each(["query", "target-header", "cookie"] as const)(
    "refuses approval-gated embedded frontend calls with full-app guidance: %s",
    async (credential) => {
      vi.stubEnv("OAUTH_STATE_SECRET", randomBytes(32).toString("base64url"));
      const token = signEmbedSessionToken({
        ownerEmail: "widget-owner@example.com",
        audienceHost: "https://app.test",
        targetPath: "/visual-edit/design-1",
        scope: "capability:visual-edit:design:design-1",
      });
      const dir = makeTempDir();
      const actionPath = path.join(dir, "approval-action.mjs");
      fs.writeFileSync(
        actionPath,
        `export default {
  needsApproval: true,
  run: async () => { throw new Error("An unapproved action must not run"); },
};`,
      );
      const worker = await importGeneratedWorker(
        generateWorkerEntry(
          [],
          [],
          [],
          [{ name: "write-record", absPath: actionPath, method: "post" }],
        ),
      );
      const url = new URL(
        "https://app.test/_agent-native/actions/write-record",
      );
      const headers = new Headers({
        "content-type": "application/json",
        "x-agent-native-frontend": "1",
      });
      if (credential === "query") {
        url.searchParams.set(EMBED_TOKEN_QUERY_PARAM, token);
        url.searchParams.set(EMBED_TARGET_QUERY_PARAM, "/visual-edit/design-1");
      } else if (credential === "target-header") {
        headers.set("x-agent-native-embed-target", "/visual-edit/design-1");
      } else {
        headers.set("cookie", `${EMBED_SESSION_COOKIE}=${token}`);
      }
      const response = await worker.fetch(
        new Request(url, { method: "POST", headers, body: "{}" }),
        {},
        {},
      );
      expect(response.status).toBe(409);
      expect(await response.json()).toMatchObject({
        errorCode: "approval_required",
        error: expect.stringContaining("Open the full app"),
      });
    },
  );

  it.each([
    ["an embedded panel", "panel", 403],
    ["a signed-in browser", "none", 200],
    ["a signed-in browser with only an embed marker", "marker", 200],
  ] as const)(
    "runs a signed-in-browser action from %s in generated workers",
    async (_caller, credential, status) => {
      const embedded = credential === "panel";
      vi.stubEnv("OAUTH_STATE_SECRET", randomBytes(32).toString("base64url"));
      const dir = makeTempDir();
      const actionPath = path.join(dir, "rotate-action.mjs");
      fs.writeFileSync(
        actionPath,
        `export default {
  requiresSignedInBrowser: true,
  run: async () => ({ rotated: true }),
};`,
      );
      const worker = await importGeneratedWorker(
        generateWorkerEntry(
          [],
          [],
          [],
          [{ name: "rotate-key", absPath: actionPath, method: "post" }],
        ),
      );
      const headers = new Headers({ "content-type": "application/json" });
      if (embedded) {
        const token = signEmbedSessionToken({
          ownerEmail: "panel-owner@example.com",
          audienceHost: "https://app.test",
          targetPath: "/",
          scope: "full-app",
        });
        headers.set("cookie", `${EMBED_SESSION_COOKIE}=${token}`);
      }
      if (credential === "marker") {
        headers.set("x-agent-native-embed-target", "/");
      }
      const response = await worker.fetch(
        new Request("https://app.test/_agent-native/actions/rotate-key", {
          method: "POST",
          headers,
          body: "{}",
        }),
        {},
        {},
      );
      expect(response.status).toBe(status);
      const body = await response.json();
      if (embedded) {
        expect(body).toMatchObject({ errorCode: "signed_in_browser_required" });
      } else {
        expect(body).toEqual({ rotated: true });
      }
    },
  );

  it.each([
    ["a full-app panel with the UI capability", "full-app", true, false, true],
    [
      "a full-app panel without the UI capability",
      "full-app",
      false,
      false,
      false,
    ],
    [
      "a full-app panel's header token from its host's origin",
      "full-app",
      false,
      true,
      true,
    ],
    ["a scoped widget with the UI capability", "widget", true, false, false],
    ["a full-app panel's non-frontend request", "server", true, true, false],
  ] as const)(
    "gives UI-only actions the owner's UI context from %s in generated workers",
    async (_caller, kind, withCapability, panelBearer, proven) => {
      const dir = makeTempDir();
      const actionPath = path.join(dir, "ui-action.mjs");
      fs.writeFileSync(actionPath, "export default { uiOnly: true };");
      const source = generateWorkerEntry(
        [],
        [],
        [],
        [{ name: "save-view", absPath: actionPath, method: "post" }],
      );
      const fnSource = source.match(
        /  async function getGeneratedUiActionContext\(event, embedded\) \{[\s\S]*?\n  \}\n/,
      )?.[0];
      expect(fnSource).toBeTruthy();
      // The live resolver also checks origin binding and revocation in the
      // database; here it reports the session the panel's token names.
      const embedSession = {
        email: "Panel-Owner@example.com",
        scope:
          kind === "widget"
            ? "capability:visual-edit:design:design-1"
            : "full-app",
      };
      const capabilityOwners: string[] = [];
      const getContext = new Function(
        "resolveGeneratedEmbedSession",
        "GENERATED_FULL_APP_EMBED_SCOPE",
        "presentsGeneratedFullAppEmbedToken",
        "hasGeneratedSameOriginBrowserEvidence",
        "hasGeneratedUiActionCapability",
        "resolveGeneratedOrgId",
        "getGeneratedBrowserCookieSession",
        `${fnSource}; return getGeneratedUiActionContext;`,
      )(
        async () => embedSession,
        "full-app",
        () => panelBearer,
        () => !panelBearer,
        (_event: unknown, owner: string) => {
          capabilityOwners.push(owner);
          return withCapability;
        },
        async () => "org-1",
        async () => {
          throw new Error("A panel is not a browser-cookie session");
        },
      ) as (event: unknown, embedded: boolean) => Promise<unknown>;
      const headers = new Headers(
        kind === "server" ? {} : { "x-agent-native-frontend": "1" },
      );
      const context = await getContext({ req: { headers } }, true);
      if (proven) {
        expect(context).toEqual({
          userEmail: "panel-owner@example.com",
          orgId: "org-1",
        });
        expect(capabilityOwners).toEqual(
          panelBearer ? [] : ["panel-owner@example.com"],
        );
      } else {
        expect(context).toBeNull();
      }
    },
  );

  it("pre-marks generated plugin slots before running async plugins", () => {
    const dir = makeTempDir();
    const agentChatPlugin = path.join(
      dir,
      "server",
      "plugins",
      "agent-chat.ts",
    );
    const coreRoutesPlugin = path.join(
      dir,
      "server",
      "plugins",
      "core-routes.ts",
    );
    const source = generateWorkerEntry(
      [],
      [agentChatPlugin, coreRoutesPlugin],
      ["resources"],
    );

    expect(source).toContain(
      'import { markDefaultPluginProvided as markGeneratedPluginProvided } from "@agent-native/core/server/edge";',
    );
    expect(source).toContain(
      'markGeneratedPluginProvided(nitroApp, "core-routes");',
    );
    expect(source).toContain(
      'markGeneratedPluginProvided(nitroApp, "terminal");',
    );
    expect(
      source.indexOf('markGeneratedPluginProvided(nitroApp, "agent-chat");'),
    ).toBeLessThan(source.indexOf("await plugin_0(nitroApp);"));
  });

  it("pre-marks slots before generated default plugin calls", () => {
    const source = generateWorkerEntry([], [], ["core-routes"]);

    expect(source).toContain(
      'import { defaultCoreRoutesPlugin as defaultPlugin_0 } from "@agent-native/core/server/edge";',
    );
    expect(source).toContain(
      'markGeneratedPluginProvided(nitroApp, "core-routes");',
    );
    expect(
      source.indexOf('markGeneratedPluginProvided(nitroApp, "core-routes");'),
    ).toBeLessThan(source.indexOf("await defaultPlugin_0(nitroApp);"));
  });

  it("strips mounted /api prefixes and removes bodies for HEAD on GET API routes", async () => {
    const dir = makeTempDir();
    const routePath = path.join(dir, "hello.get.mjs");
    fs.writeFileSync(
      routePath,
      `
export default (event) =>
  new Response("body:" + event.req.method + ":" + new URL(event.req.url).pathname, {
    headers: {
      "content-type": "text/plain",
      "x-route-method": event.req.method,
      "x-route-path": new URL(event.req.url).pathname,
    },
  });
`,
    );
    const worker = await importGeneratedWorker(
      generateWorkerEntry(
        [
          {
            method: "get",
            route: "/api/hello",
            filePath: "api/hello.get.ts",
            absPath: routePath,
          },
        ],
        [],
      ),
    );

    const getResponse = await worker.fetch(
      new Request("https://app.test/docs/api/hello", { method: "GET" }),
      { APP_BASE_PATH: "/docs" },
      {},
    );
    expect(await getResponse.text()).toBe("body:GET:/api/hello");
    expect(getResponse.headers.get("x-route-path")).toBe("/api/hello");

    const headResponse = await worker.fetch(
      new Request("https://app.test/docs/api/hello", { method: "HEAD" }),
      { APP_BASE_PATH: "/docs" },
      {},
    );
    expect(headResponse.status).toBe(200);
    expect(headResponse.headers.get("x-route-method")).toBe("GET");
    await expect(headResponse.text()).resolves.toBe("");
  });

  it("handles mounted /api index routes", async () => {
    const dir = makeTempDir();
    const routePath = path.join(dir, "index.get.mjs");
    fs.writeFileSync(
      routePath,
      `
export default (event) =>
  new Response(new URL(event.req.url).pathname, {
    headers: { "content-type": "text/plain" },
  });
`,
    );
    const worker = await importGeneratedWorker(
      generateWorkerEntry(
        [
          {
            method: "get",
            route: "/api",
            filePath: "api/index.get.ts",
            absPath: routePath,
          },
        ],
        [],
      ),
    );

    const response = await worker.fetch(
      new Request("https://app.test/docs/api?ping=1"),
      { APP_BASE_PATH: "/docs" },
      {},
    );

    await expect(response.text()).resolves.toBe("/api");
  });

  it("strips mounted SSR paths and rewrites root-relative HTML and redirects", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []));

    const response = await worker.fetch(
      new Request("https://app.test/docs/inbox", { method: "GET" }),
      { APP_BASE_PATH: "/docs" },
      {},
    );
    const html = await response.text();
    expect(html).toContain("GET /inbox");
    expect(html).toContain('href="/docs/next"');
    expect(html).toContain('action="/docs/api/search"');
    expect(html).toContain('url("/docs/hero.png")');
    expect(html).toContain(
      `<meta property="og:image" content="https://app.test/docs${AGENT_NATIVE_SOCIAL_IMAGE_PATH}?v=${AGENT_NATIVE_SOCIAL_IMAGE_CACHE_BUSTER}">`,
    );
    expectDefaultWorkerSsrCacheHeaders(response);
    expect(response.headers.get("speculation-rules")).toBe(
      '"/docs/_agent-native/speculation-rules.json"',
    );

    const redirect = await worker.fetch(
      new Request("https://app.test/docs/redirect", { method: "GET" }),
      { APP_BASE_PATH: "/docs" },
      {},
    );
    expect(redirect.status).toBe(302);
    expect(redirect.headers.get("location")).toBe("/docs/login");
  });

  it("injects the auth handoff into the public root only", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []));

    const rootResponse = await worker.fetch(
      new Request("https://app.test/"),
      {},
      {},
    );
    const rootHtml = await rootResponse.text();
    const handoff = rootHtml.indexOf("data-agent-native-auth-redirect");
    expect(handoff).toBeGreaterThan(rootHtml.indexOf("<head>"));
    expect(handoff).toBeLessThan(rootHtml.indexOf("</head>"));
    expect(handoff).toBeLessThan(rootHtml.indexOf("<body>"));

    const appResponse = await worker.fetch(
      new Request("https://app.test/home"),
      {},
      {},
    );
    expect(await appResponse.text()).not.toContain(
      "data-agent-native-auth-redirect",
    );
  });

  it("resolves a custom app home from a generated config plugin", async () => {
    const dir = makeTempDir();
    linkCorePackageForWorker(dir);
    const configPath = path.join(dir, "home-config.mjs");
    fs.writeFileSync(
      configPath,
      `import { defineAppConfig } from "@agent-native/core/server";

export default defineAppConfig({ app: { homePath: "/inbox" } });
`,
    );

    const worker = await importGeneratedWorker(
      generateWorkerEntry([], [configPath]),
    );
    const response = await worker.fetch(new Request("https://app.test/"));
    const html = await response.text();

    expect(html).toContain('var homePath = (root || "") + "/inbox"');
    expect(html).toContain('"appHomePath":"/inbox"');
  });

  it("includes configured app identity in the generated worker shell config", async () => {
    const dir = makeTempDir();
    linkCorePackageForWorker(dir);
    const configPath = path.join(dir, "identity-config.mjs");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "true");
    vi.stubEnv(
      "AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX",
      "/_platform",
    );
    vi.stubEnv(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([
        { id: "workspace-calendar", path: "/recordings" },
        { id: "workspace-calendar", path: "/clips" },
      ]),
    );
    fs.writeFileSync(
      configPath,
      `import { defineAppConfig } from "@agent-native/core/server";

export default defineAppConfig({ app: { id: "calendar</script>&" + String.fromCharCode(0x2028), workspaceId: "workspace-calendar" } });
`,
    );

    const worker = await importGeneratedWorker(
      generateWorkerEntry([], [configPath]),
    );
    const response = await worker.fetch(new Request("https://app.test/"));
    const html = await response.text();

    expect(html).toContain(
      '"appId":"calendar\\u003c/script\\u003e\\u0026\\u2028"',
    );
    expect(html).toContain('"workspaceAppId":"workspace-calendar"');
    expect(html).toContain('"workspaceAppPath":"/recordings"');
    expect(html).toContain('"workspaceAppMountPaths":["/recordings","/clips"]');
    expect(html).toContain('"workspaceRuntime":true');
    expect(html).toContain('"frameworkRoutePrefix":"/_platform"');
  });

  it("keeps an idless non-root mount as a sibling in the worker shell config", async () => {
    vi.stubEnv("APP_BASE_PATH", "");
    vi.stubEnv("VITE_APP_BASE_PATH", "");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", "");
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE_APP_ID", "");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "true");
    vi.stubEnv(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([{ path: "/dispatch" }]),
    );

    const worker = await importGeneratedWorker(generateWorkerEntry([], []));
    const response = await worker.fetch(new Request("https://app.test/"));
    const html = await response.text();

    expect(html).toContain('"workspaceAppMountPaths":["/dispatch"]');
    expect(html).not.toContain('"workspaceAppPath"');
  });

  it("does not select an idless root mount in the worker shell config", async () => {
    vi.stubEnv("APP_BASE_PATH", "");
    vi.stubEnv("VITE_APP_BASE_PATH", "");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", "");
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE_APP_ID", "");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "true");
    vi.stubEnv(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([{ path: "/" }]),
    );

    const worker = await importGeneratedWorker(generateWorkerEntry([], []));
    const response = await worker.fetch(new Request("https://app.test/"));
    const html = await response.text();

    expect(html).toContain('"workspaceRuntime":true');
    expect(html).not.toContain('"workspaceAppPath"');
  });

  it("projects the configured current mount when the worker manifest only lists siblings", async () => {
    const dir = makeTempDir();
    linkCorePackageForWorker(dir);
    const configPath = path.join(dir, "mount-config.mjs");
    vi.stubEnv("APP_BASE_PATH", "/dispatch/");
    vi.stubEnv("VITE_APP_BASE_PATH", "/dispatch/");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "true");
    vi.stubEnv(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([{ id: "diagrams", path: "/diagrams" }]),
    );
    fs.writeFileSync(
      configPath,
      `import { defineAppConfig } from "@agent-native/core/server";

export default defineAppConfig({ app: { workspaceId: "dispatch" } });
`,
    );

    const worker = await importGeneratedWorker(
      generateWorkerEntry([], [configPath]),
    );
    const response = await worker.fetch(new Request("https://app.test/"));
    const html = await response.text();

    expect(html).toContain('"workspaceAppPath":"/dispatch"');
    expect(html).toContain('"workspaceAppMountPaths":["/diagrams"]');
  });

  it("does not project a root mount without explicit workspace mount metadata", async () => {
    vi.stubEnv("APP_BASE_PATH", "");
    vi.stubEnv("VITE_APP_BASE_PATH", "");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "true");

    const worker = await importGeneratedWorker(generateWorkerEntry([], []));
    const response = await worker.fetch(new Request("https://app.test/"));
    const html = await response.text();

    expect(html).not.toContain('"workspaceAppPath"');
    expect(html).toContain('"workspaceRuntime":true');
  });

  it("projects an explicit root workspace mount into the worker shell config", async () => {
    const dir = makeTempDir();
    linkCorePackageForWorker(dir);
    const configPath = path.join(dir, "root-mount-config.mjs");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "true");
    vi.stubEnv(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([
        { id: "root-app", path: "/" },
        { id: "diagrams", path: "/diagrams" },
      ]),
    );
    fs.writeFileSync(
      configPath,
      `import { defineAppConfig } from "@agent-native/core/server";\n\nexport default defineAppConfig({ app: { workspaceId: "root-app" } });\n`,
    );

    const worker = await importGeneratedWorker(
      generateWorkerEntry([], [configPath]),
    );
    const response = await worker.fetch(new Request("https://app.test/"));
    const html = await response.text();

    expect(html).toContain('"workspaceAppPath":"/"');
    expect(html).toContain('"workspaceAppMountPaths":["/diagrams"]');
    expect(html).toContain('"explicitRootPath":true');
  });

  it("hard-caches SSR HTML for authenticated Cloudflare worker requests just like anonymous ones", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []));

    // An auth cookie must make no difference: the framework hard-caches SSR
    // HTML publicly for every visitor.
    const response = await worker.fetch(
      new Request("https://app.test/docs/inbox", {
        method: "GET",
        headers: { cookie: "an_session=1" },
      }),
      { APP_BASE_PATH: "/docs" },
      {},
    );

    expectDefaultWorkerSsrCacheHeaders(response);
  });

  it("overwrites explicit no-store on anonymous Cloudflare worker SSR", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []));

    const response = await worker.fetch(
      new Request("https://app.test/private-html"),
      {},
      {},
    );

    expectDefaultWorkerSsrCacheHeaders(response);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(response.headers.get("vary")).toBe("Accept-Encoding");
  });

  it("strips credential headers before generated worker SSR", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []));

    const response = await worker.fetch(
      new Request("https://app.test/request-headers", {
        headers: {
          cookie: "an_session=active",
          authorization: "Bearer private-token",
        },
      }),
      {},
      {},
    );

    expect(await response.text()).toContain("no-cookie:no-auth");
    expectDefaultWorkerSsrCacheHeaders(response);
  });

  it("overwrites route-provided private Cache-Control on authenticated Cloudflare worker SSR HTML responses", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []));

    const response = await worker.fetch(
      new Request("https://app.test/private-html", {
        headers: { cookie: "an_session=active" },
      }),
      {},
      {},
    );

    expectDefaultWorkerSsrCacheHeaders(response);
  });

  it("hard-caches React Router data responses with the default no-cache policy", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []));

    const response = await worker.fetch(
      new Request("https://app.test/docs/inbox.data"),
      { APP_BASE_PATH: "/docs" },
      {},
    );

    expectDefaultWorkerSsrCacheHeaders(response);
  });

  it("strips the mount from React Router's root data URL", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []));

    const response = await worker.fetch(
      new Request("https://app.test/docs.data"),
      { APP_BASE_PATH: "/docs" },
      {},
    );

    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toBe("/.data");
  });

  it.each(["/docs.data?_routes=root", "/docs.data#root"])(
    "does not re-prefix mounted root data redirects with %s",
    async (location) => {
      const worker = await importGeneratedWorker(generateWorkerEntry([], []), {
        rootDataLocation: location,
      });

      const response = await worker.fetch(
        new Request("https://app.test/docs.data"),
        { APP_BASE_PATH: "/docs" },
        {},
      );

      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe(location);
    },
  );

  it("hard-caches .data responses for authenticated Cloudflare worker requests", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []));

    const response = await worker.fetch(
      new Request("https://app.test/docs/inbox.data", {
        headers: { cookie: "an_session=active" },
      }),
      { APP_BASE_PATH: "/docs" },
      {},
    );

    expectDefaultWorkerSsrCacheHeaders(response);
  });

  it("overwrites route-provided private Cache-Control on authenticated Cloudflare worker data responses", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []));

    const response = await worker.fetch(
      new Request("https://app.test/private.data", {
        headers: { cookie: "an_session=active" },
      }),
      {},
      {},
    );

    expectDefaultWorkerSsrCacheHeaders(response);
  });

  it("does not replace no-cache on non-React Router Cloudflare worker data responses", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []));

    const response = await worker.fetch(
      new Request("https://app.test/custom.data"),
      {},
      {},
    );

    expect(response.headers.get("cache-control")).toBe("no-cache");
    expect(response.headers.get("cdn-cache-control")).toBeNull();
    expect(response.headers.get("netlify-cdn-cache-control")).toBeNull();
  });

  it("preserves explicit cache policy on non-SSR recovery responses", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []));

    const response = await worker.fetch(
      new Request(
        `https://app.test/private-json.data${CHUNK_RECOVERY_PATH_SUFFIX}`,
      ),
      {},
      {},
    );

    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("cdn-cache-control")).toBeNull();
    expect(response.headers.get("netlify-cdn-cache-control")).toBeNull();
  });

  it("keeps public SSR cache headers for anonymous Cloudflare worker preference cookies", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []));

    const response = await worker.fetch(
      new Request("https://app.test/docs/inbox", {
        method: "GET",
        headers: { cookie: "sidebar:state=collapsed" },
      }),
      { APP_BASE_PATH: "/docs" },
      {},
    );

    expectDefaultWorkerSsrCacheHeaders(response);
  });

  it("inlines the default SSR cache policy when AGENT_NATIVE_SSR_CACHE is unset", () => {
    vi.stubEnv("AGENT_NATIVE_SSR_CACHE", undefined);

    const source = generateWorkerEntry([], []);

    expect(source).toContain(
      `const SSR_CACHE_HEADERS = ${JSON.stringify(DEFAULT_SSR_CACHE_HEADERS)};`,
    );
  });

  it("inlines the Netlify SSR cache-key policy in generated workers", async () => {
    vi.stubEnv("NETLIFY", "true");

    const source = generateWorkerEntry([], []);
    expect(source).toContain(
      'const SSR_CACHE_KEY_HEADERS = {"netlify-vary":"query=_routes|index"};',
    );

    const worker = await importGeneratedWorker(source);
    const response = await worker.fetch(
      new Request("https://app.test/docs/inbox?utm_source=campaign"),
      { APP_BASE_PATH: "/docs" },
      {},
    );

    expect(response.headers.get("netlify-vary")).toBe("query=_routes|index");

    const legacyRecoveryUrl = new URL("https://app.test/docs/inbox");
    legacyRecoveryUrl.searchParams.set(
      CHUNK_RECOVERY_QUERY_PARAM,
      CHUNK_RECOVERY_QUERY_VALUE,
    );
    legacyRecoveryUrl.searchParams.set("tab", "one");
    const legacyRecovery = await worker.fetch(
      new Request(legacyRecoveryUrl),
      { APP_BASE_PATH: "/docs" },
      {},
    );

    expect(legacyRecovery.headers.get("cache-control")).toBe(
      CHUNK_RECOVERY_BROWSER_CACHE_CONTROL,
    );
    expect(legacyRecovery.headers.get("cdn-cache-control")).toBe("no-store");
    expect(legacyRecovery.headers.get("netlify-cdn-cache-control")).toBe(
      "no-store",
    );
    expect(legacyRecovery.headers.get("netlify-vary")).toBe(
      `query=_routes|index|${CHUNK_RECOVERY_QUERY_PARAM}`,
    );

    legacyRecoveryUrl.searchParams.set("tab", "two");
    const legacyRecoveryWithDifferentTab = await worker.fetch(
      new Request(legacyRecoveryUrl),
      { APP_BASE_PATH: "/docs" },
      {},
    );
    expect(legacyRecoveryWithDifferentTab.headers.get("netlify-vary")).toBe(
      `query=_routes|index|${CHUNK_RECOVERY_QUERY_PARAM}`,
    );

    const arbitraryRecoveryUrl = new URL("https://app.test/docs/inbox");
    arbitraryRecoveryUrl.searchParams.set(
      CHUNK_RECOVERY_QUERY_PARAM,
      "arbitrary",
    );
    const arbitraryRecovery = await worker.fetch(
      new Request(arbitraryRecoveryUrl),
      { APP_BASE_PATH: "/docs" },
      {},
    );
    expect(arbitraryRecovery.headers.get("cache-control")).toBe(
      DEFAULT_SSR_CACHE_HEADERS["cache-control"],
    );
    expect(arbitraryRecovery.headers.get("netlify-vary")).toBe(
      "query=_routes|index",
    );

    const recoveryUrl = new URL(
      `https://app.test/docs/inbox${CHUNK_RECOVERY_PATH_SUFFIX}/`,
    );
    recoveryUrl.searchParams.set(CHUNK_RECOVERY_CACHE_BUSTER_PARAM, "unique");
    recoveryUrl.searchParams.set("tab", "unread");
    const recovery = await worker.fetch(
      new Request(recoveryUrl),
      { APP_BASE_PATH: "/docs" },
      {},
    );

    expect(recovery.headers.get("cache-control")).toBe(
      CHUNK_RECOVERY_BROWSER_CACHE_CONTROL,
    );
    expect(recovery.headers.get("cdn-cache-control")).toBe("no-store");
    expect(recovery.headers.get("netlify-cdn-cache-control")).toBe("no-store");
    expect(recovery.headers.get("netlify-vary")).toBe("query=_routes|index");
    expect(await recovery.clone().text()).toContain("GET /inbox/</body>");

    recoveryUrl.searchParams.set(CHUNK_RECOVERY_QUERY_PARAM, "arbitrary");
    const arbitrary = await worker.fetch(
      new Request(recoveryUrl),
      { APP_BASE_PATH: "/docs" },
      {},
    );

    expect(arbitrary.headers.get("cache-control")).toBe(
      CHUNK_RECOVERY_BROWSER_CACHE_CONTROL,
    );
    expect(arbitrary.headers.get("netlify-vary")).toBe("query=_routes|index");
  }, 60_000);

  it("normalizes the recovery path before serving the generated static shell", async () => {
    const source = generateWorkerEntry([], [], [], [], null, [], "", {
      includeReactRouterSsr: false,
    });
    const worker = await importGeneratedWorker(source);
    const requestedPaths: string[] = [];
    const response = await worker.fetch(
      new Request(`https://app.test/docs${CHUNK_RECOVERY_PATH_SUFFIX}`),
      {
        APP_BASE_PATH: "/docs",
        ASSETS: {
          fetch: async (request: Request) => {
            requestedPaths.push(new URL(request.url).pathname);
            if (new URL(request.url).pathname === "/index.html") {
              return new Response(
                "<html><head></head><body>shell</body></html>",
                {
                  headers: { "content-type": "text/html; charset=utf-8" },
                },
              );
            }
            return new Response("missing", { status: 404 });
          },
        },
      },
      {},
    );

    expect(response.status).toBe(200);
    expect(await response.text()).toContain("data-agent-native-auth-redirect");
    expect(response.headers.get("speculation-rules")).toBe(
      '"/docs/_agent-native/speculation-rules.json"',
    );
    expect(response.headers.get("cache-control")).toBe(
      CHUNK_RECOVERY_BROWSER_CACHE_CONTROL,
    );
    expect(response.headers.get("cdn-cache-control")).toBe("no-store");
    expect(response.headers.get("netlify-cdn-cache-control")).toBe("no-store");
    expect(requestedPaths).toEqual([
      `/docs${CHUNK_RECOVERY_PATH_SUFFIX}`,
      "/index.html",
    ]);
  });

  it("emits recovery matching for React Router data suffixes", () => {
    const source = generateWorkerEntry([], []);

    expect(source).toContain('pathWithoutTrailingSlash.endsWith("/_.data")');
    expect(source).toContain('pathWithoutTrailingSlash.endsWith(".data")');
    expect(source).toContain(
      "const { routePath } = splitReactRouterDataPathname(pathname)",
    );
  });

  it("uses the full Netlify query key for marked public redirects", async () => {
    vi.stubEnv("NETLIFY", "true");
    const source = generateWorkerEntry([], []);
    const worker = await importGeneratedWorker(source, {
      responseHeaders: {
        [SSR_QUERY_CACHE_KEY_HEADER]: "query",
      },
    });

    const response = await worker.fetch(
      new Request("https://app.test/redirect?from=home"),
      {},
      {},
    );

    expect(response.headers.get("netlify-vary")).toBe("query");
    expect(response.headers.get(SSR_QUERY_CACHE_KEY_HEADER)).toBeNull();
  });

  it("revalidates query-sensitive recovery-path responses in browsers", async () => {
    vi.stubEnv("NETLIFY", "true");
    const source = generateWorkerEntry([], []);
    const worker = await importGeneratedWorker(source, {
      responseHeaders: {
        [SSR_QUERY_CACHE_KEY_HEADER]: "query",
      },
    });
    const recoveryUrl = new URL(
      `https://app.test/redirect${CHUNK_RECOVERY_PATH_SUFFIX}`,
    );
    recoveryUrl.searchParams.set("from", "home");
    recoveryUrl.searchParams.set(CHUNK_RECOVERY_CACHE_BUSTER_PARAM, "unique");

    const response = await worker.fetch(new Request(recoveryUrl), {}, {});

    expect(response.headers.get("cache-control")).toBe(
      CHUNK_RECOVERY_BROWSER_CACHE_CONTROL,
    );
    expect(response.headers.get("cdn-cache-control")).toBe("no-store");
    expect(response.headers.get("netlify-cdn-cache-control")).toBe("no-store");
    expect(response.headers.get("netlify-vary")).toBe("query");
    expect(response.headers.get(SSR_QUERY_CACHE_KEY_HEADER)).toBeNull();
  });

  it.each([
    [undefined, "20"],
    [undefined, "0"],
    [undefined, "3600"],
    [undefined, "999999999999"],
    ["30s", "60"],
    ["off", "20"],
  ])(
    "shortens the window a route asks for like the Nitro handler (AGENT_NATIVE_SSR_CACHE=%s, route %s)",
    async (setting, routeSeconds) => {
      if (setting) vi.stubEnv("AGENT_NATIVE_SSR_CACHE", setting);
      const worker = await importGeneratedWorker(generateWorkerEntry([], []), {
        responseHeaders: { [SSR_MAX_AGE_HEADER]: routeSeconds },
      });

      const response = await worker.fetch(
        new Request("https://app.test/redirect"),
        {},
        {},
      );

      const expected = ssrCacheHeadersWithin(
        parseSsrCacheSetting(setting),
        Number(routeSeconds),
      );
      for (const [name, value] of Object.entries(expected)) {
        expect(response.headers.get(name)).toBe(value);
      }
      expect(response.headers.get(SSR_MAX_AGE_HEADER)).toBeNull();
    },
  );

  it("shortens a route's not-found window like the Nitro handler", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []), {
      responseHeaders: { [SSR_MAX_AGE_HEADER]: "20" },
    });

    const response = await worker.fetch(
      new Request("https://app.test/missing"),
      {},
      {},
    );

    expect(response.status).toBe(404);
    for (const [name, value] of Object.entries(
      ssrCacheHeadersWithin(parseSsrCacheSetting(undefined), 20),
    )) {
      expect(response.headers.get(name)).toBe(value);
    }
    expect(response.headers.get(SSR_MAX_AGE_HEADER)).toBeNull();
  });

  // A missing page is the same for every visitor, so the worker stamps it with
  // the deployment's policy, as the Nitro handler does.
  it("caches a not-found answer that sets no window like the Nitro handler", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []));

    const response = await worker.fetch(
      new Request("https://app.test/missing"),
      {},
      {},
    );

    expect(response.status).toBe(404);
    for (const [name, value] of Object.entries(DEFAULT_SSR_CACHE_HEADERS)) {
      expect(response.headers.get(name)).toBe(value);
    }
  });

  it("stores nothing when a route's max age is malformed", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []), {
      responseHeaders: { [SSR_MAX_AGE_HEADER]: "soon" },
    });

    const response = await worker.fetch(
      new Request("https://app.test/redirect"),
      {},
      {},
    );

    for (const [name, value] of Object.entries(DISABLED_SSR_CACHE_HEADERS)) {
      expect(response.headers.get(name)).toBe(value);
    }
    expect(response.headers.get(SSR_MAX_AGE_HEADER)).toBeNull();
  });

  it("inlines the disabled SSR cache policy when AGENT_NATIVE_SSR_CACHE is off", async () => {
    vi.stubEnv("AGENT_NATIVE_SSR_CACHE", "off");

    const source = generateWorkerEntry([], []);
    expect(source).toContain(
      `const SSR_CACHE_HEADERS = ${JSON.stringify(DISABLED_SSR_CACHE_HEADERS)};`,
    );
    expect(source).not.toContain(DEFAULT_SSR_CACHE_HEADERS["cache-control"]);

    const worker = await importGeneratedWorker(source);
    const response = await worker.fetch(
      new Request("https://app.test/docs/inbox"),
      { APP_BASE_PATH: "/docs" },
      {},
    );

    for (const [name, value] of Object.entries(DISABLED_SSR_CACHE_HEADERS)) {
      expect(response.headers.get(name)).toBe(value);
    }
    expect(response.headers.get("set-cookie")).toBeNull();

    const recoveryResponse = await worker.fetch(
      new Request(`https://app.test/docs/inbox${CHUNK_RECOVERY_PATH_SUFFIX}`),
      { APP_BASE_PATH: "/docs" },
      {},
    );

    for (const [name, value] of Object.entries(DISABLED_SSR_CACHE_HEADERS)) {
      expect(recoveryResponse.headers.get(name)).toBe(value);
    }
  });

  it("caps SSR freshness when AGENT_NATIVE_SSR_CACHE names a duration", async () => {
    vi.stubEnv("AGENT_NATIVE_SSR_CACHE", "30s");

    const source = generateWorkerEntry([], []);
    const expectedHeaders = ssrCacheHeadersForPolicy({
      kind: "maxAge",
      seconds: 30,
    });

    expect(source).toContain(
      `const SSR_CACHE_HEADERS = ${JSON.stringify(expectedHeaders)};`,
    );

    const worker = await importGeneratedWorker(source);
    const response = await worker.fetch(
      new Request("https://app.test/docs/inbox"),
      {},
      {},
    );
    for (const [name, value] of Object.entries(expectedHeaders)) {
      expect(response.headers.get(name)).toBe(value);
    }
  });

  it("adds immutable cache headers to Cloudflare Pages hashed assets only", async () => {
    const worker = await importGeneratedWorker(
      generateWorkerEntry([], [], [], [], null, [
        "/assets/entry.client-aB12_cdE.js",
      ]),
    );
    const env = {
      APP_BASE_PATH: "/docs",
      ASSETS: {
        fetch: async () =>
          new Response("asset", {
            headers: { "content-type": "application/javascript" },
          }),
      },
    };

    const hashed = await worker.fetch(
      new Request("https://app.test/docs/assets/entry.client-aB12_cdE.js"),
      env,
      {},
    );
    expect(await hashed.text()).toBe("asset");
    expect(hashed.headers.get("cache-control")).toBe(
      IMMUTABLE_ASSET_CACHE_CONTROL,
    );
    expect(hashed.headers.get("cdn-cache-control")).toBe(
      IMMUTABLE_ASSET_CACHE_CONTROL,
    );
    expect(hashed.headers.get("netlify-cdn-cache-control")).toBe(
      IMMUTABLE_ASSET_CACHE_CONTROL,
    );

    const unhashed = await worker.fetch(
      new Request("https://app.test/docs/assets/logo.png"),
      env,
      {},
    );
    expect(await unhashed.text()).toBe("asset");
    expect(unhashed.headers.get("cache-control")).toBeNull();
    expect(unhashed.headers.get("cdn-cache-control")).toBeNull();
    expect(unhashed.headers.get("netlify-cdn-cache-control")).toBeNull();

    const manuallyVersioned = await worker.fetch(
      new Request("https://app.test/docs/assets/logo-20240501.png"),
      env,
      {},
    );
    expect(await manuallyVersioned.text()).toBe("asset");
    expect(manuallyVersioned.headers.get("cache-control")).toBeNull();
    expect(manuallyVersioned.headers.get("cdn-cache-control")).toBeNull();
    expect(
      manuallyVersioned.headers.get("netlify-cdn-cache-control"),
    ).toBeNull();
  });

  it("uses the build-time app base path for mounted Cloudflare Pages hashed assets", async () => {
    const worker = await importGeneratedWorker(
      generateWorkerEntry(
        [],
        [],
        [],
        [],
        null,
        ["/assets/entry.client-aB12_cdE.js"],
        "/docs",
      ),
    );

    const response = await worker.fetch(
      new Request("https://app.test/docs/assets/entry.client-aB12_cdE.js"),
      {
        ASSETS: {
          fetch: async () =>
            new Response("asset", {
              headers: { "content-type": "application/javascript" },
            }),
        },
      },
      {},
    );

    expect(await response.text()).toBe("asset");
    expect(response.headers.get("cache-control")).toBe(
      IMMUTABLE_ASSET_CACHE_CONTROL,
    );
    expect(response.headers.get("cdn-cache-control")).toBe(
      IMMUTABLE_ASSET_CACHE_CONTROL,
    );
    expect(response.headers.get("netlify-cdn-cache-control")).toBe(
      IMMUTABLE_ASSET_CACHE_CONTROL,
    );
  });

  it("serves a static app shell without bundling React Router SSR", async () => {
    const source = generateWorkerEntry([], [], [], [], null, [], "", {
      includeReactRouterSsr: false,
    });
    expect(source).not.toContain("react-router");
    expect(source).not.toContain("server-build");
    expect(source).toContain("fetchStaticAppShell");

    const worker = await importGeneratedWorker(source);
    const requestedPaths: string[] = [];
    const env = {
      ASSETS: {
        fetch: async (request: Request) => {
          requestedPaths.push(new URL(request.url).pathname);
          if (new URL(request.url).pathname === "/index.html") {
            return new Response(
              "<html><head></head><body>shell</body></html>",
              {
                headers: { "content-type": "text/html; charset=utf-8" },
              },
            );
          }
          return new Response("missing", { status: 404 });
        },
      },
    };

    const appRoute = await worker.fetch(
      new Request("https://app.test/ask"),
      env,
      {},
    );
    expect(appRoute.status).toBe(200);
    await expect(appRoute.text()).resolves.toContain("shell");
    expectDefaultWorkerSsrCacheHeaders(appRoute);
    expect(requestedPaths).toEqual(["/ask", "/index.html"]);

    const head = await worker.fetch(
      new Request("https://app.test/ask", { method: "HEAD" }),
      env,
      {},
    );
    expect(head.status).toBe(200);
    await expect(head.text()).resolves.toBe("");

    const missingApi = await worker.fetch(
      new Request("https://app.test/api/missing"),
      env,
      {},
    );
    expect(missingApi.status).toBe(404);
  });

  it("injects runtime browser Sentry config into generated worker SSR HTML", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []));

    const response = await worker.fetch(
      new Request("https://app.test/inbox", { method: "GET" }),
      { SENTRY_DSN: "https://public@example/4511270423822336" },
      {},
    );
    const html = await response.text();

    expect(html).toContain("data-agent-native-sentry-config");
    expect(html).toContain("https://public@example/4511270423822336");
  });

  it("injects runtime Agent-Native Analytics config into generated worker SSR HTML", async () => {
    vi.stubEnv("AGENT_NATIVE_ANALYTICS_PUBLIC_KEY", "anpk_test");
    vi.stubEnv(
      "AGENT_NATIVE_ANALYTICS_ENDPOINT",
      "https://analytics.example.test/track",
    );

    const worker = await importGeneratedWorker(generateWorkerEntry([], []));
    const response = await worker.fetch(
      new Request("https://app.test/inbox", { method: "GET" }),
      {},
      {},
    );
    const html = await response.text();

    expect(html).toContain("data-agent-native-analytics-config");
    expect(html).toContain('"agentNativeAnalyticsPublicKey":"anpk_test"');
    expect(html).toContain(
      '"agentNativeAnalyticsEndpoint":"https://analytics.example.test/track"',
    );
  });

  it("bakes build-time Agent-Native Analytics config into workers", async () => {
    vi.stubEnv("AGENT_NATIVE_ANALYTICS_PUBLIC_KEY", undefined);
    vi.stubEnv("AGENT_NATIVE_ANALYTICS_ENDPOINT", undefined);
    vi.stubEnv("VITE_AGENT_NATIVE_ANALYTICS_PUBLIC_KEY", undefined);
    vi.stubEnv("VITE_AGENT_NATIVE_ANALYTICS_ENDPOINT", undefined);
    vi.stubEnv("AGENT_NATIVE_BUILD_ANALYTICS_PUBLIC_KEY", "anpk_build");
    vi.stubEnv(
      "AGENT_NATIVE_BUILD_ANALYTICS_ENDPOINT",
      "https://analytics.example.test/build-track",
    );

    const source = generateWorkerEntry([], []);
    vi.stubEnv("AGENT_NATIVE_BUILD_ANALYTICS_PUBLIC_KEY", undefined);
    vi.stubEnv("AGENT_NATIVE_BUILD_ANALYTICS_ENDPOINT", undefined);

    const worker = await importGeneratedWorker(source);
    const response = await worker.fetch(
      new Request("https://app.test/inbox", { method: "GET" }),
      {},
      {},
    );
    const html = await response.text();

    expect(html).toContain("data-agent-native-analytics-config");
    expect(html).toContain('"agentNativeAnalyticsPublicKey":"anpk_build"');
    expect(html).toContain(
      '"agentNativeAnalyticsEndpoint":"https://analytics.example.test/build-track"',
    );
  });

  it("bakes code-defined Agent-Native Analytics config into workers", async () => {
    vi.stubEnv("AGENT_NATIVE_ANALYTICS_PUBLIC_KEY", undefined);
    vi.stubEnv("AGENT_NATIVE_ANALYTICS_ENDPOINT", undefined);
    vi.stubEnv("VITE_AGENT_NATIVE_ANALYTICS_PUBLIC_KEY", undefined);
    vi.stubEnv("VITE_AGENT_NATIVE_ANALYTICS_ENDPOINT", undefined);
    vi.stubEnv("AGENT_NATIVE_BUILD_ANALYTICS_PUBLIC_KEY", undefined);
    vi.stubEnv("AGENT_NATIVE_BUILD_ANALYTICS_ENDPOINT", undefined);

    const source = generateWorkerEntry([], [], [], [], null, [], "/", {
      analytics: {
        agentNativePublicKey: "anpk_config",
        agentNativeEndpoint: "https://analytics.example.test/config-track",
      },
    });

    const worker = await importGeneratedWorker(source);
    const response = await worker.fetch(
      new Request("https://app.test/inbox", { method: "GET" }),
      {},
      {},
    );
    const html = await response.text();

    expect(html).toContain("data-agent-native-analytics-config");
    expect(html).toContain('"agentNativeAnalyticsPublicKey":"anpk_config"');
    expect(html).toContain(
      '"agentNativeAnalyticsEndpoint":"https://analytics.example.test/config-track"',
    );
    expect(source).toContain(
      "const configuredAnalytics = getAgentNativeAppConfig().analytics;",
    );
  });

  it("normalizes explicit deployment environment in generated browser telemetry", async () => {
    vi.stubEnv("AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT", " BETA ");
    vi.stubEnv("SENTRY_DSN", "https://public@example/4511270423822336");

    const worker = await importGeneratedWorker(generateWorkerEntry([], []));
    const response = await worker.fetch(
      new Request("https://app.test/inbox", { method: "GET" }),
      {},
      {},
    );
    const html = await response.text();

    expect(html).toContain('"sentryEnvironment":"beta"');
    expect(html).toContain('"deploymentEnvironment":"beta"');
  });

  it("rejects unsupported explicit deployment environment in generated workers", async () => {
    vi.stubEnv("AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT", "staging");

    const worker = await importGeneratedWorker(generateWorkerEntry([], []));

    const response = await worker.fetch(
      new Request("https://app.test/inbox", { method: "GET" }),
      {},
      {},
    );
    expect(response.status).toBe(500);
  });

  it("uses Netlify CONTEXT for generated preview browser telemetry", async () => {
    vi.stubEnv("AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT", "");
    vi.stubEnv("SENTRY_ENVIRONMENT", "production");
    vi.stubEnv("CONTEXT", "deploy-preview");
    vi.stubEnv("NETLIFY_CONTEXT", "production");
    vi.stubEnv("BRANCH", "feature/auth");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SENTRY_DSN", "https://public@example/4511270423822336");

    const worker = await importGeneratedWorker(generateWorkerEntry([], []));
    const response = await worker.fetch(
      new Request("https://app.test/inbox", { method: "GET" }),
      {},
      {},
    );
    const html = await response.text();

    expect(html).toContain('"sentryEnvironment":"preview"');
    expect(html).toContain('"deploymentEnvironment":"preview"');
  });

  it("injects deployment attribution without browser Sentry", async () => {
    vi.stubEnv("AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT", "");
    vi.stubEnv("CONTEXT", "deploy-preview");
    vi.stubEnv("NETLIFY_CONTEXT", "production");
    vi.stubEnv("BRANCH", "feature/auth");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("SENTRY_CLIENT_DSN", "");
    vi.stubEnv("SENTRY_DSN", "");
    vi.stubEnv("VITE_SENTRY_DSN", "");
    vi.stubEnv("NODE_ENV", "production");

    const worker = await importGeneratedWorker(generateWorkerEntry([], []));
    const response = await worker.fetch(
      new Request("https://app.test/inbox", { method: "GET" }),
      {},
      {},
    );
    const html = await response.text();

    expect(html).toContain("data-agent-native-sentry-config");
    expect(html).toContain('"deploymentEnvironment":"preview"');
    expect(html).not.toContain("sentryDsn");
  });

  it("keeps mounted SSR HEAD responses bodyless and leaves missing API paths as 404", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []));

    const head = await worker.fetch(
      new Request("https://app.test/docs/inbox", { method: "HEAD" }),
      { APP_BASE_PATH: "/docs" },
      {},
    );
    expect(head.status).toBe(200);
    await expect(head.text()).resolves.toBe("");

    const missingApi = await worker.fetch(
      new Request("https://app.test/docs/api/missing", { method: "GET" }),
      { APP_BASE_PATH: "/docs" },
      {},
    );
    expect(missingApi.status).toBe(404);
  });

  it("filters embed auth metadata from generated GET action arguments", async () => {
    const dir = makeTempDir();
    const actionPath = path.join(dir, "list-things-action.mjs");
    fs.writeFileSync(
      actionPath,
      `export default { run: async (params) => ({ ok: true, params }) };\n`,
    );
    const worker = await importGeneratedWorker(
      generateWorkerEntry(
        [],
        [],
        [],
        [{ name: "list-things", absPath: actionPath, method: "get" }],
      ),
    );
    const url = new URL("https://app.test/_agent-native/actions/list-things");
    url.searchParams.set("q", "hello");
    url.searchParams.append(EMBED_TOKEN_QUERY_PARAM, "embed-test-token");
    url.searchParams.append(`${EMBED_TOKEN_QUERY_PARAM}[]`, "embed-test-array");
    url.searchParams.append(EMBED_TARGET_QUERY_PARAM, "/design/1");
    url.searchParams.append(`${EMBED_TARGET_QUERY_PARAM}[]`, "/design/2");
    url.searchParams.append("tag[]", "one");
    url.searchParams.append("tag[]", "two");

    const response = await worker.fetch(new Request(url), {}, {});

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      params: { q: "hello", tag: ["one", "two"] },
    });
  });

  it("strips mounted base path for auto-mounted action routes under /_agent-native/actions/", async () => {
    const dir = makeTempDir();
    const actionPath = path.join(dir, "ping-action.mjs");
    fs.writeFileSync(
      actionPath,
      `
export default {
  run: async (params) => ({ ok: true, echo: params }),
};
`,
    );
    const worker = await importGeneratedWorker(
      generateWorkerEntry(
        [],
        [],
        [],
        [{ name: "ping", absPath: actionPath, method: "post" }],
      ),
    );

    const mountedResponse = await worker.fetch(
      new Request("https://app.test/docs/_agent-native/actions/ping", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ hello: "world" }),
      }),
      { APP_BASE_PATH: "/docs" },
      {},
    );
    expect(mountedResponse.status).toBe(200);
    await expect(mountedResponse.json()).resolves.toEqual({
      ok: true,
      echo: { hello: "world" },
    });

    const unmountedResponse = await worker.fetch(
      new Request("https://app.test/_agent-native/actions/ping", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ hello: "again" }),
      }),
      {},
      {},
    );
    expect(unmountedResponse.status).toBe(200);
    await expect(unmountedResponse.json()).resolves.toEqual({
      ok: true,
      echo: { hello: "again" },
    });
  });

  it("accepts frontend mutation RPCs without widening direct HTTP action methods", async () => {
    const dir = makeTempDir();
    const actionPath = path.join(dir, "delete-action.mjs");
    fs.writeFileSync(
      actionPath,
      `
export default {
  run: async (params, context) => ({
    ok: true,
    echo: params,
    caller: context?.caller,
  }),
};
`,
    );
    const worker = await importGeneratedWorker(
      generateWorkerEntry(
        [],
        [],
        [],
        [{ name: "delete-item", absPath: actionPath, method: "delete" }],
      ),
    );

    const frontendPost = await worker.fetch(
      new Request("https://app.test/_agent-native/actions/delete-item", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-agent-native-frontend": "1",
        },
        body: JSON.stringify({ id: "item-1" }),
      }),
      {},
      {},
    );
    expect(frontendPost.status).toBe(200);
    await expect(frontendPost.json()).resolves.toEqual({
      ok: true,
      echo: { id: "item-1" },
      caller: "frontend",
    });

    const directPost = await worker.fetch(
      new Request("https://app.test/_agent-native/actions/delete-item", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: "item-2" }),
      }),
      {},
      {},
    );
    expect(directPost.status).toBe(405);
    await expect(directPost.json()).resolves.toEqual({
      error: "Method not allowed. Use DELETE.",
    });

    const directDelete = await worker.fetch(
      new Request("https://app.test/_agent-native/actions/delete-item", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: "item-3" }),
      }),
      {},
      {},
    );
    expect(directDelete.status).toBe(200);
    await expect(directDelete.json()).resolves.toEqual({
      ok: true,
      echo: { id: "item-3" },
      caller: "http",
    });

    const strictSource = generateWorkerEntry(
      [],
      [],
      [],
      [{ name: "head-item", absPath: actionPath, method: "head" }],
    );
    expect(strictSource).not.toContain(
      'app.on("POST", "/_agent-native/actions/head-item"',
    );
  });

  it("allows browser action-client headers in generated worker preflight responses", async () => {
    const worker = await importGeneratedWorker(generateWorkerEntry([], []));

    const response = await worker.fetch(
      new Request("https://app.test/_agent-native/actions/ping", {
        method: "OPTIONS",
        headers: {
          origin: "https://content-ui.example.test",
          "access-control-request-method": "POST",
          "access-control-request-headers":
            "content-type,x-content-save-origin",
        },
      }),
      {},
      {},
    );

    expect(response.status).toBe(204);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(response.headers.get("Access-Control-Allow-Credentials")).toBeNull();
    const allowHeaders = response.headers.get("Access-Control-Allow-Headers");
    expect(allowHeaders).toContain("X-Content-Save-Origin");
    expect(allowHeaders).toContain("X-Agent-Native-Frontend");
    expect(allowHeaders).toContain("X-Agent-Native-Client-Compatibility");
    expect(allowHeaders).toContain("X-Agent-Native-Build-Id");
    expect(allowHeaders).toContain("X-User-Timezone");
    expect(allowHeaders).toContain("X-User-Locale");
  });

  it("mounts an action under its custom http.path, not its name", async () => {
    const dir = makeTempDir();
    const actionPath = path.join(dir, "aliased-action.mjs");
    fs.writeFileSync(
      actionPath,
      `
export default {
  run: async (params) => ({ ok: true, echo: params }),
};
`,
    );
    const worker = await importGeneratedWorker(
      generateWorkerEntry(
        [],
        [],
        [],
        [{ name: "aliased", absPath: actionPath, method: "post", path: "v2" }],
      ),
    );

    const aliased = await worker.fetch(
      new Request("https://app.test/_agent-native/actions/v2", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ hello: "world" }),
      }),
      {},
      {},
    );
    expect(aliased.status).toBe(200);
    await expect(aliased.json()).resolves.toEqual({
      ok: true,
      echo: { hello: "world" },
    });

    const byName = await worker.fetch(
      new Request("https://app.test/_agent-native/actions/aliased", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ hello: "world" }),
      }),
      {},
      {},
    );
    expect(byName.status).toBe(404);
  });
});

describe("CLOUDFLARE_WORKER_ESBUILD_EXTERNALS", () => {
  it("externalizes browser screenshot packages with native dependencies", () => {
    expect(CLOUDFLARE_WORKER_ESBUILD_EXTERNALS).toContain("playwright-core");
    expect(CLOUDFLARE_WORKER_ESBUILD_EXTERNALS).toContain("chromium-bidi/*");
    expect(CLOUDFLARE_WORKER_ESBUILD_EXTERNALS).toContain(
      "@sparticuz/chromium-min",
    );
    expect(CLOUDFLARE_WORKER_ESBUILD_EXTERNALS).toContain("fsevents");
  });

  it("stubs edge-incompatible optional packages before externalizing", () => {
    expect(CLOUDFLARE_WORKER_STUB_MODULES["@sentry/node"]).toContain("init");
    expect(CLOUDFLARE_WORKER_STUB_MODULES["@resvg/resvg-js"]).toContain(
      "Resvg",
    );
    expect(CLOUDFLARE_WORKER_STUB_MODULES["playwright-core"]).toContain(
      "chromium",
    );

    const pdfJsStub =
      CLOUDFLARE_WORKER_STUB_SUBPATH_MODULES["pdfjs-dist/legacy/build/pdf.mjs"];
    expect(pdfJsStub).toContain("export const OPS = new Proxy");
    expect(pdfJsStub).toContain("export const Util = new Proxy");
    expect(pdfJsStub).toContain("export const getDocument = unavailable");
  });

  it("stubs node builtins that Cloudflare Pages rejects at upload time", () => {
    expect(CLOUDFLARE_WORKER_NODE_BUILTIN_STUB_MODULES.child_process).toContain(
      "execFileSync",
    );
    expect(CLOUDFLARE_WORKER_NODE_BUILTIN_STUB_MODULES.fs).toContain(
      "existsSync",
    );
    expect(
      CLOUDFLARE_WORKER_NODE_BUILTIN_STUB_MODULES["fs/promises"],
    ).toContain("mkdtemp");
    expect(CLOUDFLARE_WORKER_NODE_BUILTIN_STUB_MODULES.console).toContain(
      "globalThis.console",
    );
    expect(CLOUDFLARE_WORKER_NODE_BUILTIN_STUB_MODULES.net).toContain("isIP");
    expect(CLOUDFLARE_WORKER_NODE_BUILTIN_STUB_MODULES.module).toContain(
      "createRequire",
    );
    expect(CLOUDFLARE_WORKER_NODE_BUILTIN_STUB_MODULES.sqlite).toContain(
      "DatabaseSync",
    );
  });
});

describe("Nitro runtime scan ignores", () => {
  it("excludes test files from Nitro route, middleware, and plugin scanning", () => {
    expect(NITRO_RUNTIME_IGNORE_PATTERNS).toEqual(
      expect.arrayContaining([
        "**/*.spec.ts",
        "**/*.test.ts",
        "**/*.spec.mjs",
        "**/*.test.cjs",
      ]),
    );
  });
});

describe("generateProvidedPluginsNitroPluginSource", () => {
  it("emits a Nitro plugin that pre-marks discovered app plugin slots", () => {
    const source = generateProvidedPluginsNitroPluginSource([
      "core-routes",
      "agent-chat",
      "core-routes",
    ]);

    expect(source).toContain(
      'import { markDefaultPluginProvided } from "@agent-native/core/server/edge";',
    );
    expect(source).toContain(
      'const pluginStems = ["agent-chat","core-routes"]',
    );
    expect(source).toContain("markDefaultPluginProvided(nitroApp, stem);");
  });
});

describe("copyDir", () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const d of dirs.splice(0)) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  });

  it("copies directory symlink targets instead of treating symlinks as files", () => {
    const cwd = fs.mkdtempSync(path.join(process.cwd(), ".tmp-copy-dir-test-"));
    dirs.push(cwd);
    const src = path.join(cwd, "src");
    const dest = path.join(cwd, "dest");
    const linkedTarget = path.join(cwd, "linked-target");
    fs.mkdirSync(src, { recursive: true });
    fs.mkdirSync(linkedTarget, { recursive: true });
    fs.writeFileSync(path.join(linkedTarget, "asset.txt"), "asset");
    fs.symlinkSync(
      linkedTarget,
      path.join(src, "linked-dir"),
      process.platform === "win32" ? "junction" : "dir",
    );

    copyDir(src, dest);

    expect(
      fs.readFileSync(path.join(dest, "linked-dir", "asset.txt"), "utf8"),
    ).toBe("asset");
  });

  it("skips broken symlinks instead of crashing the copy", () => {
    const cwd = fs.mkdtempSync(path.join(process.cwd(), ".tmp-copy-dir-test-"));
    dirs.push(cwd);
    const src = path.join(cwd, "src");
    const dest = path.join(cwd, "dest");
    fs.mkdirSync(src, { recursive: true });
    fs.symlinkSync(path.join(cwd, "missing-target"), path.join(src, "broken"));

    expect(() => copyDir(src, dest)).not.toThrow();
    expect(fs.existsSync(path.join(dest, "broken"))).toBe(false);
  });
});

describe("copyDrizzleMigrationAssets", () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const dir of dirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("copies generated SQL into the bundled server path", async () => {
    const cwd = fs.mkdtempSync(path.join(process.cwd(), ".tmp-drizzle-test-"));
    dirs.push(cwd);
    const sourceDir = path.join(cwd, "server", "db", "migrations");
    const serverDir = path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server",
    );
    fs.mkdirSync(path.join(sourceDir, "meta"), { recursive: true });
    fs.mkdirSync(serverDir, { recursive: true });
    fs.writeFileSync(
      path.join(sourceDir, "0001_add_priority.sql"),
      "\nALTER TABLE tasks ADD COLUMN priority INTEGER;\n--> statement-breakpoint\n",
    );
    fs.writeFileSync(path.join(sourceDir, "meta", "_journal.json"), "{}");

    expect(copyDrizzleMigrationAssets(cwd, serverDir)).toEqual([
      "0001_add_priority.sql",
    ]);
    expect(fs.existsSync(path.join(serverDir, "migrations", ".gitkeep"))).toBe(
      true,
    );
    const runtime = globalThis as Record<string, unknown>;
    const hadEnv = "__env__" in runtime;
    const previousEnv = runtime.__env__;
    Reflect.deleteProperty(runtime, "__env__");
    try {
      await expect(
        loadDrizzleMigrations(
          new URL(
            "./migrations",
            pathToFileURL(path.join(serverDir, "main.mjs")),
          ),
        ),
      ).resolves.toMatchObject([
        {
          version: 1,
          name: "0001_add_priority.sql",
          sql: {
            postgres:
              "ALTER TABLE tasks ADD COLUMN priority INTEGER;\n--> statement-breakpoint",
          },
        },
      ]);
    } finally {
      if (hadEnv) runtime.__env__ = previousEnv;
      else Reflect.deleteProperty(runtime, "__env__");
    }
    expect(fs.existsSync(path.join(serverDir, "migrations", "meta"))).toBe(
      false,
    );
  });
});

describe("findInstalledFfmpegStaticPackage", () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const d of dirs.splice(0)) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  });

  function setupNodeModules() {
    const cwd = fs.mkdtempSync(path.join(process.cwd(), ".tmp-ffmpeg-test-"));
    dirs.push(cwd);
    const nodeModules = path.join(cwd, "node_modules");
    fs.mkdirSync(nodeModules, { recursive: true });
    return nodeModules;
  }

  it("finds a direct ffmpeg-static install only when the binary exists", () => {
    const nodeModules = setupNodeModules();
    const packageDir = path.join(nodeModules, "ffmpeg-static");
    fs.mkdirSync(packageDir, { recursive: true });
    fs.writeFileSync(path.join(packageDir, "package.json"), "{}");

    expect(findInstalledFfmpegStaticPackage([nodeModules])).toBeNull();

    fs.writeFileSync(path.join(packageDir, "ffmpeg"), "binary");

    expect(findInstalledFfmpegStaticPackage([nodeModules])).toBe(packageDir);
  });

  it("finds ffmpeg-static in pnpm's nested store layout", () => {
    const nodeModules = setupNodeModules();
    const packageDir = path.join(
      nodeModules,
      ".pnpm",
      "ffmpeg-static@5.3.0",
      "node_modules",
      "ffmpeg-static",
    );
    fs.mkdirSync(packageDir, { recursive: true });
    fs.writeFileSync(path.join(packageDir, "package.json"), "{}");
    fs.writeFileSync(path.join(packageDir, "ffmpeg"), "binary");

    expect(findInstalledFfmpegStaticPackage([nodeModules])).toBe(packageDir);
  });

  it("only bundles host ffmpeg-static binaries for matching Linux serverless targets", () => {
    expect(shouldBundleFfmpegStaticForServerless("linux", "x64", "x64")).toBe(
      true,
    );
    expect(
      shouldBundleFfmpegStaticForServerless("linux", "arm64", "arm64"),
    ).toBe(true);
    expect(shouldBundleFfmpegStaticForServerless("linux", "x64", "arm64")).toBe(
      false,
    );
    expect(shouldBundleFfmpegStaticForServerless("linux", "x64", null)).toBe(
      false,
    );
    expect(shouldBundleFfmpegStaticForServerless("darwin", "x64", "x64")).toBe(
      false,
    );
    expect(shouldBundleFfmpegStaticForServerless("win32", "x64", "x64")).toBe(
      false,
    );
  });

  it("bundles a target-arch ffmpeg from AGENT_NATIVE_FFMPEG_STATIC_DIR", () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), "ffmpeg-target-"));
    const serverDir = fs.mkdtempSync(path.join(os.tmpdir(), "ffmpeg-server-"));
    fs.writeFileSync(path.join(targetDir, "ffmpeg"), "linux-x64-binary");
    const previous = process.env.AGENT_NATIVE_FFMPEG_STATIC_DIR;
    process.env.AGENT_NATIVE_FFMPEG_STATIC_DIR = targetDir;
    // Only the media apps pay for the binary; the app id decides.
    const reset = defineAppConfig({ app: { id: "clips" } });
    try {
      copyInstalledFfmpegStaticPackage(serverDir);
    } finally {
      reset();
      resetAppConfigForTests();
      if (previous === undefined)
        delete process.env.AGENT_NATIVE_FFMPEG_STATIC_DIR;
      else process.env.AGENT_NATIVE_FFMPEG_STATIC_DIR = previous;
    }
    const bundled = path.join(
      serverDir,
      "node_modules",
      "ffmpeg-static",
      "ffmpeg",
    );
    expect(fs.readFileSync(bundled, "utf8")).toBe("linux-x64-binary");
    expect(fs.statSync(bundled).mode & 0o111).toBeTruthy();
    fs.rmSync(targetDir, { recursive: true, force: true });
    fs.rmSync(serverDir, { recursive: true, force: true });
  });

  it("does not bundle the ffmpeg into an app that does not need it", () => {
    const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), "ffmpeg-target-"));
    const serverDir = fs.mkdtempSync(path.join(os.tmpdir(), "ffmpeg-server-"));
    fs.writeFileSync(path.join(targetDir, "ffmpeg"), "linux-x64-binary");
    const previous = process.env.AGENT_NATIVE_FFMPEG_STATIC_DIR;
    process.env.AGENT_NATIVE_FFMPEG_STATIC_DIR = targetDir;
    const reset = defineAppConfig({ app: { id: "mail-app" } });
    try {
      copyInstalledFfmpegStaticPackage(serverDir);
    } finally {
      reset();
      resetAppConfigForTests();
      if (previous === undefined)
        delete process.env.AGENT_NATIVE_FFMPEG_STATIC_DIR;
      else process.env.AGENT_NATIVE_FFMPEG_STATIC_DIR = previous;
    }
    expect(
      fs.existsSync(
        path.join(serverDir, "node_modules", "ffmpeg-static", "ffmpeg"),
      ),
    ).toBe(false);
    fs.rmSync(targetDir, { recursive: true, force: true });
    fs.rmSync(serverDir, { recursive: true, force: true });
  });
});

describe("copyInstalledBrowserRuntimePackages", () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const directory of dirs.splice(0)) {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });

  function setupBrowserRuntimeStore(appDependencies: Record<string, string>) {
    const root = fs.mkdtempSync(
      path.join(process.cwd(), ".tmp-browser-runtime-test-"),
    );
    dirs.push(root);
    const nodeModules = path.join(root, "node_modules");
    const chromiumDir = path.join(
      nodeModules,
      ".pnpm",
      "@sparticuz+chromium-min@149.0.0",
      "node_modules",
      "@sparticuz",
      "chromium-min",
    );
    const chromiumDependenciesDir = path.join(
      nodeModules,
      ".pnpm",
      "@sparticuz+chromium-min@149.0.0",
      "node_modules",
    );
    const tarFsDir = path.join(chromiumDependenciesDir, "tar-fs");
    const playwrightCoreDir = path.join(
      nodeModules,
      ".pnpm",
      "playwright-core@1.61.1",
      "node_modules",
      "playwright-core",
    );
    fs.mkdirSync(path.join(chromiumDir, "build"), { recursive: true });
    fs.mkdirSync(tarFsDir, { recursive: true });
    fs.mkdirSync(playwrightCoreDir, { recursive: true });
    fs.writeFileSync(
      path.join(chromiumDir, "package.json"),
      JSON.stringify({
        name: "@sparticuz/chromium-min",
        dependencies: { "tar-fs": "3.1.3" },
        main: "build/index.js",
      }),
    );
    fs.writeFileSync(path.join(chromiumDir, "build", "index.js"), "export {};");
    fs.writeFileSync(
      path.join(tarFsDir, "package.json"),
      JSON.stringify({ name: "tar-fs", main: "index.js" }),
    );
    fs.writeFileSync(path.join(tarFsDir, "index.js"), "export {};");
    fs.writeFileSync(
      path.join(playwrightCoreDir, "package.json"),
      JSON.stringify({
        name: "playwright-core",
        type: "module",
        main: "index.js",
      }),
    );
    fs.writeFileSync(
      path.join(playwrightCoreDir, "index.js"),
      "export const chromium = { connectOverCDP: async () => ({}) };",
    );
    fs.writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify({ name: "test-app", dependencies: appDependencies }),
    );

    const serverDir = path.join(root, "server");
    fs.mkdirSync(serverDir, { recursive: true });
    return { root, nodeModules, chromiumDir, serverDir };
  }

  it("copies Chromium assets and its runtime dependencies from pnpm output", () => {
    const { root, nodeModules, chromiumDir, serverDir } =
      setupBrowserRuntimeStore({
        "@agent-native/creative-context": "workspace:*",
      });

    expect(
      findInstalledPackageRoot("@sparticuz/chromium-min", [nodeModules]),
    ).toBe(chromiumDir);
    expect(copyInstalledBrowserRuntimePackages(serverDir, root)).toBe(3);
    expect(
      fs.existsSync(
        path.join(serverDir, "node_modules", "@sparticuz", "chromium-min"),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(serverDir, "node_modules", "@sparticuz", "chromium", "bin"),
      ),
    ).toBe(false);
    expect(fs.existsSync(path.join(serverDir, "node_modules", "tar-fs"))).toBe(
      true,
    );
    expect(
      fs.existsSync(path.join(serverDir, "node_modules", "playwright-core")),
    ).toBe(true);
  });

  it("skips the browser runtime for an app that cannot reach it", () => {
    const { root, nodeModules, chromiumDir, serverDir } =
      setupBrowserRuntimeStore({ "some-unrelated-package": "1.0.0" });

    expect(
      findInstalledPackageRoot("@sparticuz/chromium-min", [nodeModules]),
    ).toBe(chromiumDir);
    expect(findServerlessBrowserRuntimeConsumer(root)).toBeNull();
    expect(copyInstalledBrowserRuntimePackages(serverDir, root)).toBe(0);
    expect(fs.existsSync(path.join(serverDir, "node_modules"))).toBe(false);
  });

  it("copies the browser runtime for an app that declares a browser package directly", () => {
    const { root, serverDir } = setupBrowserRuntimeStore({
      "playwright-core": "1.61.1",
    });

    expect(findServerlessBrowserRuntimeConsumer(root)).toBe("playwright-core");
    expect(copyInstalledBrowserRuntimePackages(serverDir, root)).toBe(3);
  });

  it("ships the lightweight runtime when an app declares Playwright directly", async () => {
    const { root, nodeModules, serverDir } = setupBrowserRuntimeStore({
      playwright: "1.63.0",
    });
    const playwrightDir = path.join(nodeModules, "playwright");
    fs.mkdirSync(playwrightDir, { recursive: true });
    fs.writeFileSync(
      path.join(playwrightDir, "package.json"),
      JSON.stringify({ name: "playwright", main: "index.js" }),
    );
    fs.writeFileSync(path.join(playwrightDir, "index.js"), "full runtime");

    expect(findServerlessBrowserRuntimeConsumer(root)).toBe("playwright");
    expect(copyInstalledBrowserRuntimePackages(serverDir, root)).toBe(3);
    expect(
      fs.existsSync(
        path.join(serverDir, "node_modules", "@sparticuz", "chromium-min"),
      ),
    ).toBe(true);
    expect(fs.existsSync(path.join(serverDir, "node_modules", "tar-fs"))).toBe(
      true,
    );
    expect(
      fs.existsSync(path.join(serverDir, "node_modules", "playwright-core")),
    ).toBe(true);
    expect(
      fs.existsSync(path.join(serverDir, "node_modules", "playwright")),
    ).toBe(false);

    const entrypoint = path.join(serverDir, "main.mjs");
    fs.writeFileSync(
      entrypoint,
      'export const { chromium } = await import("playwright-core");',
    );
    const runtime = await import(pathToFileURL(entrypoint).href);
    expect(typeof runtime.chromium.connectOverCDP).toBe("function");
  });
});

describe("copyInstalledExternalSsrPackages", () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const directory of dirs.splice(0)) {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });

  it("ships externally required SSR packages with the generated function manifest", () => {
    const root = fs.mkdtempSync(
      path.join(process.cwd(), ".tmp-external-ssr-test-"),
    );
    dirs.push(root);
    const nodeModules = path.join(root, "node_modules");
    const reactDir = path.join(nodeModules, "react");
    const looseEnvifyDir = path.join(nodeModules, "loose-envify");
    const undiciDir = path.join(nodeModules, "undici");
    const reactRouterDir = path.join(nodeModules, "react-router");
    const cookieEsDir = path.join(nodeModules, "cookie-es");
    const reactQueryDir = path.join(nodeModules, "@tanstack", "react-query");
    const queryCoreDir = path.join(nodeModules, "@tanstack", "query-core");
    const queryCodemodsDir = path.join(
      reactQueryDir,
      "build",
      "query-codemods",
    );
    const queryCodemodsBuildDir = path.join(reactQueryDir, "build", "codemods");
    const queryModernDir = path.join(reactQueryDir, "build", "modern");
    fs.mkdirSync(reactDir, { recursive: true });
    fs.mkdirSync(looseEnvifyDir, { recursive: true });
    fs.mkdirSync(undiciDir, { recursive: true });
    fs.mkdirSync(reactRouterDir, { recursive: true });
    fs.mkdirSync(cookieEsDir, { recursive: true });
    fs.mkdirSync(reactQueryDir, { recursive: true });
    fs.mkdirSync(queryCoreDir, { recursive: true });
    fs.mkdirSync(queryCodemodsDir, { recursive: true });
    fs.mkdirSync(queryCodemodsBuildDir, { recursive: true });
    fs.mkdirSync(queryModernDir, { recursive: true });
    fs.writeFileSync(
      path.join(reactDir, "package.json"),
      JSON.stringify({
        name: "react",
        version: "19.2.7",
        dependencies: { "loose-envify": "1.4.0" },
      }),
    );
    fs.writeFileSync(
      path.join(looseEnvifyDir, "package.json"),
      JSON.stringify({ name: "loose-envify", version: "1.4.0" }),
    );
    fs.writeFileSync(
      path.join(undiciDir, "package.json"),
      JSON.stringify({ name: "undici", version: "7.28.0" }),
    );
    fs.writeFileSync(
      path.join(reactRouterDir, "package.json"),
      JSON.stringify({
        name: "react-router",
        version: "8.1.0",
        dependencies: { "cookie-es": "3.1.1" },
      }),
    );
    fs.writeFileSync(
      path.join(cookieEsDir, "package.json"),
      JSON.stringify({ name: "cookie-es", version: "3.1.1" }),
    );
    fs.writeFileSync(
      path.join(reactQueryDir, "package.json"),
      JSON.stringify({
        name: "@tanstack/react-query",
        version: "5.101.2",
        dependencies: { "@tanstack/query-core": "5.101.2" },
      }),
    );
    fs.writeFileSync(
      path.join(queryCoreDir, "package.json"),
      JSON.stringify({ name: "@tanstack/query-core", version: "5.101.2" }),
    );
    fs.writeFileSync(
      path.join(queryCodemodsDir, "root.eslint.config.js"),
      'import "@vitest/runner";\n',
    );
    fs.writeFileSync(
      path.join(queryCodemodsBuildDir, "transform.cjs"),
      'require("@vitest/runner");\n',
    );
    fs.writeFileSync(path.join(queryModernDir, "index.js.map"), "source map");

    const serverDir = path.join(root, "server");
    fs.mkdirSync(serverDir, { recursive: true });
    fs.writeFileSync(
      path.join(serverDir, "package.json"),
      JSON.stringify({ name: "traced-node-modules", dependencies: {} }),
    );

    expect(copyInstalledExternalSsrPackages(serverDir, root)).toBe(0);
    expect(fs.existsSync(path.join(serverDir, "node_modules"))).toBe(false);
    fs.writeFileSync(
      path.join(serverDir, "chunk.mjs"),
      "throw Error(`Did you accidentally import `RouterProvider` from `react-router`?`);",
    );
    expect(copyInstalledExternalSsrPackages(serverDir, root)).toBe(0);
    expect(fs.existsSync(path.join(serverDir, "node_modules"))).toBe(false);
    fs.writeFileSync(
      path.join(serverDir, "chunk.mjs"),
      'const react = require(`react`);\nexport { Link } from "react-router";\nexport * from "@tanstack/react-query";\nawait import(`undici`);\nexport { react };',
    );

    expect(
      copyInstalledExternalSsrPackages(serverDir, root),
    ).toBeGreaterThanOrEqual(7);
    expect(
      fs.existsSync(
        path.join(serverDir, "node_modules", "react", "package.json"),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(serverDir, "node_modules", "loose-envify", "package.json"),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(serverDir, "node_modules", "undici", "package.json"),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(serverDir, "node_modules", "react-router", "package.json"),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(serverDir, "node_modules", "cookie-es", "package.json"),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(
          serverDir,
          "node_modules",
          "@tanstack",
          "react-query",
          "package.json",
        ),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(
          serverDir,
          "node_modules",
          "@tanstack",
          "react-query",
          "build",
          "query-codemods",
        ),
      ),
    ).toBe(false);
    expect(
      fs.existsSync(
        path.join(
          serverDir,
          "node_modules",
          "@tanstack",
          "react-query",
          "build",
          "codemods",
        ),
      ),
    ).toBe(false);
    expect(
      fs.existsSync(
        path.join(
          serverDir,
          "node_modules",
          "@tanstack",
          "react-query",
          "build",
          "modern",
          "index.js.map",
        ),
      ),
    ).toBe(false);
    expect(
      fs.existsSync(
        path.join(
          serverDir,
          "node_modules",
          "@tanstack",
          "query-core",
          "package.json",
        ),
      ),
    ).toBe(true);
    expect(
      JSON.parse(fs.readFileSync(path.join(serverDir, "package.json"), "utf8"))
        .dependencies,
    ).toEqual({
      react: "19.2.7",
      "react-router": "8.1.0",
      "@tanstack/react-query": "5.101.2",
      undici: "7.28.0",
    });
  });

  it("also ships react-router and react-query so the SSR provider and consumer share one instance", () => {
    const root = fs.mkdtempSync(
      path.join(process.cwd(), ".tmp-external-ssr-test-"),
    );
    dirs.push(root);
    const nodeModules = path.join(root, "node_modules");
    for (const [name, version] of [
      ["react-dom", "19.2.7"],
      ["react-router", "8.1.0"],
      ["@tanstack/react-query", "5.101.2"],
    ] as const) {
      const dir = path.join(nodeModules, ...name.split("/"));
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(
        path.join(dir, "package.json"),
        JSON.stringify({ name, version }),
      );
    }
    const reactDomCjsDir = path.join(nodeModules, "react-dom", "cjs");
    fs.mkdirSync(reactDomCjsDir, { recursive: true });
    fs.writeFileSync(
      path.join(nodeModules, "react-dom", "server.browser.js"),
      "module.exports = {};\n",
    );
    for (const fileName of [
      "react-dom-profiling.profiling.js",
      "react-dom-server-legacy.browser.production.js",
      "react-dom-server.browser.production.js",
      "react-dom-server.edge.production.js",
      "react-dom-server.node.production.js",
    ]) {
      fs.writeFileSync(
        path.join(reactDomCjsDir, fileName),
        "module.exports = {};\n",
      );
    }
    const reactQueryModernDir = path.join(
      nodeModules,
      "@tanstack",
      "react-query",
      "build",
      "modern",
    );
    fs.mkdirSync(reactQueryModernDir, { recursive: true });
    fs.writeFileSync(
      path.join(reactQueryModernDir, "index.cjs"),
      "module.exports = {};\n",
    );
    fs.writeFileSync(
      path.join(reactQueryModernDir, "index.d.cts"),
      "export {};\n",
    );
    fs.writeFileSync(
      path.join(reactQueryModernDir, "index.js"),
      "export {};\n",
    );
    const reactQueryLegacyDir = path.join(
      nodeModules,
      "@tanstack",
      "react-query",
      "build",
      "legacy",
    );
    fs.mkdirSync(reactQueryLegacyDir, { recursive: true });
    fs.writeFileSync(
      path.join(reactQueryLegacyDir, "index.cjs"),
      "module.exports = {};\n",
    );
    fs.mkdirSync(
      path.join(
        nodeModules,
        "@tanstack",
        "react-query",
        "build",
        "query-codemods",
      ),
      { recursive: true },
    );
    fs.writeFileSync(
      path.join(
        nodeModules,
        "@tanstack",
        "react-query",
        "build",
        "query-codemods",
        "root.eslint.config.js",
      ),
      'import "@vitest/runner";\n',
    );

    const serverDir = path.join(root, "server");
    fs.mkdirSync(serverDir, { recursive: true });
    fs.writeFileSync(
      path.join(serverDir, "package.json"),
      JSON.stringify({ name: "traced-node-modules", dependencies: {} }),
    );
    fs.writeFileSync(
      path.join(serverDir, "chunk.mjs"),
      [
        'import { useLocation } from "react-router";',
        'import "react-dom/server";',
        'import { useQuery } from "@tanstack/react-query";',
        "export { useLocation, useQuery };",
      ].join("\n"),
    );

    expect(copyInstalledExternalSsrPackages(serverDir, root)).toBe(3);
    expect(
      fs.existsSync(
        path.join(
          serverDir,
          "node_modules",
          "react-dom",
          "cjs",
          "react-dom-server.node.production.js",
        ),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(
          serverDir,
          "node_modules",
          "react-dom",
          "cjs",
          "react-dom-server-legacy.browser.production.js",
        ),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(serverDir, "node_modules", "react-dom", "server.browser.js"),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(
          serverDir,
          "node_modules",
          "react-dom",
          "cjs",
          "react-dom-server.browser.production.js",
        ),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(
          serverDir,
          "node_modules",
          "react-dom",
          "cjs",
          "react-dom-server.edge.production.js",
        ),
      ),
    ).toBe(false);
    expect(
      fs.existsSync(
        path.join(
          serverDir,
          "node_modules",
          "@tanstack",
          "react-query",
          "build",
          "legacy",
          "index.cjs",
        ),
      ),
    ).toBe(false);
    expect(
      fs.existsSync(
        path.join(
          serverDir,
          "node_modules",
          "react-dom",
          "cjs",
          "react-dom-profiling.profiling.js",
        ),
      ),
    ).toBe(false);
    expect(
      fs.existsSync(
        path.join(serverDir, "node_modules", "react-router", "package.json"),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(
          serverDir,
          "node_modules",
          "@tanstack",
          "react-query",
          "package.json",
        ),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(
          serverDir,
          "node_modules",
          "@tanstack",
          "react-query",
          "build",
          "query-codemods",
        ),
      ),
    ).toBe(false);
    expect(
      fs.existsSync(
        path.join(
          serverDir,
          "node_modules",
          "@tanstack",
          "react-query",
          "build",
          "modern",
          "index.cjs",
        ),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(
          serverDir,
          "node_modules",
          "@tanstack",
          "react-query",
          "build",
          "modern",
          "index.js",
        ),
      ),
    ).toBe(true);
  });
});

describe("Node output runtime dependencies", () => {
  it.each(["node", "node-server", "koyeb", "render_com"])(
    "runs an opaque undici import from isolated %s output",
    (preset) => {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), "node-runtime-test-"));
      try {
        const project = path.join(root, "project");
        const undici = path.join(project, "node_modules", "undici");
        const output = path.join(root, "output");
        fs.mkdirSync(undici, { recursive: true });
        fs.mkdirSync(output, { recursive: true });
        fs.writeFileSync(
          path.join(undici, "package.json"),
          JSON.stringify({
            name: "undici",
            version: "1.0.0",
            main: "index.js",
          }),
        );
        fs.writeFileSync(
          path.join(undici, "index.js"),
          'module.exports = "available";',
        );
        const entry = path.join(output, "entry.mjs");
        fs.writeFileSync(
          entry,
          'const specifier = "undici"; const module = await import(specifier); console.log(module.default);',
        );

        copyPresetRuntimePackages(preset, output, project, () => undici);
        expect(
          execFileSync(process.execPath, [entry], { encoding: "utf8" }).trim(),
        ).toBe("available");
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    },
  );
});

describe("pruneServerlessFunctionDeadWeight", () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const directory of dirs.splice(0)) {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });

  function writePackage(dir: string, bytes = 16) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.node"), "x".repeat(bytes));
  }

  function setupFunctionDir(): string {
    const root = fs.mkdtempSync(path.join(process.cwd(), ".tmp-prune-test-"));
    dirs.push(root);
    const functionDir = path.join(root, "server");
    const nodeModules = path.join(functionDir, "node_modules");
    for (const name of [
      "darwin-arm64",
      "darwin-x64",
      "win32-x64-msvc",
      "linux-arm-gnueabihf",
      "linux-arm-musleabihf",
      "linux-x64-gnu",
      "linux-arm64-musl",
    ]) {
      writePackage(path.join(nodeModules, "@resvg", `resvg-js-${name}`));
    }
    for (const name of ["sharp-linux-x64", "sharp-darwin-arm64"]) {
      writePackage(path.join(nodeModules, "@img", name));
    }
    writePackage(path.join(nodeModules, "tar-fs"));
    fs.mkdirSync(path.join(functionDir, "data"), { recursive: true });
    return functionDir;
  }

  it("drops prebuilds a serverless function cannot execute and the local dev database", () => {
    const functionDir = setupFunctionDir();
    expect(pruneServerlessFunctionDeadWeight(functionDir)).toBeGreaterThan(0);

    expect(
      fs.readdirSync(path.join(functionDir, "node_modules", "@resvg")).sort(),
    ).toEqual(["resvg-js-linux-arm64-musl", "resvg-js-linux-x64-gnu"]);
    expect(
      fs.existsSync(path.join(functionDir, "node_modules", "tar-fs")),
    ).toBe(true);
  });

  it("leaves packages whose prebuilds it cannot classify alone", () => {
    const functionDir = setupFunctionDir();

    pruneServerlessFunctionDeadWeight(functionDir);

    expect(
      fs.readdirSync(path.join(functionDir, "node_modules", "@img")).sort(),
    ).toEqual(["sharp-darwin-arm64", "sharp-linux-x64"]);
  });
});

describe("sanitizeServerlessFunctionPackageManifest", () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const d of dirs.splice(0)) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  });

  function setupFunctionDir() {
    const root = fs.mkdtempSync(
      path.join(process.cwd(), ".tmp-function-manifest-"),
    );
    dirs.push(root);
    const functionDir = path.join(root, "server");
    fs.mkdirSync(path.join(functionDir, "node_modules"), { recursive: true });
    fs.writeFileSync(
      path.join(functionDir, "package.json"),
      JSON.stringify(
        {
          name: "traced-node-modules",
          type: "module",
          dependencies: {
            electron: "41.9.0",
            "node-pty": "1.1.0",
            "playwright-core": "1.61.1",
          },
          optionalDependencies: {
            fsevents: "2.3.2",
          },
        },
        null,
        2,
      ),
    );

    for (const packageName of ["electron", "node-pty", "playwright-core"]) {
      fs.mkdirSync(path.join(functionDir, "node_modules", packageName), {
        recursive: true,
      });
      fs.writeFileSync(
        path.join(functionDir, "node_modules", packageName, "package.json"),
        "{}",
      );
    }

    return functionDir;
  }

  it("removes desktop-only packages but keeps serverless runtime packages", () => {
    const functionDir = setupFunctionDir();

    sanitizeServerlessFunctionPackageManifest(functionDir);

    const packageJson = JSON.parse(
      fs.readFileSync(path.join(functionDir, "package.json"), "utf8"),
    );
    expect(packageJson.dependencies).toEqual({
      "playwright-core": "1.61.1",
    });
    expect(packageJson.optionalDependencies).toBeUndefined();
    expect(
      fs.existsSync(path.join(functionDir, "node_modules", "electron")),
    ).toBe(false);
    expect(
      fs.existsSync(path.join(functionDir, "node_modules", "node-pty")),
    ).toBe(false);
    expect(
      fs.existsSync(path.join(functionDir, "node_modules", "playwright-core")),
    ).toBe(true);
  });

  it.each([
    'import value from "imported"; console.log(value);',
    'import value from "./node_modules/imported/index.js"; console.log(value);',
    'const value = require("imported/subpath"); console.log(value);',
    'const value = require("./node_modules/imported"); console.log(value);',
  ])(
    "prunes browser-installer dependencies while retaining runtime reference %s",
    (entry) => {
      const functionDir = setupFunctionDir();
      const manifests: Record<string, Record<string, string>> = {
        "@puppeteer/browsers": {
          "installer-cli": "1",
          shared: "1",
          imported: "1",
          peer: "1",
          "missing-installer-child": "1",
        },
        "installer-cli": { "installer-parser": "1" },
        "installer-parser": {},
        shared: {},
        imported: {},
        runtime: { shared: "1" },
        peer: {},
      };
      for (const [name, dependencies] of Object.entries(manifests)) {
        const directory = path.join(functionDir, "node_modules", name);
        fs.mkdirSync(directory, { recursive: true });
        fs.writeFileSync(
          path.join(directory, "package.json"),
          JSON.stringify({
            name,
            dependencies,
            ...(name === "runtime" ? { peerDependencies: { peer: "1" } } : {}),
          }),
        );
        fs.writeFileSync(
          path.join(directory, "index.js"),
          "export default {};",
        );
      }
      fs.writeFileSync(
        path.join(functionDir, "package.json"),
        JSON.stringify({
          dependencies: Object.fromEntries(
            Object.keys(manifests).map((name) => [name, "1"]),
          ),
        }),
      );
      fs.writeFileSync(path.join(functionDir, "server.mjs"), entry);
      sanitizeServerlessFunctionPackageManifest(functionDir);
      const manifest = JSON.parse(
        fs.readFileSync(path.join(functionDir, "package.json"), "utf8"),
      );
      expect(Object.keys(manifest.dependencies).sort()).toEqual([
        "imported",
        "peer",
        "runtime",
        "shared",
      ]);
      for (const name of [
        "@puppeteer/browsers",
        "installer-cli",
        "installer-parser",
      ]) {
        expect(
          fs.existsSync(path.join(functionDir, "node_modules", name)),
        ).toBe(false);
      }
      for (const name of ["imported", "peer", "runtime", "shared"]) {
        expect(
          fs.existsSync(path.join(functionDir, "node_modules", name)),
        ).toBe(true);
      }
    },
  );

  it("does not keep installer dependencies referenced only by denied puppeteer", () => {
    const functionDir = setupFunctionDir();
    const nodeModulesDir = path.join(functionDir, "node_modules");
    const manifests: Record<string, Record<string, string>> = {
      "@puppeteer/browsers": { "installer-cli": "1" },
      "installer-cli": { "installer-parser": "1" },
      "installer-parser": {},
      puppeteer: { "@puppeteer/browsers": "1" },
      runtime: {},
    };
    for (const [name, dependencies] of Object.entries(manifests)) {
      const packageDir = path.join(nodeModulesDir, ...name.split("/"));
      fs.mkdirSync(packageDir, { recursive: true });
      fs.writeFileSync(
        path.join(packageDir, "package.json"),
        JSON.stringify({
          name,
          dependencies,
          ...(name === "runtime"
            ? { peerDependencies: { puppeteer: "1" } }
            : {}),
        }),
      );
      fs.writeFileSync(
        path.join(packageDir, "index.js"),
        name === "runtime" ? 'require("puppeteer");' : "export default {};",
      );
    }
    fs.writeFileSync(
      path.join(functionDir, "package.json"),
      JSON.stringify({
        dependencies: Object.fromEntries(
          Object.keys(manifests).map((name) => [name, "1"]),
        ),
      }),
    );

    sanitizeServerlessFunctionPackageManifest(functionDir);

    const manifest = JSON.parse(
      fs.readFileSync(path.join(functionDir, "package.json"), "utf8"),
    );
    expect(manifest.dependencies).toEqual({ runtime: "1" });
    for (const name of Object.keys(manifests).filter(
      (name) => name !== "runtime",
    )) {
      expect(fs.existsSync(path.join(nodeModulesDir, ...name.split("/")))).toBe(
        false,
      );
    }
  });

  it("retains installer dependencies needed by a nested runtime package version", () => {
    const functionDir = setupFunctionDir();
    const nodeModulesDir = path.join(functionDir, "node_modules");
    const writePackage = (
      packageDir: string,
      name: string,
      version: string,
      dependencies: Record<string, string> = {},
    ) => {
      fs.mkdirSync(packageDir, { recursive: true });
      fs.writeFileSync(
        path.join(packageDir, "package.json"),
        JSON.stringify({ name, version, dependencies }),
      );
    };

    writePackage(
      path.join(nodeModulesDir, "@puppeteer", "browsers"),
      "@puppeteer/browsers",
      "1.0.0",
      { "versioned-helper": "1", "installer-child": "1" },
    );
    writePackage(
      path.join(nodeModulesDir, "versioned-helper"),
      "versioned-helper",
      "1.0.0",
      { "installer-only-child": "1" },
    );
    writePackage(
      path.join(nodeModulesDir, "installer-child"),
      "installer-child",
      "1.0.0",
    );
    writePackage(
      path.join(nodeModulesDir, "installer-only-child"),
      "installer-only-child",
      "1.0.0",
    );
    writePackage(path.join(nodeModulesDir, "runtime"), "runtime", "1.0.0", {
      "versioned-helper": "2",
    });
    writePackage(
      path.join(nodeModulesDir, "runtime", "node_modules", "versioned-helper"),
      "versioned-helper",
      "2.0.0",
      { "installer-child": "1" },
    );
    fs.writeFileSync(
      path.join(functionDir, "package.json"),
      JSON.stringify({
        dependencies: {
          "@puppeteer/browsers": "1",
          "versioned-helper": "1",
          "installer-child": "1",
          "installer-only-child": "1",
          runtime: "1",
        },
      }),
    );
    sanitizeServerlessFunctionPackageManifest(functionDir);

    const manifest = JSON.parse(
      fs.readFileSync(path.join(functionDir, "package.json"), "utf8"),
    );
    expect(Object.keys(manifest.dependencies).sort()).toEqual([
      "installer-child",
      "runtime",
      "versioned-helper",
    ]);
    expect(fs.existsSync(path.join(nodeModulesDir, "installer-child"))).toBe(
      true,
    );
    expect(
      fs.existsSync(path.join(nodeModulesDir, "installer-only-child")),
    ).toBe(false);
    expect(
      fs.existsSync(
        path.join(
          nodeModulesDir,
          "runtime",
          "node_modules",
          "versioned-helper",
        ),
      ),
    ).toBe(true);
  });

  it("retains a browser installer explicitly imported by server code", () => {
    const functionDir = setupFunctionDir();
    for (const [name, dependencies] of Object.entries({
      "@puppeteer/browsers": { "installer-cli": "1" },
      "installer-cli": {},
    })) {
      const directory = path.join(functionDir, "node_modules", name);
      fs.mkdirSync(directory, { recursive: true });
      fs.writeFileSync(
        path.join(directory, "package.json"),
        JSON.stringify({ name, dependencies }),
      );
    }
    const dependencies = { "@puppeteer/browsers": "1", "installer-cli": "1" };
    fs.writeFileSync(
      path.join(functionDir, "package.json"),
      JSON.stringify({ dependencies }),
    );
    fs.writeFileSync(
      path.join(functionDir, "server.mjs"),
      'import { install } from "@puppeteer/browsers"; console.log(install);',
    );
    sanitizeServerlessFunctionPackageManifest(functionDir);
    expect(
      JSON.parse(
        fs.readFileSync(path.join(functionDir, "package.json"), "utf8"),
      ).dependencies,
    ).toEqual(dependencies);
    for (const name of Object.keys(dependencies))
      expect(fs.existsSync(path.join(functionDir, "node_modules", name))).toBe(
        true,
      );
  });

  it("retains candidate references from retained package code and its nested helpers", () => {
    const functionDir = setupFunctionDir();
    const nodeModulesDir = path.join(functionDir, "node_modules");
    const packageDependencies = {
      "@puppeteer/browsers": {
        "installer-cli": "1",
        "installer-parser": "1",
        "nested-installer-child": "1",
        "unused-installer-child": "1",
      },
      "installer-cli": {},
      "installer-parser": {},
      "nested-installer-child": {},
      "unused-installer-child": {},
      runtime: {},
    };

    for (const [name, dependencies] of Object.entries(packageDependencies)) {
      const packageDir = path.join(nodeModulesDir, ...name.split("/"));
      fs.mkdirSync(packageDir, { recursive: true });
      fs.writeFileSync(
        path.join(packageDir, "package.json"),
        JSON.stringify({ name, dependencies }),
      );
      fs.writeFileSync(
        path.join(packageDir, "index.js"),
        name === "runtime"
          ? 'require("installer-cli"); require("./node_modules/unvisited-package");'
          : name === "installer-cli"
            ? 'require("installer-parser");'
            : "export default {};",
      );
    }
    const nestedUnvisitedPackage = path.join(
      nodeModulesDir,
      "runtime",
      "node_modules",
      "unvisited-package",
    );
    fs.mkdirSync(nestedUnvisitedPackage, { recursive: true });
    fs.writeFileSync(
      path.join(nestedUnvisitedPackage, "index.js"),
      'require("nested-installer-child");',
    );
    fs.writeFileSync(
      path.join(functionDir, "package.json"),
      JSON.stringify({
        dependencies: Object.fromEntries(
          Object.keys(packageDependencies).map((name) => [name, "1"]),
        ),
      }),
    );

    sanitizeServerlessFunctionPackageManifest(functionDir);

    const manifest = JSON.parse(
      fs.readFileSync(path.join(functionDir, "package.json"), "utf8"),
    );
    expect(Object.keys(manifest.dependencies).sort()).toEqual([
      "installer-cli",
      "installer-parser",
      "nested-installer-child",
      "runtime",
    ]);
    for (const name of [
      "installer-cli",
      "installer-parser",
      "nested-installer-child",
      "runtime",
    ]) {
      expect(fs.existsSync(path.join(nodeModulesDir, name))).toBe(true);
    }
    for (const name of ["@puppeteer/browsers", "unused-installer-child"]) {
      expect(fs.existsSync(path.join(nodeModulesDir, ...name.split("/")))).toBe(
        false,
      );
    }
  });

  it("resolves candidate references from each nested source directory", () => {
    const functionDir = setupFunctionDir();
    const nodeModulesDir = path.join(functionDir, "node_modules");
    const writePackage = (
      packageDir: string,
      name: string,
      version: string,
      dependencies: Record<string, string> = {},
    ) => {
      fs.mkdirSync(packageDir, { recursive: true });
      fs.writeFileSync(
        path.join(packageDir, "package.json"),
        JSON.stringify({ name, version, dependencies }),
      );
    };

    writePackage(
      path.join(nodeModulesDir, "@puppeteer", "browsers"),
      "@puppeteer/browsers",
      "1.0.0",
      { "candidate-x": "1", "candidate-y": "1" },
    );
    writePackage(
      path.join(nodeModulesDir, "candidate-x"),
      "candidate-x",
      "1.0.0",
    );
    writePackage(
      path.join(nodeModulesDir, "candidate-y"),
      "candidate-y",
      "1.0.0",
    );
    writePackage(path.join(nodeModulesDir, "runtime"), "runtime", "1.0.0");

    const nestedSourceDir = path.join(nodeModulesDir, "runtime", "nestedU");
    fs.mkdirSync(nestedSourceDir, { recursive: true });
    fs.writeFileSync(
      path.join(nestedSourceDir, "index.js"),
      'require("candidate-x");',
    );
    writePackage(
      path.join(nestedSourceDir, "node_modules", "candidate-x"),
      "candidate-x",
      "2.0.0",
      { "candidate-y": "1" },
    );
    fs.writeFileSync(
      path.join(functionDir, "package.json"),
      JSON.stringify({
        dependencies: {
          "@puppeteer/browsers": "1",
          "candidate-x": "1",
          "candidate-y": "1",
          runtime: "1",
        },
      }),
    );

    sanitizeServerlessFunctionPackageManifest(functionDir);

    const manifest = JSON.parse(
      fs.readFileSync(path.join(functionDir, "package.json"), "utf8"),
    );
    expect(Object.keys(manifest.dependencies).sort()).toEqual([
      "candidate-x",
      "candidate-y",
      "runtime",
    ]);
    expect(fs.existsSync(path.join(nodeModulesDir, "candidate-y"))).toBe(true);
    expect(
      fs.existsSync(path.join(nestedSourceDir, "node_modules", "candidate-x")),
    ).toBe(true);
    expect(
      fs.existsSync(path.join(nodeModulesDir, "@puppeteer", "browsers")),
    ).toBe(false);
  });

  it("follows literal relative candidate paths instead of nearer package versions", () => {
    const functionDir = setupFunctionDir();
    const nodeModulesDir = path.join(functionDir, "node_modules");
    const writePackage = (
      packageDir: string,
      name: string,
      dependencies: Record<string, string> = {},
    ) => {
      fs.mkdirSync(packageDir, { recursive: true });
      fs.writeFileSync(
        path.join(packageDir, "package.json"),
        JSON.stringify({ name, dependencies }),
      );
    };

    writePackage(
      path.join(nodeModulesDir, "@puppeteer", "browsers"),
      "@puppeteer/browsers",
      { "candidate-x": "1", "candidate-y": "1" },
    );
    writePackage(path.join(nodeModulesDir, "candidate-x"), "candidate-x", {
      "candidate-y": "1",
    });
    writePackage(path.join(nodeModulesDir, "candidate-y"), "candidate-y");
    const runtimeDir = path.join(nodeModulesDir, "runtime");
    writePackage(runtimeDir, "runtime");
    fs.writeFileSync(
      path.join(runtimeDir, "index.js"),
      'require("../candidate-x");',
    );
    writePackage(
      path.join(runtimeDir, "node_modules", "candidate-x"),
      "candidate-x",
    );
    fs.writeFileSync(
      path.join(functionDir, "package.json"),
      JSON.stringify({
        dependencies: {
          "@puppeteer/browsers": "1",
          "candidate-x": "1",
          "candidate-y": "1",
          runtime: "1",
        },
      }),
    );

    sanitizeServerlessFunctionPackageManifest(functionDir);

    const manifest = JSON.parse(
      fs.readFileSync(path.join(functionDir, "package.json"), "utf8"),
    );
    expect(Object.keys(manifest.dependencies).sort()).toEqual([
      "candidate-x",
      "candidate-y",
      "runtime",
    ]);
    expect(fs.existsSync(path.join(nodeModulesDir, "candidate-y"))).toBe(true);
    expect(
      fs.existsSync(path.join(runtimeDir, "node_modules", "candidate-x")),
    ).toBe(true);
    expect(
      fs.existsSync(path.join(nodeModulesDir, "@puppeteer", "browsers")),
    ).toBe(false);
  });

  it("recognizes require.resolve and compact ESM reexports", () => {
    const functionDir = setupFunctionDir();
    const nodeModulesDir = path.join(functionDir, "node_modules");
    const manifests = {
      "@puppeteer/browsers": {
        "installer-cli": "1",
        "installer-meta": "1",
        "installer-parser": "1",
        "unused-installer-child": "1",
      },
      "installer-cli": {},
      "installer-meta": {},
      "installer-parser": {},
      "unused-installer-child": {},
    };
    for (const [name, dependencies] of Object.entries(manifests)) {
      const packageDir = path.join(nodeModulesDir, ...name.split("/"));
      fs.mkdirSync(packageDir, { recursive: true });
      fs.writeFileSync(
        path.join(packageDir, "package.json"),
        JSON.stringify({ name, dependencies }),
      );
    }
    fs.writeFileSync(
      path.join(functionDir, "package.json"),
      JSON.stringify({
        dependencies: Object.fromEntries(
          Object.keys(manifests).map((name) => [name, "1"]),
        ),
      }),
    );
    fs.writeFileSync(
      path.join(functionDir, "server.mjs"),
      'const cli = require.resolve("installer-cli"); import.meta.resolve("installer-meta"); export{parse}from"installer-parser";',
    );

    sanitizeServerlessFunctionPackageManifest(functionDir);

    const manifest = JSON.parse(
      fs.readFileSync(path.join(functionDir, "package.json"), "utf8"),
    );
    expect(manifest.dependencies).toEqual({
      "installer-cli": "1",
      "installer-meta": "1",
      "installer-parser": "1",
    });
    expect(
      fs.existsSync(path.join(nodeModulesDir, "unused-installer-child")),
    ).toBe(false);
  });

  it("retains external package-import target closures across conditions and arrays", () => {
    const functionDir = setupFunctionDir();
    const nodeModulesDir = path.join(functionDir, "node_modules");
    const candidateNames = [
      "installer-direct",
      "installer-array",
      "installer-nested",
      "installer-runtime",
      "unused-installer-child",
    ];
    const browserDir = path.join(nodeModulesDir, "@puppeteer", "browsers");
    fs.mkdirSync(browserDir, { recursive: true });
    fs.writeFileSync(
      path.join(browserDir, "package.json"),
      JSON.stringify({
        name: "@puppeteer/browsers",
        dependencies: Object.fromEntries(
          candidateNames.map((name) => [name, "1"]),
        ),
      }),
    );
    const writePackage = (
      packageDir: string,
      name: string,
      options: { source?: string; imports?: Record<string, unknown> } = {},
    ) => {
      fs.mkdirSync(packageDir, { recursive: true });
      fs.writeFileSync(
        path.join(packageDir, "package.json"),
        JSON.stringify({
          name,
          ...(options.imports ? { imports: options.imports } : {}),
        }),
      );
      fs.writeFileSync(
        path.join(packageDir, "index.js"),
        options.source ?? "export default {};",
      );
    };
    for (const name of candidateNames) {
      writePackage(path.join(nodeModulesDir, name), name);
    }
    writePackage(path.join(nodeModulesDir, "root-bridge"), "root-bridge", {
      source: 'require("installer-nested");',
    });
    const runtimeDir = path.join(nodeModulesDir, "runtime");
    writePackage(runtimeDir, "runtime", {
      source: 'require("#runtime/feature.js");',
      imports: {
        "#runtime/*": {
          node: ["runtime-bridge/*", { default: "./internal/*.js" }, null],
          default: [
            "node:fs",
            "node:*",
            "https://*.example.test/runtime.js",
            "missing-bridge/*",
          ],
        },
      },
    });
    writePackage(
      path.join(runtimeDir, "node_modules", "runtime-bridge"),
      "runtime-bridge",
      { source: 'require("installer-runtime");' },
    );
    writePackage(
      path.join(runtimeDir, "node_modules", "installer-runtime"),
      "installer-runtime",
    );
    fs.writeFileSync(
      path.join(functionDir, "package.json"),
      JSON.stringify({
        imports: {
          "#entry/*": {
            node: [
              "installer-direct/*",
              { "node-addons": "./node_modules/installer-array/index.js" },
            ],
            default: ["root-bridge/*", "./local/*.js", "node:fs", null],
          },
        },
        dependencies: Object.fromEntries(
          ["@puppeteer/browsers", "runtime", ...candidateNames].map((name) => [
            name,
            "1",
          ]),
        ),
      }),
    );
    fs.writeFileSync(
      path.join(functionDir, "server.mjs"),
      'import "#entry/feature.js";',
    );

    sanitizeServerlessFunctionPackageManifest(functionDir);

    const manifest = JSON.parse(
      fs.readFileSync(path.join(functionDir, "package.json"), "utf8"),
    );
    expect(Object.keys(manifest.dependencies).sort()).toEqual(
      [
        "installer-array",
        "installer-direct",
        "installer-nested",
        "installer-runtime",
        "runtime",
      ].sort(),
    );
    for (const name of [
      "installer-array",
      "installer-direct",
      "installer-nested",
      "installer-runtime",
    ]) {
      expect(fs.existsSync(path.join(nodeModulesDir, name))).toBe(true);
    }
    expect(
      fs.existsSync(path.join(nodeModulesDir, "unused-installer-child")),
    ).toBe(false);
    expect(fs.existsSync(browserDir)).toBe(false);
  });

  it("retains all candidates for an import-map package-name wildcard", () => {
    const functionDir = setupFunctionDir();
    const nodeModulesDir = path.join(functionDir, "node_modules");
    const candidateNames = [
      "installer-alpha",
      "installer-beta",
      "unused-installer-child",
    ];
    const browserDir = path.join(nodeModulesDir, "@puppeteer", "browsers");
    fs.mkdirSync(browserDir, { recursive: true });
    fs.writeFileSync(
      path.join(browserDir, "package.json"),
      JSON.stringify({
        name: "@puppeteer/browsers",
        dependencies: Object.fromEntries(
          candidateNames.map((name) => [name, "1"]),
        ),
      }),
    );
    for (const name of candidateNames) {
      const packageDir = path.join(nodeModulesDir, name);
      fs.mkdirSync(packageDir, { recursive: true });
      fs.writeFileSync(
        path.join(packageDir, "package.json"),
        JSON.stringify({ name }),
      );
      fs.writeFileSync(path.join(packageDir, "index.js"), "export {};\n");
    }
    fs.writeFileSync(
      path.join(functionDir, "package.json"),
      JSON.stringify({
        imports: { "#installer/*": ["*/feature.js", null] },
        dependencies: Object.fromEntries(
          ["@puppeteer/browsers", ...candidateNames].map((name) => [name, "1"]),
        ),
      }),
    );
    fs.writeFileSync(
      path.join(functionDir, "server.mjs"),
      'import "#installer/feature.js";',
    );

    sanitizeServerlessFunctionPackageManifest(functionDir);

    const manifest = JSON.parse(
      fs.readFileSync(path.join(functionDir, "package.json"), "utf8"),
    );
    expect(Object.keys(manifest.dependencies).sort()).toEqual(
      ["@puppeteer/browsers", ...candidateNames].sort(),
    );
    expect(fs.existsSync(browserDir)).toBe(true);
  });

  it("follows resolvable undeclared bare imports from emitted and retained code", () => {
    const functionDir = setupFunctionDir();
    const nodeModulesDir = path.join(functionDir, "node_modules");
    const candidateNames = [
      "installer-emitted",
      "installer-retained",
      "installer-nested",
      "installer-top-level",
      "installer-outside",
      "unused-installer-child",
    ];
    const browserDir = path.join(nodeModulesDir, "@puppeteer", "browsers");
    fs.mkdirSync(browserDir, { recursive: true });
    fs.writeFileSync(
      path.join(browserDir, "package.json"),
      JSON.stringify({
        name: "@puppeteer/browsers",
        dependencies: Object.fromEntries(
          candidateNames.map((name) => [name, "1"]),
        ),
      }),
    );
    const writePackage = (packageDir: string, name: string, source: string) => {
      fs.mkdirSync(packageDir, { recursive: true });
      fs.writeFileSync(
        path.join(packageDir, "package.json"),
        JSON.stringify({ name }),
      );
      fs.writeFileSync(path.join(packageDir, "index.js"), source);
    };
    for (const name of candidateNames) {
      writePackage(path.join(nodeModulesDir, name), name, "export default {};");
    }
    writePackage(
      path.join(nodeModulesDir, "emitted-bridge"),
      "emitted-bridge",
      'require("installer-emitted");',
    );
    writePackage(
      path.join(nodeModulesDir, "retained-bridge"),
      "retained-bridge",
      'require("installer-retained");',
    );
    writePackage(
      path.join(nodeModulesDir, "versioned-bridge"),
      "versioned-bridge",
      'require("installer-top-level");',
    );
    const runtimeDir = path.join(nodeModulesDir, "runtime");
    writePackage(runtimeDir, "runtime", 'require("retained-bridge");');
    const nestedSourceDir = path.join(runtimeDir, "nested");
    fs.mkdirSync(nestedSourceDir, { recursive: true });
    fs.writeFileSync(
      path.join(nestedSourceDir, "index.js"),
      'require("versioned-bridge");',
    );
    writePackage(
      path.join(nestedSourceDir, "node_modules", "versioned-bridge"),
      "versioned-bridge",
      'require("installer-nested");',
    );
    const outsideBridgeDir = path.join(
      path.dirname(functionDir),
      "outside-bridge",
    );
    writePackage(
      outsideBridgeDir,
      "outside-bridge",
      'require("installer-outside");',
    );
    fs.symlinkSync(
      outsideBridgeDir,
      path.join(nodeModulesDir, "outside-bridge"),
      "dir",
    );
    fs.writeFileSync(
      path.join(functionDir, "package.json"),
      JSON.stringify({
        dependencies: Object.fromEntries(
          ["@puppeteer/browsers", "runtime", ...candidateNames].map((name) => [
            name,
            "1",
          ]),
        ),
      }),
    );
    fs.writeFileSync(
      path.join(functionDir, "server.mjs"),
      'import "emitted-bridge"; import "outside-bridge";',
    );

    sanitizeServerlessFunctionPackageManifest(functionDir);

    const manifest = JSON.parse(
      fs.readFileSync(path.join(functionDir, "package.json"), "utf8"),
    );
    expect(Object.keys(manifest.dependencies).sort()).toEqual(
      [
        "installer-emitted",
        "installer-nested",
        "installer-retained",
        "runtime",
      ].sort(),
    );
    for (const name of [
      "installer-emitted",
      "installer-nested",
      "installer-retained",
    ]) {
      expect(fs.existsSync(path.join(nodeModulesDir, name))).toBe(true);
    }
    for (const name of [
      "installer-top-level",
      "installer-outside",
      "unused-installer-child",
    ]) {
      expect(fs.existsSync(path.join(nodeModulesDir, name))).toBe(false);
    }
  });

  it("follows in-bounds directory symlinks in retained package code", () => {
    const functionDir = setupFunctionDir();
    const nodeModulesDir = path.join(functionDir, "node_modules");
    const browserDir = path.join(nodeModulesDir, "@puppeteer", "browsers");
    fs.mkdirSync(browserDir, { recursive: true });
    fs.writeFileSync(
      path.join(browserDir, "package.json"),
      JSON.stringify({
        name: "@puppeteer/browsers",
        dependencies: {
          "installer-retained": "1",
          "unused-installer-child": "1",
        },
      }),
    );
    for (const name of ["installer-retained", "unused-installer-child"]) {
      const packageDir = path.join(nodeModulesDir, name);
      fs.mkdirSync(packageDir, { recursive: true });
      fs.writeFileSync(
        path.join(packageDir, "package.json"),
        JSON.stringify({ name }),
      );
    }
    const runtimeDir = path.join(nodeModulesDir, "runtime");
    const helperDir = path.join(runtimeDir, "helpers");
    fs.mkdirSync(helperDir, { recursive: true });
    fs.writeFileSync(
      path.join(runtimeDir, "package.json"),
      JSON.stringify({ name: "runtime" }),
    );
    fs.writeFileSync(path.join(runtimeDir, "index.js"), "export default {};");
    fs.writeFileSync(
      path.join(helperDir, "reference.js"),
      'require("installer-retained");',
    );
    fs.symlinkSync("helpers", path.join(runtimeDir, "linked-helpers"), "dir");
    fs.writeFileSync(
      path.join(functionDir, "package.json"),
      JSON.stringify({
        dependencies: {
          "@puppeteer/browsers": "1",
          "installer-retained": "1",
          "unused-installer-child": "1",
          runtime: "1",
        },
      }),
    );

    sanitizeServerlessFunctionPackageManifest(functionDir);

    const manifest = JSON.parse(
      fs.readFileSync(path.join(functionDir, "package.json"), "utf8"),
    );
    expect(manifest.dependencies).toEqual({
      "installer-retained": "1",
      runtime: "1",
    });
    expect(fs.existsSync(path.join(nodeModulesDir, "installer-retained"))).toBe(
      true,
    );
    expect(
      fs.existsSync(path.join(nodeModulesDir, "unused-installer-child")),
    ).toBe(false);
  });

  it("follows only in-bounds emitted directory symlinks and stops cycles", () => {
    const functionDir = setupFunctionDir();
    const nodeModulesDir = path.join(functionDir, "node_modules");
    const candidateNames = [
      "installer-emitted",
      "installer-outside",
      "unused-installer-child",
    ];
    const browserDir = path.join(nodeModulesDir, "@puppeteer", "browsers");
    fs.mkdirSync(browserDir, { recursive: true });
    fs.writeFileSync(
      path.join(browserDir, "package.json"),
      JSON.stringify({
        name: "@puppeteer/browsers",
        dependencies: Object.fromEntries(
          candidateNames.map((name) => [name, "1"]),
        ),
      }),
    );
    for (const name of candidateNames) {
      const packageDir = path.join(nodeModulesDir, name);
      fs.mkdirSync(packageDir, { recursive: true });
      fs.writeFileSync(
        path.join(packageDir, "package.json"),
        JSON.stringify({ name }),
      );
    }
    const routesDir = path.join(functionDir, "routes");
    const emittedDir = path.join(routesDir, "actual");
    fs.mkdirSync(emittedDir, { recursive: true });
    fs.writeFileSync(
      path.join(emittedDir, "route.js"),
      'require("installer-emitted");',
    );
    fs.symlinkSync("actual", path.join(routesDir, "linked"), "dir");
    fs.symlinkSync(routesDir, path.join(emittedDir, "cycle"), "dir");

    const outsideDir = path.join(path.dirname(functionDir), "outside-code");
    fs.mkdirSync(outsideDir, { recursive: true });
    fs.writeFileSync(
      path.join(outsideDir, "route.js"),
      'require("installer-outside");',
    );
    fs.symlinkSync(outsideDir, path.join(routesDir, "outside"), "dir");
    fs.writeFileSync(
      path.join(functionDir, "package.json"),
      JSON.stringify({
        dependencies: Object.fromEntries(
          ["@puppeteer/browsers", ...candidateNames].map((name) => [name, "1"]),
        ),
      }),
    );

    expect(() =>
      sanitizeServerlessFunctionPackageManifest(functionDir),
    ).not.toThrow();

    const manifest = JSON.parse(
      fs.readFileSync(path.join(functionDir, "package.json"), "utf8"),
    );
    expect(manifest.dependencies).toEqual({ "installer-emitted": "1" });
    expect(fs.existsSync(path.join(nodeModulesDir, "installer-emitted"))).toBe(
      true,
    );
    for (const name of ["installer-outside", "unused-installer-child"]) {
      expect(fs.existsSync(path.join(nodeModulesDir, name))).toBe(false);
    }
  });

  it("skips dangling function-root symlinks but propagates other stat errors", () => {
    const functionDir = setupFunctionDir();
    const nodeModulesDir = path.join(functionDir, "node_modules");
    fs.mkdirSync(path.join(nodeModulesDir, "@puppeteer", "browsers"), {
      recursive: true,
    });
    const danglingLink = path.join(functionDir, "dangling.mjs");
    fs.symlinkSync("missing-target.mjs", danglingLink);
    expect(() =>
      sanitizeServerlessFunctionPackageManifest(functionDir),
    ).not.toThrow();
    expect(fs.lstatSync(danglingLink).isSymbolicLink()).toBe(true);

    fs.mkdirSync(path.join(nodeModulesDir, "@puppeteer", "browsers"), {
      recursive: true,
    });
    const failingLink = path.join(functionDir, "failing.mjs");
    const failingTarget = path.join(functionDir, "existing-target.mjs");
    fs.writeFileSync(failingTarget, "export default {};");
    fs.symlinkSync(path.basename(failingTarget), failingLink);
    const originalStatSync = fs.statSync;
    const statSync = vi.spyOn(fs, "statSync");
    statSync.mockImplementation(((filePath: fs.PathLike) => {
      if (filePath === failingLink) {
        throw Object.assign(new Error("stat failed"), { code: "EIO" });
      }
      return originalStatSync(filePath);
    }) as typeof fs.statSync);
    try {
      expect(() =>
        sanitizeServerlessFunctionPackageManifest(functionDir),
      ).toThrow("stat failed");
    } finally {
      statSync.mockRestore();
    }
  });

  it("skips dangling JavaScript symlinks in retained packages and emitted subdirectories", () => {
    const functionDir = setupFunctionDir();
    const nodeModulesDir = path.join(functionDir, "node_modules");
    fs.mkdirSync(path.join(nodeModulesDir, "@puppeteer", "browsers"), {
      recursive: true,
    });
    const runtimeDir = path.join(nodeModulesDir, "runtime");
    fs.mkdirSync(runtimeDir, { recursive: true });
    fs.writeFileSync(
      path.join(runtimeDir, "package.json"),
      JSON.stringify({ name: "runtime" }),
    );
    fs.writeFileSync(path.join(runtimeDir, "index.js"), "export default {};");
    const runtimeDanglingFile = path.join(runtimeDir, "dangling.js");
    fs.symlinkSync("missing-package-target.js", runtimeDanglingFile);
    const runtimeDirectoryTarget = path.join(runtimeDir, "directory-target");
    fs.mkdirSync(runtimeDirectoryTarget);
    const runtimeDirectoryLink = path.join(runtimeDir, "directory.js");
    fs.symlinkSync(runtimeDirectoryTarget, runtimeDirectoryLink, "dir");

    const routesDir = path.join(functionDir, "routes");
    fs.mkdirSync(routesDir, { recursive: true });
    const emittedDanglingFile = path.join(routesDir, "dangling.js");
    fs.symlinkSync("missing-route-target.js", emittedDanglingFile);
    fs.writeFileSync(
      path.join(functionDir, "package.json"),
      JSON.stringify({
        dependencies: { "@puppeteer/browsers": "1", runtime: "1" },
      }),
    );

    expect(() =>
      sanitizeServerlessFunctionPackageManifest(functionDir),
    ).not.toThrow();
    expect(
      JSON.parse(
        fs.readFileSync(path.join(functionDir, "package.json"), "utf8"),
      ).dependencies,
    ).toEqual({ runtime: "1" });
    expect(fs.lstatSync(runtimeDanglingFile).isSymbolicLink()).toBe(true);
    expect(fs.lstatSync(runtimeDirectoryLink).isSymbolicLink()).toBe(true);
    expect(fs.lstatSync(emittedDanglingFile).isSymbolicLink()).toBe(true);
  });

  it("propagates ENOENT and EIO when scanning regular JavaScript files", () => {
    const functionDir = setupFunctionDir();
    const nodeModulesDir = path.join(functionDir, "node_modules");
    fs.mkdirSync(path.join(nodeModulesDir, "@puppeteer", "browsers"), {
      recursive: true,
    });
    const routesDir = path.join(functionDir, "routes");
    fs.mkdirSync(routesDir, { recursive: true });
    const regularFile = path.join(routesDir, "route.js");
    fs.writeFileSync(regularFile, "export default {};");
    fs.writeFileSync(
      path.join(functionDir, "package.json"),
      JSON.stringify({ dependencies: { "@puppeteer/browsers": "1" } }),
    );

    const originalRealpathSync = fs.realpathSync;
    const realpathSync = vi.spyOn(fs, "realpathSync");
    try {
      for (const code of ["ENOENT", "EIO"] as const) {
        realpathSync.mockImplementation(((filePath: fs.PathLike) => {
          if (filePath === regularFile) {
            throw Object.assign(new Error(`realpath failed: ${code}`), {
              code,
            });
          }
          return originalRealpathSync(filePath);
        }) as typeof fs.realpathSync);
        expect(() =>
          sanitizeServerlessFunctionPackageManifest(functionDir),
        ).toThrow(`realpath failed: ${code}`);
      }
    } finally {
      realpathSync.mockRestore();
    }
  });
});

describe("isServerlessNativePlatformPackage", () => {
  it("keeps only the 64-bit Linux prebuilds a serverless function can run", () => {
    const kept = [
      "linux-x64-gnu",
      "linux-x64-musl",
      "linux-arm64-gnu",
      "linux-arm64-musl",
      "resvg-js-linux-x64-gnu",
      "resvg-js-linux-arm64-musl",
    ];
    const dropped = [
      "darwin-arm64",
      "darwin-x64",
      "win32-x64-msvc",
      "linux-arm-gnueabihf",
      "linux-arm-musleabihf",
      "resvg-js-darwin-x64",
      "resvg-js-win32-ia32-msvc",
      "resvg-js-android-arm64",
      "resvg-js-linux-arm-gnueabihf",
    ];

    for (const name of kept) {
      expect(isServerlessNativePlatformPackage(name)).toBe(true);
    }
    for (const name of dropped) {
      expect(isServerlessNativePlatformPackage(name)).toBe(false);
    }
  });

  it("does not classify the resvg JS wrapper as a platform prebuild", () => {
    expect(isServerlessNativePlatformPackage("resvg-js")).toBe(false);
  });
});

describe("findInstalledResvgPackages", () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const d of dirs.splice(0)) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  });

  function setupNodeModules() {
    const cwd = fs.mkdtempSync(path.join(process.cwd(), ".tmp-resvg-test-"));
    dirs.push(cwd);
    const nodeModules = path.join(cwd, "node_modules");
    fs.mkdirSync(nodeModules, { recursive: true });
    return nodeModules;
  }

  it("finds direct resvg packages", () => {
    const nodeModules = setupNodeModules();
    const packageDir = path.join(nodeModules, "@resvg", "resvg-js");
    const nativeDir = path.join(
      nodeModules,
      "@resvg",
      "resvg-js-linux-x64-gnu",
    );
    fs.mkdirSync(packageDir, { recursive: true });
    fs.mkdirSync(nativeDir, { recursive: true });
    fs.writeFileSync(path.join(packageDir, "package.json"), "{}");
    fs.writeFileSync(path.join(nativeDir, "package.json"), "{}");

    expect(findInstalledResvgPackages([nodeModules])).toEqual([
      { packageName: "resvg-js", packageDir },
      { packageName: "resvg-js-linux-x64-gnu", packageDir: nativeDir },
    ]);
  });

  it("finds resvg packages in pnpm's nested store layout", () => {
    const nodeModules = setupNodeModules();
    const packageDir = path.join(
      nodeModules,
      ".pnpm",
      "@resvg+resvg-js@2.6.2",
      "node_modules",
      "@resvg",
      "resvg-js",
    );
    const nativeDir = path.join(
      nodeModules,
      ".pnpm",
      "@resvg+resvg-js-linux-x64-gnu@2.6.2",
      "node_modules",
      "@resvg",
      "resvg-js-linux-x64-gnu",
    );
    fs.mkdirSync(packageDir, { recursive: true });
    fs.mkdirSync(nativeDir, { recursive: true });
    fs.writeFileSync(path.join(packageDir, "package.json"), "{}");
    fs.writeFileSync(path.join(nativeDir, "package.json"), "{}");

    expect(findInstalledResvgPackages([nodeModules])).toEqual([
      { packageName: "resvg-js", packageDir },
      { packageName: "resvg-js-linux-x64-gnu", packageDir: nativeDir },
    ]);
  });
});

describe("runNitroBuildPipeline", () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const d of dirs.splice(0)) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  });

  function setupFixture() {
    const cwd = fs.mkdtempSync(
      path.join(process.cwd(), ".tmp-nitro-pipeline-"),
    );
    dirs.push(cwd);

    const clientDir = path.join(cwd, "build", "client");
    fs.mkdirSync(path.join(clientDir, "assets"), { recursive: true });
    fs.writeFileSync(
      path.join(clientDir, "assets", "entry.client-abc.js"),
      "console.log('rr-client')",
    );
    fs.writeFileSync(
      path.join(clientDir, "assets", "entry.client-aB12_cdE.js"),
      "console.log('hashed-client')",
    );
    fs.writeFileSync(
      path.join(clientDir, "assets", "global-aaaa1111.css"),
      "base-css",
    );
    fs.writeFileSync(path.join(clientDir, "assets", "logo.png"), "png");

    const publicOutputDir = path.join(cwd, ".output", "public");
    fs.mkdirSync(publicOutputDir, { recursive: true });
    const serverDir = path.join(cwd, ".output", "server");

    return { cwd, clientDir, publicOutputDir, serverDir };
  }

  it("copies the React Router client build into publicDir before nitroBuild scans it", async () => {
    const { cwd, clientDir, publicOutputDir } = setupFixture();

    const calls: string[] = [];
    let routeRuleAtPrepare: unknown;
    let publicDirContentsAtNitroBuild: string[] = [];
    const nitro: any = {
      options: { output: { publicDir: publicOutputDir } },
    };

    await runNitroBuildPipeline({
      nitro,
      hooks: {
        prepare: async () => {
          calls.push("prepare");
          routeRuleAtPrepare =
            nitro.options.routeRules?.["/assets/entry.client-aB12_cdE.js"];
        },
        copyPublicAssets: async () => {
          calls.push("copyPublicAssets");
        },
        nitroBuild: async () => {
          calls.push("nitroBuild");
          publicDirContentsAtNitroBuild = fs.readdirSync(
            path.join(publicOutputDir, "assets"),
          );
        },
      },
      clientDir,
      publicOutputDir,
      appBasePath: "",
      cwd,
    });

    expect(calls).toEqual(["prepare", "copyPublicAssets", "nitroBuild"]);
    expect(routeRuleAtPrepare).toMatchObject({
      headers: { "cache-control": IMMUTABLE_ASSET_CACHE_CONTROL },
    });
    expect(publicDirContentsAtNitroBuild).toContain("entry.client-abc.js");
  });

  it("uses the explicitly paired client artifact for the trusted Nitro build", async () => {
    const { cwd, clientDir, publicOutputDir, serverDir } = setupFixture();
    const pairedClientDir = path.join(cwd, "paired-client");
    fs.mkdirSync(path.join(pairedClientDir, "assets"), { recursive: true });
    fs.writeFileSync(
      path.join(pairedClientDir, "assets", "entry.client-paired.js"),
      "paired-client",
    );
    fs.writeFileSync(
      path.join(pairedClientDir, "assets", "root-paired.js"),
      "paired-root",
    );
    fs.writeFileSync(
      path.join(pairedClientDir, "assets", "global-bbbb2222.css"),
      "paired-css",
    );
    fs.writeFileSync(
      path.join(pairedClientDir, "assets", "manifest-paired.js"),
      `window.__reactRouterManifest=${JSON.stringify({
        entry: {
          module: "/assets/entry.client-paired.js",
          imports: [],
          css: [],
        },
        routes: {
          root: {
            id: "root",
            path: "",
            module: "/assets/root-paired.js",
            imports: [],
            css: [],
          },
        },
        url: "/assets/manifest-paired.js",
        version: "paired",
      })};`,
    );
    const serverManifest = {
      entry: {
        module: "/assets/entry.client-base.js",
        imports: [],
        css: [],
      },
      routes: {
        root: {
          id: "root",
          parentId: undefined,
          path: "",
          module: "/assets/root-base.js",
          imports: [],
          css: [],
        },
      },
      url: "/assets/manifest-base.js",
      version: "base",
    };
    const previous = process.env.AGENT_NATIVE_PREBUILT_CLIENT_DIR;
    process.env.AGENT_NATIVE_PREBUILT_CLIENT_DIR = pairedClientDir;
    try {
      const nitro: any = {
        options: { output: { publicDir: publicOutputDir, serverDir } },
      };
      await runNitroBuildPipeline({
        nitro,
        hooks: {
          prepare: async () => {},
          copyPublicAssets: async () => {},
          nitroBuild: async () => {
            fs.mkdirSync(serverDir, { recursive: true });
            fs.writeFileSync(
              path.join(serverDir, "main.mjs"),
              `const stylesheet = "/assets/global-aaaa1111.css";\nconst vendored = { entry: readsAVariable, size: 1 };\nconst unbalanced = { entry: "x" ];\nconst $9 = ${JSON.stringify(serverManifest)};`,
            );
          },
        },
        clientDir,
        publicOutputDir,
        appBasePath: "",
        cwd,
      });
      expect(
        fs.existsSync(
          path.join(publicOutputDir, "assets", "entry.client-paired.js"),
        ),
      ).toBe(true);
      expect(
        fs.existsSync(
          path.join(publicOutputDir, "assets", "entry.client-abc.js"),
        ),
      ).toBe(false);
      const patchedServerBuild = fs.readFileSync(
        path.join(serverDir, "main.mjs"),
        "utf8",
      );
      expect(patchedServerBuild).toContain("/assets/entry.client-paired.js");
      expect(patchedServerBuild).toContain("/assets/root-paired.js");
      expect(patchedServerBuild).toContain("/assets/manifest-paired.js");
      expect(patchedServerBuild).toContain("/assets/global-bbbb2222.css");
      expect(patchedServerBuild).not.toContain("/assets/entry.client-base.js");
      expect(patchedServerBuild).not.toContain("/assets/global-aaaa1111.css");
    } finally {
      if (previous === undefined)
        delete process.env.AGENT_NATIVE_PREBUILT_CLIENT_DIR;
      else process.env.AGENT_NATIVE_PREBUILT_CLIENT_DIR = previous;
    }
  });

  it("fails loudly when a paired Nitro output has no server manifest", async () => {
    const { cwd, clientDir, publicOutputDir, serverDir } = setupFixture();
    const pairedClientDir = path.join(cwd, "paired-client");
    fs.mkdirSync(path.join(pairedClientDir, "assets"), { recursive: true });
    fs.writeFileSync(
      path.join(pairedClientDir, "assets", "manifest-paired.js"),
      `window.__reactRouterManifest=${JSON.stringify({
        entry: { module: "/assets/entry.client-paired.js" },
        routes: { root: { id: "root", module: "/assets/root-paired.js" } },
        url: "/assets/manifest-paired.js",
      })};`,
    );
    const previous = process.env.AGENT_NATIVE_PREBUILT_CLIENT_DIR;
    process.env.AGENT_NATIVE_PREBUILT_CLIENT_DIR = pairedClientDir;
    try {
      await expect(
        runNitroBuildPipeline({
          nitro: {
            options: { output: { publicDir: publicOutputDir, serverDir } },
          },
          hooks: {
            prepare: async () => {},
            copyPublicAssets: async () => {},
            nitroBuild: async () => {
              fs.mkdirSync(serverDir, { recursive: true });
              fs.writeFileSync(
                path.join(serverDir, "main.mjs"),
                "const vendored = { entry: readsAVariable };\nexport {};\n",
              );
            },
          },
          clientDir,
          publicOutputDir,
          appBasePath: "",
          cwd,
        }),
      ).rejects.toThrow(
        /React Router server manifest not found in Nitro output[\s\S]*readsAVariable is not defined/,
      );
    } finally {
      if (previous === undefined)
        delete process.env.AGENT_NATIVE_PREBUILT_CLIENT_DIR;
      else process.env.AGENT_NATIVE_PREBUILT_CLIENT_DIR = previous;
    }
  });

  it("mirrors client assets under the app base path when configured", async () => {
    const { cwd, clientDir, publicOutputDir } = setupFixture();

    await runNitroBuildPipeline({
      nitro: { options: { output: { publicDir: publicOutputDir } } },
      hooks: {
        prepare: async () => {},
        copyPublicAssets: async () => {},
        nitroBuild: async () => {},
      },
      clientDir,
      publicOutputDir,
      appBasePath: "/docs",
      cwd,
    });

    expect(
      fs.existsSync(
        path.join(publicOutputDir, "assets", "entry.client-abc.js"),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(publicOutputDir, "docs", "assets", "entry.client-abc.js"),
      ),
    ).toBe(true);
  });

  it("does not mirror again when the preset already mounted publicDir at the base path", async () => {
    const { cwd, clientDir } = setupFixture();
    const publicOutputDir = path.join(cwd, "dist", "docs");
    fs.mkdirSync(publicOutputDir, { recursive: true });

    await runNitroBuildPipeline({
      nitro: { options: { output: { publicDir: publicOutputDir } } },
      hooks: {
        prepare: async () => {},
        copyPublicAssets: async () => {},
        nitroBuild: async () => {},
      },
      clientDir,
      publicOutputDir,
      appBasePath: "/docs",
      cwd,
    });

    expect(
      fs.existsSync(
        path.join(publicOutputDir, "assets", "entry.client-abc.js"),
      ),
    ).toBe(true);
    expect(fs.existsSync(path.join(publicOutputDir, "docs"))).toBe(false);
  });

  it("adds exact immutable route rules for copied hashed client assets", async () => {
    const { cwd, clientDir, publicOutputDir } = setupFixture();
    const nitro: any = {
      options: { output: { publicDir: publicOutputDir } },
    };

    await runNitroBuildPipeline({
      nitro,
      hooks: {
        prepare: async () => {},
        copyPublicAssets: async () => {},
        nitroBuild: async () => {},
      },
      clientDir,
      publicOutputDir,
      appBasePath: "/docs",
      cwd,
    });

    expect(
      nitro.options.routeRules["/assets/entry.client-aB12_cdE.js"].headers[
        "cache-control"
      ],
    ).toBe(IMMUTABLE_ASSET_CACHE_CONTROL);
    expect(
      nitro.options.routeRules["/docs/assets/entry.client-aB12_cdE.js"].headers[
        "cdn-cache-control"
      ],
    ).toBe(IMMUTABLE_ASSET_CACHE_CONTROL);
    expect(
      nitro.options.routeRules["/docs/assets/entry.client-aB12_cdE.js"].headers[
        "netlify-cdn-cache-control"
      ],
    ).toBe(IMMUTABLE_ASSET_CACHE_CONTROL);
    expect(nitro.options.routeRules["/assets/logo.png"]).toBeUndefined();
    expect(
      nitro.options.routeRules["/assets/entry.client-abc.js"],
    ).toBeUndefined();
  });

  it("skips exact immutable rules when the target limits header rule count", async () => {
    const { cwd, clientDir, publicOutputDir } = setupFixture();
    const nitro: any = {
      options: {
        output: { publicDir: publicOutputDir },
        routeRules: { "/assets/**": { headers: { "x-test": "kept" } } },
      },
    };

    await runNitroBuildPipeline({
      nitro,
      hooks: {
        prepare: async () => {},
        copyPublicAssets: async () => {},
        nitroBuild: async () => {},
      },
      clientDir,
      publicOutputDir,
      appBasePath: "",
      cwd,
      includeImmutableAssetRouteRules: false,
    });

    expect(nitro.options.routeRules).toEqual({
      "/assets/**": { headers: { "x-test": "kept" } },
    });
  });

  it("merges immutable headers into existing route rules", () => {
    const routeRules: Record<string, { headers?: Record<string, string> }> = {
      "/assets/entry.client-aB12_cdE.js": {
        headers: { "cross-origin-resource-policy": "cross-origin" },
      },
    };
    const { clientDir } = setupFixture();

    addImmutableAssetRouteRulesForClientBuild(routeRules, clientDir);

    expect(
      routeRules["/assets/entry.client-aB12_cdE.js"].headers,
    ).toMatchObject({
      "cross-origin-resource-policy": "cross-origin",
      "cache-control": IMMUTABLE_ASSET_CACHE_CONTROL,
      "cdn-cache-control": IMMUTABLE_ASSET_CACHE_CONTROL,
      "netlify-cdn-cache-control": IMMUTABLE_ASSET_CACHE_CONTROL,
    });
  });

  it("skips the client copy when the React Router build is absent", async () => {
    const cwd = fs.mkdtempSync(
      path.join(process.cwd(), ".tmp-nitro-pipeline-"),
    );
    dirs.push(cwd);
    const publicOutputDir = path.join(cwd, ".output", "public");
    fs.mkdirSync(publicOutputDir, { recursive: true });

    await expect(
      runNitroBuildPipeline({
        nitro: { options: { output: { publicDir: publicOutputDir } } },
        hooks: {
          prepare: async () => {},
          copyPublicAssets: async () => {},
          nitroBuild: async () => {},
        },
        clientDir: path.join(cwd, "build", "client"),
        publicOutputDir,
        appBasePath: "",
        cwd,
      }),
    ).resolves.toBeUndefined();
  });
});

describe("durable-background Netlify function emit (single-template, default-on)", () => {
  const dirs: string[] = [];
  let previousFlag: string | undefined;
  let previousWorkspaceFlag: string | undefined;
  let previousViteWorkspaceFlag: string | undefined;
  let previousDisableRecurringJobs: string | undefined;
  let previousEnableKeepWarm: string | undefined;
  let previousAppBasePath: string | undefined;
  let previousViteAppBasePath: string | undefined;

  beforeEach(() => {
    previousFlag = process.env.AGENT_CHAT_DURABLE_BACKGROUND;
    previousWorkspaceFlag = process.env.AGENT_NATIVE_WORKSPACE;
    previousViteWorkspaceFlag = process.env.VITE_AGENT_NATIVE_WORKSPACE;
    previousDisableRecurringJobs =
      process.env.AGENT_NATIVE_DISABLE_RECURRING_JOBS;
    previousEnableKeepWarm = process.env.AGENT_NATIVE_ENABLE_KEEP_WARM;
    previousAppBasePath = process.env.APP_BASE_PATH;
    previousViteAppBasePath = process.env.VITE_APP_BASE_PATH;
    delete process.env.AGENT_CHAT_DURABLE_BACKGROUND;
    delete process.env.AGENT_NATIVE_WORKSPACE;
    delete process.env.VITE_AGENT_NATIVE_WORKSPACE;
    delete process.env.AGENT_NATIVE_DISABLE_RECURRING_JOBS;
    delete process.env.AGENT_NATIVE_ENABLE_KEEP_WARM;
    delete process.env.APP_BASE_PATH;
    delete process.env.VITE_APP_BASE_PATH;
  });

  afterEach(() => {
    const restoreEnv = (key: string, value: string | undefined) => {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    };
    restoreEnv("AGENT_CHAT_DURABLE_BACKGROUND", previousFlag);
    restoreEnv("AGENT_NATIVE_WORKSPACE", previousWorkspaceFlag);
    restoreEnv("VITE_AGENT_NATIVE_WORKSPACE", previousViteWorkspaceFlag);
    restoreEnv(
      "AGENT_NATIVE_DISABLE_RECURRING_JOBS",
      previousDisableRecurringJobs,
    );
    restoreEnv("AGENT_NATIVE_ENABLE_KEEP_WARM", previousEnableKeepWarm);
    restoreEnv("APP_BASE_PATH", previousAppBasePath);
    restoreEnv("VITE_APP_BASE_PATH", previousViteAppBasePath);
    for (const d of dirs.splice(0)) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  });

  const SERVER_ENTRY =
    'export { default } from "./main.mjs";\n' +
    "export const config = {\n" +
    '  name: "server handler",\n' +
    '  generator: "nitro@3.0.0",\n' +
    '  path: "/*",\n' +
    '  nodeBundler: "none",\n' +
    '  includedFiles: ["**"],\n' +
    '  excludedPath: ["/.netlify/*"],\n' +
    "  preferStatic: true,\n" +
    "};\n";

  function setupNetlifyOutput(): string {
    const cwd = fs.mkdtempSync(path.join(process.cwd(), ".tmp-bg-emit-"));
    dirs.push(cwd);
    fs.mkdirSync(path.join(cwd, "dist"), { recursive: true });
    fs.mkdirSync(path.join(cwd, "dist", "assets"), { recursive: true });
    fs.writeFileSync(
      path.join(cwd, "dist", "assets", "entry.client-abc.js"),
      "export {};\n",
    );
    const serverDir = path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server",
    );
    fs.mkdirSync(serverDir, { recursive: true });
    fs.writeFileSync(path.join(serverDir, "main.mjs"), "export default {};\n");
    fs.writeFileSync(path.join(serverDir, "server.mjs"), SERVER_ENTRY);
    fs.mkdirSync(path.join(serverDir, "_libs"), { recursive: true });
    fs.writeFileSync(path.join(serverDir, "_libs", "yjs.mjs"), "export {};\n");
    return cwd;
  }

  function serverEntryPath(cwd: string): string {
    return path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server",
      "server.mjs",
    );
  }

  function backgroundDir(cwd: string): string {
    return path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server-agent-background",
    );
  }

  it("keeps integration recovery default-off and recognizes explicit opt-in", () => {
    delete process.env.AGENT_INTEGRATION_DURABLE_DISPATCH;
    expect(isIntegrationDurableDispatchDeployEnabled()).toBe(false);
    process.env.AGENT_INTEGRATION_DURABLE_DISPATCH = "true";
    expect(isIntegrationDurableDispatchDeployEnabled()).toBe(true);
    delete process.env.AGENT_INTEGRATION_DURABLE_DISPATCH;
  });

  it("emits a bounded one-minute integration recovery function", async () => {
    const cwd = setupNetlifyOutput();

    emitSingleTemplateNetlifyIntegrationRecoveryFunction(cwd);

    const dest = path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server-integration-recovery",
    );
    expect(fs.existsSync(path.join(dest, "main.mjs"))).toBe(true);
    expect(fs.existsSync(path.join(dest, "server.mjs"))).toBe(false);
    const entry = fs.readFileSync(
      path.join(dest, "server-integration-recovery.mjs"),
      "utf8",
    );
    expect(entry).toContain('schedule: "* * * * *"');
    expect(entry).toContain(
      'const SWEEP_PATH = "/_agent-native/integrations/retry-stuck-tasks"',
    );
    expect(entry).toContain(
      "globalThis.__AGENT_NATIVE_INTEGRATION_RECOVERY_RUNTIME__ = true",
    );
    expect(entry).toContain('createHmac("sha256", secret)');
    expect(entry).toContain(
      "if (!enabled()) return new Response(null, { status: 204 })",
    );
    expect(entry).not.toMatch(/^\s*path:/m);
    const generated = await import(
      `${pathToFileURL(path.join(dest, "server-integration-recovery.mjs")).href}?t=${Date.now()}`
    );
    expect(generated.config.schedule).toBe("* * * * *");
    process.env.AGENT_INTEGRATION_DURABLE_DISPATCH = "true";
    delete process.env.A2A_SECRET;
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const response = await generated.default(
        new Request("https://app.test/.netlify/functions/recovery"),
        {},
      );
      expect(response.status).toBe(204);
      expect(consoleSpy).toHaveBeenCalledWith(
        "[integration-recovery] A2A_SECRET is required; sweep skipped",
      );
    } finally {
      consoleSpy.mockRestore();
      delete process.env.AGENT_INTEGRATION_DURABLE_DISPATCH;
    }
  });

  function keepWarmDir(cwd: string): string {
    return path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "agent-native-keep-warm",
    );
  }

  it("emits a site-local scheduled function that warms the real server route", () => {
    process.env.AGENT_NATIVE_ENABLE_KEEP_WARM = "1";
    const cwd = setupNetlifyOutput();

    emitSingleTemplateNetlifyKeepWarmFunction(cwd);

    const entryPath = path.join(keepWarmDir(cwd), "agent-native-keep-warm.mjs");
    expect(fs.existsSync(entryPath)).toBe(true);
    const entry = fs.readFileSync(entryPath, "utf8");
    expect(entry).toContain('const HEALTH_PATH = "/_agent-native/health"');
    expect(entry).toContain('schedule: "* * * * *"');
    expect(entry).toContain('nodeBundler: "none"');
    expect(entry).not.toContain("includedFiles");
    expect(entry).toContain("await fetch(url");
    expect(entry).toContain("agent-native-netlify-keep-warm");
    expect(entry).toContain("return new URL(request.url).origin");
    expect(entry).not.toMatch(/^\s*path:/m);
  });

  it("emits a durable recurring-job handoff beside the background worker", () => {
    const cwd = setupNetlifyOutput();

    emitSingleTemplateNetlifyBackgroundFunction(cwd);
    emitSingleTemplateNetlifyRecurringJobsFunction(cwd);

    const entryPath = path.join(
      cwd,
      ".netlify",
      "functions-internal",
      NETLIFY_RECURRING_JOBS_FUNCTION_NAME,
      `${NETLIFY_RECURRING_JOBS_FUNCTION_NAME}.mjs`,
    );
    const entry = fs.readFileSync(entryPath, "utf8");
    expect(entry).toContain('schedule: "* * * * *"');
    expect(entry).toContain(
      'const SWEEP_PATH = "/_agent-native/jobs/_process-sweep"',
    );
    expect(entry).toContain(
      'const BACKGROUND_PATH = "/.netlify/functions/server-agent-background"',
    );
    expect(entry).toContain('createHmac("sha256", secret)');
    expect(entry).toContain("__agentNativeProcessorRoute");
    expect(entry).toContain("A2A_SECRET is required");
    expect(entry).toContain("return new URL(request.url).origin");
    expect(entry).toContain('import { createHmac } from "node:crypto"');
    expect(entry).toContain('includedFiles: ["**"]');
  });

  it.each([true, false])(
    "emits recovery with jobs disabled only when durable chat is enabled (%s)",
    (durableChat) => {
      process.env.AGENT_NATIVE_DISABLE_RECURRING_JOBS = "true";
      process.env.AGENT_CHAT_DURABLE_BACKGROUND = String(durableChat);
      const cwd = setupNetlifyOutput();
      if (durableChat) emitSingleTemplateNetlifyBackgroundFunction(cwd);

      emitSingleTemplateNetlifyRecurringJobsFunction(cwd);

      expect(
        fs.existsSync(
          path.join(
            cwd,
            ".netlify",
            "functions-internal",
            NETLIFY_RECURRING_JOBS_FUNCTION_NAME,
            `${NETLIFY_RECURRING_JOBS_FUNCTION_NAME}.mjs`,
          ),
        ),
      ).toBe(durableChat);
    },
  );

  describe("keep-warm opt-in and cadence", () => {
    const KEEP_WARM_ENV_KEYS = [
      "AGENT_NATIVE_ENABLE_KEEP_WARM",
      "AGENT_NATIVE_DISABLE_KEEP_WARM",
      "AGENT_NATIVE_DISABLE_KEEP_WARM_BACKGROUND",
      "AGENT_NATIVE_KEEP_WARM_SCHEDULE",
      "AGENT_NATIVE_KEEP_WARM_CONCURRENCY",
    ] as const;
    let saved: Record<string, string | undefined> = {};

    beforeEach(() => {
      saved = {};
      for (const key of KEEP_WARM_ENV_KEYS) {
        saved[key] = process.env[key];
        delete process.env[key];
      }
    });

    afterEach(() => {
      for (const key of KEEP_WARM_ENV_KEYS) {
        if (saved[key] === undefined) delete process.env[key];
        else process.env[key] = saved[key];
      }
    });

    it("is OFF BY DEFAULT, at the historical once-a-minute cadence", () => {
      expect(isKeepWarmDeployEnabled()).toBe(false);
      expect(isKeepWarmBackgroundDeployEnabled()).toBe(false);
      expect(resolveKeepWarmSchedule()).toBe("* * * * *");
    });

    it("requires a truthy explicit opt-in flag", () => {
      for (const value of ["", "0", "false", "no", "off", "maybe"]) {
        process.env.AGENT_NATIVE_ENABLE_KEEP_WARM = value;
        expect(isKeepWarmDeployEnabled()).toBe(false);
      }
      for (const value of ["1", "true", "TRUE", " yes ", "on"]) {
        process.env.AGENT_NATIVE_ENABLE_KEEP_WARM = value;
        expect(isKeepWarmDeployEnabled()).toBe(true);
      }
    });

    it("emits nothing until keep-warm is explicitly enabled", () => {
      const cwd = setupNetlifyOutput();

      emitSingleTemplateNetlifyKeepWarmFunction(cwd);

      expect(fs.existsSync(keepWarmDir(cwd))).toBe(false);
    });

    it("emits nothing when the compatibility disable flag is set", () => {
      process.env.AGENT_NATIVE_ENABLE_KEEP_WARM = "1";
      process.env.AGENT_NATIVE_DISABLE_KEEP_WARM = "1";
      const cwd = setupNetlifyOutput();

      emitSingleTemplateNetlifyKeepWarmFunction(cwd);

      expect(fs.existsSync(keepWarmDir(cwd))).toBe(false);
    });

    it("honours an overridden cron cadence", () => {
      process.env.AGENT_NATIVE_ENABLE_KEEP_WARM = "1";
      process.env.AGENT_NATIVE_KEEP_WARM_SCHEDULE = "*/5 * * * *";
      const cwd = setupNetlifyOutput();

      emitSingleTemplateNetlifyKeepWarmFunction(cwd);

      const entry = fs.readFileSync(
        path.join(keepWarmDir(cwd), "agent-native-keep-warm.mjs"),
        "utf8",
      );
      expect(entry).toContain('schedule: "*/5 * * * *"');
      expect(entry).not.toContain('schedule: "* * * * *"');
    });

    it("THROWS on an unparseable cadence instead of silently keeping 1/min", () => {
      process.env.AGENT_NATIVE_ENABLE_KEEP_WARM = "1";
      process.env.AGENT_NATIVE_KEEP_WARM_SCHEDULE = "every 5 minutes";
      expect(() => resolveKeepWarmSchedule()).toThrow(
        /must be a 5-field cron expression/,
      );

      const cwd = setupNetlifyOutput();
      expect(() => emitSingleTemplateNetlifyKeepWarmFunction(cwd)).toThrow(
        /AGENT_NATIVE_KEEP_WARM_SCHEDULE/,
      );
      expect(fs.existsSync(keepWarmDir(cwd))).toBe(false);
    });

    it("THROWS on a 5-token value whose fields are not cron fields", () => {
      process.env.AGENT_NATIVE_ENABLE_KEEP_WARM = "1";
      for (const bad of [
        "not a cron expression here",
        "*/0 * * * *",
        "60 * * * *",
        "* * * * 9",
      ]) {
        process.env.AGENT_NATIVE_KEEP_WARM_SCHEDULE = bad;
        expect(() => resolveKeepWarmSchedule()).toThrow(
          /must be a 5-field cron expression/,
        );
      }
    });

    it("accepts the cron syntax operators an operator would actually reach for", () => {
      process.env.AGENT_NATIVE_ENABLE_KEEP_WARM = "1";
      for (const good of [
        "*/5 * * * *",
        "0 */6 * * *",
        "15,45 3 * * 1-5",
        "0 0 1 JAN *",
      ]) {
        process.env.AGENT_NATIVE_KEEP_WARM_SCHEDULE = good;
        expect(resolveKeepWarmSchedule()).toBe(good);
      }
    });

    it("warms as many server instances as the concurrency setting asks for", async () => {
      process.env.AGENT_NATIVE_ENABLE_KEEP_WARM = "1";
      process.env.AGENT_NATIVE_KEEP_WARM_CONCURRENCY = "3";
      const cwd = setupNetlifyOutput();
      emitSingleTemplateNetlifyKeepWarmFunction(cwd);
      const entryPath = path.join(
        keepWarmDir(cwd),
        "agent-native-keep-warm.mjs",
      );
      const { default: handler } = (await import(
        pathToFileURL(entryPath).href
      )) as { default: (request: Request) => Promise<Response> };
      const fetchMock = vi.fn(async () => new Response("ok"));
      vi.stubGlobal("fetch", fetchMock);
      try {
        const response = await handler(new Request("https://app.test/cron"));
        expect(response.status).toBe(204);
        expect(fetchMock).toHaveBeenCalledTimes(3);

        fetchMock.mockImplementation(
          async () => new Response("down", { status: 503 }),
        );
        await expect(
          handler(new Request("https://app.test/cron")),
        ).rejects.toThrow(/Health request failed with 503/);
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it("drops the background warm independently of the server warm", () => {
      process.env.AGENT_NATIVE_ENABLE_KEEP_WARM = "1";
      process.env.AGENT_CHAT_DURABLE_BACKGROUND = "true";
      process.env.AGENT_NATIVE_DISABLE_KEEP_WARM_BACKGROUND = "1";
      try {
        const cwd = setupNetlifyOutput();
        emitSingleTemplateNetlifyBackgroundFunction(cwd);
        emitSingleTemplateNetlifyKeepWarmFunction(cwd);

        const entry = fs.readFileSync(
          path.join(keepWarmDir(cwd), "agent-native-keep-warm.mjs"),
          "utf8",
        );
        expect(entry).toContain("const BACKGROUND_WARM_PATH = null");
        expect(entry).toContain('const HEALTH_PATH = "/_agent-native/health"');
      } finally {
        delete process.env.AGENT_CHAT_DURABLE_BACKGROUND;
      }
    });
  });

  it("does not emit a keep-warm function without Nitro's server bundle", () => {
    process.env.AGENT_NATIVE_ENABLE_KEEP_WARM = "1";
    const cwd = fs.mkdtempSync(path.join(process.cwd(), ".tmp-bg-emit-"));
    dirs.push(cwd);

    emitSingleTemplateNetlifyKeepWarmFunction(cwd);

    expect(fs.existsSync(keepWarmDir(cwd))).toBe(false);
  });

  it("is ON BY DEFAULT so the -background function is emitted", () => {
    expect(isDurableBackgroundDeployEnabled()).toBe(true);
  });

  it("is ON only when explicitly opted in via a truthy flag", () => {
    for (const value of ["1", "true", "TRUE", " yes ", "on"]) {
      process.env.AGENT_CHAT_DURABLE_BACKGROUND = value;
      expect(isDurableBackgroundDeployEnabled()).toBe(true);
    }
  });

  it("is OFF for explicit falsy flag values", () => {
    for (const value of ["0", "false", "no", "off", "FALSE", " Off "]) {
      process.env.AGENT_CHAT_DURABLE_BACKGROUND = value;
      expect(isDurableBackgroundDeployEnabled()).toBe(false);
    }
  });

  it("stays ON for empty or unrecognized flag values", () => {
    for (const value of ["", "maybe"]) {
      process.env.AGENT_CHAT_DURABLE_BACKGROUND = value;
      expect(isDurableBackgroundDeployEnabled()).toBe(true);
    }
  });

  it("emits an async background function INTO the scanned functions-internal dir at its DEFAULT url (no custom path)", () => {
    const cwd = setupNetlifyOutput();

    emitSingleTemplateNetlifyBackgroundFunction(cwd);

    const dest = backgroundDir(cwd);
    expect(dest).toContain(
      path.join(".netlify", "functions-internal", "server-agent-background"),
    );
    expect(path.basename(dest).endsWith("-background")).toBe(true);
    expect(fs.existsSync(path.join(dest, "main.mjs"))).toBe(true);
    expect(fs.existsSync(path.join(dest, "server.mjs"))).toBe(false);

    const entry = fs.readFileSync(
      path.join(dest, "server-agent-background.mjs"),
      "utf8",
    );
    expect(entry).toContain('await import("./main.mjs")');
    expect(entry).toContain("background: true");
    expect(entry).not.toContain("path: PROCESS_RUN_PATH");
    expect(entry).not.toMatch(/^\s*path:/m);
    expect(entry).toContain('includedFiles: ["**"]');
    expect(entry).toContain(
      `const PROCESS_RUN_PATH = ${JSON.stringify(AGENT_CHAT_PROCESS_RUN_PATH)}`,
    );
    expect(entry).toContain(
      "url.pathname = processorPathFromBody(body) || PROCESS_RUN_PATH",
    );
    expect(entry).toContain(
      'const A2A_PROCESS_TASK_PATH = "/_agent-native/a2a/_process-task"',
    );
    expect(entry).toContain(
      `const AGENT_TEAM_PROCESS_RUN_PATH = ${JSON.stringify(AGENT_TEAM_PROCESS_RUN_PATH)}`,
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
    expect(entry).toContain('route.includes("/api/_agent-native-background/")');
    // It preserves the body (read once) and ALL headers (the HMAC Authorization
    // Bearer MUST survive — the plugin verifies it).
    expect(entry).toContain("await request.text()");
    expect(entry).toContain("headers: request.headers");
    expect(entry).toContain(
      "globalThis.__AGENT_NATIVE_BACKGROUND_RUNTIME__ = true",
    );
    expect(entry).toContain("async function handler(request, context)");
    expect(entry).toContain("cachedHandler(rewritten, context)");
    expect(entry).toMatch(/try\s*\{/);
    expect(entry).toContain("wrapper failed before reaching the route");
  });

  it("hard-links the handler bundle instead of writing a second copy of it", () => {
    const cwd = setupNetlifyOutput();

    emitSingleTemplateNetlifyBackgroundFunction(cwd);

    const source = path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server",
      "_libs",
      "yjs.mjs",
    );
    const clone = path.join(backgroundDir(cwd), "_libs", "yjs.mjs");
    expect(fs.statSync(clone).ino).toBe(fs.statSync(source).ino);
  });

  it("does NOT touch the server /* catch-all (no excludedPath patch — default url is never shadowed)", () => {
    const cwd = setupNetlifyOutput();

    emitSingleTemplateNetlifyBackgroundFunction(cwd);

    const serverEntry = fs.readFileSync(serverEntryPath(cwd), "utf8");
    expect(serverEntry).toBe(SERVER_ENTRY);
    expect(serverEntry).not.toContain(AGENT_CHAT_PROCESS_RUN_PATH);
    expect(serverEntry).toContain('path: "/*"');
    expect(serverEntry).toContain('excludedPath: ["/.netlify/*"]');
  });

  it("is idempotent: re-emitting leaves the server entry unchanged", () => {
    const cwd = setupNetlifyOutput();

    emitSingleTemplateNetlifyBackgroundFunction(cwd);
    emitSingleTemplateNetlifyBackgroundFunction(cwd);

    const serverEntry = fs.readFileSync(serverEntryPath(cwd), "utf8");
    expect(serverEntry).toBe(SERVER_ENTRY);
  });

  it("skips emit (no -background artifact) when Nitro output is missing", () => {
    const cwd = fs.mkdtempSync(path.join(process.cwd(), ".tmp-bg-emit-"));
    dirs.push(cwd);
    process.env.AGENT_CHAT_DURABLE_BACKGROUND = "false";
    process.env.AGENT_NATIVE_DISABLE_RECURRING_JOBS = "true";

    expect(() =>
      emitSingleTemplateNetlifyBackgroundFunction(cwd),
    ).not.toThrow();
    expect(fs.existsSync(backgroundDir(cwd))).toBe(false);
  });

  it("FAILS the build instead of warning when the opted-in emit cannot run", () => {
    process.env.AGENT_CHAT_DURABLE_BACKGROUND = "true";
    const cwd = fs.mkdtempSync(path.join(process.cwd(), ".tmp-bg-emit-"));
    dirs.push(cwd);

    expect(() => emitSingleTemplateNetlifyBackgroundFunction(cwd)).toThrow(
      /Durable-background emit skipped/,
    );
    expect(fs.existsSync(backgroundDir(cwd))).toBe(false);
  });

  it("rejects a partially emitted background function", () => {
    const dest = fs.mkdtempSync(path.join(process.cwd(), ".tmp-bg-emit-"));
    dirs.push(dest);
    fs.writeFileSync(
      path.join(dest, "server-agent-background.mjs"),
      "export default () => {};\n",
    );

    expect(() =>
      assertEmittedBackgroundFunctionOnDisk(dest, "server-agent-background"),
    ).toThrow(/missing main\.mjs/);

    fs.writeFileSync(path.join(dest, "main.mjs"), "export default {};\n");
    expect(() =>
      assertEmittedBackgroundFunctionOnDisk(dest, "server-agent-background"),
    ).not.toThrow();
  });

  it("parses the deploy gate exactly like the runtime gate", () => {
    process.env.NETLIFY = "true";
    process.env.A2A_SECRET = "shhh";
    try {
      for (const value of [undefined, "", "true", "1", "false", "off", "?"]) {
        if (value === undefined)
          delete process.env.AGENT_CHAT_DURABLE_BACKGROUND;
        else process.env.AGENT_CHAT_DURABLE_BACKGROUND = value;
        expect(isDurableBackgroundDeployEnabled()).toBe(
          isAgentChatDurableBackgroundEnabled(),
        );
      }
    } finally {
      delete process.env.NETLIFY;
      delete process.env.A2A_SECRET;
    }
  });

  it("keeps the background function warm too when durable background is on", () => {
    process.env.AGENT_NATIVE_ENABLE_KEEP_WARM = "1";
    process.env.AGENT_CHAT_DURABLE_BACKGROUND = "true";
    const cwd = setupNetlifyOutput();

    emitSingleTemplateNetlifyBackgroundFunction(cwd);
    emitSingleTemplateNetlifyKeepWarmFunction(cwd);

    const entry = fs.readFileSync(
      path.join(keepWarmDir(cwd), "agent-native-keep-warm.mjs"),
      "utf8",
    );
    expect(entry).toContain(
      'const BACKGROUND_WARM_PATH = "/.netlify/functions/server-agent-background"',
    );
    expect(entry).toContain('body: "{}"');
    expect(entry).toContain('method: "POST"');
  });

  it("does not ping a background function that was never emitted", () => {
    process.env.AGENT_NATIVE_ENABLE_KEEP_WARM = "1";
    const cwd = setupNetlifyOutput();

    emitSingleTemplateNetlifyKeepWarmFunction(cwd);

    const entry = fs.readFileSync(
      path.join(keepWarmDir(cwd), "agent-native-keep-warm.mjs"),
      "utf8",
    );
    expect(entry).toContain("const BACKGROUND_WARM_PATH = null");
  });

  function prepareSingleTemplateNetlifyOutput(
    cwd: string,
    options: { emitBackground?: boolean } = {},
  ): void {
    if (options.emitBackground !== false) {
      emitSingleTemplateNetlifyBackgroundFunction(cwd);
    }
    writeSingleTemplateNetlifyRedirects(cwd);
  }

  it("passes a valid single-template Netlify deploy output", () => {
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd);

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).not.toThrow();
  });

  it("fails a function that ships more than the per-function size budget", () => {
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd);
    const serverDir = path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server",
    );
    const fd = fs.openSync(path.join(serverDir, "runtime-growth.bin"), "w");
    fs.ftruncateSync(fd, 130 * 1024 * 1024);
    fs.closeSync(fd);

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
      /function server is 130\.0MB, over the 120\.0MB budget — largest: /,
    );
  });

  it("allows the explicitly bundled ffmpeg runtime without hiding ordinary growth", () => {
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd);
    const serverDir = path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server",
    );
    const ffmpegDir = path.join(serverDir, "node_modules", "ffmpeg-static");
    fs.mkdirSync(ffmpegDir, { recursive: true });
    const ffmpegFd = fs.openSync(path.join(ffmpegDir, "ffmpeg"), "w");
    fs.ftruncateSync(ffmpegFd, 76 * 1024 * 1024);
    fs.closeSync(ffmpegFd);

    const baseFd = fs.openSync(path.join(serverDir, "runtime-growth.bin"), "w");
    fs.ftruncateSync(baseFd, 121 * 1024 * 1024);
    fs.closeSync(baseFd);

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).not.toThrow();
  });

  it("applies the ffmpeg allowance only to the function that contains it", () => {
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd);
    const serverDir = path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server",
    );
    const ffmpegDir = path.join(serverDir, "node_modules", "ffmpeg-static");
    fs.mkdirSync(ffmpegDir, { recursive: true });
    const ffmpegFd = fs.openSync(path.join(ffmpegDir, "ffmpeg"), "w");
    fs.ftruncateSync(ffmpegFd, 76 * 1024 * 1024);
    fs.closeSync(ffmpegFd);

    const serverBaseFd = fs.openSync(
      path.join(serverDir, "runtime-growth.bin"),
      "w",
    );
    fs.ftruncateSync(serverBaseFd, 121 * 1024 * 1024);
    fs.closeSync(serverBaseFd);
    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).not.toThrow();

    const backgroundDir = path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server-agent-background",
    );
    const backgroundFd = fs.openSync(
      path.join(backgroundDir, "runtime-growth.bin"),
      "w",
    );
    fs.ftruncateSync(backgroundFd, 121 * 1024 * 1024);
    fs.closeSync(backgroundFd);

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
      /function server-agent-background is .* over the 120\.0MB budget/,
    );
  });

  it("caps combined browser and ffmpeg allowances below Netlify's hard limit", () => {
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd, { emitBackground: false });
    const serverDir = path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server",
    );
    const chromiumDir = path.join(
      serverDir,
      "node_modules",
      "@sparticuz",
      "chromium",
      "bin",
    );
    fs.mkdirSync(chromiumDir, { recursive: true });
    const chromiumFd = fs.openSync(path.join(chromiumDir, "chromium.br"), "w");
    fs.ftruncateSync(chromiumFd, 85 * 1024 * 1024);
    fs.closeSync(chromiumFd);

    const ffmpegDir = path.join(serverDir, "node_modules", "ffmpeg-static");
    fs.mkdirSync(ffmpegDir, { recursive: true });
    const ffmpegFd = fs.openSync(path.join(ffmpegDir, "ffmpeg"), "w");
    fs.ftruncateSync(ffmpegFd, 76 * 1024 * 1024);
    fs.closeSync(ffmpegFd);

    const baseFd = fs.openSync(path.join(serverDir, "runtime-growth.bin"), "w");
    fs.ftruncateSync(baseFd, 90 * 1024 * 1024);
    fs.closeSync(baseFd);

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
      /over the 240\.0MB budget/,
    );
  });

  it("passes workspace deploy output with client assets under the normalized app base path", () => {
    process.env.AGENT_NATIVE_WORKSPACE = "1";
    process.env.APP_BASE_PATH = " //dispatch// ";
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd);
    fs.mkdirSync(path.join(cwd, "dist", "dispatch"), { recursive: true });
    fs.renameSync(
      path.join(cwd, "dist", "assets"),
      path.join(cwd, "dist", "dispatch", "assets"),
    );

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).not.toThrow();
  });

  it("fails workspace deploy output without client assets under the app base path", () => {
    process.env.AGENT_NATIVE_WORKSPACE = "1";
    process.env.APP_BASE_PATH = "/dispatch";
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd);

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
      /dist\/dispatch\/assets is missing hashed client assets/,
    );
  });

  it("removes the incompatible default-function rewrite while keeping real redirects", () => {
    const cwd = setupNetlifyOutput();
    const redirectsPath = path.join(cwd, "dist", "_redirects");
    fs.writeFileSync(
      redirectsPath,
      [
        "https://images.agent-native.com/* https://assets.agent-native.com/:splat 301!",
        "# Generated by agent-native build for Netlify single-template deploys",
        "# Static files are served first; dynamic routes fall through to the server function.",
        "/* /.netlify/functions/server 200",
        "",
      ].join("\n"),
    );

    writeSingleTemplateNetlifyRedirects(cwd);

    const redirects = fs.readFileSync(redirectsPath, "utf-8");
    expect(redirects).toContain(
      "https://images.agent-native.com/* https://assets.agent-native.com/:splat 301!",
    );
    expect(redirects).not.toContain("/* /.netlify/functions/server 200");
  });

  it("fails deploy output that still rewrites to the removed default function URL", () => {
    const cwd = setupNetlifyOutput();
    writeSingleTemplateNetlifyRedirects(cwd);
    fs.writeFileSync(
      path.join(cwd, "dist", "_redirects"),
      "/* /.netlify/functions/server 200\n",
    );

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
      /must not contain "\/\* \/\.netlify\/functions\/server 200"/,
    );
  });

  it("fails deploy output that would publish without preferStatic true", () => {
    const cwd = setupNetlifyOutput();
    writeSingleTemplateNetlifyRedirects(cwd);
    const entry = fs.readFileSync(serverEntryPath(cwd), "utf8");
    fs.writeFileSync(
      serverEntryPath(cwd),
      entry.replace("preferStatic: true", "preferStatic: false"),
    );

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
      /preferStatic: true/,
    );
  });

  it("fails deploy output with a bare Yjs runtime import", () => {
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd);
    const collabChunk = path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server",
      "_chunks",
      "collab.mjs",
    );
    fs.mkdirSync(path.dirname(collabChunk), { recursive: true });
    fs.writeFileSync(collabChunk, 'import * as Y from "yjs";\nexport { Y };\n');

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
      /leaves yjs as a runtime import/,
    );
  });

  function writeIngestionPackage(
    directory: string,
    source = "export {};\n",
  ): void {
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(
      path.join(directory, "package.json"),
      JSON.stringify({ main: "index.js" }),
    );
    fs.writeFileSync(path.join(directory, "index.js"), source);
  }

  it("accepts ingestion imports and their transitive imports shipped in the server function", () => {
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd);
    const serverDir = path.dirname(serverEntryPath(cwd));
    writeIngestionPackage(
      path.join(serverDir, "node_modules", "officeparser"),
      'import zip from "jszip";\nexport { zip };\n',
    );
    writeIngestionPackage(path.join(serverDir, "node_modules", "jszip"));
    fs.writeFileSync(
      path.join(serverDir, "parser.mjs"),
      'export const parser = import("officeparser");\n',
    );

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).not.toThrow();
  });

  it("surfaces an unreadable parser manifest instead of reporting it as unshipped", () => {
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd);
    const serverDir = path.dirname(serverEntryPath(cwd));
    const parserDir = path.join(serverDir, "node_modules", "officeparser");
    writeIngestionPackage(parserDir);
    fs.writeFileSync(path.join(parserDir, "package.json"), "{ invalid json");
    fs.writeFileSync(
      path.join(serverDir, "parser.mjs"),
      'export const parser = import("officeparser");\n',
    );

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
      expect.objectContaining({ code: "ERR_INVALID_PACKAGE_CONFIG" }),
    );
  });

  it("rejects a missing transitive parser import despite its parent being shipped", () => {
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd);
    const serverDir = path.dirname(serverEntryPath(cwd));
    writeIngestionPackage(
      path.join(serverDir, "node_modules", "officeparser"),
      'import zip from "jszip";\nexport { zip };\n',
    );
    fs.writeFileSync(
      path.join(serverDir, "parser.mjs"),
      'export const parser = import("officeparser");\n',
    );

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
      /jszip .*not shipped inside the server bundle/,
    );
  });

  it("rejects a missing parser subpath even when the package entry is shipped", () => {
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd);
    const serverDir = path.dirname(serverEntryPath(cwd));
    writeIngestionPackage(path.join(serverDir, "node_modules", "pdfjs-dist"));
    fs.writeFileSync(
      path.join(serverDir, "parser.mjs"),
      'export const parser = import("pdfjs-dist/legacy/build/pdf.mjs");\n',
    );

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
      /pdfjs-dist\/legacy\/build\/pdf.mjs is not shipped/,
    );
  });

  it.each(["ancestor node_modules", "symlink"])(
    "rejects parser resolution escaping the function through %s",
    (escape) => {
      const cwd = setupNetlifyOutput();
      prepareSingleTemplateNetlifyOutput(cwd);
      const serverDir = path.dirname(serverEntryPath(cwd));
      const outsidePackage = path.join(cwd, "node_modules", "officeparser");
      writeIngestionPackage(outsidePackage);
      if (escape === "symlink") {
        const shippedModules = path.join(serverDir, "node_modules");
        fs.mkdirSync(shippedModules, { recursive: true });
        fs.symlinkSync(
          outsidePackage,
          path.join(shippedModules, "officeparser"),
          "dir",
        );
      }
      fs.writeFileSync(
        path.join(serverDir, "parser.mjs"),
        'export const parser = import("officeparser");\n',
      );

      expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
        /officeparser .*not shipped inside the server bundle/,
      );
    },
  );

  it("fails deploy output with bare ingestion runtime imports", () => {
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd);
    const ingestionChunk = path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server",
      "_chunks",
      "pptx.mjs",
    );
    fs.mkdirSync(path.dirname(ingestionChunk), { recursive: true });
    fs.writeFileSync(
      ingestionChunk,
      "export const dependencies = Promise.all([import(`jszip`), import(`fast-xml-parser`)]);\n",
    );

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
      /leaves ingestion dependencies as runtime imports: jszip .*fast-xml-parser|leaves ingestion dependencies as runtime imports: fast-xml-parser .*jszip/,
    );
  });

  it("fails deploy output with bare PDF runtime subpath imports", () => {
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd);
    const ingestionChunk = path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server",
      "_chunks",
      "pdf.mjs",
    );
    fs.mkdirSync(path.dirname(ingestionChunk), { recursive: true });
    fs.writeFileSync(
      ingestionChunk,
      'export const dependencies = Promise.all([import("pdf-parse/worker"), import("pdfjs-dist/legacy/build/pdf.mjs")]);\n',
    );

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
      /leaves ingestion dependencies as runtime imports: pdf-parse .*pdfjs-dist|leaves ingestion dependencies as runtime imports: pdfjs-dist .*pdf-parse/,
    );
  });

  it("fails deploy output with bare Office parser runtime imports", () => {
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd);
    const ingestionChunk = path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server",
      "_chunks",
      "office.mjs",
    );
    fs.mkdirSync(path.dirname(ingestionChunk), { recursive: true });
    fs.writeFileSync(
      ingestionChunk,
      'export const dependency = import("officeparser");\n',
    );

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
      /leaves ingestion dependencies as runtime imports: officeparser/,
    );
  });

  it("fails deploy output wired to Nitro's private tree-shaken Yjs chunk", () => {
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd);
    const serverChunk = path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server",
      "_chunks",
      "server3.mjs",
    );
    fs.mkdirSync(path.dirname(serverChunk), { recursive: true });
    fs.writeFileSync(
      serverChunk,
      'import { Text } from "../_libs/yjs.mjs";\nexport { Text };\n',
    );

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
      /internal tree-shaken _libs\/yjs\.mjs/,
    );
  });

  it("fails deploy output containing the Vitest test runtime", () => {
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd);
    const serverChunk = path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server",
      "_chunks",
      "server.mjs",
    );
    fs.mkdirSync(path.dirname(serverChunk), { recursive: true });
    fs.writeFileSync(
      serverChunk,
      'const runtime = "@vitest/runner"; export { runtime };\n',
    );

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
      /contains Vitest test runtime code/,
    );
  });

  it("runs the esbuild JavaScript launcher through Node on Windows", () => {
    const command = resolveEsbuildCommand("win32");

    expect(command.executable).toBe(process.execPath);
    expect(command.args).toHaveLength(1);
    expect(command.args[0].split(path.sep).join("/")).toMatch(
      /esbuild\/bin\/esbuild$/,
    );
  });

  it("runs the native esbuild binary directly on non-Windows platforms", () => {
    const command = resolveEsbuildCommand("linux");

    expect(command.executable.split(path.sep).join("/")).toMatch(
      /esbuild\/bin\/esbuild$/,
    );
    expect(command.args).toEqual([]);
  });

  it("bypasses the command processor for Windows paths and arguments", () => {
    const root = fs.mkdtempSync(
      path.join(os.tmpdir(), "esbuild & package (test)-"),
    );
    const packageJson = path.join(root, "package.json");
    const bin = path.join(root, "bin", "esbuild");
    fs.mkdirSync(path.dirname(bin), { recursive: true });
    fs.writeFileSync(packageJson, "{}\n");
    fs.writeFileSync(bin, "console.log(process.argv[2]);\n");

    try {
      const command = resolveEsbuildCommand("win32", () => packageJson);
      const argument = "C:\\build & output (test)\\entry.js";
      const output = execFileSync(
        command.executable,
        [...command.args, argument],
        { encoding: "utf8" },
      ).trim();

      expect(command).toEqual({ executable: process.execPath, args: [bin] });
      expect(output).toBe(argument);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it("fails clearly when the esbuild dependency cannot be resolved", () => {
    expect(() =>
      resolveEsbuildCommand("win32", () => {
        throw new Error("missing");
      }),
    ).toThrow(/Could not resolve the esbuild dependency/);
  });

  it("rejects Vercel function links outside the build output", () => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "an-vercel-link-"));
    dirs.push(cwd);
    const output = path.join(cwd, "output");
    const functions = path.join(output, "functions");
    const outside = path.join(cwd, "outside");
    fs.mkdirSync(functions, { recursive: true });
    fs.mkdirSync(outside);
    fs.symlinkSync(outside, path.join(functions, "escape.func"), "dir");
    expect(() => prepareVercelFunctionOutputs(output, cwd)).toThrow(
      /leaves output/,
    );
    expect(
      fs.lstatSync(path.join(functions, "escape.func")).isSymbolicLink(),
    ).toBe(true);
  });

  it("prepares copied and linked Vercel functions for deployment", () => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "an-vercel-yjs-"));
    dirs.push(cwd);
    const output = path.join(cwd, ".vercel", "output");
    const functions = path.join(output, "functions");
    const base = path.join(functions, "__server.func");
    const copied = path.join(functions, "custom.func");
    fs.mkdirSync(base, { recursive: true });
    fs.writeFileSync(
      path.join(base, "index.mjs"),
      'import * as Y from "yjs"; export { Y };',
    );
    fs.cpSync(base, copied, { recursive: true });
    const linked = path.join(functions, "linked.func");
    fs.symlinkSync(base, linked, "dir");
    prepareVercelFunctionOutputs(output, cwd);
    for (const dir of [base, copied, linked]) {
      expect(fs.lstatSync(dir).isSymbolicLink()).toBe(false);
      expect(fs.readFileSync(path.join(dir, "index.mjs"), "utf8")).toContain(
        "./_libs/yjs-runtime.mjs",
      );
      expect(fs.existsSync(path.join(dir, "_libs", "yjs-runtime.mjs"))).toBe(
        true,
      );
    }
  });

  it("keeps relative links inside a linked Vercel function as written", () => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "an-vercel-inner-"));
    dirs.push(cwd);
    const output = path.join(cwd, ".vercel", "output");
    const base = path.join(output, "functions", "__server.func");
    const dep = path.join(".nitro", "dep@1.0.0");
    fs.mkdirSync(path.join(base, "node_modules", dep), { recursive: true });
    fs.writeFileSync(path.join(base, "index.mjs"), "export {};");
    fs.symlinkSync(dep, path.join(base, "node_modules", "dep"), "dir");
    const linked = path.join(output, "functions", "linked.func");
    fs.symlinkSync(base, linked, "dir");
    prepareVercelFunctionOutputs(output, cwd);
    expect(fs.lstatSync(linked).isSymbolicLink()).toBe(false);
    expect(fs.readlinkSync(path.join(linked, "node_modules", "dep"))).toBe(dep);
  });

  it("bundles one complete Yjs runtime for every serverless consumer", async () => {
    const cwd = setupNetlifyOutput();
    const serverDir = path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server",
    );
    const collabChunk = path.join(serverDir, "_chunks", "collab.mjs");
    const editorChunk = path.join(serverDir, "_chunks", "editor.mjs");
    const nitroChunk = path.join(serverDir, "_chunks", "nitro-yjs.mjs");
    fs.mkdirSync(path.dirname(collabChunk), { recursive: true });
    fs.writeFileSync(
      collabChunk,
      'import * as Y from "yjs";\nexport { Y };\nexport const doc = new Y.Doc();\n',
    );
    fs.writeFileSync(
      editorChunk,
      'import { Text, UndoManager } from "yjs";\nexport { Text, UndoManager };\n',
    );
    fs.writeFileSync(
      nitroChunk,
      'import { Text } from "../_libs/yjs.mjs";\nexport { Text };\n',
    );

    expect(bundleYjsRuntimeForServerlessOutput(serverDir, cwd)).toEqual([
      collabChunk,
      editorChunk,
    ]);
    const runtime = fs.readFileSync(
      path.join(serverDir, "_libs", "yjs-runtime.mjs"),
      "utf-8",
    );
    expect(runtime).toMatch(/Text/);
    expect(runtime).toMatch(/UndoManager/);
    expect(fs.readFileSync(collabChunk, "utf-8")).toContain(
      'from "../_libs/yjs-runtime.mjs"',
    );
    expect(fs.readFileSync(editorChunk, "utf-8")).toContain(
      'from "../_libs/yjs-runtime.mjs"',
    );
    expect(fs.readFileSync(nitroChunk, "utf-8")).toContain(
      'from "../_libs/yjs-runtime.mjs"',
    );
    const [collab, editor] = await Promise.all([
      import(`${pathToFileURL(collabChunk).href}?t=${Date.now()}`),
      import(`${pathToFileURL(editorChunk).href}?t=${Date.now()}`),
    ]);
    expect(collab.Y.Text).toBe(editor.Text);
    expect(collab.doc.getText("x")).toBeInstanceOf(editor.Text);
    prepareSingleTemplateNetlifyOutput(cwd);
    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).not.toThrow();
  });

  it("routes mixed Node Yjs consumers through one runtime module", async () => {
    const cwd = fs.mkdtempSync(path.join(process.cwd(), ".tmp-node-yjs-"));
    dirs.push(cwd);
    const serverDir = path.join(cwd, ".output", "server");
    const collabChunk = path.join(serverDir, "_chunks", "collab.mjs");
    const bundledChunk = path.join(serverDir, "server.mjs");
    fs.mkdirSync(path.dirname(collabChunk), { recursive: true });
    fs.mkdirSync(path.join(serverDir, "_libs"), { recursive: true });
    fs.writeFileSync(path.join(serverDir, "_libs", "yjs.mjs"), "export {};");
    fs.writeFileSync(collabChunk, 'import * as Y from "yjs";\nexport { Y };\n');
    fs.writeFileSync(
      bundledChunk,
      'import { Text } from "./_libs/yjs.mjs";\nexport { Text };\n',
    );

    expect(bundleYjsRuntimeForServerlessOutput(serverDir, cwd)).toEqual([
      collabChunk,
    ]);
    expect(
      fs.existsSync(path.join(serverDir, "_libs", "yjs-runtime.mjs")),
    ).toBe(true);
    expect(fs.readFileSync(collabChunk, "utf8")).toContain(
      'from "../_libs/yjs-runtime.mjs"',
    );
    expect(fs.readFileSync(bundledChunk, "utf8")).toContain(
      'from "./_libs/yjs-runtime.mjs"',
    );
    const [collab, bundled] = await Promise.all([
      import(`${pathToFileURL(collabChunk).href}?t=${Date.now()}`),
      import(`${pathToFileURL(bundledChunk).href}?t=${Date.now()}`),
    ]);
    expect(collab.Y.Text).toBe(bundled.Text);
  });

  it("rejects unsupported Yjs subpath imports instead of rewriting their semantics", () => {
    const cwd = setupNetlifyOutput();
    const serverDir = path.join(
      cwd,
      ".netlify",
      "functions-internal",
      "server",
    );
    const collabChunk = path.join(serverDir, "_chunks", "collab.mjs");
    fs.mkdirSync(path.dirname(collabChunk), { recursive: true });
    fs.writeFileSync(
      collabChunk,
      'import * as Y from "yjs/src/index.js";\nexport { Y };\n',
    );

    expect(() => bundleYjsRuntimeForServerlessOutput(serverDir, cwd)).toThrow(
      /unsupported yjs subpath imports/,
    );
  });

  it("fails deploy output that would publish without client assets in dist", () => {
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd);
    fs.rmSync(path.join(cwd, "dist", "assets"), {
      recursive: true,
      force: true,
    });

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
      /dist\/assets is missing hashed client assets/,
    );
  });

  it("fails deploy output that would publish without the server catch-all", () => {
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd);
    const entry = fs.readFileSync(serverEntryPath(cwd), "utf8");
    fs.writeFileSync(
      serverEntryPath(cwd),
      entry.replace('  path: "/*",\n', ""),
    );

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
      /missing the "\/\*" catch-all/,
    );
  });

  it("fails when durable background is enabled but the Netlify background function is missing", () => {
    process.env.AGENT_CHAT_DURABLE_BACKGROUND = "true";
    const cwd = setupNetlifyOutput();
    prepareSingleTemplateNetlifyOutput(cwd, { emitBackground: false });

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).toThrow(
      /durable background is enabled/,
    );
  });

  it("passes durable-background deploy output after the background function is emitted", () => {
    process.env.AGENT_CHAT_DURABLE_BACKGROUND = "true";
    const cwd = setupNetlifyOutput();

    emitSingleTemplateNetlifyBackgroundFunction(cwd);
    prepareSingleTemplateNetlifyOutput(cwd);

    expect(() => assertSingleTemplateNetlifyBuildOutput(cwd)).not.toThrow();
  });
});

describe("pruneSsrIslandFromRewritingClone", () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "ssr-island-"));
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const REWRITING_ENTRY =
    'const url = new URL(req.url);\nurl.pathname = "/_x";\n';

  function scaffold(): void {
    fs.writeFileSync(
      path.join(dir, "main.mjs"),
      'import "./_...page_.get.mjs";\nimport "./_process-run.mjs";\n',
    );
    fs.writeFileSync(
      path.join(dir, "_process-run.mjs"),
      "export const run = () => import(`./keep.mjs`);\n",
    );
    fs.writeFileSync(path.join(dir, "keep.mjs"), "export default 1;\n");
    fs.writeFileSync(
      path.join(dir, "_...page_.get.mjs"),
      'import "./page-only.mjs";\n',
    );
    fs.writeFileSync(path.join(dir, "page-only.mjs"), "export default 2;\n");
  }

  it("drops the page island and keeps what the background entry still reaches", () => {
    scaffold();

    pruneSsrIslandFromRewritingClone(dir, REWRITING_ENTRY);

    expect(fs.existsSync(path.join(dir, "_...page_.get.mjs"))).toBe(false);
    expect(fs.existsSync(path.join(dir, "page-only.mjs"))).toBe(false);
    expect(fs.existsSync(path.join(dir, "main.mjs"))).toBe(true);
    expect(fs.existsSync(path.join(dir, "keep.mjs"))).toBe(true);
  });

  it("refuses to prune a clone whose entry does not rewrite the pathname", () => {
    scaffold();

    expect(() =>
      pruneSsrIslandFromRewritingClone(dir, "export default handler;\n"),
    ).toThrow(/rewrites url\.pathname/);
  });

  it("prunes nothing when a relative dynamic import cannot be resolved", () => {
    scaffold();
    fs.writeFileSync(
      path.join(dir, "_process-run.mjs"),
      "export const run = (n) => import(`./${n}.mjs`);\n",
    );

    expect(pruneSsrIslandFromRewritingClone(dir, REWRITING_ENTRY)).toBe(0);
    expect(fs.existsSync(path.join(dir, "page-only.mjs"))).toBe(true);
  });
});

describe("pruneBrowserRuntimeFromNonAgentClone", () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "browser-prune-"));
    for (const pkg of [
      path.join(dir, "node_modules", "@sparticuz", "chromium-min"),
      path.join(dir, "node_modules", "playwright-core"),
    ]) {
      fs.mkdirSync(pkg, { recursive: true });
      fs.writeFileSync(path.join(pkg, "package.json"), "{}");
      fs.writeFileSync(path.join(pkg, "index.js"), "x".repeat(1024));
    }
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("drops the browser runtime from a scheduled sweep clone", () => {
    const freed = pruneBrowserRuntimeFromNonAgentClone(
      dir,
      'const url = new URL(req.url);\nurl.pathname = "/api/dashboard-report-sweep";\n',
    );

    expect(freed).toBeGreaterThan(0);
    expect(fs.existsSync(path.join(dir, "node_modules", "@sparticuz"))).toBe(
      false,
    );
  });

  it("refuses a clone whose entry can reach an agent turn", () => {
    expect(() =>
      pruneBrowserRuntimeFromNonAgentClone(
        dir,
        'url.pathname = "/_agent-native/agent-chat/_process-run";\n',
      ),
    ).toThrow(/agent-capable route/);
    expect(fs.existsSync(path.join(dir, "node_modules", "@sparticuz"))).toBe(
      true,
    );
  });

  it("refuses a clone that does not rewrite the pathname at all", () => {
    expect(() =>
      pruneBrowserRuntimeFromNonAgentClone(dir, "export default handler;\n"),
    ).toThrow(/rewrites url\.pathname/);
  });
});
describe("serverless bundle trimming", () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "trim-"));
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("strips declaration files, which no runtime resolver reads", () => {
    const pkg = path.join(dir, "node_modules", "some-pkg");
    fs.mkdirSync(pkg, { recursive: true });
    fs.writeFileSync(path.join(pkg, "index.js"), "module.exports = 1;\n");
    fs.writeFileSync(path.join(pkg, "index.d.ts"), "export default 1;\n");

    pruneServerlessFunctionDeadWeight(dir);

    expect(fs.existsSync(path.join(pkg, "index.d.ts"))).toBe(false);
    expect(fs.existsSync(path.join(pkg, "index.js"))).toBe(true);
  });
});

describe("Node preset external SSR runtime output", { timeout: 60_000 }, () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const directory of dirs.splice(0)) {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });

  it("limits the newly covered Node-family presets to undici", () => {
    for (const preset of ["node", "node-server", "koyeb", "render_com"]) {
      expect(shouldCopyOnlyUndiciForPreset(preset)).toBe(true);
    }
    for (const preset of [
      "netlify",
      "vercel",
      "aws-lambda",
      "aws_amplify",
      "cloudflare_module",
    ]) {
      expect(shouldCopyOnlyUndiciForPreset(preset)).toBe(false);
    }
  });

  it("copies nothing for presets that bundle the runtime instead", () => {
    const root = fs.mkdtempSync(
      path.join(os.tmpdir(), "agent-native-bundled-runtime-"),
    );
    dirs.push(root);
    const serverDir = path.join(root, "server");
    fs.mkdirSync(serverDir, { recursive: true });
    fs.writeFileSync(
      path.join(serverDir, "chunk.mjs"),
      "await import(`undici`);\n",
    );

    copyPresetRuntimePackages("cloudflare_module", serverDir, root, () => null);

    expect(fs.existsSync(path.join(serverDir, "node_modules"))).toBe(false);
  });

  it("resolves undici from Core's dependency, not the workspace", () => {
    const root = fs.mkdtempSync(
      path.join(os.tmpdir(), "agent-native-core-undici-"),
    );
    dirs.push(root);
    const coreUndici = path.join(root, "core", "node_modules", "undici");
    fs.mkdirSync(coreUndici, { recursive: true });
    fs.writeFileSync(
      path.join(coreUndici, "package.json"),
      JSON.stringify({ name: "undici", version: "7.28.0" }),
    );

    expect(
      resolveCoreUndiciPackageDir((specifier) => {
        if (specifier !== "undici/package.json") {
          throw new Error(`unexpected specifier: ${specifier}`);
        }
        return path.join(coreUndici, "package.json");
      }),
    ).toBe(coreUndici);
    expect(
      resolveCoreUndiciPackageDir(() => {
        throw new Error("not installed");
      }),
    ).toBe(null);
  });

  const writePackage = (dir: string, manifest: Record<string, unknown>) => {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({ main: "index.js", ...manifest }),
    );
    fs.writeFileSync(path.join(dir, "index.js"), "module.exports = {};\n");
  };
  const copiedManifest = (serverDir: string, packageName: string) =>
    JSON.parse(
      fs.readFileSync(
        path.join(
          serverDir,
          "node_modules",
          ...packageName.split("/"),
          "package.json",
        ),
        "utf-8",
      ),
    );
  const undiciFixture = (prefix: string) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
    dirs.push(root);
    const coreUndici = path.join(root, "core", "node_modules", "undici");
    writePackage(coreUndici, { name: "undici", version: "7.28.0" });
    const app = path.join(root, "app");
    fs.mkdirSync(path.join(app, "node_modules"), { recursive: true });
    const server = (name: string) => {
      const serverDir = path.join(root, name);
      fs.mkdirSync(serverDir, { recursive: true });
      fs.writeFileSync(
        path.join(serverDir, "chunk.mjs"),
        'const specifier = "@agent-native/core-undici";\nconst fallback = "undici";\n',
      );
      return serverDir;
    };
    return { root, coreUndici, app, server };
  };
  const undiciAboveTempFolder = (() => {
    for (let dir = path.resolve(os.tmpdir()); ; dir = path.dirname(dir)) {
      if (fs.existsSync(path.join(dir, "node_modules", "undici"))) return true;
      if (path.dirname(dir) === dir) return false;
    }
  })();

  it("copies the app's own undici to the plain path", () => {
    const { coreUndici, app, server } = undiciFixture(
      "agent-native-plain-undici-",
    );
    writePackage(path.join(app, "node_modules", "undici"), {
      name: "undici",
      version: "6.21.0",
    });
    const serverDir = server("server");

    copyPresetRuntimePackages("node", serverDir, app, () => coreUndici);

    expect(copiedManifest(serverDir, "undici").version).toBe("6.21.0");
    expect(copiedManifest(serverDir, "@agent-native/core-undici").version).toBe(
      "7.28.0",
    );
  });

  it("copies a linked app undici with the dependencies beside its real path", () => {
    const { root, coreUndici, app, server } = undiciFixture(
      "agent-native-linked-undici-",
    );
    const store = path.join(root, "store", "node_modules");
    writePackage(path.join(store, "undici"), {
      name: "undici",
      version: "5.29.0",
      dependencies: { "@fastify/busboy": "^2.0.0" },
    });
    writePackage(path.join(store, "@fastify", "busboy"), {
      name: "@fastify/busboy",
      version: "2.1.1",
    });
    fs.symlinkSync(
      path.join(store, "undici"),
      path.join(app, "node_modules", "undici"),
      "junction",
    );
    const serverDir = server("server");

    copyPresetRuntimePackages("node", serverDir, app, () => coreUndici);

    expect(copiedManifest(serverDir, "undici").version).toBe("5.29.0");
    expect(copiedManifest(serverDir, "@fastify/busboy").version).toBe("2.1.1");
  });

  it("copies an npm-aliased app undici and keeps an aliased one already traced", () => {
    const { coreUndici, app, server } = undiciFixture(
      "agent-native-aliased-undici-",
    );
    writePackage(path.join(app, "node_modules", "undici"), {
      name: "undici-fork",
      version: "6.0.0",
    });

    const serverDir = server("server");
    fs.writeFileSync(path.join(serverDir, "package.json"), "{}\n");
    copyPresetRuntimePackages("node", serverDir, app, () => coreUndici);
    expect(copiedManifest(serverDir, "undici")).toMatchObject({
      name: "undici-fork",
      version: "6.0.0",
    });
    expect(
      JSON.parse(fs.readFileSync(path.join(serverDir, "package.json"), "utf-8"))
        .dependencies,
    ).toEqual({ undici: "npm:undici-fork@6.0.0" });

    const tracedServer = server("traced-server");
    writePackage(path.join(tracedServer, "node_modules", "undici"), {
      name: "undici-fork",
      version: "5.0.0",
    });
    copyPresetRuntimePackages("node", tracedServer, app, () => coreUndici);
    expect(copiedManifest(tracedServer, "undici").version).toBe("5.0.0");
    expect(
      copiedManifest(tracedServer, "@agent-native/core-undici").version,
    ).toBe("7.28.0");
  });

  // oracle-change: a new test, skipped when a node_modules/undici above the temp folder would stand in for the app's own and hide the fallback.
  it.skipIf(undiciAboveTempFolder)(
    "falls back to Core's undici when the app has none",
    () => {
      const { coreUndici, app, server } = undiciFixture(
        "agent-native-fallback-undici-",
      );
      const serverDir = server("server");

      copyPresetRuntimePackages("node", serverDir, app, () => coreUndici);

      expect(copiedManifest(serverDir, "undici").version).toBe("7.28.0");
      expect(
        copiedManifest(serverDir, "@agent-native/core-undici").version,
      ).toBe("7.28.0");
    },
  );

  it("fails the Node copy when Core's undici cannot be resolved", () => {
    const root = fs.mkdtempSync(
      path.join(os.tmpdir(), "agent-native-core-undici-missing-"),
    );
    dirs.push(root);
    const serverDir = path.join(root, "server");
    fs.mkdirSync(serverDir, { recursive: true });
    fs.writeFileSync(
      path.join(serverDir, "chunk.mjs"),
      'const specifier = "@agent-native/core-undici";\n',
    );

    expect(() =>
      copyPresetRuntimePackages("node", serverDir, root, () => null),
    ).toThrow(/Could not resolve undici from @agent-native\/core/);
  });

  it("copies Core's undici through the Node copy step and loads it from the emitted output", async () => {
    const workspace = fs.mkdtempSync(
      path.join(os.tmpdir(), "agent-native-node-undici-"),
    );
    dirs.push(workspace);

    const appUndici = path.join(workspace, "node_modules", "undici");
    fs.mkdirSync(appUndici, { recursive: true });
    fs.writeFileSync(
      path.join(appUndici, "package.json"),
      `${JSON.stringify({
        name: "undici",
        version: "1.0.0-app",
        type: "module",
        main: "index.js",
      })}\n`,
    );
    fs.writeFileSync(
      path.join(appUndici, "index.js"),
      'export const undiciMarker = "from-app-workspace";\n',
    );
    const appReactDom = path.join(workspace, "node_modules", "react-dom");
    fs.mkdirSync(appReactDom, { recursive: true });
    fs.writeFileSync(
      path.join(appReactDom, "package.json"),
      JSON.stringify({ name: "react-dom", version: "1.0.0" }),
    );

    const coreUndici = path.join(workspace, "core", "node_modules", "undici");
    fs.mkdirSync(coreUndici, { recursive: true });
    fs.writeFileSync(
      path.join(coreUndici, "package.json"),
      `${JSON.stringify({
        name: "undici",
        version: "7.28.0",
        type: "module",
        main: "index.js",
      })}\n`,
    );
    fs.writeFileSync(
      path.join(coreUndici, "index.js"),
      'export const undiciMarker = "from-core-dependency";\n',
    );

    const appDir = path.join(workspace, "app");
    const routesDir = path.join(appDir, "server", "routes");
    fs.mkdirSync(routesDir, { recursive: true });
    fs.writeFileSync(
      path.join(routesDir, "index.ts"),
      'export default defineEventHandler(() => "ok");\n',
    );

    const { build, createNitro, prepare } = await import("nitro/builder");
    const nitro = await createNitro({
      rootDir: appDir,
      preset: "node",
      dev: false,
      minify: false,
      noExternals: true,
      serverDir: "./server",
      rolldownConfig: nitroServerRolldownConfigForPreset("node"),
    });
    try {
      await runNitroBuildPipeline({
        nitro,
        hooks: {
          prepare: async (instance) => {
            await prepare(instance);
          },
          copyPublicAssets: async () => {},
          nitroBuild: async (instance) => {
            await build(instance);
            fs.writeFileSync(
              path.join(
                instance.options.output.serverDir,
                "undici-runtime.mjs",
              ),
              'const coreUndiciSpecifier = "@agent-native/core-undici";\n' +
                "export const { undiciMarker } = await import(" +
                "/* @vite-ignore */ coreUndiciSpecifier);\n",
            );
            fs.writeFileSync(
              path.join(instance.options.output.serverDir, "ssr-runtime.mjs"),
              'export * from "react-dom";\n',
            );
          },
        },
        clientDir: path.join(appDir, "build", "client"),
        publicOutputDir: undefined,
        appBasePath: "",
        cwd: appDir,
      });

      const serverDir = nitro.options.output.serverDir;
      copyPresetRuntimePackages("node", serverDir, appDir, () => coreUndici);

      const copied = path.join(
        serverDir,
        "node_modules",
        "@agent-native",
        "core-undici",
      );
      const manifest = JSON.parse(
        fs.readFileSync(path.join(copied, "package.json"), "utf-8"),
      );
      expect(manifest.name).toBe("undici");
      expect(manifest.version).toBe("7.28.0");
      expect(fs.readFileSync(path.join(copied, "index.js"), "utf-8")).toContain(
        "from-core-dependency",
      );
      expect(
        fs.readFileSync(path.join(copied, "index.js"), "utf-8"),
      ).not.toContain("from-app-workspace");
      expect(
        JSON.parse(
          fs.readFileSync(
            path.join(serverDir, "node_modules", "undici", "package.json"),
            "utf-8",
          ),
        ).version,
      ).toBe("1.0.0-app");
      expect(
        fs.existsSync(path.join(serverDir, "node_modules", "react-dom")),
      ).toBe(false);

      fs.rmSync(appUndici, { recursive: true, force: true });
      fs.rmSync(coreUndici, { recursive: true, force: true });
      const requireFromOutput = createRequire(
        path.join(serverDir, "index.mjs"),
      );
      expect(requireFromOutput.resolve("@agent-native/core-undici")).toContain(
        path.join("node_modules", "@agent-native", "core-undici"),
      );
      const entrypoint = path.join(serverDir, "load-undici.mjs");
      fs.writeFileSync(
        entrypoint,
        'export const { undiciMarker } = await import("@agent-native/core-undici");\n',
      );
      const runtime = await import(pathToFileURL(entrypoint).href);
      expect(runtime.undiciMarker).toBe("from-core-dependency");

      const appEntrypoint = path.join(serverDir, "load-app-undici.mjs");
      fs.writeFileSync(
        appEntrypoint,
        'export const { undiciMarker } = await import("undici");\n',
      );
      const appRuntime = await import(pathToFileURL(appEntrypoint).href);
      expect(appRuntime.undiciMarker).toBe("from-app-workspace");
    } finally {
      await nitro.close();
    }
  });

  it("keeps the full SSR package copy for serverless presets", () => {
    const root = fs.mkdtempSync(
      path.join(os.tmpdir(), "agent-native-serverless-ssr-"),
    );
    dirs.push(root);
    for (const name of ["undici", "react-dom"]) {
      const dir = path.join(root, "node_modules", name);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(
        path.join(dir, "package.json"),
        JSON.stringify({ name, version: "1.0.0" }),
      );
    }
    const serverDir = path.join(root, "server");
    fs.mkdirSync(serverDir, { recursive: true });
    fs.writeFileSync(
      path.join(serverDir, "package.json"),
      JSON.stringify({ name: "server-output", dependencies: {} }),
    );
    fs.writeFileSync(
      path.join(serverDir, "chunk.mjs"),
      'export * from "react-dom";\nawait import(`undici`);\n',
    );

    expect(copyInstalledExternalSsrPackages(serverDir, root)).toBe(2);
    expect(
      fs.existsSync(path.join(serverDir, "node_modules", "react-dom")),
    ).toBe(true);
    expect(fs.existsSync(path.join(serverDir, "node_modules", "undici"))).toBe(
      true,
    );
  });

  it("keeps Core's compatible undici alongside the app's traced undici in the Node output", async () => {
    const workspace = fs.mkdtempSync(
      path.join(os.tmpdir(), "agent-native-node-undici-traced-"),
    );
    dirs.push(workspace);

    const coreUndici = path.join(workspace, "core", "node_modules", "undici");
    fs.mkdirSync(coreUndici, { recursive: true });
    fs.writeFileSync(
      path.join(coreUndici, "package.json"),
      `${JSON.stringify({
        name: "undici",
        version: "7.28.0",
        type: "module",
        main: "index.js",
      })}\n`,
    );
    fs.writeFileSync(
      path.join(coreUndici, "index.js"),
      'export const undiciMarker = "from-core-dependency";\n',
    );

    const appDir = path.join(workspace, "app");
    const routesDir = path.join(appDir, "server", "routes");
    fs.mkdirSync(routesDir, { recursive: true });
    fs.writeFileSync(
      path.join(routesDir, "index.ts"),
      'export default defineEventHandler(() => "ok");\n',
    );

    const { build, createNitro, prepare } = await import("nitro/builder");
    const nitro = await createNitro({
      rootDir: appDir,
      preset: "node",
      dev: false,
      minify: false,
      noExternals: true,
      serverDir: "./server",
      rolldownConfig: nitroServerRolldownConfigForPreset("node"),
    });
    try {
      await runNitroBuildPipeline({
        nitro,
        hooks: {
          prepare: async (instance) => {
            await prepare(instance);
          },
          copyPublicAssets: async () => {},
          nitroBuild: async (instance) => {
            await build(instance);
            const tracedUndici = path.join(
              instance.options.output.serverDir,
              "node_modules",
              "undici",
            );
            fs.mkdirSync(tracedUndici, { recursive: true });
            fs.writeFileSync(
              path.join(tracedUndici, "package.json"),
              `${JSON.stringify({
                name: "undici",
                version: "6.21.0-app",
                type: "module",
                main: "index.js",
              })}\n`,
            );
            fs.writeFileSync(
              path.join(tracedUndici, "index.js"),
              'export const undiciMarker = "from-app-traced-output";\n',
            );
            fs.writeFileSync(
              path.join(
                instance.options.output.serverDir,
                "undici-runtime.mjs",
              ),
              'const coreUndiciSpecifier = "@agent-native/core-undici";\n' +
                "export const { undiciMarker } = await import(" +
                "/* @vite-ignore */ coreUndiciSpecifier);\n",
            );
          },
        },
        clientDir: path.join(appDir, "build", "client"),
        publicOutputDir: undefined,
        appBasePath: "",
        cwd: appDir,
      });

      const serverDir = nitro.options.output.serverDir;
      copyPresetRuntimePackages("node", serverDir, workspace, () => coreUndici);

      const appUndici = path.join(serverDir, "node_modules", "undici");
      expect(
        JSON.parse(
          fs.readFileSync(path.join(appUndici, "package.json"), "utf-8"),
        ).version,
      ).toBe("6.21.0-app");
      expect(
        fs.readFileSync(path.join(appUndici, "index.js"), "utf-8"),
      ).toContain("from-app-traced-output");
      expect(
        fs.readFileSync(path.join(appUndici, "index.js"), "utf-8"),
      ).not.toContain("from-core-dependency");

      const coreUndiciCopy = path.join(
        serverDir,
        "node_modules",
        "@agent-native",
        "core-undici",
      );
      expect(
        JSON.parse(
          fs.readFileSync(path.join(coreUndiciCopy, "package.json"), "utf-8"),
        ).version,
      ).toBe("7.28.0");
      expect(
        fs.readFileSync(path.join(coreUndiciCopy, "index.js"), "utf-8"),
      ).toContain("from-core-dependency");

      const coreEntry = path.join(serverDir, "load-core-undici.mjs");
      fs.writeFileSync(
        coreEntry,
        'export const { undiciMarker } = await import("@agent-native/core-undici");\n',
      );
      const coreRuntime = await import(pathToFileURL(coreEntry).href);
      expect(coreRuntime.undiciMarker).toBe("from-core-dependency");

      const appEntry = path.join(serverDir, "load-app-undici.mjs");
      fs.writeFileSync(
        appEntry,
        'export const { undiciMarker } = await import("undici");\n',
      );
      const appRuntime = await import(pathToFileURL(appEntry).href);
      expect(appRuntime.undiciMarker).toBe("from-app-traced-output");
    } finally {
      await nitro.close();
    }
  });
});
