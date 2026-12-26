import fs from "fs";
import path from "path";

import type { Plugin, ViteDevServer } from "vite";

import { scanActionDir, type ActionFileEntry } from "../server/action-files.js";

const ACTION_REGISTRY_REFRESH_DELAY_MS = 300;

const SKIP_FILES = new Set([
  "helpers",
  "run",
  "db-connect",
  "db-status",
  "registry",
]);

const CORE_SHARING_ACTIONS: Array<{ name: string; specifier: string }> = [
  {
    name: "get-feature-flags",
    specifier: "@agent-native/core/feature-flags/actions/get-feature-flags",
  },
  {
    name: "list-feature-flags",
    specifier: "@agent-native/core/feature-flags/actions/list-feature-flags",
  },
  {
    name: "set-feature-flag",
    specifier: "@agent-native/core/feature-flags/actions/set-feature-flag",
  },
  {
    name: "get-launchdarkly-flags",
    specifier: "@agent-native/core/launchdarkly/actions/get-launchdarkly-flags",
  },
  {
    name: "get-labs",
    specifier: "@agent-native/core/labs/actions/get-labs",
  },
  {
    name: "get-lab-states",
    specifier: "@agent-native/core/labs/actions/get-lab-states",
  },
  {
    name: "set-lab",
    specifier: "@agent-native/core/labs/actions/set-lab",
  },
  {
    name: "get-labs-show-all",
    specifier: "@agent-native/core/labs/actions/get-labs-show-all",
  },
  {
    name: "set-labs-show-all",
    specifier: "@agent-native/core/labs/actions/set-labs-show-all",
  },
  {
    name: "get-chatgpt-subscription-status",
    specifier:
      "@agent-native/core/agent/actions/get-chatgpt-subscription-status",
  },
  {
    name: "disconnect-chatgpt-subscription",
    specifier:
      "@agent-native/core/agent/actions/disconnect-chatgpt-subscription",
  },
  {
    name: "list-chatgpt-subscription-accounts",
    specifier:
      "@agent-native/core/agent/actions/list-chatgpt-subscription-accounts",
  },
  {
    name: "select-chatgpt-subscription-account",
    specifier:
      "@agent-native/core/agent/actions/select-chatgpt-subscription-account",
  },
  {
    name: "get-t3-code-status",
    specifier: "@agent-native/core/agent/actions/get-t3-code-status",
  },
  {
    name: "disconnect-t3-code",
    specifier: "@agent-native/core/agent/actions/disconnect-t3-code",
  },
  {
    name: "check-t3-code-address",
    specifier: "@agent-native/core/agent/actions/check-t3-code-address",
  },
  {
    name: "search-t3-code-threads",
    specifier: "@agent-native/core/agent/actions/search-t3-code-threads",
  },
  {
    name: "preview-secret-removal",
    specifier: "@agent-native/core/secrets/actions/preview-secret-removal",
  },
  {
    name: "list-api-keys",
    specifier: "@agent-native/core/secrets/actions/list-api-keys",
  },
  {
    name: "delete-api-key",
    specifier: "@agent-native/core/secrets/actions/delete-api-key",
  },
  {
    name: "set-credential-choice",
    specifier: "@agent-native/core/secrets/actions/set-credential-choice",
  },
  {
    name: "check-provider-key",
    specifier: "@agent-native/core/agent/actions/check-provider-key",
  },
  {
    name: "manage-provider-key-policy",
    specifier: "@agent-native/core/agent/actions/manage-provider-key-policy",
  },
  {
    name: "manage-builder-connection",
    specifier: "@agent-native/core/agent/actions/manage-builder-connection",
  },
  {
    name: "get-provider-models",
    specifier: "@agent-native/core/agent/actions/get-provider-models",
  },
  {
    name: "manage-provider-models",
    specifier: "@agent-native/core/agent/actions/manage-provider-models",
  },
  {
    name: "list-model-providers",
    specifier: "@agent-native/core/agent/actions/list-model-providers",
  },
  {
    name: "describe-models",
    specifier: "@agent-native/core/agent/actions/describe-models",
  },
  {
    name: "get-hosted-harness-config",
    specifier:
      "@agent-native/core/hosted-harness/actions/get-hosted-harness-config",
  },
  {
    name: "set-hosted-harness-enabled",
    specifier:
      "@agent-native/core/hosted-harness/actions/set-hosted-harness-enabled",
  },
  {
    name: "set-tool-approval-policy",
    specifier: "@agent-native/core/agent/actions/set-tool-approval-policy",
  },
  {
    name: "share-resource",
    specifier: "@agent-native/core/sharing/actions/share-resource",
  },
  {
    name: "unshare-resource",
    specifier: "@agent-native/core/sharing/actions/unshare-resource",
  },
  {
    name: "list-resource-shares",
    specifier: "@agent-native/core/sharing/actions/list-resource-shares",
  },
  {
    name: "get-resource-access-status",
    specifier: "@agent-native/core/sharing/actions/get-resource-access-status",
  },
  {
    name: "request-resource-access",
    specifier: "@agent-native/core/sharing/actions/request-resource-access",
  },
  {
    name: "get-resource-access-request",
    specifier: "@agent-native/core/sharing/actions/get-resource-access-request",
  },
  {
    name: "list-resource-access-requests",
    specifier:
      "@agent-native/core/sharing/actions/list-resource-access-requests",
  },
  {
    name: "approve-resource-access-request",
    specifier:
      "@agent-native/core/sharing/actions/approve-resource-access-request",
  },
  {
    name: "decline-resource-access-request",
    specifier:
      "@agent-native/core/sharing/actions/decline-resource-access-request",
  },
  {
    name: "set-resource-visibility",
    specifier: "@agent-native/core/sharing/actions/set-resource-visibility",
  },
  {
    name: "upload-image",
    specifier: "@agent-native/core/file-upload/actions/upload-image",
  },
  {
    name: "get-file-storage",
    specifier: "@agent-native/core/file-upload/actions/get-file-storage",
  },
  {
    name: "manage-file-storage",
    specifier: "@agent-native/core/file-upload/actions/manage-file-storage",
  },
  {
    name: "manage-service-providers",
    specifier: "@agent-native/core/agent/actions/manage-service-providers",
  },
  {
    name: "get-infrastructure-status",
    specifier: "@agent-native/core/agent/actions/get-infrastructure-status",
  },
  {
    name: "list-messaging-channels",
    specifier:
      "@agent-native/core/integrations/actions/list-messaging-channels",
  },
  {
    name: "manage-messaging-channel",
    specifier:
      "@agent-native/core/integrations/actions/manage-messaging-channel",
  },
  {
    name: "list-workspace-user-groups",
    specifier:
      "@agent-native/core/workspace-connections/actions/list-workspace-user-groups",
  },
  {
    name: "list-workspace-connection-scopes",
    specifier:
      "@agent-native/core/workspace-connections/actions/list-workspace-connection-scopes",
  },
  {
    name: "list-google-accounts",
    specifier:
      "@agent-native/core/workspace-connections/actions/list-google-accounts",
  },
  {
    name: "sync-google-connections",
    specifier:
      "@agent-native/core/workspace-connections/actions/sync-google-connections",
  },
  {
    name: "upsert-workspace-user-group",
    specifier:
      "@agent-native/core/workspace-connections/actions/upsert-workspace-user-group",
  },
  {
    name: "bulk-update-workspace-user-groups",
    specifier:
      "@agent-native/core/workspace-connections/actions/bulk-update-workspace-user-groups",
  },
  {
    name: "delete-workspace-user-group",
    specifier:
      "@agent-native/core/workspace-connections/actions/delete-workspace-user-group",
  },
  {
    name: "context-manifest-get",
    specifier:
      "@agent-native/core/agent/context-xray/actions/context-manifest-get",
  },
  {
    name: "context-pin",
    specifier: "@agent-native/core/agent/context-xray/actions/context-pin",
  },
  {
    name: "context-evict",
    specifier: "@agent-native/core/agent/context-xray/actions/context-evict",
  },
  {
    name: "context-restore",
    specifier: "@agent-native/core/agent/context-xray/actions/context-restore",
  },
  {
    name: "context-leave-out-list",
    specifier:
      "@agent-native/core/agent/context-xray/actions/context-leave-out-list",
  },
  {
    name: "context-leave-out-set",
    specifier:
      "@agent-native/core/agent/context-xray/actions/context-leave-out-set",
  },
  {
    name: "context-report",
    specifier: "@agent-native/core/agent/context-xray/actions/context-report",
  },
  {
    name: "context-compact",
    specifier: "@agent-native/core/agent/context-xray/actions/context-compact",
  },
  {
    name: "context-compaction-get",
    specifier:
      "@agent-native/core/agent/context-xray/actions/context-compaction-get",
  },
  {
    name: "get-localization-preference",
    specifier:
      "@agent-native/core/localization/actions/get-localization-preference",
  },
  {
    name: "set-localization-preference",
    specifier:
      "@agent-native/core/localization/actions/set-localization-preference",
  },
  {
    name: "get-usage-alerts",
    specifier: "@agent-native/core/usage/actions/get-usage-alerts",
  },
  {
    name: "manage-usage-alert",
    specifier: "@agent-native/core/usage/actions/manage-usage-alert",
  },
  {
    name: "get-usage-metrics",
    specifier: "@agent-native/core/usage/actions/get-usage-metrics",
  },
  {
    name: "get-usage-insights",
    specifier: "@agent-native/core/usage/actions/get-usage-insights",
  },
  {
    name: "get-usage-run",
    specifier: "@agent-native/core/usage/actions/get-usage-run",
  },
  {
    name: "get-builder-credit-usage",
    specifier: "@agent-native/core/usage/actions/get-builder-credit-usage",
  },
  {
    name: "get-builder-credit-status",
    specifier: "@agent-native/core/usage/actions/get-builder-credit-status",
  },
  {
    name: "get-builder-referral-info",
    specifier: "@agent-native/core/usage/actions/get-builder-referral-info",
  },
  {
    name: "create-resource-version",
    specifier: "@agent-native/core/history/actions/create-resource-version",
  },
  {
    name: "list-resource-versions",
    specifier: "@agent-native/core/history/actions/list-resource-versions",
  },
  {
    name: "get-resource-version",
    specifier: "@agent-native/core/history/actions/get-resource-version",
  },
  {
    name: "restore-resource-version",
    specifier: "@agent-native/core/history/actions/restore-resource-version",
  },
  {
    name: "list-resource-history",
    specifier: "@agent-native/core/history/actions/list-resource-history",
  },
  {
    name: "list-observability-reviews",
    specifier:
      "@agent-native/core/observability/actions/list-observability-reviews",
  },
  {
    name: "get-observability-review-app",
    specifier:
      "@agent-native/core/observability/actions/get-observability-review-app",
  },
  {
    name: "get-observability-review-detail",
    specifier:
      "@agent-native/core/observability/actions/get-observability-review-detail",
  },
  {
    name: "get-observability-review-summary-source",
    specifier:
      "@agent-native/core/observability/actions/get-observability-review-summary-source",
  },
  {
    name: "save-observability-review-summary",
    specifier:
      "@agent-native/core/observability/actions/save-observability-review-summary",
  },
  {
    name: "save-observability-review-feedback",
    specifier:
      "@agent-native/core/observability/actions/save-observability-review-feedback",
  },
  {
    name: "save-observability-instruction-update",
    specifier:
      "@agent-native/core/observability/actions/save-observability-instruction-update",
  },
  {
    name: "list-review-comments",
    specifier: "@agent-native/core/review/actions/list-review-comments",
  },
  {
    name: "create-review-comment",
    specifier: "@agent-native/core/review/actions/create-review-comment",
  },
  {
    name: "reply-review-comment",
    specifier: "@agent-native/core/review/actions/reply-review-comment",
  },
  {
    name: "resolve-review-thread",
    specifier: "@agent-native/core/review/actions/resolve-review-thread",
  },
  {
    name: "update-review-comment-anchor",
    specifier: "@agent-native/core/review/actions/update-review-comment-anchor",
  },
  {
    name: "delete-review-comment",
    specifier: "@agent-native/core/review/actions/delete-review-comment",
  },
  {
    name: "update-review-comment",
    specifier: "@agent-native/core/review/actions/update-review-comment",
  },
  {
    name: "consume-review-feedback",
    specifier: "@agent-native/core/review/actions/consume-review-feedback",
  },
  {
    name: "get-review-feedback",
    specifier: "@agent-native/core/review/actions/get-review-feedback",
  },
  {
    name: "set-review-status",
    specifier: "@agent-native/core/review/actions/set-review-status",
  },
  {
    name: "send-review-thread-to-agent",
    specifier: "@agent-native/core/review/actions/send-review-thread-to-agent",
  },
  {
    name: "list-recurring-jobs",
    specifier: "@agent-native/core/jobs/actions/list-recurring-jobs",
  },
  {
    name: "manage-recurring-job",
    specifier: "@agent-native/core/jobs/actions/manage-recurring-job",
  },
  {
    name: "run-automation-now",
    specifier: "@agent-native/core/jobs/actions/run-automation-now",
  },
  {
    name: "list-automation-runs",
    specifier: "@agent-native/core/jobs/actions/list-automation-runs",
  },
  {
    name: "list-automations",
    specifier: "@agent-native/core/triggers/actions/list-automations",
  },
  {
    name: "list-automation-events",
    specifier: "@agent-native/core/triggers/actions/list-automation-events",
  },
  {
    name: "manage-automation",
    specifier: "@agent-native/core/triggers/actions/manage-automation",
  },
  {
    name: "search-automation-accounts",
    specifier: "@agent-native/core/triggers/actions/search-automation-accounts",
  },
  {
    name: "react-to-review-comment",
    specifier: "@agent-native/core/review/actions/react-to-review-comment",
  },
  {
    name: "set-review-thread-unread",
    specifier: "@agent-native/core/review/actions/set-review-thread-unread",
  },
  {
    name: "set-review-threads-unread",
    specifier: "@agent-native/core/review/actions/set-review-threads-unread",
  },
  {
    name: "set-review-thread-muted",
    specifier: "@agent-native/core/review/actions/set-review-thread-muted",
  },
  {
    name: "create-resource-suggestion",
    specifier:
      "@agent-native/core/review/suggestions/actions/create-resource-suggestion",
  },
  {
    name: "create-resource-suggestion-proposal",
    specifier:
      "@agent-native/core/review/suggestions/actions/create-resource-suggestion-proposal",
  },
  {
    name: "get-resource-suggestion-proposal-by-creation-key",
    specifier:
      "@agent-native/core/review/suggestions/actions/get-resource-suggestion-proposal-by-creation-key",
  },
  {
    name: "decide-resource-suggestion-proposal",
    specifier:
      "@agent-native/core/review/suggestions/actions/decide-resource-suggestion-proposal",
  },
  {
    name: "update-resource-suggestion",
    specifier:
      "@agent-native/core/review/suggestions/actions/update-resource-suggestion",
  },
  {
    name: "list-resource-suggestions",
    specifier:
      "@agent-native/core/review/suggestions/actions/list-resource-suggestions",
  },
  {
    name: "get-resource-suggestion",
    specifier:
      "@agent-native/core/review/suggestions/actions/get-resource-suggestion",
  },
  {
    name: "decide-resource-suggestion",
    specifier:
      "@agent-native/core/review/suggestions/actions/decide-resource-suggestion",
  },
  {
    name: "reopen-resource-suggestion",
    specifier:
      "@agent-native/core/review/suggestions/actions/reopen-resource-suggestion",
  },
];

function scanActionFiles(actionsDir: string): ActionFileEntry[] {
  return scanActionDir(actionsDir, SKIP_FILES).filter(({ relPath }) => {
    try {
      const content = fs.readFileSync(path.join(actionsDir, relPath), "utf-8");
      const reexportsDefaultAction =
        /export\s*\{\s*default\s*\}\s*from\s*["'][^"']+["']/.test(content);
      const exportsActionFactory =
        /export\s+default\b/.test(content) &&
        /(?:export\s+default|=)\s+(?:(?:create|define)[A-Z][A-Za-z0-9]*Action|defineActionFactory)\s*\(/.test(
          content,
        );
      return (
        content.includes("defineAction") ||
        reexportsDefaultAction ||
        exportsActionFactory
      );
    } catch {
      return false;
    }
  });
}

function toIdent(name: string): string {
  return "a_" + name.replace(/[^a-zA-Z0-9_]/g, "_");
}

function writeIfChanged(outFile: string, content: string): void {
  const existing = fs.existsSync(outFile)
    ? fs.readFileSync(outFile, "utf-8")
    : "";
  if (existing !== content) {
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, content);
  }
}

function refreshActionRegistryInDevServer(
  server: ViteDevServer,
  projectRoot: string,
): boolean {
  const registryPath = path.resolve(
    projectRoot,
    ".generated",
    "actions-registry.ts",
  );

  for (const environment of Object.values(server.environments)) {
    const module = environment.moduleGraph.getModuleById(registryPath);
    if (!module) continue;

    environment.moduleGraph.invalidateModule(module);
    if (environment.config.consumer !== "client") {
      environment.hot.send({ type: "full-reload" });
      return true;
    }
  }

  return false;
}

function findWorkspaceCoreActionsDir(projectRoot: string): string | null {
  let dir = path.resolve(projectRoot);
  let workspaceRoot: string | null = null;
  let packageName: string | null = null;

  for (let i = 0; i < 20; i++) {
    const pkgPath = path.join(dir, "package.json");
    if (fs.existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
        const declared = pkg?.["agent-native"]?.workspaceCore;
        if (typeof declared === "string" && declared.length > 0) {
          workspaceRoot = dir;
          packageName = declared;
          break;
        }
      } catch {
        // Keep walking on malformed package.json.
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }

  if (!workspaceRoot || !packageName) return null;

  const nm = path.join(workspaceRoot, "node_modules", packageName);
  if (fs.existsSync(path.join(nm, "package.json"))) {
    const actionsDir = path.join(fs.realpathSync(nm), "actions");
    return fs.existsSync(actionsDir) ? actionsDir : null;
  }

  const packagesDir = path.join(workspaceRoot, "packages");
  const candidates: string[] = [];
  if (fs.existsSync(packagesDir)) {
    for (const entry of fs.readdirSync(packagesDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      candidates.push(path.join(packagesDir, entry.name));
      if (entry.name.startsWith("@")) {
        const scopeDir = path.join(packagesDir, entry.name);
        for (const sub of fs.readdirSync(scopeDir, { withFileTypes: true })) {
          if (sub.isDirectory()) candidates.push(path.join(scopeDir, sub.name));
        }
      }
    }
  }

  for (const candidate of candidates) {
    const pkgPath = path.join(candidate, "package.json");
    if (!fs.existsSync(pkgPath)) continue;
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
      if (pkg?.name === packageName) {
        const actionsDir = path.join(candidate, "actions");
        return fs.existsSync(actionsDir) ? actionsDir : null;
      }
    } catch {
      // Ignore malformed package.json.
    }
  }

  return null;
}

function collectActionSources(actionsDir: string, projectRoot: string) {
  const outDir = path.resolve(projectRoot, ".generated");
  const relActionsDir = path.relative(outDir, actionsDir).replace(/\\/g, "/");

  const actionFiles = scanActionFiles(actionsDir);
  const workspaceActionsDir = findWorkspaceCoreActionsDir(projectRoot);
  const workspaceActionFiles = workspaceActionsDir
    ? scanActionFiles(workspaceActionsDir)
    : [];

  const templateActionNames = new Set<string>(actionFiles.map((f) => f.name));
  const registeredActionNames = new Set(templateActionNames);

  const actionSources = actionFiles.map(({ name, relPath }) => ({
    name,
    relPath: `${relActionsDir}/${relPath.replace(/\.(ts|js)$/, "")}`,
  }));

  if (workspaceActionsDir) {
    for (const { name, relPath: fileRel } of workspaceActionFiles) {
      if (registeredActionNames.has(name)) continue;
      const relPath = path
        .relative(
          outDir,
          path.join(workspaceActionsDir, fileRel.replace(/\.(ts|js)$/, "")),
        )
        .replace(/\\/g, "/");
      actionSources.push({ name, relPath });
      registeredActionNames.add(name);
    }
  }

  return { outDir, actionSources, registeredActionNames };
}

function generateActionArtifacts(
  actionsDir: string,
  projectRoot: string,
): void {
  const { outDir, actionSources, registeredActionNames } = collectActionSources(
    actionsDir,
    projectRoot,
  );

  const typeEntries = actionSources.map(({ name, relPath }) => {
    return `    "${name}": ActionEntry<typeof import("${relPath}")>;`;
  });

  for (const entry of CORE_SHARING_ACTIONS) {
    if (registeredActionNames.has(entry.name)) continue;
    typeEntries.push(
      `    "${entry.name}": ActionEntry<typeof import("${entry.specifier}")>;`,
    );
    registeredActionNames.add(entry.name);
  }

  const typesContent = `// AUTO-GENERATED by @agent-native/core — do not edit manually.
// Regenerated when files in actions/ change.
// This file augments the ActionRegistry interface so that useActionQuery and
// useActionMutation infer the correct types from your action definitions.

/** Extract the return type and parameter type from a defineAction module. */
type ActionEntry<T> = T extends { default: { run: (...args: infer A) => infer R } }
  ? {
      result: Awaited<R>;
      params: A extends [infer P, ...any[]] ? P : Record<string, any>;
    }
  : { result: any; params: Record<string, any> };

declare global {
  interface AgentNativeActionRegistry {
${typeEntries.join("\n")}
  }
}

declare module "@agent-native/core/client" {
  interface ActionRegistry extends AgentNativeActionRegistry {}
}

declare module "@agent-native/core/client/hooks" {
  interface ActionRegistry extends AgentNativeActionRegistry {}
}

export {};
`;

  writeIfChanged(path.join(outDir, "action-types.d.ts"), typesContent);

  const imports: string[] = [];
  const entries: string[] = [];
  const runtimeActionNames = new Set<string>();
  const deployShaped = (name: string, ident: string) =>
    `  ${JSON.stringify(name)}: deployShapedActionModule(${JSON.stringify(name)}, ${ident}),`;
  for (const { name, relPath } of actionSources) {
    const ident = toIdent(name);
    imports.push(`import * as ${ident} from "${relPath}";`);
    entries.push(deployShaped(name, ident));
    runtimeActionNames.add(name);
  }
  for (const entry of CORE_SHARING_ACTIONS) {
    if (runtimeActionNames.has(entry.name)) continue;
    const ident = toIdent(entry.name);
    imports.push(`import * as ${ident} from "${entry.specifier}";`);
    entries.push(deployShaped(entry.name, ident));
    runtimeActionNames.add(entry.name);
  }

  const registryContent = `// AUTO-GENERATED by @agent-native/core — do not edit manually.
// Static-import registry of every action file. Bundlers (Nitro, Rolldown)
// see these imports and include the action modules in the server bundle.
// The agent-chat plugin normalizes each module into an ActionEntry shape.
import { deployShapedActionModule } from "@agent-native/core/server";
${imports.join("\n")}

const modules: Record<string, unknown> = {
${entries.join("\n")}
};

export default modules;
`;

  writeIfChanged(path.join(outDir, "actions-registry.ts"), registryContent);

  const gitignorePath = path.join(projectRoot, ".gitignore");
  if (fs.existsSync(gitignorePath)) {
    const gitignore = fs.readFileSync(gitignorePath, "utf-8");
    if (!gitignore.includes(".generated")) {
      fs.appendFileSync(gitignorePath, "\n.generated/\n");
    }
  }
}

export function actionTypesPlugin(): Plugin {
  let projectRoot = "";
  let actionsDir = "";
  let workspaceActionsDir: string | null = null;

  return {
    name: "agent-native-action-types",
    configResolved(config) {
      projectRoot = config.root;
      actionsDir = path.resolve(projectRoot, "actions");
      workspaceActionsDir = findWorkspaceCoreActionsDir(projectRoot);
    },
    buildStart() {
      generateActionArtifacts(actionsDir, projectRoot);
    },
    configureServer(server) {
      generateActionArtifacts(actionsDir, projectRoot);

      const watcher = server.watcher;
      let refreshTimer: ReturnType<typeof setTimeout> | null = null;
      let closed = false;
      const scheduleActionRegistryRefresh = () => {
        if (refreshTimer) clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => {
          refreshTimer = null;
          if (closed) return;

          server.config.logger.info(
            "[agent-native] Action files changed; refreshing the server action registry so chat and action routes use the updated registry.",
            { timestamp: true },
          );
          try {
            if (refreshActionRegistryInDevServer(server, projectRoot)) return;
          } catch (error: unknown) {
            server.config.logger.warn(
              `[agent-native] Targeted action registry refresh failed: ${
                error instanceof Error ? error.message : String(error)
              }`,
              { timestamp: true },
            );
          }

          void server.restart().catch((error: unknown) => {
            server.config.logger.error(
              `[agent-native] Failed to restart after an action registry change: ${
                error instanceof Error ? error.message : String(error)
              }`,
              { timestamp: true },
            );
          });
        }, ACTION_REGISTRY_REFRESH_DELAY_MS);
        refreshTimer.unref?.();
      };
      server.httpServer?.once("close", () => {
        closed = true;
        if (refreshTimer) clearTimeout(refreshTimer);
        refreshTimer = null;
      });
      const handleChange = (file: string) => {
        const inAppActions = file.startsWith(actionsDir);
        const inWorkspaceActions = workspaceActionsDir
          ? file.startsWith(workspaceActionsDir)
          : false;
        if ((inAppActions || inWorkspaceActions) && /\.(ts|js)$/.test(file)) {
          generateActionArtifacts(actionsDir, projectRoot);
          scheduleActionRegistryRefresh();
        }
      };
      watcher.add(actionsDir);
      if (workspaceActionsDir) watcher.add(workspaceActionsDir);
      watcher.on("add", handleChange);
      watcher.on("unlink", handleChange);
      // Don't regenerate on content changes — only file additions/removals
      // affect the registry. Return type changes are picked up by TypeScript
      // from the source files via typeof import().
    },
  };
}

export function generateActionRegistryForProject(projectRoot: string): void {
  const actionsDir = path.resolve(projectRoot, "actions");
  generateActionArtifacts(actionsDir, projectRoot);
}

/**
 * Writes `.generated/actions-registry.lazy.ts`: the same registry, except each
 * action in `manifest` is a dynamic import plus its build-time metadata, so the
 * server loads an action's module only when something uses it.
 */
export function writeLazyActionRegistryForProject(
  projectRoot: string,
  manifest: Record<string, unknown>,
): string {
  const actionsDir = path.resolve(projectRoot, "actions");
  const { outDir, actionSources } = collectActionSources(
    actionsDir,
    projectRoot,
  );
  const imports: string[] = [];
  const entries: string[] = [];
  const names = new Set<string>();
  const add = (name: string, specifier: string) => {
    names.add(name);
    if (name in manifest) {
      entries.push(
        `  ${JSON.stringify(name)}: lazyActionModule(${JSON.stringify(name)}, manifest[${JSON.stringify(name)}], () => import(${JSON.stringify(specifier)})),`,
      );
      return;
    }
    const ident = toIdent(name);
    imports.push(`import * as ${ident} from ${JSON.stringify(specifier)};`);
    entries.push(`  ${JSON.stringify(name)}: ${ident},`);
  };
  for (const { name, relPath } of actionSources) add(name, relPath);
  for (const entry of CORE_SHARING_ACTIONS) {
    if (!names.has(entry.name)) add(entry.name, entry.specifier);
  }
  const content = `// AUTO-GENERATED by @agent-native/core deploy build — do not edit manually.
import { lazyActionModule } from "@agent-native/core/server";
${imports.join("\n")}

const manifest: Record<string, unknown> = JSON.parse(${JSON.stringify(JSON.stringify(manifest))});

const modules: Record<string, unknown> = {
${entries.join("\n")}
};

export default modules;
`;
  const filePath = path.join(outDir, "actions-registry.lazy.ts");
  writeIfChanged(filePath, content);
  return filePath;
}
