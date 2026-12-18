import fs from "fs";
import path from "path";

import { isMap, parseDocument } from "yaml";

import { releasedFrameworkPackageVersion } from "./framework-package-versions.js";
import {
  BUILDER_CODE_STARTER_LOCAL_SKILLS,
  BUILDER_CODE_STARTER_PATCHED_SKILLS,
  FACTORY_TEMPLATE_LOCAL_SKILLS,
  FRAMEWORK_TEMPLATE_SHARED_SKILLS,
  WORKSPACE_SKILLS,
} from "./workspace-skill-policy.js";

const POSTGRES_DEPENDENCY_VERSION = "^3.4.9";
const NODE_PTY_BUILD_DEPENDENCY = "^12.4.0";
const NODE_PTY_PACKAGE_SELECTOR = "node-pty@*";
const REACT_ROUTER_BUILD_DEPENDENCIES = [
  "@react-router/dev",
  "@react-router/fs-routes",
  "react-router",
  "vite",
] as const;

export interface WorkspacifyOptions {
  appDir: string;
  appName: string;
  templateName?: string;
  workspaceRoot: string;
  workspaceCoreName: string;
  coreDependencyVersion?: string;
  dispatchDependencyVersion?: string;
  toolkitDependencyVersion?: string;
  agentKitDependencyVersion?: string;
  otelDependencyVersion?: string;
}

export function ensureNodePtyBuildDependency(workspaceRoot: string): void {
  const workspacePath = path.join(workspaceRoot, "pnpm-workspace.yaml");
  if (!fs.existsSync(workspacePath)) {
    throw new Error(
      `Cannot add the node-pty build dependency: ${workspacePath} does not exist`,
    );
  }

  const current = fs.readFileSync(workspacePath, "utf-8");
  const document = parseDocument(current);
  if (document.errors.length > 0) {
    throw new Error(
      `Cannot update ${workspacePath}: ${document.errors
        .map((error) => error.message)
        .join("; ")}`,
    );
  }

  const packageExtensions = document.getIn(["packageExtensions"]);
  if (document.has("packageExtensions") && packageExtensions === null) {
    document.set("packageExtensions", {});
  } else if (packageExtensions !== undefined && !isMap(packageExtensions)) {
    throw new Error(
      `Cannot update ${workspacePath}: packageExtensions must be a mapping`,
    );
  }

  if (
    document.getIn([
      "packageExtensions",
      NODE_PTY_PACKAGE_SELECTOR,
      "dependencies",
      "node-gyp",
    ]) === NODE_PTY_BUILD_DEPENDENCY
  ) {
    return;
  }

  document.setIn(
    [
      "packageExtensions",
      NODE_PTY_PACKAGE_SELECTOR,
      "dependencies",
      "node-gyp",
    ],
    NODE_PTY_BUILD_DEPENDENCY,
  );
  const updated = document.toString({ lineWidth: 0 });

  if (updated !== current) fs.writeFileSync(workspacePath, updated);
}

export function workspacifyApp(opts: WorkspacifyOptions): void {
  const { appDir, workspaceCoreName } = opts;
  const pinnedByWorkspace = (name: string, fallback: string | undefined) =>
    workspacePinnedVersion(opts.workspaceRoot, name) ?? fallback ?? "latest";
  const coreDependencyVersion = pinnedByWorkspace(
    "@agent-native/core",
    opts.coreDependencyVersion,
  );
  const dispatchDependencyVersion = pinnedByWorkspace(
    "@agent-native/dispatch",
    opts.dispatchDependencyVersion,
  );
  const toolkitDependencyVersion = pinnedByWorkspace(
    "@agent-native/toolkit",
    opts.toolkitDependencyVersion,
  );
  const agentKitDependencyVersion = pinnedByWorkspace(
    "@agent-native/agentkit",
    opts.agentKitDependencyVersion,
  );
  const otelDependencyVersion = pinnedByWorkspace(
    "@agent-native/otel",
    opts.otelDependencyVersion,
  );

  const pkgPath = path.join(appDir, "package.json");
  let hasNodePty = false;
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
          if (typeof val === "string" && val.startsWith("workspace:")) {
            if (key === "@agent-native/core") {
              deps[key] = coreDependencyVersion;
            }
            if (key === "@agent-native/dispatch") {
              deps[key] = dispatchDependencyVersion;
            }
            if (key === "@agent-native/toolkit") {
              deps[key] = toolkitDependencyVersion;
            }
            if (key === "@agent-native/design-system") {
              deps[key] =
                workspacePinnedVersion(opts.workspaceRoot, key) ??
                releasedFrameworkPackageVersion(key);
            }
            if (key === "@agent-native/agentkit") {
              deps[key] = agentKitDependencyVersion;
            }
            if (key === "@agent-native/otel") {
              deps[key] = otelDependencyVersion;
            }
          }
        }
      }
      pkg.dependencies = pkg.dependencies ?? {};
      pkg.dependencies[workspaceCoreName] = "workspace:*";
      pkg.dependencies.postgres ??= POSTGRES_DEPENDENCY_VERSION;
      ensureReactRouterBuildDependencies(pkg);
      hasNodePty = [
        pkg.dependencies,
        pkg.devDependencies,
        pkg.peerDependencies,
        pkg.optionalDependencies,
      ].some((deps) => Boolean(deps?.["node-pty"]));
      if (pkg.pnpm && typeof pkg.pnpm === "object") {
        delete pkg.pnpm.onlyBuiltDependencies;
        if (Object.keys(pkg.pnpm).length === 0) {
          delete pkg.pnpm;
        }
      }
      pkg.devDependencies = pkg.devDependencies ?? {};
      pkg.devDependencies["@assistant-ui/store"] ??= ">=0.2.9 <0.2.14";
      pkg.devDependencies["@assistant-ui/tap"] ??= "^0.5.14";
      fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
    } catch {
      // Non-fatal: leave package.json unchanged.
    }
  }
  if (hasNodePty) ensureNodePtyBuildDependency(opts.workspaceRoot);

  for (const f of ["learnings.defaults.md", "pnpm-workspace.yaml"]) {
    const p = path.join(appDir, f);
    try {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    } catch {
      // Non-fatal: leave the file in place.
    }
  }

  linkInheritedWorkspaceSkills(opts);

  const agentsPath = path.join(appDir, "AGENTS.md");
  if (fs.existsSync(agentsPath)) {
    try {
      let content = fs.readFileSync(agentsPath, "utf-8");
      content = content
        .replace(
          "The terminal cwd is the framework root. Always `cd` to this template's root before running any action:",
          `The terminal cwd is the workspace root. Always \`cd\` to this app's root before running any action:`,
        )
        .replace(
          /cd templates\/[^ \n]+ && pnpm action/g,
          `cd apps/${opts.appName} && pnpm action`,
        );
      fs.writeFileSync(agentsPath, content);
    } catch {
      // Non-fatal: leave AGENTS.md unchanged.
    }
  }

  if (["starter", "chat"].includes(opts.templateName ?? opts.appName)) {
    writeInheritedChatPlugin(appDir, workspaceCoreName, {
      fileName: "auth.ts",
      exportName: "defaultAuthPlugin",
    });
    writeInheritedChatAgentChatPlugin(appDir, workspaceCoreName, opts.appName);
  } else if (opts.templateName === "builder-code-starter") {
    // The starter keeps its own agent-chat plugin (guard, prompt), but the
    // appId it inherits from Chat must become this app's.
    renameInheritedChatAppId(appDir, opts.appName);
  }
}

function renameInheritedChatAppId(appDir: string, appId: string): void {
  const pluginPath = path.join(appDir, "server", "plugins", "agent-chat.ts");
  if (!fs.existsSync(pluginPath)) return;
  const content = fs.readFileSync(pluginPath, "utf-8");
  const next = content.replace(
    /(\bappId:\s*)(["'])chat\2/,
    (_match, prefix: string, quote: string) =>
      `${prefix}${quote}${appId}${quote}`,
  );
  if (next !== content) fs.writeFileSync(pluginPath, next);
}

// Skills a template ships as its own; workspace linking must not prune them.
const TEMPLATE_LOCAL_SKILLS: Record<string, readonly string[]> = {
  factory: FACTORY_TEMPLATE_LOCAL_SKILLS,
  "builder-code-starter": [
    ...BUILDER_CODE_STARTER_LOCAL_SKILLS,
    ...BUILDER_CODE_STARTER_PATCHED_SKILLS,
  ],
};

function linkInheritedWorkspaceSkills(opts: WorkspacifyOptions): void {
  const workspaceSkillsDir = path.join(opts.workspaceRoot, ".agents", "skills");
  if (!fs.existsSync(workspaceSkillsDir)) return;

  removeCopiedFrameworkSkills(opts.appDir, {
    allowUnverified: true,
    preserveLocalSkills: TEMPLATE_LOCAL_SKILLS[opts.templateName ?? ""] ?? [],
  });
  linkWorkspaceSkills(opts.appDir, opts.workspaceRoot);
}

function skillDirContentsMatch(sourceDir: string, targetDir: string): boolean {
  const sourceStat = fs.lstatSync(sourceDir, { throwIfNoEntry: false });
  const targetStat = fs.lstatSync(targetDir, { throwIfNoEntry: false });
  if (!sourceStat?.isDirectory() || !targetStat?.isDirectory()) return false;

  const sourceEntries = fs.readdirSync(sourceDir, { withFileTypes: true });
  const targetEntries = fs.readdirSync(targetDir, { withFileTypes: true });
  if (sourceEntries.length !== targetEntries.length) return false;

  return sourceEntries.every((sourceEntry) => {
    const sourcePath = path.join(sourceDir, sourceEntry.name);
    const targetPath = path.join(targetDir, sourceEntry.name);
    const targetEntry = targetEntries.find(
      (entry) => entry.name === sourceEntry.name,
    );
    if (!targetEntry) return false;

    if (sourceEntry.isSymbolicLink()) {
      return (
        targetEntry.isSymbolicLink() &&
        fs.readlinkSync(sourcePath) === fs.readlinkSync(targetPath)
      );
    }
    if (sourceEntry.isDirectory()) {
      return (
        targetEntry.isDirectory() &&
        skillDirContentsMatch(sourcePath, targetPath)
      );
    }
    return (
      sourceEntry.isFile() &&
      targetEntry.isFile() &&
      fs.readFileSync(sourcePath).equals(fs.readFileSync(targetPath))
    );
  });
}

export function removeCopiedFrameworkSkills(
  appDir: string,
  options: {
    workspaceRoot?: string;
    allowUnverified?: boolean;
    preserveLocalSkills?: readonly string[];
  } = {},
): string[] {
  const appSkillsDir = path.join(appDir, ".agents", "skills");
  const workspaceSkillsDir = options.workspaceRoot
    ? path.join(options.workspaceRoot, ".agents", "skills")
    : undefined;
  const preserved: string[] = [];
  const preserveLocalSkills = new Set(options.preserveLocalSkills ?? []);
  for (const skill of FRAMEWORK_TEMPLATE_SHARED_SKILLS) {
    if (preserveLocalSkills.has(skill)) continue;
    const localPath = path.join(appSkillsDir, skill);
    const stat = fs.lstatSync(localPath, { throwIfNoEntry: false });
    if (!stat || stat.isSymbolicLink()) continue;

    const workspacePath = workspaceSkillsDir
      ? path.join(workspaceSkillsDir, skill)
      : undefined;
    if (
      !options.allowUnverified &&
      (!workspacePath || !skillDirContentsMatch(workspacePath, localPath))
    ) {
      preserved.push(skill);
      continue;
    }
    fs.rmSync(localPath, { recursive: true, force: true });
  }
  return preserved;
}

export function linkWorkspaceSkills(
  appDir: string,
  workspaceRoot: string,
  selectedSkills: readonly string[] = WORKSPACE_SKILLS,
): string[] {
  const appSkillsDir = path.join(appDir, ".agents", "skills");
  const workspaceSkillsDir = path.join(workspaceRoot, ".agents", "skills");
  if (!fs.existsSync(workspaceSkillsDir)) return [];

  fs.mkdirSync(appSkillsDir, { recursive: true });
  const preserved: string[] = [];
  for (const skill of selectedSkills) {
    const inheritedPath = path.join(workspaceSkillsDir, skill);
    if (!fs.existsSync(inheritedPath)) continue;

    const linkPath = path.join(appSkillsDir, skill);
    const existing = fs.lstatSync(linkPath, { throwIfNoEntry: false });
    if (
      existing &&
      !existing.isSymbolicLink() &&
      !skillDirContentsMatch(inheritedPath, linkPath)
    ) {
      preserved.push(skill);
      continue;
    }
    fs.rmSync(linkPath, { recursive: true, force: true });

    try {
      fs.symlinkSync(
        path.relative(appSkillsDir, inheritedPath),
        linkPath,
        "dir",
      );
    } catch (error) {
      throw new Error(
        `Could not link inherited workspace skill ${skill} into ${appSkillsDir}: ${
          error instanceof Error ? error.message : String(error)
        }`,
        { cause: error },
      );
    }
  }
  return preserved;
}

function workspacePinnedVersion(
  workspaceRoot: string,
  name: string,
): string | null {
  const pkgPath = path.join(workspaceRoot, "package.json");
  if (!fs.existsSync(pkgPath)) return null;
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
  for (const depType of ["dependencies", "devDependencies"] as const) {
    const version = pkg[depType]?.[name];
    if (typeof version !== "string") continue;
    if (version === "latest" || version === "catalog:") return null;
    if (/^(file|link|workspace|portal|git\+|github|https?):/.test(version)) {
      return null;
    }
    return version;
  }
  return null;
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
    pkg.dependencies[key] = existing;
    delete pkg.devDependencies?.[key];
    delete pkg.peerDependencies?.[key];
  }
}

function writeInheritedChatPlugin(
  appDir: string,
  workspaceCoreName: string,
  opts: { fileName: string; exportName: string },
): void {
  const pluginsDir = path.join(appDir, "server", "plugins");
  fs.mkdirSync(pluginsDir, { recursive: true });
  const pluginPath = path.join(pluginsDir, opts.fileName);
  fs.writeFileSync(
    pluginPath,
    [
      `import { ${opts.exportName} as frameworkDefault } from "@agent-native/core/server";`,
      `import * as workspaceServer from ${JSON.stringify(`${workspaceCoreName}/server`)};`,
      "",
      `const workspacePlugin = (workspaceServer as Record<string, unknown>).${opts.exportName};`,
      "",
      'export default typeof workspacePlugin === "function"',
      "  ? workspacePlugin",
      "  : frameworkDefault;",
      "",
    ].join("\n"),
  );
}

function writeInheritedChatAgentChatPlugin(
  appDir: string,
  workspaceCoreName: string,
  appId: string,
): void {
  const pluginsDir = path.join(appDir, "server", "plugins");
  fs.mkdirSync(pluginsDir, { recursive: true });
  const pluginPath = path.join(pluginsDir, "agent-chat.ts");
  fs.writeFileSync(
    pluginPath,
    [
      `import {`,
      `  createAgentChatPlugin,`,
      `  loadActionsFromStaticRegistry,`,
      `  type AgentChatPluginOptions,`,
      `} from "@agent-native/core/server";`,
      `import * as workspaceServer from ${JSON.stringify(`${workspaceCoreName}/server`)};`,
      `import actionsRegistry from "../../.generated/actions-registry.js";`,
      "",
      `const createWorkspaceAgentChatPlugin = (workspaceServer as Record<string, unknown>).createWorkspaceAgentChatPlugin;`,
      `const options = {`,
      `  appId: ${JSON.stringify(appId)},`,
      `  actions: loadActionsFromStaticRegistry(actionsRegistry),`,
      `} satisfies AgentChatPluginOptions;`,
      "",
      `export default typeof createWorkspaceAgentChatPlugin === "function"`,
      `  ? (createWorkspaceAgentChatPlugin as (options: AgentChatPluginOptions) => unknown)(options)`,
      `  : createAgentChatPlugin(options);`,
      "",
    ].join("\n"),
  );
}

export function parseWorkspaceScope(workspaceCoreName: string): string {
  const m = workspaceCoreName.match(/^@([^/]+)\//);
  return m ? m[1] : "";
}
