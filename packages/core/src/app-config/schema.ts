import { z } from "zod";

import { appCapabilityManifestSchema } from "../manifest/index.js";
import { a2aConfig } from "./a2a.js";
import { accessConfig } from "./access.js";
import { agentConfig } from "./agent.js";
import { analyticsConfig } from "./analytics.js";
import { appConfig } from "./app.js";
import { authConfig } from "./auth.js";
import { cacheConfig } from "./cache.js";
import { clipsConfig } from "./clips.js";
import { databaseConfig } from "./database.js";
import { decisionsConfig } from "./decisions.js";
import { deployCacheConfig } from "./deploy-cache.js";
import { dispatchConfig } from "./dispatch.js";
import { experienceProfilesConfig } from "./experience-profiles.js";
import { extensionsConfig } from "./extensions.js";
import { googleOAuthRecoveryConfig } from "./google-oauth-recovery.js";
import { hostedStorageConfig } from "./hosted-storage.js";
import { integrationsConfig } from "./integrations.js";
import { launchDarklyConfig } from "./launchdarkly.js";
import { mcpConfig } from "./mcp.js";
import { migrationConfig } from "./migration.js";
import { nativeCapabilities } from "./native-capabilities.js";
import { notificationsConfig } from "./notifications.js";
import { observabilityConfig } from "./observability.js";
import { onboardingConfig } from "./onboarding.js";
import { openAiAppsConfig } from "./openai-apps.js";
import { pluginsConfig } from "./plugins.js";
import { privateBlobConfig } from "./private-blob.js";
import { providerPauseConfig } from "./provider-pause.js";
import { runtimeConfig } from "./runtime.js";
import type {
  AppConfigSectionInputs,
  AppConfigSectionOutputs,
} from "./sections.js";
import { stagedUploadsConfig } from "./staged-uploads.js";
import { testIdentityConfig } from "./test-identity.js";
import { workspaceConfig } from "./workspace.js";

export const nativeCapabilitySchema = z.enum(nativeCapabilities);

const nativeId = z.string().min(1);
const nativeRoute = z.string().startsWith("/");
export const nativeManifestSchema = z.strictObject({
  uses: z.array(nativeCapabilitySchema),
  menubar: z
    .strictObject({
      id: nativeId,
      icon: nativeId,
      popover: nativeRoute,
      size: z.tuple([z.number().positive(), z.number().positive()]),
    })
    .optional(),
  hotkeys: z
    .array(
      z.strictObject({ id: nativeId, default: nativeId, action: nativeId }),
    )
    .optional(),
  surfaces: z
    .array(
      z.strictObject({
        id: nativeId,
        route: nativeRoute,
        kind: z.enum(["overlay", "window"]),
        excludeFromCapture: z.boolean().optional(),
        clickThrough: z.boolean().optional(),
      }),
    )
    .optional(),
  background: z
    .strictObject({
      keepAlive: z.boolean().optional(),
      launchAtLogin: z.union([z.boolean(), z.literal("ask")]).optional(),
    })
    .optional(),
  extensions: z
    .array(z.strictObject({ id: nativeId, version: nativeId }))
    .optional(),
});
export type NativeManifest = z.infer<typeof nativeManifestSchema>;

export const appConfigSchema = z.object({
  manifest: appCapabilityManifestSchema.optional(),
  a2a: a2aConfig.prefault({}),
  access: accessConfig.prefault({}),
  agent: agentConfig.prefault({}),
  analytics: analyticsConfig.prefault({}),
  app: appConfig.prefault({}),
  auth: authConfig.prefault({}),
  cache: cacheConfig.prefault({}),
  clips: clipsConfig.prefault({}),
  database: databaseConfig.prefault({}),
  decisions: decisionsConfig.prefault({}),
  deployCache: deployCacheConfig.prefault({}),
  dispatch: dispatchConfig.prefault({}),
  experienceProfiles: experienceProfilesConfig.prefault({}),
  extensions: extensionsConfig.prefault({}),
  googleOAuthRecovery: googleOAuthRecoveryConfig.prefault({}),
  hostedStorage: hostedStorageConfig.prefault({}),
  integrations: integrationsConfig.prefault({}),
  launchDarkly: launchDarklyConfig.prefault({}),
  mcp: mcpConfig.prefault({}),
  migration: migrationConfig.prefault({}),
  native: nativeManifestSchema.optional(),
  notifications: notificationsConfig.prefault({}),
  observability: observabilityConfig.prefault({}),
  onboarding: onboardingConfig.prefault({}),
  openAiApps: openAiAppsConfig.prefault({}),
  plugins: pluginsConfig.prefault({}),
  privateBlob: privateBlobConfig.prefault({}),
  providerPause: providerPauseConfig.prefault({}),
  runtime: runtimeConfig.prefault({}),
  stagedUploads: stagedUploadsConfig.prefault({}),
  testIdentity: testIdentityConfig.prefault({}),
  workspace: workspaceConfig.prefault({}),
});

export type FrameworkAppConfigInput = z.input<typeof appConfigSchema>;

export type FrameworkAppConfig = z.output<typeof appConfigSchema>;

export type AppConfigInput = FrameworkAppConfigInput & AppConfigSectionInputs;

export type AppConfig = FrameworkAppConfig & AppConfigSectionOutputs;
