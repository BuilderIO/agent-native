import nodePath from "node:path";

import {
  isActionReadOnly,
  isDefinedAction,
  type DefinedAction,
} from "@agent-native/actions/contract";

import "../authorization/check-action.js";
import {
  defineAction,
  isActionDefinitionError,
  namedActionDefinitionError,
} from "../action.js";
import type { ActionEntry } from "../agent/production-agent.js";
import type { ActionTool } from "../agent/types.js";
import { CORE_ACTION_GROUPS } from "../framework-tools.js";
import { frameworkMcpTool } from "../mcp/framework-tools.js";
import { normalizeShellArgs, serializeCliArgs } from "../scripts/parse-args.js";
import { captureCliOutput } from "./cli-capture.js";
import { preserveActionFlags } from "./filesystem-action-entry.js";

let _fs: typeof import("fs") | undefined;
async function getFs(): Promise<typeof import("fs")> {
  if (!_fs) {
    _fs = await import("node:fs");
  }
  return _fs;
}
import { fileURLToPath } from "node:url";

import { scanActionDir } from "./action-files.js";
import {
  createLazyActionEntry,
  isLazyActionModule,
  preloadedLazyActionModule,
  serializeLazyActionManifest,
} from "./lazy-actions.js";
import { importRuntimeSourceModule } from "./runtime-source-module.js";

const SKIP_FILES = new Set([
  "helpers",
  "run",
  "db-connect",
  "db-status",
  "registry",
  "migrate-production",
]);

// Dev agent chat imports each of these files to read its tool definition, which
// executes the module. `scripts/` holds CLI scripts with top-level side effects
// (one closed the shared database at boot), so only `actions/` is listed.
export async function listDevActionFiles(cwd: string): Promise<string[]> {
  const fs = await getFs();
  const actionsDir = nodePath.join(cwd, "actions");
  if (!fs.existsSync(actionsDir)) return [];
  return scanActionDir(actionsDir, SKIP_FILES).map((f) =>
    nodePath.join(actionsDir, f.relPath),
  );
}

const PACKAGE_ACTION_REGISTRY_KEY = Symbol.for(
  "@agent-native/core.package-action-registry",
);

function getPackageActionRegistry(): Record<string, ActionEntry> {
  const sharedGlobal = globalThis as typeof globalThis & {
    [key: symbol]: unknown;
  };
  const existing = sharedGlobal[PACKAGE_ACTION_REGISTRY_KEY];
  if (existing && typeof existing === "object") {
    return existing as Record<string, ActionEntry>;
  }

  const registry: Record<string, ActionEntry> = {};
  sharedGlobal[PACKAGE_ACTION_REGISTRY_KEY] = registry;
  return registry;
}

export function registerPackageActions(
  actions: Record<string, ActionEntry>,
): void {
  const packageActionRegistry = getPackageActionRegistry();
  for (const [name, entry] of Object.entries(actions)) {
    if (packageActionRegistry[name]) continue;
    packageActionRegistry[name] = entry;
  }
}

export function mergePackageActions(
  registry: Record<string, ActionEntry>,
): void {
  for (const [name, entry] of Object.entries(getPackageActionRegistry())) {
    if (registry[name]) continue;
    registry[name] = entry;
  }
}

function adaptPortableAction(def: DefinedAction, name: string): ActionEntry {
  const httpConfig =
    def.http === false
      ? false
      : def.http
        ? {
            ...(def.http.method && def.http.method !== "PATCH"
              ? { method: def.http.method }
              : {}),
            ...(def.http.path !== undefined ? { path: def.http.path } : {}),
          }
        : undefined;
  const authorizeFn = def.authorize;
  const needsApproval = def.needsApproval;
  const mcpAnnotations =
    def.destructive !== undefined
      ? {
          readOnlyHint: isActionReadOnly(def),
          destructiveHint: Boolean(def.destructive),
          openWorldHint: false,
          ...(def.retrySafe !== undefined
            ? { idempotentHint: def.retrySafe }
            : {}),
        }
      : undefined;

  // guard:allow-no-output-schema — adapts user-authored portable actions and forwards def.outputSchema when declared
  const coreDef = defineAction({
    description: def.description,
    ...(def.title !== undefined ? { title: def.title } : {}),
    ...(def.schema !== undefined ? { schema: def.schema } : {}),
    ...(def.outputSchema !== undefined
      ? { outputSchema: def.outputSchema }
      : {}),
    ...(httpConfig !== undefined ? { http: httpConfig } : {}),
    ...(def.readOnly !== undefined ? { readOnly: def.readOnly } : {}),
    ...(def.retrySafe !== undefined ? { retrySafe: def.retrySafe } : {}),
    ...(def.mcpTool !== undefined ? { mcpTool: def.mcpTool } : {}),
    ...(def.agentTool !== undefined ? { agentTool: def.agentTool } : {}),
    ...(def.mcpOutputSchema !== undefined
      ? { mcpOutputSchema: def.mcpOutputSchema }
      : {}),
    ...(mcpAnnotations !== undefined ? { mcpAnnotations } : {}),
    ...(authorizeFn
      ? {
          authorize: (args: unknown, ctx?: unknown) =>
            authorizeFn(args as never, ctx as never),
        }
      : {}),
    ...(needsApproval !== undefined
      ? {
          needsApproval:
            typeof needsApproval === "function"
              ? (args: unknown, ctx?: unknown) =>
                  needsApproval(args as never, ctx as never)
              : needsApproval,
        }
      : {}),
    run: (args: unknown, ctx?: unknown) => def.run(args as never, ctx as never),
  } as Parameters<typeof defineAction>[0]);

  if (def.toolSchema && !def.schema && def.toolSchema["type"] === "object") {
    coreDef.tool.parameters = def.toolSchema as unknown as NonNullable<
      ActionTool["parameters"]
    >;
  }

  return {
    tool: coreDef.tool,
    run: coreDef.run,
    ...(coreDef.http !== undefined ? { http: coreDef.http } : {}),
    ...preserveActionFlags(coreDef as unknown as Record<string, unknown>, name),
  };
}

function wrapDefaultExport(
  name: string,
  defaultFn: (args: string[]) => Promise<void>,
): ActionEntry {
  const tool: ActionTool = {
    description: `Run the "${name}" action. Pass arguments as key-value pairs.`,
    parameters: {
      type: "object",
      properties: {
        args: {
          type: "string",
          description:
            "Space-separated CLI arguments (e.g. '--id abc --title Hello')",
        },
      },
    },
  };

  return {
    tool,
    run: async (args: Record<string, string>): Promise<string> => {
      const cliArgs =
        args.args && Object.keys(args).length === 1
          ? normalizeShellArgs(args.args)
          : serializeCliArgs(args);
      return captureCliOutput(() => defaultFn(cliArgs));
    },
  };
}

async function resolveActionsDir(from: string): Promise<string> {
  const fs = await getFs();
  const exists = (p: string) => {
    try {
      return fs.existsSync(p);
    } catch {
      return false;
    }
  };
  if (!from) {
    const cwdActions = nodePath.join(process.cwd(), "actions");
    if (exists(cwdActions)) return cwdActions;
    return nodePath.join(process.cwd(), "scripts");
  }
  if (from.startsWith("file://") || from.startsWith("file:///")) {
    const callerPath = fileURLToPath(from);
    const callerDir = nodePath.dirname(callerPath);
    const actionsResolved = nodePath.resolve(callerDir, "../../actions");
    if (exists(actionsResolved)) return actionsResolved;
    const scriptsResolved = nodePath.resolve(callerDir, "../../scripts");
    if (exists(scriptsResolved)) return scriptsResolved;
    const cwdActions = nodePath.join(process.cwd(), "actions");
    if (exists(cwdActions)) return cwdActions;
    return nodePath.join(process.cwd(), "scripts");
  }
  if (from === "auto") {
    const cwdActions = nodePath.join(process.cwd(), "actions");
    if (exists(cwdActions)) return cwdActions;
    return nodePath.join(process.cwd(), "scripts");
  }
  return nodePath.resolve(from);
}

async function loadActionsIntoRegistry(
  actionsDir: string,
  registry: Record<string, ActionEntry>,
  skipExisting: boolean,
): Promise<void> {
  let actionFiles: { relPath: string; name: string }[];
  const fs = await getFs();
  if (!fs.existsSync(actionsDir)) return;
  actionFiles = scanActionDir(actionsDir, SKIP_FILES);

  for (const { relPath: file, name } of actionFiles) {
    if (skipExisting && registry[name]) continue;

    const filePath = nodePath.join(actionsDir, file);
    try {
      const mod = await importRuntimeSourceModule(filePath);

      if (mod.tool && typeof mod.run === "function") {
        registry[name] = {
          tool: mod.tool,
          run: mod.run,
          ...(mod.http !== undefined ? { http: mod.http } : {}),
          ...preserveActionFlags(mod, name),
        };
      } else if (
        mod.default &&
        typeof mod.default === "object" &&
        mod.default.tool &&
        typeof mod.default.run === "function"
      ) {
        registry[name] = {
          tool: mod.default.tool,
          run: mod.default.run,
          ...(mod.default.http !== undefined ? { http: mod.default.http } : {}),
          ...preserveActionFlags(mod.default, name),
        };
      } else if (isDefinedAction(mod.default)) {
        registry[name] = adaptPortableAction(mod.default, name);
      } else if (isDefinedAction(mod)) {
        registry[name] = adaptPortableAction(mod, name);
      } else if (typeof mod.default === "function") {
        registry[name] = wrapDefaultExport(name, mod.default);
      }
    } catch (err) {
      // A module that imports but defines its action wrongly is a bug in the
      // action, not a CLI script: fail the load instead of skipping it.
      if (isActionDefinitionError(err)) {
        throw namedActionDefinitionError(err, name);
      }
      const msg =
        err instanceof Error ? (err.stack ?? err.message) : String(err);
      console.warn(
        `[action-discovery] Skipped "${file}" — failed to import. If this is an ` +
          `agent action (not a CLI script), it will be missing from the agent's tools:\n${msg}`,
      );
    }
  }
}

/**
 * What the generated registry serves for each action in dev and tests: the
 * entry a deploy build would serve. An action whose metadata cannot be
 * serialized stays the plain module, as it does in a deploy build.
 */
export function deployShapedActionModule(
  name: string,
  module: unknown,
): unknown {
  const entry = Object.values(
    loadActionsFromStaticRegistry({ [name]: module }),
  ).at(0);
  if (!entry) return module;
  let manifest: unknown;
  try {
    manifest = JSON.parse(JSON.stringify(serializeLazyActionManifest(entry)));
  } catch {
    // coercion-ok: a deploy build keeps this action eager too, and its build log names it.
    return module;
  }
  return preloadedLazyActionModule(name, module, manifest);
}

export function loadActionsFromStaticRegistry(
  modules: Record<string, unknown>,
): Record<string, ActionEntry> {
  const registry: Record<string, ActionEntry> = {};
  for (const [name, raw] of Object.entries(modules)) {
    if (isLazyActionModule(raw)) {
      registry[name] = createLazyActionEntry(raw, normalizeActionModule);
      continue;
    }
    const mod = raw as Record<string, any> | null | undefined;
    if (!mod) continue;

    if (mod.tool && typeof mod.run === "function") {
      registry[name] = {
        tool: mod.tool,
        run: mod.run,
        ...(mod.http !== undefined ? { http: mod.http } : {}),
        ...preserveActionFlags(mod, name),
      };
      continue;
    }

    const def = mod.default;
    if (
      def &&
      typeof def === "object" &&
      def.tool &&
      typeof def.run === "function"
    ) {
      registry[name] = {
        tool: def.tool,
        run: def.run,
        ...(def.http !== undefined ? { http: def.http } : {}),
        ...preserveActionFlags(def, name),
      };
      continue;
    }

    if (isDefinedAction(def)) {
      registry[name] = adaptPortableAction(def, name);
      continue;
    }

    if (isDefinedAction(mod)) {
      registry[name] = adaptPortableAction(mod, name);
      continue;
    }

    if (typeof def === "function") {
      registry[name] = wrapDefaultExport(name, def);
    }
  }
  return registry;
}

function normalizeActionModule(
  name: string,
  mod: Record<string, unknown>,
): ActionEntry | undefined {
  return loadActionsFromStaticRegistry({ [name]: mod })[name];
}

export async function autoDiscoverActions(
  from: string,
): Promise<Record<string, ActionEntry>> {
  const actionsDir = await resolveActionsDir(from);
  const registry: Record<string, ActionEntry> = {};

  try {
    await loadActionsIntoRegistry(actionsDir, registry, false);
  } catch (err: any) {
    if (isActionDefinitionError(err)) throw err;
    console.warn(
      `[autoDiscoverActions] Could not read actions directory: ${actionsDir} — ${err?.message}`,
    );
  }

  if (Object.keys(registry).length === 0 && from) {
    try {
      let registryPath: string;
      if (from.startsWith("file://") || from.startsWith("file:///")) {
        const callerDir = nodePath.dirname(fileURLToPath(from));
        registryPath = nodePath.resolve(
          callerDir,
          "../../.generated/actions-registry.js",
        );
      } else {
        registryPath = nodePath.resolve(
          from,
          "../.generated/actions-registry.js",
        );
      }
      const mod = await import(/* @vite-ignore */ registryPath);
      const staticEntries = loadActionsFromStaticRegistry(mod.default || mod);
      Object.assign(registry, staticEntries);
      if (Object.keys(staticEntries).length > 0) {
        console.log(
          `[autoDiscoverActions] Filesystem scan found 0 actions — loaded ${Object.keys(staticEntries).length} from .generated/actions-registry.ts instead. ` +
            `Consider switching to loadActionsFromStaticRegistry(actionsRegistry) for production reliability.`,
        );
      }
    } catch (error) {
      // An action in the registry that defines itself wrongly is not "no
      // registry": the app would boot with no template tools at all.
      if (isActionDefinitionError(error)) throw error;
      // No generated registry available — registry stays empty.
    }
  }

  if (Object.keys(registry).length === 0) {
    console.warn(
      `[autoDiscoverActions] WARNING: No template actions found! ` +
        `The agent will have no template-specific tools. ` +
        `If in production, switch from autoDiscoverActions to loadActionsFromStaticRegistry. ` +
        `See: https://docs.agent-native.com/actions#static-registry`,
    );
  }

  mergePackageActions(registry);

  try {
    const { getWorkspaceCoreExports } =
      await import("../deploy/workspace-core.js");
    const ws = await getWorkspaceCoreExports(process.cwd());
    if (ws && ws.actionsDir) {
      await loadActionsIntoRegistry(ws.actionsDir, registry, true);
    }
  } catch (error) {
    if (isActionDefinitionError(error)) throw error;
    // workspace-core discovery unavailable (e.g. edge runtime) — skip.
  }

  try {
    await mergeCoreSharingActions(registry);
  } catch (error) {
    if (isActionDefinitionError(error)) throw error;
    // Ignore — templates without sharing still work.
  }

  return registry;
}

export { CORE_ACTION_GROUPS };

export const ALWAYS_ON_CORE_ACTIONS: ReadonlySet<string> = new Set([
  // An app page mints the grant its `userTurn` actions accept over MCP.
  "mint-turn-grant",
  "upload-image",
  "list-mcp-tools",
  "call-mcp-tool",
  // Connection setup UI needs the workspace prerequisite even in minimal apps.
  "get-managed-mcp-oauth-readiness",
  "list-mcp-client-connections",
  // Any app calling a provider API needs to see which scopes its connection holds.
  "list-workspace-connection-scopes",
  "list-google-accounts",
  "sync-google-connections",
  "get-agentkit-capabilities",
  "get-hosted-harness-config",
  "set-hosted-harness-enabled",
  "set-tool-approval-policy",
  "decide",
  "decisions-status",
  // The client's same-tick GET batching depends on it, so it cannot be gated.
  "get-actions-batch",
  "get-mod-data",
  "set-mod-data",
  // Any app can mount ReportProblemButton, which needs these.
  "save-problem-report",
  "read-problem-report",
]);

/**
 * The framework actions every app composes, by action name. Each loader imports
 * one action module. `mergeCoreSharingActions` skips a loader that throws, so
 * contract tests import this list directly to see a failed or invalid entry.
 */
export function coreActionLoaderEntries(): Array<[string, () => Promise<any>]> {
  return [
    [
      "get-mod-data",
      async () => ({
        default: (await import("../extensions/mod-data.js")).getModData,
      }),
    ],
    [
      "set-mod-data",
      async () => ({
        default: (await import("../extensions/mod-data.js")).setModData,
      }),
    ],
    ["mint-turn-grant", () => import("../mcp/actions/mint-turn-grant.js")],
    ["decide", () => import("../decisions/actions/decide.js")],
    [
      "decisions-status",
      () => import("../decisions/actions/decisions-status.js"),
    ],
    ["share-resource", () => import("../sharing/actions/share-resource.js")],
    [
      "unshare-resource",
      () => import("../sharing/actions/unshare-resource.js"),
    ],
    [
      "list-resource-shares",
      () => import("../sharing/actions/list-resource-shares.js"),
    ],
    [
      "get-resource-access-status",
      () => import("../sharing/actions/get-resource-access-status.js"),
    ],
    [
      "request-resource-access",
      () => import("../sharing/actions/request-resource-access.js"),
    ],
    [
      "get-resource-access-request",
      () => import("../sharing/actions/get-resource-access-request.js"),
    ],
    [
      "list-resource-access-requests",
      () => import("../sharing/actions/list-resource-access-requests.js"),
    ],
    [
      "approve-resource-access-request",
      () => import("../sharing/actions/approve-resource-access-request.js"),
    ],
    [
      "decline-resource-access-request",
      () => import("../sharing/actions/decline-resource-access-request.js"),
    ],
    [
      "set-resource-visibility",
      () => import("../sharing/actions/set-resource-visibility.js"),
    ],
    [
      "create-agent-resource-link",
      () => import("../sharing/actions/create-agent-resource-link.js"),
    ],
    [
      "list-app-member-roles",
      () => import("../org/actions/list-app-member-roles.js"),
    ],
    [
      "set-app-member-roles",
      () => import("../org/actions/set-app-member-roles.js"),
    ],
    [
      "list-app-permissions",
      () => import("../org/actions/list-app-permissions.js"),
    ],
    [
      "set-app-permission-roles",
      () => import("../org/actions/set-app-permission-roles.js"),
    ],
    [
      "list-workspace-app-access",
      () => import("../org/actions/list-workspace-app-access.js"),
    ],
    [
      "list-workspace-icons",
      () => import("../org/actions/list-workspace-icons.js"),
    ],
    [
      "set-workspace-app-access",
      () => import("../org/actions/set-workspace-app-access.js"),
    ],
    [
      "list-sign-in-methods",
      () => import("../org/actions/list-sign-in-methods.js"),
    ],
    ["explain-access", () => import("../org/actions/explain-access.js")],
    [
      "list-org-permissions",
      () => import("../authorization/actions/list-org-permissions.js"),
    ],
    [
      "grant-org-permission",
      () => import("../authorization/actions/grant-org-permission.js"),
    ],
    [
      "revoke-org-permission",
      () => import("../authorization/actions/revoke-org-permission.js"),
    ],
    ["offboard-member", () => import("../org/actions/offboard-member.js")],
    [
      "list-organization-members",
      () => import("../org/actions/list-organization-members.js"),
    ],
    [
      "invite-organization-member",
      () => import("../org/actions/invite-organization-member.js"),
    ],
    [
      "change-organization-member-role",
      () => import("../org/actions/change-organization-member-role.js"),
    ],
    [
      "cancel-organization-invitation",
      () => import("../org/actions/cancel-organization-invitation.js"),
    ],
    [
      "get-agentkit-capabilities",
      () => import("../agent/actions/get-agentkit-capabilities.js"),
    ],
    ["upload-image", () => import("../file-upload/actions/upload-image.js")],
    [
      "save-problem-report",
      () => import("../problem-report/actions/save-problem-report.js"),
    ],
    [
      "archive-notification",
      () => import("../notifications/actions/archive-notification.js"),
    ],
    [
      "read-problem-report",
      () => import("../problem-report/actions/read-problem-report.js"),
    ],
    [
      "get-file-storage",
      () => import("../file-upload/actions/get-file-storage.js"),
    ],
    [
      "manage-file-storage",
      () => import("../file-upload/actions/manage-file-storage.js"),
    ],
    [
      "manage-service-providers",
      () => import("../agent/actions/manage-service-providers.js"),
    ],
    [
      "get-infrastructure-status",
      () => import("../agent/actions/get-infrastructure-status.js"),
    ],
    [
      "list-messaging-channels",
      () => import("../integrations/actions/list-messaging-channels.js"),
    ],
    [
      "manage-messaging-channel",
      () => import("../integrations/actions/manage-messaging-channel.js"),
    ],
    [
      "list-workspace-user-groups",
      () =>
        import("../workspace-connections/actions/list-workspace-user-groups.js"),
    ],
    [
      "list-workspace-connection-scopes",
      () =>
        import("../workspace-connections/actions/list-workspace-connection-scopes.js"),
    ],
    [
      "list-google-accounts",
      () => import("../workspace-connections/actions/list-google-accounts.js"),
    ],
    [
      "sync-google-connections",
      () =>
        import("../workspace-connections/actions/sync-google-connections.js"),
    ],
    [
      "upsert-workspace-user-group",
      () =>
        import("../workspace-connections/actions/upsert-workspace-user-group.js"),
    ],
    [
      "bulk-update-workspace-user-groups",
      () =>
        import("../workspace-connections/actions/bulk-update-workspace-user-groups.js"),
    ],
    [
      "delete-workspace-user-group",
      () =>
        import("../workspace-connections/actions/delete-workspace-user-group.js"),
    ],
    [
      "list-transactional-emails",
      () => import("../email-catalog/actions/list-transactional-emails.js"),
    ],
    [
      "render-transactional-email-preview",
      () =>
        import("../email-catalog/actions/render-transactional-email-preview.js"),
    ],
    [
      "list-email-log",
      () => import("../email-catalog/actions/list-email-log.js"),
    ],
    [
      "get-email-log-body",
      () => import("../email-catalog/actions/get-email-log-body.js"),
    ],
    [
      "list-email-activity",
      () => import("../email-catalog/actions/list-email-activity.js"),
    ],
    [
      "list-email-engagement",
      () => import("../email-catalog/actions/list-email-engagement.js"),
    ],
    [
      "get-feature-flags",
      () => import("../feature-flags/actions/get-feature-flags.js"),
    ],
    [
      "get-launchdarkly-flags",
      () => import("../launchdarkly/actions/get-launchdarkly-flags.js"),
    ],
    [
      "get-hosted-harness-config",
      () => import("../hosted-harness/actions/get-hosted-harness-config.js"),
    ],
    [
      "set-hosted-harness-enabled",
      () => import("../hosted-harness/actions/set-hosted-harness-enabled.js"),
    ],
    [
      "set-tool-approval-policy",
      () => import("../agent/actions/set-tool-approval-policy.js"),
    ],
    [
      "list-feature-flags",
      () => import("../feature-flags/actions/list-feature-flags.js"),
    ],
    [
      "set-feature-flag",
      () => import("../feature-flags/actions/set-feature-flag.js"),
    ],
    ["get-labs", () => import("../labs/actions/get-labs.js")],
    ["get-lab-states", () => import("../labs/actions/get-lab-states.js")],
    ["set-lab", () => import("../labs/actions/set-lab.js")],
    ["get-labs-show-all", () => import("../labs/actions/get-labs-show-all.js")],
    ["set-labs-show-all", () => import("../labs/actions/set-labs-show-all.js")],
    [
      "get-chatgpt-subscription-status",
      () => import("../agent/actions/get-chatgpt-subscription-status.js"),
    ],
    [
      "disconnect-chatgpt-subscription",
      () => import("../agent/actions/disconnect-chatgpt-subscription.js"),
    ],
    [
      "list-chatgpt-subscription-accounts",
      () => import("../agent/actions/list-chatgpt-subscription-accounts.js"),
    ],
    [
      "select-chatgpt-subscription-account",
      () => import("../agent/actions/select-chatgpt-subscription-account.js"),
    ],
    [
      "get-t3-code-status",
      () => import("../agent/actions/get-t3-code-status.js"),
    ],
    [
      "disconnect-t3-code",
      () => import("../agent/actions/disconnect-t3-code.js"),
    ],
    [
      "check-t3-code-address",
      () => import("../agent/actions/check-t3-code-address.js"),
    ],
    [
      "search-t3-code-threads",
      () => import("../agent/actions/search-t3-code-threads.js"),
    ],
    [
      "preview-secret-removal",
      () => import("../secrets/actions/preview-secret-removal.js"),
    ],
    ["list-api-keys", () => import("../secrets/actions/list-api-keys.js")],
    ["delete-api-key", () => import("../secrets/actions/delete-api-key.js")],
    [
      "check-provider-key",
      () => import("../agent/actions/check-provider-key.js"),
    ],
    [
      "manage-provider-key-policy",
      () => import("../agent/actions/manage-provider-key-policy.js"),
    ],
    [
      "manage-builder-connection",
      () => import("../agent/actions/manage-builder-connection.js"),
    ],
    [
      "get-provider-models",
      () => import("../agent/actions/get-provider-models.js"),
    ],
    [
      "manage-provider-models",
      () => import("../agent/actions/manage-provider-models.js"),
    ],
    [
      "list-model-providers",
      () => import("../agent/actions/list-model-providers.js"),
    ],
    ["describe-models", () => import("../agent/actions/describe-models.js")],
    [
      "get-experiments",
      () => import("../experiments/actions/get-experiments.js"),
    ],
    [
      "set-experiment",
      () => import("../experiments/actions/set-experiment.js"),
    ],
    [
      "list-recurring-jobs",
      () => import("../jobs/actions/list-recurring-jobs.js"),
    ],
    [
      "manage-recurring-job",
      () => import("../jobs/actions/manage-recurring-job.js"),
    ],
    [
      "run-automation-now",
      () => import("../jobs/actions/run-automation-now.js"),
    ],
    [
      "list-automation-runs",
      () => import("../jobs/actions/list-automation-runs.js"),
    ],
    [
      "get-scheduled-trigger-status",
      () => import("../jobs/actions/get-scheduled-trigger-status.js"),
    ],
    [
      "list-automations",
      () => import("../triggers/actions/list-automations.js"),
    ],
    [
      "list-automation-events",
      () => import("../triggers/actions/list-automation-events.js"),
    ],
    [
      "manage-automation",
      () => import("../triggers/actions/manage-automation.js"),
    ],
    ["get-usage-alerts", () => import("../usage/actions/get-usage-alerts.js")],
    [
      "manage-usage-alert",
      () => import("../usage/actions/manage-usage-alert.js"),
    ],
    [
      "get-usage-metrics",
      () => import("../usage/actions/get-usage-metrics.js"),
    ],
    [
      "get-usage-insights",
      () => import("../usage/actions/get-usage-insights.js"),
    ],
    ["get-usage-run", () => import("../usage/actions/get-usage-run.js")],
    [
      "get-builder-credit-usage",
      () => import("../usage/actions/get-builder-credit-usage.js"),
    ],
    [
      "get-builder-credit-status",
      () => import("../usage/actions/get-builder-credit-status.js"),
    ],
    [
      "get-builder-referral-info",
      () => import("../usage/actions/get-builder-referral-info.js"),
    ],
    [
      "search-automation-accounts",
      () => import("../triggers/actions/search-automation-accounts.js"),
    ],
    [
      "context-manifest-get",
      () => import("../agent/context-xray/actions/context-manifest-get.js"),
    ],
    [
      "context-preview-get",
      () => import("../agent/context-xray/actions/context-preview-get.js"),
    ],
    [
      "context-pin",
      () => import("../agent/context-xray/actions/context-pin.js"),
    ],
    [
      "context-evict",
      () => import("../agent/context-xray/actions/context-evict.js"),
    ],
    [
      "context-restore",
      () => import("../agent/context-xray/actions/context-restore.js"),
    ],
    [
      "context-leave-out-list",
      () => import("../agent/context-xray/actions/context-leave-out-list.js"),
    ],
    [
      "context-leave-out-set",
      () => import("../agent/context-xray/actions/context-leave-out-set.js"),
    ],
    [
      "context-report",
      () => import("../agent/context-xray/actions/context-report.js"),
    ],
    [
      "context-compact",
      () => import("../agent/context-xray/actions/context-compact.js"),
    ],
    [
      "context-compaction-get",
      () => import("../agent/context-xray/actions/context-compaction-get.js"),
    ],
    [
      "get-localization-preference",
      () => import("../localization/actions/get-localization-preference.js"),
    ],
    [
      "set-localization-preference",
      () => import("../localization/actions/set-localization-preference.js"),
    ],
    [
      "get-user-profile",
      () => import("../user-profile/actions/get-user-profile.js"),
    ],
    [
      "update-user-profile",
      () => import("../user-profile/actions/update-user-profile.js"),
    ],
    [
      "get-auth-methods",
      () => import("../user-profile/actions/get-auth-methods.js"),
    ],
    [
      "get-managed-mcp-oauth-readiness",
      () => import("../mcp-client/actions/get-managed-mcp-oauth-readiness.js"),
    ],
    ["set-password", () => import("../user-profile/actions/set-password.js")],
    [
      "change-password",
      () => import("../user-profile/actions/change-password.js"),
    ],
    [
      "request-privacy-right",
      () => import("../user-profile/actions/request-privacy-right.js"),
    ],
    [
      "change-appearance",
      () => import("../appearance/actions/change-appearance.js"),
    ],
    [
      "get-theme-family",
      () => import("../appearance/actions/get-theme-family.js"),
    ],
    [
      "set-theme-family",
      () => import("../appearance/actions/set-theme-family.js"),
    ],
    [
      "list-audit-events",
      () => import("../audit/actions/list-audit-events.js"),
    ],
    ["get-audit-event", () => import("../audit/actions/get-audit-event.js")],
    [
      "export-audit-events",
      () => import("../audit/actions/export-audit-events.js"),
    ],
    [
      "export-audit-ocsf",
      () => import("../audit/actions/export-audit-ocsf.js"),
    ],
    [
      "export-resource-pack",
      () => import("../resources/actions/export-resource-pack.js"),
    ],
    [
      "get-skill-choices",
      () => import("../resources/actions/get-skill-choices.js"),
    ],
    [
      "get-skill-choice-counts",
      () => import("../resources/actions/get-skill-choice-counts.js"),
    ],
    [
      "set-skill-switch",
      () => import("../resources/actions/set-skill-switch.js"),
    ],
    ["set-skill-mark", () => import("../resources/actions/set-skill-mark.js")],
    [
      "import-resource-pack",
      () => import("../resources/actions/import-resource-pack.js"),
    ],
    [
      "promote-trace-eval",
      () => import("../observability/actions/promote-trace-eval.js"),
    ],
    [
      "create-resource-version",
      () => import("../history/actions/create-resource-version.js"),
    ],
    [
      "list-resource-versions",
      () => import("../history/actions/list-resource-versions.js"),
    ],
    [
      "get-resource-version",
      () => import("../history/actions/get-resource-version.js"),
    ],
    [
      "restore-resource-version",
      () => import("../history/actions/restore-resource-version.js"),
    ],
    [
      "list-resource-history",
      () => import("../history/actions/list-resource-history.js"),
    ],
    [
      "list-review-comments",
      () => import("../review/actions/list-review-comments.js"),
    ],
    [
      "create-review-comment",
      () => import("../review/actions/create-review-comment.js"),
    ],
    [
      "reply-review-comment",
      () => import("../review/actions/reply-review-comment.js"),
    ],
    [
      "resolve-review-thread",
      () => import("../review/actions/resolve-review-thread.js"),
    ],
    [
      "update-review-comment-anchor",
      () => import("../review/actions/update-review-comment-anchor.js"),
    ],
    [
      "delete-review-comment",
      () => import("../review/actions/delete-review-comment.js"),
    ],
    [
      "update-review-comment",
      () => import("../review/actions/update-review-comment.js"),
    ],
    [
      "consume-review-feedback",
      () => import("../review/actions/consume-review-feedback.js"),
    ],
    [
      "get-review-feedback",
      () => import("../review/actions/get-review-feedback.js"),
    ],
    [
      "set-review-status",
      () => import("../review/actions/set-review-status.js"),
    ],
    [
      "send-review-thread-to-agent",
      () => import("../review/actions/send-review-thread-to-agent.js"),
    ],
    [
      "react-to-review-comment",
      () => import("../review/actions/react-to-review-comment.js"),
    ],
    [
      "set-review-thread-unread",
      () => import("../review/actions/set-review-thread-unread.js"),
    ],
    [
      "set-review-threads-unread",
      () => import("../review/actions/set-review-threads-unread.js"),
    ],
    [
      "set-review-thread-muted",
      () => import("../review/actions/set-review-thread-muted.js"),
    ],
    [
      "create-resource-suggestion",
      () =>
        import("../review/suggestions/actions/create-resource-suggestion.js"),
    ],
    [
      "create-resource-suggestion-proposal",
      () =>
        import("../review/suggestions/actions/create-resource-suggestion-proposal.js"),
    ],
    [
      "get-resource-suggestion-proposal-by-creation-key",
      () =>
        import("../review/suggestions/actions/get-resource-suggestion-proposal-by-creation-key.js"),
    ],
    [
      "decide-resource-suggestion-proposal",
      () =>
        import("../review/suggestions/actions/decide-resource-suggestion-proposal.js"),
    ],
    [
      "list-resource-suggestions",
      () =>
        import("../review/suggestions/actions/list-resource-suggestions.js"),
    ],
    [
      "update-resource-suggestion",
      () =>
        import("../review/suggestions/actions/update-resource-suggestion.js"),
    ],
    [
      "get-resource-suggestion",
      () => import("../review/suggestions/actions/get-resource-suggestion.js"),
    ],
    [
      "decide-resource-suggestion",
      () =>
        import("../review/suggestions/actions/decide-resource-suggestion.js"),
    ],
    [
      "reopen-resource-suggestion",
      () =>
        import("../review/suggestions/actions/reopen-resource-suggestion.js"),
    ],
    [
      "create-org-service-token",
      () => import("../mcp/actions/create-org-service-token.js"),
    ],
    [
      "list-mcp-client-connections",
      () => import("../mcp/actions/list-mcp-client-connections.js"),
    ],
    [
      "list-org-service-tokens",
      () => import("../mcp/actions/list-org-service-tokens.js"),
    ],
    [
      "revoke-org-service-token",
      () => import("../mcp/actions/revoke-org-service-token.js"),
    ],
    [
      "set-service-principal-policy",
      () => import("../mcp/actions/set-service-principal-policy.js"),
    ],
    [
      "set-service-principal-lifecycle",
      () => import("../mcp/actions/set-service-principal-lifecycle.js"),
    ],
    ["list-mcp-tools", () => import("../mcp/actions/list-mcp-tools.js")],
    ["call-mcp-tool", () => import("../mcp/actions/call-mcp-tool.js")],
    ["get-actions-batch", () => import("./get-actions-batch.js")],
  ];
}

export async function mergeCoreSharingActions(
  registry: Record<string, ActionEntry>,
): Promise<void> {
  for (const [name, loader] of coreActionLoaderEntries()) {
    if (registry[name]) continue;
    try {
      const mod = await loader();
      const def = mod.default;
      if (def && def.tool && typeof def.run === "function") {
        registry[name] = frameworkMcpTool({
          tool: def.tool,
          run: def.run,
          ...(def.http !== undefined ? { http: def.http } : {}),
          // Carry security-relevant flags (toolCallable, publicAgent, link,
          // mcpApp) plus readOnly/parallelSafe/dedupe. Without this, the sharing
          // actions' `toolCallable: false` (audit-H5) is dropped and the
          // tools-iframe bridge 403 in action-routes.ts never fires.
          ...preserveActionFlags(def, name),
          ...(CORE_ACTION_GROUPS[name]
            ? { frameworkGroup: CORE_ACTION_GROUPS[name] }
            : {}),
        });
      }
    } catch (error) {
      if (isActionDefinitionError(error)) {
        throw namedActionDefinitionError(error, name);
      }
      // Skip any sharing action that fails to import.
    }
  }
}

/** @deprecated Use `autoDiscoverActions` instead */
export const autoDiscoverScripts = autoDiscoverActions;
