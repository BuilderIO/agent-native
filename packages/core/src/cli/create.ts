import {
  execFileSync,
  execSync,
  spawnSync,
  type ExecFileSyncOptions,
} from "child_process";
import fs from "fs";
import { Readable, Transform, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import os from "os";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";

import { fetch as fetchWithProxy } from "undici";

import { defaultAppDbSchemaName } from "../db/schema-name.js";
import { resolveScaffoldWorkspaceAppPaths } from "../deploy/workspace-app-paths.js";
import {
  DISPATCH_WORKSPACE_ROOT_REDIRECTS,
  getWorkspaceAppIdValidationError,
} from "../shared/workspace-app-id.js";
import {
  noteCreateCancelled,
  noteCreateProject,
  noteCreateStep,
  type CreateProjectKind,
} from "./activation-telemetry.js";
import { wireChatStarterContract } from "./app-quality-scaffold.js";
import type { CreateStartKind } from "./create-tui.js";
import { releasedFrameworkPackageVersion } from "./framework-package-versions.js";
import {
  GIT_SYMLINK_MODE,
  GitHttpUnavailableError,
  withGitHttpRemote,
  type GitHttpOptions,
} from "./git-http.js";
import { envProxyDispatcher } from "./http-proxy.js";
import { shimSpawnTarget } from "./process.js";
import {
  createAgentSymlink,
  prepareAgentSymlink,
  rebaseAgentSymlinkTarget,
  setupAgentSymlinks,
} from "./setup-agents.js";
import { resolveTarExecutable } from "./tar-command.js";
import { applyTemplateLayer, readTemplateLayer } from "./template-layer.js";
import {
  coreTemplates,
  getTemplate,
  allTemplateNames,
  type TemplateMeta,
} from "./templates-meta.js";
import {
  addConfiguredMigrationDependencies,
  readUpgradeEnvironment,
} from "./upgrade.js";
import {
  mergeWorkspaceYamlListItems,
  mergeWorkspaceYamlSections,
} from "./workspace-yaml.js";
import {
  ensureNodePtyBuildDependency,
  parseWorkspaceScope,
  workspacifyApp,
} from "./workspacify.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REPO = "BuilderIO/agent-native";
const TEMPLATES_DIR = "templates";
const MAX_TEMPLATE_ARCHIVE_BYTES = 512 * 1024 * 1024;
const MAX_COMMUNITY_ARCHIVE_EXPANDED_BYTES = 1024 * 1024 * 1024;
const MAX_COMMUNITY_ARCHIVE_ENTRIES = 100_000;
const PGLITE_DEPENDENCY_VERSION = "^0.5.8";
const POSTGRES_DEPENDENCY_VERSION = "^3.4.9";
const DRIZZLE_DEPENDENCY_VERSION = "^0.45.3";
const STANDALONE_EXACT_DEPENDENCY_OVERRIDES: Record<string, string> = {
  "@react-router/dev": "8.1.0",
  "@react-router/fs-routes": "8.1.0",
  "react-router": "8.1.0",
};
const REACT_ROUTER_BUILD_DEPENDENCIES = [
  "@react-router/dev",
  "@react-router/fs-routes",
  "react-router",
  "vite",
] as const;
const MINIMUM_RELEASE_AGE_EXCLUDES = [
  '"@modelcontextprotocol/client"',
  '"@modelcontextprotocol/core"',
  '"@modelcontextprotocol/node"',
  '"@modelcontextprotocol/server"',
  '"@agent-native/actions"',
  '"@agent-native/agentkit"',
  '"@agent-native/toolkit"',
  '"@agent-native/recap-cli"',
  '"@typescript/*"',
  '"@sentry/*"',
  "fast-xml-parser",
  "typescript",
  "typescript-7",
];
const FIRST_PARTY_AGENT_LINK_PATHS = ["CLAUDE.md", ".claude/skills"];
// Workspace-only packages a first-party template uses on its hosted site, with
// the files that import them. A scaffold cannot install these (a standalone app
// resolves them from npm, a new workspace has no such package), so it drops the
// dependency and those files. Publishing a package removes its entry here.
const WORKSPACE_ONLY_TEMPLATE_WIRING: Record<string, readonly string[]> = {};
const TAR_LISTING_MAX_BUFFER = 100 * 1024 * 1024;
const localPackageTarballs = new Map<string, string>();
const IN_PLACE_ALLOWLIST = new Set([
  ".git",
  ".gitignore",
  ".gitattributes",
  ".DS_Store",
  ".idea",
  ".vscode",
  "LICENSE",
  "README.md",
  "Thumbs.db",
]);

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

class CreateWizardCancelledError extends Error {
  constructor() {
    super("Scaffold cancelled.");
    this.name = "CreateWizardCancelledError";
  }
}

function onRampFirst(templates: TemplateMeta[]): TemplateMeta[] {
  return moveTemplatesToFront(templates, ["headless", "chat"]);
}

function moveTemplatesToFront(
  templates: TemplateMeta[],
  preferredNames: string[],
): TemplateMeta[] {
  const preferred = preferredNames
    .map((name) => templates.find((t) => t.name === name))
    .filter((template): template is TemplateMeta => Boolean(template));
  if (preferred.length === 0) return templates;
  const preferredSet = new Set(preferred.map((t) => t.name));
  return [...preferred, ...templates.filter((t) => !preferredSet.has(t.name))];
}

async function loadCreateTui() {
  // Keep the Ink-only module out of the single-file desktop runner bundle.
  const tuiModule = "./create-tui.js";
  if (
    !process.stdin.isTTY ||
    !process.stdout.isTTY ||
    process.env.CI === "false"
  ) {
    return import(tuiModule);
  }

  // Ink caches CI detection on import, but a real TTY still needs live redraws.
  const originalCi = process.env.CI;
  process.env.CI = "false";
  try {
    return await import(tuiModule);
  } finally {
    if (originalCi === undefined) delete process.env.CI;
    else process.env.CI = originalCi;
  }
}

const HEADLESS_OPTION = {
  name: "headless",
  label: "Headless",
  hint: "Action-first app with one hello primitive and no UI shell",
};

const COMMUNITY_OPTION = {
  name: "community",
  label: "Community template",
  hint: "Install a third-party Agent-Native app from a public GitHub repository",
};

export interface CreateAppOptions {
  template?: string;
  standalone?: boolean;
  noInstall?: boolean;
  forceWorkspace?: boolean;
  inPlace?: boolean;
  _communityAppPicker?: (
    apps: CommunityWorkspaceAppOption[],
  ) => Promise<string>;
}

// A community template is reported by that word alone, never its URL.
function noteCreateTemplates(
  templates: string[],
  kind?: CreateProjectKind,
): void {
  noteCreateProject(
    templates.map((template) =>
      isCommunityTemplateSelection(template)
        ? COMMUNITY_OPTION.name
        : normalizeTemplateName(template),
    ),
    kind,
  );
}

export async function runCreateCommand(
  name?: string,
  opts?: CreateAppOptions,
): Promise<void> {
  if (name === "." || name === "./") {
    name = path.basename(process.cwd());
    opts = { ...opts, inPlace: true };
  }

  const workspace = opts?.standalone ? null : detectWorkspace(process.cwd());
  const parsed = parseTemplateList(opts?.template);
  noteCreateTemplates(parsed);
  const requestedCommunityTemplate =
    parsed.find((template) => isCommunityTemplateSelection(template)) ??
    (parsed.includes(COMMUNITY_OPTION.name)
      ? COMMUNITY_OPTION.name
      : undefined);
  const isTTY = Boolean(process.stdin.isTTY && process.stdout.isTTY);
  const hasInteractiveConfig =
    !name ||
    !opts?.template ||
    requestedCommunityTemplate === COMMUNITY_OPTION.name ||
    (isTTY && Boolean(requestedCommunityTemplate)) ||
    Boolean(workspace && parsed.length > 1);
  if (!isTTY) {
    if (hasInteractiveConfig) {
      console.error(
        "An interactive terminal is needed to choose a project type. Pass a project name and --template, or run `agent-native create --help`.",
      );
      process.exitCode = 1;
      return;
    }
    await createApp(name, opts);
    return;
  }

  if (!hasInteractiveConfig) {
    await createApp(name, opts);
    return;
  }

  if (workspace && parsed.includes("headless")) {
    await createApp(name, opts);
    return;
  }
  const installedApps = workspace
    ? await listInstalledApps(workspace.workspaceRoot)
    : [];
  const requestedApps = parsed.filter(
    (template) =>
      template !== COMMUNITY_OPTION.name &&
      template !== requestedCommunityTemplate &&
      !installedApps.includes(template),
  );
  if (workspace && requestedCommunityTemplate && requestedApps.length > 0) {
    console.error(
      "Add community templates separately from first-party apps in an existing workspace.",
    );
    process.exitCode = 1;
    return;
  }
  const alreadyInstalled =
    parsed.length > 0 &&
    requestedApps.length === 0 &&
    !requestedCommunityTemplate
      ? parsed[0]
      : undefined;
  if (alreadyInstalled) {
    console.error(
      `App "${alreadyInstalled}" is already installed in this workspace.`,
    );
    process.exitCode = 1;
    return;
  }

  const initialKind: CreateStartKind | undefined = workspace
    ? requestedCommunityTemplate
      ? "community"
      : "workspace-add"
    : opts?.forceWorkspace
      ? "first-party"
      : opts?.standalone
        ? Boolean(requestedCommunityTemplate)
          ? "community"
          : parsed.includes("headless")
            ? "headless"
            : "standalone"
        : parsed.includes("dispatch")
          ? "first-party"
          : parsed.includes("headless")
            ? "headless"
            : parsed.length > 1
              ? "first-party"
              : parsed.length === 1
                ? Boolean(requestedCommunityTemplate)
                  ? "community"
                  : "standalone"
                : undefined;
  const initialCommunityTemplate =
    initialKind === "community"
      ? requestedCommunityTemplate === COMMUNITY_OPTION.name
        ? undefined
        : requestedCommunityTemplate
      : undefined;
  if (
    workspace &&
    !requestedCommunityTemplate &&
    coreTemplates().every((template) => installedApps.includes(template.name))
  ) {
    console.log("All available apps are already installed.");
    noteCreateCancelled();
    return;
  }

  const { runCreateWizard } = await loadCreateTui();
  const answers = await runCreateWizard({
    cwd: process.cwd(),
    initialName: workspace ? undefined : name,
    initialKind,
    initialTemplates: workspace
      ? requestedCommunityTemplate
        ? []
        : requestedApps
      : parsed.filter((template) => template !== COMMUNITY_OPTION.name),
    initialCommunityTemplate,
    installedApps,
    addToWorkspace: Boolean(workspace),
    validateName(value: string) {
      if (!/^[a-z][a-z0-9-]*$/.test(value)) {
        return "Use lowercase letters, numbers, and hyphens (must start with a letter).";
      }
      if (opts?.inPlace) {
        const conflicting = fs
          .readdirSync(process.cwd())
          .filter((entry) => !IN_PLACE_ALLOWLIST.has(entry));
        if (conflicting.length > 0) {
          return "This folder is not empty. Choose another name or use an empty folder.";
        }
      } else if (fs.existsSync(path.resolve(process.cwd(), value))) {
        return `Directory "${value}" already exists. Choose another name.`;
      }
      return undefined;
    },
    validateCommunityTemplate(value: string) {
      try {
        parseCommunityPromptValue(value);
        return undefined;
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      }
    },
  });
  if (!answers) {
    console.log("Cancelled. No files were created.");
    noteCreateCancelled();
    return;
  }

  const communityAppPicker = async (apps: CommunityWorkspaceAppOption[]) => {
    const { promptInkChoice } = await loadCreateTui();
    const selection = await promptInkChoice(
      "Choose an app from this community workspace",
      apps.map((app) => ({ value: app.name, label: app.label })),
    );
    if (!selection) throw new CreateWizardCancelledError();
    return selection;
  };

  if (answers.addToWorkspace) {
    await addSelectedAppsToWorkspace(
      answers.kind === "community"
        ? [parseCommunityPromptValue(answers.communityTemplate ?? "").canonical]
        : answers.templates,
      communityAppPicker,
    );
    return;
  }

  const selection =
    answers.kind === "headless"
      ? "headless"
      : answers.kind === "community"
        ? parseCommunityPromptValue(answers.communityTemplate ?? "").canonical
        : answers.kind === "standalone"
          ? (answers.templates[0] ?? "chat")
          : answers.templates.join(",") || "dispatch";
  await createApp(answers.name, {
    ...opts,
    template: selection,
    standalone: answers.kind === "standalone" || answers.kind === "headless",
    forceWorkspace:
      answers.kind === "chat-workspace" || answers.kind === "first-party",
    _communityAppPicker: communityAppPicker,
  });
}

export async function createApp(
  name?: string,
  opts?: CreateAppOptions,
): Promise<void> {
  const clack = await import("@clack/prompts");

  if (name === "." || name === "./") {
    name = path.basename(process.cwd());
    opts = { ...opts, inPlace: true };
  }

  if (name !== undefined) {
    assertValidProjectName(name, clack);
  }

  if (opts?.standalone) {
    await createStandaloneApp(name, opts, clack);
    return;
  }

  const workspace = detectWorkspace(process.cwd());
  if (workspace) {
    await addAppToWorkspace(name, opts);
    return;
  }

  const parsed = parseTemplateList(opts?.template);
  if (
    parsed.includes("headless") &&
    (parsed.length > 1 || opts?.forceWorkspace)
  ) {
    clack.cancel(
      "The headless scaffold is standalone-only. Use `agent-native create my-app --headless`, or use the Chat template when adding a UI app to a workspace.",
    );
    process.exit(1);
  }
  if (parsed.length === 1 && !opts?.forceWorkspace) {
    await createStandaloneApp(name, opts, clack);
    return;
  }

  if (parsed.length === 0) {
    if (opts?.forceWorkspace) {
      await createWorkspaceInteractive(name, opts, clack);
      return;
    }
    const shape = await promptStartShape(clack);
    if (shape === "headless") {
      await createStandaloneApp(name, { ...opts, template: shape }, clack);
      return;
    }
    if (shape === "chat") {
      await createWorkspaceInteractive(
        name,
        { ...opts, template: shape },
        clack,
      );
      return;
    }
    if (shape === "community") {
      const template = await promptCommunityTemplate(clack);
      await createStandaloneApp(name, { ...opts, template }, clack);
      return;
    }
    await createWorkspaceInteractive(name, opts, clack);
    return;
  }

  await createWorkspaceInteractive(name, opts, clack);
}

async function promptStartShape(
  clack: typeof import("@clack/prompts"),
): Promise<"template" | "chat" | "community" | "headless"> {
  const choice = await clack.select(startShapePromptOptions());
  if (clack.isCancel(choice)) {
    clack.cancel("Cancelled.");
    process.exit(0);
  }
  return choice as "template" | "chat" | "community" | "headless";
}

function startShapePromptOptions() {
  return {
    message: "How do you want to start?",
    initialValue: "chat",
    options: [
      {
        value: "chat",
        label: "Chat",
        hint: "A minimal chat app in a workspace with the browser shell wired up",
      },
      {
        value: "template",
        label: "First-party template(s)",
        hint: "Clone official apps (Mail, Calendar, Slides, ...) into a workspace",
      },
      {
        value: COMMUNITY_OPTION.name,
        label: COMMUNITY_OPTION.label,
        hint: COMMUNITY_OPTION.hint,
      },
      {
        value: "headless",
        label: "Headless",
        hint: "A single action-first app with one primitive and no UI shell",
      },
    ],
  };
}

async function promptCommunityTemplate(
  clack: typeof import("@clack/prompts"),
): Promise<string> {
  const selection = await clack.text({
    message: "Which community template do you want to install?",
    placeholder: "https://github.com/owner/repo[?app=id][#ref]",
    validate(value) {
      try {
        parseCommunityPromptValue(String(value ?? ""));
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      }
    },
  });
  if (clack.isCancel(selection)) {
    clack.cancel("Cancelled.");
    process.exit(0);
  }
  return parseCommunityPromptValue(String(selection)).canonical;
}

interface CommunityWorkspaceAppOption {
  name: string;
  label: string;
}

async function promptCommunityWorkspaceApp(
  apps: CommunityWorkspaceAppOption[],
  clack: typeof import("@clack/prompts"),
): Promise<string> {
  const selection = await clack.select({
    message: "Which app from this community workspace do you want to install?",
    options: apps.map((app) => ({
      value: app.name,
      label: app.label,
      hint: app.label === app.name ? undefined : app.name,
    })),
  });
  if (clack.isCancel(selection)) {
    clack.cancel("Cancelled.");
    process.exit(0);
  }
  return String(selection);
}

function communityScaffoldOptions(
  clack: typeof import("@clack/prompts"),
  shape: "standalone" | "workspace",
  destinationAppName: string,
  targetWorkspaceCoreName?: string,
  appPicker?: (apps: CommunityWorkspaceAppOption[]) => Promise<string>,
): ScaffoldAppTemplateOptions {
  return {
    shape,
    destinationAppName,
    targetWorkspaceCoreName,
    ...(appPicker
      ? { selectCommunityWorkspaceApp: appPicker }
      : process.stdin.isTTY && process.stdout.isTTY
        ? {
            selectCommunityWorkspaceApp: (
              apps: CommunityWorkspaceAppOption[],
            ) => promptCommunityWorkspaceApp(apps, clack),
          }
        : {}),
  };
}

function assertValidProjectName(
  name: string,
  clack: typeof import("@clack/prompts"),
): void {
  if (!/^[a-z][a-z0-9-]*$/.test(name)) {
    clack.cancel(
      `Invalid name "${name}". Use lowercase letters, numbers, and hyphens (must start with a letter).`,
    );
    process.exit(1);
  }
}
function resolveScaffoldTarget(
  name: string,
  inPlace: boolean | undefined,
  clack: typeof import("@clack/prompts"),
): string {
  if (inPlace) {
    const conflicting = fs
      .readdirSync(process.cwd())
      .filter((entry) => !IN_PLACE_ALLOWLIST.has(entry));
    if (conflicting.length > 0) {
      const shown = conflicting.slice(0, 3).join(", ");
      const more = conflicting.length > 3 ? ", …" : "";
      clack.cancel(
        `Current directory is not empty (${shown}${more}). Scaffold into an empty folder, or run \`create <name>\` to make a new one.`,
      );
      process.exit(1);
    }
    return fs.mkdtempSync(path.join(os.tmpdir(), "agent-native-create-"));
  }
  const targetDir = path.resolve(process.cwd(), name);
  if (fs.existsSync(targetDir)) {
    clack.cancel(`Directory "${name}" already exists.`);
    process.exit(1);
  }
  return targetDir;
}

async function createWorkspaceInteractive(
  name: string | undefined,
  opts: CreateAppOptions | undefined,
  clack: typeof import("@clack/prompts"),
): Promise<void> {
  clack.intro("Create a new agent-native workspace");

  name = await promptNameIfMissing(name, clack, "workspace", "my-platform");
  const preselected = parseTemplateList(opts?.template);

  clack.note(
    [
      `You're creating a workspace named "${name}". A workspace is a monorepo`,
      "container — it isn't an app itself. Inside it you pick one or more apps",
      "(below), and each app gets its own route, agent, and UI. Apps in the",
      "same workspace share auth, database, and the agent chat. Add more apps",
      "later with `pnpm exec agent-native add-app`. Chat is the UI on-ramp",
      "for a minimal chat-first app with the browser shell already wired.",
      "Dispatch is always included as the workspace control plane —",
      "it owns shared secrets, messaging, approvals, and cross-app routing.",
    ].join("\n"),
    "About workspaces",
  );

  const optionalPicks =
    preselected.length > 0
      ? preselected.filter((t) => t !== "dispatch")
      : await promptTemplatePicker(preselected, clack, {
          defaultTemplates: ["chat"],
          preferredFirst: ["chat"],
          excludeNames: ["dispatch"],
        });
  const templates = ["dispatch", ...optionalPicks];
  noteCreateTemplates(templates, "workspace");

  const targetDir = resolveScaffoldTarget(name, opts?.inPlace, clack);

  const s = clack.spinner();
  for (const template of templates) {
    showCommunityTemplateTrustNote(template, clack);
  }
  noteCreateStep("scaffold");
  s.start(`Scaffolding workspace "${name}"...`);
  const appNames = new Set<string>();
  const scaffoldedApps: string[] = [];

  try {
    await scaffoldWorkspaceRoot(targetDir, name);
    const workspaceCoreName = `@${name}/shared`;

    for (let i = 0; i < templates.length; i++) {
      const templateName = templates[i];
      const appName = workspaceAppNameForTemplateSelection(templateName);
      validateWorkspaceAppName(appName, clack, {
        allowDispatch: appName === "dispatch" && templateName === "dispatch",
      });
      if (appNames.has(appName)) {
        clack.cancel(
          `Workspace app "${appName}" is selected more than once. Choose unique app templates or app names.`,
        );
        process.exit(1);
      }
      appNames.add(appName);
      scaffoldedApps.push(appName);
      const willDownload =
        templateName !== "headless" &&
        (isCommunityTemplateSelection(templateName) ||
          !findLocalTemplate(normalizeTemplateName(templateName)));
      s.message(
        willDownload
          ? `Downloading ${titleCase(appName)} template (${i + 1}/${templates.length})...`
          : `Scaffolding ${titleCase(appName)} (${i + 1}/${templates.length})...`,
      );
      const { appsDir, includes } =
        await resolveScaffoldWorkspaceAppPaths(targetDir);
      if (!includes(appName))
        throw new Error(
          `App name ${appName} does not match workspace appInclude`,
        );
      const appDir = path.join(appsDir, appName);
      const resolution = await scaffoldAppTemplate(
        appDir,
        templateName,
        communityScaffoldOptions(
          clack,
          "workspace",
          appName,
          workspaceCoreName,
          opts?._communityAppPicker,
        ),
      );
      s.message(
        `Configuring ${titleCase(appName)} (${i + 1}/${templates.length})...`,
      );
      replacePlaceholders(appDir, appName, appTitleForScaffold(appName), name);
      if (resolution.sourceIdentity) {
        applyScaffoldIdentity(
          appDir,
          appName,
          templateName,
          resolution.sourceIdentity,
        );
      } else {
        rewriteTrackingAppId(appDir, appName, templateName);
      }
      workspacifyApp({
        appDir,
        appName,
        templateName,
        workspaceRoot: targetDir,
        workspaceCoreName,
        coreDependencyVersion: getCoreDependencyVersion(),
        dispatchDependencyVersion: getDispatchDependencyVersion(),
        toolkitDependencyVersion: getToolkitDependencyVersion(),
        agentKitDependencyVersion: getAgentKitDependencyVersion(),
        otelDependencyVersion: getOtelDependencyVersion(),
      });
      fixPackageJsonName(appDir, appName, templateName, {
        ...resolution,
        shape: "workspace",
      });
      _addConfiguredFeatureDependencies(appDir, targetDir);
      ensureGuardedScaffold(appDir);
      ensureAppQualityScaffold(appDir, appName, templateName);
      fixWebManifestName(
        appDir,
        appName,
        templateName,
        resolution.sourceIdentity,
      );
      rewriteNetlifyToml(appDir, appName, "workspace");
      renameGitignore(appDir);
      setupAgentSymlinks(appDir);
    }

    s.message("Adding shared packages...");
    await scaffoldRequiredPackages(templates, targetDir);

    s.stop(
      `Workspace scaffolded with ${templates.length} app${templates.length === 1 ? "" : "s"}.`,
    );
  } catch (err: any) {
    if (err instanceof CreateWizardCancelledError) {
      s.stop("Cancelled.");
      cleanupOnFailure(targetDir);
      clack.outro("Cancelled. No files were created.");
      noteCreateCancelled();
      return;
    }
    s.stop("Failed to scaffold workspace.");
    cleanupOnFailure(targetDir);
    clack.cancel(err?.message ?? String(err));
    process.exit(1);
  }

  noteCreateStep("finish");
  finalizeScaffold(targetDir, opts?.inPlace);

  const npmNote = npmInvocationNote();
  const installSteps =
    npmNote.length > 0 || hasPnpm()
      ? [
          `  pnpm install`,
          `  pnpm dev          # starts Dispatch on http://localhost:8092`,
        ]
      : [
          `  # pnpm is required but wasn't found on your PATH. Install it first:`,
          `  npm install -g pnpm`,
          ``,
          `  pnpm install`,
          `  pnpm dev          # starts Dispatch on http://localhost:8092`,
        ];

  clack.outro(
    [
      `Workspace ready · ${templates.length} app${templates.length === 1 ? "" : "s"}`,
      `Path: ${opts?.inPlace ? process.cwd() : path.resolve(targetDir)}`,
      `Apps: ${scaffoldedApps.map(titleCase).join(", ")}`,
      ...npmNote,
      "Next:",
      `  cd ${opts?.inPlace ? "." : name}`,
      ...installSteps,
    ].join("\n"),
  );
}

function workspaceAppNameForTemplateSelection(templateName: string): string {
  const normalized = normalizeTemplateName(templateName);
  const community = parseCommunityTemplateSelection(normalized, false);
  if (!community) return templateName;
  const repoName = community.app ?? community.repo.split("/").pop() ?? "app";
  let appName = repoName
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!appName) appName = "app";
  if (!/^[a-z]/.test(appName)) appName = `app-${appName}`;
  return appName;
}

function npmInvocationNote(): string[] {
  return process.env.npm_config_user_agent?.startsWith("npm/")
    ? ["This project uses pnpm: run `corepack enable`, then `pnpm install`."]
    : [];
}

function hasPnpm(): boolean {
  try {
    // Through a shell, so Windows finds the pnpm.cmd shim.
    execSync("pnpm --version", { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

async function scaffoldWorkspaceRoot(
  targetDir: string,
  name: string,
): Promise<void> {
  const packageRoot = path.resolve(__dirname, "../..");
  const rootTemplate = path.join(packageRoot, "src/templates/workspace-root");
  const coreTemplate = path.join(packageRoot, "src/templates/workspace-core");

  copyDir(rootTemplate, targetDir);
  replacePlaceholders(targetDir, name, titleCase(name));
  rewriteCoreDependencyVersions(targetDir);
  renameGitignore(targetDir);

  const catalog = loadCatalog();
  if (Object.keys(catalog).length > 0) {
    const wsPath = path.join(targetDir, "pnpm-workspace.yaml");
    const existing = fs.existsSync(wsPath)
      ? fs.readFileSync(wsPath, "utf-8")
      : "";
    if (!/^catalog:\s*$/m.test(existing)) {
      const catalogYaml = Object.entries(catalog)
        .map(([k, v]) => `  "${k}": "${v}"`)
        .join("\n");
      fs.writeFileSync(
        wsPath,
        existing.trimEnd() + "\ncatalog:\n" + catalogYaml + "\n",
      );
    }
  }

  applyLocalWorkspaceOverrides(targetDir);

  const corePackageDir = path.join(targetDir, "packages", "shared");
  fs.mkdirSync(path.join(targetDir, "packages"), { recursive: true });
  copyDir(coreTemplate, corePackageDir);
  replacePlaceholders(corePackageDir, name, titleCase(name));
  rewriteCoreDependencyVersions(corePackageDir);
  setupAgentSymlinks(corePackageDir);

  const { appsDir } = await resolveScaffoldWorkspaceAppPaths(targetDir);
  fs.mkdirSync(appsDir, { recursive: true });

  linkWorkspaceRootSkills(targetDir);
  setupAgentSymlinks(targetDir);
  ensureGuardedScaffold(targetDir);
}

function linkWorkspaceRootSkills(targetDir: string): void {
  const sharedSkillsDir = path.join(
    targetDir,
    "packages",
    "shared",
    ".agents",
    "skills",
  );
  if (!fs.existsSync(sharedSkillsDir)) return;

  const agentsDir = path.join(targetDir, ".agents");
  const linkPath = path.join(agentsDir, "skills");
  const target = "../packages/shared/.agents/skills";

  fs.mkdirSync(agentsDir, { recursive: true });

  const state = prepareAgentSymlink(linkPath, target, "dir");
  if (state !== "create") return;

  try {
    createAgentSymlink(target, linkPath, "dir");
  } catch {
    try {
      copyDir(sharedSkillsDir, linkPath);
    } catch {
      // Best-effort fallback for environments that disallow symlinks.
    }
  }
}

export async function addAppToWorkspace(
  name?: string,
  opts?: CreateAppOptions,
): Promise<void> {
  const clack = await import("@clack/prompts");
  const workspace = detectWorkspace(process.cwd());
  if (!workspace) {
    clack.cancel(
      "Not inside a workspace. Run `agent-native create` to make one first, or use `--standalone`.",
    );
    process.exit(1);
  }

  clack.intro("Add an app to your workspace");

  const installed = await listInstalledApps(workspace.workspaceRoot);

  const preselected = parseTemplateList(opts?.template);
  if (preselected.includes("headless")) {
    clack.cancel(
      "The headless scaffold is standalone-only. Use `agent-native create my-app --headless` outside a workspace, or use the Chat template when adding a UI app to a workspace.",
    );
    process.exit(1);
  }
  if (name && preselected.length === 1) {
    const tpl = preselected[0];
    noteCreateTemplates(preselected, "workspace-add");
    await scaffoldOneAppIntoWorkspace(
      workspace,
      name,
      tpl,
      clack,
      true,
      opts?._communityAppPicker,
    );
    return;
  }

  const hasDispatch = installed.includes("dispatch");
  const availableTemplates = coreTemplates().filter(
    (template) => !installed.includes(template.name),
  );
  if (availableTemplates.length === 0) {
    clack.cancel("All available apps are already installed.");
    process.exit(0);
  }

  const templates = await promptTemplatePicker(preselected, clack, {
    excludeNames: installed,
    message: "Which apps do you want to add?",
    defaultTemplates: hasDispatch ? undefined : ["dispatch"],
    preferredFirst: hasDispatch ? ["chat"] : ["dispatch", "chat"],
    recommendedNames: hasDispatch ? [] : ["dispatch"],
  });
  if (templates.length === 0) {
    clack.cancel(
      "No apps selected. Press space to select an app, then press enter to continue.",
    );
    process.exit(0);
  }

  noteCreateTemplates(templates, "workspace-add");
  for (const t of templates) {
    const added = await scaffoldOneAppIntoWorkspace(
      workspace,
      t,
      t,
      clack,
      true,
      opts?._communityAppPicker,
    );
    if (!added) return;
  }
}

async function addSelectedAppsToWorkspace(
  templates: string[],
  appPicker?: (apps: CommunityWorkspaceAppOption[]) => Promise<string>,
): Promise<void> {
  const clack = await import("@clack/prompts");
  const workspace = detectWorkspace(process.cwd());
  if (!workspace) {
    clack.cancel("Not inside a workspace. Run `agent-native create` first.");
    process.exit(1);
  }
  if (templates.length === 0) {
    clack.cancel("No apps selected. Choose at least one app to add.");
    process.exit(0);
  }

  noteCreateTemplates(templates, "workspace-add");
  for (const template of templates) {
    const added = await scaffoldOneAppIntoWorkspace(
      workspace,
      workspaceAppNameForTemplateSelection(template),
      template,
      clack,
      false,
      appPicker,
    );
    if (!added) return;
  }

  clack.outro(
    [
      `Added ${templates.length} app${templates.length === 1 ? "" : "s"} to ${path.resolve(workspace.workspaceRoot)}:`,
      ...templates.map((template) => `  · ${template}`),
      "",
      ...npmInvocationNote(),
      "Next steps:",
      "  pnpm install",
      "  pnpm dev",
    ].join("\n"),
  );
}

async function scaffoldOneAppIntoWorkspace(
  workspace: { workspaceRoot: string; workspaceCoreName: string },
  appName: string,
  templateName: string,
  clack: typeof import("@clack/prompts"),
  showOutro = true,
  appPicker?: (apps: CommunityWorkspaceAppOption[]) => Promise<string>,
  scaffoldTemplate: typeof scaffoldAppTemplate = scaffoldAppTemplate,
  prepareWorkspaceOverrides: typeof prepareLocalWorkspaceOverrides = prepareLocalWorkspaceOverrides,
): Promise<boolean> {
  validateWorkspaceAppName(appName, clack, {
    allowDispatch: appName === "dispatch" && templateName === "dispatch",
  });
  const { appsDir, includes } = await resolveScaffoldWorkspaceAppPaths(
    workspace.workspaceRoot,
  );
  if (!includes(appName))
    throw new Error(`App name ${appName} does not match workspace appInclude`);
  fs.mkdirSync(appsDir, { recursive: true });
  const appDir = path.join(appsDir, appName);

  if (fs.existsSync(appDir)) {
    clack.cancel(`Directory "apps/${appName}" already exists.`);
    process.exit(1);
  }

  const s = clack.spinner();
  showCommunityTemplateTrustNote(templateName, clack);
  noteCreateStep("scaffold");
  s.start(
    `Working... no action needed. Scaffolding apps/${appName} from ${templateName}.`,
  );

  try {
    const resolution = await scaffoldTemplate(
      appDir,
      templateName,
      communityScaffoldOptions(
        clack,
        "workspace",
        appName,
        workspace.workspaceCoreName,
        appPicker,
      ),
    );
    replacePlaceholders(
      appDir,
      appName,
      appTitleForScaffold(appName),
      path.basename(workspace.workspaceRoot),
    );
    if (resolution.sourceIdentity) {
      applyScaffoldIdentity(
        appDir,
        appName,
        templateName,
        resolution.sourceIdentity,
      );
    } else {
      rewriteTrackingAppId(appDir, appName, templateName);
    }
    workspacifyApp({
      appDir,
      appName,
      templateName,
      workspaceRoot: workspace.workspaceRoot,
      workspaceCoreName: workspace.workspaceCoreName,
      coreDependencyVersion: getCoreDependencyVersion(),
      dispatchDependencyVersion: getDispatchDependencyVersion(),
      toolkitDependencyVersion: getToolkitDependencyVersion(),
      agentKitDependencyVersion: getAgentKitDependencyVersion(),
      otelDependencyVersion: getOtelDependencyVersion(),
    });
    fixPackageJsonName(appDir, appName, templateName, {
      ...resolution,
      shape: "workspace",
    });
    _addConfiguredFeatureDependencies(appDir, workspace.workspaceRoot);
    ensureScaffoldEmailBrandingConfig(appDir, appName, templateName);
    ensureScaffoldAppDbSchema(appDir, appName, templateName);
    ensureGuardedScaffold(appDir);
    ensureAppQualityScaffold(appDir, appName, templateName);
    fixWebManifestName(
      appDir,
      appName,
      templateName,
      resolution.sourceIdentity,
    );
    rewriteNetlifyToml(appDir, appName, "workspace");
    renameGitignore(appDir);
    setupAgentSymlinks(appDir);
    const workspaceOverrides = prepareWorkspaceOverrides(
      workspace.workspaceRoot,
    );
    await scaffoldRequiredPackages([templateName], workspace.workspaceRoot);
    applyLocalWorkspaceOverrides(workspace.workspaceRoot, workspaceOverrides);
    ensureWorkspaceDrizzleDependency(workspace.workspaceRoot);
    s.stop(`Scaffolded apps/${appName}.`);
  } catch (err: any) {
    if (err instanceof CreateWizardCancelledError) {
      s.stop("Cancelled.");
      cleanupOnFailure(appDir);
      clack.outro("Cancelled. No app was added.");
      noteCreateCancelled();
      return false;
    }
    s.stop(`Failed to scaffold apps/${appName}.`);
    cleanupOnFailure(appDir);
    clack.cancel(err?.message ?? String(err));
    process.exit(1);
  }

  if (showOutro) {
    clack.outro(
      [
        `Added apps/${appName} to ${path.resolve(workspace.workspaceRoot)}.`,
        ``,
        ...npmInvocationNote(),
        `  pnpm install`,
        `  pnpm dev`,
        ``,
        `The workspace gateway will serve this app at /${appName}.`,
      ].join("\n"),
    );
  }
  return true;
}

async function createStandaloneApp(
  name: string | undefined,
  opts: CreateAppOptions | undefined,
  clack: typeof import("@clack/prompts"),
): Promise<void> {
  clack.intro("Create a new standalone agent-native app");

  name = await promptNameIfMissing(name, clack, "app", "my-app");

  const targetDir = resolveScaffoldTarget(name, opts?.inPlace, clack);

  let template =
    opts?.template && !opts.template.includes(",") ? opts.template : undefined;
  if (!template) {
    const picked = await clack.select({
      message: "Which template would you like to use?",
      options: standaloneTemplatePromptOptions(),
    });
    if (clack.isCancel(picked)) {
      clack.cancel("Cancelled.");
      process.exit(0);
    }
    template = picked as string;
  }
  template = normalizeTemplateName(template);
  if (template === COMMUNITY_OPTION.name) {
    template = await promptCommunityTemplate(clack);
  }
  noteCreateTemplates(
    [template],
    template === "headless" ? "headless" : "standalone",
  );

  const s = clack.spinner();
  showCommunityTemplateTrustNote(template, clack);
  noteCreateStep("scaffold");
  const includedAppName =
    template === "headless"
      ? "Headless"
      : titleCase(normalizeTemplateName(template));
  const willDownload =
    template !== "headless" &&
    (isCommunityTemplateSelection(template) ||
      !findLocalTemplate(normalizeTemplateName(template)));
  s.start(
    template === "headless"
      ? "Scaffolding the headless agent app..."
      : willDownload
        ? (communityTemplateDownloadMessage(template) ??
          `Downloading the ${template} template from GitHub...`)
        : `Scaffolding the ${titleCase(template)} template...`,
  );
  let includedApp = includedAppName;
  try {
    const resolution = await scaffoldAppTemplate(
      targetDir,
      template,
      communityScaffoldOptions(
        clack,
        "standalone",
        name,
        undefined,
        opts?._communityAppPicker,
      ),
    );
    includedApp =
      sanitizeTerminalLabel(resolution.sourceIdentity?.appTitle ?? "") ||
      (resolution.communityTemplate?.app ?? includedApp);
    s.message(`Configuring ${name}...`);
    postProcessStandalone(name, targetDir, template, resolution);
    s.stop("App created!");
  } catch (err: any) {
    if (err instanceof CreateWizardCancelledError) {
      s.stop("Cancelled.");
      cleanupOnFailure(targetDir);
      clack.outro("Cancelled. No files were created.");
      noteCreateCancelled();
      return;
    }
    s.stop("Failed to create app.");
    cleanupOnFailure(targetDir);
    clack.cancel(err?.message ?? String(err));
    process.exit(1);
  }

  noteCreateStep("finish");
  finalizeScaffold(targetDir, opts?.inPlace);
  const projectPath = opts?.inPlace ? process.cwd() : path.resolve(targetDir);
  const changeDirectory = opts?.inPlace ? "." : name;

  if (template === "headless") {
    clack.outro(
      [
        "Headless app ready",
        `Path: ${projectPath}`,
        "Included: Headless",
        ...npmInvocationNote(),
        "Next:",
        "",
        `  cd ${changeDirectory}`,
        "  pnpm install",
        "  pnpm action hello --name Builder",
        `  pnpm agent "Call hello for Builder"`,
      ].join("\n"),
    );
  } else {
    clack.outro(
      [
        "Standalone app ready",
        `Path: ${projectPath}`,
        `Included: ${includedApp}`,
        ...npmInvocationNote(),
        "Next:",
        "",
        `  cd ${changeDirectory}`,
        "  pnpm install",
        "  pnpm dev",
      ].join("\n"),
    );
  }
}

function standaloneTemplatePromptOptions() {
  return [
    {
      value: HEADLESS_OPTION.name,
      label: HEADLESS_OPTION.label,
      hint: HEADLESS_OPTION.hint,
    },
    ...onRampFirst(coreTemplates())
      .filter((t) => t.name !== HEADLESS_OPTION.name)
      .map((t) => ({
        value: t.name,
        label: t.label,
        hint: t.hint,
      })),
    {
      value: COMMUNITY_OPTION.name,
      label: COMMUNITY_OPTION.label,
      hint: COMMUNITY_OPTION.hint,
    },
  ];
}

function cleanupOnFailure(targetDir: string): void {
  try {
    if (fs.existsSync(targetDir)) {
      fs.rmSync(targetDir, { recursive: true, force: true });
    }
  } catch {
    // Ignore — original error is more useful than a cleanup failure.
  }
}

function finalizeScaffold(scaffoldDir: string, inPlace?: boolean): void {
  if (!inPlace) {
    tryGitInitUnlessRepo(scaffoldDir);
    return;
  }
  const dest = process.cwd();
  try {
    copyDir(scaffoldDir, dest, undefined, { skipExisting: true });
  } finally {
    cleanupOnFailure(scaffoldDir);
  }
  tryGitInitUnlessRepo(dest);
}

function tryGitInitUnlessRepo(dir: string): void {
  if (discoverEnclosingRepo(dir).state !== "outside") return;
  tryGitInit(dir);
}

const GIT_REPO_LOCATION_ENV = [
  "GIT_ALTERNATE_OBJECT_DIRECTORIES",
  "GIT_COMMON_DIR",
  "GIT_DIR",
  "GIT_GRAFT_FILE",
  "GIT_IMPLICIT_WORK_TREE",
  "GIT_INDEX_FILE",
  "GIT_INTERNAL_SUPER_PREFIX",
  "GIT_NAMESPACE",
  "GIT_NO_REPLACE_OBJECTS",
  "GIT_OBJECT_DIRECTORY",
  "GIT_PREFIX",
  "GIT_QUARANTINE_PATH",
  "GIT_REPLACE_REF_BASE",
  "GIT_SHALLOW_FILE",
  "GIT_WORK_TREE",
];

function envWithoutRepoOverrides(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  for (const key of GIT_REPO_LOCATION_ENV) delete env[key];
  return env;
}

type RepoDiscovery =
  | { state: "inside"; root: string }
  | { state: "outside" }
  | { state: "unknown"; reason: string };

function discoverEnclosingRepo(dir: string): RepoDiscovery {
  const result = spawnSync("git", ["rev-parse", "--show-toplevel"], {
    cwd: dir,
    encoding: "utf8",
    env: { ...envWithoutRepoOverrides(), LC_ALL: "C" },
  });
  if (result.error) return { state: "unknown", reason: result.error.message };
  if (result.status === 0) {
    const root = result.stdout.trim();
    return root
      ? { state: "inside", root }
      : { state: "unknown", reason: "git reported no toplevel" };
  }
  const stderr = (result.stderr ?? "").trim();
  if (/not a git repository/i.test(stderr)) return { state: "outside" };
  return { state: "unknown", reason: stderr || `git exited ${result.status}` };
}

export interface ScaffoldTemplateResolution {
  templateRef?: string;
  templateSource?: "github" | "bundled" | "local-checkout";
  sourceIdentity?: ScaffoldSourceIdentity;
  communityTemplate?: {
    source: string;
    ref: string;
    app?: string;
  };
}

interface ScaffoldSourceIdentity {
  appName: string;
  appTitle: string;
}

interface ScaffoldAppTemplateOptions {
  shape?: "standalone" | "workspace";
  destinationAppName?: string;
  targetWorkspaceCoreName?: string;
  selectCommunityWorkspaceApp?: (
    apps: CommunityWorkspaceAppOption[],
  ) => Promise<string>;
}

export interface ScaffoldProvenance extends ScaffoldTemplateResolution {
  shape?: "workspace" | "standalone";
}

async function scaffoldAppTemplate(
  targetDir: string,
  template: string,
  options: ScaffoldAppTemplateOptions = {},
): Promise<ScaffoldTemplateResolution> {
  fs.mkdirSync(path.dirname(targetDir), { recursive: true });

  let resolved = normalizeTemplateName(template);

  if (resolved === "headless") {
    const packageRoot = path.resolve(__dirname, "../..");
    const headlessDir = path.join(packageRoot, "src/templates/headless");
    if (!fs.existsSync(headlessDir)) {
      throw new Error(
        `Headless template not found at ${headlessDir}. Is the package installed correctly?`,
      );
    }
    copyDir(headlessDir, targetDir);
    return {
      templateSource: "bundled",
      templateRef: getGitHubTemplateRefCandidates()[0],
    };
  }

  const community = parseCommunityTemplateSelection(resolved, false);
  if (community) {
    const stagingDir = path.join(
      path.dirname(targetDir),
      `.agent-native-community-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    );
    try {
      const ref = await downloadGitHubRepo(
        community.repo,
        stagingDir,
        community.ref,
      );
      const source = await resolveCommunityTemplateSource(
        stagingDir,
        community,
        options,
      );
      copyDir(source.sourceDir, targetDir);
      if (source.workspaceRoot) {
        normalizeCommunityWorkspaceAppDependencies(
          targetDir,
          source.workspaceRoot,
          {
            shape: options.shape,
            destinationAppName:
              options.destinationAppName ?? path.basename(targetDir),
            targetWorkspaceCoreName: options.targetWorkspaceCoreName,
            sourceIdentity: source.sourceIdentity,
          },
        );
      }
      return {
        templateSource: "github",
        templateRef: ref,
        sourceIdentity: source.sourceIdentity,
        communityTemplate: {
          source: `https://github.com/${community.repo}`,
          ref,
          ...(source.app ? { app: source.app } : {}),
        },
      };
    } finally {
      fs.rmSync(stagingDir, { recursive: true, force: true });
    }
  }

  const sourceTemplate = templateSourceName(resolved);
  const localTemplate = findLocalTemplate(sourceTemplate);
  if (
    !getTemplate(resolved) &&
    !isLocalWorkspaceTemplate(resolved, localTemplate)
  ) {
    throw new Error(
      `Unknown template "${template}". Known first-party templates: ${allTemplateNames().join(", ")}. For a community template, use community:owner/repo.`,
    );
  }

  if (localTemplate) {
    copyTemplateTree(localTemplate, targetDir);
    removeWorkspaceOnlyTemplateWiring(targetDir);
    return {
      templateSource: localTemplateSourceKind(localTemplate),
      templateRef: getGitHubTemplateRefCandidates()[0],
    };
  }
  const templateRef = await downloadGitHubSubdir(
    REPO,
    `${TEMPLATES_DIR}/${sourceTemplate}`,
    targetDir,
  );
  removeWorkspaceOnlyTemplateWiring(targetDir);
  return { templateSource: "github", templateRef };
}

function removeWorkspaceOnlyTemplateWiring(appDir: string): void {
  const pkgPath = path.join(appDir, "package.json");
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
  let changed = false;
  for (const [dependency, files] of Object.entries(
    WORKSPACE_ONLY_TEMPLATE_WIRING,
  )) {
    const dependencyTypes = (
      ["dependencies", "devDependencies", "peerDependencies"] as const
    ).filter((depType) => pkg[depType]?.[dependency] !== undefined);
    if (dependencyTypes.length === 0) continue;
    for (const depType of dependencyTypes) delete pkg[depType][dependency];
    for (const file of files) fs.rmSync(path.join(appDir, file));
    changed = true;
  }
  if (changed) fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
  removeMonorepoOnlyTestFiles(appDir);
}

const SOURCE_FILE = /\.[cm]?tsx?$/;
const RELATIVE_SPECIFIER =
  /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*|\bvi\.(?:mock|doMock|importActual)\s*\(\s*)["'](\.{1,2}\/[^"']+)["']/g;
// Any quoted relative path, such as Playwright's `globalSetup: "./setup.ts"`.
const RELATIVE_PATH_LITERAL = /["'](\.{1,2}\/[^"'\s]+)["']/g;

function isTestOnlyPath(relPath: string): boolean {
  const parts = relPath.split(path.sep);
  return (
    /\.(?:spec|test|test-fixture)\.[cm]?tsx?$/.test(relPath) ||
    parts.includes("e2e") ||
    parts[0] === "scripts" ||
    /^playwright\.config\.[cm]?ts$/.test(path.basename(relPath))
  );
}

function listSourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) listSourceFiles(full, out);
    else if (entry.isFile() && SOURCE_FILE.test(entry.name)) out.push(full);
  }
  return out;
}

function sourceFileCandidates(resolved: string): string[] {
  const stem = resolved.replace(/\.[cm]?jsx?$/, "");
  return [
    resolved,
    ...[".ts", ".tsx", ".mts", ".cts"].map((ext) => stem + ext),
    path.join(resolved, "index.ts"),
    path.join(resolved, "index.tsx"),
  ];
}

// First-party template tests and scripts may import sibling templates or
// monorepo packages by relative path. Those files cannot resolve outside the
// monorepo, so a scaffold drops them, plus anything that imports them; a
// runtime file doing the same is a template bug and fails the scaffold.
function removeMonorepoOnlyTestFiles(appDir: string): void {
  const root = path.resolve(appDir);
  const files = listSourceFiles(root);
  const imports = new Map<string, string[]>();
  const sources = new Map<string, string>();
  const removed = new Set<string>();
  const appPath = (file: string) =>
    path.relative(root, file).split(path.sep).join("/");
  const resolveAll = (file: string, source: string, pattern: RegExp) =>
    [...source.matchAll(pattern)].flatMap(([, specifier]) =>
      specifier ? [path.resolve(path.dirname(file), specifier)] : [],
    );
  for (const file of files) {
    const source = fs.readFileSync(file, "utf-8");
    if (
      resolveAll(file, source, RELATIVE_SPECIFIER).some((target) =>
        path.relative(root, target).startsWith(".."),
      )
    ) {
      removed.add(file);
    }
    imports.set(file, resolveAll(file, source, RELATIVE_PATH_LITERAL));
    sources.set(file, source);
  }
  let grew = removed.size > 0;
  while (grew) {
    grew = false;
    for (const [file, specifiers] of imports) {
      if (removed.has(file)) continue;
      // Tests and scripts spawn entrypoints named from the app root, e.g.
      // "scripts/x.ts"; app code may list such paths as plain data.
      const source = sources.get(file) ?? "";
      if (
        specifiers.some((target) =>
          sourceFileCandidates(target).some((candidate) =>
            removed.has(candidate),
          ),
        ) ||
        (isTestOnlyPath(path.relative(root, file)) &&
          [...removed].some((gone) => source.includes(appPath(gone))))
      ) {
        removed.add(file);
        grew = true;
      }
    }
  }
  const runtime = [...removed]
    .map((file) => path.relative(root, file))
    .filter((relPath) => !isTestOnlyPath(relPath));
  if (runtime.length > 0) {
    throw new Error(
      `Template source imports files outside the app, so it cannot run once scaffolded: ${runtime.join(", ")}`,
    );
  }
  removeScriptsRunningRemovedFiles(root, [...removed].map(appPath));
  for (const file of removed) fs.rmSync(file);
}

// Scripts the app needs to install, build, or run; dev tooling may be dropped.
const APP_LIFECYCLE_SCRIPT =
  /^(?:pre|post)?(?:install|prepare|build|dev|start)$/;

function removeScriptsRunningRemovedFiles(
  appDir: string,
  removedPaths: string[],
): void {
  const pkgPath = path.join(appDir, "package.json");
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
  const scripts: Record<string, string> = pkg.scripts ?? {};
  const dangling = Object.entries(scripts).filter(([, command]) =>
    removedPaths.some((removedPath) => command.includes(removedPath)),
  );
  if (dangling.length === 0) return;
  const lifecycle = dangling.filter(([name]) =>
    APP_LIFECYCLE_SCRIPT.test(name),
  );
  if (lifecycle.length > 0) {
    throw new Error(
      `Template ${lifecycle.map(([name]) => `"${name}"`).join(", ")} script runs a file that imports outside the app, so it cannot run once scaffolded.`,
    );
  }
  for (const [name] of dangling) delete scripts[name];
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
}

/** Copies a bundled template's source tree, resolving template layers. */
function copyTemplateTree(templateDir: string, dest: string): void {
  const layer = readTemplateLayer(templateDir);
  if (!layer) {
    copyDir(templateDir, dest);
    return;
  }
  const base = findLocalTemplate(layer.base);
  if (!base) {
    throw new Error(
      `No local copy of "${layer.base}", the base of ${templateDir}.`,
    );
  }
  copyTemplateTree(base, dest);
  applyTemplateLayer(templateDir, layer, dest);
}

// A bundled layer (template-layer.json) installs its base template's
// dependencies, so it needs the same workspace overrides as that base.
function firstPartyBaseTemplate(templateName: string): string {
  const local = findLocalTemplate(templateName);
  return (local && readTemplateLayer(local)?.base) || templateName;
}

function localTemplateSourceKind(
  localTemplate: string,
): "bundled" | "local-checkout" {
  const packageRoot = path.resolve(__dirname, "../..");
  const rel = path.relative(packageRoot, path.resolve(localTemplate));
  return rel && !rel.startsWith("..") && !path.isAbsolute(rel)
    ? "bundled"
    : "local-checkout";
}

function templateSourceName(name: string): string {
  if (name === "starter") return "chat";
  return name;
}

function isLocalWorkspaceTemplate(
  name: string,
  templateDir: string | undefined,
): boolean {
  if (!templateDir) return false;
  const registry = path.resolve(
    templateDir,
    "../../.agent-native/local-templates.json",
  );
  if (!fs.existsSync(registry)) return false;
  const data = JSON.parse(fs.readFileSync(registry, "utf8"));
  if (
    !Array.isArray(data?.templates) ||
    !data.templates.every((entry: unknown) => typeof entry === "string")
  ) {
    throw new Error(`Invalid local template registry: ${registry}`);
  }
  return data.templates.includes(name);
}

function findLocalTemplate(name: string): string | undefined {
  return findLocalTemplateFrom(path.resolve(__dirname), name);
}

function findLocalTemplateFrom(
  startDir: string,
  name: string,
): string | undefined {
  let dir = path.resolve(startDir);
  for (let i = 0; i < 10; i++) {
    for (const templatesDir of ["templates", "src/templates"]) {
      const candidate = path.join(dir, templatesDir, name);
      if (fs.existsSync(path.join(candidate, "package.json"))) {
        return candidate;
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return undefined;
}

function normalizeTemplateName(template: string): string {
  if (template === "blank") return "headless";
  if (template === "image" || template === "images" || template === "asset") {
    return "assets";
  }
  const community = parseCommunityTemplateSelection(template, false);
  if (community) return community.canonical;
  return template;
}

interface CommunityTemplateSelection {
  repo: string;
  app?: string;
  ref?: string;
  canonical: string;
}

function parseCommunityTemplateSelection(
  selection: string,
): CommunityTemplateSelection;
function parseCommunityTemplateSelection(
  selection: string,
  required: true,
): CommunityTemplateSelection;
function parseCommunityTemplateSelection(
  selection: string,
  required: false,
): CommunityTemplateSelection | undefined;
function parseCommunityTemplateSelection(
  selection: string,
  required = true,
): CommunityTemplateSelection | undefined {
  const value = selection.trim();
  let raw: string | undefined;
  if (value.startsWith("community:")) {
    raw = value.slice("community:".length).trim();
  } else if (value.startsWith("github:")) {
    raw = value.slice("github:".length).trim();
  } else if (value.startsWith("https://github.com/")) {
    raw = value;
  } else {
    if (!required) return undefined;
    throw new ValidationError(
      `Invalid community template "${selection}". Use community:owner/repo, optionally with #branch, #tag, or #commit.`,
    );
  }

  if (!raw) {
    throw new ValidationError(
      "A community template repository is required. Use owner/repo or a GitHub URL.",
    );
  }

  let repo: string;
  let app: string | undefined;
  let ref: string | undefined;
  if (raw.includes("://")) {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      throw new ValidationError(
        `Invalid GitHub repository URL "${raw}". Expected https://github.com/owner/repo.`,
      );
    }
    const parts = url.pathname.split("/").filter(Boolean);
    if (
      url.protocol !== "https:" ||
      url.hostname !== "github.com" ||
      url.port ||
      url.username ||
      url.password ||
      parts.length !== 2
    ) {
      throw new ValidationError(
        `Invalid GitHub repository URL "${raw}". Expected https://github.com/owner/repo with an optional #ref.`,
      );
    }
    repo = `${parts[0]}/${parts[1]!.replace(/\.git$/, "")}`;
    app = parseCommunityAppSearchParams(url.searchParams, raw);
    if (url.hash.length > 1) {
      try {
        ref = decodeURIComponent(url.hash.slice(1));
      } catch {
        throw new ValidationError(`Invalid encoded Git ref in "${raw}".`);
      }
    }
  } else {
    const hash = raw.indexOf("#");
    const beforeHash = hash === -1 ? raw : raw.slice(0, hash);
    const query = beforeHash.indexOf("?");
    repo = (query === -1 ? beforeHash : beforeHash.slice(0, query)).replace(
      /\.git$/,
      "",
    );
    if (query !== -1) {
      app = parseCommunityAppSearchParams(
        new URLSearchParams(beforeHash.slice(query + 1)),
        raw,
      );
    }
    ref = hash === -1 ? undefined : raw.slice(hash + 1);
  }

  validateRepoName(repo);
  if (app !== undefined) validateCommunityAppSelector(app);
  if (ref !== undefined) validateGitRef(ref);
  return {
    repo,
    ...(app ? { app } : {}),
    ...(ref ? { ref } : {}),
    canonical: `community:${repo}${app ? `?app=${app}` : ""}${ref ? `#${ref}` : ""}`,
  };
}

function parseCommunityAppSearchParams(
  params: URLSearchParams,
  source: string,
): string | undefined {
  const entries = [...params.entries()];
  if (entries.length === 0) return undefined;
  if (entries.length !== 1 || entries[0]?.[0] !== "app" || !entries[0][1]) {
    throw new ValidationError(
      `Invalid community template selector in "${source}". Only ?app=<app-name> is supported.`,
    );
  }
  return entries[0][1];
}

function validateCommunityAppSelector(app: string): void {
  if (app === "dispatch") {
    throw new ValidationError(
      "Dispatch cannot be installed from a community workspace.",
    );
  }
  const error = getWorkspaceAppIdValidationError(app);
  if (error) throw new ValidationError(error);
}

function isCommunityTemplateSelection(selection: string): boolean {
  return parseCommunityTemplateSelection(selection, false) !== undefined;
}

function parseCommunityPromptValue(value: string): CommunityTemplateSelection {
  const trimmed = value.trim();
  const selection =
    trimmed.startsWith("community:") ||
    trimmed.startsWith("github:") ||
    trimmed.startsWith("https://github.com/")
      ? trimmed
      : `community:${trimmed}`;
  return parseCommunityTemplateSelection(selection);
}

function validateGitRef(ref: string): void {
  if (
    !ref ||
    !/^[a-zA-Z0-9][a-zA-Z0-9._/+-]*$/.test(ref) ||
    ref.includes("..") ||
    ref.includes("//") ||
    ref.includes("@{") ||
    ref.endsWith("/") ||
    ref.endsWith(".") ||
    ref.split("/").some((part) => !part || part.endsWith(".lock"))
  ) {
    throw new ValidationError(
      `Invalid Git ref "${ref}". Use a branch, tag, or commit SHA without spaces or Git ref control characters.`,
    );
  }
}

function communityTemplateTrustMessage(selection: string): string | undefined {
  const community = parseCommunityTemplateSelection(selection, false);
  if (!community) return undefined;
  return [
    `${community.repo} is third-party code and is not reviewed or maintained by Agent-Native.`,
    "The CLI downloads source only; it does not install dependencies or run template scripts.",
    "Review the generated files before running pnpm install.",
    community.ref
      ? `Requested ref: ${community.ref}`
      : "No ref supplied; the CLI will try main, then master.",
  ].join("\n");
}

function communityTemplateDownloadMessage(
  selection: string,
): string | undefined {
  const community = parseCommunityTemplateSelection(selection, false);
  return community
    ? `Downloading community template ${community.repo} from GitHub...`
    : undefined;
}

function showCommunityTemplateTrustNote(
  selection: string,
  clack: typeof import("@clack/prompts"),
): void {
  const message = communityTemplateTrustMessage(selection);
  if (message) clack.note(message, "Community template — review before use");
}

function findLocalPackage(name: string): string | undefined {
  let dir = path.resolve(__dirname);
  for (let i = 0; i < 10; i++) {
    const candidate = path.join(dir, "packages", name);
    if (fs.existsSync(path.join(candidate, "package.json"))) {
      return candidate;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return undefined;
}

function runNpm(args: string[], options: ExecFileSyncOptions): void {
  const [command, commandArgs, shell, shimEnv] = shimSpawnTarget("npm", args);
  execFileSync(command, commandArgs, {
    ...options,
    shell,
    ...(shimEnv
      ? { env: { ...(options.env ?? process.env), ...shimEnv } }
      : {}),
  });
}

function localPackageTarball(packageDir: string): string {
  const cached = localPackageTarballs.get(packageDir);
  if (cached) return cached;

  ensureLocalPackageBuildOutputs(packageDir);

  const packDir = fs.mkdtempSync(
    path.join(os.tmpdir(), "agent-native-local-package-"),
  );
  const npmCacheDir = path.join(packDir, "npm-cache");
  runNpm(["pack", "--ignore-scripts", "--pack-destination", packDir], {
    cwd: packageDir,
    env: {
      ...process.env,
      npm_config_cache: npmCacheDir,
      npm_config_ignore_scripts: "true",
    },
    stdio: "ignore",
  });

  const tarballs = fs
    .readdirSync(packDir)
    .filter((entry) => entry.endsWith(".tgz"));
  if (tarballs.length !== 1) {
    throw new Error(
      `Expected one packed local package artifact in ${packDir}, found ${tarballs.length}.`,
    );
  }

  const rawTarball = path.join(packDir, tarballs[0]!);
  const unpackDir = fs.mkdtempSync(
    path.join(os.tmpdir(), "agent-native-local-package-unpack-"),
  );
  execFileSync(resolveTarExecutable(), ["-xzf", rawTarball, "-C", unpackDir], {
    stdio: "pipe",
  });
  rewritePublishedPackageManifest(
    path.join(unpackDir, "package", "package.json"),
  );

  const repackDir = fs.mkdtempSync(
    path.join(os.tmpdir(), "agent-native-local-package-repack-"),
  );
  const repackNpmCacheDir = path.join(repackDir, "npm-cache");
  runNpm(["pack", "--ignore-scripts", "--pack-destination", repackDir], {
    cwd: path.join(unpackDir, "package"),
    env: {
      ...process.env,
      npm_config_cache: repackNpmCacheDir,
      npm_config_ignore_scripts: "true",
    },
    stdio: "ignore",
  });
  const repackedTarballs = fs
    .readdirSync(repackDir)
    .filter((entry) => entry.endsWith(".tgz"));
  if (repackedTarballs.length !== 1) {
    throw new Error(
      `Expected one repacked local package artifact in ${repackDir}, found ${repackedTarballs.length}.`,
    );
  }

  const tarball = pathToFileURL(
    path.join(repackDir, repackedTarballs[0]!),
  ).href;
  localPackageTarballs.set(packageDir, tarball);
  return tarball;
}

interface LocalPackageManifest {
  name?: unknown;
  main?: unknown;
  types?: unknown;
  exports?: unknown;
  scripts?: { build?: unknown };
}

function collectLocalPackageBuildOutputs(
  value: unknown,
  outputs: Set<string>,
): void {
  if (typeof value === "string") {
    if (value.startsWith("./dist/") && !value.includes("*")) {
      outputs.add(value.slice(2));
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectLocalPackageBuildOutputs(item, outputs);
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const item of Object.values(value)) {
    collectLocalPackageBuildOutputs(item, outputs);
  }
}

function ensureLocalPackageBuildOutputs(packageDir: string): void {
  const packageJsonPath = path.join(packageDir, "package.json");
  const packageJson = JSON.parse(
    fs.readFileSync(packageJsonPath, "utf-8"),
  ) as LocalPackageManifest;
  const outputs = new Set<string>();
  collectLocalPackageBuildOutputs(packageJson.main, outputs);
  collectLocalPackageBuildOutputs(packageJson.types, outputs);
  collectLocalPackageBuildOutputs(packageJson.exports, outputs);
  const missing = [...outputs].filter(
    (output) => !fs.existsSync(path.join(packageDir, output)),
  );
  if (missing.length === 0) return;

  if (typeof packageJson.scripts?.build !== "string") {
    throw new Error(
      `Cannot pack local package ${String(packageJson.name ?? packageDir)} because ${missing.join(
        ", ",
      )} is missing and package.json has no build script.`,
    );
  }

  const npmCacheDir = fs.mkdtempSync(
    path.join(os.tmpdir(), "agent-native-local-package-build-cache-"),
  );
  try {
    runNpm(["run", "build"], {
      cwd: packageDir,
      encoding: "utf-8",
      env: { ...process.env, npm_config_cache: npmCacheDir },
      stdio: "pipe",
    });
  } catch (cause) {
    throw new Error(
      `Could not build local package ${String(packageJson.name ?? packageDir)} before packing it.`,
      { cause },
    );
  }

  const stillMissing = missing.filter(
    (output) => !fs.existsSync(path.join(packageDir, output)),
  );
  if (stillMissing.length > 0) {
    throw new Error(
      `Local package ${String(packageJson.name ?? packageDir)} built without producing ${stillMissing.join(
        ", ",
      )}.`,
    );
  }
}

function rewritePublishedPackageManifest(manifestPath: string): void {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8")) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
  };
  const catalogs = loadCatalog();

  for (const dependencyType of [
    "dependencies",
    "devDependencies",
    "peerDependencies",
  ] as const) {
    const dependencies = manifest[dependencyType];
    if (!dependencies) continue;
    for (const [name, specifier] of Object.entries(dependencies)) {
      if (specifier === "catalog:") {
        const version = catalogs[name];
        if (!version) {
          throw new Error(
            `Cannot resolve catalog dependency ${name} while linking a local package.`,
          );
        }
        dependencies[name] = version;
        continue;
      }
      if (specifier.startsWith("workspace:")) {
        dependencies[name] = resolvePublishedWorkspaceSpecifier(
          name,
          specifier.slice("workspace:".length),
        );
      }
    }
  }

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
}

function resolvePublishedWorkspaceSpecifier(
  packageName: string,
  workspaceSpecifier: string,
): string {
  if (workspaceSpecifier && !["*", "^", "~"].includes(workspaceSpecifier)) {
    return workspaceSpecifier;
  }

  const localPackage = findLocalPackage(packageName);
  if (!localPackage) return "*";
  try {
    const packageJson = JSON.parse(
      fs.readFileSync(path.join(localPackage, "package.json"), "utf-8"),
    ) as { version?: unknown };
    const version =
      typeof packageJson.version === "string" ? packageJson.version : null;
    if (!version) return "*";
    if (workspaceSpecifier === "^" || workspaceSpecifier === "~") {
      return `${workspaceSpecifier}${version}`;
    }
    return version;
  } catch {
    return "*";
  }
}

function ensureWorkspaceDrizzleDependency(workspaceRoot: string): void {
  const packageJsonPath = path.join(workspaceRoot, "package.json");
  const pkg = JSON.parse(fs.readFileSync(packageJsonPath, "utf-8"));
  if (!pkg || typeof pkg !== "object" || Array.isArray(pkg)) {
    throw new Error(`${packageJsonPath} must contain a JSON object`);
  }
  pkg.dependencies ??= {};
  if (typeof pkg.dependencies !== "object" || Array.isArray(pkg.dependencies)) {
    throw new Error(`${packageJsonPath} has an invalid dependencies object`);
  }
  pkg.dependencies["drizzle-orm"] ??= DRIZZLE_DEPENDENCY_VERSION;
  fs.writeFileSync(packageJsonPath, JSON.stringify(pkg, null, 2) + "\n");
}

async function scaffoldRequiredPackages(
  templateNames: string[],
  workspaceRoot: string,
): Promise<void> {
  const needed = new Set<string>();
  for (const t of templateNames) {
    const meta = getTemplate(t);
    if (meta?.requiredPackages) {
      for (const p of meta.requiredPackages) needed.add(p);
    }
  }

  for (const pkgName of needed) {
    const targetDir = path.join(workspaceRoot, "packages", pkgName);
    if (fs.existsSync(targetDir)) continue;

    fs.mkdirSync(path.join(workspaceRoot, "packages"), { recursive: true });

    const localPkg = findLocalPackage(pkgName);
    if (localPkg) {
      copyDir(localPkg, targetDir);
    } else {
      await downloadGitHubSubdir(REPO, `packages/${pkgName}`, targetDir);
    }

    const pkgJsonPath = path.join(targetDir, "package.json");
    if (fs.existsSync(pkgJsonPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, "utf-8"));
        for (const depType of [
          "dependencies",
          "devDependencies",
          "peerDependencies",
        ] as const) {
          const deps = pkg[depType];
          if (!deps) continue;
          for (const [key, val] of Object.entries(deps)) {
            if (
              typeof val === "string" &&
              val.startsWith("workspace:") &&
              key === "@agent-native/core"
            ) {
              deps[key] = getCoreDependencyVersion();
            }
            if (
              typeof val === "string" &&
              val.startsWith("workspace:") &&
              key === "@agent-native/toolkit"
            ) {
              deps[key] = getToolkitDependencyVersion();
            }
          }
        }
        if (
          pkg.scripts &&
          typeof pkg.scripts.build === "string" &&
          !pkg.scripts.prepare
        ) {
          pkg.scripts.prepare = "npm run build";
        }
        fs.writeFileSync(pkgJsonPath, JSON.stringify(pkg, null, 2) + "\n");
      } catch {}
    }
  }

  if (needed.size > 0) {
    const rootPkgPath = path.join(workspaceRoot, "package.json");
    if (fs.existsSync(rootPkgPath)) {
      try {
        const rootPkg = JSON.parse(fs.readFileSync(rootPkgPath, "utf-8"));
        rootPkg.scripts = rootPkg.scripts ?? {};
        const builds = [...needed]
          .map((n) => `pnpm --filter ./packages/${n} build`)
          .join(" && ");
        const existing = rootPkg.scripts.postinstall;
        if (existing) {
          if (!existing.includes(builds)) {
            rootPkg.scripts.postinstall = `${existing} && ${builds}`;
          }
        } else {
          rootPkg.scripts.postinstall = builds;
        }
        fs.writeFileSync(rootPkgPath, JSON.stringify(rootPkg, null, 2) + "\n");
      } catch {}
    }
  }
}

const AGENT_NATIVE_DOCTOR = "agent-native doctor";
const AGENT_NATIVE_DOCTOR_STRICT = `${AGENT_NATIVE_DOCTOR} --strict`;
const GUARDED_VERIFICATION_MARKER = "Guarded verification";
const GUARDED_VERIFICATION_GUIDANCE =
  "- Guarded verification: run `pnpm agent-native:doctor`; fix findings before done.\n";

function ensureAppQualityScaffold(
  appDir: string,
  appName: string,
  templateName: string | undefined,
): void {
  if (!fs.existsSync(path.join(appDir, "app"))) return;

  const designPath = path.join(appDir, "DESIGN.md");
  if (!fs.existsSync(designPath)) {
    fs.writeFileSync(
      designPath,
      [
        `# ${appTitleForScaffold(appName)} design contract`,
        "",
        "Start with the scaffold's semantic tokens, typography, and spacing.",
        "Record the selected patterns, interaction and route map, shortcuts,",
        "and populated, empty, pending, narrow, error, and offline states.",
        "",
        "## UX decisions",
        "",
        "Compare two or three concrete options. Record the chosen direction,",
        "rejected alternatives, and how the riskiest assumption will be checked.",
        "",
      ].join("\n"),
    );
  }

  const agentsPath = path.join(appDir, "AGENTS.md");
  if (isChatOnRampTemplate(templateName)) {
    const instructions = fs.readFileSync(agentsPath, "utf8");
    fs.writeFileSync(
      agentsPath,
      instructions.replace(
        /^Use `adding-a-feature` for functional .*Skip production build and extra test suites\.$/m,
        "Use `adding-a-feature` for functional changes and `frontend-design` for user-facing screens. Run typecheck and doctor before the app quality walkthrough.",
      ),
    );
    wireChatStarterContract(appDir, appName, appTitleForScaffold(appName));
  }
  fs.appendFileSync(
    agentsPath,
    "\n## App quality\n\nApply the five stages in `app-quality-bar` before presenting changed workflows as ready. " +
      "Keep the design decisions in `DESIGN.md` and routing and actions in `app.manifest.ts`. " +
      "Use the 12-row blind visual review and 60-second Playwright walkthrough against the running app.\n",
  );
}

function ensureGuardedScaffold(appDir: string): void {
  const packagePath = path.join(appDir, "package.json");
  if (!fs.existsSync(packagePath)) return;

  const parsedPackage = JSON.parse(fs.readFileSync(packagePath, "utf-8"));
  if (
    !parsedPackage ||
    typeof parsedPackage !== "object" ||
    Array.isArray(parsedPackage)
  ) {
    throw new Error(`${packagePath} must contain a JSON object`);
  }
  const packageJson = parsedPackage as {
    scripts?: Record<string, unknown>;
  } & Record<string, unknown>;
  const existingScripts = packageJson.scripts;
  if (
    existingScripts !== undefined &&
    (!existingScripts ||
      typeof existingScripts !== "object" ||
      Array.isArray(existingScripts))
  ) {
    throw new Error(`${packagePath} has an invalid scripts object`);
  }
  const scripts = existingScripts ?? {};

  const existingNativeDoctor = scripts["agent-native:doctor"];
  scripts["agent-native:doctor"] =
    typeof existingNativeDoctor === "string" &&
    existingNativeDoctor !== AGENT_NATIVE_DOCTOR &&
    !existingNativeDoctor.includes(AGENT_NATIVE_DOCTOR)
      ? `${existingNativeDoctor} && ${AGENT_NATIVE_DOCTOR}`
      : AGENT_NATIVE_DOCTOR;

  if (
    typeof scripts.build === "string" &&
    !/\bagent-native\s+build\b/.test(scripts.build) &&
    !String(scripts.prebuild ?? "").includes(AGENT_NATIVE_DOCTOR_STRICT)
  ) {
    const existingPrebuild =
      typeof scripts.prebuild === "string" ? scripts.prebuild.trim() : "";
    scripts.prebuild = existingPrebuild
      ? `${existingPrebuild} && ${AGENT_NATIVE_DOCTOR_STRICT}`
      : AGENT_NATIVE_DOCTOR_STRICT;
  }
  packageJson.scripts = scripts;
  fs.writeFileSync(packagePath, JSON.stringify(packageJson, null, 2) + "\n");

  const manifestPath = path.join(appDir, "agent-native.json");
  let manifest: Record<string, unknown> = {};
  if (fs.existsSync(manifestPath)) {
    const parsedManifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    if (
      !parsedManifest ||
      typeof parsedManifest !== "object" ||
      Array.isArray(parsedManifest)
    ) {
      throw new Error(`${manifestPath} must contain a JSON object`);
    }
    manifest = parsedManifest as Record<string, unknown>;
  }
  const doctor =
    manifest.doctor &&
    typeof manifest.doctor === "object" &&
    !Array.isArray(manifest.doctor)
      ? (manifest.doctor as Record<string, unknown>)
      : {};
  if (typeof doctor.failOnBuild !== "boolean") doctor.failOnBuild = true;
  manifest.doctor = doctor;
  const diagnostics = manifest.diagnostics;
  if (diagnostics === undefined) {
    manifest.diagnostics = { failOnBuild: "hosted" };
  } else if (
    diagnostics &&
    typeof diagnostics === "object" &&
    !Array.isArray(diagnostics)
  ) {
    manifest.diagnostics = { failOnBuild: "hosted", ...diagnostics };
  }
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");

  const agentsPath = path.join(appDir, "AGENTS.md");
  if (fs.existsSync(agentsPath)) {
    const agents = fs.readFileSync(agentsPath, "utf-8");
    if (!agents.includes(GUARDED_VERIFICATION_MARKER)) {
      fs.writeFileSync(
        agentsPath,
        `${agents.trimEnd()}\n\n${GUARDED_VERIFICATION_GUIDANCE}`,
      );
    }
  } else {
    fs.writeFileSync(
      agentsPath,
      `# Agent-Native project instructions\n\n${GUARDED_VERIFICATION_GUIDANCE}`,
    );
    setupAgentSymlinks(appDir);
  }
}

function postProcessStandalone(
  name: string,
  targetDir: string,
  templateName?: string,
  resolution?: ScaffoldTemplateResolution,
): void {
  const appTitle = appTitleForScaffold(name);
  replacePlaceholders(targetDir, name, appTitle);
  applyScaffoldIdentity(
    targetDir,
    name,
    templateName,
    resolution?.sourceIdentity,
  );
  fixPackageJsonName(targetDir, name, templateName, {
    ...resolution,
    shape: "standalone",
  });
  ensureScaffoldEmailBrandingConfig(targetDir, name, templateName);
  ensureScaffoldAppDbSchema(targetDir, name, templateName);
  ensureGuardedScaffold(targetDir);
  ensureAppQualityScaffold(targetDir, name, templateName);
  fixWebManifestName(targetDir, name, templateName, resolution?.sourceIdentity);
  rewriteNetlifyToml(targetDir, name, "standalone");

  for (const base of ["learnings"]) {
    const defaultsFile = path.join(targetDir, `${base}.defaults.md`);
    const targetFile = path.join(targetDir, `${base}.md`);
    if (fs.existsSync(defaultsFile) && !fs.existsSync(targetFile)) {
      fs.copyFileSync(defaultsFile, targetFile);
    }
  }

  renameGitignore(targetDir);

  const catalog = loadCatalog();
  let hasNodePty = false;
  const pkgPath = path.join(targetDir, "package.json");
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
      for (const depType of [
        "dependencies",
        "devDependencies",
        "peerDependencies",
      ] as const) {
        const deps = pkg[depType];
        if (!deps) continue;
        for (const [key, val] of Object.entries(deps)) {
          const exactOverride = STANDALONE_EXACT_DEPENDENCY_OVERRIDES[key];
          if (exactOverride) {
            deps[key] = exactOverride;
          } else if (key === "@agent-native/core") {
            deps[key] = getCoreDependencyVersion();
          } else if (key === "@agent-native/toolkit") {
            deps[key] = getToolkitDependencyVersion();
          } else if (key === "@agent-native/agentkit") {
            deps[key] = getAgentKitDependencyVersion();
          } else if (key === "@agent-native/otel") {
            deps[key] = getOtelDependencyVersion();
          } else if (typeof val === "string" && val.startsWith("workspace:")) {
            deps[key] = key.startsWith("@agent-native/")
              ? releasedFrameworkPackageVersion(key)
              : "latest";
          } else if (typeof val === "string" && val === "catalog:") {
            deps[key] = catalog[key] ?? "latest";
          }
        }
      }
      pkg.dependencies = pkg.dependencies ?? {};
      pkg.dependencies["@electric-sql/pglite"] ??= PGLITE_DEPENDENCY_VERSION;
      pkg.dependencies["drizzle-orm"] ??= DRIZZLE_DEPENDENCY_VERSION;
      pkg.dependencies.postgres ??= POSTGRES_DEPENDENCY_VERSION;
      ensureReactRouterBuildDependencies(pkg);
      hasNodePty = [
        pkg.dependencies,
        pkg.devDependencies,
        pkg.peerDependencies,
        pkg.optionalDependencies,
      ].some((deps) => Boolean(deps?.["node-pty"]));
      fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
      _addConfiguredFeatureDependencies(targetDir);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`Could not finalize ${pkgPath}: ${detail}`, {
        cause: error,
      });
    }
  }

  const wsPath = path.join(targetDir, "pnpm-workspace.yaml");
  const existing = fs.existsSync(wsPath)
    ? fs.readFileSync(wsPath, "utf-8")
    : "";
  const sections: Record<string, Record<string, string>> = {
    allowBuilds: {
      esbuild: "true",
      // Its postinstall downloads the binary. Without this it installs empty
      // and the deploy silently bundles no ffmpeg.
      "ffmpeg-static": "true",
      "node-pty": "true",
      "tesseract.js": "true",
      // Toolkit uses WebGPU in the browser. pnpm 11 needs an explicit
      // decision even for the Node adapter's optional install scripts.
      '"@vgpu/adapter-node"': "false",
      webgpu: "false",
    },
  };
  if (templateName !== "headless") {
    sections.overrides = {
      '"@assistant-ui/store"': '">=0.2.9 <0.2.14"',
      '"@assistant-ui/tap"': '"^0.5.14"',
      nf3: '"0.3.17"',
      '"@react-router/fs-routes>minimatch"': '"10.2.6"',
    };
  }
  const localFrameworkOverrides = getLocalFrameworkPackageOverrides();
  if (Object.keys(localFrameworkOverrides).length > 0) {
    sections.overrides ??= {};
    Object.assign(sections.overrides, localFrameworkOverrides);
  }
  const localRecapCli = localRecapCliOverride();
  if (localRecapCli) {
    sections.overrides ??= {};
    sections.overrides['"@agent-native/recap-cli"'] =
      JSON.stringify(localRecapCli);
  }
  let updated = mergeWorkspaceYamlSections(existing, sections);
  updated = mergeWorkspaceYamlListItems(
    updated,
    "minimumReleaseAgeExclude",
    MINIMUM_RELEASE_AGE_EXCLUDES,
  );
  if (updated !== existing) {
    fs.writeFileSync(wsPath, updated);
  }
  if (hasNodePty) ensureNodePtyBuildDependency(targetDir);

  fixStandaloneTsconfig(targetDir, templateName);

  setupAgentSymlinks(targetDir);
}

export function _addConfiguredFeatureDependencies(
  appDir: string,
  workspaceRoot = appDir,
): void {
  const packageFile = path.join(appDir, "package.json");
  if (!fs.existsSync(packageFile)) return;
  const projectEnvironment = readUpgradeEnvironment(workspaceRoot, appDir, {});
  addConfiguredMigrationDependencies(
    {
      root: workspaceRoot,
      kind: workspaceRoot === appDir ? "standalone" : "workspace",
      packageFiles: [packageFile],
    },
    projectEnvironment,
  );
}

function ensureReactRouterBuildDependencies(pkg: Record<string, any>): void {
  const allDeps = {
    ...pkg.dependencies,
    ...pkg.devDependencies,
    ...pkg.peerDependencies,
  };
  if (
    !allDeps["@react-router/dev"] &&
    !allDeps["react-router"] &&
    !allDeps["@react-router/fs-routes"]
  ) {
    return;
  }

  pkg.dependencies = pkg.dependencies ?? {};
  for (const key of REACT_ROUTER_BUILD_DEPENDENCIES) {
    const existing =
      pkg.dependencies[key] ??
      pkg.devDependencies?.[key] ??
      pkg.peerDependencies?.[key];
    if (!existing) continue;
    pkg.dependencies[key] =
      STANDALONE_EXACT_DEPENDENCY_OVERRIDES[key] ?? existing;
    delete pkg.devDependencies?.[key];
    delete pkg.peerDependencies?.[key];
  }
}

function fixStandaloneTsconfig(targetDir: string, templateName?: string): void {
  const tsconfigPath = path.join(targetDir, "tsconfig.json");
  if (!fs.existsSync(tsconfigPath)) return;
  try {
    const tsconfig = JSON.parse(fs.readFileSync(tsconfigPath, "utf-8")) as {
      compilerOptions?: Record<string, unknown>;
    };
    tsconfig.compilerOptions ??= {};
    const hasUiApp =
      templateName !== "headless" && fs.existsSync(path.join(targetDir, "app"));
    const paths = {
      ...((tsconfig.compilerOptions.paths as Record<string, string[]>) ?? {}),
    };
    paths["*"] ??= ["./*"];
    if (hasUiApp) {
      paths["@/*"] ??= ["./app/*"];
      paths["@shared/*"] ??= ["./shared/*"];
    }
    delete tsconfig.compilerOptions.baseUrl;
    tsconfig.compilerOptions.paths = paths;
    fs.writeFileSync(tsconfigPath, `${JSON.stringify(tsconfig, null, 2)}\n`);
  } catch {}
}

async function promptNameIfMissing(
  name: string | undefined,
  clack: typeof import("@clack/prompts"),
  kind: "workspace" | "app",
  placeholder: string,
): Promise<string> {
  if (name) {
    if (!/^[a-z][a-z0-9-]*$/.test(name)) {
      clack.cancel(
        `Invalid ${kind} name "${name}". Use lowercase letters, numbers, and hyphens.`,
      );
      process.exit(1);
    }
    return name;
  }
  const result = await clack.text({
    message: `What is your ${kind} name?`,
    placeholder,
    validate(value) {
      if (!value)
        return `${kind[0].toUpperCase() + kind.slice(1)} name is required`;
      if (!/^[a-z][a-z0-9-]*$/.test(value)) {
        return "Use lowercase letters, numbers, and hyphens (must start with a letter)";
      }
      if (fs.existsSync(path.resolve(process.cwd(), value))) {
        return `Directory "${value}" already exists`;
      }
    },
  });
  if (clack.isCancel(result)) {
    clack.cancel("Cancelled.");
    process.exit(0);
  }
  return result as string;
}

async function promptTemplatePicker(
  preselected: string[],
  clack: typeof import("@clack/prompts"),
  opts?: {
    defaultTemplates?: string[];
    excludeNames?: string[];
    message?: string;
    preferredFirst?: string[];
    recommendedNames?: string[];
  },
): Promise<string[]> {
  const excluded = new Set(opts?.excludeNames ?? []);
  const orderedTemplates = opts?.preferredFirst
    ? moveTemplatesToFront(coreTemplates(), opts.preferredFirst)
    : onRampFirst(coreTemplates());
  const recommendedNames = new Set(opts?.recommendedNames ?? []);
  const options = orderedTemplates
    .filter((t) => !excluded.has(t.name))
    .map((t) => ({
      value: t.name,
      label: recommendedNames.has(t.name)
        ? `${t.label} (recommended)`
        : t.label,
      hint:
        recommendedNames.has(t.name) && t.name === "dispatch"
          ? "Recommended workspace control plane: secrets, messaging, approvals, and A2A delegation"
          : t.hint,
    }));

  if (options.length === 0) return [];

  const defaults =
    preselected.length > 0
      ? preselected.filter((p) => options.some((o) => o.value === p))
      : opts?.defaultTemplates
        ? opts.defaultTemplates.filter((p) =>
            options.some((o) => o.value === p),
          )
        : options.some((o) => o.value === "chat")
          ? ["chat"]
          : [];

  const baseMessage = opts?.message ?? "Which apps would you like to include?";
  const result = await clack.multiselect({
    message: `${baseMessage}\n  (↑/↓ move · space to toggle · enter to confirm)`,
    options,
    initialValues: defaults,
    required: false,
  });
  if (clack.isCancel(result)) {
    clack.cancel("Cancelled.");
    process.exit(0);
  }
  return result as string[];
}

function parseTemplateList(input?: string): string[] {
  if (!input) return [];
  return input
    .split(",")
    .map((s) => normalizeTemplateName(s.trim()))
    .filter(Boolean);
}

async function listInstalledApps(workspaceRoot: string): Promise<string[]> {
  const { appsDir, includes } =
    await resolveScaffoldWorkspaceAppPaths(workspaceRoot);
  if (!fs.existsSync(appsDir)) return [];
  return fs
    .readdirSync(appsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && includes(e.name))
    .map((e) => e.name);
}

export function detectWorkspace(
  startDir: string,
): { workspaceRoot: string; workspaceCoreName: string } | null {
  let dir = path.resolve(startDir);
  for (let i = 0; i < 20; i++) {
    const pkgPath = path.join(dir, "package.json");
    if (fs.existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
        const wsCore = pkg?.["agent-native"]?.workspaceCore;
        if (typeof wsCore === "string" && wsCore.length > 0) {
          return { workspaceRoot: dir, workspaceCoreName: wsCore };
        }
      } catch {}
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

export { parseWorkspaceScope };

/** @internal — exported for E2E tests */
export {
  mergeWorkspaceYamlSections as _mergeWorkspaceYamlSections,
  scaffoldWorkspaceRoot as _scaffoldWorkspaceRoot,
  mergeWorkspaceYamlListItems as _mergeWorkspaceYamlListItems,
  scaffoldOneAppIntoWorkspace as _scaffoldOneAppIntoWorkspace,
  CreateWizardCancelledError as _CreateWizardCancelledError,
  ensureGuardedScaffold as _ensureGuardedScaffold,
  scaffoldAppTemplate as _scaffoldAppTemplate,
  scaffoldRequiredPackages as _scaffoldRequiredPackages,
  postProcessStandalone as _postProcessStandalone,
  loadCatalog as _loadCatalog,
  fixPackageJsonName as _fixPackageJsonName,
  renameGitignore as _renameGitignore,
  discoverEnclosingRepo as _discoverEnclosingRepo,
  rewriteNetlifyToml as _rewriteNetlifyToml,
  getCoreDependencyVersion as _getCoreDependencyVersion,
  getDispatchDependencyVersion as _getDispatchDependencyVersion,
  getOtelDependencyVersion as _getOtelDependencyVersion,
  getToolkitDependencyVersion as _getToolkitDependencyVersion,
  getAgentKitDependencyVersion as _getAgentKitDependencyVersion,
  prepareLocalWorkspaceOverrides as _prepareLocalWorkspaceOverrides,
  ensureLocalPackageBuildOutputs as _ensureLocalPackageBuildOutputs,
  getCorePackageVersion as _getCorePackageVersion,
  getGitHubTemplateRef as _getGitHubTemplateRef,
  getGitHubTemplateRefCandidates as _getGitHubTemplateRefCandidates,
  findLocalTemplateFrom as _findLocalTemplateFrom,
  workspaceAppNameForTemplateSelection as _workspaceAppNameForTemplateSelection,
  startShapePromptOptions as _startShapePromptOptions,
  standaloneTemplatePromptOptions as _standaloneTemplatePromptOptions,
  parseCommunityTemplateSelection as _parseCommunityTemplateSelection,
  communityTemplateTrustMessage as _communityTemplateTrustMessage,
  communityTemplateTarballUrl as _communityTemplateTarballUrl,
  assertCommunityTemplateRoot as _assertCommunityTemplateRoot,
  assertSafeCommunityArchiveListing as _assertSafeCommunityArchiveListing,
  assertCommunityArchiveLogicalSize as _assertCommunityArchiveLogicalSize,
  validateCommunityArchive as _validateCommunityArchive,
  resolveCommunityTemplateSource as _resolveCommunityTemplateSource,
  discoverCommunityWorkspaceApps as _discoverCommunityWorkspaceApps,
  normalizeCommunityWorkspaceAppDependencies as _normalizeCommunityWorkspaceAppDependencies,
  shouldSkipScaffoldEntry as _shouldSkipScaffoldEntry,
  removeWorkspaceOnlyTemplateWiring as _removeWorkspaceOnlyTemplateWiring,
  tarExtractArgs as _tarExtractArgs,
  extractTarball as _extractTarball,
  materializeArchiveSymlinks as _materializeArchiveSymlinks,
  downloadGitHubSubdir as _downloadGitHubSubdir,
  extractSparseTag as _extractSparseTag,
  findLocalTemplate as _findLocalTemplate,
  templateSourceName as _templateSourceName,
  normalizeTemplateName as _normalizeTemplateName,
  appTitleForScaffold as _appTitleForScaffold,
  replacePlaceholders as _replacePlaceholders,
  rewriteTrackingAppId as _rewriteTrackingAppId,
  rewriteAgentChatAppId as _rewriteAgentChatAppId,
  applyScaffoldIdentity as _applyScaffoldIdentity,
  ensureScaffoldEmailBrandingConfig as _ensureScaffoldEmailBrandingConfig,
  ensureScaffoldAppDbSchema as _ensureScaffoldAppDbSchema,
  fixWebManifestName as _fixWebManifestName,
  copyDir as _copyDir,
  copyTemplateTree as _copyTemplateTree,
  localTemplateSourceKind as _localTemplateSourceKind,
  REPO as _REPO,
  TEMPLATES_DIR as _TEMPLATES_DIR,
};

function validateRepoName(repo: string): void {
  const parts = repo.split("/");
  if (
    !/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo) ||
    parts.some((part) => part === "." || part === "..")
  ) {
    throw new ValidationError(
      `Invalid repository name "${repo}". Expected format: user/repo`,
    );
  }
}

function tarExtractArgs(
  tarPath: string,
  destDir: string,
  options: {
    untrustedCommunityArchive?: boolean;
    additionalExcludes?: string[];
  } = {},
): string[] {
  const excludes = [...new Set(options.additionalExcludes)].flatMap(
    (pattern) => ["--exclude", pattern],
  );
  const safeOwnership = options.untrustedCommunityArchive
    ? ["--no-same-owner", "--no-same-permissions"]
    : [];
  return [
    "xzf",
    tarPath,
    "--strip-components=1",
    ...safeOwnership,
    ...excludes,
    "-C",
    destDir,
  ];
}

interface ArchiveSymlink {
  archivePath: string;
  target: string;
}

interface ExtractedSymlink {
  /** Relative to the extraction directory. */
  path: string;
  target: string;
}

function archiveSymlinksForExtraction(tarPath: string): ArchiveSymlink[] {
  const listing = execFileSync(resolveTarExecutable(), ["tvzf", tarPath], {
    encoding: "utf-8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: TAR_LISTING_MAX_BUFFER,
  });

  return listing.split(/\r?\n/).flatMap((line) => {
    if (!line.startsWith("l")) return [];
    const match = line.match(/\s(\S+)\s+->\s+(\S+)\s*$/);
    return match ? [{ archivePath: match[1]!, target: match[2]! }] : [];
  });
}

function archivePathAfterStrip(archivePath: string): string {
  const parts = archivePath.split("/");
  return parts.length > 1 ? parts.slice(1).join("/") : archivePath;
}

function isPathWithin(root: string, candidate: string): boolean {
  const relative = path.relative(root, candidate);
  return (
    relative === "" ||
    (!relative.startsWith(`..${path.sep}`) &&
      relative !== ".." &&
      !path.isAbsolute(relative))
  );
}

function materializeArchiveSymlinks(
  destDir: string,
  symlinks: ExtractedSymlink[],
): void {
  const links = new Map(symlinks.map((link) => [link.path, link]));
  const active = new Set<string>();

  const materialize = (relativeLinkPath: string): void => {
    const link = links.get(relativeLinkPath);
    if (!link) return;
    if (active.has(relativeLinkPath)) {
      throw new Error(
        `Cannot materialize cyclic archive symlink "${relativeLinkPath}".`,
      );
    }

    const linkPath = path.resolve(destDir, relativeLinkPath);
    if (!isPathWithin(path.resolve(destDir), linkPath)) {
      throw new Error(
        `Cannot materialize archive symlink outside the extraction directory: "${relativeLinkPath}".`,
      );
    }
    if (fs.existsSync(linkPath)) return;

    const resolvedTarget = path.resolve(path.dirname(linkPath), link.target);
    if (!isPathWithin(path.resolve(destDir), resolvedTarget)) {
      throw new Error(
        `Archive symlink "${relativeLinkPath}" points outside the extraction directory.`,
      );
    }
    // Copying a folder into itself recurses until the path is too long.
    if (isPathWithin(resolvedTarget, linkPath)) {
      throw new Error(
        `Archive symlink "${relativeLinkPath}" points at a folder that contains it.`,
      );
    }

    active.add(relativeLinkPath);
    try {
      const targetRelativePath = path.relative(
        path.resolve(destDir),
        resolvedTarget,
      );
      if (links.has(targetRelativePath) && !fs.existsSync(resolvedTarget)) {
        materialize(targetRelativePath);
      }
      if (!fs.existsSync(resolvedTarget)) {
        throw new Error(
          `Archive symlink "${relativeLinkPath}" points to a missing target.`,
        );
      }

      fs.mkdirSync(path.dirname(linkPath), { recursive: true });
      const targetStat = fs.statSync(resolvedTarget);
      if (targetStat.isDirectory()) {
        copyDir(resolvedTarget, linkPath, undefined, {
          materializeSymlinks: true,
        });
      } else {
        fs.copyFileSync(resolvedTarget, linkPath);
      }
    } finally {
      active.delete(relativeLinkPath);
    }
  };

  for (const relativeLinkPath of [...links.keys()].sort(
    (a, b) => b.length - a.length,
  )) {
    materialize(relativeLinkPath);
  }
}

function extractTarball(
  tarPath: string,
  destDir: string,
  options: {
    untrustedCommunityArchive?: boolean;
  } = {},
): void {
  const symlinks = options.untrustedCommunityArchive
    ? archiveSymlinksForExtraction(tarPath)
    : [];
  execFileSync(
    resolveTarExecutable(),
    tarExtractArgs(tarPath, destDir, {
      ...options,
      additionalExcludes: symlinks.map((link) => link.archivePath),
    }),
    {
      stdio: "pipe",
    },
  );
  if (symlinks.length > 0) {
    materializeArchiveSymlinks(
      destDir,
      symlinks.map((link) => ({
        path: archivePathAfterStrip(link.archivePath),
        target: link.target,
      })),
    );
  }
}

export async function _downloadToFile(
  url: string,
  tarPath: string,
  maxBytes = MAX_TEMPLATE_ARCHIVE_BYTES,
): Promise<void> {
  const dispatcher = envProxyDispatcher(url);
  const controller = new AbortController();
  const connectTimeout = setTimeout(() => controller.abort(), 10_000);
  let downloadTimeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const response = await fetchWithProxy(url, {
      signal: controller.signal,
      dispatcher,
    });
    clearTimeout(connectTimeout);
    downloadTimeout = setTimeout(() => controller.abort(), 120_000);
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`Archive download failed with HTTP ${response.status}.`);
    }
    if (!response.body) {
      throw new Error("Archive download returned an empty response.");
    }

    const contentLength = Number(response.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      await response.body.cancel();
      throw new Error(`Archive download exceeds the ${maxBytes}-byte limit.`);
    }

    let downloadedBytes = 0;
    const sizeLimit = new Transform({
      transform(chunk: Uint8Array, _encoding, callback) {
        downloadedBytes += chunk.byteLength;
        if (downloadedBytes > maxBytes) {
          callback(
            new Error(`Archive download exceeds the ${maxBytes}-byte limit.`),
          );
          return;
        }
        callback(null, chunk);
      },
    });

    await pipeline(
      Readable.fromWeb(
        response.body as unknown as import("node:stream/web").ReadableStream,
      ),
      sizeLimit,
      fs.createWriteStream(tarPath),
      { signal: controller.signal },
    );
  } catch (error) {
    fs.rmSync(tarPath, { force: true });
    throw error;
  } finally {
    clearTimeout(connectTimeout);
    clearTimeout(downloadTimeout);
    await dispatcher.close();
  }
}

export async function _downloadAndExtract(
  url: string,
  destDir: string,
  options: {
    untrustedCommunityArchive?: boolean;
  } = {},
): Promise<void> {
  fs.mkdirSync(destDir, { recursive: true });
  const tarPath = path.join(destDir, ".download.tar.gz");
  try {
    await _downloadToFile(url, tarPath);
    if (options.untrustedCommunityArchive) {
      await validateCommunityArchive(tarPath);
    }
    extractTarball(tarPath, destDir, options);
  } finally {
    fs.rmSync(tarPath, { force: true });
  }
}

async function validateCommunityArchive(
  tarPath: string,
  limits: {
    maxExpandedBytes?: number;
    maxEntries?: number;
  } = {},
): Promise<void> {
  const maxExpandedBytes =
    limits.maxExpandedBytes ?? MAX_COMMUNITY_ARCHIVE_EXPANDED_BYTES;
  await assertCommunityArchiveExpandedSize(tarPath, maxExpandedBytes);
  const listing = execFileSync(resolveTarExecutable(), ["tvzf", tarPath], {
    encoding: "utf-8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: TAR_LISTING_MAX_BUFFER,
  });
  const entries = listing.split(/\r?\n/).filter((line) => line.trim());
  const maxEntries = limits.maxEntries ?? MAX_COMMUNITY_ARCHIVE_ENTRIES;
  if (entries.length > maxEntries) {
    throw new ValidationError(
      `Community template archive exceeds the ${maxEntries}-entry limit.`,
    );
  }
  assertCommunityArchiveLogicalSize(listing, maxExpandedBytes);
  assertSafeCommunityArchiveListing(listing);
}

function assertCommunityArchiveLogicalSize(
  listing: string,
  maxBytes: number,
): void {
  let logicalBytes = 0;
  for (const line of listing.split(/\r?\n/)) {
    if (!line.startsWith("-") && !line.startsWith("S")) continue;
    const fields = line.trim().split(/\s+/);
    const isBsdTar = /^\d+$/.test(fields[1] ?? "");
    const sizeText = fields[isBsdTar ? 4 : 2];
    if (!sizeText || !/^\d+$/.test(sizeText)) {
      throw new ValidationError(
        "Could not determine a regular file's logical size in the community template archive.",
      );
    }
    const size = Number(sizeText);
    if (!Number.isSafeInteger(size)) {
      throw new ValidationError(
        "Community template archive contains an invalid regular file size.",
      );
    }
    if (size > maxBytes - logicalBytes) {
      throw new ValidationError(
        "Community template archive exceeds its logical-size limit.",
      );
    }
    logicalBytes += size;
  }
}

async function assertCommunityArchiveExpandedSize(
  tarPath: string,
  maxBytes: number,
): Promise<void> {
  let expandedBytes = 0;
  await pipeline(
    fs.createReadStream(tarPath),
    createGunzip(),
    new Writable({
      write(chunk: Buffer, _encoding, callback) {
        expandedBytes += chunk.byteLength;
        if (expandedBytes > maxBytes) {
          callback(
            new ValidationError(
              "Community template archive exceeds its expanded-size limit.",
            ),
          );
          return;
        }
        callback();
      },
    }),
  );
}

function assertSafeCommunityArchiveListing(listing: string): void {
  const unsafeEntry = listing.split(/\r?\n/).find((line) => {
    if (line.startsWith("h")) return true;
    if (!line.startsWith("l")) return false;
    return !isCanonicalAgentSymlinkListing(line);
  });
  if (unsafeEntry) {
    throw new ValidationError(
      "Community template archives may only contain Agent-Native's canonical internal symlinks (CLAUDE.md and .claude/skills). Remove other symbolic or hard links and try again.",
    );
  }
}

function isCanonicalAgentSymlinkListing(line: string): boolean {
  const match = line.match(/\s(\S+)\s+->\s+(\S+)\s*$/);
  if (!match) return false;
  const archivePath = match[1]!;
  const target = match[2]!;
  const parts = archivePath.split("/");
  if (
    parts.some(
      (part) => !part || part === "." || part === ".." || part.includes("\\"),
    )
  ) {
    return false;
  }
  return (
    (parts.at(-1) === "CLAUDE.md" && target === "AGENTS.md") ||
    (parts.at(-2) === ".claude" &&
      parts.at(-1) === "skills" &&
      target === "../.agents/skills")
  );
}

async function downloadGitHubSubdir(
  repo: string,
  subdir: string,
  targetDir: string,
  refOverride?: string[],
): Promise<string> {
  validateRepoName(repo);
  const refs = refOverride?.length
    ? refOverride
    : getGitHubTemplateRefCandidates();
  if (refs.length === 0) {
    throw new Error(
      "Cannot download first-party scaffold files without a versioned @agent-native/core package.",
    );
  }
  const errors: string[] = [];
  for (const ref of refs) {
    const tmpDir = path.join(
      targetDir,
      "..",
      `.agent-native-tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    );
    try {
      await extractSparseTag(
        `https://github.com/${repo}.git`,
        ref,
        subdir,
        tmpDir,
        { onRetry: (notice) => console.warn(notice) },
      );
      copyDir(path.join(tmpDir, subdir), targetDir);
      return ref;
    } catch (err) {
      // Every other ref would wait out the same outage.
      if (err instanceof GitHttpUnavailableError) {
        throw new Error(
          `Failed to download templates from ${repo}: ${err.message}`,
        );
      }
      errors.push(
        `  ${ref}: ${err instanceof Error ? err.message.split("\n")[0] : String(err)}`,
      );
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }
  throw new Error(
    `Failed to download templates from ${repo}. Tried refs:\n${errors.join("\n")}`,
  );
}

/**
 * Writes `subdir` of a tag, plus whatever its symlinks point at, into
 * `destDir` at their repository paths. Symlinks become copies of their
 * targets, and regular files at first-party agent link paths are left out.
 */
async function extractSparseTag(
  remoteUrl: string,
  ref: string,
  subdir: string,
  destDir: string,
  options: GitHttpOptions = {},
): Promise<void> {
  await withGitHttpRemote(remoteUrl, options, async (remote) => {
    const tree = await remote.readTree(await remote.resolveTag(ref));
    if (!tree.directories.has(subdir)) {
      throw new Error(
        `Template directory "${subdir}" not found at ref "${ref}".`,
      );
    }
    fs.mkdirSync(path.join(destDir, subdir), { recursive: true });

    const roots = [subdir];
    const fetched = new Set<string>();
    const symlinks: ExtractedSymlink[] = [];
    let newRoots = [subdir];
    while (newRoots.length > 0) {
      const files = tree.files.filter(
        (file) =>
          !fetched.has(file.path) &&
          isWithinGitPaths(file.path, newRoots) &&
          (file.mode === GIT_SYMLINK_MODE ||
            !isFirstPartyAgentLinkPath(file.path)),
      );
      newRoots = [];
      for (const { file, content } of await remote.readFiles(files)) {
        fetched.add(file.path);
        if (file.mode !== GIT_SYMLINK_MODE) {
          const filePath = path.join(destDir, file.path);
          fs.mkdirSync(path.dirname(filePath), { recursive: true });
          fs.writeFileSync(filePath, content, {
            mode: Number.parseInt(file.mode, 8) & 0o111 ? 0o755 : 0o644,
          });
          continue;
        }
        const target = content.toString("utf8");
        symlinks.push({ path: file.path, target });
        const resolved = path.posix
          .join(path.posix.dirname(file.path), target)
          .replace(/\/+$/, "");
        if (
          !path.posix.isAbsolute(target) &&
          resolved !== ".." &&
          !resolved.startsWith("../") &&
          !isWithinGitPaths(resolved, roots)
        ) {
          roots.push(resolved);
          newRoots.push(resolved);
        }
      }
    }
    materializeArchiveSymlinks(destDir, symlinks);
  });
}

function isWithinGitPaths(repoPath: string, roots: string[]): boolean {
  return roots.some(
    (root) => repoPath === root || repoPath.startsWith(`${root}/`),
  );
}

function isFirstPartyAgentLinkPath(repoPath: string): boolean {
  const padded = `/${repoPath}/`;
  return FIRST_PARTY_AGENT_LINK_PATHS.some((linkPath) =>
    padded.includes(`/${linkPath}/`),
  );
}

async function downloadGitHubRepo(
  repo: string,
  targetDir: string,
  requestedRef?: string,
): Promise<string> {
  validateRepoName(repo);
  const refs = requestedRef ? [requestedRef] : ["main", "master"];
  const errors: string[] = [];
  for (const ref of refs) {
    try {
      await _downloadAndExtract(
        communityTemplateTarballUrl(repo, ref),
        targetDir,
        { untrustedCommunityArchive: true },
      );
      return ref;
    } catch (error) {
      errors.push(
        `  ${ref}: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`,
      );
      cleanupOnFailure(targetDir);
    }
  }
  throw new Error(
    `Failed to download community template ${repo}. Tried refs:\n${errors.join("\n")}\nThe repository must be public, and the requested branch, tag, or commit must exist.`,
  );
}

function communityTemplateTarballUrl(repo: string, ref: string): string {
  return `https://codeload.github.com/${repo}/tar.gz/${encodeURIComponent(ref)}`;
}

function assertCommunityTemplateRoot(targetDir: string, repo: string): void {
  const packagePath = path.join(targetDir, "package.json");
  if (!fs.existsSync(packagePath)) {
    throw new ValidationError(
      `Community template ${repo} is not an Agent-Native app at the repository root: package.json was not found. Point to a repository whose root is the app.`,
    );
  }

  let pkg: Record<string, unknown>;
  try {
    pkg = JSON.parse(fs.readFileSync(packagePath, "utf-8"));
  } catch {
    throw new ValidationError(
      `Community template ${repo} has an unreadable package.json at the repository root.`,
    );
  }
  const dependencyGroups = [
    pkg.dependencies,
    pkg.devDependencies,
    pkg.peerDependencies,
  ];
  const usesAgentNativeCore = dependencyGroups.some(
    (group) =>
      group !== null &&
      typeof group === "object" &&
      !Array.isArray(group) &&
      typeof (group as Record<string, unknown>)["@agent-native/core"] ===
        "string",
  );
  if (!usesAgentNativeCore) {
    throw new ValidationError(
      `Community template ${repo} is not an Agent-Native app at the repository root. Its package.json must directly depend on @agent-native/core in dependencies, devDependencies, or peerDependencies.`,
    );
  }
}

interface ResolvedCommunityTemplateSource {
  sourceDir: string;
  sourceIdentity: ScaffoldSourceIdentity;
  app?: string;
  workspaceRoot?: string;
}

async function resolveCommunityTemplateSource(
  stagingDir: string,
  selection: CommunityTemplateSelection,
  options: ScaffoldAppTemplateOptions = {},
): Promise<ResolvedCommunityTemplateSource> {
  const rootPkg = readPackageJsonObject(path.join(stagingDir, "package.json"));
  const agentNative =
    rootPkg?.["agent-native"] &&
    typeof rootPkg["agent-native"] === "object" &&
    !Array.isArray(rootPkg["agent-native"])
      ? (rootPkg["agent-native"] as Record<string, unknown>)
      : undefined;
  const hasWorkspaceCoreMarker =
    agentNative && Object.hasOwn(agentNative, "workspaceCore");
  const workspaceCore = agentNative?.workspaceCore;
  if (
    hasWorkspaceCoreMarker &&
    (typeof workspaceCore !== "string" || !workspaceCore.trim())
  ) {
    throw new ValidationError(
      `Community repository ${selection.repo} has invalid agent-native.workspaceCore metadata. Expected a non-empty workspace package name.`,
    );
  }
  const isWorkspace = typeof workspaceCore === "string";

  if (!isWorkspace) {
    assertCommunityTemplateRoot(stagingDir, selection.repo);
    const sourceIdentity = readCommunitySourceIdentity(
      stagingDir,
      selection.repo,
    );
    if (selection.app) {
      throw new ValidationError(
        `Community repository ${selection.repo} is a single app at its root. Remove ?app=${selection.app}; app selectors are only for workspace repositories.`,
      );
    }
    return { sourceDir: stagingDir, sourceIdentity };
  }

  const workspaceApps = await discoverCommunityWorkspaceApps(stagingDir);
  if (workspaceApps.length === 0) {
    throw new ValidationError(
      `Community workspace ${selection.repo} has no installable apps. Dispatch cannot be installed from a community workspace, and apps must directly depend on @agent-native/core.`,
    );
  }

  let selectedApp = selection.app;
  if (!selectedApp) {
    if (!options.selectCommunityWorkspaceApp) {
      throw new ValidationError(
        `Community workspace ${selection.repo} requires an app selection, but no interactive terminal is available. Select one with ?app=<app-name>. Available apps: ${workspaceApps.map((app) => app.name).join(", ")}.`,
      );
    } else {
      selectedApp = await options.selectCommunityWorkspaceApp(
        workspaceApps.map(({ name, label }) => ({ name, label })),
      );
      validateCommunityAppSelector(selectedApp);
    }
  }
  const selected = workspaceApps.find((app) => app.name === selectedApp);
  if (!selected) {
    throw new ValidationError(
      `App "${selectedApp}" was not found in community workspace ${selection.repo}. Available apps: ${workspaceApps.map((app) => app.name).join(", ")}.`,
    );
  }
  return {
    sourceDir: selected.dir,
    sourceIdentity: selected.sourceIdentity,
    app: selected.name,
    workspaceRoot: stagingDir,
  };
}

interface DiscoveredCommunityWorkspaceApp extends CommunityWorkspaceAppOption {
  dir: string;
  sourceIdentity: ScaffoldSourceIdentity;
}

async function discoverCommunityWorkspaceApps(
  workspaceRoot: string,
): Promise<DiscoveredCommunityWorkspaceApp[]> {
  const { appsDir, includes } =
    await resolveScaffoldWorkspaceAppPaths(workspaceRoot);
  if (!fs.existsSync(appsDir)) return [];
  return fs
    .readdirSync(appsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && includes(entry.name))
    .flatMap((entry): DiscoveredCommunityWorkspaceApp[] => {
      const appDir = path.join(appsDir, entry.name);
      const packagePath = path.join(appDir, "package.json");
      if (!fs.existsSync(packagePath)) return [];
      const pkg = readPackageJsonObject(packagePath);
      if (!pkg) {
        throw new ValidationError(
          `Community workspace app "${entry.name}" has an unreadable package.json.`,
        );
      }
      if (getWorkspaceAppIdValidationError(entry.name)) return [];
      if (!packageDirectlyDependsOnAgentNativeCore(pkg)) return [];
      const sourceIdentity = readCommunitySourceIdentity(
        appDir,
        `${path.basename(workspaceRoot)}/${entry.name}`,
      );
      const packageName =
        sourceIdentity.appName.split("/").pop() ?? sourceIdentity.appName;
      if (packageName === "dispatch") return [];
      return [
        {
          name: entry.name,
          label: sanitizeTerminalLabel(sourceIdentity.appTitle),
          dir: appDir,
          sourceIdentity,
        },
      ];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

function sanitizeTerminalLabel(value: string): string {
  return value
    .replace(
      /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g,
      "�",
    )
    .replace(/\s+/g, " ")
    .trim();
}

function readPackageJsonObject(
  packagePath: string,
): Record<string, unknown> | undefined {
  try {
    const value = JSON.parse(fs.readFileSync(packagePath, "utf-8"));
    return value && typeof value === "object" && !Array.isArray(value)
      ? value
      : undefined;
  } catch {
    return undefined;
  }
}

function packageDirectlyDependsOnAgentNativeCore(
  pkg: Record<string, unknown>,
): boolean {
  return [pkg.dependencies, pkg.devDependencies, pkg.peerDependencies].some(
    (group) =>
      group !== null &&
      typeof group === "object" &&
      !Array.isArray(group) &&
      typeof (group as Record<string, unknown>)["@agent-native/core"] ===
        "string",
  );
}

function normalizeCommunityWorkspaceAppDependencies(
  appDir: string,
  sourceWorkspaceRoot: string,
  options: {
    shape?: "standalone" | "workspace";
    destinationAppName: string;
    targetWorkspaceCoreName?: string;
    sourceIdentity: ScaffoldSourceIdentity;
  },
): void {
  const appPackagePath = path.join(appDir, "package.json");
  const pkg = readPackageJsonObject(appPackagePath);
  if (!pkg) {
    throw new ValidationError(
      "Selected community workspace app has an unreadable package.json.",
    );
  }
  const rootPkg = readPackageJsonObject(
    path.join(sourceWorkspaceRoot, "package.json"),
  );
  const agentNative =
    rootPkg?.["agent-native"] &&
    typeof rootPkg["agent-native"] === "object" &&
    !Array.isArray(rootPkg["agent-native"])
      ? (rootPkg["agent-native"] as Record<string, unknown>)
      : undefined;
  const sourceWorkspaceCore =
    typeof agentNative?.workspaceCore === "string"
      ? agentNative.workspaceCore
      : undefined;
  const catalog = loadCommunityWorkspaceCatalog(sourceWorkspaceRoot);
  const supportedWorkspacePackages = new Set([
    "@agent-native/core",
    "@agent-native/dispatch",
    "@agent-native/toolkit",
  ]);

  for (const depType of [
    "dependencies",
    "devDependencies",
    "peerDependencies",
  ] as const) {
    const deps = pkg[depType];
    if (!deps || typeof deps !== "object" || Array.isArray(deps)) continue;
    for (const [key, value] of Object.entries(
      deps as Record<string, unknown>,
    )) {
      if (key === sourceWorkspaceCore) {
        delete (deps as Record<string, unknown>)[key];
        continue;
      }
      if (value === "catalog:") {
        const resolved = catalog[key];
        if (!resolved) {
          throw new ValidationError(
            `Community workspace app dependency "${key}" uses catalog:, but no value was found in the source pnpm-workspace.yaml catalog.`,
          );
        }
        (deps as Record<string, unknown>)[key] = resolved;
        continue;
      }
      if (typeof value === "string" && value.startsWith("catalog:")) {
        throw new ValidationError(
          `Community workspace app dependency "${key}" uses unsupported named catalog reference "${value}". Use a concrete version or the default catalog.`,
        );
      }
      if (
        typeof value === "string" &&
        value.startsWith("workspace:") &&
        supportedWorkspacePackages.has(key)
      ) {
        (deps as Record<string, unknown>)[key] =
          key === "@agent-native/core"
            ? getCoreDependencyVersion()
            : key === "@agent-native/dispatch"
              ? getDispatchDependencyVersion()
              : getToolkitDependencyVersion();
        continue;
      }
      if (typeof value === "string" && value.startsWith("workspace:")) {
        throw new ValidationError(
          `Community workspace app dependency "${key}" uses "${value}", but that source workspace package is not included when installing one app. Publish it with a concrete version or remove the dependency.`,
        );
      }
    }
  }
  fs.writeFileSync(appPackagePath, JSON.stringify(pkg, null, 2) + "\n");
  if (sourceWorkspaceCore) {
    rewriteCanonicalCommunityWorkspacePlugins(
      appDir,
      sourceWorkspaceCore,
      options,
    );
  }
  if (
    sourceWorkspaceCore &&
    findSourceImportSpecifier(appDir, sourceWorkspaceCore)
  ) {
    throw new ValidationError(
      `Community workspace app imports its source shared package "${sourceWorkspaceCore}", which is not included when installing one app. Move that code into the app or publish it as a concrete dependency.`,
    );
  }
}

function rewriteCanonicalCommunityWorkspacePlugins(
  appDir: string,
  sourceWorkspaceCore: string,
  options: {
    shape?: "standalone" | "workspace";
    destinationAppName: string;
    targetWorkspaceCoreName?: string;
    sourceIdentity: ScaffoldSourceIdentity;
  },
): void {
  const authPath = path.join(appDir, "server", "plugins", "auth.ts");
  const agentChatPath = path.join(appDir, "server", "plugins", "agent-chat.ts");
  if (options.shape === "standalone") {
    if (fs.existsSync(authPath)) {
      const auth = fs.readFileSync(authPath, "utf-8");
      if (
        containsModuleSpecifier(auth, sourceWorkspaceCore) &&
        auth.includes("defaultAuthPlugin") &&
        auth.includes("workspaceServer")
      ) {
        fs.writeFileSync(
          authPath,
          'export { defaultAuthPlugin as default } from "@agent-native/core/server";\n',
        );
      }
    }
    if (fs.existsSync(agentChatPath)) {
      const agentChat = fs.readFileSync(agentChatPath, "utf-8");
      if (
        containsModuleSpecifier(agentChat, sourceWorkspaceCore) &&
        agentChat.includes("createWorkspaceAgentChatPlugin") &&
        agentChat.includes("actionsRegistry")
      ) {
        fs.writeFileSync(
          agentChatPath,
          [
            'import { createAgentChatPlugin, loadActionsFromStaticRegistry } from "@agent-native/core/server";',
            'import actionsRegistry from "../../.generated/actions-registry.js";',
            "",
            "export default createAgentChatPlugin({",
            `  appId: ${JSON.stringify(options.destinationAppName)},`,
            "  actions: loadActionsFromStaticRegistry(actionsRegistry),",
            "});",
            "",
          ].join("\n"),
        );
      }
    }
    return;
  }

  if (options.shape === "workspace" && options.targetWorkspaceCoreName) {
    for (const pluginPath of [authPath, agentChatPath]) {
      if (!fs.existsSync(pluginPath)) continue;
      const content = fs.readFileSync(pluginPath, "utf-8");
      const next = replaceModuleSpecifierPrefix(
        content,
        sourceWorkspaceCore,
        options.targetWorkspaceCoreName,
      );
      if (next !== content) fs.writeFileSync(pluginPath, next);
    }
  }
}

function containsModuleSpecifier(content: string, moduleName: string): boolean {
  return new RegExp(`(["'])${escapeRegExp(moduleName)}(?:/[^"']*)?\\1`).test(
    content,
  );
}

function replaceModuleSpecifierPrefix(
  content: string,
  sourceModule: string,
  targetModule: string,
): string {
  return content.replace(
    new RegExp(`(["'])${escapeRegExp(sourceModule)}((?:/[^"']*)?)\\1`, "g"),
    (_match, quote: string, suffix: string) =>
      `${quote}${targetModule}${suffix}${quote}`,
  );
}

function findSourceImportSpecifier(
  dir: string,
  moduleName: string,
): string | undefined {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) continue;
    const filePath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const nested = findSourceImportSpecifier(filePath, moduleName);
      if (nested) return nested;
      continue;
    }
    if (!/\.(?:[cm]?[jt]sx?)$/.test(entry.name)) continue;
    try {
      const content = fs.readFileSync(filePath, "utf-8");
      const escaped = escapeRegExp(moduleName);
      if (
        new RegExp(
          `(?:from\\s*|import\\s*\\(\\s*|import\\s*|require\\s*\\(\\s*)(["'])${escaped}(?:/[^"']*)?\\1`,
        ).test(content)
      ) {
        return filePath;
      }
    } catch {
      // Ignore unreadable source files; package validation reports main issues.
    }
  }
  return undefined;
}

function loadCommunityWorkspaceCatalog(
  workspaceRoot: string,
): Record<string, string> {
  const workspacePath = path.join(workspaceRoot, "pnpm-workspace.yaml");
  if (!fs.existsSync(workspacePath)) return {};
  const result: Record<string, string> = {};
  let inCatalog = false;
  for (const line of fs.readFileSync(workspacePath, "utf-8").split("\n")) {
    if (/^catalog:\s*$/.test(line)) {
      inCatalog = true;
      continue;
    }
    if (!inCatalog) continue;
    if (/^\S/.test(line)) break;
    const match = line.match(/^\s+"?([^":]+)"?\s*:\s*"?([^"]+)"?\s*$/);
    if (match) result[match[1]!] = match[2]!;
  }
  return result;
}

function readCommunitySourceIdentity(
  targetDir: string,
  repo: string,
): ScaffoldSourceIdentity {
  const fallbackName = repo.split("/").pop() ?? "app";
  try {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(targetDir, "package.json"), "utf-8"),
    );
    const appName =
      typeof pkg.name === "string" && pkg.name.trim()
        ? pkg.name.trim()
        : fallbackName;
    const unscopedName = appName.split("/").pop() ?? appName;
    const appTitle =
      typeof pkg.displayName === "string" && pkg.displayName.trim()
        ? pkg.displayName.trim()
        : titleCase(unscopedName);
    return { appName, appTitle };
  } catch {
    return { appName: fallbackName, appTitle: titleCase(fallbackName) };
  }
}

/* ─────────────────────────────────────────────────────────────────────────
 * Text / filesystem helpers
 * ───────────────────────────────────────────────────────────────────────── */

function loadCatalog(): Record<string, string> {
  try {
    // Build-time snapshot generated by finalize-build.mjs
    const snapshotPath = path.resolve(__dirname, "../catalog.json");
    if (fs.existsSync(snapshotPath)) {
      return JSON.parse(fs.readFileSync(snapshotPath, "utf-8"));
    }

    const repoRoot = path.resolve(__dirname, "../../../..");
    const wsPath = path.join(repoRoot, "pnpm-workspace.yaml");
    if (!fs.existsSync(wsPath)) return {};
    const content = fs.readFileSync(wsPath, "utf-8");
    const result: Record<string, string> = {};
    let inCatalog = false;
    for (const line of content.split("\n")) {
      if (/^catalog:\s*$/.test(line)) {
        inCatalog = true;
        continue;
      }
      if (inCatalog) {
        if (/^\S/.test(line)) break;
        const match = line.match(/^\s+"?([^":]+)"?\s*:\s*"?([^"]+)"?\s*$/);
        if (match) result[match[1]] = match[2];
      }
    }
    return result;
  } catch {
    return {};
  }
}

function titleCase(name: string): string {
  return name
    .split("-")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

function appTitleForScaffold(appName: string): string {
  return titleCase(appName);
}

function isChatOnRampTemplate(templateName: string | undefined): boolean {
  return templateName === "chat" || templateName === "starter";
}

function trackingTemplateName(
  templateName: string | undefined,
): string | undefined {
  if (templateName && isCommunityTemplateSelection(templateName)) {
    return undefined;
  }
  return templateName === "starter" ? "chat" : templateName;
}

function defaultPackageDescriptionForScaffold(appName: string): string {
  const appTitle = appTitleForScaffold(appName);
  return `Workspace app for ${appTitle}.`;
}

function shouldReplaceScaffoldDescription(value: unknown): boolean {
  if (typeof value !== "string" || !value.trim()) return true;
  return /\b(starter|new app|blank\b.*\bapp)\b/i.test(value);
}

function fixPackageJsonName(
  appDir: string,
  name: string,
  templateName?: string,
  provenance?: ScaffoldProvenance,
): void {
  const pkgPath = path.join(appDir, "package.json");
  if (!fs.existsSync(pkgPath)) return;
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
    pkg.name = name;
    const appTitle = appTitleForScaffold(name);
    if (templateName && name !== templateName) {
      pkg.displayName = appTitle;
    }
    if (
      shouldReplaceScaffoldDescription(pkg.description) ||
      (isChatOnRampTemplate(templateName) && name !== templateName)
    ) {
      pkg.description = defaultPackageDescriptionForScaffold(name);
    } else if (
      provenance?.sourceIdentity &&
      typeof pkg.description === "string"
    ) {
      pkg.description = replaceSourceIdentityText(
        pkg.description,
        provenance.sourceIdentity,
        name,
        appTitle,
      );
    }
    const scaffoldGuidance = scaffoldGuidanceForTemplate(templateName);
    if (scaffoldGuidance || provenance?.communityTemplate) {
      const agentNative =
        pkg["agent-native"] &&
        typeof pkg["agent-native"] === "object" &&
        !Array.isArray(pkg["agent-native"])
          ? pkg["agent-native"]
          : {};
      if (scaffoldGuidance) {
        const coreVersion = getCorePackageVersion();
        agentNative.scaffold = {
          template: trackingTemplateName(templateName),
          frameworkSkills: scaffoldGuidance,
          ...(provenance?.templateRef
            ? { templateRef: provenance.templateRef }
            : {}),
          ...(provenance?.templateSource
            ? { templateSource: provenance.templateSource }
            : {}),
          ...(coreVersion ? { coreVersion } : {}),
          ...(provenance?.shape ? { shape: provenance.shape } : {}),
        };
      }
      if (provenance?.communityTemplate) {
        delete agentNative.scaffold;
        agentNative.communityTemplate = provenance.communityTemplate;
      }
      pkg["agent-native"] = agentNative;
    }
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
  } catch {}
}

function ensureScaffoldEmailBrandingConfig(
  appDir: string,
  appName: string,
  templateName?: string,
): void {
  if (!templateName || appName === templateName) return;
  const pluginsDir = path.join(appDir, "server", "plugins");
  const configPath = path.join(pluginsDir, "agent-native-email-branding.ts");
  if (fs.existsSync(configPath)) return;
  fs.mkdirSync(pluginsDir, { recursive: true });
  const appTitle = JSON.stringify(appTitleForScaffold(appName));
  const sourceTemplate = JSON.stringify(
    trackingTemplateName(templateName) ?? templateName,
  );
  const homePathConfig =
    scaffoldGuidanceForTemplate(templateName) === "default"
      ? [
          "    // Keep the template's authenticated entry explicit after renaming the app.",
          '    homePath: "/home",',
        ].join("\n") + "\n"
      : "";

  fs.writeFileSync(
    configPath,
    `import { defineAppConfig } from "@agent-native/core/server";\n\nexport default defineAppConfig({\n  app: {\n    // This name appears in transactional emails. Change it to your product name.\n    name: ${appTitle},\n    // The source template keeps a renamed app from inheriting first-party email branding.\n    sourceTemplate: ${sourceTemplate},\n${homePathConfig}    // Optional: use your own absolute HTTPS logo URL in transactional emails.\n    // logoUrl: "https://example.com/logo.png",\n  },\n});\n`,
  );
}

function ensureScaffoldAppDbSchema(
  appDir: string,
  appName: string,
  templateName?: string,
): void {
  const schemaName = defaultAppDbSchemaName(appName);
  const drizzleSchemaPath = path.join(appDir, "drizzle", "schema.ts");
  if (fs.existsSync(drizzleSchemaPath)) {
    const content = fs.readFileSync(drizzleSchemaPath, "utf-8");
    const updated = content.replaceAll(
      'defineAppSchema("app_starter")',
      `defineAppSchema(${JSON.stringify(schemaName)})`,
    );
    if (updated !== content) {
      fs.writeFileSync(drizzleSchemaPath, updated);
    }
    return;
  }

  const serverSchemaPath = path.join(appDir, "server", "db", "schema.ts");
  if (fs.existsSync(serverSchemaPath)) return;

  const normalized = templateName
    ? normalizeTemplateName(templateName)
    : undefined;
  const isBlankStarter =
    !normalized ||
    normalized === "default" ||
    normalized === "chat" ||
    normalized === "headless";
  if (!isBlankStarter) return;

  fs.mkdirSync(path.dirname(serverSchemaPath), { recursive: true });
  fs.writeFileSync(
    serverSchemaPath,
    [
      'import { defineAppSchema } from "@agent-native/core/db/schema";',
      "",
      `export const appSchema = defineAppSchema(${JSON.stringify(schemaName)});`,
      "",
      "// Define app tables inside `appSchema` so they live outside `public`:",
      '// import { text } from "drizzle-orm/pg-core";',
      '// import { createSharesTable, ownableColumns } from "@agent-native/core/db/schema";',
      '// export const items = appSchema.table("items", { id: text("id").primaryKey(), ...ownableColumns() });',
      '// export const itemShares = createSharesTable("item_shares", { schema: appSchema });',
      "",
    ].join("\n"),
  );

  const pluginsDir = path.join(appDir, "server", "plugins");
  const dbConfigPath = path.join(pluginsDir, "database.ts");
  if (!fs.existsSync(dbConfigPath)) {
    fs.mkdirSync(pluginsDir, { recursive: true });
    fs.writeFileSync(
      dbConfigPath,
      [
        'import { defineAppConfig } from "@agent-native/core/server";',
        "",
        'import { appSchema } from "../db/schema.js";',
        "",
        "export default defineAppConfig({",
        "  database: {",
        "    schema: appSchema.schemaName,",
        "  },",
        "});",
        "",
      ].join("\n"),
    );
  }
}

function scaffoldGuidanceForTemplate(
  templateName: string | undefined,
): "default" | "headless" | undefined {
  if (!templateName || templateName.startsWith("github:")) return undefined;
  const normalized = normalizeTemplateName(templateName);
  if (normalized === "headless") return "headless";
  return getTemplate(firstPartyBaseTemplate(normalized))
    ? "default"
    : undefined;
}

function fixWebManifestName(
  appDir: string,
  name: string,
  templateName?: string,
  sourceIdentity?: ScaffoldSourceIdentity,
): void {
  if (
    (!isChatOnRampTemplate(templateName) || name === templateName) &&
    !sourceIdentity
  ) {
    return;
  }
  const manifestPath = path.join(appDir, "public", "manifest.json");
  if (!fs.existsSync(manifestPath)) return;
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    const appTitle = titleCase(name);
    manifest.name = appTitle;
    manifest.short_name = appTitle;
    if (sourceIdentity && typeof manifest.description === "string") {
      manifest.description = replaceSourceIdentityText(
        manifest.description,
        sourceIdentity,
        name,
        appTitle,
      );
    } else if (
      typeof manifest.description !== "string" ||
      /\b(blank app|starter|chat-first)\b/i.test(manifest.description)
    ) {
      manifest.description = defaultPackageDescriptionForScaffold(name);
    }
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  } catch {}
}

function replaceSourceIdentityText(
  value: string,
  sourceIdentity: ScaffoldSourceIdentity,
  appName: string,
  appTitle: string,
): string {
  const unscopedSourceName =
    sourceIdentity.appName.split("/").pop() ?? sourceIdentity.appName;
  const replacements = new Map<string, string>([
    [sourceIdentity.appTitle, appTitle],
    [sourceIdentity.appName, appName],
    [unscopedSourceName, appName],
  ]);
  const sourceValues = [...replacements.keys()]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (sourceValues.length === 0) return value;
  const pattern = new RegExp(sourceValues.map(escapeRegExp).join("|"), "g");
  return value.replace(pattern, (match) => replacements.get(match) ?? match);
}

function getCoreDependencyVersion(): string {
  if (process.env.AGENT_NATIVE_CREATE_USE_LOCAL_CORE === "1") {
    const localCore = findLocalPackage("core");
    if (localCore) return localPackageTarball(localCore);
  }

  return releasedFrameworkPackageVersion("@agent-native/core");
}

function getDispatchDependencyVersion(): string {
  if (process.env.AGENT_NATIVE_CREATE_USE_LOCAL_CORE === "1") {
    const localDispatch = findLocalPackage("dispatch");
    if (localDispatch) return pathToFileURL(localDispatch).href;
  }

  return releasedFrameworkPackageVersion("@agent-native/dispatch");
}

function getOtelDependencyVersion(): string {
  if (process.env.AGENT_NATIVE_CREATE_USE_LOCAL_CORE === "1") {
    const localOtel = findLocalPackage("otel");
    if (localOtel) return localPackageTarball(localOtel);
  }

  return releasedFrameworkPackageVersion("@agent-native/otel");
}

function getToolkitDependencyVersion(): string {
  if (process.env.AGENT_NATIVE_CREATE_USE_LOCAL_CORE === "1") {
    const localToolkit = findLocalPackage("toolkit");
    if (localToolkit) return localPackageTarball(localToolkit);
  }

  return releasedFrameworkPackageVersion("@agent-native/toolkit");
}

function getAgentKitDependencyVersion(): string {
  if (process.env.AGENT_NATIVE_CREATE_USE_LOCAL_CORE === "1") {
    const localAgentKit = findLocalPackage("agentkit");
    if (localAgentKit) return localPackageTarball(localAgentKit);
  }

  return releasedFrameworkPackageVersion("@agent-native/agentkit");
}

function localToolkitOverride(): string | null {
  if (process.env.AGENT_NATIVE_CREATE_USE_LOCAL_CORE !== "1") return null;
  const localToolkit = findLocalPackage("toolkit");
  return localToolkit ? localPackageTarball(localToolkit) : null;
}

function getLocalFrameworkPackageOverrides(): Record<string, string> {
  if (process.env.AGENT_NATIVE_CREATE_USE_LOCAL_CORE !== "1") return {};

  const overrides: Record<string, string> = {};
  const localToolkit = localToolkitOverride();
  if (localToolkit) {
    overrides['"@agent-native/toolkit"'] = JSON.stringify(localToolkit);
  }

  const localAgentKit = findLocalPackage("agentkit");
  if (localAgentKit) {
    overrides['"@agent-native/agentkit"'] = JSON.stringify(
      localPackageTarball(localAgentKit),
    );
  }

  const localActions = findLocalPackage("actions");
  if (localActions) {
    overrides['"@agent-native/actions"'] = JSON.stringify(
      localPackageTarball(localActions),
    );
  }

  const localDesignSystem = findLocalPackage("design-system");
  if (localDesignSystem) {
    overrides['"@agent-native/design-system"'] = JSON.stringify(
      localPackageTarball(localDesignSystem),
    );
  }

  return overrides;
}

function localRecapCliOverride(): string | null {
  if (process.env.AGENT_NATIVE_CREATE_USE_LOCAL_CORE !== "1") return null;
  const localRecapCli = findLocalPackage("recap-cli");
  return localRecapCli ? pathToFileURL(localRecapCli).href : null;
}

interface PreparedWorkspaceOverrides {
  path: string;
  content: string;
}

function prepareLocalWorkspaceOverrides(
  targetDir: string,
  localFrameworkOverrides = getLocalFrameworkPackageOverrides(),
  localRecapCli = localRecapCliOverride(),
): PreparedWorkspaceOverrides | undefined {
  if (Object.keys(localFrameworkOverrides).length === 0 && !localRecapCli)
    return undefined;

  const wsPath = path.join(targetDir, "pnpm-workspace.yaml");
  const existing = fs.existsSync(wsPath)
    ? fs.readFileSync(wsPath, "utf-8")
    : "";
  const updated = mergeWorkspaceYamlSections(existing, {
    overrides: {
      ...localFrameworkOverrides,
      ...(localRecapCli
        ? { '"@agent-native/recap-cli"': JSON.stringify(localRecapCli) }
        : {}),
    },
  });
  return updated === existing ? undefined : { path: wsPath, content: updated };
}

function applyLocalWorkspaceOverrides(
  targetDir: string,
  prepared = prepareLocalWorkspaceOverrides(targetDir),
): void {
  if (prepared) fs.writeFileSync(prepared.path, prepared.content);
}

function getCorePackageVersion(): string | undefined {
  try {
    const packageRoot = path.resolve(__dirname, "../..");
    const pkg = JSON.parse(
      fs.readFileSync(path.join(packageRoot, "package.json"), "utf-8"),
    );
    return typeof pkg.version === "string" ? pkg.version : undefined;
  } catch {
    return undefined;
  }
}

function getGitHubTemplateRefCandidates(): string[] {
  const version = getCorePackageVersion();
  const candidates: string[] = [];
  if (version && /^\d+\.\d+\.\d+(?:-.+)?$/.test(version)) {
    candidates.push(`@agent-native/core@${version}`);
    candidates.push(`v${version}`);
  }
  return candidates;
}

/** @deprecated Kept for backward-compatible test imports. Returns the
 *  highest-priority candidate; callers that need the full fallback list
 *  should use `getGitHubTemplateRefCandidates()`. */
function getGitHubTemplateRef(): string {
  return getGitHubTemplateRefCandidates()[0]!;
}

function rewriteCoreDependencyVersions(projectDir: string): void {
  const pkgPath = path.join(projectDir, "package.json");
  if (!fs.existsSync(pkgPath)) return;
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
    for (const depType of [
      "dependencies",
      "devDependencies",
      "peerDependencies",
    ] as const) {
      const deps = pkg[depType];
      if (deps?.["@agent-native/core"]) {
        deps["@agent-native/core"] = getCoreDependencyVersion();
      }
      if (deps?.["@agent-native/toolkit"]) {
        deps["@agent-native/toolkit"] = getToolkitDependencyVersion();
      }
    }
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
  } catch {}
}

/**
 * Builder Workspaces key apps by a stable id (route, record key, access row):
 * it must start with a letter and be at most 40 characters.
 */
const BUILDER_WORKSPACE_APP_ID_REGEX = /^[a-z][a-z0-9-]{0,39}$/;

export function getBuilderWorkspaceAppIdError(appId: string): string | null {
  if (BUILDER_WORKSPACE_APP_ID_REGEX.test(appId)) return null;
  return `Invalid app id "${appId}". It must start with a lowercase letter and contain only lowercase letters, digits and hyphens (max 40 characters).`;
}

function validateWorkspaceAppName(
  appName: string,
  clack: typeof import("@clack/prompts"),
  opts?: { allowDispatch?: boolean },
): void {
  const error =
    opts?.allowDispatch && appName === "dispatch"
      ? null
      : (getWorkspaceAppIdValidationError(appName) ??
        getBuilderWorkspaceAppIdError(appName));
  if (error) {
    clack.cancel(error);
    process.exit(1);
  }
}

function upsertTomlBuildEnvironment(
  content: string,
  vars: Record<string, string>,
): string {
  const lines = content.split("\n");
  const sectionIndex = lines.findIndex(
    (line) => line.trim() === "[build.environment]",
  );
  if (sectionIndex === -1) {
    const envLines = ["", "[build.environment]"].concat(
      Object.entries(vars).map(([key, value]) => `  ${key} = "${value}"`),
    );
    return content.trimEnd() + "\n" + envLines.join("\n") + "\n";
  }

  let nextSectionIndex = lines.findIndex(
    (line, index) => index > sectionIndex && /^\s*\[/.test(line),
  );
  if (nextSectionIndex === -1) nextSectionIndex = lines.length;

  for (const [key, value] of Object.entries(vars)) {
    const existingIndex = lines.findIndex(
      (line, index) =>
        index > sectionIndex &&
        index < nextSectionIndex &&
        new RegExp(`^\\s*${key}\\s*=`).test(line),
    );
    const nextLine = `  ${key} = "${value}"`;
    if (existingIndex === -1) {
      lines.splice(nextSectionIndex, 0, nextLine);
      nextSectionIndex += 1;
    } else {
      lines[existingIndex] = nextLine;
    }
  }

  return lines.join("\n");
}

function ensureRedirect(
  content: string,
  from: string,
  to: string,
  status: number,
): string {
  const escapedFrom = from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const redirectPattern = new RegExp(
    `\\n?\\[\\[redirects\\]\\]\\s+from\\s*=\\s*"${escapedFrom}"\\s+to\\s*=\\s*"[^"]*"\\s+status\\s*=\\s*\\d+(?:\\s+force\\s*=\\s*(?:true|false))?`,
    "m",
  );
  const block = [
    "",
    "[[redirects]]",
    `  from = "${from}"`,
    `  to = "${to}"`,
    `  status = ${status}`,
  ].join("\n");
  if (redirectPattern.test(content)) {
    return content.replace(redirectPattern, block);
  }
  return content.trimEnd() + "\n" + block + "\n";
}

function removeRedirect(content: string, from: string): string {
  const escapedFrom = from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const redirectPattern = new RegExp(
    `\\n?\\[\\[redirects\\]\\]\\s+from\\s*=\\s*"${escapedFrom}"\\s+to\\s*=\\s*"[^"]*"\\s+status\\s*=\\s*\\d+(?:\\s+force\\s*=\\s*(?:true|false))?`,
    "gm",
  );
  return content.replace(redirectPattern, "").replace(/\n{3,}/g, "\n\n");
}

function addWorkspaceMountNetlifyConfig(
  content: string,
  appName: string,
): string {
  const basePath = `/${appName}`;
  let next = upsertTomlBuildEnvironment(content, {
    APP_BASE_PATH: basePath,
    VITE_APP_BASE_PATH: basePath,
    NITRO_PRESET: "netlify",
    NPM_CONFIG_PRODUCTION: "false",
  });

  if (appName === "dispatch") {
    next = ensureRedirect(next, "/", "/dispatch/overview", 302);
    next = ensureRedirect(next, "/dispatch", "/dispatch/overview", 302);
    for (const [from, to] of DISPATCH_WORKSPACE_ROOT_REDIRECTS) {
      next = ensureRedirect(next, `/${from}`, `/dispatch/${to}`, 302);
    }
    next = removeRedirect(next, "/dispatch/*");
  }

  return next;
}

function rewriteNetlifyToml(
  appDir: string,
  appName: string,
  mode: "standalone" | "workspace",
): void {
  const netlifyPath = path.join(appDir, "netlify.toml");
  if (!fs.existsSync(netlifyPath)) return;

  try {
    let content = fs.readFileSync(netlifyPath, "utf-8");
    const originalCommand = content.match(
      /^\s*command = "((?:[^"\\]|\\.)*)"$/m,
    )?.[1];
    const usesUnpooledDatabase =
      originalCommand?.includes("NETLIFY_DATABASE_URL_UNPOOLED") ?? false;
    const buildCommand =
      mode === "workspace"
        ? `APP_BASE_PATH=/${appName} VITE_APP_BASE_PATH=/${appName} NITRO_PRESET=netlify pnpm --filter ${appName} build`
        : "NITRO_PRESET=netlify pnpm build";
    const databaseSetup =
      'export DATABASE_URL=\\"${NETLIFY_DATABASE_URL:-$DATABASE_URL}\\"';
    const buildDatabasePrefix = usesUnpooledDatabase
      ? 'DATABASE_URL=\\"${NETLIFY_DATABASE_URL_UNPOOLED:-$DATABASE_URL}\\" '
      : "";
    const releaseDatabasePrefix = usesUnpooledDatabase
      ? 'DATABASE_URL=\\"${NETLIFY_DATABASE_URL_UNPOOLED:-$DATABASE_URL}\\" '
      : "";
    const releaseMigrations =
      ' && if [ \\"${CONTEXT:-}\\" = \\"production\\" ]; then ' +
      releaseDatabasePrefix +
      (mode === "workspace"
        ? `pnpm --filter ${appName} migrate:production`
        : "pnpm migrate:production") +
      "; fi";
    const command = `${databaseSetup} && ${buildDatabasePrefix}${buildCommand}${releaseMigrations}`;
    const publishPath = mode === "workspace" ? `apps/${appName}/dist` : "dist";
    const functionsPath =
      mode === "workspace"
        ? `apps/${appName}/.netlify/functions-internal`
        : ".netlify/functions-internal";

    content = content
      .replace(/^(\s*)command = ".*"$/m, `$1command = "${command}"`)
      .replace(
        /publish = "templates\/[^"]+\/dist"/g,
        `publish = "${publishPath}"`,
      )
      .replace(
        /functions = "templates\/[^"]+\/\.netlify\/functions-internal"/g,
        `functions = "${functionsPath}"`,
      )
      // Strip the `ignore` script line: it references a monorepo script path
      // (scripts/netlify-ignore-build.mjs) that doesn't exist in scaffolds, so
      // skip-unchanged would never work and every deploy logs a not-found error.
      .replace(/^\s*ignore\s*=\s*"[^"]*"\s*\n/m, "");

    if (mode === "workspace") {
      content = addWorkspaceMountNetlifyConfig(content, appName);
    }

    fs.writeFileSync(netlifyPath, content);
  } catch {}
}

function applyScaffoldIdentity(
  appDir: string,
  appName: string,
  templateName?: string,
  sourceIdentity?: ScaffoldSourceIdentity,
): void {
  rewriteTrackingAppId(appDir, appName, templateName, sourceIdentity);
  rewriteAgentChatAppId(appDir, appName, templateName, sourceIdentity);
  rewriteAppConfigIdentity(appDir, appName, sourceIdentity);
}

function rewriteAgentChatAppId(
  appDir: string,
  appName: string,
  templateName?: string,
  sourceIdentity?: ScaffoldSourceIdentity,
): void {
  const pluginPath = path.join(appDir, "server", "plugins", "agent-chat.ts");
  if (!fs.existsSync(pluginPath)) return;

  try {
    const content = fs.readFileSync(pluginPath, "utf-8");
    if (sourceIdentity) {
      const next = content
        .replace(
          /(createAgentChatPlugin\(\{[\s\S]*?\bappId:\s*)(["'])[^"']+\2/,
          (_match, prefix: string, quote: string) =>
            `${prefix}${quote}${appName}${quote}`,
        )
        .replace(
          /(const\s+options\s*=\s*\{[\s\S]*?\bappId:\s*)(["'])[^"']+\2/,
          (_match, prefix: string, quote: string) =>
            `${prefix}${quote}${appName}${quote}`,
        );
      if (next !== content) fs.writeFileSync(pluginPath, next);
      return;
    }
    const sourceAppIds = ["chat", "starter"];
    if (templateName && templateName !== appName) {
      sourceAppIds.push(templateName);
    }
    const pattern = new RegExp(
      `(appId:\\s*)(["'])(${sourceAppIds.map(escapeRegExp).join("|")})\\2`,
    );
    if (!pattern.test(content)) return;

    const next = content.replace(
      pattern,
      (_match, prefix: string, quote: string) =>
        `${prefix}${quote}${appName}${quote}`,
    );
    if (next !== content) {
      fs.writeFileSync(pluginPath, next);
    }
  } catch {}
}

function rewriteTrackingAppId(
  appDir: string,
  appName: string,
  templateName?: string,
  sourceIdentity?: ScaffoldSourceIdentity,
): void {
  const rootPath = path.join(appDir, "app", "root.tsx");
  if (!fs.existsSync(rootPath)) return;

  try {
    const content = fs.readFileSync(rootPath, "utf-8");
    const trackedTemplateName = trackingTemplateName(templateName);
    if (sourceIdentity) {
      const next = content.replace(
        /(configureTracking\(\{[\s\S]*?\bapp:\s*)(["'])[^"']+\2/,
        (_match, prefix: string, quote: string) =>
          `${prefix}${quote}${appName}${quote}`,
      );
      if (next !== content) fs.writeFileSync(rootPath, next);
      return;
    }
    const sourceAppIds = ["agent-native-[^\"']+", "\\{\\{APP_NAME\\}\\}"];
    if (templateName && templateName !== appName) {
      sourceAppIds.push(escapeRegExp(templateName));
    }
    if (isChatOnRampTemplate(templateName)) {
      sourceAppIds.push("starter", "chat");
    }
    const pattern = new RegExp(
      `(^\\s*app:\\s*)(["'])(?:${sourceAppIds.join("|")})\\2(\\s*,?)`,
      "m",
    );
    if (!pattern.test(content)) return;

    let next = content.replace(
      pattern,
      (_match, prefix: string, quote: string, suffix: string) =>
        `${prefix}${quote}${appName}${quote}${suffix}`,
    );

    if (
      trackedTemplateName &&
      trackedTemplateName !== appName &&
      !hasTrackingTemplate(next)
    ) {
      next = next.replace(
        /(^\s*app:\s*["'][^"']+["'],?\s*$)/m,
        (line) =>
          `${line}\n    template: ${JSON.stringify(trackedTemplateName)},`,
      );
    }

    if (next !== content) {
      fs.writeFileSync(rootPath, next);
    }
  } catch {}
}

function rewriteAppConfigIdentity(
  appDir: string,
  appName: string,
  sourceIdentity?: ScaffoldSourceIdentity,
): void {
  if (!sourceIdentity) return;
  const configPath = path.join(appDir, "app", "lib", "app-config.ts");
  if (!fs.existsSync(configPath)) return;
  try {
    const content = fs.readFileSync(configPath, "utf-8");
    const appTitle = appTitleForScaffold(appName);
    const next = content
      .replace(
        /(const\s+rawAppName\s*=\s*)(["'])[^"']*\2/,
        (_match, prefix: string, quote: string) =>
          `${prefix}${quote}${appName}${quote}`,
      )
      .replace(
        /(const\s+rawAppTitle\s*=\s*)(["'])[^"']*\2/,
        (_match, prefix: string, quote: string) =>
          `${prefix}${quote}${appTitle}${quote}`,
      );
    if (next !== content) fs.writeFileSync(configPath, next);
  } catch {}
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasTrackingTemplate(content: string): boolean {
  const match = content.match(/configureTracking\(\{[\s\S]*?\}\);/);
  return !!match && /^\s*template\s*:/m.test(match[0]);
}

function tryGitInit(dir: string): boolean {
  const env = envWithoutRepoOverrides();
  try {
    execFileSync("git", ["init"], { cwd: dir, stdio: "pipe", env });
    execFileSync("git", ["add", "-A"], { cwd: dir, stdio: "pipe", env });
    execFileSync(
      "git",
      ["commit", "-m", "Initial commit from agent-native create"],
      {
        cwd: dir,
        stdio: "pipe",
        env: {
          ...env,
          GIT_AUTHOR_NAME: "agent-native",
          GIT_AUTHOR_EMAIL: "noreply@agent-native.com",
          GIT_COMMITTER_NAME: "agent-native",
          GIT_COMMITTER_EMAIL: "noreply@agent-native.com",
        },
      },
    );
    return true;
  } catch {
    return false;
  }
}

function renameGitignore(dir: string): void {
  const src = path.join(dir, "_gitignore");
  const dst = path.join(dir, ".gitignore");
  if (!fs.existsSync(src)) return;
  fs.renameSync(src, dst);
  const contents = fs.readFileSync(dst, "utf8");
  const missingRules = [
    !contents.includes("data/*.lock") ? "data/*.lock" : null,
    !contents.includes(".agent-native/") ? ".agent-native/" : null,
  ].filter((rule): rule is string => Boolean(rule));
  if (missingRules.length === 0) return;
  fs.appendFileSync(
    dst,
    `${contents.endsWith("\n") ? "" : "\n"}${missingRules.join("\n")}\n`,
  );
}

function replacePlaceholders(
  dir: string,
  appName: string,
  appTitle: string,
  workspaceName?: string,
): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      replacePlaceholders(p, appName, appTitle, workspaceName);
      continue;
    }
    let content: string;
    try {
      content = fs.readFileSync(p, "utf-8");
    } catch {
      continue;
    }
    const hasWs =
      workspaceName !== undefined && content.includes("{{WORKSPACE_NAME}}");
    if (
      !content.includes("{{APP_NAME}}") &&
      !content.includes("{{APP_TITLE}}") &&
      !hasWs
    ) {
      continue;
    }
    let next = content;
    if (workspaceName !== undefined) {
      next = next.replace(/\{\{WORKSPACE_NAME\}\}/g, workspaceName);
    }
    next = next
      .replace(/\{\{APP_NAME\}\}/g, appName)
      .replace(/\{\{APP_TITLE\}\}/g, appTitle);
    fs.writeFileSync(p, next);
  }
}

function copyDir(
  src: string,
  dest: string,
  root?: string,
  opts?: { skipExisting?: boolean; materializeSymlinks?: boolean },
  destinationRoot?: string,
): void {
  const resolvedRoot = root ?? path.resolve(src);
  const resolvedDestinationRoot = destinationRoot ?? path.resolve(dest);
  const skipExisting = opts?.skipExisting ?? false;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    if (shouldSkipScaffoldEntry(entry.name, srcPath)) continue;
    const destPath = path.join(dest, entry.name);
    if (skipExisting && !entry.isDirectory() && fs.existsSync(destPath)) {
      continue;
    }
    if (entry.isSymbolicLink()) {
      const target = fs.readlinkSync(srcPath);
      const copiedTarget = rebaseAgentSymlinkTarget(
        resolvedRoot,
        resolvedDestinationRoot,
        srcPath,
        destPath,
        target,
      );
      if (!opts?.materializeSymlinks && copiedTarget !== undefined) {
        let stat: fs.Stats;
        try {
          stat = fs.statSync(srcPath);
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
          if (process.platform === "win32") {
            throw new Error(
              `Cannot copy dangling symlink at "${srcPath}" on Windows because its target type is unknown.`,
            );
          }
          fs.symlinkSync(copiedTarget, destPath);
          continue;
        }
        createAgentSymlink(
          copiedTarget,
          destPath,
          stat.isDirectory() ? "dir" : "file",
        );
      } else {
        try {
          const stat = fs.statSync(srcPath);
          if (stat.isDirectory()) {
            copyDir(
              srcPath,
              destPath,
              resolvedRoot,
              opts,
              resolvedDestinationRoot,
            );
          } else {
            fs.copyFileSync(srcPath, destPath);
          }
        } catch {
          // Broken symlink — skip silently
        }
      }
    } else if (entry.isDirectory()) {
      copyDir(srcPath, destPath, resolvedRoot, opts, resolvedDestinationRoot);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function shouldSkipScaffoldEntry(name: string, srcPath?: string): boolean {
  const pathParts = srcPath?.split(path.sep);
  if (
    name === "plans" &&
    pathParts?.at(-2) === "plan" &&
    pathParts.at(-3) === "templates"
  ) {
    return true;
  }
  if (name === "preview.html" && srcPath?.split(path.sep).includes("plans")) {
    return true;
  }
  if (
    /^settings(?:\..*)?\.json$/.test(name) &&
    srcPath?.split(path.sep).includes(".claude")
  ) {
    return true;
  }
  if (pathParts?.at(-2) === ".generated") {
    return name !== "bridge";
  }
  if (
    name === ".generated" &&
    srcPath &&
    fs.existsSync(path.join(srcPath, "bridge"))
  ) {
    return false;
  }
  if (
    name === "node_modules" ||
    name === ".agent-native" ||
    name === ".env" ||
    name === ".env.local" ||
    name === "pnpm-lock.yaml" ||
    name === ".netlify" ||
    name === ".vercel" ||
    name === ".generated" ||
    name === ".react-router" ||
    name === ".output" ||
    name === "build" ||
    name === "dist" ||
    name === "test-results" ||
    name === "playwright-report" ||
    name === ".DS_Store"
  ) {
    return true;
  }
  return (
    (name === "pglite" && pathParts?.at(-2) === "data") ||
    name.endsWith(".tmp.json")
  );
}
