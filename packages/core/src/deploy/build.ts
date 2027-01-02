#!/usr/bin/env node

import { execFileSync } from "child_process";
import fs from "fs";
import { createRequire, isBuiltin } from "module";
import path from "path";
import { fileURLToPath } from "url";
import { runInNewContext } from "vm";

import { parse } from "@babel/parser";
import traverse, { type Binding, type NodePath } from "@babel/traverse";
import MagicString from "magic-string";
import { loadEnv } from "vite";

import {
  AGENT_BACKGROUND_FUNCTION_NAME,
  AGENT_BACKGROUND_FUNCTION_URL_PATH,
  AGENT_BACKGROUND_PROCESSOR_A2A,
  AGENT_BACKGROUND_PROCESSOR_AGENT_TEAM,
  AGENT_BACKGROUND_PROCESSOR_FIELD,
  AGENT_BACKGROUND_PROCESSOR_INTEGRATION,
  AGENT_BACKGROUND_PROCESSOR_ROUTE,
  AGENT_BACKGROUND_PROCESSOR_ROUTE_FIELD,
  AGENT_CHAT_PROCESS_RUN_PATH,
  AGENT_TEAM_PROCESS_RUN_PATH,
  isDurableBackgroundFlagExplicitlyDisabled,
} from "../agent/durable-background.js";
import { declaredEnvKeys } from "../app-config/describe.js";
import { getAppConfig } from "../app-config/index.js";
import type { AgentNativeFirstRunOnboardingMode } from "../config.js";
import { PRODUCTION_SERVER_BUILD_MARKER_ENV_VAR } from "../db/server-runtime.js";
import { CORE_UNDICI_SPECIFIER } from "../extensions/url-safety.js";
import {
  INTEGRATION_RECOVERY_RUNTIME_MARKER,
  INTEGRATION_RETRY_SWEEP_PATH,
  INTEGRATION_RETRY_SWEEP_TOKEN_SUBJECT,
  isIntegrationDurableDispatchConfigured,
} from "../integrations/integration-durable-dispatch-config.js";
import { isValidCron } from "../jobs/cron.js";
import {
  DEFAULT_IDLE_SWEEP_MAX_MINUTES,
  IDLE_AFTER_ACTIVITY_MS,
  IDLE_SWEEP_MAX_MINUTES_ENV_VAR,
  MAX_IDLE_SWEEP_MAX_MINUTES,
  NETLIFY_WAKE_MARKER_ACTIVITY_KEY,
  NETLIFY_WAKE_MARKER_IDLE_KEY,
  NETLIFY_WAKE_MARKER_IO_TIMEOUT_MS,
  NETLIFY_WAKE_MARKER_STORE,
} from "../jobs/netlify-wake-marker.js";
import {
  RECURRING_JOBS_SWEEP_PATH,
  RECURRING_JOBS_SWEEP_TOKEN_SUBJECT,
} from "../jobs/scheduler-dispatch.js";
import { findWorkspaceRoot as findAgentNativeWorkspaceRoot } from "../scripts/utils.js";
import {
  RECURRING_JOBS_BUILD_MARKER_ENV_VAR,
  resolveRecurringJobsBuildMarker,
} from "../server/agent-chat/recurring-jobs-runtime.js";
import { normalizeAppBasePath } from "../server/app-base-path.js";
import {
  frameworkSessionHintCookieName,
  resolveAuthCookieNamespace,
} from "../server/cookie-namespace.js";
import { resolveAgentNativeBuildId } from "../shared/build-id.js";
import {
  CHUNK_RECOVERY_BROWSER_CACHE_CONTROL,
  DEFAULT_SPECULATION_RULES_PATH,
  DISABLED_SSR_CACHE_HEADERS,
  resolveChunkRecoveryCacheHeaders,
  resolveSsrCacheHeaders,
  resolveSsrCacheKeyHeaders,
  resolveSsrCachePolicy,
  SSR_CACHEABLE_ERROR_STATUSES,
  SSR_MAX_AGE_HEADER,
  SSR_QUERY_CACHE_KEY_HEADER,
  ssrRouteCacheLimits,
} from "../shared/cache-control.js";
import {
  EMBED_TARGET_QUERY_PARAM,
  EMBED_TOKEN_QUERY_PARAM,
} from "../shared/embed-auth.js";
import {
  FRAMEWORK_INTERNAL_ROUTE_PREFIX,
  normalizeFrameworkRoutePrefix,
  toPublicFrameworkPath,
} from "../shared/framework-route-prefix.js";
import { mcpEmbedStaticAssetRouteRules } from "../shared/mcp-embed-headers.js";
import {
  CORE_BUNDLED_INGESTION_OPTIONAL_PEERS,
  getBundledCoreIngestionPeers,
  getMissingCoreOptionalPeers,
} from "../shared/optional-peer-ssr.js";
import {
  CHUNK_RECOVERY_PATH_SUFFIX,
  CHUNK_RECOVERY_QUERY_PARAM,
  CHUNK_RECOVERY_QUERY_VALUE,
} from "../shared/route-chunk-recovery-bootstrap.js";
import { isTruthyRuntimeValue } from "../shared/runtime-config.js";
import {
  AGENT_NATIVE_SOCIAL_IMAGE_ALT,
  AGENT_NATIVE_SOCIAL_IMAGE_CACHE_BUSTER,
  AGENT_NATIVE_SOCIAL_IMAGE_HEIGHT,
  AGENT_NATIVE_SOCIAL_IMAGE_PATH,
  AGENT_NATIVE_SOCIAL_IMAGE_TYPE,
  AGENT_NATIVE_SOCIAL_IMAGE_WIDTH,
} from "../shared/social-meta.js";
import {
  workspaceAppAudienceFromEnv,
  workspaceAppAudienceFromPackageJson,
  workspaceAppRouteAccessFromEnv,
  workspaceAppRouteAccessFromPackageJson,
} from "../shared/workspace-app-audience.js";
import { generateActionRegistryForProject } from "../vite/action-types-plugin.js";
import {
  createAgentNativeConfigContext,
  loadResolvedAgentNativeConfig,
  readAgentNativeBuildConfigMarker,
  resolveFirstRunOnboardingBuildReplacement,
  resolveHarnessBuildReplacement,
  resolveRequiredEnvBuildReplacement,
} from "../vite/agent-native-config-loader.js";
import { boundedTaskSourcePlugin } from "../vite/bounded-task-plugin.js";
import { createSentryServerSourceMapUploadPlugins } from "../vite/sentry-source-maps.js";
import {
  cloneServerBundleForFunction,
  copyDir,
  pruneSsrIslandFromRewritingClone,
  readPackageManifest,
  SERVERLESS_BROWSER_RUNTIME_PACKAGES,
} from "./function-bundle.js";
import {
  collectImmutableAssetPaths,
  IMMUTABLE_ASSET_CACHE_CONTROL,
  IMMUTABLE_ASSET_CACHE_HEADERS,
  prefixAssetPath,
} from "./immutable-assets.js";
import {
  assertLazyActionRegistryUsed,
  buildLazyActionRegistry,
  lazyActionRegistryPlugin,
} from "./lazy-action-registry.js";
import { writeNetlifyStaticHeaders } from "./netlify-static-headers.js";
import {
  discoverPlugins,
  DEFAULT_PLUGIN_REGISTRY,
  type DiscoveredRoute,
  type DiscoveredAction,
} from "./route-discovery.js";
import {
  getWorkspaceCoreExports,
  type WorkspaceCoreExports,
} from "./workspace-core.js";

const cwd = process.cwd();
const preset = process.env.NITRO_PRESET || "node";

function packageExternalPattern(packageName: string): RegExp {
  const escaped = packageName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${escaped}(?:/|$)`);
}

export const CLOUDFLARE_MODULE_PRESETS = [
  "cloudflare_module",
  "cloudflare-module",
] as const;

export const AWS_AMPLIFY_PRESETS = [
  "aws_amplify",
  "aws-amplify",
  "awsAmplify",
] as const;

export const AWS_LAMBDA_PRESETS = [
  "aws-lambda",
  "aws_lambda",
  "awsLambda",
] as const;

export function isAwsAmplifyPreset(targetPreset: string): boolean {
  return (AWS_AMPLIFY_PRESETS as readonly string[]).includes(targetPreset);
}

export function isAwsLambdaPreset(targetPreset: string): boolean {
  return (AWS_LAMBDA_PRESETS as readonly string[]).includes(targetPreset);
}

export function isAwsLambdaStreamingBuild(
  targetPreset: string,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return (
    isAwsLambdaPreset(targetPreset) &&
    isTruthyRuntimeValue(env.AGENT_NATIVE_AGENT_CHAT_STREAM_RUNTIME)
  );
}

const AWS_LAMBDA_STREAMING_ENTRY = "virtual:agent-native-aws-lambda-streaming";
const AWS_LAMBDA_UTILS_ENTRY = "virtual:agent-native-aws-lambda-utils";
const AWS_LAMBDA_APP_ENTRY = "virtual:agent-native-aws-lambda-app";

function resolveNitroRuntimePath(relativePath: string): string {
  const requireFromCore = createRequire(import.meta.url);
  const nitroPackageJson = requireFromCore.resolve("nitro/package.json");
  const runtimePath = path.join(path.dirname(nitroPackageJson), relativePath);
  if (!fs.existsSync(runtimePath)) {
    throw new Error(
      `[deploy] Nitro runtime module is missing at ${runtimePath}`,
    );
  }
  return runtimePath;
}

export function generateAwsLambdaStreamingRuntimeEntry(
  utilsModule = AWS_LAMBDA_UTILS_ENTRY,
  appModule = AWS_LAMBDA_APP_ENTRY,
): string {
  return `import "#nitro/virtual/polyfills";
import { useNitroApp } from ${JSON.stringify(appModule)};
import { awsRequest, awsResponseHeaders } from ${JSON.stringify(utilsModule)};

const nitroApp = useNitroApp();

export const handler = awslambda.streamifyResponse(
  async (event, responseStream, context) => {
    const request = awsRequest(event, context);
    const response = await nitroApp.fetch(request);
    const httpResponseMetadata = {
      statusCode: response.status,
      ...awsResponseHeaders(response),
    };
    if (!httpResponseMetadata.headers["transfer-encoding"]) {
      httpResponseMetadata.headers["transfer-encoding"] = "chunked";
    }
    const body =
      response.body ??
      new ReadableStream({
        start(controller) {
          controller.enqueue("");
          controller.close();
        },
      });
    const writer = awslambda.HttpResponseStream.from(
      responseStream,
      httpResponseMetadata,
    );
    try {
      await streamToNodeStream(body.getReader(), writer);
    } finally {
      writer.end();
    }
  },
);

async function streamToNodeStream(reader, writer) {
  let readResult = await reader.read();
  while (!readResult.done) {
    writer.write(readResult.value);
    readResult = await reader.read();
  }
}
`;
}

export function isCloudflareModulePreset(targetPreset: string): boolean {
  return (CLOUDFLARE_MODULE_PRESETS as readonly string[]).includes(
    targetPreset,
  );
}

export const CLOUDFLARE_MODULE_WORKER_ENTRY = "worker.mjs";

const AWS_AMPLIFY_CORE_RUNTIME_ENV_KEYS = [
  "A2A_SECRET",
  "AGENT_CHAT_DURABLE_BACKGROUND",
  "AGENT_INTEGRATION_DURABLE_DISPATCH",
  "AGENT_NATIVE_DISABLE_KEEP_WARM",
  "AGENT_NATIVE_DISABLE_KEEP_WARM_BACKGROUND",
  "AGENT_NATIVE_DISABLE_RECURRING_JOBS",
  "AGENT_NATIVE_ENABLE_KEEP_WARM",
  "AGENT_NATIVE_ENABLE_RECURRING_JOBS",
  "APP_BASE_PATH",
  "APP_NAME",
  "APP_URL",
  "BETTER_AUTH_SECRET",
  "BETTER_AUTH_URL",
  "DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "DB_OP_TIMEOUT_MS",
  "EMAIL_FROM",
  "EMAIL_AGENT_ADDRESS",
  "EMAIL_INBOUND_WEBHOOK_SECRET",
  "ANTHROPIC_API_KEY",
  "AGENT_NATIVE_GOOGLE_OAUTH_RELAY_SECRET",
  "AGENT_NATIVE_BUILDER_RELAY_SECRET",
  "AGENT_NATIVE_BUILDER_RELAY_TARGET_ORIGINS",
  "AGENT_NATIVE_BUILDER_RELAY_TARGET_DOMAIN_SUFFIXES",
  "BUILDER_GATEWAY_SPACE_ID",
  "BUILDER_GATEWAY_TOKEN",
  "COHERE_API_KEY",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_GENERATIVE_AI_API_KEY",
  "GOOGLE_LEGACY_CLIENT_ID",
  "GOOGLE_LEGACY_CLIENT_SECRET",
  "GOOGLE_PICKER_APP_ID",
  "GOOGLE_SIGN_IN_CLIENT_ID",
  "GOOGLE_SIGN_IN_CLIENT_SECRET",
  "GROQ_API_KEY",
  "MISTRAL_API_KEY",
  "NOTION_CLIENT_ID",
  "NOTION_CLIENT_SECRET",
  "OLLAMA_BASE_URL",
  "OAUTH_STATE_SECRET",
  "OPENAI_API_KEY",
  "OPENAI_BASE_URL",
  "OPENROUTER_API_KEY",
  "RESEND_API_KEY",
  "SENDGRID_API_KEY",
  "SECRETS_ENCRYPTION_KEY",
  "WORKSPACE_SECRETS_ENCRYPTION_KEY",
  "WORKSPACE_SECRETS_ENCRYPTION_KEY_PREVIOUS",
] as const;

function appScopedRuntimeEnvKeys(appName: string | undefined): string[] {
  const databasePrefix = appName?.toUpperCase().replace(/-/g, "_");
  const encryptionPrefix = appName
    ?.trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return [
    ...(databasePrefix
      ? [
          `${databasePrefix}_DATABASE_URL`,
          `${databasePrefix}_DATABASE_URL_UNPOOLED`,
        ]
      : []),
    ...(encryptionPrefix ? [`${encryptionPrefix}_SECRETS_ENCRYPTION_KEY`] : []),
  ];
}

function readEnvExampleKeys(filePath: string): string[] {
  if (!fs.existsSync(filePath)) return [];

  const keys = new Set<string>();
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const match = line.match(
      /^\s*#?\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/,
    );
    if (match) keys.add(match[1]);
  }
  return [...keys];
}

function configureAwsRuntimeOutput(
  serverDir: string,
  appDir: string,
  platform: "aws_amplify" | "aws_lambda",
  env: NodeJS.ProcessEnv = process.env,
): void {
  const declaredKeys = new Set<string>([
    ...AWS_AMPLIFY_CORE_RUNTIME_ENV_KEYS,
    ...declaredEnvKeys(),
    ...readEnvExampleKeys(path.join(appDir, ".env.example")),
  ]);
  const appIdentity = [
    env.AGENT_NATIVE_WORKSPACE_APP_ID,
    env.VITE_AGENT_NATIVE_WORKSPACE_APP_ID,
    env.APP_NAME,
  ]
    .find((value) => value !== undefined && value.trim() !== "")
    ?.trim();
  for (const key of appScopedRuntimeEnvKeys(appIdentity)) {
    declaredKeys.add(key);
  }
  const runtimeEnv = [...declaredKeys].sort().flatMap((key) => {
    const value = env[key];
    return typeof value === "string" ? [`${key}=${JSON.stringify(value)}`] : [];
  });
  const envPath = path.join(serverDir, ".env");
  const serverEntryPath = path.join(serverDir, "server.js");
  if (!fs.existsSync(path.join(serverDir, "index.mjs"))) {
    throw new Error(
      `[deploy] Nitro did not generate ${path.join(serverDir, "index.mjs")} for ${platform}`,
    );
  }
  fs.writeFileSync(
    envPath,
    runtimeEnv.length > 0 ? `${runtimeEnv.join("\n")}\n` : "",
    { encoding: "utf8", mode: 0o600 },
  );
  fs.chmodSync(envPath, 0o600);
  fs.writeFileSync(
    serverEntryPath,
    platform === "aws_amplify"
      ? "// Amplify Hosting exposes env vars during build, not to SSR compute.\n" +
          'process.loadEnvFile(require("node:path").join(__dirname, ".env"));\n' +
          'import("./index.mjs");\n'
      : "// AWS Lambda loads env vars before evaluating Nitro's ESM handler.\n" +
          'import { dirname, join } from "node:path";\n' +
          'import { fileURLToPath } from "node:url";\n' +
          'process.loadEnvFile(join(dirname(fileURLToPath(import.meta.url)), ".env"));\n' +
          'const { handler } = await import("./index.mjs");\n' +
          "export { handler };\n",
  );
  if (platform === "aws_lambda") {
    const packageJsonPath = path.join(serverDir, "package.json");
    const packageJson = fs.existsSync(packageJsonPath)
      ? JSON.parse(fs.readFileSync(packageJsonPath, "utf8"))
      : {};
    if (
      !packageJson ||
      typeof packageJson !== "object" ||
      Array.isArray(packageJson)
    ) {
      throw new Error(
        `[deploy] Invalid Lambda package manifest at ${packageJsonPath}`,
      );
    }
    (packageJson as Record<string, unknown>).type = "module";
    fs.writeFileSync(
      packageJsonPath,
      `${JSON.stringify(packageJson, null, 2)}\n`,
    );
  }
  console.log(
    `[deploy] Prepared ${platform} runtime env with ${runtimeEnv.length} declared key(s).`,
  );
}

export function configureAwsAmplifyRuntimeOutput(
  serverDir: string,
  appDir: string,
  env: NodeJS.ProcessEnv = process.env,
): void {
  configureAwsRuntimeOutput(serverDir, appDir, "aws_amplify", env);
}

export function configureAwsLambdaRuntimeOutput(
  serverDir: string,
  appDir: string,
  env: NodeJS.ProcessEnv = process.env,
): void {
  configureAwsRuntimeOutput(serverDir, appDir, "aws_lambda", env);
}

// Runtime checks use __env__ to identify real Cloudflare invocations.
function cloudflareBindingsInitScript(): string {
  return `function initializeBindings(env) {
  if (!env) return;
  globalThis.__env__ = env;
  globalThis.process = globalThis.process || { env: {} };
  globalThis.process.env = globalThis.process.env || {};
  for (const [key, value] of Object.entries(env)) {
    if (typeof value === "string") globalThis.process.env[key] = value;
  }
  globalThis.__AGENT_NATIVE_CLOUDFLARE_PRODUCTION__ =
    process.env.NODE_ENV === "production";
}`;
}

// Cloudflare loads each chunk separately, so all chunks need one shared capture.
const CF_MODULE_ORIG_SET_INTERVAL_KEY = "__cfModuleOrigSetInterval";
const CF_MODULE_TIMER_SHIM_MARKER = "__cf_module_timer_shim__";

// Restore only after the shimmed module graph captured the original timer.
function cloudflareModuleTimerRestoreScript(): string {
  return `function __cfRestoreModuleTimers() {
  if (typeof globalThis.${CF_MODULE_ORIG_SET_INTERVAL_KEY} !== "undefined") {
    globalThis.setInterval = globalThis.${CF_MODULE_ORIG_SET_INTERVAL_KEY};
  }
}`;
}

function cloudflareRequestMetadataScript(): string {
  return `function copyCloudflareRequestMetadata(source, target) {
  if (source.cf !== undefined) {
    Object.defineProperty(target, "cf", {
      configurable: true,
      value: source.cf,
    });
  }
  if (typeof source.waitUntil === "function") {
    Object.defineProperty(target, "waitUntil", {
      configurable: true,
      value: source.waitUntil,
      writable: true,
    });
  }
  return target;
}
`;
}

function cloudflareModuleTimerShimPrefix(): string {
  return (
    `/* ${CF_MODULE_TIMER_SHIM_MARKER} */` +
    `if(typeof globalThis.${CF_MODULE_ORIG_SET_INTERVAL_KEY}==="undefined"){globalThis.${CF_MODULE_ORIG_SET_INTERVAL_KEY}=globalThis.setInterval;}` +
    `globalThis.setInterval=function(){return{unref(){},ref(){},close(){}}};`
  );
}

export function shimCloudflarePagesModuleTimers(code: string): string {
  if (
    code.includes("setInterval") &&
    !code.includes(CF_MODULE_TIMER_SHIM_MARKER)
  ) {
    return cloudflareModuleTimerShimPrefix() + code;
  }
  return code;
}

export const CLOUDFLARE_SWEEP_CRON = "* * * * *";

/**
 * The URL path a platform scheduler requests. Under a custom framework route
 * prefix the request boundary 404s `/_agent-native/*` before any route runs,
 * and the server is mounted under the app base path, so the internal sweep
 * path alone never reaches the sweep.
 */
export function publicRecurringJobsSweepPath(
  env: NodeJS.ProcessEnv = process.env,
): string {
  const basePath = normalizeAppBasePath(
    env.VITE_APP_BASE_PATH || env.APP_BASE_PATH,
  );
  const publicPath = toPublicFrameworkPath(RECURRING_JOBS_SWEEP_PATH, {
    publicPrefix: resolveBuildFrameworkRoutePrefix(env),
  });
  return `${basePath}${publicPath}`;
}

// The token format must match verifyInternalToken in
// integrations/internal-token.ts.
function cloudflareSweepTriggerScript(sweepPath: string): string {
  return `const SWEEP_CRON = ${JSON.stringify(CLOUDFLARE_SWEEP_CRON)};
const SWEEP_PATH = ${JSON.stringify(sweepPath)};
const SWEEP_TOKEN_SUBJECT = ${JSON.stringify(RECURRING_JOBS_SWEEP_TOKEN_SUBJECT)};

async function sweepToken(secret) {
  const timestamp = Date.now();
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(SWEEP_TOKEN_SUBJECT + ":" + timestamp),
  );
  const hex = Array.from(new Uint8Array(signature), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return timestamp + "." + hex;
}

async function runSweep(h, env, ctx) {
  const secret = env?.A2A_SECRET;
  if (!secret) {
    throw new Error("[recurring-jobs] A2A_SECRET is required for the scheduled sweep");
  }
  const request = new Request(
    new URL(SWEEP_PATH, env.APP_URL || "https://scheduled-sweep.invalid"),
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + (await sweepToken(secret)),
        "Content-Type": "application/json",
        "user-agent": "agent-native-cloudflare-cron",
      },
      body: "{}",
    },
  );
  if (typeof ctx?.waitUntil === "function") {
    request.waitUntil = ctx.waitUntil.bind(ctx);
  }
  const response = await h.fetch(request, env, ctx);
  const body = await response.text();
  if (!response.ok) {
    throw new Error(
      "[recurring-jobs] Scheduled sweep failed (" + response.status + "): " + body.slice(0, 500),
    );
  }
  console.log("[recurring-jobs] Scheduled sweep finished", body.slice(0, 500));
}`;
}

export function generateCloudflareModuleWorkerEntry(
  env: NodeJS.ProcessEnv = process.env,
): string {
  return `import { runWithRequestDbPoolScope } from "@agent-native/core/db/request-pool-context";

${cloudflareRequestMetadataScript()}
let handler;

async function loadHandler() {
  handler ??= (await import("./index.mjs")).default;
  return handler;
}

${cloudflareBindingsInitScript()}

${cloudflareModuleTimerRestoreScript()}

${cloudflareSweepTriggerScript(publicRecurringJobsSweepPath(env))}

function createRequestDbPoolScopeContext(ctx) {
  if (!ctx || (typeof ctx !== "object" && typeof ctx !== "function")) {
    return ctx;
  }
  const scopedCtx = Object.create(Object.getPrototypeOf(ctx));
  const copied = new Set();
  for (
    let source = ctx;
    source && source !== Object.prototype;
    source = Object.getPrototypeOf(source)
  ) {
    for (const key of Reflect.ownKeys(source)) {
      if (key === "constructor" || copied.has(key)) continue;
      copied.add(key);
      const descriptor = Object.getOwnPropertyDescriptor(source, key);
      Object.defineProperty(scopedCtx, key, {
        configurable: true,
        enumerable: descriptor?.enumerable ?? true,
        get() {
          const value = Reflect.get(ctx, key, ctx);
          return typeof value === "function" ? value.bind(ctx) : value;
        },
      });
    }
  }
  return scopedCtx;
}

export default {
  async fetch(request, env, ctx) {
    if (typeof ctx?.waitUntil === "function") {
      const requestWithWaitUntil = copyCloudflareRequestMetadata(
        request,
        new Request(request.url, request),
      );
      requestWithWaitUntil.waitUntil = ctx.waitUntil.bind(ctx);
      request = requestWithWaitUntil;
    }
    initializeBindings(env);
    const h = await loadHandler();
    __cfRestoreModuleTimers();
    return h.fetch(request, env, ctx);
  },
  async scheduled(controller, env, ctx) {
    const scopedCtx = createRequestDbPoolScopeContext(ctx);
    return runWithRequestDbPoolScope(true, scopedCtx, async () => {
      initializeBindings(env);
      const h = await loadHandler();
      __cfRestoreModuleTimers();
      const branches = [
        h.scheduled?.(controller, env, scopedCtx),
        controller?.cron === SWEEP_CRON
          ? runSweep(h, env, scopedCtx)
          : undefined,
      ];
      const results = await Promise.allSettled(branches);
      const failure = results.find((result) => result.status === "rejected");
      if (failure) throw failure.reason;
    });
  },
  async email(message, env, ctx) {
    const scopedCtx = createRequestDbPoolScopeContext(ctx);
    return runWithRequestDbPoolScope(true, scopedCtx, async () => {
      initializeBindings(env);
      const h = await loadHandler();
      __cfRestoreModuleTimers();
      return h.email?.(message, env, scopedCtx);
    });
  },
  async queue(batch, env, ctx) {
    const scopedCtx = createRequestDbPoolScopeContext(ctx);
    return runWithRequestDbPoolScope(true, scopedCtx, async () => {
      initializeBindings(env);
      const h = await loadHandler();
      __cfRestoreModuleTimers();
      return h.queue?.(batch, env, scopedCtx);
    });
  },
  async tail(traces, env, ctx) {
    const scopedCtx = createRequestDbPoolScopeContext(ctx);
    return runWithRequestDbPoolScope(true, scopedCtx, async () => {
      initializeBindings(env);
      const h = await loadHandler();
      __cfRestoreModuleTimers();
      return h.tail?.(traces, env, scopedCtx);
    });
  },
  async trace(traces, env, ctx) {
    const scopedCtx = createRequestDbPoolScopeContext(ctx);
    return runWithRequestDbPoolScope(true, scopedCtx, async () => {
      initializeBindings(env);
      const h = await loadHandler();
      __cfRestoreModuleTimers();
      return h.trace?.(traces, env, scopedCtx);
    });
  },
};
`;
}

export function patchCloudflareModuleNitroEntry(code: string): string {
  const factoryMatch = code.match(
    /function ([A-Za-z_$][\w$]*)\(e\)\{let ([A-Za-z_$][\w$]*)=([A-Za-z_$][\w$]*)\(\),([A-Za-z_$][\w$]*)=([A-Za-z_$][\w$]*)\(\);return\{async fetch\(([A-Za-z_$][\w$]*),([A-Za-z_$][\w$]*),([A-Za-z_$][\w$]*)\)\{/,
  );
  if (!factoryMatch) {
    throw new Error(
      "[deploy] Could not find Nitro's Cloudflare module handler factory",
    );
  }

  const [
    ,
    factoryName,
    handlerName,
    handlerFactoryName,
    hooksName,
    hooksFactoryName,
    requestName,
    envName,
    contextName,
  ] = factoryMatch;
  const eagerInitialization = `let ${handlerName}=${handlerFactoryName}(),${hooksName}=${hooksFactoryName}();`;
  if (!code.includes(eagerInitialization)) {
    throw new Error(
      `[deploy] Nitro's ${factoryName} handler changed its initialization shape`,
    );
  }

  const bindingMatch = code.match(
    new RegExp(
      `globalThis\\.__env__=${envName},([A-Za-z_$][\\w$]*)\\(${requestName},\\{env:${envName},context:${contextName}\\}\\);?`,
    ),
  );
  if (!bindingMatch) {
    throw new Error(
      `[deploy] Nitro's ${factoryName} handler does not initialize Cloudflare bindings as expected`,
    );
  }
  const bindingInitialization = bindingMatch[0];

  let patched = code.replace(
    eagerInitialization,
    `let ${handlerName},${hooksName};`,
  );
  patched = patched.replace(
    bindingInitialization,
    `${bindingInitialization}${handlerName}??=${handlerFactoryName}();`,
  );
  const hookCall = `${hooksName}.callHook(`;
  if (!patched.includes(hookCall)) {
    throw new Error(
      `[deploy] Nitro's ${factoryName} handler has no Cloudflare lifecycle hooks`,
    );
  }
  patched = patched
    .split(hookCall)
    .join(`(${hooksName}??=${hooksFactoryName}()).callHook(`);

  return patched;
}

export function configureCloudflareModuleWorkerOutput(serverDir: string): void {
  const configPath = path.join(serverDir, "wrangler.json");
  if (!fs.existsSync(configPath)) {
    throw new Error(
      `[deploy] Nitro did not generate ${configPath} for cloudflare_module`,
    );
  }
  const nitroEntryPath = path.join(serverDir, "index.mjs");
  if (!fs.existsSync(nitroEntryPath)) {
    throw new Error(
      `[deploy] Nitro did not generate ${nitroEntryPath} for cloudflare_module`,
    );
  }

  const config = JSON.parse(fs.readFileSync(configPath, "utf8")) as {
    main?: string;
    compatibility_flags?: unknown;
    triggers?: { crons?: unknown; [key: string]: unknown };
    [key: string]: unknown;
  };
  config.main = CLOUDFLARE_MODULE_WORKER_ENTRY;
  const crons = Array.isArray(config.triggers?.crons)
    ? config.triggers.crons.filter(
        (cron): cron is string => typeof cron === "string",
      )
    : [];
  config.triggers = {
    ...config.triggers,
    crons: [...new Set([...crons, CLOUDFLARE_SWEEP_CRON])],
  };
  const compatibilityFlags = Array.isArray(config.compatibility_flags)
    ? config.compatibility_flags.filter(
        (flag): flag is string => typeof flag === "string",
      )
    : [];
  config.compatibility_flags = [
    ...new Set([...compatibilityFlags, "nodejs_compat", "nodejs_als"]),
  ];
  fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
  fs.writeFileSync(
    nitroEntryPath,
    patchCloudflareModuleNitroEntry(fs.readFileSync(nitroEntryPath, "utf8")),
  );
  fs.writeFileSync(
    path.join(serverDir, CLOUDFLARE_MODULE_WORKER_ENTRY),
    generateCloudflareModuleWorkerEntry(),
  );
}
export const NITRO_RUNTIME_IGNORE_PATTERNS = [
  "**/*.spec.ts",
  "**/*.spec.tsx",
  "**/*.spec.mts",
  "**/*.spec.cts",
  "**/*.spec.js",
  "**/*.spec.jsx",
  "**/*.spec.mjs",
  "**/*.spec.cjs",
  "**/*.test.ts",
  "**/*.test.tsx",
  "**/*.test.mts",
  "**/*.test.cts",
  "**/*.test.js",
  "**/*.test.jsx",
  "**/*.test.mjs",
  "**/*.test.cjs",
];

export const CLOUDFLARE_WORKER_ESBUILD_EXTERNALS = [
  "mermaid",
  "@excalidraw/excalidraw",
  "@excalidraw/mermaid-to-excalidraw",
  "pdf-parse",
  "pdfjs-dist",
  "@google/genai",
  "chartjs-node-canvas",
  "@napi-rs/canvas",
  "@anthropic-ai/tokenizer",
  "@resvg/resvg-js",
  "playwright",
  "playwright-core",
  "chromium-bidi",
  "chromium-bidi/*",
  "@sparticuz/chromium-min",
  "fsevents",
];
export const CLOUDFLARE_WORKER_STUB_MODULES: Record<string, string> = {
  "node-pty":
    "export default {}; export const watch = () => ({ close() {} });\n",
  chokidar: "export default {}; export const watch = () => ({ close() {} });\n",
  fsevents: "export default {}; export const watch = () => ({ close() {} });\n",
  dotenv: "export default {}; export const config = () => ({ parsed: {} });\n",
  "@anthropic-ai/sdk": "export default class Anthropic {}\n",
  "@anthropic-ai/tokenizer":
    "export default {}; export const countTokens = undefined;\n",
  "@sentry/node": [
    "export const init = () => {};",
    "const scope = {",
    "  setUser() {},",
    "  setTag() {},",
    "  setExtra() {},",
    "  setContext() {},",
    "  setLevel() {},",
    "  getScopeData() { return {}; },",
    "};",
    "export const getIsolationScope = () => scope;",
    "export const withScope = (fn) => fn(scope);",
    "export const captureException = () => undefined;",
    "export default { init, getIsolationScope, withScope, captureException };",
    "",
  ].join("\n"),
  "@resvg/resvg-js": [
    "export class Resvg {",
    '  constructor() { throw new Error("@resvg/resvg-js unavailable in Cloudflare Pages worker"); }',
    "}",
    "export default { Resvg };",
    "",
  ].join("\n"),
  playwright: [
    "const unavailable = async () => { throw new Error('playwright unavailable in Cloudflare Pages worker'); };",
    "export const chromium = { launch: unavailable, connect: unavailable, connectOverCDP: unavailable };",
    "export const firefox = { launch: unavailable, connect: unavailable };",
    "export const webkit = { launch: unavailable, connect: unavailable };",
    "export default { chromium, firefox, webkit };",
    "",
  ].join("\n"),
  "playwright-core": [
    "const unavailable = async () => { throw new Error('playwright-core unavailable in Cloudflare Pages worker'); };",
    "export const chromium = { launch: unavailable };",
    "export const firefox = { launch: unavailable };",
    "export const webkit = { launch: unavailable };",
    "export default { chromium, firefox, webkit };",
    "",
  ].join("\n"),
  "@sparticuz/chromium-min": [
    "const chromium = {",
    "  args: [],",
    "  setGraphicsMode: false,",
    "  executablePath: async () => { throw new Error('@sparticuz/chromium-min unavailable in Cloudflare Pages worker'); },",
    "};",
    "export default chromium;",
    "",
  ].join("\n"),
  "@google/genai": [
    "export class GoogleGenAI {",
    "  constructor() { throw new Error('@google/genai unavailable in Cloudflare Pages worker'); }",
    "}",
    "export default { GoogleGenAI };",
    "",
  ].join("\n"),
  "pdf-parse": [
    "export class PDFParse {",
    "  constructor() { throw new Error('pdf-parse unavailable in Cloudflare Pages worker'); }",
    "}",
    "export default { PDFParse };",
    "",
  ].join("\n"),
  "pdfjs-dist":
    "export default {}; export const getDocument = () => { throw new Error('pdfjs-dist unavailable in Cloudflare Pages worker'); };\n",
  "chartjs-node-canvas": [
    "export class ChartJSNodeCanvas {",
    "  constructor() { throw new Error('chartjs-node-canvas unavailable in Cloudflare Pages worker'); }",
    "}",
    "export default { ChartJSNodeCanvas };",
    "",
  ].join("\n"),
  "@napi-rs/canvas":
    "export default {}; export const createCanvas = () => { throw new Error('@napi-rs/canvas unavailable in Cloudflare Pages worker'); };\n",
  mermaid: "export default {}; export const mermaidAPI = {};\n",
  "@excalidraw/excalidraw":
    "export default {}; export const MainMenu = {}; export const WelcomeScreen = {};\n",
  "@excalidraw/mermaid-to-excalidraw":
    "export default async () => ({ elements: [], files: {} });\n",
};

export const CLOUDFLARE_WORKER_STUB_SUBPATH_MODULES: Record<string, string> = {
  "pdf-parse/worker": [
    "const unavailable = async () => { throw new Error('pdf-parse/worker unavailable in Cloudflare Pages worker'); };",
    "export class CanvasFactory {}",
    "export const getData = unavailable;",
    "export default { CanvasFactory, getData };",
    "",
  ].join("\n"),
  "pdfjs-dist/legacy/build/pdf.mjs": [
    "const unavailable = () => { throw new Error('pdfjs-dist unavailable in Cloudflare Pages worker'); };",
    "export const OPS = new Proxy({}, { get: unavailable });",
    "export const Util = new Proxy({}, { get: unavailable });",
    "export const getDocument = unavailable;",
    "export default { OPS, Util, getDocument };",
    "",
  ].join("\n"),
};

export function cloudflareWorkerStubAliasArgs(stubDir: string): string[] {
  const subpathAliases = Object.keys(CLOUDFLARE_WORKER_STUB_SUBPATH_MODULES)
    .sort((a, b) => b.length - a.length)
    .map(
      (mod) =>
        `--alias:${mod}=${path.join(stubDir, `${mod.replace(/\//g, "__")}.js`)}`,
    );
  const packageAliases = Object.keys(CLOUDFLARE_WORKER_STUB_MODULES)
    .sort((a, b) => b.length - a.length)
    .map((mod) => `--alias:${mod}=${path.join(stubDir, mod, "index.js")}`);
  return [...subpathAliases, ...packageAliases];
}

export function assertNoCloudflareWorkerStubDynamicImports(
  code: string,
  sourceName: string,
): void {
  const stubbedModules = [
    ...Object.keys(CLOUDFLARE_WORKER_STUB_SUBPATH_MODULES),
    ...Object.keys(CLOUDFLARE_WORKER_STUB_MODULES),
  ];
  const pattern = stubbedModules
    .sort((a, b) => b.length - a.length)
    .map((moduleName) => moduleName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  const unresolvedImport = code.match(
    new RegExp(`\\bimport\\s*\\(\\s*(["'])(${pattern})\\1\\s*\\)`),
  );
  if (!unresolvedImport) return;
  throw new Error(
    `Cloudflare worker output ${sourceName} retained a dynamic import for stubbed module "${unresolvedImport[2]}". Use a literal import so the worker bundler can apply its fail-closed stub.`,
  );
}

function cloudflareNodeBuiltinStubSource(
  moduleName: string,
  namedExports: string[],
  overrides: string[] = [],
): string {
  const overridden = new Set(
    overrides.flatMap((source) =>
      Array.from(source.matchAll(/\bexport const ([A-Za-z_$][\w$]*)/g)).map(
        (match) => match[1],
      ),
    ),
  );
  const exports = Array.from(new Set(namedExports))
    .filter((name) => !overridden.has(name))
    .sort();
  return [
    `const unavailable = (name) => (..._args) => { throw new Error(name + " is unavailable in Cloudflare Pages workers"); };`,
    `const proxy = new Proxy({}, { get(_target, prop) { return unavailable("${moduleName}." + String(prop)); } });`,
    ...overrides,
    ...exports.map(
      (name) => `export const ${name} = unavailable("${moduleName}.${name}");`,
    ),
    "export default proxy;",
    "",
  ].join("\n");
}

export const CLOUDFLARE_WORKER_NODE_BUILTIN_STUB_MODULES: Record<
  string,
  string
> = {
  child_process: cloudflareNodeBuiltinStubSource("child_process", [
    "exec",
    "execFile",
    "execFileSync",
    "execSync",
    "fork",
    "spawn",
    "spawnSync",
  ]),
  cluster: cloudflareNodeBuiltinStubSource("cluster", [
    "disconnect",
    "fork",
    "isMaster",
    "isPrimary",
    "isWorker",
    "setupMaster",
    "setupPrimary",
    "worker",
    "workers",
  ]),
  console: [
    "const globalConsole = globalThis.console;",
    "const bind = (name) => typeof globalConsole?.[name] === 'function' ? globalConsole[name].bind(globalConsole) : () => undefined;",
    "export class Console {",
    "  constructor() { return globalConsole; }",
    "}",
    "export const assert = bind('assert');",
    "export const clear = bind('clear');",
    "export const count = bind('count');",
    "export const countReset = bind('countReset');",
    "export const debug = bind('debug');",
    "export const dir = bind('dir');",
    "export const dirxml = bind('dirxml');",
    "export const error = bind('error');",
    "export const group = bind('group');",
    "export const groupCollapsed = bind('groupCollapsed');",
    "export const groupEnd = bind('groupEnd');",
    "export const info = bind('info');",
    "export const log = bind('log');",
    "export const profile = bind('profile');",
    "export const profileEnd = bind('profileEnd');",
    "export const table = bind('table');",
    "export const time = bind('time');",
    "export const timeEnd = bind('timeEnd');",
    "export const timeLog = bind('timeLog');",
    "export const timeStamp = bind('timeStamp');",
    "export const trace = bind('trace');",
    "export const warn = bind('warn');",
    "export { globalConsole as console };",
    "export default globalConsole;",
    "",
  ].join("\n"),
  dgram: cloudflareNodeBuiltinStubSource("dgram", ["createSocket"]),
  dns: cloudflareNodeBuiltinStubSource("dns", [
    "lookup",
    "promises",
    "resolve",
    "resolve4",
    "resolve6",
  ]),
  "dns/promises": cloudflareNodeBuiltinStubSource("dns/promises", [
    "lookup",
    "resolve",
    "resolve4",
    "resolve6",
  ]),
  domain: cloudflareNodeBuiltinStubSource("domain", ["create"]),
  fs: cloudflareNodeBuiltinStubSource(
    "fs",
    [
      "access",
      "accessSync",
      "appendFile",
      "appendFileSync",
      "chmod",
      "chmodSync",
      "close",
      "closeSync",
      "copyFile",
      "copyFileSync",
      "cp",
      "cpSync",
      "createReadStream",
      "createWriteStream",
      "existsSync",
      "lstat",
      "lstatSync",
      "mkdir",
      "mkdirSync",
      "open",
      "openSync",
      "readFile",
      "readFileSync",
      "readdir",
      "readdirSync",
      "readlink",
      "readlinkSync",
      "realpath",
      "realpathSync",
      "rename",
      "renameSync",
      "rm",
      "rmSync",
      "stat",
      "statSync",
      "symlink",
      "symlinkSync",
      "unlink",
      "unlinkSync",
      "watch",
      "writeFile",
      "writeFileSync",
    ],
    [
      "export const constants = {};",
      "export const promises = {};",
      "export const existsSync = () => false;",
      "export const readdirSync = () => [];",
      "export const realpathSync = (value) => value;",
      "export const mkdirSync = () => undefined;",
      "export const rmSync = () => undefined;",
    ],
  ),
  "fs/promises": cloudflareNodeBuiltinStubSource("fs/promises", [
    "access",
    "appendFile",
    "chmod",
    "copyFile",
    "cp",
    "lstat",
    "mkdtemp",
    "mkdir",
    "readFile",
    "readdir",
    "readlink",
    "realpath",
    "rename",
    "rm",
    "stat",
    "symlink",
    "unlink",
    "writeFile",
  ]),
  http: cloudflareNodeBuiltinStubSource("http", [
    "Agent",
    "ClientRequest",
    "IncomingMessage",
    "ServerResponse",
    "createServer",
    "get",
    "request",
  ]),
  http2: cloudflareNodeBuiltinStubSource("http2", [
    "Http2ServerRequest",
    "Http2ServerResponse",
    "constants",
    "connect",
    "createSecureServer",
    "createServer",
  ]),
  https: cloudflareNodeBuiltinStubSource("https", [
    "Agent",
    "createServer",
    "get",
    "request",
  ]),
  inspector: cloudflareNodeBuiltinStubSource("inspector", [
    "Session",
    "close",
    "open",
    "url",
    "waitForDebugger",
  ]),
  module: cloudflareNodeBuiltinStubSource(
    "module",
    ["Module", "builtinModules", "createRequire", "syncBuiltinESMExports"],
    [
      "export const builtinModules = [];",
      "export const createRequire = () => globalThis.require ?? ((specifier) => { throw new Error('Cannot require: ' + specifier); });",
    ],
  ),
  net: cloudflareNodeBuiltinStubSource(
    "net",
    ["Socket", "connect", "createConnection", "createServer", "isIP"],
    [
      `export const isIP = (value) => {
  const input = String(value ?? "");
  const ipv4Parts = input.split(".");
  if (
    ipv4Parts.length === 4 &&
    ipv4Parts.every((part) => /^\\d{1,3}$/.test(part) && Number(part) >= 0 && Number(part) <= 255)
  ) {
    return 4;
  }
  if (input.includes(":") && /^[0-9A-Fa-f:.]+$/.test(input)) {
    return 6;
  }
  return 0;
};`,
    ],
  ),
  os: cloudflareNodeBuiltinStubSource(
    "os",
    [
      "arch",
      "cpus",
      "endianness",
      "freemem",
      "homedir",
      "hostname",
      "networkInterfaces",
      "platform",
      "release",
      "tmpdir",
      "totalmem",
      "type",
      "userInfo",
    ],
    [
      'export const EOL = "\\n";',
      'export const arch = () => "x64";',
      "export const cpus = () => [];",
      'export const endianness = () => "LE";',
      "export const freemem = () => 0;",
      'export const homedir = () => "/tmp";',
      'export const hostname = () => "cloudflare-worker";',
      "export const networkInterfaces = () => ({});",
      'export const platform = () => "linux";',
      'export const release = () => "";',
      'export const tmpdir = () => "/tmp";',
      "export const totalmem = () => 0;",
      'export const type = () => "Worker";',
      "export const userInfo = () => ({ username: 'worker', homedir: '/tmp' });",
    ],
  ),
  readline: cloudflareNodeBuiltinStubSource("readline", [
    "Interface",
    "clearLine",
    "clearScreenDown",
    "createInterface",
    "cursorTo",
    "emitKeypressEvents",
    "moveCursor",
  ]),
  repl: cloudflareNodeBuiltinStubSource("repl", ["start"]),
  sqlite: cloudflareNodeBuiltinStubSource("sqlite", [
    "DatabaseSync",
    "StatementSync",
    "backup",
    "constants",
  ]),
  sys: cloudflareNodeBuiltinStubSource("sys", [
    "debug",
    "deprecate",
    "error",
    "inspect",
    "log",
    "print",
    "puts",
  ]),
  tls: cloudflareNodeBuiltinStubSource("tls", [
    "TLSSocket",
    "connect",
    "createSecureContext",
    "createServer",
  ]),
  trace_events: cloudflareNodeBuiltinStubSource("trace_events", [
    "createTracing",
    "getEnabledCategories",
  ]),
  tty: cloudflareNodeBuiltinStubSource("tty", [
    "ReadStream",
    "WriteStream",
    "isatty",
  ]),
  v8: cloudflareNodeBuiltinStubSource("v8", [
    "deserialize",
    "getHeapStatistics",
    "serialize",
  ]),
  vm: cloudflareNodeBuiltinStubSource("vm", [
    "Script",
    "compileFunction",
    "createContext",
    "runInContext",
    "runInNewContext",
    "runInThisContext",
  ]),
  wasi: cloudflareNodeBuiltinStubSource("wasi", ["WASI"]),
  worker_threads: cloudflareNodeBuiltinStubSource(
    "worker_threads",
    ["MessageChannel", "MessagePort", "Worker", "isMainThread", "parentPort"],
    ["export const isMainThread = true;", "export const parentPort = null;"],
  ),
};

export interface GenerateWorkerEntryOptions {
  includeReactRouterSsr?: boolean;
  analytics?: {
    agentNativePublicKey?: string;
    agentNativeEndpoint?: string;
  };
}

interface ReactRouterAssetManifest {
  entry: ReactRouterAssetManifestEntry;
  routes: Record<string, ReactRouterAssetManifestRoute>;
  url: string;
  version?: string;
  sri?: string;
}

interface ReactRouterAssetManifestEntry {
  module: string;
  imports?: string[];
  css?: string[];
}

interface ReactRouterAssetManifestRoute {
  id: string;
  module: string;
  imports?: string[];
  css?: string[];
  hasLoader?: boolean;
  clientActionModule?: string;
  clientLoaderModule?: string;
  clientMiddlewareModule?: string;
  hydrateFallbackModule?: string;
}

async function resolveDeployFrameworkRoutePrefix(): Promise<void> {
  const mode =
    process.env.NODE_ENV === "development" ? "development" : "production";
  const workspaceRoot = findAgentNativeWorkspaceRoot(cwd);
  const environment = {
    ...(workspaceRoot && workspaceRoot !== cwd
      ? loadEnv(mode, workspaceRoot, "")
      : {}),
    ...loadEnv(mode, cwd, ""),
    ...process.env,
  };
  const config = await loadResolvedAgentNativeConfig(
    cwd,
    createAgentNativeConfigContext("build", mode),
    { environment },
  );
  // guard:allow-env-mutation — build-time process, set once before any bundle is written; no request ever runs here
  process.env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX =
    config.runtime?.frameworkRoutePrefix ?? "";
}

function resolveBuildFrameworkRoutePrefix(
  env: NodeJS.ProcessEnv = process.env,
): string {
  return normalizeFrameworkRoutePrefix(
    env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX?.trim() || undefined,
    "AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX",
  );
}

function normalizeConfiguredAppBasePath(): string {
  return normalizeAppBasePath(
    process.env.VITE_APP_BASE_PATH || process.env.APP_BASE_PATH,
  );
}

const NODE_ONLY_PLUGINS = new Set([
  "terminal", // PTY requires child_process
  "sentry", // @sentry/node relies on Node built-ins that workerd does not provide.
]);
const EDGE_SERVER_ENTRYPOINT = "@agent-native/core/server/edge";

function isNodeOnlyPlugin(filePath: string): boolean {
  const basename = path.basename(filePath, path.extname(filePath));
  return NODE_ONLY_PLUGINS.has(basename);
}

export function generateProvidedPluginsNitroPluginSource(
  pluginStems: string[],
): string {
  const stems = [...new Set(pluginStems.filter(Boolean))].sort();
  return `// AUTO-GENERATED by @agent-native/core deploy build
import { markDefaultPluginProvided } from "${EDGE_SERVER_ENTRYPOINT}";

const pluginStems = ${JSON.stringify(stems)};

export default function markBuildDiscoveredPlugins(nitroApp) {
  for (const stem of pluginStems) {
    markDefaultPluginProvided(nitroApp, stem);
  }
}
`;
}

async function writeProvidedPluginsNitroPlugin(): Promise<string | null> {
  const plugins = await discoverPlugins(cwd);
  const stems = plugins.map((plugin) =>
    path.basename(plugin, path.extname(plugin)),
  );
  if (stems.length === 0) return null;

  const tmpDir = path.join(cwd, ".deploy-tmp");
  fs.mkdirSync(tmpDir, { recursive: true });
  const pluginPath = path.join(tmpDir, "agent-native-provided-plugins.mjs");
  fs.writeFileSync(pluginPath, generateProvidedPluginsNitroPluginSource(stems));
  return pluginPath;
}

type RouteRules = Record<string, { headers?: Record<string, string> }>;

function addImmutableAssetRouteRule(
  routeRules: RouteRules,
  pathname: string,
): void {
  const existing = routeRules[pathname] ?? {};
  routeRules[pathname] = {
    ...existing,
    headers: {
      ...(existing.headers ?? {}),
      ...IMMUTABLE_ASSET_CACHE_HEADERS,
    },
  };
}

export function addImmutableAssetRouteRulesForClientBuild(
  routeRules: RouteRules,
  clientDir: string,
  appBasePath = "",
): void {
  for (const assetPath of collectImmutableAssetPaths(clientDir)) {
    addImmutableAssetRouteRule(routeRules, assetPath);
    const mountedPath = prefixAssetPath(assetPath, appBasePath);
    if (mountedPath !== assetPath) {
      addImmutableAssetRouteRule(routeRules, mountedPath);
    }
  }
}

export function generateWorkerEntry(
  routes: DiscoveredRoute[],
  pluginPaths: string[],
  defaultPluginStems: string[] = [],
  actions: DiscoveredAction[] = [],
  workspaceCore: WorkspaceCoreExports | null = null,
  immutableAssetPaths: string[] = [],
  builtAppBasePath = normalizeConfiguredAppBasePath(),
  options: GenerateWorkerEntryOptions = {},
  builtFrameworkRoutePrefix = resolveBuildFrameworkRoutePrefix(),
): string {
  const includeReactRouterSsr = options.includeReactRouterSsr ?? true;
  const ssrCacheHeaders = resolveSsrCacheHeaders();
  const chunkRecoveryCacheHeaders =
    resolveChunkRecoveryCacheHeaders(ssrCacheHeaders);
  const ssrCacheKeyHeaders = resolveSsrCacheKeyHeaders();
  const ssrRouteLimits = ssrRouteCacheLimits(resolveSsrCachePolicy());
  const ssrAuthRedirectCookieName = frameworkSessionHintCookieName(
    resolveAuthCookieNamespace().frameworkCookieName,
  );
  const hasActions = actions.length > 0;
  const routeImports: string[] = [];
  const routeRegistrations: string[] = [];

  for (let i = 0; i < routes.length; i++) {
    const r = routes[i];
    const varName = `route_${i}`;
    routeImports.push(`import ${varName} from ${JSON.stringify(r.absPath)};`);
    routeRegistrations.push(
      `  app.on(${JSON.stringify(r.method.toUpperCase())}, ${JSON.stringify(r.route)}, ${varName});`,
    );
    if (r.method.toLowerCase() === "get") {
      routeRegistrations.push(
        `  app.on("HEAD", ${JSON.stringify(r.route)}, defineEventHandler(async (event) => {
    const originalReq = event.req;
    event.req = requestWithMethod(event.req, "GET");
    try {
      const result = await ${varName}(event);
      const response = result instanceof Response ? result : toResponse(result, event);
      return new Response(null, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });
    } finally {
      event.req = originalReq;
    }
  }));`,
      );
    }
  }

  const actionImports: string[] = [];
  const actionRegistrations: string[] = [];
  for (let i = 0; i < actions.length; i++) {
    const a = actions[i];
    const varName = `action_${i}`;
    const handlerName = `action_handler_${i}`;
    actionImports.push(`import ${varName} from ${JSON.stringify(a.absPath)};`);
    const routePath = `/_agent-native/actions/${a.path ?? a.name}`;
    actionRegistrations.push(
      `  const ${handlerName} = defineEventHandler(async (event) => {
    setResponseHeader(event, "Cache-Control", "no-" + "store");
    const actionIsUiOnly = ${a.uiOnly ? "true" : `${varName}.uiOnly === true`};
    const actionDeclaresApproval =
      ${varName}.needsApproval !== undefined && ${varName}.needsApproval !== false;
    const actionIsEmbedded = (actionIsUiOnly || actionDeclaresApproval) &&
      hasGeneratedEmbedCredential(event);
    const uiActionContext = actionIsUiOnly || actionDeclaresApproval
      ? await getGeneratedUiActionContext(event, actionIsEmbedded)
      : undefined;
    if (
      ${varName}.requiresSignedInBrowser === true &&
      hasGeneratedFullAppEmbedSession(event)
    ) {
      return new Response(
        JSON.stringify({
          error: "Sign in to the app in your browser to do this.",
          errorCode: "signed_in_browser_required",
        }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }
    if (actionIsUiOnly && !uiActionContext) {
      return new Response(
        JSON.stringify({
          error: "This action can only be called from the signed-in app UI.",
          errorCode: "ui_capability_required",
        }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }
    const configuredMethod = ${JSON.stringify(a.method.toUpperCase())};
    const requestMethod = event.req.method;
    const isFrontendMutation =
      event.req.headers.get("x-agent-native-frontend") === "1" &&
      ["POST", "PUT", "DELETE"].includes(configuredMethod) &&
      ["POST", "PUT", "DELETE"].includes(requestMethod);
    if (requestMethod !== configuredMethod && !isFrontendMutation) {
      const actionPlanEffect = ${varName}.planMode?.effect;
      const actionAlwaysReadOnly = ${varName}.readOnly === true &&
        (actionPlanEffect === undefined || actionPlanEffect === "read");
      return new Response(
        JSON.stringify({
          error: \`Method not allowed. Use \${configuredMethod}.\`,
          ...(actionAlwaysReadOnly ? { readOnly: true } : {}),
        }),
        { status: 405, headers: { "Content-Type": "application/json" } }
      );
    }
    const actionSession = ${varName}.requiresAuth === true
      ? await getGeneratedSession(event)
      : undefined;
    const actionContext = uiActionContext ?? (actionSession?.email
      ? { userEmail: actionSession.email, orgId: actionSession.orgId ?? null }
      : undefined);
    if (${varName}.requiresAuth === true && !actionContext?.userEmail) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      );
    }
    const params = ${a.method === "get" ? "parseActionSearchParams(event.url.searchParams)" : "(await readBody(event)) ?? {}"};
    try {
      const caller =
        event.req.headers.get("x-agent-native-frontend") === "1"
          ? "frontend"
          : "http";
      const actionRunContext = {
        caller,
        requestHeaders: event.req.headers,
        actionName: ${JSON.stringify(a.name)},
        ...(actionContext ?? {}),
      };
      const runAction = async () => {
        if (
          actionDeclaresApproval &&
          !(uiActionContext && caller === "frontend")
        ) {
          const refusal = await generatedActionApprovalRefusal(
            ${varName},
            params,
            actionRunContext,
            actionIsEmbedded,
          );
          if (refusal) {
            return new Response(
              JSON.stringify({ error: refusal.message, errorCode: refusal.errorCode }),
              { status: refusal.statusCode, headers: { "Content-Type": "application/json" } },
            );
          }
        }
        return ${varName}.run(params, actionRunContext);
      };
      const result = actionContext
        ? await runWithGeneratedRequestContext(actionContext, runAction)
        : await runAction();
      if (result instanceof Response) return result;
      if (typeof result === "string") { try { return JSON.parse(result); } catch { return result; } }
      return result;
    } catch (err) {
      return new Response(JSON.stringify({ error: err?.message || "Action failed" }), { status: err?.message?.startsWith("Invalid action parameters") ? 400 : 500, headers: { "Content-Type": "application/json" } });
    }
  });
  app.on(${JSON.stringify(a.method.toUpperCase())}, ${JSON.stringify(routePath)}, ${handlerName});
${["post", "put", "delete"]
  .filter(
    (method) =>
      method !== a.method && ["post", "put", "delete"].includes(a.method),
  )
  .map(
    (method) =>
      `  app.on(${JSON.stringify(method.toUpperCase())}, ${JSON.stringify(routePath)}, ${handlerName});`,
  )
  .join("\n")}`,
    );
  }

  const edgePlugins = pluginPaths.filter((p) => !isNodeOnlyPlugin(p));
  const pluginImports: string[] = [];
  const pluginCalls: string[] = [];
  const providedPluginStems = new Set<string>();
  pluginImports.push(
    `import {
  getAppConfig as getAgentNativeAppConfig,
  getFrameworkRoutePrefix as getAgentNativeFrameworkRoutePrefix,
  getSsrAuthRedirectScript as getAgentNativeSsrAuthRedirectScript,
  resolveAppHomePath as resolveAgentNativeAppHomePath,
${hasActions ? "  directHttpActionApprovalRefusal as generatedActionApprovalRefusal,\n  getSession as getGeneratedSession,\n  getBrowserCookieSession as getGeneratedBrowserCookieSession,\n  hasFullAppEmbedSession as hasGeneratedFullAppEmbedSession,\n  hasPresentedEmbedSessionCredential as hasGeneratedEmbedCredential,\n  FULL_APP_EMBED_SCOPE as GENERATED_FULL_APP_EMBED_SCOPE,\n  resolveEmbedSessionFromRequest as resolveGeneratedEmbedSession,\n  presentsFullAppEmbedToken as presentsGeneratedFullAppEmbedToken,\n  hasUiActionCapability as hasGeneratedUiActionCapability,\n  hasSameOriginBrowserEvidence as hasGeneratedSameOriginBrowserEvidence,\n  mountUiActionCapabilityRoute as mountGeneratedUiActionCapabilityRoute,\n  resolveOrgIdForEmailViaEvent as resolveGeneratedOrgId,\n  runWithRequestContext as runWithGeneratedRequestContext,\n" : ""}
} from "${EDGE_SERVER_ENTRYPOINT}";`,
  );

  for (let i = 0; i < edgePlugins.length; i++) {
    const varName = `plugin_${i}`;
    providedPluginStems.add(
      path.basename(edgePlugins[i], path.extname(edgePlugins[i])),
    );
    pluginImports.push(
      `import ${varName} from ${JSON.stringify(edgePlugins[i])};`,
    );
    pluginCalls.push(`  if (typeof ${varName} === "function") {
    await ${varName}(nitroApp);
  }`);
  }
  const edgeDefaultStems = defaultPluginStems.filter(
    (stem) => !NODE_ONLY_PLUGINS.has(stem),
  );
  for (let i = 0; i < edgeDefaultStems.length; i++) {
    const stem = edgeDefaultStems[i];
    providedPluginStems.add(stem);
    const varName = `defaultPlugin_${String(i)}`;

    const workspaceExportName = workspaceCore?.plugins?.[stem as never];
    if (workspaceCore && workspaceExportName) {
      pluginImports.push(
        `import { ${String(workspaceExportName)} as ${varName} } from ${JSON.stringify(
          `${workspaceCore.packageName}/server`,
        )};`,
      );
    } else {
      const defaultExportName = DEFAULT_PLUGIN_REGISTRY[stem];
      if (!defaultExportName) continue;
      pluginImports.push(
        `import { ${defaultExportName} as ${varName} } from "${EDGE_SERVER_ENTRYPOINT}";`,
      );
    }
    pluginCalls.push(`  if (typeof ${varName} === "function" && !isDefaultPluginDisabled(${JSON.stringify(stem)})) {
    await ${varName}(nitroApp);
  }`);
  }
  if (edgeDefaultStems.length > 0) {
    pluginImports.unshift(
      `import { isDefaultPluginDisabled } from "${EDGE_SERVER_ENTRYPOINT}";`,
    );
  }
  const generatedPluginMarks =
    providedPluginStems.size > 0 || hasActions
      ? [
          ...new Set([
            ...Object.keys(DEFAULT_PLUGIN_REGISTRY),
            ...providedPluginStems,
          ]),
        ]
      : [];
  if (generatedPluginMarks.length > 0) {
    pluginImports.unshift(
      `import { markDefaultPluginProvided as markGeneratedPluginProvided } from "${EDGE_SERVER_ENTRYPOINT}";`,
    );
  }

  const builtAnalyticsPublicKey =
    options.analytics?.agentNativePublicKey?.trim() ||
    process.env.AGENT_NATIVE_ANALYTICS_PUBLIC_KEY?.trim() ||
    process.env.VITE_AGENT_NATIVE_ANALYTICS_PUBLIC_KEY?.trim() ||
    process.env.AGENT_NATIVE_BUILD_ANALYTICS_PUBLIC_KEY?.trim();
  const builtAnalyticsEndpoint =
    options.analytics?.agentNativeEndpoint?.trim() ||
    process.env.AGENT_NATIVE_ANALYTICS_ENDPOINT?.trim() ||
    process.env.VITE_AGENT_NATIVE_ANALYTICS_ENDPOINT?.trim() ||
    process.env.AGENT_NATIVE_BUILD_ANALYTICS_ENDPOINT?.trim();

  return `
// Auto-generated worker entry point for ${preset}
import {
  H3,
  defineEventHandler,
  readBody,
  setResponseHeader,
  toResponse,
} from "h3";
${includeReactRouterSsr ? 'import { createRequestHandler } from "react-router";' : ""}
${includeReactRouterSsr ? 'import * as serverBuild from "./server-build.js";' : ""}
${includeReactRouterSsr ? `import { runWithRequestContext } from "${EDGE_SERVER_ENTRYPOINT}";` : ""}
${cloudflareRequestMetadataScript()}

function normalizeAppBasePath(value) {
  if (!value || value === "/") return "";
  const trimmed = String(value).trim();
  if (!trimmed || trimmed === "/") return "";
  return "/" + trimmed.replace(/^\\/+/, "").replace(/\\/+$/, "");
}

// The public framework route prefix this bundle was built for. Only path
// CLASSIFICATION happens here; the h3 boundary inside the handler is what
// translates the public prefix to the internal one, exactly once.
const builtFrameworkRoutePrefix = ${JSON.stringify(builtFrameworkRoutePrefix)};
const embedActionQueryParams = new Set(${JSON.stringify([
    EMBED_TARGET_QUERY_PARAM,
    EMBED_TOKEN_QUERY_PARAM,
  ])});

function getAppBasePath() {
  const builtAppBasePath = ${JSON.stringify(builtAppBasePath)};
  return normalizeAppBasePath(
    globalThis.process?.env?.VITE_APP_BASE_PATH ||
      globalThis.process?.env?.APP_BASE_PATH ||
      builtAppBasePath,
  );
}

function stripAppBasePath(pathname) {
  const basePath = getAppBasePath();
  if (!basePath) return pathname;
  if (pathname === basePath + ".data") return "/.data";
  if (pathname === basePath) return "/";
  if (pathname === basePath + "//") return "/";
  if (pathname.startsWith(basePath + "/")) {
    return pathname.slice(basePath.length) || "/";
  }
  return pathname;
}

function splitReactRouterDataPathname(pathname) {
  const trailingSlash = pathname.endsWith("/") ? "/" : "";
  const pathWithoutTrailingSlash = trailingSlash
    ? pathname.slice(0, -trailingSlash.length)
    : pathname;
  if (pathWithoutTrailingSlash.endsWith("/_.data")) {
    return {
      routePath: pathWithoutTrailingSlash.slice(0, -"/_.data".length),
      dataSuffix: "/_.data",
      trailingSlash,
    };
  }
  if (pathWithoutTrailingSlash.endsWith(".data")) {
    return {
      routePath: pathWithoutTrailingSlash.slice(0, -".data".length),
      dataSuffix: ".data",
      trailingSlash,
    };
  }
  return { routePath: pathWithoutTrailingSlash, dataSuffix: "", trailingSlash };
}

function stripChunkRecoveryPathSuffix(pathname) {
  const { routePath, dataSuffix, trailingSlash } =
    splitReactRouterDataPathname(pathname);
  const routeHasTrailingSlash = routePath.endsWith("/");
  const routePathWithoutTrailingSlash = routeHasTrailingSlash
    ? routePath.slice(0, -1)
    : routePath;
  if (!routePathWithoutTrailingSlash.endsWith(CHUNK_RECOVERY_PATH_SUFFIX)) {
    return pathname;
  }

  const routePathWithoutAlias =
    routePathWithoutTrailingSlash.slice(0, -CHUNK_RECOVERY_PATH_SUFFIX.length) ||
    "/";
  const separator = routePathWithoutAlias === "/" && dataSuffix.startsWith("/")
    ? dataSuffix.slice(1)
    : dataSuffix;
  const suffix = separator + trailingSlash;
  return routePathWithoutAlias === "/" && suffix === "/"
    ? "/"
    : routePathWithoutAlias + suffix;
}

function isChunkRecoveryPath(pathname) {
  const { routePath } = splitReactRouterDataPathname(pathname);
  return routePath.replace(/\\/+$/, "").endsWith(CHUNK_RECOVERY_PATH_SUFFIX);
}

function isLegacyChunkRecoveryRequest(url) {
  const values = url.searchParams.getAll(CHUNK_RECOVERY_QUERY_PARAM);
  return values.length === 1 && values[0] === CHUNK_RECOVERY_QUERY_VALUE;
}

function parseActionSearchParams(searchParams) {
  const params = {};
  for (const [rawKey, value] of searchParams.entries()) {
    const isArrayKey = rawKey.endsWith("[]");
    const key = isArrayKey ? rawKey.slice(0, -2) : rawKey;
    if (embedActionQueryParams.has(key)) continue;
    // The core client serializes arrays as key[]=value so one-item arrays
    // survive GET action parsing in generated worker deployments.
    const current = params[key];
    if (current === undefined) {
      params[key] = isArrayKey ? [value] : value;
    } else if (Array.isArray(current)) {
      current.push(value);
    } else {
      params[key] = [current, value];
    }
  }
  return params;
}

function isApiPath(pathname) {
  return pathname === "/api" || pathname.startsWith("/api/");
}

function isFrameworkPath(pathname) {
  return ["/_agent-native", builtFrameworkRoutePrefix].some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix + "/"),
  );
}

function requestWithMountedApiPrefixStripped(request) {
  const basePath = getAppBasePath();
  if (!basePath) return request;
  const url = new URL(request.url);
  const strippedPathname = stripAppBasePath(url.pathname);
  if (strippedPathname === url.pathname) {
    return request;
  }
  if (!isApiPath(strippedPathname) && !isFrameworkPath(strippedPathname)) {
    return request;
  }
  url.pathname = strippedPathname;
  return copyCloudflareRequestMetadata(request, new Request(url, request));
}

function prefixMountedPath(path, basePath) {
  if (!basePath || !path.startsWith("/") || path.startsWith("//")) return path;
  const pathname = path.split(/[?#]/, 1)[0] || path;
  if (pathname === basePath || pathname === basePath + ".data" || pathname.startsWith(basePath + "/")) return path;
  return basePath + path;
}

function prefixMountedHtml(html, basePath) {
  if (!basePath) return html;
  return html
    .replace(
      /\\b(href|src|action|formaction|poster)=(["'])(\\/(?!\\/)[^"']*)\\2/g,
      (_match, attr, quote, path) =>
        attr + "=" + quote + prefixMountedPath(path, basePath) + quote,
    )
    .replace(/url\\((["']?)(\\/(?!\\/)[^)'" ]+)\\1\\)/g, (_match, quote, path) => {
      const q = quote || "";
      return "url(" + q + prefixMountedPath(path, basePath) + q + ")";
    });
}

function firstNonEmpty() {
  for (const value of arguments) {
    const trimmed = typeof value === "string" ? value.trim() : "";
    if (trimmed) return trimmed;
  }
}

function isTruthyRuntimeValue(value) {
  if (typeof value === "boolean") return value;
  if (typeof value !== "string") return false;
  return ["1", "true", "yes", "on"].includes(
    value.trim().toLowerCase(),
  );
}

function normalizeExplicitDeploymentEnvironment(value) {
  const normalized = firstNonEmpty(value)?.toLowerCase();
  if (!normalized) return;
  if (
    normalized !== "local" &&
    normalized !== "beta" &&
    normalized !== "production" &&
    normalized !== "preview"
  ) {
    throw new Error(
      'AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT must be "local", "beta", "production", or "preview"',
    );
  }
  return normalized;
}

function normalizeFallbackDeploymentEnvironment(value) {
  const normalized = firstNonEmpty(value)?.toLowerCase();
  if (normalized === "development" || normalized === "test") return "local";
  return normalized === "local" ||
    normalized === "beta" ||
    normalized === "production" ||
    normalized === "preview"
    ? normalized
    : undefined;
}

function resolveDeploymentEnvironment() {
  const env = globalThis.process?.env || {};
  const explicit = normalizeExplicitDeploymentEnvironment(
    env.AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT,
  );
  if (explicit) return explicit;

  const context = firstNonEmpty(
    typeof env.CONTEXT === "string" ? env.CONTEXT : undefined,
    typeof env.NETLIFY_CONTEXT === "string" ? env.NETLIFY_CONTEXT : undefined,
    typeof env.AGENT_NATIVE_BUILD_DEPLOY_CONTEXT === "string"
      ? env.AGENT_NATIVE_BUILD_DEPLOY_CONTEXT
      : undefined,
  )?.toLowerCase();
  const branch =
    typeof env.BRANCH === "string" ? env.BRANCH.trim().toLowerCase() : "";
  const vercelEnv = String(env.VERCEL_ENV || "").trim().toLowerCase();
  const sentryEnvironment = firstNonEmpty(env.SENTRY_ENVIRONMENT);
  if (branch === "beta") return "beta";
  if (
    branch === "production" ||
    (context === "production" && branch !== "beta")
  ) {
    return "production";
  }
  if (context === "branch-deploy" && branch === "main") return "beta";
  if (
    context === "deploy-preview" ||
    context === "branch-deploy" ||
    branch.startsWith("deploy-preview") ||
    vercelEnv === "preview"
  ) {
    return "preview";
  }
  if (!context && !branch && !vercelEnv && sentryEnvironment) {
    return normalizeFallbackDeploymentEnvironment(sentryEnvironment) || "production";
  }
  return (
    normalizeFallbackDeploymentEnvironment(firstNonEmpty(context, vercelEnv)) ||
    normalizeFallbackDeploymentEnvironment(env.NODE_ENV) ||
    "production"
  );
}

function getSentryClientConfigScript() {
  const env = globalThis.process?.env || {};
  const key = firstNonEmpty(env.SENTRY_CLIENT_KEY, env.VITE_SENTRY_CLIENT_KEY);
  const projectId = firstNonEmpty(
    env.SENTRY_PROJECT_ID,
    env.VITE_SENTRY_PROJECT_ID,
  );
  const host = firstNonEmpty(
    env.SENTRY_INGEST_HOST,
    env.VITE_SENTRY_INGEST_HOST,
  );
  const dsn =
    firstNonEmpty(
      env.SENTRY_CLIENT_DSN,
      env.VITE_SENTRY_CLIENT_DSN,
      env.VITE_SENTRY_DSN,
      env.SENTRY_DSN,
    ) || (key && projectId && host ? "https://" + key + "@" + host + "/" + projectId : undefined);
  const deploymentEnvironment = resolveDeploymentEnvironment();
  const config = {
    ...(dsn
      ? {
          sentryDsn: dsn,
          sentryEnvironment: deploymentEnvironment,
        }
      : {}),
    deploymentEnvironment,
  };
  return (
    '<script data-agent-native-sentry-config>' +
    'window.__AGENT_NATIVE_CONFIG__=Object.assign({},window.__AGENT_NATIVE_CONFIG__,' +
    JSON.stringify(config) +
    ");</script>"
  );
}

function getPostHogClientConfigScript() {
  // MUST stay consistent with resolvePublicPostHogConfig in
  // server/posthog-config.ts (worker bundles a string copy; it can't import it).
  // Never falls back to POSTHOG_API_KEY — that key can be a private one and
  // this string is inlined into the public, CDN-cached HTML shell.
  const env = globalThis.process?.env || {};
  const posthogKey = firstNonEmpty(
    env.POSTHOG_PUBLIC_KEY,
    env.VITE_POSTHOG_KEY,
    env.VITE_POSTHOG_PUBLIC_KEY,
  );
  if (!posthogKey) return null;
  const posthogHost = (
    firstNonEmpty(
      env.POSTHOG_PUBLIC_HOST,
      env.VITE_POSTHOG_HOST,
      env.POSTHOG_HOST,
    ) || "https://us.i.posthog.com"
  ).replace(/\\/+$/, "");
  const config = {
    posthogKey,
    posthogHost,
    posthogErrorTracking:
      (env.POSTHOG_ERROR_TRACKING || "").trim().toLowerCase() !== "false",
  };
  return (
    '<script data-agent-native-posthog-config>' +
    'window.__AGENT_NATIVE_CONFIG__=Object.assign({},window.__AGENT_NATIVE_CONFIG__,' +
    JSON.stringify(config) +
    ");</script>"
  );
}

function getAgentNativeAnalyticsClientConfigScript() {
  const env = globalThis.process?.env || {};
  const configuredAnalytics = getAgentNativeAppConfig().analytics;
  const configuredEndpoint =
    configuredAnalytics.agentNativeEndpoint ===
    "https://analytics.agent-native.com/track"
      ? undefined
      : configuredAnalytics.agentNativeEndpoint;
  const builtPublicKey = ${JSON.stringify(builtAnalyticsPublicKey)};
  const builtEndpoint = ${JSON.stringify(builtAnalyticsEndpoint)};
  const publicKey = firstNonEmpty(
    configuredAnalytics.agentNativePublicKey,
    env.AGENT_NATIVE_ANALYTICS_PUBLIC_KEY,
    env.VITE_AGENT_NATIVE_ANALYTICS_PUBLIC_KEY,
    builtPublicKey,
  );
  if (!publicKey) return null;
  const endpoint =
    firstNonEmpty(
      configuredEndpoint,
      env.AGENT_NATIVE_ANALYTICS_ENDPOINT,
      env.VITE_AGENT_NATIVE_ANALYTICS_ENDPOINT,
      builtEndpoint,
    ) || "https://analytics.agent-native.com/track";
  const config = {
    agentNativeAnalyticsPublicKey: publicKey,
    agentNativeAnalyticsEndpoint: endpoint,
  };
  return (
    '<script data-agent-native-analytics-config>' +
    'window.__AGENT_NATIVE_CONFIG__=Object.assign({},window.__AGENT_NATIVE_CONFIG__,' +
    JSON.stringify(config) +
    ");</script>"
  );
}

function getRealtimeClientConfigScript() {
  // MUST stay byte-for-byte consistent with resolveRealtimeClientConfig in
  // server/sentry-config.ts and hostedRealtimeTransportEnabled in
  // server/poll.ts (worker bundles a string copy; it can't import them).
  // One gate — the transport var. The gateway URL is derived, so a
  // self-registering app needs one env var instead of three; an app with no
  // channel still fails closed one layer down, at the token mint.
  const env = globalThis.process?.env || {};
  if (firstNonEmpty(env.AGENT_NATIVE_REALTIME_TRANSPORT) !== "hosted") {
    return null;
  }
  const explicit = firstNonEmpty(env.AGENT_NATIVE_REALTIME_GATEWAY_URL);
  const builderGateway = firstNonEmpty(env.BUILDER_GATEWAY_BASE_URL);
  const gatewayBaseUrl =
    explicit ||
    \`\${(builderGateway || "https://api.builder.io/agent-native/gateway/v1").replace(/\\/+$/, "")}/realtime\`;
  const config = { realtime: { transport: "hosted", gatewayBaseUrl } };
  return (
    '<script data-agent-native-realtime-config>' +
    'window.__AGENT_NATIVE_CONFIG__=Object.assign({},window.__AGENT_NATIVE_CONFIG__,' +
    JSON.stringify(config) +
    ");</script>"
  );
}

function getAppOriginClientConfigScript() {
  // MUST stay consistent with resolvePublicAppOriginConfig in
  // server/app-origin-config.ts, and with the alias order declared on
  // app.id / app.workspaceId / app.basePath / app.url / workspace.* in
  // app-config (worker bundles a string copy; it can't import them). Impersonal values only —
  // this ships into the CDN-cached shell.
  const env = globalThis.process?.env || {};
  const appUrl = firstNonEmpty(
    env.APP_URL,
    env.VITE_APP_URL,
    env.BETTER_AUTH_URL,
    env.VITE_BETTER_AUTH_URL,
  );
  const workspaceGatewayUrl = firstNonEmpty(
    env.WORKSPACE_GATEWAY_URL,
    env.VITE_WORKSPACE_GATEWAY_URL,
  );
  const workspaceOAuthOrigin = firstNonEmpty(
    env.WORKSPACE_OAUTH_ORIGIN,
    env.VITE_WORKSPACE_OAUTH_ORIGIN,
  );
  const workspaceRuntime = [
    env.AGENT_NATIVE_WORKSPACE,
    env.VITE_AGENT_NATIVE_WORKSPACE,
  ].some((value) => isTruthyRuntimeValue(value)) ||
    Boolean(
      firstNonEmpty(
        env.AGENT_NATIVE_WORKSPACE_APPS_JSON,
        env.VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON,
      ),
    );
  const appConfig = getAgentNativeAppConfig();
  const workspaceAppMountConfig = (() => {
    const raw = firstNonEmpty(
      env.AGENT_NATIVE_WORKSPACE_APPS_JSON,
      env.VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON,
    );
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      const entries = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === "object" && "apps" in parsed
          ? parsed.apps
          : null;
      if (!Array.isArray(entries)) return;
      const mounts = entries
        .map((entry) => {
          if (!entry || typeof entry !== "object") return null;
          const id = typeof entry.id === "string" ? entry.id : undefined;
          let rawPath = null;
          if (typeof entry.path === "string") rawPath = entry.path;
          else if (id) rawPath = "/" + id;
          if (!rawPath) return null;
          const normalized = normalizeAppBasePath(rawPath);
          return { id, path: normalized || "/" };
        })
        .filter(Boolean);
      const paths = Array.from(
        new Set(mounts.map((mount) => mount.path).filter((mount) => mount !== "/")),
      );
      const workspaceAppId = appConfig.app.workspaceId;
      const currentPath =
        typeof workspaceAppId === "string" && workspaceAppId.trim().length > 0
          ? mounts.find((mount) => mount.id === workspaceAppId)?.path
          : undefined;
      return paths.length || currentPath
        ? {
            ...(paths.length ? { paths } : {}),
            ...(currentPath ? { currentPath } : {}),
          }
        : undefined;
    } catch {
      return;
    }
  })();
  const configuredWorkspaceAppPath =
    typeof appConfig.app.basePath === "string" && appConfig.app.basePath.trim()
      ? normalizeAppBasePath(appConfig.app.basePath) || "/"
      : "";
  const workspaceAppPath =
    workspaceAppMountConfig?.currentPath ??
    (workspaceRuntime ? configuredWorkspaceAppPath : "");
  const explicitRootPath =
    workspaceAppMountConfig?.currentPath === "/" ||
    (typeof appConfig.app.basePath === "string" &&
      appConfig.app.basePath.trim().length > 0 &&
      normalizeAppBasePath(appConfig.app.basePath) === "");
  const frameworkRoutePrefix = (
    process.env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX || ""
  ).trim();
  const config = {
    ...(appConfig.app.id ? { appId: appConfig.app.id } : {}),
    ...(appConfig.app.workspaceId
      ? { workspaceAppId: appConfig.app.workspaceId }
      : {}),
    ...(workspaceAppPath ? { workspaceAppPath } : {}),
    appHomePath: resolveAgentNativeAppHomePath(
      appConfig.app,
      appConfig.workspace,
    ),
    ...(appUrl ? { appUrl } : {}),
    ...(workspaceGatewayUrl ? { workspaceGatewayUrl } : {}),
    ...(workspaceOAuthOrigin ? { workspaceOAuthOrigin } : {}),
    ...(workspaceRuntime ? { workspaceRuntime: true } : {}),
    ...(workspaceAppMountConfig?.paths
      ? { workspaceAppMountPaths: workspaceAppMountConfig.paths }
      : {}),
    ...(explicitRootPath ? { explicitRootPath: true } : {}),
    ...(frameworkRoutePrefix ? { frameworkRoutePrefix } : {}),
  };
  const toUnicodeEscape = (character) =>
    String.fromCharCode(92) +
    "u" +
    character.charCodeAt(0).toString(16).padStart(4, "0");
  let serializedConfig = JSON.stringify(config).replace(/[<>&]/g, toUnicodeEscape);
  for (const character of [String.fromCharCode(0x2028), String.fromCharCode(0x2029)]) {
    serializedConfig = serializedConfig
      .split(character)
      .join(toUnicodeEscape(character));
  }
  if (Object.keys(config).length === 0) return null;
  return (
    '<script data-agent-native-app-origin-config>' +
    'window.__AGENT_NATIVE_CONFIG__=Object.assign({},window.__AGENT_NATIVE_CONFIG__,' +
    serializedConfig +
    ");</script>"
  );
}

function injectHeadScript(html, script) {
  if (!script) return html;
  const headCloseIdx = html.indexOf("</head>");
  if (headCloseIdx === -1) return html;
  return html.slice(0, headCloseIdx) + script + html.slice(headCloseIdx);
}

// Resolved from AGENT_NATIVE_SSR_CACHE at build time.
const SSR_CACHE_HEADERS = ${JSON.stringify(ssrCacheHeaders)};
const CHUNK_RECOVERY_ALIAS_CACHE_HEADERS = ${JSON.stringify(chunkRecoveryCacheHeaders)};
const SSR_CACHE_KEY_HEADERS = ${JSON.stringify(ssrCacheKeyHeaders)};
const SSR_QUERY_CACHE_KEY_HEADER = ${JSON.stringify(SSR_QUERY_CACHE_KEY_HEADER)};
const SSR_MAX_AGE_HEADER = ${JSON.stringify(SSR_MAX_AGE_HEADER)};
// The longest windows a route's SSR_MAX_AGE_HEADER can ask for; null when the
// deployment stores nothing.
const SSR_ROUTE_CACHE_LIMITS = ${JSON.stringify(ssrRouteLimits)};
const SSR_UNSTORED_CACHE_HEADERS = ${JSON.stringify(DISABLED_SSR_CACHE_HEADERS)};
const SSR_ROUTE_BROWSER_CACHE_CONTROL = ${JSON.stringify(CHUNK_RECOVERY_BROWSER_CACHE_CONTROL)};
const SSR_CACHEABLE_ERROR_STATUSES = new Set(${JSON.stringify(SSR_CACHEABLE_ERROR_STATUSES)});
const CHUNK_RECOVERY_PATH_SUFFIX = ${JSON.stringify(CHUNK_RECOVERY_PATH_SUFFIX)};
const CHUNK_RECOVERY_QUERY_PARAM = ${JSON.stringify(CHUNK_RECOVERY_QUERY_PARAM)};
const CHUNK_RECOVERY_QUERY_VALUE = ${JSON.stringify(CHUNK_RECOVERY_QUERY_VALUE)};
const SSR_AUTH_REDIRECT_COOKIE_NAME = ${JSON.stringify(ssrAuthRedirectCookieName)};
const DEFAULT_SPECULATION_RULES_PATH = ${JSON.stringify(DEFAULT_SPECULATION_RULES_PATH)};
const IMMUTABLE_ASSET_CACHE_CONTROL = ${JSON.stringify(IMMUTABLE_ASSET_CACHE_CONTROL)};
const IMMUTABLE_ASSET_PATHS = new Set(${JSON.stringify(
    [...new Set(immutableAssetPaths)].sort(),
  )});
const AGENT_NATIVE_SOCIAL_IMAGE_PATH = ${JSON.stringify(
    AGENT_NATIVE_SOCIAL_IMAGE_PATH,
  )};
const AGENT_NATIVE_SOCIAL_IMAGE_CACHE_BUSTER = ${JSON.stringify(
    AGENT_NATIVE_SOCIAL_IMAGE_CACHE_BUSTER,
  )};
const AGENT_NATIVE_SOCIAL_IMAGE_ALT = ${JSON.stringify(
    AGENT_NATIVE_SOCIAL_IMAGE_ALT,
  )};
const AGENT_NATIVE_SOCIAL_IMAGE_TYPE = ${JSON.stringify(
    AGENT_NATIVE_SOCIAL_IMAGE_TYPE,
  )};
const AGENT_NATIVE_SOCIAL_IMAGE_WIDTH = ${JSON.stringify(
    AGENT_NATIVE_SOCIAL_IMAGE_WIDTH,
  )};
const AGENT_NATIVE_SOCIAL_IMAGE_HEIGHT = ${JSON.stringify(
    AGENT_NATIVE_SOCIAL_IMAGE_HEIGHT,
  )};
const OG_IMAGE_META_RE = /<meta\\b(?=[^>]*\\bproperty=(["'])og:image\\1)[^>]*>/i;
const TWITTER_CARD_META_RE = /<meta\\b(?=[^>]*\\bname=(["'])twitter:card\\1)[^>]*>/i;
const TWITTER_IMAGE_META_RE = /<meta\\b(?=[^>]*\\bname=(["'])twitter:image\\1)[^>]*>/i;

function getAgentNativeAuthRedirectScript() {
  return getAgentNativeSsrAuthRedirectScript(
    SSR_AUTH_REDIRECT_COOKIE_NAME,
    resolveAgentNativeAppHomePath(
      getAgentNativeAppConfig().app,
      getAgentNativeAppConfig().workspace,
    ),
    getAgentNativeFrameworkRoutePrefix(),
  );
}

function withAgentNativeSocialImageCacheBuster(image) {
  const separator = image.includes("?") ? "&" : "?";
  return image + separator + "v=" + encodeURIComponent(AGENT_NATIVE_SOCIAL_IMAGE_CACHE_BUSTER);
}

function defaultSocialImageUrl(request, basePath) {
  return withAgentNativeSocialImageCacheBuster(
    new URL(prefixMountedPath(AGENT_NATIVE_SOCIAL_IMAGE_PATH, basePath), request.url).toString()
  );
}

function injectDefaultSocialImageMeta(html, imageUrl) {
  const headCloseIdx = html.indexOf("</head>");
  if (headCloseIdx === -1) return html;

  const hasAnySocialImage =
    OG_IMAGE_META_RE.test(html) || TWITTER_IMAGE_META_RE.test(html);
  const tags = [];

  if (!hasAnySocialImage) {
    tags.push('<meta property="og:image" content="' + imageUrl + '">');
    tags.push('<meta property="og:image:secure_url" content="' + imageUrl + '">');
    tags.push('<meta property="og:image:type" content="' + AGENT_NATIVE_SOCIAL_IMAGE_TYPE + '">');
    tags.push('<meta property="og:image:width" content="' + AGENT_NATIVE_SOCIAL_IMAGE_WIDTH + '">');
    tags.push('<meta property="og:image:height" content="' + AGENT_NATIVE_SOCIAL_IMAGE_HEIGHT + '">');
    tags.push('<meta property="og:image:alt" content="' + AGENT_NATIVE_SOCIAL_IMAGE_ALT + '">');
  }
  if (!TWITTER_CARD_META_RE.test(html)) {
    tags.push('<meta name="twitter:card" content="summary_large_image">');
  }
  if (!hasAnySocialImage) {
    tags.push('<meta name="twitter:image" content="' + imageUrl + '">');
    tags.push('<meta name="twitter:image:alt" content="' + AGENT_NATIVE_SOCIAL_IMAGE_ALT + '">');
  }

  if (tags.length === 0) return html;
  return html.slice(0, headCloseIdx) + tags.join("") + html.slice(headCloseIdx);
}

function isSsrHtmlOrDataResponse(headers, status, pathname) {
  if (status < 200) return false;
  if (status >= 400 && !SSR_CACHEABLE_ERROR_STATUSES.has(status)) return false;
  const contentType = (headers.get("content-type") || "").toLowerCase();
  if (contentType.includes("text/html")) return true;
  return pathname.endsWith(".data") && contentType.includes("text/x-script");
}

// Mirror parseSsrMaxAge and ssrCacheHeadersWithin in shared/cache-control.ts;
// build.spec.ts checks this worker against them.
function parseSsrMaxAge(raw) {
  if (raw == null) return null;
  const value = raw.trim();
  return /^\\d+$/.test(value) ? Number(value) : 0;
}

function sharedWithin(window, seconds) {
  return (
    "s-maxage=" +
    Math.min(seconds, window.maxAge) +
    ", stale-while-revalidate=" +
    Math.min(seconds, window.stale)
  );
}

function ssrCacheHeadersWithin(seconds) {
  if (!SSR_ROUTE_CACHE_LIMITS || seconds <= 0) return SSR_UNSTORED_CACHE_HEADERS;
  return {
    "cache-control": SSR_ROUTE_BROWSER_CACHE_CONTROL,
    "cdn-cache-control": "public, " + sharedWithin(SSR_ROUTE_CACHE_LIMITS.cdn, seconds),
    "netlify-cdn-cache-control":
      "public, durable, " + sharedWithin(SSR_ROUTE_CACHE_LIMITS.netlify, seconds),
  };
}

/**
 * Apply the SSR cache policy to the response headers.
 *
 * SSR HTML and React Router .data responses are one impersonal public shell.
 * Always overwrite route cache hints so generated edge workers cannot drift
 * from the canonical Nitro/Netlify handler or send normal pages to origin.
 */
function applyDefaultSsrCacheHeader(headers, status, pathname, isRecoveryAlias = false, isLegacyRecovery = false) {
  const varyByQuery =
    (headers.get(SSR_QUERY_CACHE_KEY_HEADER) || "").trim().toLowerCase() === "query";
  headers.delete(SSR_QUERY_CACHE_KEY_HEADER);
  const routeMaxAge = parseSsrMaxAge(headers.get(SSR_MAX_AGE_HEADER));
  headers.delete(SSR_MAX_AGE_HEADER);
  if (!isSsrHtmlOrDataResponse(headers, status, pathname)) return;

  headers.delete("set-cookie");
  const vary = headers.get("vary");
  if (vary) {
    const publicVary = vary
      .split(",")
      .map((value) => value.trim())
      .filter((value) => {
        const normalized = value.toLowerCase();
        return normalized && normalized !== "*" && normalized !== "cookie" && normalized !== "authorization";
      });
    if (publicVary.length > 0) headers.set("vary", publicVary.join(", "));
    else headers.delete("vary");
  }

  const cacheHeaders =
    routeMaxAge === null ? SSR_CACHE_HEADERS : ssrCacheHeadersWithin(routeMaxAge);
  for (const [name, value] of Object.entries(cacheHeaders)) {
    headers.set(name, value);
  }
  const netlifyVary = varyByQuery
    ? SSR_CACHE_KEY_HEADERS["netlify-vary"]
      ? "query"
      : undefined
    : isLegacyRecovery && SSR_CACHE_KEY_HEADERS["netlify-vary"]
      ? SSR_CACHE_KEY_HEADERS["netlify-vary"] + "|" + CHUNK_RECOVERY_QUERY_PARAM
      : SSR_CACHE_KEY_HEADERS["netlify-vary"];
  if (netlifyVary) headers.set("netlify-vary", netlifyVary);
  else headers.delete("netlify-vary");
  if (isRecoveryAlias || isLegacyRecovery) {
    for (const [name, value] of Object.entries(CHUNK_RECOVERY_ALIAS_CACHE_HEADERS)) {
      headers.set(name, value);
    }
  }
}

function applyDefaultSpeculationRulesHeader(headers, status, basePath) {
  if (status < 200 || status >= 400) return;
  if (headers.has("speculation-rules")) return;

  const contentType = (headers.get("content-type") || "").toLowerCase();
  if (!contentType.includes("text/html")) return;

  // Cloudflare Speed Brain injects Speculation-Rules when origin omits this
  // header. Those browser prefetches carry Sec-Purpose: prefetch and
  // Cloudflare can return 503 before the request reaches origin. Publish an
  // explicit no-op ruleset by default; apps can still provide their own header.
  headers.set("speculation-rules", '"' + prefixMountedPath(DEFAULT_SPECULATION_RULES_PATH, basePath) + '"');
}
function isImmutableAssetRequest(request) {
  const pathname = stripAppBasePath(new URL(request.url).pathname);
  return IMMUTABLE_ASSET_PATHS.has(pathname);
}

function applyImmutableAssetCacheHeaders(response, request) {
  if (!isImmutableAssetRequest(request)) return response;
  if (!((response.status >= 200 && response.status < 300) || response.status === 304)) {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", IMMUTABLE_ASSET_CACHE_CONTROL);
  headers.set("CDN-Cache-Control", IMMUTABLE_ASSET_CACHE_CONTROL);
  headers.set("Netlify-CDN-Cache-Control", IMMUTABLE_ASSET_CACHE_CONTROL);
  headers.set("Access-Control-Allow-Origin", "*");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function rewriteMountedResponse(response, basePath, pathname, request, isRecoveryAlias = false, isLegacyRecovery = false) {
  const clientConfigScript =
    [
      getSentryClientConfigScript(),
      getAgentNativeAnalyticsClientConfigScript(),
      getPostHogClientConfigScript(),
      getRealtimeClientConfigScript(),
      getAppOriginClientConfigScript(),
      pathname === "/" ? getAgentNativeAuthRedirectScript() : null,
    ]
      .filter(Boolean)
      .join("") || null;
  const headers = new Headers(response.headers);
  applyDefaultSsrCacheHeader(headers, response.status, pathname, isRecoveryAlias, isLegacyRecovery);
  applyDefaultSpeculationRulesHeader(headers, response.status, basePath);

  const location = headers.get("location");
  if (location?.startsWith("/") && !location.startsWith("//")) {
    headers.set("location", prefixMountedPath(location, basePath));
  }

  const contentType = headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("text/html") || !response.body) {
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  const html = await response.text();
  headers.delete("content-length");
  return new Response(
    injectHeadScript(
      injectDefaultSocialImageMeta(
        prefixMountedHtml(html, basePath),
        defaultSocialImageUrl(request, basePath),
      ),
      clientConfigScript,
    ),
    {
      status: response.status,
      statusText: response.statusText,
      headers,
    },
  );
}

function requestWithMethod(request, method) {
  return copyCloudflareRequestMetadata(
    request,
    new Request(request.url, {
      method,
      headers: request.headers,
      signal: request.signal,
    }),
  );
}

function requestWithPathname(request, pathname) {
  const url = new URL(request.url);
  if (url.pathname === pathname) return request;
  url.pathname = pathname;
  return copyCloudflareRequestMetadata(request, new Request(url, request));
}

function requestForAnonymousSsr(request) {
  const headers = new Headers(request.headers);
  headers.delete("cookie");
  headers.delete("authorization");
  const init = new Proxy(request, {
    get(target, key) {
      return key === "headers" ? headers : Reflect.get(target, key, target);
    },
  });
  return copyCloudflareRequestMetadata(
    request,
    new Request(request.url, init),
  );
}

function isStaticAppShellRequest(request) {
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  const p = stripChunkRecoveryPathSuffix(
    stripAppBasePath(new URL(request.url).pathname)
  );
  if (
    p.startsWith("/.well-known/") ||
    isFrameworkPath(p) ||
    isApiPath(p) ||
    p === "/favicon.ico" ||
    p === "/favicon.png" ||
    /\\.\\w+$/.test(p)
  ) {
    return false;
  }
  return true;
}

async function fetchStaticAppShell(request, env) {
  if (!env?.ASSETS || !isStaticAppShellRequest(request)) return null;
  const basePath = getAppBasePath();
  const requestUrl = new URL(request.url);
  const appPath = stripAppBasePath(requestUrl.pathname);
  const isRecoveryAlias = isChunkRecoveryPath(appPath);
  const isLegacyRecovery = isLegacyChunkRecoveryRequest(requestUrl);
  const p = stripChunkRecoveryPathSuffix(appPath);
  const shellRequest = requestWithPathname(
    requestWithMethod(request, "GET"),
    "/index.html",
  );
  let response;
  try {
    response = await env.ASSETS.fetch(shellRequest);
  } catch {
    return null;
  }
  if (response.status === 404) return null;
  if (request.method === "HEAD") {
    return rewriteMountedResponse(
      new Response(null, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      }),
      basePath,
      p,
      request,
      isRecoveryAlias,
      isLegacyRecovery,
    );
  }
  return rewriteMountedResponse(
    response,
    basePath,
    p,
    request,
    isRecoveryAlias,
    isLegacyRecovery,
  );
}

// API route handlers
${routeImports.join("\n")}

// Action handlers (auto-discovered from actions/)
${actionImports.join("\n")}

// Server plugins
${pluginImports.join("\n")}

let _handler;

async function getHandler() {
  if (_handler) return _handler;

  const app = new H3();

  // Build a fake nitroApp surface so framework plugins (which expect
  // \`nitroApp.h3["~middleware"]\`) can register routes via getH3App().
  const noop = () => {};
  const nitroApp = {
    h3: app,
    hooks: { hook: noop, callHook: noop, hookOnce: noop },
    captureError: noop,
  };

  // CORS — applied as global middleware via .use(handler)
  app.use(defineEventHandler((event) => {
    if (event.req.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type,Authorization,X-Requested-With,X-Request-Source,X-Content-Save-Origin,X-Agent-Native-CSRF,X-User-Timezone,X-User-Locale,X-Agent-Native-Session-Id,X-Agent-Native-Client-Platform,X-Agent-Native-Desktop-Verifier,X-Agent-Native-Test-Traffic,X-Agent-Native-Tool-Bridge,X-Agent-Native-Tool-Id,X-Agent-Native-Frontend,X-Agent-Native-Client-Compatibility,X-Agent-Native-Build-Id,X-Agent-Native-Embed-Target",
        },
      });
    }
  }));

  // Run plugins — they call getH3App(nitroApp).use(path, handler) which
  // pushes path-prefix middleware onto app["~middleware"].
  // Pre-mark every build-time plugin slot before any plugin awaits the runtime
  // default bootstrap. Bundled serverless workers often lack server/plugins/
  // on disk, so runtime discovery would otherwise auto-mount duplicate
  // framework defaults before later custom plugins get a chance to mark
  // themselves as provided.
${generatedPluginMarks.map((stem) => `  markGeneratedPluginProvided(nitroApp, ${JSON.stringify(stem)});`).join("\n")}
${hasActions ? `  mountGeneratedUiActionCapabilityRoute(nitroApp, "/_agent-native", ${JSON.stringify(builtAppBasePath)});` : ""}
${pluginCalls.join("\n")}

${
  hasActions
    ? `  async function getGeneratedUiActionContext(event, embedded) {
    if (embedded) {
      // A full-app panel's own requests carry its owner's UI authority, as in
      // the Nitro action route; any other embed does not.
      if (event.req.headers.get("x-agent-native-frontend") !== "1") return null;
      const embedSession = await resolveGeneratedEmbedSession(event);
      if (embedSession?.scope !== GENERATED_FULL_APP_EMBED_SCOPE) return null;
      const userEmail = embedSession.email.trim().toLowerCase();
      if (
        !userEmail ||
        (!presentsGeneratedFullAppEmbedToken(event, embedSession) &&
          (!hasGeneratedSameOriginBrowserEvidence(event) ||
            !hasGeneratedUiActionCapability(event, userEmail)))
      ) {
        return null;
      }
      const orgId =
        embedSession.orgId ?? (await resolveGeneratedOrgId(event, userEmail)) ?? undefined;
      return { userEmail, orgId };
    }
    if (event.req.headers.has("authorization")) {
      return null;
    }
    const session = await getGeneratedBrowserCookieSession(event);
    const userEmail =
      typeof session?.email === "string" ? session.email.trim().toLowerCase() : undefined;
    if (
      !userEmail ||
      !hasGeneratedSameOriginBrowserEvidence(event) ||
      !hasGeneratedUiActionCapability(event, userEmail)
    ) {
      return null;
    }
    const orgId = (await resolveGeneratedOrgId(event, userEmail)) ?? undefined;
    return { userEmail, orgId };
  }
`
    : ""
}

  // Register API routes
${routeRegistrations.join("\n")}

  // Register action routes (/_agent-native/actions/*)
${actionRegistrations.join("\n")}

${
  includeReactRouterSsr
    ? `  // SSR catch-all for React Router
  const rrHandler = createRequestHandler(() => serverBuild);
  app.all("/**", defineEventHandler(async (event) => {
    const basePath = getAppBasePath();
    const requestUrl = new URL(event.req.url);
    const appPath = stripAppBasePath(requestUrl.pathname);
    const isRecoveryAlias = isChunkRecoveryPath(appPath);
    const isLegacyRecovery = isLegacyChunkRecoveryRequest(requestUrl);
    const p = stripChunkRecoveryPathSuffix(appPath);
    if (
      p.startsWith("/.well-known/") ||
      isFrameworkPath(p) ||
      isApiPath(p) ||
      p === "/favicon.ico" ||
      p === "/favicon.png" ||
      (/\\.\\w+$/.test(p) && !p.endsWith(".data"))
    ) {
      return new Response(null, { status: 404 });
    }
    const request = requestForAnonymousSsr(requestWithPathname(event.req, p));
    const anonymousContext = { userEmail: undefined, orgId: undefined };
    if (event.req.method === "HEAD") {
      const getRequest = requestWithMethod(request, "GET");
      const response = await runWithRequestContext(
        anonymousContext,
        () => rrHandler(getRequest)
      );
      return rewriteMountedResponse(
        new Response(null, {
          status: response.status,
          statusText: response.statusText,
          headers: response.headers,
        }),
        basePath,
        p,
        getRequest,
        isRecoveryAlias,
        isLegacyRecovery
      );
    }
    return rewriteMountedResponse(
      await runWithRequestContext(anonymousContext, () => rrHandler(request)),
      basePath,
      p,
      request,
      isRecoveryAlias,
      isLegacyRecovery
    );
  }));`
    : ""
}

  _handler = app.fetch.bind(app);
  return _handler;
}

${cloudflareBindingsInitScript()}

${cloudflareModuleTimerRestoreScript()}

export default {
  async fetch(request, env, ctx) {
    // Attach the request-scoped continuation hook before any URL rewrite.
    if (typeof ctx?.waitUntil === "function") {
      const requestWithWaitUntil = copyCloudflareRequestMetadata(
        request,
        new Request(request.url, request),
      );
      requestWithWaitUntil.waitUntil = ctx.waitUntil.bind(ctx);
      request = requestWithWaitUntil;
    }
    initializeBindings(env);
    // Unlike the Module entry, every dependency here is statically imported
    // (see routeImports/actionImports above), so patchCloudflareModuleServerOutput's
    // shim has already run — and already re-neutered setInterval — by the
    // time this handler body executes. No loadHandler()-style deferred
    // import to wait on: restoring here is always safe and always needed.
    __cfRestoreModuleTimers();

    // Try serving static assets first (CF Pages advanced mode).
    // Only attempt this for GET/HEAD — the ASSETS binding is a static file
    // server and returns 405 for any other method, which would short-circuit
    // API calls (PUT/POST/DELETE to /_agent-native/*) before they reach our
    // h3 middleware.
    if (env?.ASSETS && (request.method === "GET" || request.method === "HEAD")) {
      try {
        const assetResponse = await env.ASSETS.fetch(request);
        if (assetResponse.status !== 404) {
          return applyImmutableAssetCacheHeaders(assetResponse, request);
        }
      } catch {
        // Asset fetch failed — fall through to SSR
      }
    }

    const handler = await getHandler();
    const response = await handler(requestWithMountedApiPrefixStripped(request));
${
  includeReactRouterSsr
    ? "    return response;"
    : `    if (response.status === 404) {
      const shellResponse = await fetchStaticAppShell(request, env);
      if (shellResponse) return shellResponse;
    }
    return response;`
}
  }
};
`;
}

function findReactRouterManifest(distDir: string): ReactRouterAssetManifest {
  const assetsDir = path.join(distDir, "assets");
  const manifestFile = fs
    .readdirSync(assetsDir)
    .find((file) => /^manifest-[\w-]+\.js$/.test(file));
  if (!manifestFile) {
    throw new Error(`React Router client manifest not found in ${assetsDir}`);
  }

  const source = fs.readFileSync(path.join(assetsDir, manifestFile), "utf8");
  const match = source.match(/^window\.__reactRouterManifest=(.*);?\s*$/);
  if (!match) {
    throw new Error(`Could not parse React Router manifest ${manifestFile}`);
  }

  return JSON.parse(match[1].replace(/;$/, "")) as ReactRouterAssetManifest;
}

function clientAssetLogicalName(fileName: string): string {
  const extension = path.extname(fileName);
  if (!extension) return fileName;
  const stem = fileName.slice(0, -extension.length);
  return `${stem.replace(/-[A-Za-z0-9_-]{8,}$/, "")}${extension}`;
}

function createPairedClientAssetReplacements(
  trustedClientDirectory: string,
  pairedClientDirectory: string,
): Map<string, string> {
  const trustedAssetsDirectory = path.join(trustedClientDirectory, "assets");
  const pairedAssetsDirectory = path.join(pairedClientDirectory, "assets");
  if (
    !fs.existsSync(trustedAssetsDirectory) ||
    !fs.existsSync(pairedAssetsDirectory)
  ) {
    return new Map();
  }

  const pairedByLogicalName = new Map<string, string | undefined>();
  for (const fileName of fs.readdirSync(pairedAssetsDirectory)) {
    const logicalName = clientAssetLogicalName(fileName);
    if (!pairedByLogicalName.has(logicalName)) {
      pairedByLogicalName.set(logicalName, fileName);
    } else {
      pairedByLogicalName.set(logicalName, undefined);
    }
  }

  const replacements = new Map<string, string>();
  for (const fileName of fs.readdirSync(trustedAssetsDirectory)) {
    const pairedFileName = pairedByLogicalName.get(
      clientAssetLogicalName(fileName),
    );
    if (pairedFileName && pairedFileName !== fileName) {
      replacements.set(`/assets/${fileName}`, `/assets/${pairedFileName}`);
    }
  }
  return replacements;
}

function replacePairedClientAssetReferences(
  source: string,
  replacements: Map<string, string>,
): string {
  return source.replace(
    /[/]assets[/][A-Za-z0-9][A-Za-z0-9._-]*/g,
    (reference) => replacements.get(reference) ?? reference,
  );
}

const REACT_ROUTER_ASSET_MANIFEST_FIELDS = [
  "module",
  "imports",
  "css",
  "clientActionModule",
  "clientLoaderModule",
  "clientMiddlewareModule",
  "hydrateFallbackModule",
] as const;

type ManifestRecord = Record<string, unknown>;

function asManifestRecord(value: unknown, label: string): ManifestRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`React Router ${label} is not an object`);
  }
  return value as ManifestRecord;
}

function copyReactRouterAssetManifestFields(
  target: ManifestRecord,
  source: ManifestRecord,
): void {
  for (const field of REACT_ROUTER_ASSET_MANIFEST_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(source, field)) {
      target[field] = source[field];
    }
  }
}

function mergeReactRouterServerManifest(
  serverManifest: unknown,
  clientManifest: ReactRouterAssetManifest,
): ManifestRecord {
  const serverManifestRecord = asManifestRecord(
    serverManifest,
    "server manifest",
  );
  const serverEntry = asManifestRecord(
    serverManifestRecord.entry,
    "server manifest entry",
  );
  const clientManifestRecord = clientManifest as unknown as ManifestRecord;
  const clientEntry = asManifestRecord(
    clientManifestRecord.entry,
    "client manifest entry",
  );
  copyReactRouterAssetManifestFields(serverEntry, clientEntry);

  const serverRoutes = asManifestRecord(
    serverManifestRecord.routes,
    "server manifest routes",
  );
  const clientRoutes = asManifestRecord(
    clientManifestRecord.routes,
    "client manifest routes",
  );
  const serverRouteIds = Object.keys(serverRoutes).sort();
  const clientRouteIds = Object.keys(clientRoutes).sort();
  if (serverRouteIds.join("\n") !== clientRouteIds.join("\n")) {
    throw new Error(
      `React Router server/client route manifests differ: server=${serverRouteIds.join(",")} client=${clientRouteIds.join(",")}`,
    );
  }
  for (const routeId of clientRouteIds) {
    copyReactRouterAssetManifestFields(
      asManifestRecord(serverRoutes[routeId], `server route ${routeId}`),
      asManifestRecord(clientRoutes[routeId], `client route ${routeId}`),
    );
  }

  for (const field of ["url", "version", "sri"] as const) {
    if (Object.prototype.hasOwnProperty.call(clientManifestRecord, field)) {
      serverManifestRecord[field] = clientManifestRecord[field];
    }
  }

  return serverManifestRecord;
}

function findJavaScriptObjectEnd(source: string, valueStart: number): number {
  const stack: string[] = [];
  let quote: "'" | '"' | "`" | undefined;
  let escaped = false;
  for (let index = valueStart; index < source.length; index += 1) {
    const character = source[index];
    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (character === "\\") {
        escaped = true;
      } else if (character === quote) {
        quote = undefined;
      }
      continue;
    }
    if (character === "'" || character === '"' || character === "`") {
      quote = character;
      continue;
    }
    if (character === "{" || character === "[" || character === "(") {
      stack.push(character === "{" ? "}" : character === "[" ? "]" : ")");
      continue;
    }
    if (character === "}" || character === "]" || character === ")") {
      if (stack.pop() !== character) {
        throw new Error("React Router server manifest has unbalanced syntax");
      }
      if (stack.length === 0) return index;
    }
  }
  throw new Error("React Router server manifest object is unterminated");
}

function evaluateReactRouterServerManifest(
  source: string,
  serverBuildFile: string,
  valueStart: number,
  valueEnd: number,
): unknown {
  try {
    return runInNewContext(
      `(${source.slice(valueStart, valueEnd + 1)})`,
      Object.create(null),
      { timeout: 1000 },
    );
  } catch (error) {
    throw new Error(
      `Could not parse React Router server manifest ${serverBuildFile}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

function patchReactRouterServerManifestSource(
  source: string,
  serverBuildFile: string,
  clientManifest: ReactRouterAssetManifest,
  unreadable: string[],
): string | undefined {
  const regionStart = source.indexOf(
    "//#region \\0virtual:react-router/server-manifest",
  );
  if (regionStart >= 0) {
    const assignmentStart = source.indexOf(
      "var server_manifest_default = ",
      regionStart,
    );
    const regionEnd = source.indexOf("//#endregion", assignmentStart);
    const assignmentEnd = source.lastIndexOf(";", regionEnd);
    if (
      assignmentStart < 0 ||
      regionEnd < 0 ||
      assignmentEnd < assignmentStart
    ) {
      throw new Error(
        `React Router server manifest assignment not found in ${serverBuildFile}`,
      );
    }
    const valueStart =
      assignmentStart + "var server_manifest_default = ".length;
    const serverManifest = evaluateReactRouterServerManifest(
      source,
      serverBuildFile,
      valueStart,
      assignmentEnd - 1,
    );
    const replacement = JSON.stringify(
      mergeReactRouterServerManifest(serverManifest, clientManifest),
    );
    return (
      source.slice(0, valueStart) + replacement + source.slice(assignmentEnd)
    );
  }

  const assignments =
    /(?:\b[A-Za-z_][\w$]*|\$[\w$]*)\s*=\s*(\{\s*(?:entry|["']entry["'])\s*:)/g;
  for (const match of source.matchAll(assignments)) {
    const valueStart = match.index! + match[0].lastIndexOf("{");
    let valueEnd: number;
    let serverManifest: unknown;
    // Any bundled library can assign an object with an `entry` key, and one
    // that reads a variable can't be evaluated here. The real manifest is plain
    // data; if nothing matches, the caller reports what it couldn't read.
    try {
      valueEnd = findJavaScriptObjectEnd(source, valueStart);
      serverManifest = evaluateReactRouterServerManifest(
        source,
        serverBuildFile,
        valueStart,
        valueEnd,
      );
    } catch (error) {
      unreadable.push(error instanceof Error ? error.message : String(error));
      continue;
    }
    if (
      !serverManifest ||
      typeof serverManifest !== "object" ||
      Array.isArray(serverManifest) ||
      !("routes" in serverManifest) ||
      !("url" in serverManifest)
    ) {
      continue;
    }
    const replacement = JSON.stringify(
      mergeReactRouterServerManifest(serverManifest, clientManifest),
    );
    return (
      source.slice(0, valueStart) + replacement + source.slice(valueEnd + 1)
    );
  }
  return undefined;
}

function patchReactRouterServerManifestInOutput(
  serverDirectory: string,
  trustedClientDirectory: string,
  pairedClientDirectory: string,
): void {
  const clientManifest = findReactRouterManifest(pairedClientDirectory);
  const assetReplacements = createPairedClientAssetReplacements(
    trustedClientDirectory,
    pairedClientDirectory,
  );
  let patchedFile: string | undefined;
  const unreadable: string[] = [];
  walkServerJavaScriptFiles(serverDirectory, (serverBuildFile) => {
    const source = fs.readFileSync(serverBuildFile, "utf8");
    let rewritten = replacePairedClientAssetReferences(
      source,
      assetReplacements,
    );
    if (!patchedFile) {
      const patched = patchReactRouterServerManifestSource(
        rewritten,
        serverBuildFile,
        clientManifest,
        unreadable,
      );
      if (patched !== undefined) {
        rewritten = patched;
        patchedFile = serverBuildFile;
      }
    }
    if (rewritten !== source) fs.writeFileSync(serverBuildFile, rewritten);
  });
  if (!patchedFile) {
    throw new Error(
      [
        `React Router server manifest not found in Nitro output ${serverDirectory}`,
        ...unreadable,
      ].join("\n"),
    );
  }
  console.log(
    `[deploy] Paired React Router server manifest in ${path.relative(process.cwd(), patchedFile)} with ${path.basename(pairedClientDirectory)}`,
  );
}

const NODE_BUILTINS = [
  "assert",
  "async_hooks",
  "buffer",
  "child_process",
  "cluster",
  "console",
  "constants",
  "crypto",
  "dgram",
  "diagnostics_channel",
  "dns",
  "dns/promises",
  "domain",
  "events",
  "fs",
  "fs/promises",
  "http",
  "http2",
  "https",
  "inspector",
  "module",
  "net",
  "os",
  "path",
  "perf_hooks",
  "process",
  "punycode",
  "querystring",
  "readline",
  "repl",
  "stream",
  "stream/web",
  "string_decoder",
  "sqlite",
  "sys",
  "timers",
  "tls",
  "trace_events",
  "tty",
  "url",
  "util",
  "v8",
  "vm",
  "wasi",
  "worker_threads",
  "zlib",
];

export function getNodeBuiltinNames(): string[] {
  return NODE_BUILTINS;
}

export type EsbuildCommand = {
  executable: string;
  args: string[];
};

export function resolveEsbuildCommand(
  platform: NodeJS.Platform = process.platform,
  resolveModule: (specifier: string) => string = (specifier) =>
    createRequire(import.meta.url).resolve(specifier),
): EsbuildCommand {
  let packageJson: string;
  try {
    packageJson = resolveModule("esbuild/package.json");
  } catch {
    throw new Error(
      "[deploy] Could not resolve the esbuild dependency from @agent-native/core. Reinstall dependencies and try the build again.",
    );
  }

  const bin = path.join(path.dirname(packageJson), "bin", "esbuild");
  if (!fs.existsSync(bin)) {
    throw new Error(
      `[deploy] The esbuild launcher is missing at ${bin}. Reinstall dependencies and try the build again.`,
    );
  }

  return platform === "win32"
    ? { executable: process.execPath, args: [bin] }
    : { executable: bin, args: [] };
}

function getDirSize(dir: string): number {
  let size = 0;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      size += getDirSize(fullPath);
    } else {
      size += fs.statSync(fullPath).size;
    }
  }
  return size;
}

export { copyDir };

const FFMPEG_STATIC_PACKAGE_NAME = "ffmpeg-static";
const RESVG_SCOPE = "@resvg";
const RESVG_PACKAGE_PREFIX = "resvg-js";
const SERVERLESS_BROWSER_RUNTIME_CONSUMER = "@agent-native/creative-context";
const PACKAGE_DEPENDENCY_FIELDS = [
  "dependencies",
  "optionalDependencies",
  "devDependencies",
  "peerDependencies",
];
const RUNTIME_PACKAGE_DEPENDENCY_FIELDS = [
  "dependencies",
  "optionalDependencies",
] as const;
const AGENT_NATIVE_BUILD_ENGINE_PACKAGES_ENV_VAR =
  "AGENT_NATIVE_BUILD_ENGINE_PACKAGES";
const SERVERLESS_EXTERNAL_SSR_PACKAGES = [
  "react",
  "react-dom",
  "react-router",
  "@tanstack/react-query",
] as const;
const SERVERLESS_EXTERNAL_SSR_UNUSED_PATHS: Record<string, readonly string[]> =
  {
    "react-dom": [
      "cjs/react-dom-client.development.js",
      "cjs/react-dom-profiling.development.js",
      "cjs/react-dom-profiling.profiling.js",
      "cjs/react-dom-server-legacy.browser.development.js",
      "cjs/react-dom-server-legacy.node.development.js",
      "cjs/react-dom-server.browser.development.js",
      "cjs/react-dom-server.bun.development.js",
      "cjs/react-dom-server.bun.production.js",
      "cjs/react-dom-server.edge.development.js",
      "cjs/react-dom-server.edge.production.js",
      "cjs/react-dom-server.node.development.js",
      "cjs/react-dom-test-utils.development.js",
      "cjs/react-dom-test-utils.production.js",
      "cjs/react-dom.development.js",
      "cjs/react-dom.react-server.development.js",
      "profiling.js",
      "server.bun.js",
      "server.edge.js",
      "server.react-server.js",
      "static.browser.js",
      "static.edge.js",
      "static.react-server.js",
      "test-utils.js",
    ],
    "react-router": ["dist/development", "docs", "CHANGELOG.md"],
    "@tanstack/react-query": [
      "build/codemods",
      "build/legacy",
      "build/query-codemods",
      "src",
    ],
    "@tanstack/query-core": ["build/legacy", "src"],
  };

function resolveDeclaredRuntimePackageNames(projectCwd: string): string[] {
  const manifest = readPackageManifest(projectCwd);
  const packageNames = new Set<string>();
  for (const field of RUNTIME_PACKAGE_DEPENDENCY_FIELDS) {
    const dependencies = manifest?.[field];
    if (
      !dependencies ||
      typeof dependencies !== "object" ||
      Array.isArray(dependencies)
    ) {
      continue;
    }
    for (const packageName of Object.keys(dependencies)) {
      packageNames.add(packageName);
    }
  }
  return [...packageNames].sort();
}

const SERVERLESS_NATIVE_PACKAGE_SUFFIXES = [
  "linux-x64-gnu",
  "linux-x64-musl",
  "linux-arm64-gnu",
  "linux-arm64-musl",
];

export function isServerlessNativePlatformPackage(
  packageName: string,
): boolean {
  return SERVERLESS_NATIVE_PACKAGE_SUFFIXES.some((suffix) =>
    packageName.endsWith(suffix),
  );
}

const SERVERLESS_PLATFORM_PACKAGE_NAME =
  /(?:^|-)(?:darwin|win32|linux|android|freebsd)-[a-z0-9]+(?:-[a-z0-9]+)?$/;
const FFMPEG_STATIC_BINARY_NAMES =
  process.platform === "win32" ? ["ffmpeg.exe", "ffmpeg"] : ["ffmpeg"];
const SERVERLESS_FFMPEG_STATIC_PLATFORM = "linux";
const SERVERLESS_FFMPEG_STATIC_ARCHES = new Set<NodeJS.Architecture>([
  "arm64",
  "x64",
]);
const SERVERLESS_FUNCTION_PACKAGE_DENYLIST = new Set([
  "@vscode/test-electron",
  "electron",
  "electron-builder",
  "electron-updater",
  "electron-vite",
  "fsevents",
  "node-pty",
  "playwright",
  "puppeteer",
  "puppeteer-core",
  "chromium-bidi",
]);

const BARE_RUNTIME_ONLY_PACKAGES = new Set([
  "bare-events",
  "bare-fs",
  "bare-path",
  "bare-stream",
  "bare-url",
  "teex",
]);
type ServerlessFfmpegStaticArch = "arm64" | "x64";

function serverlessFfmpegStaticTargetArchFromEnv(): ServerlessFfmpegStaticArch | null {
  const value = process.env.AGENT_NATIVE_SERVERLESS_FFMPEG_ARCH;
  if (value === "arm64" || value === "x64") return value;
  return null;
}

export function shouldBundleFfmpegStaticForServerless(
  hostPlatform: NodeJS.Platform = process.platform,
  hostArch: NodeJS.Architecture = process.arch,
  targetArch: ServerlessFfmpegStaticArch | null = serverlessFfmpegStaticTargetArchFromEnv(),
): boolean {
  return (
    hostPlatform === SERVERLESS_FFMPEG_STATIC_PLATFORM &&
    targetArch !== null &&
    hostArch === targetArch &&
    SERVERLESS_FFMPEG_STATIC_ARCHES.has(targetArch)
  );
}

function nodeModulesAncestors(startDir: string): string[] {
  const dirs: string[] = [];
  let current = path.resolve(startDir);
  while (true) {
    const candidate = path.join(current, "node_modules");
    if (fs.existsSync(candidate)) dirs.push(candidate);
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return dirs;
}

function manifestDeclaresDependency(
  manifest: Record<string, unknown> | null,
  packageName: string,
): boolean {
  if (!manifest) return false;
  return PACKAGE_DEPENDENCY_FIELDS.some((field) => {
    const deps = manifest[field];
    if (!deps || typeof deps !== "object" || Array.isArray(deps)) return false;
    return Object.prototype.hasOwnProperty.call(deps, packageName);
  });
}

export function findServerlessBrowserRuntimeConsumer(
  projectCwd = cwd,
): string | null {
  const manifest = readPackageManifest(projectCwd);
  for (const packageName of [
    ...SERVERLESS_BROWSER_RUNTIME_PACKAGES,
    "playwright",
    SERVERLESS_BROWSER_RUNTIME_CONSUMER,
  ]) {
    if (manifestDeclaresDependency(manifest, packageName)) return packageName;
    const linked = path.join(
      projectCwd,
      "node_modules",
      ...packageName.split("/"),
    );
    if (fs.existsSync(linked)) return packageName;
  }
  return null;
}

function packageRootFromResolvedPath(
  packageName: string,
  resolvedPath: string,
): string | null {
  let current = path.dirname(resolvedPath);
  while (true) {
    const manifest = readPackageManifest(current);
    if (manifest?.name === packageName) return current;
    const parent = path.dirname(current);
    if (parent === current) return null;
    current = parent;
  }
}

export function findInstalledPackageRoot(
  packageName: string,
  nodeModulesRoots: string[],
  fromPackageDir?: string,
): string | null {
  if (fromPackageDir) {
    try {
      const requireFromPackage = createRequire(
        path.join(fromPackageDir, "package.json"),
      );
      const resolvedPath = requireFromPackage.resolve(packageName);
      const resolvedRoot = packageRootFromResolvedPath(
        packageName,
        resolvedPath,
      );
      if (resolvedRoot) return resolvedRoot;
      // coercion-ok: resolution failure means this optional store lookup is absent.
    } catch {
      // The dependency may be available only through the workspace pnpm store.
    }
  }

  const packagePath = packageName.split("/");
  const pnpmPrefix = `${packageName.replace("/", "+")}@`;
  for (const root of nodeModulesRoots) {
    const direct = path.join(root, ...packagePath);
    if (readPackageManifest(direct)?.name === packageName) return direct;

    const pnpmRoot = path.join(root, ".pnpm");
    if (!fs.existsSync(pnpmRoot)) continue;
    for (const entry of fs.readdirSync(pnpmRoot)) {
      if (!entry.startsWith(pnpmPrefix)) continue;
      const nested = path.join(pnpmRoot, entry, "node_modules", ...packagePath);
      if (readPackageManifest(nested)?.name === packageName) return nested;
    }
  }
  return null;
}

function copyRuntimePackageTree(
  packageName: string,
  packageDir: string,
  serverDir: string,
  nodeModulesRoots: string[],
  copiedPackages: Set<string>,
): number {
  if (copiedPackages.has(packageName)) return 0;
  copiedPackages.add(packageName);

  const destination = path.join(
    serverDir,
    "node_modules",
    ...packageName.split("/"),
  );
  copyDir(packageDir, destination);

  const manifest = readPackageManifest(packageDir);
  const dependencies = manifest?.dependencies;
  if (!dependencies || typeof dependencies !== "object") return 1;

  let copiedCount = 1;
  for (const dependencyName of Object.keys(
    dependencies as Record<string, unknown>,
  )) {
    if (BARE_RUNTIME_ONLY_PACKAGES.has(dependencyName)) continue;
    const dependencyDir = findInstalledPackageRoot(
      dependencyName,
      nodeModulesRoots,
      packageDir,
    );
    if (!dependencyDir) {
      throw new Error(
        `[deploy] Could not resolve ${dependencyName}, required by ${packageName}, for the serverless browser runtime.`,
      );
    }
    copiedCount += copyRuntimePackageTree(
      dependencyName,
      dependencyDir,
      serverDir,
      nodeModulesRoots,
      copiedPackages,
    );
  }
  return copiedCount;
}

function pruneExternalSsrPackageArtifacts(
  serverDir: string,
  packageName: string,
): void {
  const packageDir = path.join(
    serverDir,
    "node_modules",
    ...packageName.split("/"),
  );
  if (!fs.existsSync(packageDir)) return;

  for (const relativePath of SERVERLESS_EXTERNAL_SSR_UNUSED_PATHS[
    packageName
  ] ?? []) {
    fs.rmSync(path.join(packageDir, relativePath), {
      recursive: true,
      force: true,
    });
  }
  for (const sourceMap of fs.globSync("**/*.map", { cwd: packageDir })) {
    fs.rmSync(path.join(packageDir, sourceMap), { force: true });
  }
  if (packageName.startsWith("@tanstack/")) {
    for (const cjsFile of fs.globSync("**/*.cjs", { cwd: packageDir })) {
      if (cjsFile.startsWith("build/modern/")) continue;
      fs.rmSync(path.join(packageDir, cjsFile), { force: true });
    }
    for (const declaration of fs.globSync("**/*.d.cts", { cwd: packageDir })) {
      fs.rmSync(path.join(packageDir, declaration), { force: true });
    }
  }
}

export function copyInstalledBrowserRuntimePackages(
  serverDir: string | undefined,
  projectCwd = cwd,
): number {
  if (!serverDir || !fs.existsSync(serverDir)) return 0;

  const nodeModulesRoots = nodeModulesAncestors(projectCwd);
  const consumer = findServerlessBrowserRuntimeConsumer(projectCwd);
  if (!consumer) {
    const skippedBytes = SERVERLESS_BROWSER_RUNTIME_PACKAGES.reduce(
      (total, packageName) => {
        const packageDir = findInstalledPackageRoot(
          packageName,
          nodeModulesRoots,
        );
        return packageDir ? total + getDirSize(packageDir) : total;
      },
      0,
    );
    console.log(
      `[deploy] Skipped the serverless browser runtime (${SERVERLESS_BROWSER_RUNTIME_PACKAGES.join(
        ", ",
      )}): this app depends on neither ${SERVERLESS_BROWSER_RUNTIME_CONSUMER} ` +
        `nor a browser package. Kept ${(skippedBytes / 1024 / 1024).toFixed(1)}MB out of every emitted function.`,
    );
    return 0;
  }

  const copiedPackages = new Set<string>();
  let copiedCount = 0;
  for (const packageName of SERVERLESS_BROWSER_RUNTIME_PACKAGES) {
    const packageDir = findInstalledPackageRoot(packageName, nodeModulesRoots);
    if (!packageDir) continue;
    copiedCount += copyRuntimePackageTree(
      packageName,
      packageDir,
      serverDir,
      nodeModulesRoots,
      copiedPackages,
    );
  }

  for (const dead of ["lib/vite", "lib/tools", "bin", "cli.js"]) {
    fs.rmSync(
      path.join(
        serverDir,
        "node_modules",
        "playwright-core",
        ...dead.split("/"),
      ),
      { recursive: true, force: true },
    );
  }

  if (copiedCount === 0) {
    console.warn(
      `[deploy] ${consumer} needs the serverless browser runtime but none of ` +
        `${SERVERLESS_BROWSER_RUNTIME_PACKAGES.join(", ")} is installed; the function ships without it.`,
    );
    return 0;
  }

  console.log(
    `[deploy] Copied ${copiedCount} serverless browser runtime package(s) into the server bundle (required by ${consumer}).`,
  );
  return copiedCount;
}

function findAppUndiciDir(nodeModulesRoots: string[]): string | null {
  for (const root of nodeModulesRoots) {
    const dir = path.join(root, "undici");
    if (readPackageManifest(dir)) return fs.realpathSync(dir);
  }
  return null;
}

export function copyInstalledExternalSsrPackages(
  serverDir: string | undefined,
  projectCwd = cwd,
  options: { includeSsrPackages?: boolean; coreUndiciDir?: string | null } = {},
): number {
  if (!serverDir || !fs.existsSync(serverDir)) return 0;

  const undiciOnly = options.includeSsrPackages === false;
  const { coreUndiciDir } = options;

  const packagesToCopy = new Set<string>();
  walkServerJavaScriptFiles(serverDir, (filePath) => {
    const source = fs.readFileSync(filePath, "utf-8");
    // Keep undici opaque to client bundlers, but copy it into the server runtime.
    if (
      /(\"|'|\x60)undici\1/.test(source) ||
      source.includes(CORE_UNDICI_SPECIFIER)
    ) {
      packagesToCopy.add("undici");
    }
    if (undiciOnly) return;
    for (const packageName of SERVERLESS_EXTERNAL_SSR_PACKAGES) {
      if (hasExternalSsrRuntimeReference(source, packageName)) {
        packagesToCopy.add(packageName);
      }
    }
  });
  if (packagesToCopy.size === 0) return 0;

  const emittedUndiciDir = path.join(serverDir, "node_modules", "undici");
  const tracedUndici =
    undiciOnly && packagesToCopy.has("undici")
      ? readPackageManifest(emittedUndiciDir)
      : null;

  if (undiciOnly && packagesToCopy.has("undici") && !coreUndiciDir) {
    throw new Error(
      "[deploy] Could not resolve undici from @agent-native/core's dependencies for the Node server output.",
    );
  }

  const nodeModulesRoots = nodeModulesAncestors(projectCwd);
  const copiedPackages = new Set<string>();
  let copiedCount = 0;
  const versions: Record<string, string> = {};
  for (const packageName of packagesToCopy) {
    if (packageName === "undici" && tracedUndici) {
      console.log(
        `[deploy] Kept ${typeof tracedUndici.name === "string" ? tracedUndici.name : "(unnamed package)"} ${typeof tracedUndici.version === "string" ? tracedUndici.version : "(version unknown)"} already traced at node_modules/undici for the app; Core uses its own copy at ${CORE_UNDICI_SPECIFIER}.`,
      );
      continue;
    }
    const packageDir =
      undiciOnly && packageName === "undici"
        ? (findAppUndiciDir(nodeModulesRoots) ?? coreUndiciDir)
        : findInstalledPackageRoot(packageName, nodeModulesRoots);
    if (!packageDir) {
      if (packageName === "undici") {
        throw new Error(
          "[deploy] The server bundle requires undici, but it is not installed.",
        );
      }
      continue;
    }
    const manifest = readPackageManifest(packageDir);
    if (typeof manifest?.version === "string") {
      versions[packageName] =
        typeof manifest.name === "string" && manifest.name !== packageName
          ? `npm:${manifest.name}@${manifest.version}`
          : manifest.version;
    }
    copiedCount += copyRuntimePackageTree(
      packageName,
      packageDir,
      serverDir,
      nodeModulesRoots,
      copiedPackages,
    );
  }
  for (const packageName of copiedPackages) {
    if (undiciOnly) continue;
    pruneExternalSsrPackageArtifacts(serverDir, packageName);
  }

  if (undiciOnly && packagesToCopy.has("undici") && coreUndiciDir) {
    copiedCount += copyRuntimePackageTree(
      CORE_UNDICI_SPECIFIER,
      coreUndiciDir,
      serverDir,
      nodeModulesRoots,
      copiedPackages,
    );
    console.log(
      `[deploy] Copied Core's undici to ${CORE_UNDICI_SPECIFIER} so SSRF protection keeps Core's compatible version.`,
    );
  }

  if (copiedCount === 0) return 0;

  const packageJsonPath = path.join(serverDir, "package.json");
  if (fs.existsSync(packageJsonPath) && Object.keys(versions).length > 0) {
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));
    packageJson.dependencies = {
      ...(packageJson.dependencies ?? {}),
      ...versions,
    };
    fs.writeFileSync(
      packageJsonPath,
      `${JSON.stringify(packageJson, null, 2)}\n`,
    );
  }

  console.log(
    `[deploy] Copied ${copiedCount} external SSR runtime package(s) into the server bundle.`,
  );
  return copiedCount;
}

export function copyPresetRuntimePackages(
  targetPreset: string,
  serverDir: string | undefined,
  projectCwd = cwd,
  resolveCoreUndici: () => string | null = resolveCoreUndiciPackageDir,
): void {
  if (
    targetPreset === "netlify" ||
    targetPreset === "vercel" ||
    isAwsLambdaPreset(targetPreset) ||
    isAwsAmplifyPreset(targetPreset)
  ) {
    copyInstalledResvgPackages(serverDir);
    copyInstalledFfmpegStaticPackage(serverDir);
    copyInstalledBrowserRuntimePackages(serverDir);
    copyInstalledExternalSsrPackages(serverDir, projectCwd);
    sanitizeServerlessFunctionPackageManifest(serverDir);
    pruneServerlessFunctionDeadWeight(serverDir);
  } else if (shouldCopyOnlyUndiciForPreset(targetPreset)) {
    copyInstalledExternalSsrPackages(serverDir, projectCwd, {
      includeSsrPackages: false,
      coreUndiciDir: resolveCoreUndici(),
    });
  }
}

function hasFfmpegStaticBinary(packageDir: string): boolean {
  return FFMPEG_STATIC_BINARY_NAMES.some((binaryName) =>
    fs.existsSync(path.join(packageDir, binaryName)),
  );
}

function hasInstalledFfmpegStaticPackage(nodeModulesRoots: string[]): boolean {
  for (const root of nodeModulesRoots) {
    const direct = path.join(root, FFMPEG_STATIC_PACKAGE_NAME);
    if (fs.existsSync(path.join(direct, "package.json"))) return true;

    const pnpmRoot = path.join(root, ".pnpm");
    if (!fs.existsSync(pnpmRoot)) continue;
    const pnpmPrefix = `${FFMPEG_STATIC_PACKAGE_NAME}@`;
    for (const entry of fs.readdirSync(pnpmRoot)) {
      if (!entry.startsWith(pnpmPrefix)) continue;
      const nested = path.join(
        pnpmRoot,
        entry,
        "node_modules",
        FFMPEG_STATIC_PACKAGE_NAME,
      );
      if (fs.existsSync(path.join(nested, "package.json"))) return true;
    }
  }
  return false;
}

export function findInstalledFfmpegStaticPackage(
  nodeModulesRoots: string[],
): string | null {
  for (const root of nodeModulesRoots) {
    const direct = path.join(root, FFMPEG_STATIC_PACKAGE_NAME);
    if (
      fs.existsSync(path.join(direct, "package.json")) &&
      hasFfmpegStaticBinary(direct)
    ) {
      return direct;
    }

    const pnpmRoot = path.join(root, ".pnpm");
    if (!fs.existsSync(pnpmRoot)) continue;
    const pnpmPrefix = `${FFMPEG_STATIC_PACKAGE_NAME}@`;
    for (const entry of fs.readdirSync(pnpmRoot)) {
      if (!entry.startsWith(pnpmPrefix)) continue;
      const nested = path.join(
        pnpmRoot,
        entry,
        "node_modules",
        FFMPEG_STATIC_PACKAGE_NAME,
      );
      if (
        fs.existsSync(path.join(nested, "package.json")) &&
        hasFfmpegStaticBinary(nested)
      ) {
        return nested;
      }
    }
  }
  return null;
}

export function findInstalledResvgPackages(
  nodeModulesRoots: string[],
): Array<{ packageName: string; packageDir: string }> {
  const found = new Map<string, string>();

  for (const root of nodeModulesRoots) {
    const directScope = path.join(root, RESVG_SCOPE);
    if (fs.existsSync(directScope)) {
      for (const entry of fs.readdirSync(directScope)) {
        if (!entry.startsWith(RESVG_PACKAGE_PREFIX)) continue;
        const packageDir = path.join(directScope, entry);
        if (fs.existsSync(path.join(packageDir, "package.json"))) {
          found.set(entry, packageDir);
        }
      }
    }

    const pnpmRoot = path.join(root, ".pnpm");
    if (!fs.existsSync(pnpmRoot)) continue;
    for (const entry of fs.readdirSync(pnpmRoot)) {
      const match = entry.match(/^@resvg\+(resvg-js[^@]*)@/);
      if (!match) continue;
      const packageName = match[1];
      const packageDir = path.join(
        pnpmRoot,
        entry,
        "node_modules",
        RESVG_SCOPE,
        packageName,
      );
      if (fs.existsSync(path.join(packageDir, "package.json"))) {
        found.set(packageName, packageDir);
      }
    }
  }

  return [...found.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([packageName, packageDir]) => ({ packageName, packageDir }));
}

export function isDurableBackgroundDeployEnabled(): boolean {
  return !isDurableBackgroundFlagExplicitlyDisabled();
}

function isDurableBackgroundEmitRequired(): boolean {
  return (
    isDurableBackgroundDeployEnabled() ||
    isIntegrationDurableDispatchDeployEnabled() ||
    isRecurringJobsDeployEnabled()
  );
}

export const NETLIFY_INTEGRATION_RECOVERY_FUNCTION_NAME =
  "server-integration-recovery";

export function isIntegrationDurableDispatchDeployEnabled(): boolean {
  return isIntegrationDurableDispatchConfigured();
}

const NETLIFY_KEEP_WARM_FUNCTION_NAME = "agent-native-keep-warm";
export const NETLIFY_RECURRING_JOBS_FUNCTION_NAME =
  "agent-native-recurring-jobs";

function isTruthyEnv(name: string): boolean {
  const value = process.env[name]?.trim();
  return !!value && ["1", "true", "yes", "on"].includes(value.toLowerCase());
}

function isDisabledByEnv(name: string): boolean {
  return isTruthyEnv(name);
}

export function isRecurringJobsDeployEnabled(): boolean {
  return resolveRecurringJobsBuildMarker(process.env) === "enabled";
}

export function isKeepWarmDeployEnabled(): boolean {
  return (
    isTruthyEnv("AGENT_NATIVE_ENABLE_KEEP_WARM") &&
    !isDisabledByEnv("AGENT_NATIVE_DISABLE_KEEP_WARM")
  );
}

export function isKeepWarmBackgroundDeployEnabled(): boolean {
  return (
    isKeepWarmDeployEnabled() &&
    !isDisabledByEnv("AGENT_NATIVE_DISABLE_KEEP_WARM_BACKGROUND")
  );
}

const DEFAULT_KEEP_WARM_CONCURRENCY = 1;
const MAX_KEEP_WARM_CONCURRENCY = 50;

/**
 * How many server instances keep-warm holds warm per app.
 *
 * A Netlify function instance serves one request at a time, and opening an app
 * sends a burst of parallel framework reads (session, application state, org,
 * agent status, and so on). Every request in that burst that finds no idle
 * instance starts a cold one, so one warm instance barely helps. Warming several
 * instances at once keeps a pool that the first burst can land on.
 */
export function resolveKeepWarmConcurrency(
  env: NodeJS.ProcessEnv = process.env,
): number {
  const raw = env.AGENT_NATIVE_KEEP_WARM_CONCURRENCY?.trim();
  if (!raw) return DEFAULT_KEEP_WARM_CONCURRENCY;
  const parsed = Number(raw);
  if (
    !Number.isInteger(parsed) ||
    parsed < 1 ||
    parsed > MAX_KEEP_WARM_CONCURRENCY
  ) {
    throw new Error(
      `AGENT_NATIVE_KEEP_WARM_CONCURRENCY must be a whole number from 1 to ` +
        `${MAX_KEEP_WARM_CONCURRENCY}; got "${raw}".`,
    );
  }
  return parsed;
}

const DEFAULT_KEEP_WARM_SCHEDULE = "* * * * *";

export function resolveKeepWarmSchedule(): string {
  const raw = process.env.AGENT_NATIVE_KEEP_WARM_SCHEDULE?.trim();
  if (!raw) return DEFAULT_KEEP_WARM_SCHEDULE;
  const fields = raw.split(/\s+/);
  if (fields.length !== 5 || !isValidCron(raw)) {
    throw new Error(
      `AGENT_NATIVE_KEEP_WARM_SCHEDULE must be a 5-field cron expression ` +
        `(minute hour day month weekday); got "${raw}" (${fields.length} field(s)). ` +
        `Example: "*/5 * * * *" for every five minutes.`,
    );
  }
  return raw;
}

const DEFAULT_VERCEL_SWEEP_CRON_SCHEDULE = "* * * * *";

// Vercel accepts a narrower grammar than cron-parser, and a schedule outside
// it fails the deployment rather than the build.
function vercelCronScheduleProblem(raw: string): string | null {
  const fields = raw.split(/\s+/);
  if (fields.length !== 5 || !isValidCron(raw)) {
    return `must be a 5-field cron expression (minute hour day month weekday); got "${raw}" (${fields.length} field(s))`;
  }
  if (!fields.every((field) => /^[\d*,/-]+$/.test(field))) {
    return `must use numbers, not names such as MON or JAN, on Vercel; got "${raw}"`;
  }
  const [, , dayOfMonth, , dayOfWeek] = fields;
  if (dayOfMonth !== "*" && dayOfWeek !== "*") {
    return `cannot set both a day of the month and a day of the week on Vercel, so one must be "*"; got "${raw}"`;
  }
  const weekdays = dayOfWeek
    .split(",")
    .flatMap((part) => part.split("/")[0].split("-"));
  if (weekdays.some((day) => day !== "*" && Number(day) > 6)) {
    return `must number weekdays 0-6 (Sunday to Saturday) on Vercel; got "${raw}"`;
  }
  return null;
}

// Vercel Hobby rejects a deployment whose cron runs more than once a day, and
// the build cannot see the team's plan, so the schedule is the operator's call.
export function resolveVercelSweepCronSchedule(
  env: NodeJS.ProcessEnv = process.env,
): string {
  const raw = env.AGENT_NATIVE_VERCEL_CRON_SCHEDULE?.trim();
  if (!raw) return DEFAULT_VERCEL_SWEEP_CRON_SCHEDULE;
  const problem = vercelCronScheduleProblem(raw);
  if (problem) {
    throw new Error(
      `AGENT_NATIVE_VERCEL_CRON_SCHEDULE ${problem}. ` +
        `Example: "0 9 * * *" for once a day on Vercel Hobby.`,
    );
  }
  return raw;
}

export function vercelSweepCrons(
  sweepPaths: readonly string[],
  env: NodeJS.ProcessEnv = process.env,
): Array<{ path: string; schedule: string }> {
  const schedule = resolveVercelSweepCronSchedule(env);
  return sweepPaths.map((sweepPath) => ({ path: sweepPath, schedule }));
}

export function addVercelSweepCron(
  outputDir: string,
  env: NodeJS.ProcessEnv = process.env,
): void {
  const configPath = path.join(outputDir, "config.json");
  if (!fs.existsSync(configPath)) {
    throw new Error(`[deploy] Nitro did not generate ${configPath} for vercel`);
  }
  const config = JSON.parse(fs.readFileSync(configPath, "utf8")) as {
    crons?: Array<{ path: string; schedule: string }>;
    [key: string]: unknown;
  };
  const [sweepCron] = vercelSweepCrons(
    [publicRecurringJobsSweepPath(env)],
    env,
  );
  config.crons = [
    ...(config.crons ?? []).filter((cron) => cron.path !== sweepCron.path),
    sweepCron,
  ];
  fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
  console.log(
    `[build] Added Vercel cron "${sweepCron.schedule}" for ${sweepCron.path}. ` +
      "Vercel sends CRON_SECRET as its bearer, so set CRON_SECRET in the project." +
      (env.AGENT_NATIVE_VERCEL_CRON_SCHEDULE?.trim()
        ? ""
        : " Hobby only allows daily crons: set AGENT_NATIVE_VERCEL_CRON_SCHEDULE " +
          'to a daily expression such as "0 9 * * *" there.'),
  );
}

const SWEEP_PATH_AFTER_PREFIX = RECURRING_JOBS_SWEEP_PATH.slice(
  FRAMEWORK_INTERNAL_ROUTE_PREFIX.length,
);

/**
 * Reads back the sweep cron `addVercelSweepCron` wrote for an app mounted at
 * `basePath`. A workspace deploy must reuse it rather than recompute it: the
 * app's build resolved its framework route prefix from config files the
 * workspace build never reads.
 */
export function readVercelSweepCron(
  outputDir: string,
  basePath: string,
): { path: string; schedule: string } {
  const configPath = path.join(outputDir, "config.json");
  if (!fs.existsSync(configPath)) {
    throw new Error(`[deploy] Expected Vercel build config at ${configPath}`);
  }
  const config = JSON.parse(fs.readFileSync(configPath, "utf8")) as {
    crons?: Array<{ path: string; schedule: string }>;
  };
  const sweepCrons = (config.crons ?? []).filter((cron) => {
    if (
      !cron.path.startsWith(`${basePath}/`) ||
      !cron.path.endsWith(SWEEP_PATH_AFTER_PREFIX)
    ) {
      return false;
    }
    const prefix = cron.path.slice(
      basePath.length,
      -SWEEP_PATH_AFTER_PREFIX.length,
    );
    return /^\/[^/]+$/.test(prefix);
  });
  if (sweepCrons.length !== 1) {
    throw new Error(
      `[deploy] Expected one recurring-jobs sweep cron under ${basePath} in ${configPath}, found ${sweepCrons.length}. ` +
        "Build the app with this version of @agent-native/core so its scheduled work runs on Vercel.",
    );
  }
  return sweepCrons[0];
}

export function emitSingleTemplateNetlifyKeepWarmFunction(
  projectCwd: string,
): void {
  if (!isKeepWarmDeployEnabled()) {
    const reason = isDisabledByEnv("AGENT_NATIVE_DISABLE_KEEP_WARM")
      ? "AGENT_NATIVE_DISABLE_KEEP_WARM is set."
      : "AGENT_NATIVE_ENABLE_KEEP_WARM is not enabled.";
    console.log(
      `[build] Keep-warm emit skipped: ${reason} ` +
        "Once the app is idle, the recurring-jobs sweep runs only when an " +
        `automation is due or every ${IDLE_SWEEP_MAX_MINUTES_ENV_VAR} ` +
        `(default ${DEFAULT_IDLE_SWEEP_MAX_MINUTES}) minutes, so a ` +
        "scale-to-zero database can suspend between sweeps; the next visitor " +
        "after an idle period pays its cold start.",
    );
    return;
  }
  const keepWarmSchedule = resolveKeepWarmSchedule();
  const keepWarmConcurrency = resolveKeepWarmConcurrency();
  const internalDir = path.join(projectCwd, ".netlify", "functions-internal");
  const serverBundle = path.join(internalDir, "server", "main.mjs");
  if (!fs.existsSync(serverBundle)) {
    console.warn(
      "[build] Keep-warm emit skipped: expected Nitro Netlify function at " +
        ".netlify/functions-internal/server/main.mjs was not found.",
    );
    return;
  }

  const dest = path.join(internalDir, NETLIFY_KEEP_WARM_FUNCTION_NAME);
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });

  const backgroundEntryPath = path.join(
    internalDir,
    AGENT_BACKGROUND_FUNCTION_NAME,
    `${AGENT_BACKGROUND_FUNCTION_NAME}.mjs`,
  );
  const backgroundWarmPath =
    isKeepWarmBackgroundDeployEnabled() &&
    isDurableBackgroundEmitRequired() &&
    fs.existsSync(backgroundEntryPath)
      ? JSON.stringify(AGENT_BACKGROUND_FUNCTION_URL_PATH)
      : "null";
  const entry = `const HEALTH_PATH = "/_agent-native/health";
const BACKGROUND_WARM_PATH = ${backgroundWarmPath};
const CONCURRENCY = ${JSON.stringify(keepWarmConcurrency)};
const REQUEST_TIMEOUT_MS = 25_000;

function siteOrigin(request) {
  return new URL(request.url).origin;
}

async function warmBackgroundFunction(origin) {
  if (!BACKGROUND_WARM_PATH) return;
  const url = new URL(BACKGROUND_WARM_PATH, origin);
  try {
    // Best-effort: an unwarmed background function is a latency problem, not a
    // reason to fail the scheduled run that also warms the server + database.
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": "agent-native-netlify-keep-warm",
      },
      body: "{}",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    console.log("[agent-native-keep-warm] Warmed", url.toString(), response.status);
  } catch (error) {
    console.warn("[agent-native-keep-warm] Background warm failed:", url.toString(), error);
  }
}

async function warmServerInstance(url) {
  const response = await fetch(url, {
    headers: { "user-agent": "agent-native-netlify-keep-warm" },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const body = await response.text();
  if (!response.ok) {
    throw new Error(
      "[agent-native-keep-warm] Health request failed with " +
        response.status +
        ": " +
        body.slice(0, 500),
    );
  }
}

export default async function handler(request) {
  const origin = siteOrigin(request);
  const backgroundWarm = warmBackgroundFunction(origin);
  const url = new URL(HEALTH_PATH, origin);
  // Overlapping requests land on separate instances, so this many stay warm.
  const results = await Promise.allSettled(
    Array.from({ length: CONCURRENCY }, () => warmServerInstance(url)),
  );
  const failed = results.filter((result) => result.status === "rejected");
  await backgroundWarm;
  if (failed.length === CONCURRENCY) {
    console.error("[agent-native-keep-warm] Health request failed:", url.toString(), failed[0].reason);
    throw failed[0].reason;
  }
  if (failed.length > 0) {
    console.warn(
      "[agent-native-keep-warm] Pool below target:",
      CONCURRENCY - failed.length + "/" + CONCURRENCY,
      String(failed[0].reason),
    );
  }
  console.log("[agent-native-keep-warm] Warmed", url.toString(), CONCURRENCY - failed.length + "/" + CONCURRENCY);
  return new Response(null, { status: 204 });
}

export const config = {
  name: "agent-native server keep warm",
  generator: "agent-native build",
  schedule: ${JSON.stringify(keepWarmSchedule)},
  nodeBundler: "none",
};
`;

  fs.writeFileSync(
    path.join(dest, `${NETLIFY_KEEP_WARM_FUNCTION_NAME}.mjs`),
    entry,
  );
  console.log(
    `[build] Emitted Netlify scheduled keep-warm function ` +
      `"${NETLIFY_KEEP_WARM_FUNCTION_NAME}" (schedule "${keepWarmSchedule}", ` +
      `${keepWarmConcurrency} instance(s), ` +
      `background warm ${backgroundWarmPath === "null" ? "off" : "on"}).`,
  );
}

export function emitSingleTemplateNetlifyRecurringJobsFunction(
  projectCwd: string,
): void {
  if (!isRecurringJobsDeployEnabled() && !isDurableBackgroundDeployEnabled()) {
    return;
  }
  const internalDir = path.join(projectCwd, ".netlify", "functions-internal");
  const backgroundEntry = path.join(
    internalDir,
    AGENT_BACKGROUND_FUNCTION_NAME,
    `${AGENT_BACKGROUND_FUNCTION_NAME}.mjs`,
  );
  if (!fs.existsSync(backgroundEntry)) {
    throw new Error(
      "[build] Recurring-job trigger cannot be emitted without the durable background function.",
    );
  }

  const functionName = NETLIFY_RECURRING_JOBS_FUNCTION_NAME;
  const dest = path.join(internalDir, functionName);
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  const entry = `import { createHmac } from "node:crypto";

const BACKGROUND_PATH = ${JSON.stringify(AGENT_BACKGROUND_FUNCTION_URL_PATH)};
const SWEEP_PATH = ${JSON.stringify(RECURRING_JOBS_SWEEP_PATH)};
const TOKEN_SUBJECT = ${JSON.stringify(RECURRING_JOBS_SWEEP_TOKEN_SUBJECT)};
const PROCESSOR_FIELD = ${JSON.stringify(AGENT_BACKGROUND_PROCESSOR_FIELD)};
const PROCESSOR_ROUTE = ${JSON.stringify(AGENT_BACKGROUND_PROCESSOR_ROUTE)};
const PROCESSOR_ROUTE_FIELD = ${JSON.stringify(AGENT_BACKGROUND_PROCESSOR_ROUTE_FIELD)};
const WAKE_MARKER_STORE = ${JSON.stringify(NETLIFY_WAKE_MARKER_STORE)};
const IDLE_KEY = ${JSON.stringify(NETLIFY_WAKE_MARKER_IDLE_KEY)};
const ACTIVITY_KEY = ${JSON.stringify(NETLIFY_WAKE_MARKER_ACTIVITY_KEY)};
const IDLE_SWEEP_MAX_MINUTES_ENV = ${JSON.stringify(IDLE_SWEEP_MAX_MINUTES_ENV_VAR)};
const DEFAULT_IDLE_SWEEP_MAX_MINUTES = ${DEFAULT_IDLE_SWEEP_MAX_MINUTES};
const MAX_IDLE_SWEEP_MAX_MINUTES = ${MAX_IDLE_SWEEP_MAX_MINUTES};
const IDLE_AFTER_ACTIVITY_MS = ${IDLE_AFTER_ACTIVITY_MS};
const MARKER_IO_TIMEOUT_MS = ${NETLIFY_WAKE_MARKER_IO_TIMEOUT_MS};
const EARLY_WAKE_MS = 30000;

function siteOrigin(request) {
  return new URL(request.url).origin;
}

function token(secret) {
  const timestamp = Date.now();
  const signature = createHmac("sha256", secret)
    .update(\`\${TOKEN_SUBJECT}:\${timestamp}\`)
    .digest("hex");
  return \`\${timestamp}.\${signature}\`;
}

// The same Blobs protocol as @agent-native/core's jobs/netlify-wake-marker.ts,
// inlined because this function ships without dependencies.
function blobsContext() {
  const raw = globalThis.netlifyBlobsContext || process.env.NETLIFY_BLOBS_CONTEXT;
  if (typeof raw !== "string" || !raw) return null;
  const context = JSON.parse(Buffer.from(raw, "base64").toString("utf8"));
  return context?.siteID && context.token && context.edgeURL ? context : null;
}

async function readMarker(context, key) {
  const url = new URL(
    \`/\${context.siteID}/site:\${WAKE_MARKER_STORE}/\${key}\`,
    context.uncachedEdgeURL,
  );
  const response = await fetch(url, {
    headers: { authorization: \`Bearer \${context.token}\` },
    signal: AbortSignal.timeout(MARKER_IO_TIMEOUT_MS),
  });
  if (response.status === 404) return undefined;
  if (!response.ok) {
    throw new Error(\`Blobs read of "\${key}" failed (\${response.status})\`);
  }
  return response.json();
}

function maxIdleMs() {
  const raw = process.env[IDLE_SWEEP_MAX_MINUTES_ENV]?.trim();
  const minutes = raw ? Number(raw) : NaN;
  if (!Number.isFinite(minutes) || minutes < 0) {
    return DEFAULT_IDLE_SWEEP_MAX_MINUTES * 60000;
  }
  return Math.min(minutes, MAX_IDLE_SWEEP_MAX_MINUTES) * 60000;
}

function isTime(value) {
  return typeof value === "number" && Number.isFinite(value);
}

// While the last sweep found the app idle and no request has come since, the
// database is left to sleep until the sweep's own deadline. Anything missing,
// malformed or unreadable sweeps, as this function did before the marker
// existed. A missing activity record means no visitor yet, so it may sleep.
// A verdict lasts at most the cap from when its sweep started, so a lowered
// cap, or a forced sweep that failed before replacing it, can't stretch it.
// Two overlapping activity writes can land out of order, recording a visit up
// to one write timeout early, so the visit window allows for that too.
async function idleUntil(now) {
  const maxIdle = maxIdleMs();
  if (maxIdle <= 0) return null;
  const context = blobsContext();
  if (!context) return null;
  if (!context.uncachedEdgeURL) {
    throw new Error("the Blobs context has no uncached edge URL");
  }
  const idle = await readMarker(context, IDLE_KEY);
  if (!isTime(idle?.sweepAfter) || !isTime(idle.decidedAt)) return null;
  if (idle.decidedAt > now) return null;
  const deadline = Math.min(idle.sweepAfter, idle.decidedAt + maxIdle);
  if (now >= deadline - EARLY_WAKE_MS) return null;
  const activity = await readMarker(context, ACTIVITY_KEY);
  if (activity !== undefined) {
    if (!isTime(activity?.at)) return null;
    if (activity.at >= idle.decidedAt) return null;
    if (activity.at > now - IDLE_AFTER_ACTIVITY_MS - MARKER_IO_TIMEOUT_MS) {
      return null;
    }
  }
  return deadline;
}

export default async function handler(request) {
  const secret = process.env.A2A_SECRET;
  if (!secret) {
    throw new Error("[recurring-jobs] A2A_SECRET is required for the scheduled sweep");
  }
  try {
    const sleepUntil = await idleUntil(Date.now());
    if (sleepUntil !== null) {
      console.log("[recurring-jobs] App idle; next sweep at", new Date(sleepUntil).toISOString());
      return new Response(null, { status: 204 });
    }
  } catch (error) {
    console.warn("[recurring-jobs] Idle marker unreadable; sweeping:", error?.message ?? error);
  }
  const url = new URL(BACKGROUND_PATH, siteOrigin(request));
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: \`Bearer \${token(secret)}\`,
      "Content-Type": "application/json",
      "user-agent": "agent-native-recurring-jobs",
    },
    body: JSON.stringify({
      [PROCESSOR_FIELD]: PROCESSOR_ROUTE,
      [PROCESSOR_ROUTE_FIELD]: SWEEP_PATH,
    }),
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      \`[recurring-jobs] Durable sweep handoff failed (\${response.status}): \${body.slice(0, 500)}\`,
    );
  }
  console.log("[recurring-jobs] Durable sweep handed off", url.toString());
  return new Response(null, { status: 204 });
}

export const config = {
  name: "agent-native recurring jobs",
  generator: "agent-native build",
  schedule: "* * * * *",
  nodeBundler: "none",
  includedFiles: ["**"],
};
`;
  fs.writeFileSync(path.join(dest, `${functionName}.mjs`), entry);
  console.log(
    `[build] Emitted Netlify scheduled recurring-job function "${functionName}".`,
  );
}

/**
 * Single-template Netlify build: emit an async (background) function INSIDE the
 * scanned functions dir so the chat `_process-run` worker runs on Netlify's
 * 15-min async function instead of the synchronous `/*` catch-all.
 * Additive + flag-gated (see `isDurableBackgroundDeployEnabled`).
 *
 * GROUNDED IN THE REAL NETLIFY BUILD OUTPUT (verified from a local Nitro build)
 * AND THE NETLIFY DOCS DEFAULT-URL RULE:
 *   - Nitro's `netlify` preset emits exactly ONE function source at
 *     `.netlify/functions-internal/server/`. `server.mjs` re-exports `main.mjs`
 *     and declares `export const config = { path: "/*", excludedPath:
 *     ["/.netlify/*"], preferStatic: true, ... }`. The `/*` catch-all is an
 *     IN-CODE Functions-API-v2 `config.path` and it ALREADY EXCLUDES
 *     `/.netlify/*`.
 *   - The generated `.netlify/netlify.toml` sets
 *     `functionsDirectory = ".netlify/functions-internal"`. Netlify scans EXACTLY
 *     that dir; functions placed anywhere else (e.g. `.netlify/functions/`, which
 *     is the BUILD OUTPUT dir where `@netlify/build` later writes the zipped
 *     functions + `manifest.json`) are NEVER deployed.
 *   - Every scanned function is reachable at its DEFAULT url
 *     `/.netlify/functions/<name>` BY DEFAULT. A custom `config.path` REMOVES
 *     that default url; declaring NO custom `config.path` KEEPS it.
 *
 * THEREFORE we:
 *   1. Emit the background function INTO the scanned dir
 *      (`.netlify/functions-internal/server-agent-background/`), sharing the same
 *      built `main.mjs` bundle, so Netlify discovers it and honors its config.
 *   2. Give its `export const config` `background: true` (→ async invoke,
 *      immediate 202, 15-min budget) and NO custom `config.path`. With no custom
 *      path the function keeps its DEFAULT url
 *      `/.netlify/functions/server-agent-background`, and because the Nitro
 *      `server` function's `/*` catch-all already excludes `/.netlify/*`, that
 *      default-url namespace is NEVER shadowed by the synchronous function — no
 *      catch-all patch is needed.
 *   3. The entry NORMALIZES/rewrites the incoming request pathname to
 *      `AGENT_CHAT_PROCESS_RUN_PATH` before delegating to `./main.mjs`. The
 *      function is reached at its default url
 *      (`/.netlify/functions/server-agent-background`), so the Nitro router needs
 *      the path rewritten to the framework `_process-run` route, preserving the
 *      method, ALL headers (the HMAC `Authorization: Bearer` MUST survive), and
 *      the body.
 *   4. Set `globalThis.__AGENT_NATIVE_BACKGROUND_RUNTIME__ = true` at cold start
 *      (read back by `isInBackgroundFunctionRuntime()` so the worker takes the
 *      ~13-min soft-timeout). A `globalThis` flag — NOT `process.env` — keeps the
 *      no-env-mutation guard satisfied and carries no cross-request state.
 *
 * The foreground dispatches to this DEFAULT url on hosted Netlify
 * (`resolveAgentChatProcessRunDispatchPath` → `AGENT_BACKGROUND_FUNCTION_URL_PATH`).
 *
 * WHY THIS IS THE DOC-CORRECT FIX: a prior attempt gave the function a custom
 * `config.path` (= the framework route) plus a catch-all `excludedPath` patch.
 * The custom `config.path` was NOT honored as a route in prod — a probe of
 * `POST /_agent-native/agent-chat/_process-run` returned 404. The doc-correct
 * approach (confirmed against the Netlify docs) is to use the DEFAULT function
 * url with no custom path: the function stays reachable at
 * `/.netlify/functions/<name>` and is never shadowed because `/.netlify/*` is
 * already excluded from the `server` catch-all.
 *
 * Safety net regardless of Netlify routing nuance: if the dispatch fast-fails
 * (e.g. the function was not emitted), the foreground handler degrades to an
 * inline 40s synchronous run (see production-agent.ts).
 */
export function emitSingleTemplateNetlifyBackgroundFunction(
  projectCwd: string,
): void {
  const internalDir = path.join(projectCwd, ".netlify", "functions-internal");
  const serverDir = path.join(internalDir, "server");
  if (!fs.existsSync(path.join(serverDir, "main.mjs"))) {
    const message =
      "Durable-background emit skipped: expected Nitro Netlify function " +
      "at .netlify/functions-internal/server/main.mjs was not found.";
    if (isDurableBackgroundEmitRequired())
      throw new Error(`[build] ${message}`);
    console.warn(`[build] ${message}`);
    return;
  }
  const backgroundName = AGENT_BACKGROUND_FUNCTION_NAME;
  const dest = path.join(internalDir, backgroundName);
  fs.rmSync(dest, { recursive: true, force: true });
  cloneServerBundleForFunction(serverDir, dest);
  fs.rmSync(path.join(dest, "server.mjs"), { force: true });

  const processRunPath = JSON.stringify(AGENT_CHAT_PROCESS_RUN_PATH);
  const a2aProcessTaskPath = JSON.stringify("/_agent-native/a2a/_process-task");
  const agentTeamProcessRunPath = JSON.stringify(AGENT_TEAM_PROCESS_RUN_PATH);
  const integrationProcessTaskPath = JSON.stringify(
    "/_agent-native/integrations/process-task",
  );
  const backgroundProcessorField = JSON.stringify(
    AGENT_BACKGROUND_PROCESSOR_FIELD,
  );
  const backgroundProcessorA2A = JSON.stringify(AGENT_BACKGROUND_PROCESSOR_A2A);
  const backgroundProcessorAgentTeam = JSON.stringify(
    AGENT_BACKGROUND_PROCESSOR_AGENT_TEAM,
  );
  const backgroundProcessorIntegration = JSON.stringify(
    AGENT_BACKGROUND_PROCESSOR_INTEGRATION,
  );
  const backgroundProcessorRoute = JSON.stringify(
    AGENT_BACKGROUND_PROCESSOR_ROUTE,
  );
  const backgroundProcessorRouteField = JSON.stringify(
    AGENT_BACKGROUND_PROCESSOR_ROUTE_FIELD,
  );
  const recurringJobsSweepPath = JSON.stringify(RECURRING_JOBS_SWEEP_PATH);
  const entry = `// Mark this isolate as the durable background runtime BEFORE the handler
// bundle is imported, so isInBackgroundFunctionRuntime() reliably returns true
// in this function. The deployed Lambda name is NOT guaranteed to end in
// "-background" (Netlify may mangle/prefix it), so we cannot depend on
// AWS_LAMBDA_FUNCTION_NAME alone. A globalThis flag (NOT process.env) avoids the
// no-env-mutation guard and carries no cross-request state — it is a static,
// set-once isolate marker read back by isInBackgroundFunctionRuntime().
globalThis.__AGENT_NATIVE_BACKGROUND_RUNTIME__ = true;

// The framework route the Nitro router dispatches to (the _process-run plugin).
const PROCESS_RUN_PATH = ${processRunPath};
const A2A_PROCESS_TASK_PATH = ${a2aProcessTaskPath};
const AGENT_TEAM_PROCESS_RUN_PATH = ${agentTeamProcessRunPath};
const INTEGRATION_PROCESS_TASK_PATH = ${integrationProcessTaskPath};
const BACKGROUND_PROCESSOR_FIELD = ${backgroundProcessorField};
const BACKGROUND_PROCESSOR_A2A = ${backgroundProcessorA2A};
const BACKGROUND_PROCESSOR_AGENT_TEAM = ${backgroundProcessorAgentTeam};
const BACKGROUND_PROCESSOR_INTEGRATION = ${backgroundProcessorIntegration};
const BACKGROUND_PROCESSOR_ROUTE = ${backgroundProcessorRoute};
const BACKGROUND_PROCESSOR_ROUTE_FIELD = ${backgroundProcessorRouteField};
const RECURRING_JOBS_SWEEP_PATH = ${recurringJobsSweepPath};

function processorPathFromBody(body) {
  if (!body) return null;
  try {
    const parsed = JSON.parse(body);
    if (parsed?.[BACKGROUND_PROCESSOR_FIELD] === BACKGROUND_PROCESSOR_A2A) {
      return A2A_PROCESS_TASK_PATH;
    }
    if (
      parsed?.[BACKGROUND_PROCESSOR_FIELD] === BACKGROUND_PROCESSOR_AGENT_TEAM
    ) {
      return AGENT_TEAM_PROCESS_RUN_PATH;
    }
    if (
      parsed?.[BACKGROUND_PROCESSOR_FIELD] ===
      BACKGROUND_PROCESSOR_INTEGRATION
    ) {
      return INTEGRATION_PROCESS_TASK_PATH;
    }
    const route = parsed?.[BACKGROUND_PROCESSOR_ROUTE_FIELD];
    if (
      parsed?.[BACKGROUND_PROCESSOR_FIELD] === BACKGROUND_PROCESSOR_ROUTE &&
      typeof route === "string" &&
      route.startsWith("/") &&
      (route === RECURRING_JOBS_SWEEP_PATH ||
        route.includes("/api/_agent-native-background/")) &&
      !route.includes("?") &&
      !route.includes("#")
    ) {
      return route;
    }
    return null;
  } catch {
    return null;
  }
}

let cachedHandler;

// Netlify v2 invokes this as (request, context). The Nitro netlify handler is a
// Web-standard \`async (Request) => Response\` (see nitro/presets/netlify/runtime).
// This function declares NO custom \`config.path\`, so it is reached at its
// DEFAULT url (/.netlify/functions/${backgroundName}). The Nitro router only
// knows the framework route, so we REWRITE the incoming pathname to
// PROCESS_RUN_PATH before delegating. Method, ALL headers (the HMAC
// Authorization: Bearer MUST survive — the plugin verifies it) and the body are
// preserved by cloning the incoming Request with only its URL pathname set.
export default async function handler(request, context) {
  try {
    cachedHandler ??= (await import("./main.mjs")).default;
    const url = new URL(request.url);
    // Read the body once and pass it through. GET/HEAD have no body.
    const method = request.method || "POST";
    const hasBody = method !== "GET" && method !== "HEAD";
    const body = hasBody ? await request.text() : undefined;
    url.pathname = processorPathFromBody(body) || PROCESS_RUN_PATH;
    const rewritten = new Request(url.toString(), {
      method,
      headers: request.headers,
      body,
    });
    // Netlify Functions v2 invokes the handler as (request, context); the Nitro
    // netlify handler accepts (request[, context]). Pass context through so a
    // handler that uses it (e.g. waitUntil) does not trip over an undefined arg
    // before it ever routes the request.
    return await cachedHandler(rewritten, context);
  } catch (err) {
    // Netlify already returned 202 for this background invocation and DISCARDS
    // this return, so a throw here is otherwise INVISIBLE — it would only surface
    // downstream as the reaper's "worker never claimed the run". Log it loudly
    // for the function log; the FOREGROUND circuit-breaker (production-agent.ts)
    // is what recovers the run by executing it inline when no worker claims.
    console.error(
      "[agent-background] wrapper failed before reaching the route:",
      (err && err.stack) || err,
    );
    throw err;
  }
}

export const config = {
  name: "agent background handler",
  generator: "agent-native build",
  // background: true makes Netlify invoke this ASYNCHRONOUSLY (immediate HTTP
  // 202 ack) with the 15-minute budget (Netlify docs:
  // build/functions/background-functions + build/functions/api). We declare NO
  // custom path, so the function keeps its DEFAULT url
  // /.netlify/functions/${backgroundName}; the Nitro \`server\` /* catch-all
  // already excludes /.netlify/* so that default url is never shadowed by the
  // synchronous function. The foreground dispatches to that default url.
  background: true,
  nodeBundler: "none",
  includedFiles: ["**"],
  preferStatic: false,
};
`;
  fs.writeFileSync(path.join(dest, `${backgroundName}.mjs`), entry);
  {
    const freed = pruneSsrIslandFromRewritingClone(dest, entry);
    if (freed > 0) {
      console.log(
        `[deploy] Pruned ${(freed / 1024 / 1024).toFixed(1)}MB of unroutable SSR modules from ${path.basename(dest)}.`,
      );
    }
  }
  assertEmittedBackgroundFunctionOnDisk(dest, backgroundName);
  console.log(
    `[build] Emitted durable-background function "${backgroundName}" into the ` +
      `scanned dir .netlify/functions-internal with config { background:true } ` +
      `and NO custom path — reachable at its default url ` +
      `/.netlify/functions/${backgroundName} (never shadowed; the server /* ` +
      `catch-all already excludes /.netlify/*). REQUIRES real-deploy ` +
      `verification of Netlify async (202) invocation — see ` +
      `docs/design/durable-agent-runs.md.`,
  );
}

export function assertEmittedBackgroundFunctionOnDisk(
  destDir: string,
  functionName: string,
): void {
  const missing = [`${functionName}.mjs`, "main.mjs"].filter(
    (file) => !fs.existsSync(path.join(destDir, file)),
  );
  if (missing.length === 0) return;
  throw new Error(
    `[build] Durable-background function "${functionName}" was not fully emitted — ` +
      `missing ${missing.join(", ")} in ${destDir}. Netlify would deploy without ` +
      "the 15-min background function and every agent turn would silently run on " +
      "the synchronous function wall.",
  );
}

export function emitSingleTemplateNetlifyIntegrationRecoveryFunction(
  projectCwd: string,
): void {
  const internalDir = path.join(projectCwd, ".netlify", "functions-internal");
  const serverDir = path.join(internalDir, "server");
  if (!fs.existsSync(path.join(serverDir, "main.mjs"))) {
    console.warn(
      "[build] Integration recovery emit skipped: expected Nitro Netlify function " +
        "at .netlify/functions-internal/server/main.mjs was not found.",
    );
    return;
  }
  const functionName = NETLIFY_INTEGRATION_RECOVERY_FUNCTION_NAME;
  const dest = path.join(internalDir, functionName);
  fs.rmSync(dest, { recursive: true, force: true });
  cloneServerBundleForFunction(serverDir, dest);
  fs.rmSync(path.join(dest, "server.mjs"), { force: true });

  const entry = `import { createHmac } from "node:crypto";

const SWEEP_PATH = ${JSON.stringify(INTEGRATION_RETRY_SWEEP_PATH)};
const SWEEP_SUBJECT = ${JSON.stringify(INTEGRATION_RETRY_SWEEP_TOKEN_SUBJECT)};
globalThis.${INTEGRATION_RECOVERY_RUNTIME_MARKER} = true;

function enabled() {
  const raw = process.env.AGENT_INTEGRATION_DURABLE_DISPATCH;
  if (!raw) return false;
  return ["1", "true", "yes", "on"].includes(raw.trim().toLowerCase());
}

function token(secret) {
  const timestamp = Date.now();
  const signature = createHmac("sha256", secret)
    .update(\`${INTEGRATION_RETRY_SWEEP_TOKEN_SUBJECT}:\${timestamp}\`)
    .digest("hex");
  return \`\${timestamp}.\${signature}\`;
}

let cachedHandler;

export default async function handler(request, context) {
  if (!enabled()) return new Response(null, { status: 204 });
  const secret = process.env.A2A_SECRET;
  if (!secret) {
    console.error("[integration-recovery] A2A_SECRET is required; sweep skipped");
    return new Response(null, { status: 204 });
  }
  cachedHandler ??= (await import("./main.mjs")).default;
  const url = new URL(request.url);
  url.pathname = SWEEP_PATH;
  const rewritten = new Request(url.toString(), {
    method: "POST",
    headers: {
      Authorization: \`Bearer \${token(secret)}\`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ taskId: SWEEP_SUBJECT }),
  });
  return cachedHandler(rewritten, context);
}

export const config = {
  name: "integration pending-task recovery",
  generator: "agent-native build",
  schedule: "* * * * *",
  nodeBundler: "none",
  includedFiles: ["**"],
  preferStatic: false,
};
`;
  fs.writeFileSync(path.join(dest, `${functionName}.mjs`), entry);
  {
    const freed = pruneSsrIslandFromRewritingClone(dest, entry);
    if (freed > 0) {
      console.log(
        `[deploy] Pruned ${(freed / 1024 / 1024).toFixed(1)}MB of unroutable SSR modules from ${path.basename(dest)}.`,
      );
    }
  }
}

const NETLIFY_DEFAULT_FUNCTION_URL_REDIRECT =
  "/* /.netlify/functions/server 200";

function hasBareYjsRuntimeImport(source: string): boolean {
  return /\b(?:from\s*|import\s*\(\s*|import\s*)["']yjs(?:\/[^"']*)?["']/.test(
    source,
  );
}

function hasBareRuntimeImport(source: string, packageName: string): boolean {
  return bareRuntimeImportSpecifiers(source, packageName).length > 0;
}

function bareRuntimeImportSpecifiers(
  source: string,
  packageName: string,
): string[] {
  const escapedPackageName = packageName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const quote = `["\'\\\`]`;
  const staticModuleReference = new RegExp(
    `(?:^|[;\\n])\\s*(?:import(?:[^;\\n]*?from\\s*|\\s*)|export\\s+[^;\\n]*?from\\s*)(${quote})(${escapedPackageName}(?:/[^"\'\\\`]+)?)\\1`,
    "g",
  );
  const dynamicImport = new RegExp(
    `\\bimport\\s*\\(\\s*(${quote})(${escapedPackageName}(?:/[^"\'\\\`]+)?)\\1`,
    "g",
  );
  return [
    ...source.matchAll(staticModuleReference),
    ...source.matchAll(dynamicImport),
  ]
    .map((match) => match.at(2))
    .filter((specifier): specifier is string => specifier !== undefined);
}

/**
 * Whether a bare import resolves, from the importing file, to a file shipped
 * inside the server bundle. A missing dependency or one that resolves outside
 * the bundle is not shipped; any other resolution failure is thrown.
 */
function isShippedRuntimeImport(
  specifier: string,
  importingFile: string,
  serverDir: string,
): boolean {
  try {
    const resolved = fs.realpathSync(
      createRequire(importingFile).resolve(specifier),
    );
    const relative = path.relative(fs.realpathSync(serverDir), resolved);
    return (
      relative !== ".." &&
      !relative.startsWith(`..${path.sep}`) &&
      !path.isAbsolute(relative) &&
      fs.statSync(resolved).isFile()
    );
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      typeof error.code === "string" &&
      [
        "MODULE_NOT_FOUND",
        "ERR_PACKAGE_PATH_NOT_EXPORTED",
        "ENOENT",
        "ENOTDIR",
      ].includes(error.code)
    ) {
      return false;
    }
    throw error;
  }
}

function hasBareRuntimeRequire(source: string, packageName: string): boolean {
  const escapedPackageName = packageName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(
    `\\b(?:require|[A-Za-z_$][\\w$]*)\\s*\\(\\s*(["'\\\`])${escapedPackageName}(?:/[^"'\\\`]+)?\\1`,
  ).test(source);
}

function hasExternalSsrRuntimeReference(
  source: string,
  packageName: string,
): boolean {
  return (
    hasBareRuntimeImport(source, packageName) ||
    hasBareRuntimeRequire(source, packageName)
  );
}

function hasUnsupportedYjsSubpathImport(source: string): boolean {
  return /\b(?:from\s*|import\s*\(\s*|import\s*)["']yjs\/[^"']*["']/.test(
    source,
  );
}

function hasBundledVitestRuntime(source: string): boolean {
  return (
    /["'`]@vitest\//.test(source) ||
    /["'`]vitest\/(?:dist|src)\//.test(source) ||
    /__vitest_\d+__/.test(source)
  );
}

const CF_PROCESS_REQUIRE_MARKER = "/*__cf_process_require_shim__*/";

type CloudflareModuleAst = ReturnType<typeof parse>;
type CloudflareImportKind = "factory" | "module" | { namespace: string };
type CloudflareBindingUse = "factory" | "object";

function patchCloudflareProcessRequire(
  filePath: string,
  code: string,
  loadModule: (filePath: string) => CloudflareModuleAst | undefined,
): string {
  if (code.includes(CF_PROCESS_REQUIRE_MARKER) || !code.includes("import"))
    return code;

  let ast: CloudflareModuleAst;
  try {
    ast = parse(code, {
      sourceType: "unambiguous",
      allowReturnOutsideFunction: true,
      allowAwaitOutsideFunction: true,
    });
  } catch (error) {
    console.warn(
      `[agent-native] Skipping process require patch for ${filePath}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
    return code;
  }
  const resolveImport = (
    from: string,
    source: string,
    name: string,
    seen: Set<string>,
    use: CloudflareBindingUse,
  ): CloudflareImportKind | undefined => {
    if (source === "node:module" || source === "module") {
      if (name === "createRequire") return "factory";
      if (name === "default" || name === "*") return "module";
      return undefined;
    }
    if (!source.startsWith(".")) return undefined;
    const target = path.resolve(path.dirname(from), source);
    const targetAst = loadModule(target);
    if (!targetAst) return undefined;
    if (name === "*") return { namespace: target };
    const key = `${target}\0${name}`;
    if (seen.has(key)) return undefined;
    const nextSeen = new Set(seen).add(key);
    const declaresName = (node: unknown): boolean => {
      if (!node || typeof node !== "object") return false;
      if (Array.isArray(node)) return node.some(declaresName);
      if (!("type" in node)) return false;
      switch (node.type) {
        case "Identifier":
          return "name" in node && node.name === name;
        case "ObjectPattern":
          return "properties" in node && declaresName(node.properties);
        case "ArrayPattern":
          return "elements" in node && declaresName(node.elements);
        case "ObjectProperty":
          return "value" in node && declaresName(node.value);
        case "AssignmentPattern":
          return "left" in node && declaresName(node.left);
        case "RestElement":
          return "argument" in node && declaresName(node.argument);
        default:
          return false;
      }
    };
    for (const statement of targetAst.program.body) {
      if (statement.type !== "ExportNamedDeclaration") continue;
      const declaration = statement.declaration;
      if (declaration) {
        const declared =
          declaration.type === "VariableDeclaration"
            ? declaration.declarations.some((item) => declaresName(item.id))
            : "id" in declaration && declaresName(declaration.id);
        if (declared) {
          const binding = getModuleBinding(targetAst, name);
          return binding
            ? resolveBinding(binding, target, nextSeen, new Set(), use)
            : undefined;
        }
      }
      for (const specifier of statement.specifiers) {
        if (specifier.type !== "ExportSpecifier") continue;
        const exported =
          specifier.exported.type === "Identifier"
            ? specifier.exported.name
            : specifier.exported.value;
        if (exported !== name) continue;
        const local =
          specifier.local.type === "Identifier"
            ? specifier.local.name
            : specifier.local.value;
        if (statement.source)
          return resolveImport(
            target,
            statement.source.value,
            local,
            nextSeen,
            use,
          );
        const binding = getModuleBinding(targetAst, local);
        return binding
          ? resolveBinding(binding, target, nextSeen, new Set(), use)
          : undefined;
      }
    }
    const starExports = targetAst.program.body.filter(
      (statement) => statement.type === "ExportAllDeclaration",
    );
    if (name === "default" || starExports.length === 0) return undefined;
    for (const star of starExports) {
      const resolved = resolveImport(
        target,
        star.source.value,
        name,
        nextSeen,
        use,
      );
      if (
        resolved &&
        (use === "factory" ? resolved === "factory" : resolved !== "factory")
      )
        return resolved;
    }
    return undefined;
  };

  const edited = new MagicString(code);
  const usedNames = new Set<string>();
  const factories: Array<{
    start: number;
    calleeEnd: number;
    hasArguments: boolean;
    receiver: { start: number; end: number } | undefined;
  }> = [];
  const scopeInfo = { shadowsGlobalThis: false };
  const callBindings = new Map<
    Binding,
    Map<string, CloudflareImportKind | undefined>
  >();
  const getModuleBinding = (
    moduleAst: CloudflareModuleAst,
    name: string,
  ): Binding | undefined => {
    let binding: Binding | undefined;
    traverse(moduleAst as unknown as Parameters<typeof traverse>[0], {
      Program(program) {
        binding = program.scope.getBinding(name);
        program.stop();
      },
    });
    return binding;
  };
  const resolveProperty = (
    object: CloudflareImportKind | undefined,
    name: string,
    seenExports: Set<string>,
    use: CloudflareBindingUse,
  ): CloudflareImportKind | undefined => {
    if (object === "module")
      return name === "createRequire" ? "factory" : undefined;
    if (object && typeof object === "object") {
      return resolveImport(
        object.namespace,
        "./" + path.basename(object.namespace),
        name,
        seenExports,
        use,
      );
    }
    return undefined;
  };
  const resolveExpression = (
    expression: NodePath,
    from: string,
    seenExports: Set<string>,
    seenBindings: Set<Binding>,
    use: CloudflareBindingUse,
  ): CloudflareImportKind | undefined => {
    if (expression.isMemberExpression()) {
      const property = expression.node.property;
      const name =
        !expression.node.computed && property.type === "Identifier"
          ? property.name
          : expression.node.computed && property.type === "StringLiteral"
            ? property.value
            : undefined;
      if (!name) return undefined;
      return resolveProperty(
        resolveExpression(
          expression.get("object") as NodePath,
          from,
          seenExports,
          seenBindings,
          "object",
        ),
        name,
        seenExports,
        use,
      );
    }
    if (!expression.isIdentifier()) return undefined;
    const binding = expression.scope.getBinding(expression.node.name);
    return binding
      ? resolveBinding(binding, from, seenExports, seenBindings, use)
      : undefined;
  };
  const resolveBinding = (
    binding: Binding,
    from: string,
    seenExports: Set<string>,
    seenBindings: Set<Binding>,
    use: CloudflareBindingUse,
  ): CloudflareImportKind | undefined => {
    if (seenBindings.has(binding)) return undefined;
    const nextBindings = new Set(seenBindings).add(binding);
    if (binding.path.parentPath.isImportDeclaration()) {
      const specifier = binding.path.node;
      if (
        specifier.type !== "ImportSpecifier" &&
        specifier.type !== "ImportNamespaceSpecifier" &&
        specifier.type !== "ImportDefaultSpecifier"
      )
        return undefined;
      const name =
        specifier.type === "ImportNamespaceSpecifier"
          ? "*"
          : specifier.type === "ImportDefaultSpecifier"
            ? "default"
            : specifier.imported.type === "Identifier"
              ? specifier.imported.name
              : specifier.imported.value;
      return resolveImport(
        from,
        binding.path.parentPath.node.source.value,
        name,
        seenExports,
        use,
      );
    }
    if (binding.kind === "param") {
      if (use !== "factory") return undefined;
      const fn = binding.scope.path;
      if (
        !fn.isFunctionDeclaration() &&
        !fn.isFunctionExpression() &&
        !fn.isArrowFunctionExpression()
      )
        return undefined;
      const index = fn.node.params.findIndex(
        (param) => param === binding.identifier,
      );
      if (index < 0) return undefined;
      const parent = fn.parentPath;
      const functionBinding =
        fn.isFunctionDeclaration() && fn.node.id
          ? fn.scope.parent?.getBinding(fn.node.id.name)
          : parent.isVariableDeclarator() &&
              parent.node.init === fn.node &&
              parent.node.id.type === "Identifier"
            ? parent.scope.getBinding(parent.node.id.name)
            : undefined;
      if (
        !functionBinding ||
        functionBinding.path.node !==
          (fn.isFunctionDeclaration() ? fn.node : parent.node)
      )
        return undefined;
      for (const reference of functionBinding.referencePaths) {
        const call = reference.parentPath;
        if (!call.isCallExpression() || call.node.callee !== reference.node)
          continue;
        if (
          call.node.arguments
            .slice(0, index + 1)
            .some((arg) => arg.type === "SpreadElement")
        )
          continue;
        const argument = call.get("arguments")[index] as NodePath | undefined;
        if (!argument) continue;
        const resolved = resolveExpression(
          argument,
          from,
          seenExports,
          nextBindings,
          use,
        );
        if (resolved === "factory") return resolved;
      }
      return undefined;
    }
    if (!binding.path.isVariableDeclarator()) return undefined;
    const init = binding.path.get("init") as NodePath;
    const matchesUse = (kind: CloudflareImportKind | undefined) =>
      kind && (use === "factory" ? kind === "factory" : kind !== "factory");
    let initial: CloudflareImportKind | undefined;
    if (binding.path.node.id.type === "ObjectPattern") {
      for (const property of binding.path.node.id.properties) {
        if (property.type !== "ObjectProperty") continue;
        const value =
          property.value.type === "AssignmentPattern"
            ? property.value.left
            : property.value;
        if (
          value.type !== "Identifier" ||
          value.name !== binding.identifier.name
        )
          continue;
        const name =
          !property.computed && property.key.type === "Identifier"
            ? property.key.name
            : property.key.type === "StringLiteral"
              ? property.key.value
              : undefined;
        if (name)
          initial = resolveProperty(
            resolveExpression(init, from, seenExports, nextBindings, "object"),
            name,
            seenExports,
            use,
          );
      }
    } else {
      initial = resolveExpression(init, from, seenExports, nextBindings, use);
    }
    if (matchesUse(initial)) return initial;
    for (const violation of binding.constantViolations) {
      if (
        !violation.isAssignmentExpression({ operator: "=" }) ||
        violation.node.left.type !== "Identifier" ||
        violation.node.left.name !== binding.identifier.name
      )
        continue;
      const assigned = resolveExpression(
        violation.get("right") as NodePath,
        from,
        seenExports,
        nextBindings,
        use,
      );
      if (matchesUse(assigned)) return assigned;
    }
    return undefined;
  };
  traverse(ast as unknown as Parameters<typeof traverse>[0], {
    Program(program) {
      scopeInfo.shadowsGlobalThis = program.scope.hasOwnBinding("globalThis");
    },
    Identifier(identifier) {
      usedNames.add(identifier.node.name);
    },
    CallExpression(call) {
      const callee = call.node.callee;
      const member =
        callee.type === "MemberExpression" &&
        callee.object.type === "Identifier"
          ? callee
          : undefined;
      if (callee.type !== "Identifier" && !member) return;
      const identifier = member ? member.object : callee;
      if (identifier.type !== "Identifier") return;
      const property = member
        ? !member.computed && member.property.type === "Identifier"
          ? member.property.name
          : member.computed && member.property.type === "StringLiteral"
            ? member.property.value
            : undefined
        : "";
      const binding = call.scope.getBinding(identifier.name);
      const key = member ? `.${property}` : "";
      let resolutions =
        binding && property !== undefined
          ? callBindings.get(binding)
          : undefined;
      if (!resolutions && binding && property !== undefined) {
        resolutions = new Map();
        callBindings.set(binding, resolutions);
      }
      let resolved = resolutions?.get(key);
      if (!resolutions?.has(key)) {
        resolved = resolveExpression(
          call.get("callee") as NodePath,
          filePath,
          new Set(),
          new Set(),
          "factory",
        );
        resolutions?.set(key, resolved);
      }
      if (resolved !== "factory") return;
      if (call.node.start == null || callee.end == null) {
        throw new Error("Missing factory call offsets in Cloudflare output");
      }
      let receiver: { start: number; end: number } | undefined;
      if (member) {
        if (member.object.start == null || member.object.end == null) {
          throw new Error(
            "Missing factory receiver offsets in Cloudflare output",
          );
        }
        receiver = { start: member.object.start, end: member.object.end };
      }
      factories.push({
        start: call.node.start,
        calleeEnd: callee.end,
        hasArguments: call.node.arguments.length > 0,
        receiver,
      });
    },
  });
  if (!factories.length) return code;
  if (scopeInfo.shadowsGlobalThis)
    throw new Error(
      `[deploy] Cannot safely patch createRequire in ${filePath}: globalThis is shadowed`,
    );
  const uniqueName = (base: string): string => {
    let name = base;
    let suffix = 0;
    while (code.includes(name) || usedNames.has(name))
      name = `${base}_${++suffix}`;
    usedNames.add(name);
    return name;
  };
  const processName = uniqueName("__cf_process");
  const nativeFactory = uniqueName("__cf_create_require");
  const wrapFactory = uniqueName("__cf_wrap_require");
  const receiverName = uniqueName("__cf_receiver");
  const methodName = uniqueName("__cf_method");
  const argsName = uniqueName("__cf_args");
  for (const { start, calleeEnd, hasArguments, receiver } of factories) {
    const opening = /^(?:\s|\)|\/\*[\s\S]*?\*\/|\/\/[^\n]*(?:\n|$))*\(/.exec(
      code.slice(calleeEnd),
    );
    if (!opening)
      throw new Error(
        "Cannot locate require call parentheses in Cloudflare output",
      );
    const open = calleeEnd + opening[0].length - 1;
    if (!receiver) {
      edited.appendLeft(start, `${wrapFactory}(`);
      edited.overwrite(open, open + 1, `,void 0${hasArguments ? "," : ""}`);
      continue;
    }
    const callee =
      code.slice(start, receiver.start) +
      receiverName +
      code.slice(receiver.end, open);
    const object = code.slice(receiver.start, receiver.end);
    edited.overwrite(
      start,
      open + 1,
      `((${receiverName})=>((${methodName})=>(...${argsName})=>${wrapFactory}(${methodName},${receiverName},...${argsName}))(${callee}))(${object})(`,
    );
  }
  const prefix = `${CF_PROCESS_REQUIRE_MARKER}
import ${processName} from "node:process";
import { createRequire as ${nativeFactory} } from "node:module";
function ${wrapFactory}(factory, receiver, ...args) {
  const require = globalThis.Reflect.apply(factory, receiver, args);
  if (factory !== ${nativeFactory}) return require;
  return new globalThis.Proxy(require, {
    apply(target, thisArg, args) {
      return args[0] === "process" || args[0] === "node:process"
        ? ${processName} : globalThis.Reflect.apply(target, thisArg, args);
    }
  });
}
`;
  const insertion = ast.program.interpreter?.end ?? 0;
  edited.appendLeft(insertion, insertion ? `\n${prefix}` : prefix);
  return edited.toString();
}

function walkServerJavaScriptFiles(
  dir: string,
  onFile: (filePath: string) => void,
): void {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const entryPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkServerJavaScriptFiles(entryPath, onFile);
      continue;
    }
    if (/\.(?:[cm]?js)$/.test(entry.name)) onFile(entryPath);
  }
}

const CF_MODULE_NODE_BUILTINS = [
  "fs",
  "path",
  "os",
  "crypto",
  "http",
  "https",
  "stream",
  "url",
  "util",
  "events",
  "buffer",
  "console",
  "querystring",
  "zlib",
  "net",
  "tls",
  "assert",
  "timers",
  "child_process",
  "module",
  "process",
  "worker_threads",
  "string_decoder",
  "diagnostics_channel",
  "async_hooks",
  "perf_hooks",
  "inspector",
  "vm",
];

function escapeModuleSpecifier(mod: string): string {
  return mod.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Names imported from `mod` with `import { a, b as c } from "mod"`, including
 * clauses that also bind the default export (`import d, { a } from "mod"`).
 * Matches both minified output and the spaced form the generated Worker entry
 * uses.
 */
export function collectNamedImportsFrom(code: string, mod: string): string[] {
  const re = new RegExp(
    `import(?:\\s+[\\w$]+\\s*,)?\\s*\\{([^}]+)\\}\\s*from\\s*["']${escapeModuleSpecifier(mod)}["']`,
    "g",
  );
  const names: string[] = [];
  for (const m of code.matchAll(re)) {
    const clause = m[1];
    if (!clause) continue;
    for (const part of clause.split(",")) {
      const name = part
        .trim()
        .split(/\s+as\s+/)[0]
        ?.trim();
      // `default` is re-exported on its own and can't be an `export const`.
      if (name && name !== "default" && /^[a-zA-Z_$]/.test(name)) {
        names.push(name);
      }
    }
  }
  return names;
}

/** Points every `from "mod"` in `code` at `importPath`. */
export function rewriteModuleImportSpecifier(
  code: string,
  mod: string,
  importPath: string,
): string {
  const re = new RegExp(`from\\s*["']${escapeModuleSpecifier(mod)}["']`, "g");
  return code.replace(re, `from"${importPath}"`);
}

/**
 * esbuild entry that re-bundles a bare external for a Cloudflare Worker. A
 * namespace import works for CommonJS and for ES modules with or without a
 * default export; `import x from` and `export { default } from` fail to
 * bundle an ES module that has no default export. A default export is kept
 * as is, even when it is `null` or `undefined`, and so is a named export the
 * module defines; the default export's property is only a fallback for names
 * the module lacks. Each name is exported from a local binding, so a reserved
 * word such as `class` is still a legal export and no export can collide with
 * the entry's own bindings.
 */
export function cloudflareExternalBundleEntry(
  resolvedMod: string,
  neededExports: Iterable<string>,
): string {
  const names = Array.from(neededExports);
  return [
    `import * as _ns from "${resolvedMod}";`,
    `const _mod = "default" in _ns ? _ns.default : _ns;`,
    `export default _mod;`,
    ...(names.length > 0
      ? names.flatMap((n, i) => [
          `const _e${i} = ${JSON.stringify(n)} in _ns ? _ns.${n} : _mod?.${n};`,
          `export { _e${i} as ${n} };`,
        ])
      : [`export * from "${resolvedMod}";`]),
  ].join("\n");
}

/**
 * Post-build patches for `cloudflare_module` server output. Recurses (via
 * `walkServerJavaScriptFiles`) because esbuild/Nitro can emit a dependency at
 * a nested path (e.g. `_libs/@agent-native/core.mjs`) — a flat `readdirSync`
 * silently skips it, leaving its module-scope `setInterval` call unpatched,
 * which Cloudflare rejects with error 10021.
 */
export function patchCloudflareModuleServerOutput(serverDir: string): void {
  if (!fs.existsSync(serverDir)) return;

  const files = new Set<string>();
  walkServerJavaScriptFiles(serverDir, (filePath) =>
    files.add(path.resolve(filePath)),
  );
  const modules = new Map<string, CloudflareModuleAst>();
  const loadModule = (filePath: string): CloudflareModuleAst | undefined => {
    if (!files.has(filePath)) return undefined;
    let ast = modules.get(filePath);
    if (!ast) {
      try {
        ast = parse(fs.readFileSync(filePath, "utf8"), {
          sourceType: "unambiguous",
          allowReturnOutsideFunction: true,
          allowAwaitOutsideFunction: true,
        });
      } catch (error) {
        console.warn(
          `[agent-native] Skipping unparseable module ${filePath}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
        return undefined;
      }
      modules.set(filePath, ast);
      if (modules.size > 8) {
        const oldest = modules.keys().next().value;
        if (oldest !== undefined) modules.delete(oldest);
      }
    }
    return ast;
  };

  const changedFiles = new Map<string, string>();
  walkServerJavaScriptFiles(serverDir, (filePath) => {
    let code = fs.readFileSync(filePath, "utf-8");
    let changed = false;

    for (const mod of CF_MODULE_NODE_BUILTINS) {
      const re = new RegExp(`from\\s*["']${mod}["']`, "g");
      if (re.test(code)) {
        code = code.replace(re, `from"node:${mod}"`);
        changed = true;
      }
    }

    const processPatched = patchCloudflareProcessRequire(
      path.resolve(filePath),
      code,
      loadModule,
    );
    if (processPatched !== code) {
      code = processPatched;
      changed = true;
    }

    if (code.includes("import.meta.url")) {
      code = code.replace(/import\.meta\.url/g, '"file:///worker.mjs"');
      changed = true;
    }

    // 3. Patch setInterval/setTimeout at global scope.
    // CF Workers disallows timers in global scope. Shim every matching
    // chunk; only worker.mjs restores the real function, from inside its
    // own handlers (baked into generateCloudflareModuleWorkerEntry), never
    // via an immediate per-chunk restore — a chunk loaded ahead of
    // worker.mjs's handlers running would otherwise leave setInterval
    // neutered for the rest of the request.
    if (
      code.includes("setInterval") &&
      !code.includes(CF_MODULE_TIMER_SHIM_MARKER)
    ) {
      code = cloudflareModuleTimerShimPrefix() + code;
      changed = true;
    }

    if (changed) changedFiles.set(filePath, code);
  });
  for (const [filePath, code] of changedFiles) fs.writeFileSync(filePath, code);
}

export function bundleYjsRuntimeForServerlessOutput(
  serverDir: string,
  projectCwd: string,
): string[] {
  const bareImports: string[] = [];
  const unsupportedSubpathImports: string[] = [];

  walkServerJavaScriptFiles(serverDir, (filePath) => {
    const source = fs.readFileSync(filePath, "utf-8");
    if (!hasBareYjsRuntimeImport(source)) return;
    if (hasUnsupportedYjsSubpathImport(source)) {
      unsupportedSubpathImports.push(filePath);
      return;
    }
    bareImports.push(filePath);
  });

  if (unsupportedSubpathImports.length > 0) {
    throw new Error(
      `[deploy] Node/server output left unsupported yjs subpath imports in ${unsupportedSubpathImports.join(", ")}`,
    );
  }
  if (bareImports.length === 0) return [];

  const bundledYjsPath = path.join(serverDir, "_libs", "yjs-runtime.mjs");
  fs.mkdirSync(path.dirname(bundledYjsPath), { recursive: true });
  const esbuild = resolveEsbuildCommand();
  execFileSync(
    esbuild.executable,
    [
      ...esbuild.args,
      resolveNitroBundledYjsEntry(),
      "--bundle",
      "--format=esm",
      "--platform=node",
      "--target=node22",
      "--minify",
      `--outfile=${bundledYjsPath}`,
    ],
    { cwd: projectCwd, stdio: "pipe" },
  );

  for (const filePath of bareImports) {
    const bundledImport = path
      .relative(path.dirname(filePath), bundledYjsPath)
      .split(path.sep)
      .join("/");
    const relativeBundledImport = bundledImport.startsWith(".")
      ? bundledImport
      : `./${bundledImport}`;
    const source = fs.readFileSync(filePath, "utf-8");
    fs.writeFileSync(
      filePath,
      source.replace(
        /(\b(?:from\s*|import\s*\(\s*|import\s*))(["'])yjs\2/g,
        (_match, importPrefix: string, quote: string) =>
          `${importPrefix}${quote}${relativeBundledImport}${quote}`,
      ),
    );
  }

  walkServerJavaScriptFiles(serverDir, (filePath) => {
    const bundledImport = path
      .relative(path.dirname(filePath), bundledYjsPath)
      .split(path.sep)
      .join("/");
    const relativeBundledImport = bundledImport.startsWith(".")
      ? bundledImport
      : `./${bundledImport}`;
    const source = fs.readFileSync(filePath, "utf-8");
    const rewritten = source.replace(
      /(\b(?:from\s*|import\s*\(\s*|import\s*))(["'])\.\.?\/(?:\.\.\/)*_libs\/yjs\.mjs\2/g,
      (_match, importPrefix: string, quote: string) =>
        `${importPrefix}${quote}${relativeBundledImport}${quote}`,
    );
    if (rewritten !== source) fs.writeFileSync(filePath, rewritten);
  });

  return bareImports;
}

export function prepareVercelFunctionOutputs(
  outputDir: string,
  projectCwd: string,
): void {
  const functionsDir = path.join(outputDir, "functions");
  if (!fs.existsSync(functionsDir)) return;
  const visit = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const entryPath = path.join(dir, entry.name);
      if (entry.name.endsWith(".func")) {
        if (entry.isSymbolicLink()) {
          const target = fs.realpathSync(entryPath);
          const relative = path.relative(fs.realpathSync(functionsDir), target);
          if (relative.startsWith("..") || path.isAbsolute(relative)) {
            throw new Error(
              `[deploy] Vercel function link leaves output: ${entryPath}`,
            );
          }
          fs.unlinkSync(entryPath);
          fs.cpSync(target, entryPath, {
            recursive: true,
            verbatimSymlinks: true,
          });
        }
        bundleYjsRuntimeForServerlessOutput(entryPath, projectCwd);
      } else if (entry.isDirectory()) {
        visit(entryPath);
      }
    }
  };
  visit(functionsDir);
}

export function shouldBundleYjsRuntimeForPreset(targetPreset: string): boolean {
  return (
    targetPreset === "netlify" ||
    targetPreset === "vercel" ||
    isAwsLambdaPreset(targetPreset) ||
    targetPreset === "node" ||
    targetPreset === "node-server"
  );
}

export function shouldCopyOnlyUndiciForPreset(targetPreset: string): boolean {
  return (
    targetPreset === "node" ||
    targetPreset === "node-server" ||
    targetPreset === "koyeb" ||
    targetPreset === "render_com"
  );
}

export function resolveCoreUndiciPackageDir(
  resolveModule: (specifier: string) => string = (specifier) =>
    createRequire(import.meta.url).resolve(specifier),
): string | null {
  for (const specifier of ["undici/package.json", "undici"]) {
    try {
      const resolvedPath = resolveModule(specifier);
      const packageDir =
        specifier === "undici/package.json"
          ? path.dirname(resolvedPath)
          : packageRootFromResolvedPath("undici", resolvedPath);
      if (packageDir && readPackageManifest(packageDir)?.name === "undici") {
        return packageDir;
      }
    } catch {
      // coercion-ok: a failed probe falls through to the next specifier, and null makes copyInstalledExternalSsrPackages throw for Node output
    }
  }
  return null;
}

const NITRO_AGENT_NATIVE_SERVER_CHUNK_RE =
  /@agent-native[\\/](?:core|creative-context)(?:[\\/]|$)/;

// Packages whose modules extend classes defined in their own other modules.
// Split across chunks, they can import each other in a cycle, and whichever
// chunk an app reaches first evaluates `class X extends Y` before Y exists:
// "Class extends value undefined is not a constructor or null" at module load.
// On 11/16 drizzle-orm was split into seven `_libs/drizzle-orm*.mjs` chunks
// once the Core group became entries-aware, and four workspace apps crashed
// on every request. Each of these packages stays in one chunk.
const NITRO_SINGLE_CHUNK_SERVER_PACKAGES = ["drizzle-orm"] as const;

function nodeModulesPackageRe(packageName: string): RegExp {
  const escaped = packageName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`[\\\\/]node_modules[\\\\/]${escaped}[\\\\/]`);
}

export function nitroServerCodeSplittingGroupsForPreset(targetPreset: string) {
  return shouldBundleYjsRuntimeForPreset(targetPreset) ||
    isAwsAmplifyPreset(targetPreset)
    ? [
        ...NITRO_SINGLE_CHUNK_SERVER_PACKAGES.map((packageName) => ({
          test: nodeModulesPackageRe(packageName),
          name: () => `_libs/${packageName}`,
          // Names the group in the bundler timing report; `name` is a function.
          debugName: packageName,
          // Above Nitro's per-package `_libs` group and the Core group, so
          // nothing else claims part of the package.
          priority: 20,
        })),
        {
          name: () => "server-initial",
          debugName: "server-initial",
          tags: ["$initial" as const],
          priority: 10,
        },
        {
          test: NITRO_AGENT_NATIVE_SERVER_CHUNK_RE,
          name: () => "agent-native-core",
          debugName: "agent-native-core",
          // Preserve dynamic-import boundaries. A package-wide chunk pulls
          // optional agent, integration and rendering code into every cold
          // request, even when that request only reads application data.
          // Statically connected Core/Creative Context modules remain together.
          entriesAware: true,
        },
      ]
    : [];
}

export function nitroServerRolldownConfigForPreset(targetPreset: string) {
  const groups = nitroServerCodeSplittingGroupsForPreset(targetPreset);
  return {
    output: {
      // The minifier otherwise renames every function, so production stack
      // traces, and the database callers a slow chat setup logs, read `Xyi`.
      keepNames: true,
      ...(groups.length > 0 ? { codeSplitting: { groups } } : {}),
    },
  };
}

const NETLIFY_FUNCTION_SIZE_BUDGET_BYTES = 120 * 1024 * 1024;
const NETLIFY_FUNCTION_HARD_LIMIT_BYTES = 240 * 1024 * 1024;
const NETLIFY_BROWSER_RUNTIME_SIZE_ALLOWANCE_BYTES = 100 * 1024 * 1024;
const NETLIFY_FFMPEG_RUNTIME_SIZE_ALLOWANCE_BYTES = 80 * 1024 * 1024;

function hasBundledFfmpegStaticRuntime(functionDir: string): boolean {
  if (!fs.existsSync(functionDir)) return false;
  const binaryName = FFMPEG_STATIC_BINARY_NAMES[0];
  return fs.existsSync(
    path.join(
      functionDir,
      "node_modules",
      FFMPEG_STATIC_PACKAGE_NAME,
      binaryName,
    ),
  );
}

function hasBundledServerlessBrowserRuntime(functionDir: string): boolean {
  return fs.existsSync(
    path.join(
      functionDir,
      "node_modules",
      "@sparticuz",
      "chromium",
      "bin",
      "chromium.br",
    ),
  );
}

function netlifyFunctionSizeBudget(functionDir: string): number {
  const allowance =
    (hasBundledServerlessBrowserRuntime(functionDir)
      ? NETLIFY_BROWSER_RUNTIME_SIZE_ALLOWANCE_BYTES
      : 0) +
    (hasBundledFfmpegStaticRuntime(functionDir)
      ? NETLIFY_FFMPEG_RUNTIME_SIZE_ALLOWANCE_BYTES
      : 0);
  return Math.min(
    NETLIFY_FUNCTION_SIZE_BUDGET_BYTES + allowance,
    NETLIFY_FUNCTION_HARD_LIMIT_BYTES,
  );
}

function runAppServerlessFunctionPruning(cwd: string): void {
  const script = path.join(cwd, "scripts", "prune-serverless-functions.ts");
  if (!fs.existsSync(script)) return;

  console.log(
    `[deploy] Running app serverless pruning: ${path.relative(cwd, script)}`,
  );
  const tsxCli = createRequire(path.join(cwd, "package.json")).resolve(
    "tsx/cli",
  );
  execFileSync(process.execPath, [tsxCli, script], { cwd, stdio: "inherit" });
}

function reportNetlifyFunctionSizes(
  internalDir: string,
  failures: string[],
): void {
  if (!fs.existsSync(internalDir)) return;

  const functions = fs
    .readdirSync(internalDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({
      name: entry.name,
      dir: path.join(internalDir, entry.name),
      size: getDirSize(path.join(internalDir, entry.name)),
    }))
    .sort((a, b) => b.size - a.size);
  if (functions.length === 0) return;

  const toMb = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);
  const total = functions.reduce((sum, fn) => sum + fn.size, 0);
  console.log(
    `[deploy] Netlify functions: ${functions.length} (${functions
      .map((fn) => `${fn.name} ${toMb(fn.size)}MB`)
      .join(", ")}) — ${toMb(total)}MB uploaded in total.`,
  );

  for (const fn of functions) {
    const budget = netlifyFunctionSizeBudget(fn.dir);
    if (fn.size <= budget) continue;
    const nodeModulesDir = path.join(fn.dir, "node_modules");
    const inspectDir = fs.existsSync(nodeModulesDir) ? nodeModulesDir : fn.dir;
    const largest = fs
      .readdirSync(inspectDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => ({
        name: entry.name,
        size: getDirSize(path.join(inspectDir, entry.name)),
      }))
      .sort((a, b) => b.size - a.size)
      .slice(0, 3)
      .map((child) => `${child.name} ${toMb(child.size)}MB`)
      .join(", ");
    failures.push(
      `function ${fn.name} is ${toMb(fn.size)}MB, over the ${toMb(budget)}MB budget — largest: ${largest}`,
    );
  }
}

export function assertSingleTemplateNetlifyBuildOutput(
  projectCwd: string,
): void {
  const failures: string[] = [];
  const publishDir = path.join(projectCwd, "dist");
  const workspaceAppBasePath =
    [
      process.env.AGENT_NATIVE_WORKSPACE,
      process.env.VITE_AGENT_NATIVE_WORKSPACE,
    ].some((value) => isTruthyRuntimeValue(value)) ||
    Boolean(process.env.AGENT_NATIVE_WORKSPACE_APPS_JSON?.trim()) ||
    Boolean(process.env.VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON?.trim())
      ? normalizeConfiguredAppBasePath()
      : "";
  const assetsRelativeDir = workspaceAppBasePath
    ? path.join(workspaceAppBasePath.slice(1), "assets")
    : "assets";
  const assetsDisplayPath = path
    .join("dist", assetsRelativeDir)
    .split(path.sep)
    .join("/");
  const redirectsPath = path.join(publishDir, "_redirects");
  const internalDir = path.join(projectCwd, ".netlify", "functions-internal");
  const serverDir = path.join(internalDir, "server");
  const serverEntryPath = path.join(serverDir, "server.mjs");
  const serverMainPath = path.join(serverDir, "main.mjs");
  const sourceDrizzleMigrationFiles = listDrizzleMigrationFiles(
    path.join(projectCwd, DRIZZLE_MIGRATIONS_SOURCE_DIR),
  );

  if (!fs.existsSync(publishDir)) {
    failures.push("missing publish directory: dist");
  } else {
    const assetsDir = path.join(publishDir, assetsRelativeDir);
    if (
      !fs.existsSync(assetsDir) ||
      fs.readdirSync(assetsDir).every((name) => name.startsWith("."))
    ) {
      failures.push(
        `${assetsDisplayPath} is missing hashed client assets — the publish dir would load an infinite spinner`,
      );
    }
  }

  if (fs.existsSync(publishDir) && fs.existsSync(redirectsPath)) {
    const redirects = fs.readFileSync(redirectsPath, "utf-8");
    if (
      redirects
        .split(/\r?\n/)
        .some(
          (line) =>
            line.trim().replace(/\s+/g, " ") ===
            NETLIFY_DEFAULT_FUNCTION_URL_REDIRECT,
        )
    ) {
      failures.push(
        'dist/_redirects must not contain "/* /.netlify/functions/server 200" — Nitro\'s custom config.path: "/*" removes that default function URL',
      );
    }
  }

  if (!fs.existsSync(serverDir)) {
    failures.push(
      "missing scanned Netlify server function: .netlify/functions-internal/server",
    );
  }

  if (!fs.existsSync(serverMainPath)) {
    failures.push(
      "missing Netlify server bundle: .netlify/functions-internal/server/main.mjs",
    );
  }

  if (!fs.existsSync(serverEntryPath)) {
    failures.push(
      "missing Netlify server entry: .netlify/functions-internal/server/server.mjs",
    );
  } else {
    const serverEntry = fs.readFileSync(serverEntryPath, "utf-8");
    if (!/\bpath\s*:\s*["']\/\*["']/.test(serverEntry)) {
      failures.push(
        'Netlify server entry is missing the "/*" catch-all function path',
      );
    }
    if (!serverEntry.includes('"/.netlify/*"')) {
      failures.push(
        'Netlify server catch-all is missing the "/.netlify/*" exclusion',
      );
    }
    if (!serverEntry.includes("./main.mjs")) {
      failures.push(
        "Netlify server entry does not reference the generated main.mjs bundle",
      );
    }
    if (!/\bpreferStatic:\s*true\b/.test(serverEntry)) {
      failures.push(
        "Netlify server entry must keep preferStatic: true so /assets/* is served from dist before the SSR catch-all",
      );
    }
  }

  if (sourceDrizzleMigrationFiles.length > 0) {
    const bundledMigrationDir = path.join(serverDir, "migrations");
    const missingDrizzleMigrationFiles = sourceDrizzleMigrationFiles.filter(
      (file) => !fs.existsSync(path.join(bundledMigrationDir, file)),
    );
    if (missingDrizzleMigrationFiles.length > 0) {
      failures.push(
        `server bundle is missing generated Drizzle migration file(s): ${missingDrizzleMigrationFiles.join(", ")}`,
      );
    }
  }

  const bareYjsImports: string[] = [];
  walkServerJavaScriptFiles(serverDir, (filePath) => {
    if (hasBareYjsRuntimeImport(fs.readFileSync(filePath, "utf-8"))) {
      bareYjsImports.push(path.relative(projectCwd, filePath));
    }
  });
  if (bareYjsImports.length > 0) {
    failures.push(
      `Netlify server bundle leaves yjs as a runtime import: ${bareYjsImports.join(", ")}`,
    );
  }

  const bundledIngestionPeers = getBundledCoreIngestionPeers(projectCwd);
  const uninstalledIngestionPeers =
    CORE_BUNDLED_INGESTION_OPTIONAL_PEERS.filter(
      (dependency) => !bundledIngestionPeers.includes(dependency),
    );
  if (uninstalledIngestionPeers.length > 0) {
    console.log(
      `[deploy] Optional ingestion parser(s) not installed, left as optional peers: ${uninstalledIngestionPeers.join(", ")}`,
    );
  }
  const bareIngestionImports: string[] = [];
  walkServerJavaScriptFiles(serverDir, (filePath) => {
    const source = fs.readFileSync(filePath, "utf-8");
    for (const dependency of bundledIngestionPeers) {
      for (const specifier of bareRuntimeImportSpecifiers(source, dependency)) {
        if (!isShippedRuntimeImport(specifier, filePath, serverDir)) {
          bareIngestionImports.push(
            `${dependency} in ${path.relative(projectCwd, filePath)} (${specifier} is not shipped inside the server bundle)`,
          );
        }
      }
    }
  });
  if (bareIngestionImports.length > 0) {
    failures.push(
      `Netlify server bundle leaves ingestion dependencies as runtime imports: ${bareIngestionImports.join(", ")}`,
    );
  }

  const privateYjsImports: string[] = [];
  walkServerJavaScriptFiles(serverDir, (filePath) => {
    if (
      /\b(?:from\s*|import\s*\(\s*|import\s*)(["'])[^"']*_libs\/yjs\.mjs\1/.test(
        fs.readFileSync(filePath, "utf-8"),
      )
    ) {
      privateYjsImports.push(path.relative(projectCwd, filePath));
    }
  });
  if (privateYjsImports.length > 0) {
    failures.push(
      `Netlify server bundle imports Nitro's internal tree-shaken _libs/yjs.mjs: ${privateYjsImports.join(", ")}`,
    );
  }

  const bundledVitestRuntime: string[] = [];
  walkServerJavaScriptFiles(serverDir, (filePath) => {
    if (hasBundledVitestRuntime(fs.readFileSync(filePath, "utf-8"))) {
      bundledVitestRuntime.push(path.relative(projectCwd, filePath));
    }
  });
  if (bundledVitestRuntime.length > 0) {
    failures.push(
      `Netlify server bundle contains Vitest test runtime code: ${bundledVitestRuntime.join(", ")}`,
    );
  }

  if (isDurableBackgroundEmitRequired()) {
    const backgroundDir = path.join(
      internalDir,
      AGENT_BACKGROUND_FUNCTION_NAME,
    );
    const backgroundEntryPath = path.join(
      backgroundDir,
      `${AGENT_BACKGROUND_FUNCTION_NAME}.mjs`,
    );
    if (!fs.existsSync(backgroundEntryPath)) {
      failures.push(
        `durable background is enabled but ${path.relative(
          projectCwd,
          backgroundEntryPath,
        )} was not emitted`,
      );
    } else {
      const backgroundEntry = fs.readFileSync(backgroundEntryPath, "utf-8");
      if (!/\bbackground\s*:\s*true\b/.test(backgroundEntry)) {
        failures.push(
          `durable background entry ${path.relative(
            projectCwd,
            backgroundEntryPath,
          )} is missing background: true`,
        );
      }
      if (/^\s*path\s*:/m.test(backgroundEntry)) {
        failures.push(
          `durable background entry ${path.relative(
            projectCwd,
            backgroundEntryPath,
          )} must not declare a custom path`,
        );
      }
    }
  }

  if (isIntegrationDurableDispatchDeployEnabled()) {
    const recoveryEntryPath = path.join(
      internalDir,
      NETLIFY_INTEGRATION_RECOVERY_FUNCTION_NAME,
      `${NETLIFY_INTEGRATION_RECOVERY_FUNCTION_NAME}.mjs`,
    );
    if (!fs.existsSync(recoveryEntryPath)) {
      failures.push(
        `integration durable dispatch is enabled but ${path.relative(
          projectCwd,
          recoveryEntryPath,
        )} was not emitted`,
      );
    } else {
      const recoveryEntry = fs.readFileSync(recoveryEntryPath, "utf-8");
      if (!/\bschedule\s*:\s*["']\* \* \* \* \*["']/.test(recoveryEntry)) {
        failures.push(
          `integration recovery entry ${path.relative(
            projectCwd,
            recoveryEntryPath,
          )} is missing the one-minute schedule`,
        );
      }
    }
  }

  reportNetlifyFunctionSizes(internalDir, failures);

  if (failures.length > 0) {
    throw new Error(
      "[deploy] Netlify deploy guard failed; refusing to publish an output " +
        "that would likely serve Netlify 404s or blow the function size limit:\n" +
        failures.map((failure) => `- ${failure}`).join("\n"),
    );
  }

  console.log(
    "[deploy] Netlify deploy guard passed: publish dir and catch-all server function are present.",
  );
}

export function writeSingleTemplateNetlifyRedirects(projectCwd: string): void {
  const publishDir = path.join(projectCwd, "dist");
  const redirectsPath = path.join(publishDir, "_redirects");
  if (!fs.existsSync(redirectsPath)) return;

  const existing = fs.readFileSync(redirectsPath, "utf-8");
  const kept: string[] = [];
  let removed = 0;

  for (const line of existing.split(/\r?\n/)) {
    const normalized = line.trim().replace(/\s+/g, " ");
    if (
      normalized === NETLIFY_DEFAULT_FUNCTION_URL_REDIRECT ||
      normalized ===
        "# Generated by agent-native build for Netlify single-template deploys" ||
      normalized ===
        "# Static files are served first; dynamic routes fall through to the server function."
    ) {
      removed += 1;
      continue;
    }
    kept.push(line);
  }

  while (kept.length > 0 && kept[kept.length - 1].trim() === "") {
    kept.pop();
  }

  if (removed === 0) return;

  if (kept.every((line) => line.trim() === "")) {
    fs.rmSync(redirectsPath, { force: true });
  } else {
    fs.writeFileSync(redirectsPath, kept.join("\n").trimEnd() + "\n");
  }
  console.log(
    '[deploy] Removed Netlify fallback rewrite to /.netlify/functions/server (incompatible with Nitro config.path: "/*").',
  );
}

export function shouldRemoveNetlifyStaticRootShell(
  projectCwd: string,
  environment?: Record<string, string | undefined>,
): boolean {
  const manifest = readPackageManifest(projectCwd);
  if (workspaceAppAudienceFromPackageJson(manifest) !== "public") {
    return true;
  }

  const environmentAudience = environment
    ? workspaceAppAudienceFromEnv(environment)
    : undefined;
  if (environmentAudience === "internal") return true;

  const packageProtectedPaths =
    workspaceAppRouteAccessFromPackageJson(manifest).protectedPaths ?? [];
  const environmentProtectedPaths = environment
    ? workspaceAppRouteAccessFromEnv(environment).protectedPaths
    : [];
  return (
    packageProtectedPaths.includes("/") ||
    environmentProtectedPaths.includes("/")
  );
}

export function shouldPreserveNetlifyStaticRootShell(
  projectCwd: string,
  publishDir: string,
  environment?: Record<string, string | undefined>,
): boolean {
  return (
    fs.existsSync(path.join(publishDir, "index.html")) &&
    !shouldRemoveNetlifyStaticRootShell(projectCwd, environment)
  );
}

export function removeNetlifyStaticRootShell(publishDir: string): void {
  const indexPath = path.join(publishDir, "index.html");
  if (!fs.existsSync(indexPath)) return;
  fs.rmSync(indexPath);
  console.log("[deploy] Removed static Netlify root shell; / is SSR-owned.");
}

function copyInstalledResvgPackages(serverDir: string | undefined) {
  if (!serverDir || !fs.existsSync(serverDir)) return;
  const packages = findInstalledResvgPackages(nodeModulesAncestors(cwd)).filter(
    ({ packageName }) =>
      packageName === RESVG_PACKAGE_PREFIX ||
      isServerlessNativePlatformPackage(packageName),
  );
  if (packages.length === 0) return;

  const destScopeDir = path.join(serverDir, "node_modules", RESVG_SCOPE);
  for (const { packageName, packageDir } of packages) {
    copyDir(packageDir, path.join(destScopeDir, packageName));
  }

  console.log(
    `[deploy] Copied ${packages.length} resvg package(s) into the server bundle for OG image rendering.`,
  );
}

const AGENT_NATIVE_FFMPEG_STATIC_DIR_ENV = "AGENT_NATIVE_FFMPEG_STATIC_DIR";

// The one app whose server-side media work needs a real ffmpeg binary:
// templates/clips/actions/lib/audio-only-transcription.ts spawns it to extract
// a recording's audio track for transcription (and video-remux/frame do too).
// Apps that transcribe client-side or through transcribeWithBuilder don't pay
// for the ~29 MB gzipped binary.
const SERVERLESS_FFMPEG_APP_IDS = new Set(["clips"]);

function appWantsServerlessFfmpeg(): boolean {
  try {
    const config = getAppConfig().app;
    const id = (
      process.env.AGENT_NATIVE_WORKSPACE_APP_ID ??
      config.workspaceId ??
      config.id
    )?.trim();
    return Boolean(id && SERVERLESS_FFMPEG_APP_IDS.has(id));
  } catch {
    // coercion-ok: an unresolvable app config only skips the opt-in ffmpeg copy.
    return false;
  }
}

export function copyInstalledFfmpegStaticPackage(
  serverDir: string | undefined,
) {
  if (!serverDir || !fs.existsSync(serverDir)) return;
  const nodeModulesRoots = nodeModulesAncestors(cwd);
  // A pre-downloaded target-architecture binary (a local build host cannot
  // install ffmpeg-static for the serverless runtime itself). Only used when
  // the directory actually holds a binary, so an unset or bad value keeps the
  // previous behavior exactly.
  const targetDir = (
    process.env[AGENT_NATIVE_FFMPEG_STATIC_DIR_ENV] ?? ""
  ).trim();
  const targetBinary = targetDir ? path.join(targetDir, "ffmpeg") : "";
  if (
    targetBinary &&
    fs.existsSync(targetBinary) &&
    appWantsServerlessFfmpeg()
  ) {
    const src = findInstalledFfmpegStaticPackage(nodeModulesRoots);
    if (!src) {
      console.warn(
        `[deploy] ${AGENT_NATIVE_FFMPEG_STATIC_DIR_ENV} is set but ffmpeg-static is not installed to copy it into.`,
      );
      return;
    }
    const dest = path.join(
      serverDir,
      "node_modules",
      FFMPEG_STATIC_PACKAGE_NAME,
    );
    copyDir(src, dest);
    fs.copyFileSync(targetBinary, path.join(dest, "ffmpeg"));
    fs.chmodSync(path.join(dest, "ffmpeg"), 0o755);
    console.log(
      `[deploy] Copied a target-architecture ffmpeg from ${AGENT_NATIVE_FFMPEG_STATIC_DIR_ENV} into the server bundle.`,
    );
    return;
  }
  if (!shouldBundleFfmpegStaticForServerless()) {
    if (hasInstalledFfmpegStaticPackage(nodeModulesRoots)) {
      console.warn(
        `[deploy] ffmpeg-static installs a ${process.platform}-${process.arch} binary, but the serverless runtime architecture is not known to match it; ` +
          "set AGENT_NATIVE_SERVERLESS_FFMPEG_ARCH=x64 or arm64 to bundle a matching binary, otherwise server-side media transcription fallback will require FFMPEG_PATH or a system ffmpeg.",
      );
    }
    return;
  }

  const src = findInstalledFfmpegStaticPackage(nodeModulesRoots);
  if (!src) {
    if (hasInstalledFfmpegStaticPackage(nodeModulesRoots)) {
      console.warn(
        "[deploy] ffmpeg-static is installed without a downloaded ffmpeg binary; " +
          "server-side media transcription fallback will require FFMPEG_PATH or a system ffmpeg.",
      );
    }
    return;
  }

  copyDir(
    src,
    path.join(serverDir, "node_modules", FFMPEG_STATIC_PACKAGE_NAME),
  );
  console.log(
    "[deploy] Copied ffmpeg-static into the server bundle for media transcription fallback.",
  );
}

function exclusiveBrowserInstallerPackages(functionDir: string): Set<string> {
  const nodeModulesDir = path.join(functionDir, "node_modules");
  if (!fs.existsSync(path.join(nodeModulesDir, "@puppeteer/browsers")))
    return new Set();
  const functionRoot = fs.realpathSync(functionDir);
  const isWithinFunction = (directory: string): boolean => {
    const relative = path.relative(functionRoot, directory);
    return (
      relative === "" ||
      (relative !== ".." &&
        !relative.startsWith(`..${path.sep}`) &&
        !path.isAbsolute(relative))
    );
  };
  const packageSegments = (name: string): string[] | null => {
    const segments = name.split("/");
    if (
      !name ||
      name.includes("\\") ||
      segments.some(
        (segment) => !segment || segment === "." || segment === "..",
      ) ||
      segments.length > 2 ||
      (segments.length === 2 && !segments[0].startsWith("@")) ||
      (segments.length === 1 && segments[0].startsWith("@"))
    )
      return null;
    return segments;
  };
  const resolvePackageDirectory = (
    segments: string[],
    fromPackageDir?: string,
    resolvedPackageDir?: string,
  ): string | null => {
    if (resolvedPackageDir) {
      const resolved = fs.realpathSync(resolvedPackageDir);
      if (!isWithinFunction(resolved)) return null;
      return fs.statSync(resolved).isDirectory() ? resolved : null;
    }
    let current = fromPackageDir ?? functionRoot;
    if (!isWithinFunction(current)) return null;
    while (isWithinFunction(current)) {
      if (
        current === functionRoot ||
        path.basename(current) !== "node_modules"
      ) {
        const candidate = path.join(current, "node_modules", ...segments);
        if (fs.existsSync(candidate)) {
          const resolved = fs.realpathSync(candidate);
          // A nearer out-of-bound install must not fall through to another version.
          if (!isWithinFunction(resolved)) return null;
          if (fs.statSync(resolved).isDirectory()) return resolved;
          return null;
        }
      }
      if (current === functionRoot) break;
      const parent = path.dirname(current);
      if (parent === current) break;
      current = parent;
    }
    return null;
  };
  type PackageReference = {
    name: string;
    fromPackageDir: string;
    resolvedPackageDir?: string;
  };
  type PackageRequest = string | PackageReference;
  const candidateReferencesByFile = new Map<string, PackageReference[]>();
  const packageReferencesByDirectory = new Map<string, PackageReference[]>();
  const isEnoent = (error: unknown) =>
    error !== null &&
    typeof error === "object" &&
    "code" in error &&
    error.code === "ENOENT";
  const isMissingDanglingSymlink = (fileStats: fs.Stats, error: unknown) =>
    fileStats.isSymbolicLink() && isEnoent(error);
  const resolveScannablePath = (
    filePath: string,
  ): { path: string; stats: fs.Stats } | null => {
    const fileStats = fs.lstatSync(filePath);
    let resolvedPath: string;
    try {
      resolvedPath = fs.realpathSync(filePath);
    } catch (error) {
      if (isMissingDanglingSymlink(fileStats, error)) return null;
      throw error;
    }
    if (!isWithinFunction(resolvedPath)) return null;
    let stats: fs.Stats;
    try {
      stats = fs.statSync(filePath);
    } catch (error) {
      if (isMissingDanglingSymlink(fileStats, error)) return null;
      throw error;
    }
    return { path: resolvedPath, stats };
  };
  const collect = (
    roots: Iterable<PackageRequest>,
    scanPackageReferences?: (packageDir: string) => Iterable<PackageReference>,
  ): Set<string> => {
    const collected = new Set<string>();
    const visited = new Set<string>();
    const visit = (request: PackageRequest, parentPackageDir?: string) => {
      const name = typeof request === "string" ? request : request.name;
      const fromPackageDir =
        typeof request === "string" ? parentPackageDir : request.fromPackageDir;
      const segments = packageSegments(name);
      if (!segments) return;
      if (
        scanPackageReferences &&
        SERVERLESS_FUNCTION_PACKAGE_DENYLIST.has(name)
      )
        return;
      collected.add(name);
      const packageDir = resolvePackageDirectory(
        segments,
        fromPackageDir,
        typeof request === "string" ? undefined : request.resolvedPackageDir,
      );
      if (!packageDir) return;
      const manifest = readPackageManifest(packageDir);
      const version =
        typeof manifest?.version === "string" ? manifest.version : "";
      const identity = `${packageDir}\0${version}`;
      if (visited.has(identity)) return;
      visited.add(identity);
      if (scanPackageReferences) {
        for (const reference of scanPackageReferences(packageDir))
          visit(reference);
      }
      for (const field of [
        ...RUNTIME_PACKAGE_DEPENDENCY_FIELDS,
        "peerDependencies",
      ]) {
        const dependencies = manifest?.[field];
        if (
          !dependencies ||
          typeof dependencies !== "object" ||
          Array.isArray(dependencies)
        )
          continue;
        for (const dependency of Object.keys(dependencies))
          visit(dependency, packageDir);
      }
    };
    for (const root of roots) visit(root);
    return collected;
  };
  const candidates = collect([
    "puppeteer",
    "puppeteer-core",
    "chromium-bidi",
    "@puppeteer/browsers",
  ]);
  const findResolvedCandidate = (
    specifier: string,
    fromPackageDir: string,
  ): { name: string; resolvedPackageDir: string } | undefined => {
    if (
      !specifier.startsWith("./") &&
      !specifier.startsWith("../") &&
      !path.isAbsolute(specifier)
    )
      return;
    const target = path.resolve(fromPackageDir, specifier);
    if (!isWithinFunction(target)) return;
    let match:
      | { name: string; resolvedPackageDir: string; markerStart: number }
      | undefined;
    for (const name of candidates) {
      if (SERVERLESS_FUNCTION_PACKAGE_DENYLIST.has(name)) continue;
      const marker = `${path.sep}node_modules${path.sep}${name
        .split("/")
        .join(path.sep)}`;
      const markerStart = target.lastIndexOf(marker);
      const suffix = target[markerStart + marker.length];
      if (markerStart < 0 || (suffix !== undefined && suffix !== path.sep))
        continue;
      const candidateDir = target.slice(0, markerStart + marker.length);
      if (!fs.existsSync(candidateDir)) continue;
      const resolvedPackageDir = fs.realpathSync(candidateDir);
      if (
        !isWithinFunction(resolvedPackageDir) ||
        !fs.statSync(resolvedPackageDir).isDirectory()
      )
        continue;
      if (!match || markerStart > match.markerStart)
        match = { name, resolvedPackageDir, markerStart };
    }
    return (
      match && {
        name: match.name,
        resolvedPackageDir: match.resolvedPackageDir,
      }
    );
  };
  const isNonPackageSpecifier = (specifier: string) =>
    path.isAbsolute(specifier) ||
    specifier.startsWith(".") ||
    specifier.startsWith("#") ||
    /^[A-Za-z][A-Za-z\d+.-]*:/.test(specifier);
  const findResolvedPackage = (
    specifier: string,
    fromPackageDir: string,
  ): { name: string; resolvedPackageDir: string } | undefined => {
    const relativeCandidate = findResolvedCandidate(specifier, fromPackageDir);
    if (relativeCandidate) return relativeCandidate;
    if (isNonPackageSpecifier(specifier)) return;
    const specifierSegments = specifier.split("/");
    const name = specifierSegments[0]?.startsWith("@")
      ? specifierSegments.slice(0, 2).join("/")
      : specifierSegments[0];
    const segments = name && packageSegments(name);
    if (
      !name ||
      !segments ||
      isBuiltin(name) ||
      SERVERLESS_FUNCTION_PACKAGE_DENYLIST.has(name)
    )
      return;
    const resolvedPackageDir = resolvePackageDirectory(
      segments,
      fromPackageDir,
    );
    return resolvedPackageDir ? { name, resolvedPackageDir } : undefined;
  };
  const findPackageImportReferences = (
    packageDir: string,
    packageManifest = readPackageManifest(packageDir),
  ): PackageReference[] => {
    const imports = packageManifest?.imports;
    if (!imports || typeof imports !== "object" || Array.isArray(imports))
      return [];
    const targets: string[] = [];
    const collectTargets = (value: unknown) => {
      if (typeof value === "string") {
        targets.push(value);
      } else if (Array.isArray(value)) {
        for (const target of value) collectTargets(target);
      } else if (value && typeof value === "object") {
        for (const target of Object.values(value)) collectTargets(target);
      }
    };
    for (const target of Object.values(imports)) collectTargets(target);
    const references = new Map<string, PackageReference>();
    for (const target of targets) {
      const resolved = findResolvedPackage(target, packageDir);
      if (resolved) {
        const reference = { ...resolved, fromPackageDir: packageDir };
        references.set(
          `${reference.name}\0${reference.resolvedPackageDir}`,
          reference,
        );
        continue;
      }
      if (isNonPackageSpecifier(target)) continue;
      const targetSegments = target.split("/");
      const packageName = targetSegments[0]?.startsWith("@")
        ? targetSegments.slice(0, 2).join("/")
        : targetSegments[0];
      if (packageName?.includes("*")) {
        for (const name of candidates) {
          if (SERVERLESS_FUNCTION_PACKAGE_DENYLIST.has(name)) continue;
          const reference = { name, fromPackageDir: packageDir };
          references.set(`${name}\0`, reference);
        }
        continue;
      }
    }
    return [...references.values()];
  };
  const manifest = readPackageManifest(functionDir);
  // Nitro's manifest flattens transitive dependencies, so installer children
  // are not independent runtime roots merely because they appear there.
  const retained = new Set(
    PACKAGE_DEPENDENCY_FIELDS.flatMap((field) =>
      Object.keys((manifest?.[field] as Record<string, unknown>) ?? {}),
    ).filter(
      (name) =>
        !candidates.has(name) &&
        !SERVERLESS_FUNCTION_PACKAGE_DENYLIST.has(name),
    ),
  );
  const findCandidateReferences = (
    resolvedFilePath: string,
  ): PackageReference[] => {
    const cached = candidateReferencesByFile.get(resolvedFilePath);
    if (cached) return cached;
    const fromPackageDir = path.dirname(resolvedFilePath);
    const source = fs.readFileSync(resolvedFilePath, "utf8");
    const references = new Map<string, PackageReference>();
    const addReference = (reference: PackageReference) => {
      const identity = `${reference.name}\0${reference.fromPackageDir}\0${reference.resolvedPackageDir ?? ""}`;
      references.set(identity, reference);
    };
    const literalSpecifier =
      /\b(?:import|export)\s*(?:[^;'"`]*?\s*from\s*)?(['"`])([^'"`]+)\1|\b(?:import\s*\.\s*meta\s*\.\s*resolve|import|require(?:\s*\.\s*resolve)?)\s*\(\s*(['"`])([^'"`]+)\3/g;
    for (const match of source.matchAll(literalSpecifier)) {
      const specifier = match[2] ?? match[4];
      if (!specifier) continue;
      const resolved = findResolvedPackage(specifier, fromPackageDir);
      if (resolved) addReference({ ...resolved, fromPackageDir });
    }
    for (const name of candidates) {
      if (
        !SERVERLESS_FUNCTION_PACKAGE_DENYLIST.has(name) &&
        source.includes(name) &&
        (hasExternalSsrRuntimeReference(source, name) ||
          ["/", '"', "'", "`"].some((boundary) =>
            source.includes(`node_modules/${name}${boundary}`),
          ))
      )
        addReference({ name, fromPackageDir });
    }
    const found = [...references.values()];
    candidateReferencesByFile.set(resolvedFilePath, found);
    return found;
  };
  const collectTreeReferences = (roots: Iterable<string>) => {
    const references = new Map<string, PackageReference>();
    const visitedDirectories = new Set<string>();
    const visitedFiles = new Set<string>();
    const visit = (entryPath: string) => {
      const resolved = resolveScannablePath(entryPath);
      if (!resolved) return;
      if (resolved.stats.isDirectory()) {
        if (visitedDirectories.has(resolved.path)) return;
        visitedDirectories.add(resolved.path);
        for (const entry of fs.readdirSync(resolved.path, {
          withFileTypes: true,
        })) {
          if (
            entry.isDirectory() ||
            entry.isSymbolicLink() ||
            (entry.isFile() && /\.(?:[cm]?js)$/.test(entry.name))
          )
            visit(path.join(resolved.path, entry.name));
        }
        return;
      }
      if (
        !resolved.stats.isFile() ||
        !/\.(?:[cm]?js)$/.test(path.basename(entryPath)) ||
        visitedFiles.has(resolved.path)
      )
        return;
      visitedFiles.add(resolved.path);
      for (const reference of findCandidateReferences(resolved.path)) {
        const identity = `${reference.name}\0${reference.fromPackageDir}\0${reference.resolvedPackageDir ?? ""}`;
        references.set(identity, reference);
      }
    };
    for (const root of roots) visit(root);
    return [...references.values()];
  };
  const emittedRoots = fs
    .readdirSync(functionDir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.name !== "node_modules" &&
        (entry.isDirectory() ||
          entry.isSymbolicLink() ||
          (entry.isFile() && /\.(?:[cm]?js)$/.test(entry.name))),
    )
    .map((entry) => path.join(functionDir, entry.name));
  const emittedReferences = collectTreeReferences(emittedRoots);
  const needed = collect(
    [
      ...retained,
      ...emittedReferences,
      ...findPackageImportReferences(functionDir, manifest),
    ],
    (packageDir) => {
      const cached = packageReferencesByDirectory.get(packageDir);
      if (cached) return cached;
      const references = [
        ...collectTreeReferences([packageDir]),
        ...findPackageImportReferences(packageDir),
      ];
      packageReferencesByDirectory.set(packageDir, references);
      return references;
    },
  );
  return new Set([...candidates].filter((name) => !needed.has(name)));
}

export function sanitizeServerlessFunctionPackageManifest(
  functionDir: string | undefined,
): void {
  if (!functionDir || !fs.existsSync(functionDir)) return;

  const packageJsonPath = path.join(functionDir, "package.json");
  if (!fs.existsSync(packageJsonPath)) return;

  let packageJson: Record<string, unknown>;
  try {
    packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));
  } catch {
    return;
  }

  const deniedPackages = new Set([
    ...SERVERLESS_FUNCTION_PACKAGE_DENYLIST,
    ...exclusiveBrowserInstallerPackages(functionDir),
  ]);
  let removed = 0;
  for (const field of PACKAGE_DEPENDENCY_FIELDS) {
    const deps = packageJson[field];
    if (!deps || typeof deps !== "object" || Array.isArray(deps)) continue;
    const depRecord = deps as Record<string, unknown>;
    for (const packageName of deniedPackages) {
      if (Object.prototype.hasOwnProperty.call(depRecord, packageName)) {
        delete depRecord[packageName];
        removed++;
      }
    }
    if (Object.keys(depRecord).length === 0) {
      delete packageJson[field];
    }
  }

  const nodeModulesDir = path.join(functionDir, "node_modules");
  for (const packageName of deniedPackages) {
    const packageDir = path.join(nodeModulesDir, ...packageName.split("/"));
    if (fs.existsSync(packageDir)) {
      fs.rmSync(packageDir, { recursive: true, force: true });
      removed++;
    }
  }

  if (removed > 0) {
    fs.writeFileSync(
      packageJsonPath,
      `${JSON.stringify(packageJson, null, 2)}\n`,
    );
    console.log(
      `[deploy] Removed ${removed} desktop-only package reference(s) from ${path.relative(cwd, functionDir)}.`,
    );
  }
}

export function pruneServerlessFunctionDeadWeight(
  functionDir: string | undefined,
): number {
  if (!functionDir || !fs.existsSync(functionDir)) return 0;

  let removedBytes = 0;
  const removedNames: string[] = [];
  const nodeModulesDir = path.join(functionDir, "node_modules");
  const packageDirs: string[] = [];
  if (fs.existsSync(nodeModulesDir)) {
    packageDirs.push(nodeModulesDir);
    for (const entry of fs.readdirSync(nodeModulesDir, {
      withFileTypes: true,
    })) {
      if (entry.isDirectory() && entry.name.startsWith("@")) {
        packageDirs.push(path.join(nodeModulesDir, entry.name));
      }
    }
  }

  for (const packageDir of packageDirs) {
    const prebuilds = fs
      .readdirSync(packageDir, { withFileTypes: true })
      .filter(
        (entry) =>
          entry.isDirectory() &&
          SERVERLESS_PLATFORM_PACKAGE_NAME.test(entry.name),
      )
      .map((entry) => entry.name);
    const runnable = prebuilds.filter(isServerlessNativePlatformPackage);
    if (runnable.length === 0) continue;

    for (const name of prebuilds) {
      if (isServerlessNativePlatformPackage(name)) continue;
      const deadDir = path.join(packageDir, name);
      removedBytes += getDirSize(deadDir);
      removedNames.push(path.relative(functionDir, deadDir));
      fs.rmSync(deadDir, { recursive: true, force: true });
    }

    const survivors = runnable.filter((name) =>
      fs.existsSync(path.join(packageDir, name)),
    );
    if (survivors.length === 0) {
      throw new Error(
        `[deploy] Pruning dead-platform prebuilds from ${path.relative(
          cwd,
          packageDir,
        )} removed every runnable Linux prebuild (had: ${runnable.join(", ")}).`,
      );
    }
  }

  const dataDir = path.join(functionDir, "data");
  if (fs.existsSync(dataDir)) {
    removedBytes += getDirSize(dataDir);
    removedNames.push("data");
    fs.rmSync(dataDir, { recursive: true, force: true });
  }

  if (fs.existsSync(nodeModulesDir)) {
    let removedDeclarations = 0;
    for (const declaration of fs.globSync("**/*.d.ts", {
      cwd: nodeModulesDir,
    })) {
      const declarationPath = path.join(nodeModulesDir, declaration);
      try {
        removedBytes += fs.statSync(declarationPath).size;
        fs.rmSync(declarationPath);
        removedDeclarations += 1;
      } catch {
        // coercion-ok: a file already gone contributes nothing, and its bytes
        // were counted before the unlink, so the total stays honest.
      }
    }
    if (removedDeclarations > 0) {
      removedNames.push(`${removedDeclarations} .d.ts file(s)`);
    }
  }

  if (removedNames.length > 0) {
    console.log(
      `[deploy] Pruned ${removedNames.length} unrunnable path(s) (${(
        removedBytes /
        1024 /
        1024
      ).toFixed(
        1,
      )}MB) from ${path.relative(cwd, functionDir)}: ${removedNames.join(", ")}.`,
    );
  }
  return removedBytes;
}

export interface NitroBuildHooks {
  prepare: (nitro: any) => Promise<void>;
  copyPublicAssets: (nitro: any) => Promise<void>;
  nitroBuild: (nitro: any) => Promise<void>;
}

export interface NitroBuildPipelineOptions {
  nitro: any;
  hooks: NitroBuildHooks;
  clientDir: string;
  publicOutputDir: string | undefined;
  appBasePath: string;
  cwd: string;
  includeImmutableAssetRouteRules?: boolean;
}

const DRIZZLE_MIGRATIONS_SOURCE_DIR = path.join("server", "db", "migrations");
const PREBUILT_CLIENT_DIRECTORY_ENV = "AGENT_NATIVE_PREBUILT_CLIENT_DIR";

function listDrizzleMigrationFiles(sourceDir: string): string[] {
  if (!fs.existsSync(sourceDir)) return [];
  return fs
    .readdirSync(sourceDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".sql"))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
}

export function copyDrizzleMigrationAssets(
  projectCwd: string,
  serverDir: string,
): string[] {
  const sourceDir = path.join(projectCwd, DRIZZLE_MIGRATIONS_SOURCE_DIR);
  if (!fs.existsSync(sourceDir)) return [];
  const migrationFiles = listDrizzleMigrationFiles(sourceDir);

  const destinationDir = path.join(serverDir, "migrations");
  fs.rmSync(destinationDir, { recursive: true, force: true });
  fs.mkdirSync(destinationDir, { recursive: true });
  for (const file of migrationFiles) {
    fs.copyFileSync(
      path.join(sourceDir, file),
      path.join(destinationDir, file),
    );
  }
  fs.writeFileSync(path.join(destinationDir, ".gitkeep"), "");
  return migrationFiles;
}

/**
 * Run Nitro's lifecycle in the order required to ship a working React Router
 * framework-mode build.
 *
 * The critical ordering constraint is that the React Router client build must
 * be copied into `publicOutputDir` *before* `nitroBuild` runs. Nitro generates
 * the static-asset manifest baked into the server bundle by globbing
 * `publicDir` during the server build; files copied in after that point exist
 * on disk but are invisible to the runtime `serveStatic` handler. Every
 * /assets/* request then falls through to the SSR catch-all, which 404s
 * anything with a file extension.
 */
export async function runNitroBuildPipeline(
  opts: NitroBuildPipelineOptions,
): Promise<void> {
  const {
    nitro,
    hooks,
    clientDir,
    publicOutputDir,
    appBasePath,
    cwd,
    includeImmutableAssetRouteRules = true,
  } = opts;
  const trustedClientDirectory = path.resolve(cwd, clientDir);
  const resolvedClientDir = resolveNitroClientDirectory(cwd, clientDir);
  const hasClientBuild =
    fs.existsSync(resolvedClientDir) && Boolean(publicOutputDir);
  const usingPairedClientArtifact = Boolean(
    process.env[PREBUILT_CLIENT_DIRECTORY_ENV]?.trim(),
  );

  if (hasClientBuild && includeImmutableAssetRouteRules) {
    nitro.options.routeRules ??= {};
    addImmutableAssetRouteRulesForClientBuild(
      nitro.options.routeRules,
      resolvedClientDir,
      appBasePath,
    );
  }

  await hooks.prepare(nitro);
  await hooks.copyPublicAssets(nitro);

  if (hasClientBuild && publicOutputDir) {
    copyDir(resolvedClientDir, publicOutputDir);
    if (
      appBasePath &&
      !publicDirIsMountedAtBasePath(publicOutputDir, appBasePath)
    ) {
      copyDir(
        resolvedClientDir,
        path.join(publicOutputDir, appBasePath.slice(1)),
      );
    }
    console.log(
      `[deploy] Copied client assets to ${path.relative(cwd, publicOutputDir)}`,
    );
  }

  await hooks.nitroBuild(nitro);

  if (hasClientBuild && usingPairedClientArtifact) {
    patchReactRouterServerManifestInOutput(
      nitro.options.output.serverDir,
      trustedClientDirectory,
      resolvedClientDir,
    );
  }
}

function removeServerSourceMaps(serverDir: string): void {
  const sourceMaps = fs.globSync("**/*.map", { cwd: serverDir });
  for (const sourceMap of sourceMaps) {
    fs.rmSync(path.join(serverDir, sourceMap), { force: true });
  }
}

function resolveNitroClientDirectory(
  cwd: string,
  defaultClientDirectory: string,
): string {
  const configured = process.env[PREBUILT_CLIENT_DIRECTORY_ENV]?.trim();
  const clientDirectory = configured
    ? path.resolve(configured)
    : path.resolve(cwd, defaultClientDirectory);
  if (
    configured &&
    !fs.statSync(clientDirectory, { throwIfNoEntry: false })?.isDirectory()
  ) {
    throw new Error(
      `${PREBUILT_CLIENT_DIRECTORY_ENV} points to a missing client artifact: ${clientDirectory}`,
    );
  }
  if (configured) {
    console.log(
      `[deploy] Using paired prebuilt client artifact from ${clientDirectory}`,
    );
  }
  return clientDirectory;
}

export function publicDirIsMountedAtBasePath(
  publicOutputDir: string,
  appBasePath: string,
): boolean {
  const mountSuffix = path.sep + appBasePath.slice(1).split("/").join(path.sep);
  return path.resolve(publicOutputDir).endsWith(mountSuffix);
}

const BROWSER_ONLY_SERVER_LIBS = [
  "@excalidraw/excalidraw",
  "@excalidraw/mermaid-to-excalidraw",
  "mermaid",
];

export const CLOUDFLARE_MODULE_STUB_MODULES = [
  "@napi-rs/canvas",
  "@resvg/resvg-js",
  "@sentry/node",
  "@sparticuz/chromium-min",
  "chartjs-node-canvas",
  "chokidar",
  "fsevents",
  "node-pty",
  "playwright",
  "playwright-core",
] as const;

export function createCloudflareModuleStubPlugin() {
  const stubbed = new Set<string>(CLOUDFLARE_MODULE_STUB_MODULES);
  const stubIdPrefix = "\0agent-native-cloudflare-module-stub:";

  return {
    name: "agent-native-cloudflare-module-stub",
    resolveId(id: string) {
      const packageName = id.startsWith("@")
        ? id.split("/").slice(0, 2).join("/")
        : id.split("/")[0];
      if (!stubbed.has(packageName) || id !== packageName) return null;
      return `${stubIdPrefix}${packageName}`;
    },
    load(id: string) {
      if (!id.startsWith(stubIdPrefix)) return null;
      const packageName = id.slice(stubIdPrefix.length);
      return CLOUDFLARE_WORKER_STUB_MODULES[packageName] ?? null;
    },
  };
}

export const NITRO_SERVER_RUNTIME_BUNDLED_DEPS = ["yjs"] as const;

export function resolveNitroBundledYjsEntry(): string {
  const requireFromCore = createRequire(import.meta.url);
  const packageDir = path.dirname(requireFromCore.resolve("yjs/package.json"));
  const entry = path.join(packageDir, "dist", "yjs.mjs");
  if (!fs.existsSync(entry)) {
    throw new Error(`[build] Could not resolve the Yjs ESM entry at ${entry}`);
  }
  return entry;
}

export function nitroNoExternalsForPreset(
  targetPreset: string,
): true | readonly string[] {
  return targetPreset.startsWith("cloudflare") ||
    isAwsAmplifyPreset(targetPreset) ||
    targetPreset.startsWith("deno")
    ? true
    : targetPreset === "netlify" ||
        targetPreset === "vercel" ||
        isAwsLambdaPreset(targetPreset) ||
        targetPreset === "node" ||
        targetPreset === "node-server"
      ? []
      : NITRO_SERVER_RUNTIME_BUNDLED_DEPS;
}

export function createServerIconEsmPlugin(cwd: string) {
  const entries = new Map<string, string | null>();
  return {
    name: "agent-native-server-icon-esm",
    resolveId(id: string, importer?: string) {
      if (id !== "@tabler/icons-react") return null;
      const anchor =
        importer && path.isAbsolute(importer)
          ? importer
          : path.join(cwd, "package.json");
      const cached = entries.get(anchor);
      if (cached !== undefined) return cached;
      let entry: string | null = null;
      try {
        const packageJson = createRequire(anchor).resolve(`${id}/package.json`);
        const manifest = JSON.parse(fs.readFileSync(packageJson, "utf8"));
        if (typeof manifest.module === "string") {
          const packageDir = fs.realpathSync(path.dirname(packageJson));
          const candidate = fs.realpathSync(
            path.resolve(packageDir, manifest.module),
          );
          const relative = path.relative(packageDir, candidate);
          if (
            relative &&
            !relative.startsWith(`..${path.sep}`) &&
            relative !== ".." &&
            !path.isAbsolute(relative) &&
            fs.statSync(candidate).isFile()
          )
            entry = candidate;
        }
      } catch {
        // coercion-ok: leave absent packages or packages without an ESM entry to Nitro.
      }
      entries.set(anchor, entry);
      return entry;
    },
  };
}

function createBrowserOnlyServerStubPlugin() {
  const stubbed = new Set(BROWSER_ONLY_SERVER_LIBS);
  const STUB_ID = "\0agent-native-browser-only-server-stub";
  return {
    name: "agent-native-browser-only-server-stub",
    resolveId(id: string) {
      const pkg = id
        .split("/")
        .slice(0, id.startsWith("@") ? 2 : 1)
        .join("/");
      return stubbed.has(pkg) ? STUB_ID : null;
    },
    load(id: string) {
      if (id !== STUB_ID) return null;
      return (
        "const handler = { get(_t, p) {" +
        " if (p === Symbol.toPrimitive) return () => '';" +
        " if (p === 'then') return undefined;" +
        " if (p === '__esModule') return true;" +
        " return new Proxy(function () {}, handler); } };" +
        "const stub = new Proxy(function () {}, handler);" +
        "export default stub;"
      );
    },
  };
}

function createEnterpriseAuthAdapterStubPlugin(enabled: boolean) {
  if (enabled) return null;

  const stubbed = new Set(["@better-auth/sso", "@better-auth/scim"]);
  const stubIdPrefix = "\0agent-native-enterprise-auth-adapter-stub:";
  return {
    name: "agent-native-enterprise-auth-adapter-stub",
    resolveId(id: string) {
      const packageName = id
        .split("/")
        .slice(0, id.startsWith("@") ? 2 : 1)
        .join("/");
      return stubbed.has(packageName) ? `${stubIdPrefix}${packageName}` : null;
    },
    load(id: string) {
      if (!id.startsWith(stubIdPrefix)) return null;
      return "export default {};";
    },
  };
}

export function resolveNitroBuildReplacements(
  env: NodeJS.ProcessEnv = process.env,
  deploymentEnvironment?: string,
  projectCwd: string = cwd,
  firstRunOnboardingMode: AgentNativeFirstRunOnboardingMode | "" = "",
  harnessMode: string = "",
  requiredEnv: string = "",
  appConfig: object = {},
): Record<string, string> {
  const isEnabled = (value: string | undefined) =>
    ["1", "true", "yes", "on"].includes(value?.trim().toLowerCase() ?? "");
  const configuredDeploymentEnvironment =
    deploymentEnvironment?.trim() ||
    env.AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT?.trim();
  const buildId = resolveAgentNativeBuildId(env, "development");
  return {
    "process.env.AGENT_NATIVE_BUILD_ID": JSON.stringify(buildId),
    "process.env.AGENT_NATIVE_BUILD_GA_MEASUREMENT_ID": JSON.stringify(
      env.GA_MEASUREMENT_ID?.trim() || "",
    ),
    "process.env.AGENT_NATIVE_BUILD_ANALYTICS_PUBLIC_KEY": JSON.stringify(
      env.AGENT_NATIVE_ANALYTICS_PUBLIC_KEY?.trim() ||
        env.VITE_AGENT_NATIVE_ANALYTICS_PUBLIC_KEY?.trim() ||
        "",
    ),
    "process.env.AGENT_NATIVE_BUILD_ANALYTICS_ENDPOINT": JSON.stringify(
      env.AGENT_NATIVE_ANALYTICS_ENDPOINT?.trim() ||
        env.VITE_AGENT_NATIVE_ANALYTICS_ENDPOINT?.trim() ||
        "",
    ),
    "process.env.AGENT_NATIVE_BUILD_GTM_CONTAINER_ID": JSON.stringify(
      env.GTM_CONTAINER_ID?.trim() || "",
    ),
    "process.env.AGENT_NATIVE_RELEASE_MIGRATIONS": JSON.stringify(
      env.AGENT_NATIVE_RELEASE_MIGRATIONS?.trim() || "",
    ),
    "process.env.AGENT_NATIVE_BETA_SCHEMA_OWNER": JSON.stringify(
      env.AGENT_NATIVE_BETA_SCHEMA_OWNER?.trim() || "",
    ),
    "process.env.AGENT_NATIVE_BUILD_DEPLOY_CONTEXT": JSON.stringify(
      env.CONTEXT?.trim() || env.NETLIFY_CONTEXT?.trim() || "",
    ),
    [`process.env.${AGENT_NATIVE_BUILD_ENGINE_PACKAGES_ENV_VAR}`]:
      JSON.stringify(
        JSON.stringify(resolveDeclaredRuntimePackageNames(projectCwd)),
      ),
    "process.env.AGENT_NATIVE_BUILD_ENTERPRISE_AUTH": JSON.stringify(
      isEnabled(env.AUTH_SSO) || isEnabled(env.AUTH_SCIM) ? "true" : "false",
    ),
    [`process.env.${RECURRING_JOBS_BUILD_MARKER_ENV_VAR}`]: JSON.stringify(
      resolveRecurringJobsBuildMarker(env),
    ),
    ...(configuredDeploymentEnvironment
      ? {
          "process.env.AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT": JSON.stringify(
            configuredDeploymentEnvironment,
          ),
        }
      : {}),
    "process.env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX":
      JSON.stringify(
        env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX?.trim() || "",
      ),
    "process.env.AGENT_NATIVE_BUILD_FIRST_RUN_ONBOARDING": JSON.stringify(
      firstRunOnboardingMode,
    ),
    "process.env.AGENT_NATIVE_BUILD_HARNESS": JSON.stringify(harnessMode),
    "process.env.AGENT_NATIVE_BUILD_REQUIRED_ENV": JSON.stringify(requiredEnv),
    // The client bundle receives the app config as a define from the Vite config.
    // The server bundle has no such define, so a server-run action that checks the
    // app's capabilities (for example the theme-family allow list) saw an empty
    // config and its defaults. Carry the same resolved config into the server
    // bundle here; `injectedAgentNativeConfig()` reads it exactly as the browser
    // does. `typeof {…}` is "object", so the module's undefined guard still works.
    __AGENT_NATIVE_APP_CONFIG__: JSON.stringify(appConfig),
    // Bare Node/Docker has no platform marker for "this is the deployed
    // server", so the production bundle carries its own. Keep it here only:
    // the Vite config's replacements also apply to `pnpm dev`, which must
    // never look deployed (see db/server-runtime.ts).
    [`process.env.${PRODUCTION_SERVER_BUILD_MARKER_ENV_VAR}`]:
      JSON.stringify("true"),
  };
}

async function buildWithNitro() {
  console.log(`[deploy] Building for preset "${preset}" via Nitro...`);
  const appBasePath = normalizeConfiguredAppBasePath();

  generateActionRegistryForProject(cwd);

  const {
    createNitro,
    prepare,
    copyPublicAssets,
    build: nitroBuild,
  } = await import("nitro/builder");

  const rrServerBuild = path.join(cwd, "build", "server", "index.js");

  const { readAgentsBundleFromFs } = await import("../server/agents-bundle.js");
  const nitroMode =
    process.env.NODE_ENV === "development" ? "development" : "production";
  const agentNativeWorkspaceRoot = findAgentNativeWorkspaceRoot(cwd);
  const nitroEnvironment = {
    ...(agentNativeWorkspaceRoot && agentNativeWorkspaceRoot !== cwd
      ? loadEnv(nitroMode, agentNativeWorkspaceRoot, "")
      : {}),
    ...loadEnv(nitroMode, cwd, ""),
    ...process.env,
  };
  const enterpriseAuthAdaptersEnabled = [
    nitroEnvironment.AUTH_SSO,
    nitroEnvironment.AUTH_SCIM,
  ].some((value) =>
    ["1", "true", "yes", "on"].includes(value?.trim().toLowerCase() ?? ""),
  );
  const nitroAgentConfig = await loadResolvedAgentNativeConfig(
    cwd,
    createAgentNativeConfigContext("build", nitroMode),
    { environment: nitroEnvironment },
  );
  const buildConfigMarker = readAgentNativeBuildConfigMarker(cwd);
  const nitroWorkspaceCore = await getWorkspaceCoreExports(cwd);
  const nitroWorkspaceSource = nitroWorkspaceCore
    ? {
        skillsDir: nitroWorkspaceCore.skillsDir,
        agentsMdPath: nitroWorkspaceCore.agentsMdPath,
        rootDir: nitroWorkspaceCore.packageDir,
      }
    : null;
  const agentsBundleModuleSource = () => {
    const bundle = readAgentsBundleFromFs(cwd, nitroWorkspaceSource, {
      instructions: nitroAgentConfig.instructions,
    });
    return `// AUTO-GENERATED by @agent-native/core deploy build (Nitro virtual)
// Contains the inlined AGENTS.md + .agents/skills/ content from the template,
// merged with the workspace core's AGENTS.md + skills/ when present.
const bundle = ${JSON.stringify(bundle)};
export default bundle;
`;
  };

  const appDir = path.join(cwd, "app");
  const sharedDir = path.join(cwd, "shared");
  const pathAliases: Record<string, string> = {};
  if (fs.existsSync(appDir)) pathAliases["@"] = appDir;
  if (fs.existsSync(sharedDir)) pathAliases["@shared"] = sharedDir;
  const lazyActionRegistryPath = await buildLazyActionRegistry(
    cwd,
    pathAliases,
  );
  let lazyActionRegistrySwapped = false;

  const providedPluginsNitroPlugin = await writeProvidedPluginsNitroPlugin();
  const awsLambdaStreaming = isAwsLambdaStreamingBuild(
    preset,
    nitroEnvironment,
  );
  const nitroServerRolldownConfig = nitroServerRolldownConfigForPreset(preset);
  const nodeExternalPreset =
    preset === "netlify" ||
    preset === "vercel" ||
    isAwsLambdaPreset(preset) ||
    preset === "node" ||
    preset === "node-server";
  const optionalPeerExternals = nodeExternalPreset
    ? getMissingCoreOptionalPeers(cwd).map(packageExternalPattern)
    : [];
  const sentryServerSourceMapPlugins =
    await createSentryServerSourceMapUploadPlugins(nitroEnvironment);
  const nitroVirtual: Record<string, string | (() => string)> = {
    "virtual:agents-bundle": agentsBundleModuleSource,
  };
  if (awsLambdaStreaming) {
    const nitroAwsLambdaUtilsPath = resolveNitroRuntimePath(
      "dist/presets/aws-lambda/runtime/_utils.mjs",
    );
    const nitroAppPath = resolveNitroRuntimePath("dist/runtime/app.mjs");
    nitroVirtual[AWS_LAMBDA_UTILS_ENTRY] = () =>
      `export { awsRequest, awsResponseHeaders } from ${JSON.stringify(nitroAwsLambdaUtilsPath)};`;
    nitroVirtual[AWS_LAMBDA_APP_ENTRY] = () =>
      `export { useNitroApp } from ${JSON.stringify(nitroAppPath)};`;
    nitroVirtual[AWS_LAMBDA_STREAMING_ENTRY] = () =>
      generateAwsLambdaStreamingRuntimeEntry(
        AWS_LAMBDA_UTILS_ENTRY,
        AWS_LAMBDA_APP_ENTRY,
      );
  }

  const nitro = await createNitro({
    rootDir: cwd,
    dev: false,
    preset,
    ...(isAwsAmplifyPreset(preset)
      ? { awsAmplify: { runtime: "nodejs24.x" } }
      : {}),
    ...(isAwsLambdaPreset(preset) ? { awsLambda: { streaming: false } } : {}),
    baseURL: appBasePath || "/",
    minify: true,
    ...(sentryServerSourceMapPlugins.length > 0
      ? {
          sourcemap: "hidden",
          // Nitro strips sourcesContent by default; the maps never ship, so
          // keep it for Sentry to show source context.
          experimental: { sourcemapMinify: false },
        }
      : {}),
    serverDir: "./server",
    ignore: NITRO_RUNTIME_IGNORE_PATTERNS,
    alias: {
      ...pathAliases,
      ...(fs.existsSync(rrServerBuild)
        ? { "virtual:react-router/server-build": rrServerBuild }
        : {}),
    },
    virtual: nitroVirtual,
    replace: resolveNitroBuildReplacements(
      nitroEnvironment,
      nitroAgentConfig.deployment?.environment,
      cwd,
      buildConfigMarker?.firstRunOnboarding ??
        resolveFirstRunOnboardingBuildReplacement(
          nitroAgentConfig,
          nitroEnvironment,
        ),
      buildConfigMarker?.harness ??
        resolveHarnessBuildReplacement(nitroAgentConfig),
      buildConfigMarker?.requiredEnv ??
        resolveRequiredEnvBuildReplacement(nitroAgentConfig),
      nitroAgentConfig,
    ),
    rolldownConfig: nitroServerRolldownConfig,
    rollupConfig: {
      ...(nodeExternalPreset
        ? { external: ["yjs", ...optionalPeerExternals] }
        : {}),
      plugins: [
        ...(lazyActionRegistryPath
          ? [
              lazyActionRegistryPlugin(cwd, lazyActionRegistryPath, () => {
                lazyActionRegistrySwapped = true;
              }),
            ]
          : []),
        ...(preset.startsWith("cloudflare")
          ? [createCloudflareModuleStubPlugin()]
          : []),
        // Node's main-first resolution otherwise evaluates the entire CommonJS
        // icon catalog. Preserve the installed package/version, but use its
        // declared ESM entry so unused server icons can be eliminated.
        createServerIconEsmPlugin(cwd),
        createBrowserOnlyServerStubPlugin(),
        boundedTaskSourcePlugin(),
        ...sentryServerSourceMapPlugins,
        ...(enterpriseAuthAdaptersEnabled
          ? []
          : [createEnterpriseAuthAdapterStubPlugin(false)]),
        ...(isAwsAmplifyPreset(preset)
          ? [
              {
                name: "agent-native-amplify-yjs-resolver",
                resolveId(id: string) {
                  return id === "yjs" ? resolveNitroBundledYjsEntry() : null;
                },
              },
            ]
          : []),
      ],
    },
    ...(providedPluginsNitroPlugin
      ? { plugins: [providedPluginsNitroPlugin] }
      : {}),
    routeRules: mcpEmbedStaticAssetRouteRules(appBasePath),
    noExternals: nitroNoExternalsForPreset(preset),
  } as any);

  if (awsLambdaStreaming) {
    nitro.options.entry = AWS_LAMBDA_STREAMING_ENTRY;
  }

  await runNitroBuildPipeline({
    nitro,
    hooks: { prepare, copyPublicAssets, nitroBuild },
    clientDir: path.join(cwd, "build", "client"),
    publicOutputDir: nitro.options.output.publicDir,
    appBasePath,
    cwd,
    includeImmutableAssetRouteRules: !isCloudflareModulePreset(preset),
  });
  assertLazyActionRegistryUsed(
    lazyActionRegistryPath,
    lazyActionRegistrySwapped,
  );

  const drizzleMigrationFiles = copyDrizzleMigrationAssets(
    cwd,
    nitro.options.output.serverDir,
  );
  if (drizzleMigrationFiles.length > 0) {
    console.log(
      `[deploy] Copied ${drizzleMigrationFiles.length} Drizzle migration file(s) into the server bundle.`,
    );
  }

  if (isCloudflareModulePreset(preset)) {
    configureCloudflareModuleWorkerOutput(nitro.options.output.serverDir);
  }

  if (preset === "vercel") {
    addVercelSweepCron(nitro.options.output.dir);
  }

  copyPresetRuntimePackages(preset, nitro.options.output.serverDir);

  if (preset === "vercel") {
    prepareVercelFunctionOutputs(nitro.options.output.dir, cwd);
  } else if (shouldBundleYjsRuntimeForPreset(preset)) {
    bundleYjsRuntimeForServerlessOutput(nitro.options.output.serverDir, cwd);
  }

  if (isCloudflareModulePreset(preset)) {
    bundleYjsRuntimeForServerlessOutput(nitro.options.output.serverDir, cwd);
  }

  if (sentryServerSourceMapPlugins.length > 0) {
    removeServerSourceMaps(nitro.options.output.serverDir);
    console.log(
      "[deploy] Ensured Nitro server output is free of source maps before function packaging.",
    );
  }

  if (preset === "netlify") {
    if (isDurableBackgroundEmitRequired()) {
      emitSingleTemplateNetlifyBackgroundFunction(cwd);
    }

    emitSingleTemplateNetlifyRecurringJobsFunction(cwd);

    emitSingleTemplateNetlifyKeepWarmFunction(cwd);

    if (isIntegrationDurableDispatchDeployEnabled()) {
      try {
        emitSingleTemplateNetlifyIntegrationRecoveryFunction(cwd);
      } catch (err) {
        console.warn(
          "[build] Failed to emit integration recovery Netlify function (non-fatal):",
          err instanceof Error ? err.message : err,
        );
      }
    }

    writeSingleTemplateNetlifyRedirects(cwd);
    if (
      shouldPreserveNetlifyStaticRootShell(
        cwd,
        nitro.options.output.publicDir,
        nitroEnvironment,
      )
    ) {
      console.log(
        "[deploy] Preserved static Netlify root shell; public app root is prerendered.",
      );
    } else {
      removeNetlifyStaticRootShell(nitro.options.output.publicDir);
    }
    writeNetlifyStaticHeaders(path.join(cwd, "dist"));
    runAppServerlessFunctionPruning(cwd);
    assertSingleTemplateNetlifyBuildOutput(cwd);
  }

  if (isAwsAmplifyPreset(preset)) {
    configureAwsAmplifyRuntimeOutput(
      nitro.options.output.serverDir,
      cwd,
      nitroEnvironment,
    );
  }

  if (isAwsLambdaPreset(preset)) {
    configureAwsLambdaRuntimeOutput(
      nitro.options.output.serverDir,
      cwd,
      nitroEnvironment,
    );
  }

  if (preset.startsWith("cloudflare") || preset.startsWith("deno")) {
    const { execFileSync } = await import("child_process");
    const { createRequire } = await import("module");
    const esbuild = resolveEsbuildCommand();

    const outputDir =
      nitro.options.output.serverDir || path.join(cwd, "dist", "_worker.js");
    const bareImports = new Set<string>();
    function scanForBareImports(dir: string) {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          scanForBareImports(p);
          continue;
        }
        if (!entry.name.endsWith(".mjs") && !entry.name.endsWith(".js"))
          continue;
        const code = fs.readFileSync(p, "utf-8");
        const matches = code.matchAll(/from\s*["']([a-z@][a-z0-9._\-/]*)["']/g);
        for (const m of matches) {
          const mod = m[1];
          if (mod.startsWith("node:")) continue;
          const builtins = new Set([
            "fs",
            "path",
            "os",
            "crypto",
            "http",
            "https",
            "stream",
            "url",
            "util",
            "events",
            "buffer",
            "console",
            "net",
            "tls",
            "assert",
            "timers",
            "child_process",
            "module",
            "process",
            "worker_threads",
            "querystring",
            "zlib",
            "vm",
            "string_decoder",
            "diagnostics_channel",
            "async_hooks",
            "perf_hooks",
            "inspector",
          ]);
          if (builtins.has(mod)) continue;
          bareImports.add(mod);
        }
      }
    }
    scanForBareImports(outputDir);

    if (bareImports.size > 0) {
      const libsDir = path.join(outputDir, "_libs");
      fs.mkdirSync(libsDir, { recursive: true });
      function rewriteExternalImports(mod: string, outFile: string) {
        function rewriteImports(dir: string) {
          if (!fs.existsSync(dir)) return;
          for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const p = path.join(dir, entry.name);
            if (entry.isDirectory()) {
              rewriteImports(p);
              continue;
            }
            if (!entry.name.endsWith(".mjs") && !entry.name.endsWith(".js"))
              continue;
            const code = fs.readFileSync(p, "utf8");
            const relPath = path
              .relative(path.dirname(p), outFile)
              .replace(/\\/g, "/");
            const importPath = relPath.startsWith(".")
              ? relPath
              : "./" + relPath;
            const rewritten = rewriteModuleImportSpecifier(
              code,
              mod,
              importPath,
            );
            if (rewritten !== code) fs.writeFileSync(p, rewritten);
          }
        }
        rewriteImports(outputDir);
      }
      for (const mod of bareImports) {
        const outFile = path.join(libsDir, `${mod.replace(/[/@]/g, "_")}.mjs`);
        if (fs.existsSync(outFile)) {
          console.log(`[deploy] Retaining Nitro external: ${mod}`);
          rewriteExternalImports(mod, outFile);
          continue;
        }
        try {
          let resolvedMod = mod;
          const _require = createRequire(cwd + "/");
          try {
            const resolved = _require.resolve(mod);
            resolvedMod = resolved;
          } catch {
            try {
              const wsRequire = createRequire(
                path.resolve(cwd, "../../package.json"),
              );
              resolvedMod = wsRequire.resolve(mod);
            } catch {
              // Will fail at esbuild
            }
          }
          const neededExports = new Set<string>();
          function findNeededExports(dir: string) {
            if (!fs.existsSync(dir)) return;
            for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
              const p = path.join(dir, entry.name);
              if (entry.isDirectory()) {
                findNeededExports(p);
                continue;
              }
              if (!entry.name.endsWith(".mjs") && !entry.name.endsWith(".js"))
                continue;
              const code = fs.readFileSync(p, "utf-8");
              for (const name of collectNamedImportsFrom(code, mod)) {
                neededExports.add(name);
              }
            }
          }
          findNeededExports(outputDir);

          const entryCode = cloudflareExternalBundleEntry(
            resolvedMod,
            neededExports,
          );

          execFileSync(
            esbuild.executable,
            [
              ...esbuild.args,
              "--bundle",
              `--outfile=${outFile}`,
              "--format=esm",
              "--platform=neutral",
              "--target=es2022",
              "--external:node:*",
            ],
            {
              input: entryCode,
              cwd,
              stdio: ["pipe", "pipe", "pipe"],
            },
          );
          function rewriteImports(dir: string) {
            if (!fs.existsSync(dir)) return;
            for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
              const p = path.join(dir, entry.name);
              if (entry.isDirectory()) {
                rewriteImports(p);
                continue;
              }
              if (!entry.name.endsWith(".mjs") && !entry.name.endsWith(".js"))
                continue;
              const code = fs.readFileSync(p, "utf-8");
              const relPath = path
                .relative(path.dirname(p), outFile)
                .replace(/\\/g, "/");
              const importPath = relPath.startsWith(".")
                ? relPath
                : "./" + relPath;
              const rewritten = rewriteModuleImportSpecifier(
                code,
                mod,
                importPath,
              );
              if (rewritten !== code) fs.writeFileSync(p, rewritten);
            }
          }
          rewriteImports(outputDir);
          console.log(`[deploy] Bundled external: ${mod}`);
        } catch {
          console.warn(
            `[deploy] Could not bundle: ${mod} (may not be needed at runtime)`,
          );
        }
      }
    }
  }

  if (preset.startsWith("cloudflare")) {
    const serverDir2 = nitro.options.output.serverDir;

    if (serverDir2) patchCloudflareModuleServerOutput(serverDir2);
    const libsDir2 = path.join(
      serverDir2 || path.join(cwd, "dist", "_worker.js"),
      "_libs",
    );
    if (fs.existsSync(libsDir2)) {
      const NATIVE_STUBS = ["node-pty", "cron-parser"];
      for (const mod of NATIVE_STUBS) {
        const libFiles = fs
          .readdirSync(libsDir2)
          .filter((f) => f.endsWith(".mjs"));
        const referencingFiles: string[] = [];
        for (const f of libFiles) {
          const filePath = path.join(libsDir2, f);
          const content = fs.readFileSync(filePath, "utf-8");
          if (content.includes(`"${mod}"`) || content.includes(`'${mod}'`)) {
            referencingFiles.push(filePath);
          }
        }
        if (referencingFiles.length === 0) continue;

        const stubName = mod.replace(/[/@]/g, "__") + ".mjs";
        const stubPath = path.join(libsDir2, stubName);
        if (!fs.existsSync(stubPath)) {
          fs.writeFileSync(
            stubPath,
            `export default {}; export const watch = () => ({ close() {} });\n`,
          );
          console.log(`[deploy] Created stub for _libs/${stubName}`);
        }

        const escaped = mod.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const importRe = new RegExp(`(from\\s*["'])${escaped}(["'])`, "g");
        for (const filePath of referencingFiles) {
          let code = fs.readFileSync(filePath, "utf-8");
          if (importRe.test(code)) {
            code = code.replace(importRe, `$1./${stubName}$2`);
            fs.writeFileSync(filePath, code);
            console.log(
              `[deploy] Rewrote ${mod} imports in _libs/${path.basename(filePath)}`,
            );
          }
        }
        const chunksDir2 = path.join(
          serverDir2 || path.join(cwd, "dist", "_worker.js"),
          "_chunks",
        );
        if (fs.existsSync(chunksDir2)) {
          for (const f of fs
            .readdirSync(chunksDir2)
            .filter((f) => f.endsWith(".mjs") || f.endsWith(".js"))) {
            const filePath = path.join(chunksDir2, f);
            let code = fs.readFileSync(filePath, "utf-8");
            if (importRe.test(code)) {
              code = code.replace(importRe, `$1../_libs/${stubName}$2`);
              fs.writeFileSync(filePath, code);
              console.log(`[deploy] Rewrote ${mod} imports in _chunks/${f}`);
            }
          }
        }
      }
    }

    console.log(
      "[deploy] Patched bare Node imports, timer calls, and route finder for CF Workers",
    );
  }

  await nitro.close();
  console.log(`[deploy] Nitro build complete for preset "${preset}".`);
}

export function assertCloudflarePagesPresetRemoved(targetPreset: string): void {
  if (
    targetPreset === "cloudflare_pages" ||
    targetPreset === "cloudflare-pages"
  ) {
    console.error(
      `[deploy] Unsupported preset "${targetPreset}". Cloudflare Pages was removed. Use cloudflare_module for Cloudflare Workers.`,
    );
    process.exit(1);
  }
}

async function main() {
  console.log(`[deploy] Building for ${preset}...`);
  assertCloudflarePagesPresetRemoved(preset);
  await resolveDeployFrameworkRoutePrefix();

  switch (preset) {
    case "cloudflare_module":
    case "cloudflare-module":
      await buildWithNitro();
      break;
    default:
      await buildWithNitro();
      break;
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
) {
  await main();
}
