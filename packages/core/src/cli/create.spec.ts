import { execFileSync } from "child_process";
import fs from "fs";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { createServer as createTcpServer, type Socket } from "node:net";
import os from "os";
import path from "path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parse as parseYaml } from "yaml";

import {
  createApp,
  _applyScaffoldIdentity,
  _assertCommunityTemplateRoot,
  _assertCommunityArchiveLogicalSize,
  _assertSafeCommunityArchiveListing,
  _communityTemplateTarballUrl,
  _communityTemplateTrustMessage,
  _copyDir,
  _downloadAndExtract,
  _downloadToFile,
  _ensureScaffoldEmailBrandingConfig,
  _ensureScaffoldAppDbSchema,
  _fixPackageJsonName,
  _fixWebManifestName,
  _discoverEnclosingRepo,
  _getCoreDependencyVersion,
  _extractSparseTag,
  _extractTarball,
  _mergeWorkspaceYamlListItems,
  _mergeWorkspaceYamlSections,
  _postProcessStandalone,
  _prepareLocalWorkspaceOverrides,
  _scaffoldAppTemplate,
  _scaffoldOneAppIntoWorkspace,
  _CreateWizardCancelledError,
  _parseCommunityTemplateSelection,
  _removeWorkspaceOnlyTemplateWiring,
  _resolveCommunityTemplateSource,
  _discoverCommunityWorkspaceApps,
  _ensureGuardedScaffold,
  _normalizeCommunityWorkspaceAppDependencies,
  _materializeArchiveSymlinks,
  _standaloneTemplatePromptOptions,
  _startShapePromptOptions,
  _tarExtractArgs,
  _validateCommunityArchive,
  _workspaceAppNameForTemplateSelection,
} from "./create.js";
import { GitHttpUnavailableError } from "./git-http.js";
import { createAgentSymlink } from "./setup-agents.js";
import { resolveTarExecutable } from "./tar-command.js";

let tmpDir: string;

function allDeps(pkg: Record<string, any>): Record<string, string> {
  return {
    ...pkg.dependencies,
    ...pkg.devDependencies,
    ...pkg.peerDependencies,
  };
}

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-native-create-test-"));
  process.chdir(tmpDir);
});

afterEach(() => {
  fs.rmSync(tmpDir, {
    recursive: true,
    force: true,
    maxRetries: 5,
    retryDelay: 100,
  });
  vi.restoreAllMocks();
});

describe("createApp", { timeout: 30000 }, () => {
  it("keeps commented workspace override sections intact when merging", () => {
    const workspaceYaml = [
      "overrides: # Application-specific pins",
      '  nf3: "0.3.17"',
      "# Keep the local package override below with this section.",
      '  local-lib: "file:./local-lib"',
      "allowBuilds:",
      "  esbuild: true",
    ].join("\n");

    const merged = _mergeWorkspaceYamlSections(workspaceYaml, {
      overrides: {
        nf3: '"0.3.17"',
        "new-lib": '"1.0.0"',
      },
    });

    expect(merged.match(/^overrides:/gm)).toHaveLength(1);
    expect(merged.match(/^  nf3:/gm)).toHaveLength(1);
    expect(merged).toContain(
      "# Keep the local package override below with this section.",
    );
    expect(merged).toContain('  new-lib: "1.0.0"');
  });

  it("recognizes quoted override keys at the workspace's existing indentation", () => {
    const workspaceYaml = [
      "overrides:",
      "    '@agent-native/core': '1.2.3'",
      "    other: 4.5.6",
      "allowBuilds:",
      "  esbuild: true",
    ].join("\n");

    const merged = _mergeWorkspaceYamlSections(workspaceYaml, {
      overrides: {
        "@agent-native/core": "'1.2.3'",
        "@agent-native/agentkit": "'2.3.4'",
      },
    });

    expect(merged.match(/^    '@agent-native\/core':/gm)).toHaveLength(1);
    expect(merged).toContain("    @agent-native/agentkit: '2.3.4'");
  });

  it("merges missing entries into flow-style workspace mappings", () => {
    const workspaceYaml = [
      'overrides: { nf3: "0.3.17" }',
      "allowBuilds:",
      "  esbuild: true",
    ].join("\n");

    const merged = _mergeWorkspaceYamlSections(workspaceYaml, {
      overrides: { "new-lib": '"1.0.0"' },
    });

    expect(merged.match(/^overrides:/gm)).toHaveLength(1);
    expect(parseYaml(merged)).toMatchObject({
      overrides: { nf3: "0.3.17", "new-lib": "1.0.0" },
    });
  });

  it("merges and deduplicates quoted entries in flow-style lists", () => {
    const workspaceYaml = [
      'minimumReleaseAgeExclude: ["@agent-native/toolkit"]',
      "allowBuilds:",
      "  esbuild: true",
    ].join("\n");

    const merged = _mergeWorkspaceYamlListItems(
      workspaceYaml,
      "minimumReleaseAgeExclude",
      ['"@agent-native/toolkit"', '"@agent-native/recap-cli"'],
    );

    expect(merged.match(/^minimumReleaseAgeExclude:/gm)).toHaveLength(1);
    expect(parseYaml(merged).minimumReleaseAgeExclude).toEqual([
      "@agent-native/toolkit",
      "@agent-native/recap-cli",
    ]);
  });

  it("merges into sections whose keys are quoted", () => {
    const workspaceYaml = [
      '"minimumReleaseAgeExclude":',
      '  - "@agent-native/core"',
      "'overrides':",
      '  nf3: "0.3.17"',
    ].join("\n");

    const merged = _mergeWorkspaceYamlSections(
      _mergeWorkspaceYamlListItems(workspaceYaml, "minimumReleaseAgeExclude", [
        '"@agent-native/core"',
        '"@agent-native/*"',
      ]),
      { overrides: { nf3: '"0.3.17"', "new-lib": '"1.0.0"' } },
    );

    expect(parseYaml(merged)).toEqual({
      minimumReleaseAgeExclude: ["@agent-native/*", "@agent-native/core"],
      overrides: { nf3: "0.3.17", "new-lib": "1.0.0" },
    });
  });

  it("keeps column-zero list items that hold a colon inside their section", () => {
    const workspaceYaml = [
      "minimumReleaseAgeExclude:",
      '- "legacy:@scope/pkg"',
      '- "@agent-native/core"',
      "overrides:",
      '  nf3: "0.3.17"',
    ].join("\n");

    const merged = _mergeWorkspaceYamlListItems(
      workspaceYaml,
      "minimumReleaseAgeExclude",
      ['"@agent-native/core"', '"@agent-native/*"'],
    );

    expect(parseYaml(merged)).toEqual({
      minimumReleaseAgeExclude: [
        "@agent-native/*",
        "legacy:@scope/pkg",
        "@agent-native/core",
      ],
      overrides: { nf3: "0.3.17" },
    });
  });

  it("fails clearly for scalar values in sections it needs to merge", () => {
    expect(() =>
      _mergeWorkspaceYamlSections("overrides: null", {
        overrides: { "new-lib": '"1.0.0"' },
      }),
    ).toThrow(/Convert it to block style before scaffolding/);
  });

  it("does not corrupt commented flow-style YAML collections", () => {
    expect(() =>
      _mergeWorkspaceYamlSections(
        'overrides: { nf3: "0.3.17", # keep this pin documented\n  }',
        { overrides: { "new-lib": '"1.0.0"' } },
      ),
    ).toThrow(/Convert it to block style before scaffolding/);
  });

  it("surfaces unsupported workspace YAML while post-processing", () => {
    const targetDir = path.join(tmpDir, "unsupported-yaml");
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(
      path.join(targetDir, "package.json"),
      JSON.stringify({ name: "unsupported-yaml" }),
    );
    fs.writeFileSync(
      path.join(targetDir, "pnpm-workspace.yaml"),
      'overrides: { nf3: "0.3.17", # keep this pin documented\n  }\n',
    );

    expect(() =>
      _postProcessStandalone("unsupported-yaml", targetDir, "chat"),
    ).toThrow(/Convert it to block style before scaffolding/);
  });

  it("does not persist local package overrides when a community picker cancels", async () => {
    const previousLocalCore = process.env.AGENT_NATIVE_CREATE_USE_LOCAL_CORE;
    process.env.AGENT_NATIVE_CREATE_USE_LOCAL_CORE = "1";
    const workspaceRoot = path.join(tmpDir, "workspace");
    const workspaceYaml = 'packages:\n  - "apps/*"\n';
    fs.mkdirSync(path.join(workspaceRoot, "apps"), { recursive: true });
    fs.writeFileSync(
      path.join(workspaceRoot, "pnpm-workspace.yaml"),
      workspaceYaml,
    );
    const clack = {
      cancel: () => {},
      note: () => {},
      outro: () => {},
      spinner: () => ({ start: () => {}, stop: () => {} }),
    } as unknown as typeof import("@clack/prompts");
    const appPicker = async () => {
      throw new _CreateWizardCancelledError();
    };
    const scaffoldTemplate: typeof _scaffoldAppTemplate = async (
      _targetDir,
      _template,
      options,
    ) => {
      await options?.selectCommunityWorkspaceApp?.([
        { name: "dashboard", label: "Dashboard" },
      ]);
      throw new Error("Expected the picker to cancel before scaffolding.");
    };

    try {
      await expect(
        _scaffoldOneAppIntoWorkspace(
          { workspaceRoot, workspaceCoreName: "@test/shared" },
          "dashboard",
          "community:acme/apps",
          clack,
          false,
          appPicker,
          scaffoldTemplate,
        ),
      ).resolves.toBe(false);
      expect(
        fs.readFileSync(
          path.join(workspaceRoot, "pnpm-workspace.yaml"),
          "utf-8",
        ),
      ).toBe(workspaceYaml);
      expect(fs.existsSync(path.join(workspaceRoot, "apps/dashboard"))).toBe(
        false,
      );
    } finally {
      if (previousLocalCore === undefined) {
        delete process.env.AGENT_NATIVE_CREATE_USE_LOCAL_CORE;
      } else {
        process.env.AGENT_NATIVE_CREATE_USE_LOCAL_CORE = previousLocalCore;
      }
    }
  });

  it("validates local overrides before mutating an existing workspace", async () => {
    const workspaceRoot = path.join(tmpDir, "merge-failure-workspace");
    const workspaceYaml = [
      'packages:\n  - "apps/*"',
      'overrides: { nf3: "0.3.17", # keep this pin documented',
      "  }",
      "",
    ].join("\n");
    const rootPackageJson = JSON.stringify({
      name: "merge-failure-workspace",
      scripts: { test: "vitest" },
    });
    fs.mkdirSync(path.join(workspaceRoot, "apps"), { recursive: true });
    fs.writeFileSync(
      path.join(workspaceRoot, "pnpm-workspace.yaml"),
      workspaceYaml,
    );
    fs.writeFileSync(path.join(workspaceRoot, "package.json"), rootPackageJson);
    const clack = {
      cancel: vi.fn(),
      note: vi.fn(),
      outro: vi.fn(),
      spinner: () => ({ start: vi.fn(), stop: vi.fn() }),
    } as unknown as typeof import("@clack/prompts");
    const scaffoldTemplate: typeof _scaffoldAppTemplate = async (appDir) => {
      fs.mkdirSync(appDir, { recursive: true });
      fs.writeFileSync(
        path.join(appDir, "package.json"),
        JSON.stringify({ name: "calendar", dependencies: {} }),
      );
      return {};
    };
    const exit = vi.spyOn(process, "exit").mockImplementation((code) => {
      throw new Error(`process.exit(${code ?? 0})`);
    });

    await expect(
      _scaffoldOneAppIntoWorkspace(
        { workspaceRoot, workspaceCoreName: "@test/shared" },
        "calendar",
        "calendar",
        clack,
        false,
        undefined,
        scaffoldTemplate,
        (targetDir) =>
          _prepareLocalWorkspaceOverrides(
            targetDir,
            { '"@agent-native/toolkit"': '"file:./toolkit.tgz"' },
            null,
          ),
      ),
    ).rejects.toThrow("process.exit(1)");

    expect(exit).toHaveBeenCalledWith(1);
    expect(clack.cancel).toHaveBeenCalledWith(
      expect.stringMatching(/Convert it to block style before scaffolding/),
    );
    expect(fs.existsSync(path.join(workspaceRoot, "apps/calendar"))).toBe(
      false,
    );
    expect(fs.existsSync(path.join(workspaceRoot, "packages/scheduling"))).toBe(
      false,
    );
    expect(
      fs.readFileSync(path.join(workspaceRoot, "package.json"), "utf-8"),
    ).toBe(rootPackageJson);
    expect(
      fs.readFileSync(path.join(workspaceRoot, "pnpm-workspace.yaml"), "utf-8"),
    ).toBe(workspaceYaml);
  });

  it("does not treat commented release-age items as configured exceptions", () => {
    const workspaceYaml = [
      "minimumReleaseAgeExclude: # Exact internal packages",
      "  - @agent-native/core",
      "# Revisit this exception after the next stable release:",
      "#  - @agent-native/agentkit",
      "allowBuilds:",
      "  esbuild: true",
    ].join("\n");

    const merged = _mergeWorkspaceYamlListItems(
      workspaceYaml,
      "minimumReleaseAgeExclude",
      ["@agent-native/agentkit"],
    );

    expect(merged.match(/^minimumReleaseAgeExclude:/gm)).toHaveLength(1);
    expect(merged.match(/^  - @agent-native\/agentkit$/gm)).toHaveLength(1);
    expect(merged).toContain("#  - @agent-native/agentkit");
  });

  it("recognizes quoted release-age entries and preserves list indentation", () => {
    const workspaceYaml = [
      "minimumReleaseAgeExclude:",
      '    - "@agent-native/core" # existing exception',
      "    - @agent-native/agentkit",
      "allowBuilds:",
      "  esbuild: true",
    ].join("\n");

    const merged = _mergeWorkspaceYamlListItems(
      workspaceYaml,
      "minimumReleaseAgeExclude",
      ['"@agent-native/core"', '"@agent-native/recap"'],
    );

    expect(merged.match(/^    - "@agent-native\/core"/gm)).toHaveLength(1);
    expect(merged).toContain('    - "@agent-native/recap"');
  });

  it("adds the guard contract to a community-style build without overwriting its doctor", () => {
    const root = path.join(tmpDir, "community-app");
    fs.mkdirSync(root, { recursive: true });
    fs.writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify({
        name: "community-app",
        scripts: {
          build: "vite build",
          doctor: "custom doctor",
          "agent-native:doctor": "custom doctor",
        },
      }),
    );
    fs.writeFileSync(path.join(root, "AGENTS.md"), "# Community app\n");

    _ensureGuardedScaffold(root);

    const pkg = JSON.parse(
      fs.readFileSync(path.join(root, "package.json"), "utf-8"),
    );
    expect(pkg.scripts.doctor).toBe("custom doctor");
    expect(pkg.scripts["agent-native:doctor"]).toBe(
      "custom doctor && agent-native doctor",
    );
    expect(pkg.scripts.prebuild).toBe("agent-native doctor --strict");
    expect(
      JSON.parse(
        fs.readFileSync(path.join(root, "agent-native.json"), "utf-8"),
      ),
    ).toMatchObject({ doctor: { failOnBuild: true } });
    expect(fs.readFileSync(path.join(root, "AGENTS.md"), "utf-8")).toContain(
      "Guarded verification",
    );
  });

  it("makes Chat the first and default create option", () => {
    const prompt = _startShapePromptOptions();

    expect(prompt.initialValue).toBe("chat");
    expect(prompt.options.map((option) => option.value)).toEqual([
      "chat",
      "template",
      "community",
      "headless",
    ]);
    expect(
      prompt.options.find((option) => option.value === "template")?.label,
    ).toBe("First-party template(s)");
  });

  it("offers community templates in the standalone picker", () => {
    expect(
      _standaloneTemplatePromptOptions().find(
        (option) => option.value === "community",
      ),
    ).toMatchObject({
      label: "Community template",
      hint: expect.stringContaining("third-party"),
    });
  });

  it("derives workspace app names from GitHub template repo names", () => {
    expect(
      _workspaceAppNameForTemplateSelection("github:acme/customer-portal"),
    ).toBe("customer-portal");
    expect(_workspaceAppNameForTemplateSelection("github:acme/123-crm")).toBe(
      "app-123-crm",
    );
    expect(
      _workspaceAppNameForTemplateSelection(
        "community:https://github.com/acme/customer-portal.git#v2",
      ),
    ).toBe("customer-portal");
    expect(
      _workspaceAppNameForTemplateSelection(
        "https://github.com/acme/platform?app=analytics#v2",
      ),
    ).toBe("analytics");
  });

  it("scaffolds a directory with the app name", async () => {
    await createApp("my-app", { template: "blank" });
    expect(fs.existsSync(path.join(tmpDir, "my-app"))).toBe(true);
  });

  it("replaces {{APP_NAME}} in package.json", async () => {
    await createApp("hello-world", { template: "blank" });
    const pkg = JSON.parse(
      fs.readFileSync(
        path.join(tmpDir, "hello-world", "package.json"),
        "utf-8",
      ),
    );
    expect(pkg.name).toBe("hello-world");
    expect(pkg.name).not.toContain("{{");
  });

  it("gives generated apps editable transactional email branding", async () => {
    await createApp("try-marisco", { template: "chat" });
    const configPath = path.join(
      tmpDir,
      "try-marisco",
      "server",
      "plugins",
      "agent-native-email-branding.ts",
    );

    expect(fs.readFileSync(configPath, "utf-8")).toContain(
      'name: "Try Marisco"',
    );
    expect(fs.readFileSync(configPath, "utf-8")).toContain(
      'sourceTemplate: "chat"',
    );
    expect(fs.readFileSync(configPath, "utf-8")).toContain('homePath: "/home"');
  });

  it("does not force an authenticated home on headless or community scaffolds", () => {
    for (const [index, templateName] of [
      "headless",
      "community:acme/customer-portal",
    ].entries()) {
      const root = path.join(tmpDir, `custom-${index}`);
      fs.mkdirSync(root, { recursive: true });

      _ensureScaffoldEmailBrandingConfig(root, `custom-${index}`, templateName);

      expect(
        fs.readFileSync(
          path.join(
            root,
            "server",
            "plugins",
            "agent-native-email-branding.ts",
          ),
          "utf-8",
        ),
      ).not.toContain("homePath");
    }
  });

  it("scaffolds dedicated app schemas for blank starters and rewrites app_starter in drizzle scaffolds", () => {
    const blankRoot = path.join(tmpDir, "crm-app");
    fs.mkdirSync(blankRoot, { recursive: true });
    _ensureScaffoldAppDbSchema(blankRoot, "crm-app", "chat");

    const schemaFile = path.join(blankRoot, "server/db/schema.ts");
    const configFile = path.join(blankRoot, "server/plugins/database.ts");
    expect(fs.readFileSync(schemaFile, "utf-8")).toContain(
      'defineAppSchema("app_crm_app")',
    );
    expect(fs.readFileSync(configFile, "utf-8")).toContain(
      "schema: appSchema.schemaName",
    );

    const drizzleRoot = path.join(tmpDir, "billing");
    fs.mkdirSync(path.join(drizzleRoot, "drizzle"), { recursive: true });
    fs.writeFileSync(
      path.join(drizzleRoot, "drizzle/schema.ts"),
      'export const appSchema = defineAppSchema("app_starter");\n',
    );
    _ensureScaffoldAppDbSchema(drizzleRoot, "billing", "builder-code-starter");
    expect(
      fs.readFileSync(path.join(drizzleRoot, "drizzle/schema.ts"), "utf-8"),
    ).toContain('defineAppSchema("app_billing")');

    const existingRoot = path.join(tmpDir, "legacy");
    fs.mkdirSync(path.join(existingRoot, "server/db"), { recursive: true });
    const legacySchema = 'export const notes = pgTable("notes", {});\n';
    fs.writeFileSync(
      path.join(existingRoot, "server/db/schema.ts"),
      legacySchema,
    );
    _ensureScaffoldAppDbSchema(existingRoot, "legacy", "mail");
    expect(
      fs.readFileSync(path.join(existingRoot, "server/db/schema.ts"), "utf-8"),
    ).toBe(legacySchema);
  });

  it("keeps the blank scaffold headless instead of generating UI files", async () => {
    await createApp("my-app", { template: "blank" });
    const root = path.join(tmpDir, "my-app");

    expect(fs.existsSync(path.join(root, "app"))).toBe(false);
    expect(fs.existsSync(path.join(root, "vite.config.ts"))).toBe(false);
    expect(fs.existsSync(path.join(root, "react-router.config.ts"))).toBe(
      false,
    );
  });

  it("replaces {{APP_NAME}} in AGENTS.md", async () => {
    await createApp("my-cool-app", { template: "blank" });
    const agentsPath = path.join(tmpDir, "my-cool-app", "AGENTS.md");
    if (fs.existsSync(agentsPath)) {
      const content = fs.readFileSync(agentsPath, "utf-8");
      expect(content).not.toContain("{{APP_NAME}}");
      expect(content).toContain("my-cool-app");
    }
  });

  it("does not create a circular symlink inside .agents/skills", async () => {
    await createApp("my-app", { template: "blank" });
    const skillsDir = path.join(tmpDir, "my-app", ".agents", "skills");
    if (fs.existsSync(skillsDir)) {
      const entries = fs.readdirSync(skillsDir);
      expect(entries).not.toContain("skills");
    }
  });

  it.skipIf(process.platform === "win32")(
    "preserves an in-tree dangling directory symlink while copying a directory",
    () => {
      const source = path.join(tmpDir, "source");
      const destination = path.join(tmpDir, "destination");
      const sourceTarget = path.join(source, "missing-target");
      const sourceLink = path.join(source, "shortcut");
      const destinationTarget = path.join(destination, "missing-target");
      const destinationLink = path.join(destination, "shortcut");

      fs.mkdirSync(sourceTarget, { recursive: true });
      fs.mkdirSync(destinationTarget, { recursive: true });
      fs.mkdirSync(source, { recursive: true });
      createAgentSymlink("missing-target", sourceLink, "dir");
      fs.rmSync(sourceTarget, { recursive: true });

      expect(() => _copyDir(source, destination)).not.toThrow();
      expect(fs.lstatSync(destinationLink).isSymbolicLink()).toBe(true);
      expect(fs.statSync(destinationLink).isDirectory()).toBe(true);
      expect(fs.readdirSync(destinationLink)).toEqual([]);
    },
  );

  it("fails rather than guessing the type of a dangling in-tree symlink on Windows", () => {
    const source = path.join(tmpDir, "source");
    const destination = path.join(tmpDir, "destination");
    const destinationLink = path.join(destination, "shortcut");
    const sourceEntry = {
      name: "shortcut",
      isSymbolicLink: () => true,
    } as fs.Dirent;
    const originalPlatform = Object.getOwnPropertyDescriptor(
      process,
      "platform",
    );

    fs.mkdirSync(source);
    const readdir = vi.spyOn(fs, "readdirSync").mockReturnValue([sourceEntry]);
    const readlink = vi
      .spyOn(fs, "readlinkSync")
      .mockReturnValue("missing-file");
    const danglingStat = Object.assign(new Error("ENOENT"), {
      code: "ENOENT",
    });
    const stat = vi.spyOn(fs, "statSync").mockImplementation(() => {
      throw danglingStat;
    });
    const createSymlink = vi
      .spyOn(fs, "symlinkSync")
      .mockImplementation(() => undefined);
    Object.defineProperty(process, "platform", {
      ...originalPlatform,
      value: "win32",
    });

    try {
      expect(() => _copyDir(source, destination)).toThrow(
        /target type is unknown/,
      );
      expect(createSymlink).not.toHaveBeenCalled();
      expect(() => fs.lstatSync(destinationLink)).toThrow();
    } finally {
      createSymlink.mockRestore();
      stat.mockRestore();
      readlink.mockRestore();
      readdir.mockRestore();
      if (originalPlatform) {
        Object.defineProperty(process, "platform", originalPlatform);
      }
    }
  });

  it("creates .gitignore from _gitignore", async () => {
    await createApp("my-app", { template: "blank" });
    const gitignore = path.join(tmpDir, "my-app", ".gitignore");
    expect(fs.existsSync(gitignore)).toBe(true);
    expect(fs.readFileSync(gitignore, "utf-8")).toContain(
      "node-compile-cache/",
    );
    expect(fs.readFileSync(gitignore, "utf-8")).toContain("data/*.lock");
    expect(fs.readFileSync(gitignore, "utf-8")).toContain(".agent-native/");
  });

  it("preserves an explicit build settings opt-out in a template", () => {
    fs.writeFileSync(path.join(tmpDir, "package.json"), "{}");
    const file = path.join(tmpDir, "agent-native.json");
    fs.writeFileSync(
      file,
      JSON.stringify({ diagnostics: { failOnBuild: false } }),
    );
    _ensureGuardedScaffold(tmpDir);
    expect(JSON.parse(fs.readFileSync(file, "utf8"))).toMatchObject({
      diagnostics: { failOnBuild: false },
      doctor: { failOnBuild: true },
    });
  });

  it("normalizes @agent-native/core for blank standalone apps", async () => {
    await createApp("my-app", { template: "blank" });
    expect(
      JSON.parse(
        fs.readFileSync(
          path.join(tmpDir, "my-app", "agent-native.json"),
          "utf8",
        ),
      ),
    ).toMatchObject({
      diagnostics: { failOnBuild: "hosted" },
    });
    const pkg = JSON.parse(
      fs.readFileSync(path.join(tmpDir, "my-app", "package.json"), "utf-8"),
    );

    expect(pkg.dependencies["@agent-native/core"]).toBe(
      _getCoreDependencyVersion(),
    );
    expect(pkg.packageManager).toBe("pnpm@10.29.1");
  });

  it("scaffolds headless apps with one action primitive and no UI shell", async () => {
    await createApp("my-app", { template: "headless" });
    const root = path.join(tmpDir, "my-app");

    const hello = fs.readFileSync(
      path.join(root, "actions", "hello.ts"),
      "utf-8",
    );
    expect(hello).toContain('from "@agent-native/core/action"');
    expect(hello).toContain("defineAction");
    expect(hello).toContain('http: { method: "GET" }');
    expect(hello).toContain("mcpTool: true");
    expect(hello).toContain("readOnly: true");

    const run = fs.readFileSync(path.join(root, "actions", "run.ts"), "utf-8");
    expect(run).toContain("CLI dispatcher");
    expect(run).toContain("not exposed as an agent tool");

    const pkg = JSON.parse(
      fs.readFileSync(path.join(root, "package.json"), "utf-8"),
    );
    const deps = allDeps(pkg);

    expect(pkg.scripts.doctor).toBeUndefined();
    expect(pkg.scripts["agent-native:doctor"]).toBe("agent-native doctor");
    expect(
      JSON.parse(
        fs.readFileSync(path.join(root, "agent-native.json"), "utf-8"),
      ),
    ).toMatchObject({ doctor: { failOnBuild: true } });
    expect(fs.readFileSync(path.join(root, "AGENTS.md"), "utf-8")).toContain(
      "Guarded verification",
    );

    expect(fs.existsSync(path.join(root, "app"))).toBe(false);
    expect(fs.existsSync(path.join(root, "vite.config.ts"))).toBe(false);
    expect(fs.existsSync(path.join(root, "react-router.config.ts"))).toBe(
      false,
    );
    expect(deps.react).toBeUndefined();
    expect(deps["react-router"]).toBeUndefined();
    expect(deps.vite).toBeUndefined();
    expect(deps["@react-router/dev"]).toBeUndefined();

    const tsconfig = JSON.parse(
      fs.readFileSync(path.join(root, "tsconfig.json"), "utf-8"),
    );
    expect(tsconfig.compilerOptions?.types).toEqual(["node"]);

    const agents = fs.readFileSync(path.join(root, "AGENTS.md"), "utf-8");
    expect(agents).toContain(
      "This headless app starts with callable actions, not a browser UI.",
    );
    expect(agents).toContain("Runtime state");
    expect(agents).toMatch(/hosted deployments need persistent\s+PostgreSQL/);
    expect(agents).toContain("Chat template");
    expect(agents).toContain("integration blueprints");

    expect(
      fs.existsSync(path.join(root, "server", "routes", "api", "hello.get.ts")),
    ).toBe(false);
  });

  it("keeps blank as a legacy alias for the headless scaffold", async () => {
    await createApp("legacy-blank", { template: "blank" });
    const root = path.join(tmpDir, "legacy-blank");

    expect(fs.existsSync(path.join(root, "actions", "hello.ts"))).toBe(true);
    expect(fs.existsSync(path.join(root, "app"))).toBe(false);
    expect(fs.existsSync(path.join(root, "vite.config.ts"))).toBe(false);
  });

  it("rejects mixing headless with workspace app templates", async () => {
    let exited = false;
    const origExit = process.exit.bind(process);
    // @ts-ignore
    process.exit = () => {
      exited = true;
      throw new Error("process.exit called");
    };
    try {
      await createApp("my-ws", { template: "headless,chat" });
    } catch {
      // expected
    }
    process.exit = origExit;
    expect(exited).toBe(true);
  });

  it("rejects adding headless inside an existing workspace", async () => {
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({ "agent-native": { workspaceCore: "@test/shared" } }),
    );
    fs.mkdirSync(path.join(tmpDir, "apps"));

    let exited = false;
    const origExit = process.exit.bind(process);
    // @ts-ignore
    process.exit = () => {
      exited = true;
      throw new Error("process.exit called");
    };
    try {
      await createApp("api", { template: "headless" });
    } catch {
      // expected
    }
    process.exit = origExit;
    expect(exited).toBe(true);
  });

  it("exits with error for invalid app name", async () => {
    let exited = false;
    const origExit = process.exit.bind(process);
    // @ts-ignore
    process.exit = () => {
      exited = true;
      throw new Error("process.exit called");
    };
    try {
      await createApp("My_Invalid App!");
    } catch {
      // expected
    }
    process.exit = origExit;
    expect(exited).toBe(true);
  });

  it("scaffolds into the current directory for `create .`", async () => {
    const dir = path.join(tmpDir, "my-inplace-app");
    fs.mkdirSync(dir);
    process.chdir(dir);
    await createApp(".", { template: "blank" });
    expect(fs.existsSync(path.join(dir, "my-inplace-app"))).toBe(false);
    const pkg = JSON.parse(
      fs.readFileSync(path.join(dir, "package.json"), "utf-8"),
    );
    expect(pkg.name).toBe("my-inplace-app");
  });

  it("refuses `create .` when the current directory is not empty", async () => {
    const dir = path.join(tmpDir, "occupied-app");
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, "existing.txt"), "keep me");
    process.chdir(dir);
    let exited = false;
    const origExit = process.exit.bind(process);
    // @ts-ignore
    process.exit = () => {
      exited = true;
      throw new Error("process.exit called");
    };
    try {
      await createApp(".", { template: "blank" });
    } catch {
      // expected
    }
    process.exit = origExit;
    expect(exited).toBe(true);
    expect(fs.existsSync(path.join(dir, "package.json"))).toBe(false);
  });
});

describe("template archive downloads", () => {
  it("streams archives to a file before extracting them", async () => {
    const sourceDir = path.join(tmpDir, "archive-source");
    const sourceFile = path.join(sourceDir, "nested", "template.txt");
    const archivePath = path.join(tmpDir, "template.tar.gz");
    fs.mkdirSync(path.dirname(sourceFile), { recursive: true });
    fs.writeFileSync(sourceFile, "template contents\n");
    execFileSync(resolveTarExecutable(), ["-czf", archivePath, "nested"], {
      cwd: sourceDir,
    });

    const server = createServer((_request, response) => {
      fs.createReadStream(archivePath).pipe(response);
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");

    try {
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("Archive test server did not get a TCP address.");
      }
      const destDir = path.join(tmpDir, "extracted");
      await _downloadAndExtract(
        `http://127.0.0.1:${address.port}/template.tar.gz`,
        destDir,
      );
      expect(fs.readFileSync(path.join(destDir, "template.txt"), "utf8")).toBe(
        "template contents\n",
      );
      expect(fs.existsSync(path.join(destDir, ".download.tar.gz"))).toBe(false);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });

  it("rejects oversized unknown-length archives", async () => {
    const server = createServer((_request, response) => {
      response.write("12345678");
      response.end("12345678");
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");

    const archivePath = path.join(tmpDir, "oversized.tar.gz");
    try {
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("Archive test server did not get a TCP address.");
      }
      await expect(
        _downloadToFile(
          `http://127.0.0.1:${address.port}/archive.tar.gz`,
          archivePath,
          12,
        ),
      ).rejects.toThrow("Archive download exceeds the 12-byte limit.");
      expect(fs.existsSync(archivePath)).toBe(false);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
      fs.rmSync(archivePath, { force: true });
    }
  });

  it("uses the configured environment proxy for archive downloads", async () => {
    const proxyRequestUrls: string[] = [];
    const proxy = createServer((request, response) => {
      proxyRequestUrls.push(request.url ?? "");
      response.end("archive contents");
    });
    proxy.listen(0, "127.0.0.1");
    await once(proxy, "listening");

    const address = proxy.address();
    if (!address || typeof address === "string") {
      throw new Error("Archive proxy test server did not get a TCP address.");
    }
    const proxyUrl = `http://127.0.0.1:${address.port}`;
    const archivePath = path.join(tmpDir, "proxied-archive.tar.gz");
    const previous = {
      allProxy: process.env.all_proxy,
      allProxyUpper: process.env.ALL_PROXY,
      httpProxy: process.env.http_proxy,
      httpProxyUpper: process.env.HTTP_PROXY,
      httpsProxy: process.env.https_proxy,
      httpsProxyUpper: process.env.HTTPS_PROXY,
      noProxy: process.env.no_proxy,
      noProxyUpper: process.env.NO_PROXY,
    };
    process.env.http_proxy = proxyUrl.replace(/^https?:\/\//, "");
    delete process.env.HTTP_PROXY;
    delete process.env.https_proxy;
    delete process.env.HTTPS_PROXY;
    delete process.env.all_proxy;
    delete process.env.ALL_PROXY;
    process.env.no_proxy = "";
    process.env.NO_PROXY = "";

    try {
      await _downloadToFile(
        "http://archive.example.test/template.tar.gz",
        archivePath,
      );
      expect(proxyRequestUrls).toEqual([
        "http://archive.example.test/template.tar.gz",
      ]);
      expect(fs.readFileSync(archivePath, "utf8")).toBe("archive contents");
    } finally {
      for (const [key, value] of Object.entries({
        all_proxy: previous.allProxy,
        ALL_PROXY: previous.allProxyUpper,
        http_proxy: previous.httpProxy,
        HTTP_PROXY: previous.httpProxyUpper,
        https_proxy: previous.httpsProxy,
        HTTPS_PROXY: previous.httpsProxyUpper,
        no_proxy: previous.noProxy,
        NO_PROXY: previous.noProxyUpper,
      })) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
      await new Promise<void>((resolve, reject) => {
        proxy.close((error) => (error ? reject(error) : resolve()));
      });
      fs.rmSync(archivePath, { force: true });
    }
  });

  it("tunnels HTTPS archive requests through the configured proxy", async () => {
    const tunnelTargets: string[] = [];
    const proxy = createServer();
    proxy.on("connect", (request, socket) => {
      tunnelTargets.push(request.url ?? "");
      socket.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
    });
    proxy.listen(0, "127.0.0.1");
    await once(proxy, "listening");

    const address = proxy.address();
    if (!address || typeof address === "string") {
      throw new Error("Archive proxy test server did not get a TCP address.");
    }
    const proxyUrl = `http://127.0.0.1:${address.port}`;
    const archivePath = path.join(tmpDir, "https-proxied-archive.tar.gz");
    const previous = {
      allProxy: process.env.all_proxy,
      allProxyUpper: process.env.ALL_PROXY,
      httpProxy: process.env.http_proxy,
      httpProxyUpper: process.env.HTTP_PROXY,
      httpsProxy: process.env.https_proxy,
      httpsProxyUpper: process.env.HTTPS_PROXY,
      noProxy: process.env.no_proxy,
      noProxyUpper: process.env.NO_PROXY,
    };
    process.env.https_proxy = proxyUrl;
    delete process.env.HTTPS_PROXY;
    delete process.env.http_proxy;
    delete process.env.HTTP_PROXY;
    delete process.env.all_proxy;
    delete process.env.ALL_PROXY;
    process.env.no_proxy = "";
    process.env.NO_PROXY = "";

    try {
      await expect(
        _downloadToFile(
          "https://archive.example.test/template.tar.gz",
          archivePath,
        ),
      ).rejects.toThrow();
      expect(tunnelTargets).toEqual(["archive.example.test:443"]);
    } finally {
      for (const [key, value] of Object.entries({
        all_proxy: previous.allProxy,
        ALL_PROXY: previous.allProxyUpper,
        http_proxy: previous.httpProxy,
        HTTP_PROXY: previous.httpProxyUpper,
        https_proxy: previous.httpsProxy,
        HTTPS_PROXY: previous.httpsProxyUpper,
        no_proxy: previous.noProxy,
        NO_PROXY: previous.noProxyUpper,
      })) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
      await new Promise<void>((resolve, reject) => {
        proxy.close((error) => (error ? reject(error) : resolve()));
      });
      fs.rmSync(archivePath, { force: true });
    }
  });
});

describe("sparse first-party tag fetches", () => {
  const tag = "@agent-native/core@1.2.3";
  const noRetries = { retryDelaysMs: [] };

  function git(cwd: string, ...args: string[]): string {
    return gitWithInput(cwd, args);
  }

  function gitWithInput(cwd: string, args: string[], input?: string) {
    return execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      input,
      stdio: ["pipe", "pipe", "pipe"],
      env: {
        ...process.env,
        GIT_CONFIG_GLOBAL: os.devNull,
        GIT_CONFIG_NOSYSTEM: "1",
      },
    });
  }

  function write(root: string, relativePath: string, contents: string) {
    fs.mkdirSync(path.dirname(path.join(root, relativePath)), {
      recursive: true,
    });
    fs.writeFileSync(path.join(root, relativePath), contents);
  }

  // Staged straight into the index so the fixture needs no filesystem
  // symlink support, which Windows runners lack.
  function stageSymlink(repo: string, linkPath: string, target: string) {
    const oid = gitWithInput(
      repo,
      ["hash-object", "-w", "--stdin"],
      target,
    ).trim();
    git(
      repo,
      "update-index",
      "--add",
      "--cacheinfo",
      `120000,${oid},${linkPath}`,
    );
  }

  function createTaggedRepo(): string {
    const repo = path.join(tmpDir, "remote");
    write(repo, ".agents/skills/actions/SKILL.md", "actions\n");
    write(repo, "templates/clips/AGENTS.md", "agents\n");
    write(repo, "templates/clips/app/root.tsx", "export {};\n");
    write(repo, "templates/clips/bin/dev.sh", "#!/bin/sh\n");
    write(repo, "templates/layer/CLAUDE.md", "layer instructions\n");
    write(repo, "templates/layer/template-layer.json", "{}\n");
    fs.mkdirSync(path.join(repo, "templates/other"), { recursive: true });
    fs.writeFileSync(
      path.join(repo, "templates/other/large.bin"),
      randomBytes(2 * 1024 * 1024),
    );
    git(repo, "init", "--quiet");
    git(repo, "config", "uploadpack.allowFilter", "true");
    git(repo, "add", "-A");
    git(repo, "update-index", "--chmod=+x", "templates/clips/bin/dev.sh");
    stageSymlink(
      repo,
      "templates/clips/.agents/skills/actions",
      "../../../../.agents/skills/actions",
    );
    stageSymlink(repo, "templates/clips/.claude/skills", "../.agents/skills");
    stageSymlink(repo, "templates/clips/CLAUDE.md", "AGENTS.md");
    git(
      repo,
      "-c",
      "user.name=Test",
      "-c",
      "user.email=test@example.com",
      "commit",
      "--quiet",
      "-m",
      "fixture",
    );
    git(repo, "tag", tag);
    return repo;
  }

  interface GitServer {
    url: string;
    requests: string[];
    sent: { bytes: number };
    close(): Promise<void>;
  }

  // Serves `repo` over smart HTTP through git's own CGI backend, answering
  // the first `failures` requests with a 503.
  async function serveRepo(repo: string, failures = 0): Promise<GitServer> {
    const requests: string[] = [];
    const sent = { bytes: 0 };
    let remainingFailures = failures;
    const server = createServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on("data", (chunk: Buffer) => chunks.push(chunk));
      request.on("end", () => {
        const body = Buffer.concat(chunks);
        const url = new URL(request.url ?? "/", "http://127.0.0.1");
        requests.push(
          `${request.method} ${url.pathname}\n${body.toString("latin1")}`,
        );
        if (remainingFailures > 0) {
          remainingFailures -= 1;
          response.writeHead(503).end();
          return;
        }
        const output = execFileSync("git", ["http-backend"], {
          input: body,
          maxBuffer: 64 * 1024 * 1024,
          env: {
            ...process.env,
            GIT_CONFIG_GLOBAL: os.devNull,
            GIT_CONFIG_NOSYSTEM: "1",
            GIT_HTTP_EXPORT_ALL: "1",
            GIT_PROJECT_ROOT: path.dirname(repo),
            GIT_PROTOCOL: String(request.headers["git-protocol"] ?? ""),
            CONTENT_LENGTH: String(body.length),
            CONTENT_TYPE: request.headers["content-type"] ?? "",
            PATH_INFO: url.pathname,
            QUERY_STRING: url.search.slice(1),
            REMOTE_ADDR: "127.0.0.1",
            REQUEST_METHOD: request.method ?? "GET",
          },
        });
        const headerEnd = output.indexOf("\r\n\r\n");
        const headers = output
          .subarray(0, headerEnd)
          .toString("latin1")
          .split("\r\n")
          .map((line) => {
            const separator = line.indexOf(":");
            return [line.slice(0, separator), line.slice(separator + 1).trim()];
          });
        const status = headers.find(([name]) => name === "Status")?.[1];
        response.writeHead(
          status ? Number.parseInt(status, 10) : 200,
          Object.fromEntries(headers.filter(([name]) => name !== "Status")),
        );
        sent.bytes += output.length - headerEnd - 4;
        response.end(output.subarray(headerEnd + 4));
      });
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Git test server did not get a TCP address.");
    }
    return {
      url: `http://127.0.0.1:${address.port}/${path.basename(repo)}`,
      requests,
      sent,
      close: async () => {
        server.closeAllConnections();
        server.close();
        await once(server, "close");
      },
    };
  }

  function snapshot(root: string): Record<string, string> {
    const files: Record<string, string> = {};
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        const relative = path.relative(root, full).split(path.sep).join("/");
        if (entry.isSymbolicLink()) {
          files[relative] = `link -> ${fs.readlinkSync(full)}`;
        } else if (entry.isDirectory()) {
          files[`${relative}/`] = "dir";
          walk(full);
        } else {
          const executable = fs.statSync(full).mode & 0o111 ? "x" : "-";
          files[relative] = `${executable} ${fs.readFileSync(full, "utf8")}`;
        }
      }
    };
    walk(root);
    return files;
  }

  it.each([
    {
      subdir: "templates/clips",
      expected: {
        ".agents/": "dir",
        ".agents/skills/": "dir",
        ".agents/skills/actions/": "dir",
        ".agents/skills/actions/SKILL.md": "- actions\n",
        ".claude/": "dir",
        ".claude/skills/": "dir",
        ".claude/skills/actions/": "dir",
        ".claude/skills/actions/SKILL.md": "- actions\n",
        "AGENTS.md": "- agents\n",
        "CLAUDE.md": "- agents\n",
        "app/": "dir",
        "app/root.tsx": "- export {};\n",
        "bin/": "dir",
        "bin/dev.sh": "x #!/bin/sh\n",
      },
    },
    {
      subdir: "templates/layer",
      expected: { "template-layer.json": "- {}\n" },
    },
  ])(
    "writes $subdir with links copied and agent files left out",
    async ({ subdir, expected }) => {
      const server = await serveRepo(createTaggedRepo());
      const sparse = path.join(tmpDir, "sparse");
      try {
        await _extractSparseTag(server.url, tag, subdir, sparse, noRetries);
      } finally {
        await server.close();
      }

      expect(snapshot(path.join(sparse, subdir))).toEqual(expected);
    },
  );

  it("fetches only the template and the paths its links point at", async () => {
    const repo = createTaggedRepo();
    const server = await serveRepo(repo);
    try {
      await _extractSparseTag(
        server.url,
        tag,
        "templates/clips",
        path.join(tmpDir, "sparse"),
        noRetries,
      );
    } finally {
      await server.close();
    }

    const want = (repoPath: string) =>
      `want ${git(repo, "rev-parse", `${tag}:${repoPath}`).trim()}`;
    expect(server.requests.join("\n")).toContain(
      want(".agents/skills/actions/SKILL.md"),
    );
    // large.bin is 2 MB of incompressible bytes.
    expect(server.sent.bytes).toBeLessThan(256 * 1024);
  });

  it("rejects a tag the remote does not have", async () => {
    const server = await serveRepo(createTaggedRepo());
    try {
      for (const missing of [
        "@agent-native/core@9.9.9",
        "@agent-native/core@1.2",
      ]) {
        await expect(
          _extractSparseTag(
            server.url,
            missing,
            "templates/clips",
            path.join(tmpDir, "sparse"),
            noRetries,
          ),
        ).rejects.toThrow(`Tag "${missing}" not found`);
      }
    } finally {
      await server.close();
    }
  });

  it("waits out a remote that is briefly unavailable", async () => {
    const server = await serveRepo(createTaggedRepo(), 2);
    const notices: string[] = [];
    const sparse = path.join(tmpDir, "sparse");
    try {
      await _extractSparseTag(server.url, tag, "templates/layer", sparse, {
        retryDelaysMs: [0, 0],
        onRetry: (notice) => notices.push(notice),
      });
    } finally {
      await server.close();
    }

    expect(
      fs.readFileSync(
        path.join(sparse, "templates/layer/template-layer.json"),
        "utf8",
      ),
    ).toBe("{}\n");
    expect(notices).toEqual([
      expect.stringContaining("HTTP 503"),
      expect.stringContaining("HTTP 503"),
    ]);
  });

  it("gives up on a remote that stays unavailable", async () => {
    const server = await serveRepo(createTaggedRepo(), Infinity);
    try {
      await expect(
        _extractSparseTag(
          server.url,
          tag,
          "templates/layer",
          path.join(tmpDir, "sparse"),
          { retryDelaysMs: [0, 0] },
        ),
      ).rejects.toThrow(GitHttpUnavailableError);
    } finally {
      await server.close();
    }

    expect(server.requests).toHaveLength(3);
  });

  it("does not retry a request the remote refuses", async () => {
    const server = await serveRepo(createTaggedRepo());
    try {
      await expect(
        _extractSparseTag(
          `${server.url}-missing`,
          tag,
          "templates/layer",
          path.join(tmpDir, "sparse"),
          { retryDelaysMs: [0, 0] },
        ),
      ).rejects.toThrow("HTTP 404");
    } finally {
      await server.close();
    }

    expect(server.requests).toHaveLength(1);
  });

  it("gives up quickly on a server that never answers", async () => {
    const sockets = new Set<Socket>();
    const server = createTcpServer((socket) => sockets.add(socket));
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Silent test server did not get a TCP address.");
    }
    try {
      await expect(
        _extractSparseTag(
          `http://127.0.0.1:${address.port}/remote`,
          tag,
          "templates/layer",
          path.join(tmpDir, "sparse"),
          { retryDelaysMs: [0], responseTimeoutMs: 100 },
        ),
      ).rejects.toThrow("after 2 attempts (no response within 0.1s)");
    } finally {
      for (const socket of sockets) socket.destroy();
      server.close();
      await once(server, "close");
    }
  });
});

describe("community template selections", () => {
  it("limits total logical file sizes in GNU and BSD tar listings", () => {
    expect(() =>
      _assertCommunityArchiveLogicalSize(
        [
          "-rw-r--r-- root/root 7 Jan 1 00:00 repo/first.bin",
          "-rw-r--r--  1 501 20 6 Jan 1 00:00 repo/second.bin",
        ].join("\n"),
        12,
      ),
    ).toThrow("logical-size limit");
    expect(() =>
      _assertCommunityArchiveLogicalSize(
        "-rw-r--r-- root/root 12 Jan 1 00:00 repo/file.bin",
        12,
      ),
    ).not.toThrow();
  });

  it("normalizes canonical, legacy, and clean GitHub URL inputs", () => {
    expect(
      _parseCommunityTemplateSelection("community:acme/customer-portal"),
    ).toEqual({
      repo: "acme/customer-portal",
      canonical: "community:acme/customer-portal",
    });
    expect(
      _parseCommunityTemplateSelection(
        "community:https://github.com/acme/customer-portal.git#release%2Fv2",
      ),
    ).toEqual({
      repo: "acme/customer-portal",
      ref: "release/v2",
      canonical: "community:acme/customer-portal#release/v2",
    });
    expect(
      _parseCommunityTemplateSelection("github:acme/customer-portal#v1.2.3"),
    ).toEqual({
      repo: "acme/customer-portal",
      ref: "v1.2.3",
      canonical: "community:acme/customer-portal#v1.2.3",
    });
    expect(
      _parseCommunityTemplateSelection(
        "https://github.com/acme/customer-portal",
      ),
    ).toEqual({
      repo: "acme/customer-portal",
      canonical: "community:acme/customer-portal",
    });
    expect(
      _parseCommunityTemplateSelection(
        "community:https://github.com/acme/platform?app=calendar#release%2Fv2",
      ),
    ).toEqual({
      repo: "acme/platform",
      app: "calendar",
      ref: "release/v2",
      canonical: "community:acme/platform?app=calendar#release/v2",
    });
    expect(
      _parseCommunityTemplateSelection(
        "community:acme/platform?app=calendar#v2",
      ),
    ).toEqual({
      repo: "acme/platform",
      app: "calendar",
      ref: "v2",
      canonical: "community:acme/platform?app=calendar#v2",
    });
  });

  it("rejects non-repository URLs and unsafe refs", () => {
    expect(() =>
      _parseCommunityTemplateSelection(
        "community:https://gitlab.com/acme/customer-portal",
      ),
    ).toThrow("Expected https://github.com/owner/repo");
    expect(() =>
      _parseCommunityTemplateSelection(
        "community:https://github.com/acme/customer-portal/tree/main",
      ),
    ).toThrow("Expected https://github.com/owner/repo");
    expect(() =>
      _parseCommunityTemplateSelection(
        "community:acme/customer-portal#feature..oops",
      ),
    ).toThrow("Invalid Git ref");
    for (const repo of ["../repo", "./repo", "owner/..", "owner/."]) {
      expect(() =>
        _parseCommunityTemplateSelection(`community:${repo}`),
      ).toThrow("Invalid repository name");
    }
    expect(() =>
      _parseCommunityTemplateSelection(
        "community:acme/platform?app=../calendar",
      ),
    ).toThrow("Invalid app name");
    expect(() =>
      _parseCommunityTemplateSelection("community:acme/platform?app=dispatch"),
    ).toThrow("Dispatch cannot be installed");
    expect(() =>
      _parseCommunityTemplateSelection(
        "community:acme/platform?app=mail&ref=v2",
      ),
    ).toThrow("Only ?app=<app-name> is supported");
  });

  it("builds a ref-agnostic GitHub archive URL", () => {
    expect(
      _communityTemplateTarballUrl(
        "acme/customer-portal",
        "release/summer-2026",
      ),
    ).toBe(
      "https://codeload.github.com/acme/customer-portal/tar.gz/release%2Fsummer-2026",
    );
  });

  it("extracts community archives without inherited owners or permissions", () => {
    expect(
      _tarExtractArgs("/tmp/archive.tar.gz", "/tmp/out", {
        untrustedCommunityArchive: true,
      }),
    ).toEqual([
      "xzf",
      "/tmp/archive.tar.gz",
      "--strip-components=1",
      "--no-same-owner",
      "--no-same-permissions",
      "-C",
      "/tmp/out",
    ]);
  });

  it("adds exact archive symlink exclusions", () => {
    expect(
      _tarExtractArgs("/tmp/archive.tar.gz", "/tmp/out", {
        additionalExcludes: [
          "repo/templates/clips/.agents/skills/a2a-protocol",
        ],
      }),
    ).toEqual([
      "xzf",
      "/tmp/archive.tar.gz",
      "--strip-components=1",
      "--exclude",
      "repo/templates/clips/.agents/skills/a2a-protocol",
      "-C",
      "/tmp/out",
    ]);
  });

  it("materializes first-party archive symlinks from in-archive targets", () => {
    const extracted = path.join(tmpDir, "extracted");
    const sharedSkill = path.join(extracted, ".agents", "skills", "actions");
    fs.mkdirSync(sharedSkill, { recursive: true });
    fs.writeFileSync(path.join(sharedSkill, "SKILL.md"), "actions\n");

    _materializeArchiveSymlinks(extracted, [
      {
        path: "templates/clips/.agents/skills/actions",
        target: "../../../../.agents/skills/actions",
      },
      {
        path: "templates/clips/.claude/skills",
        target: "../.agents/skills",
      },
    ]);

    expect(
      fs.readFileSync(
        path.join(
          extracted,
          "templates",
          "clips",
          ".agents",
          "skills",
          "actions",
          "SKILL.md",
        ),
        "utf-8",
      ),
    ).toBe("actions\n");
    expect(
      fs.readFileSync(
        path.join(
          extracted,
          "templates",
          "clips",
          ".claude",
          "skills",
          "actions",
          "SKILL.md",
        ),
        "utf-8",
      ),
    ).toBe("actions\n");
  });

  it.each([".", "..", "../.."])(
    "rejects an archive symlink to %s, a folder that contains it",
    (target) => {
      const extracted = path.join(tmpDir, "extracted");
      fs.mkdirSync(path.join(extracted, "app", "src"), { recursive: true });
      fs.writeFileSync(path.join(extracted, "app", "src", "index.ts"), "x\n");

      expect(() =>
        _materializeArchiveSymlinks(extracted, [
          { path: "app/src/link", target },
        ]),
      ).toThrow(
        'Archive symlink "app/src/link" points at a folder that contains it.',
      );
      expect(fs.existsSync(path.join(extracted, "app", "src", "link"))).toBe(
        false,
      );
    },
  );

  it.skipIf(process.platform === "win32")(
    "extracts archives without preserving Windows-incompatible symlinks",
    () => {
      const archiveRoot = path.join(tmpDir, "archive-root");
      const repoRoot = path.join(archiveRoot, "repo");
      const archivePath = path.join(tmpDir, "template.tar.gz");
      const sharedSkill = path.join(repoRoot, ".agents", "skills", "actions");
      fs.mkdirSync(sharedSkill, { recursive: true });
      fs.writeFileSync(path.join(sharedSkill, "SKILL.md"), "actions\n");
      const clipsRoot = path.join(repoRoot, "templates", "clips");
      fs.mkdirSync(path.join(clipsRoot, ".agents", "skills"), {
        recursive: true,
      });
      fs.mkdirSync(path.join(clipsRoot, ".claude"), { recursive: true });
      fs.writeFileSync(path.join(clipsRoot, "AGENTS.md"), "agents\n");
      fs.symlinkSync(
        "../../../../.agents/skills/actions",
        path.join(clipsRoot, ".agents", "skills", "actions"),
      );
      fs.symlinkSync(
        "../.agents/skills",
        path.join(clipsRoot, ".claude", "skills"),
        "dir",
      );
      fs.symlinkSync("AGENTS.md", path.join(clipsRoot, "CLAUDE.md"));
      execFileSync(
        resolveTarExecutable(),
        ["czf", archivePath, "-C", archiveRoot, "repo"],
        { stdio: "pipe" },
      );

      const extracted = path.join(tmpDir, "extracted");
      fs.mkdirSync(extracted);
      _extractTarball(archivePath, extracted, {
        untrustedCommunityArchive: true,
      });

      expect(
        fs.readFileSync(
          path.join(
            extracted,
            "templates",
            "clips",
            ".agents",
            "skills",
            "actions",
            "SKILL.md",
          ),
          "utf-8",
        ),
      ).toBe("actions\n");
      expect(
        fs
          .lstatSync(
            path.join(extracted, "templates", "clips", ".claude", "skills"),
          )
          .isSymbolicLink(),
      ).toBe(false);
      expect(
        fs
          .lstatSync(path.join(extracted, "templates", "clips", "CLAUDE.md"))
          .isSymbolicLink(),
      ).toBe(false);
    },
  );

  it("rejects links in untrusted community archives", () => {
    expect(() =>
      _assertSafeCommunityArchiveListing(
        [
          "drwxr-xr-x  0 user group 0 Jan  1 00:00 repo/",
          "-rw-r--r--  0 user group 2 Jan  1 00:00 repo/package.json",
        ].join("\n"),
      ),
    ).not.toThrow();
    expect(() =>
      _assertSafeCommunityArchiveListing(
        [
          "lrwxr-xr-x  0 user group 0 Jan  1 00:00 repo/CLAUDE.md -> AGENTS.md",
          "lrwxr-xr-x  0 user group 0 Jan  1 00:00 repo/.claude/skills -> ../.agents/skills",
          "lrwxr-xr-x  0 user group 0 Jan  1 00:00 repo/apps/mail/CLAUDE.md -> AGENTS.md",
          "lrwxr-xr-x  0 user group 0 Jan  1 00:00 repo/apps/mail/.claude/skills -> ../.agents/skills",
        ].join("\n"),
      ),
    ).not.toThrow();
    expect(() =>
      _assertSafeCommunityArchiveListing(
        "lrwxr-xr-x  0 user group 0 Jan  1 00:00 repo/secrets -> ../../secrets",
      ),
    ).toThrow("may only contain Agent-Native's canonical internal symlinks");
    expect(() =>
      _assertSafeCommunityArchiveListing(
        "hrw-r--r--  0 user group 0 Jan  1 00:00 repo/copy link to repo/source",
      ),
    ).toThrow("may only contain Agent-Native's canonical internal symlinks");
  });

  it.skipIf(process.platform === "win32")(
    "validates canonical and outward links in real tar archives",
    async () => {
      const fixtureRoot = path.join(tmpDir, "archive-fixture");
      const repoRoot = path.join(fixtureRoot, "repo");
      const archivePath = path.join(fixtureRoot, "template.tar.gz");
      fs.mkdirSync(path.join(repoRoot, ".claude"), { recursive: true });
      fs.mkdirSync(path.join(repoRoot, ".agents", "skills"), {
        recursive: true,
      });
      fs.writeFileSync(path.join(repoRoot, "AGENTS.md"), "# Instructions\n");
      fs.symlinkSync("AGENTS.md", path.join(repoRoot, "CLAUDE.md"));
      fs.symlinkSync(
        "../.agents/skills",
        path.join(repoRoot, ".claude", "skills"),
      );
      const nestedApp = path.join(repoRoot, "apps", "mail");
      fs.mkdirSync(path.join(nestedApp, ".claude"), { recursive: true });
      fs.mkdirSync(path.join(nestedApp, ".agents", "skills"), {
        recursive: true,
      });
      fs.writeFileSync(path.join(nestedApp, "AGENTS.md"), "# App\n");
      fs.symlinkSync("AGENTS.md", path.join(nestedApp, "CLAUDE.md"));
      fs.symlinkSync(
        "../.agents/skills",
        path.join(nestedApp, ".claude", "skills"),
      );
      execFileSync(
        resolveTarExecutable(),
        ["czf", archivePath, "-C", fixtureRoot, "repo"],
        { stdio: "pipe" },
      );
      await expect(
        _validateCommunityArchive(archivePath, { maxExpandedBytes: 1 }),
      ).rejects.toThrow("expanded-size limit");
      await expect(
        _validateCommunityArchive(archivePath, { maxEntries: 1 }),
      ).rejects.toThrow("exceeds the 1-entry limit");
      await expect(
        _validateCommunityArchive(archivePath),
      ).resolves.toBeUndefined();

      fs.symlinkSync("../../outside", path.join(repoRoot, "outside"));
      execFileSync(
        resolveTarExecutable(),
        ["czf", archivePath, "-C", fixtureRoot, "repo"],
        { stdio: "pipe" },
      );
      await expect(_validateCommunityArchive(archivePath)).rejects.toThrow(
        "may only contain Agent-Native's canonical internal symlinks",
      );
    },
  );

  it("warns that community source is unreviewed and not executed", () => {
    expect(
      _communityTemplateTrustMessage(
        "community:acme/customer-portal#release/v2",
      ),
    ).toContain("not reviewed or maintained by Agent-Native");
    expect(
      _communityTemplateTrustMessage(
        "community:acme/customer-portal#release/v2",
      ),
    ).toContain("does not install dependencies or run template scripts");
    expect(_communityTemplateTrustMessage("chat")).toBeUndefined();
  });

  it("requires an Agent-Native package at the repository root", () => {
    const root = path.join(tmpDir, "community-template");
    fs.mkdirSync(root);

    expect(() =>
      _assertCommunityTemplateRoot(root, "acme/customer-portal"),
    ).toThrow("package.json was not found");

    fs.writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify({ name: "not-agent-native", dependencies: {} }),
    );
    expect(() =>
      _assertCommunityTemplateRoot(root, "acme/customer-portal"),
    ).toThrow("must directly depend on @agent-native/core");

    fs.writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify({
        name: "customer-portal",
        dependencies: { "@agent-native/core": "^1.0.0" },
      }),
    );
    expect(() =>
      _assertCommunityTemplateRoot(root, "acme/customer-portal"),
    ).not.toThrow();

    fs.writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify({
        name: "metadata-template",
        "agent-native": { community: true },
      }),
    );
    expect(() =>
      _assertCommunityTemplateRoot(root, "acme/metadata-template"),
    ).toThrow("must directly depend on @agent-native/core");
  });

  it("records canonical community source provenance without enabling first-party sync", () => {
    const root = path.join(tmpDir, "community-provenance");
    fs.mkdirSync(root);
    fs.writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify({
        name: "source-name",
        dependencies: { "@agent-native/core": "^1.0.0" },
        "agent-native": {
          scaffold: {
            template: "chat",
            frameworkSkills: "default",
            templateRef: "@agent-native/core@0.128.4",
          },
        },
      }),
    );

    _fixPackageJsonName(
      root,
      "customer-portal",
      "community:acme/customer-portal#release/v2",
      {
        templateSource: "github",
        templateRef: "release/v2",
        shape: "standalone",
        communityTemplate: {
          source: "https://github.com/acme/customer-portal",
          ref: "release/v2",
        },
      },
    );

    const pkg = JSON.parse(
      fs.readFileSync(path.join(root, "package.json"), "utf-8"),
    );
    expect(pkg["agent-native"].communityTemplate).toEqual({
      source: "https://github.com/acme/customer-portal",
      ref: "release/v2",
    });
    expect(pkg["agent-native"].scaffold).toBeUndefined();
  });

  it.each([
    ["standalone", "customer-portal"],
    ["workspace", "sales-portal"],
  ] as const)(
    "rebrands concrete community app identity for %s installs",
    (shape, appName) => {
      const root = path.join(tmpDir, `community-${shape}`);
      fs.mkdirSync(path.join(root, "app", "lib"), { recursive: true });
      fs.mkdirSync(path.join(root, "server", "plugins"), { recursive: true });
      fs.mkdirSync(path.join(root, "public"), { recursive: true });
      fs.writeFileSync(
        path.join(root, "package.json"),
        JSON.stringify({
          name: "source-portal",
          displayName: "Source Portal",
          description: "Source Portal workspace for source-portal teams.",
          dependencies: { "@agent-native/core": "^1.0.0" },
        }),
      );
      fs.writeFileSync(
        path.join(root, "app", "root.tsx"),
        [
          "configureTracking({",
          "  getDefaultProps: (_name, properties) => ({",
          "    ...properties,",
          '    app: "source-portal",',
          "  }),",
          "});",
        ].join("\n"),
      );
      fs.writeFileSync(
        path.join(root, "server", "plugins", "agent-chat.ts"),
        [
          "export default createAgentChatPlugin({",
          '  appId: "source-portal",',
          "});",
        ].join("\n"),
      );
      fs.writeFileSync(
        path.join(root, "app", "lib", "app-config.ts"),
        [
          'const rawAppName = "source-portal";',
          'const rawAppTitle = "Source Portal";',
        ].join("\n"),
      );
      fs.writeFileSync(
        path.join(root, "public", "manifest.json"),
        JSON.stringify({
          name: "Source Portal",
          short_name: "Source Portal",
          description: "Source Portal workspace for source-portal teams.",
        }),
      );
      const sourceIdentity = {
        appName: "source-portal",
        appTitle: "Source Portal",
      };

      _applyScaffoldIdentity(
        root,
        appName,
        "community:acme/source-portal#v1",
        sourceIdentity,
      );
      _fixPackageJsonName(root, appName, "community:acme/source-portal#v1", {
        sourceIdentity,
        templateSource: "github",
        templateRef: "v1",
        shape,
        communityTemplate: {
          source: "https://github.com/acme/source-portal",
          ref: "v1",
          ...(shape === "workspace" ? { app: "source-portal" } : {}),
        },
      });
      _fixWebManifestName(
        root,
        appName,
        "community:acme/source-portal#v1",
        sourceIdentity,
      );

      const appTitle = appName
        .split("-")
        .map((part) => part[0]!.toUpperCase() + part.slice(1))
        .join(" ");
      expect(
        fs.readFileSync(path.join(root, "app", "root.tsx"), "utf-8"),
      ).toContain(`app: "${appName}"`);
      expect(
        fs.readFileSync(
          path.join(root, "server", "plugins", "agent-chat.ts"),
          "utf-8",
        ),
      ).toContain(`appId: "${appName}"`);
      const appConfig = fs.readFileSync(
        path.join(root, "app", "lib", "app-config.ts"),
        "utf-8",
      );
      expect(appConfig).toContain(`rawAppName = "${appName}"`);
      expect(appConfig).toContain(`rawAppTitle = "${appTitle}"`);

      const pkg = JSON.parse(
        fs.readFileSync(path.join(root, "package.json"), "utf-8"),
      );
      expect(pkg.name).toBe(appName);
      expect(pkg.displayName).toBe(appTitle);
      expect(pkg.description).toBe(
        `${appTitle} workspace for ${appName} teams.`,
      );
      expect(pkg["agent-native"].scaffold).toBeUndefined();
      expect(pkg["agent-native"].communityTemplate.app).toBe(
        shape === "workspace" ? "source-portal" : undefined,
      );

      const manifest = JSON.parse(
        fs.readFileSync(path.join(root, "public", "manifest.json"), "utf-8"),
      );
      expect(manifest).toMatchObject({
        name: appTitle,
        short_name: appTitle,
        description: `${appTitle} workspace for ${appName} teams.`,
      });
    },
  );
});

describe("community workspace template sources", () => {
  function writeApp(
    workspaceRoot: string,
    appId: string,
    options: {
      packageName?: string;
      displayName?: string;
      dependencies?: Record<string, string>;
    } = {},
  ): string {
    const appDir = path.join(workspaceRoot, "apps", appId);
    fs.mkdirSync(appDir, { recursive: true });
    fs.writeFileSync(
      path.join(appDir, "package.json"),
      JSON.stringify({
        name: options.packageName ?? appId,
        displayName: options.displayName ?? appId,
        dependencies: {
          "@agent-native/core": "workspace:*",
          ...options.dependencies,
        },
      }),
    );
    return appDir;
  }

  function writeWorkspaceRoot(
    workspaceRoot: string,
    options: { rootApp?: boolean; workspaceCore?: unknown } = {},
  ): void {
    fs.mkdirSync(workspaceRoot, { recursive: true });
    fs.writeFileSync(
      path.join(workspaceRoot, "package.json"),
      JSON.stringify({
        name: "source-platform",
        ...(options.rootApp
          ? { dependencies: { "@agent-native/core": "^1.0.0" } }
          : {}),
        ...(options.workspaceCore !== undefined
          ? {
              "agent-native": {
                workspaceCore: options.workspaceCore,
              },
            }
          : {}),
      }),
    );
  }

  it("gives workspace metadata precedence over the root core dependency", async () => {
    const root = path.join(tmpDir, "source-workspace");
    writeWorkspaceRoot(root, {
      rootApp: true,
      workspaceCore: "@source/shared",
    });
    writeApp(root, "mail", { displayName: "Mail" });
    writeApp(root, "calendar", { displayName: "Calendar" });
    writeApp(root, "dispatch", { displayName: "Dispatch" });
    writeApp(root, "control", {
      packageName: "@source/dispatch",
      displayName: "Control",
    });

    const seen: string[][] = [];
    const resolved = await _resolveCommunityTemplateSource(
      root,
      _parseCommunityTemplateSelection("community:acme/platform"),
      {
        selectCommunityWorkspaceApp: async (apps) => {
          seen.push(apps.map((app) => app.name));
          return "mail";
        },
      },
    );

    expect(seen).toEqual([["calendar", "mail"]]);
    expect(resolved.app).toBe("mail");
    expect(resolved.sourceDir).toBe(path.join(root, "apps", "mail"));
    expect(resolved.workspaceRoot).toBe(root);
  });

  it("keeps a valid root app as the source even with incidental nested apps", async () => {
    const root = path.join(tmpDir, "root-app");
    writeWorkspaceRoot(root, { rootApp: true });
    const incidental = writeApp(root, "example", {
      displayName: "Example",
    });
    fs.writeFileSync(path.join(incidental, "package.json"), "{malformed");

    const resolved = await _resolveCommunityTemplateSource(
      root,
      _parseCommunityTemplateSelection("community:acme/root-app"),
      {
        selectCommunityWorkspaceApp: async () => {
          throw new Error("root apps must not prompt");
        },
      },
    );
    expect(resolved.sourceDir).toBe(root);
    expect(resolved.app).toBeUndefined();

    await expect(
      _resolveCommunityTemplateSource(
        root,
        _parseCommunityTemplateSelection("community:acme/root-app?app=example"),
      ),
    ).rejects.toThrow("app selectors are only for workspace repositories");
  });

  it("does not execute a community workspace config while discovering apps", async () => {
    const root = path.join(tmpDir, "untrusted-workspace");
    writeWorkspaceRoot(root, { workspaceCore: "@source/shared" });
    writeApp(root, "mail");
    const marker = path.join(root, "executed");
    fs.writeFileSync(
      path.join(root, "agent-native.config.ts"),
      `import fs from "node:fs"; fs.writeFileSync(${JSON.stringify(marker)}, "bad"); export default {};`,
    );
    expect(
      (await _discoverCommunityWorkspaceApps(root)).map((app) => app.name),
    ).toEqual(["mail"]);
    expect(fs.existsSync(marker)).toBe(false);
  });

  it("sanitizes community app display names before terminal selection", async () => {
    const root = path.join(tmpDir, "terminal-safe-workspace");
    writeWorkspaceRoot(root, { workspaceCore: "@source/shared" });
    writeApp(root, "mail", {
      displayName: "Inbox\u001b[2J\u009b31m\u202eHidden",
    });

    const [app] = await _discoverCommunityWorkspaceApps(root);

    expect(app?.label).toBe("Inbox�[2J�31m�Hidden");
    expect(app?.label).not.toMatch(
      /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/,
    );
  });

  it("uses explicit app selectors without prompting and errors without a terminal selector", async () => {
    const root = path.join(tmpDir, "scriptable-workspace");
    writeWorkspaceRoot(root, { workspaceCore: "@source/shared" });
    writeApp(root, "mail");
    writeApp(root, "calendar");

    const selected = await _resolveCommunityTemplateSource(
      root,
      _parseCommunityTemplateSelection(
        "community:acme/platform?app=calendar#v2",
      ),
      {
        selectCommunityWorkspaceApp: async () => {
          throw new Error("explicit selectors must not prompt");
        },
      },
    );
    expect(selected.app).toBe("calendar");

    await expect(
      _resolveCommunityTemplateSource(
        root,
        _parseCommunityTemplateSelection("community:acme/platform"),
      ),
    ).rejects.toThrow("?app=<app-name>");
    await expect(
      _resolveCommunityTemplateSource(
        root,
        _parseCommunityTemplateSelection("community:acme/platform?app=tasks"),
      ),
    ).rejects.toThrow("Available apps: calendar, mail");
  });

  it("fails loudly for malformed workspace metadata and app manifests", async () => {
    const malformedRoot = path.join(tmpDir, "malformed-workspace");
    writeWorkspaceRoot(malformedRoot, { workspaceCore: 42 });
    writeApp(malformedRoot, "mail");
    await expect(
      _resolveCommunityTemplateSource(
        malformedRoot,
        _parseCommunityTemplateSelection("community:acme/platform"),
      ),
    ).rejects.toThrow("invalid agent-native.workspaceCore metadata");

    const malformedAppRoot = path.join(tmpDir, "malformed-app");
    writeWorkspaceRoot(malformedAppRoot, {
      workspaceCore: "@source/shared",
    });
    const appDir = path.join(malformedAppRoot, "apps", "broken");
    fs.mkdirSync(appDir, { recursive: true });
    fs.writeFileSync(path.join(appDir, "package.json"), "{nope");
    await expect(
      _discoverCommunityWorkspaceApps(malformedAppRoot),
    ).rejects.toThrow('app "broken" has an unreadable package.json');
  });

  it("resolves source catalogs and canonical shared plugins for standalone leaves", () => {
    const root = path.join(tmpDir, "dependency-workspace");
    writeWorkspaceRoot(root, { workspaceCore: "@source/shared" });
    fs.writeFileSync(
      path.join(root, "pnpm-workspace.yaml"),
      ["catalog:", '  "zod": "^4.4.3"'].join("\n"),
    );
    const sourceApp = writeApp(root, "mail", {
      displayName: "Mail",
      dependencies: {
        "@source/shared": "workspace:*",
        zod: "catalog:",
      },
    });
    fs.mkdirSync(path.join(sourceApp, "server", "plugins"), {
      recursive: true,
    });
    fs.mkdirSync(path.join(sourceApp, ".generated"), { recursive: true });
    fs.writeFileSync(
      path.join(sourceApp, "server", "plugins", "auth.ts"),
      [
        'import { defaultAuthPlugin as frameworkDefault } from "@agent-native/core/server";',
        'import * as workspaceServer from "@source/shared/server";',
        "const workspacePlugin = workspaceServer.defaultAuthPlugin;",
        "export default workspacePlugin || frameworkDefault;",
      ].join("\n"),
    );
    fs.writeFileSync(
      path.join(sourceApp, "server", "plugins", "agent-chat.ts"),
      [
        'import { createAgentChatPlugin, loadActionsFromStaticRegistry } from "@agent-native/core/server";',
        'import * as workspaceServer from "@source/shared/server";',
        'import actionsRegistry from "../../.generated/actions-registry.js";',
        "const createWorkspaceAgentChatPlugin = workspaceServer.createWorkspaceAgentChatPlugin;",
        'const options = { appId: "mail", actions: loadActionsFromStaticRegistry(actionsRegistry) };',
        "export default createWorkspaceAgentChatPlugin(options);",
      ].join("\n"),
    );
    fs.writeFileSync(
      path.join(sourceApp, "README.md"),
      "This app originally used @source/shared/server.",
    );

    _normalizeCommunityWorkspaceAppDependencies(sourceApp, root, {
      shape: "standalone",
      destinationAppName: "inbox",
      sourceIdentity: { appName: "mail", appTitle: "Mail" },
    });

    const pkg = JSON.parse(
      fs.readFileSync(path.join(sourceApp, "package.json"), "utf-8"),
    );
    expect(pkg.dependencies["@source/shared"]).toBeUndefined();
    expect(pkg.dependencies.zod).toBe("^4.4.3");
    expect(pkg.dependencies["@agent-native/core"]).toBe(
      _getCoreDependencyVersion(),
    );
    expect(
      fs.readFileSync(
        path.join(sourceApp, "server", "plugins", "auth.ts"),
        "utf-8",
      ),
    ).toContain("defaultAuthPlugin as default");
    const agentChat = fs.readFileSync(
      path.join(sourceApp, "server", "plugins", "agent-chat.ts"),
      "utf-8",
    );
    expect(agentChat).toContain('appId: "inbox"');
    expect(agentChat).not.toContain("@source/shared");
  });

  it("rewrites canonical shared plugins for destination workspaces and rejects unsupported deps/imports", () => {
    const root = path.join(tmpDir, "target-workspace-source");
    writeWorkspaceRoot(root, { workspaceCore: "@source/shared" });
    const appDir = writeApp(root, "mail", {
      dependencies: { "@source/shared": "workspace:*" },
    });
    fs.mkdirSync(path.join(appDir, "server", "plugins"), { recursive: true });
    fs.writeFileSync(
      path.join(appDir, "server", "plugins", "auth.ts"),
      'import * as workspaceServer from "@source/shared/server";\nexport default workspaceServer.defaultAuthPlugin;\n',
    );

    _normalizeCommunityWorkspaceAppDependencies(appDir, root, {
      shape: "workspace",
      destinationAppName: "inbox",
      targetWorkspaceCoreName: "@target/shared",
      sourceIdentity: { appName: "mail", appTitle: "Mail" },
    });
    expect(
      fs.readFileSync(
        path.join(appDir, "server", "plugins", "auth.ts"),
        "utf-8",
      ),
    ).toContain("@target/shared/server");

    const unsupportedRoot = path.join(tmpDir, "unsupported-workspace");
    writeWorkspaceRoot(unsupportedRoot, {
      workspaceCore: "@source/shared",
    });
    const unsupportedApp = writeApp(unsupportedRoot, "mail", {
      dependencies: { "@source/helpers": "workspace:*" },
    });
    expect(() =>
      _normalizeCommunityWorkspaceAppDependencies(
        unsupportedApp,
        unsupportedRoot,
        {
          shape: "standalone",
          destinationAppName: "mail",
          sourceIdentity: { appName: "mail", appTitle: "Mail" },
        },
      ),
    ).toThrow("source workspace package is not included");

    const importRoot = path.join(tmpDir, "import-workspace");
    writeWorkspaceRoot(importRoot, { workspaceCore: "@source/shared" });
    const importApp = writeApp(importRoot, "mail", {
      dependencies: { "@source/shared": "workspace:*" },
    });
    fs.mkdirSync(path.join(importApp, "actions"), { recursive: true });
    fs.writeFileSync(
      path.join(importApp, "actions", "custom.ts"),
      'import { helper } from "@source/shared/server";\n',
    );
    expect(() =>
      _normalizeCommunityWorkspaceAppDependencies(importApp, importRoot, {
        shape: "standalone",
        destinationAppName: "mail",
        sourceIdentity: { appName: "mail", appTitle: "Mail" },
      }),
    ).toThrow("imports its source shared package");
  });
});

describe("findEnclosingRepo", () => {
  function makeTree(): { root: string; nested: string } {
    const root = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), "enclosing-repo-")),
    );
    const nested = path.join(root, "a", "b", "c");
    fs.mkdirSync(nested, { recursive: true });
    return { root, nested };
  }

  function initRepo(dir: string): void {
    execFileSync("git", ["init", "-q"], { cwd: dir, stdio: "pipe" });
  }

  it("finds a repo above the target", () => {
    const { root, nested } = makeTree();
    initRepo(root);

    expect(_discoverEnclosingRepo(nested)).toEqual({ state: "inside", root });
  });

  it("finds the target itself when it is the repo", () => {
    const { nested } = makeTree();
    initRepo(nested);

    expect(_discoverEnclosingRepo(nested)).toEqual({
      state: "inside",
      root: nested,
    });
  });

  it("returns undefined when nothing above the target is a repo", () => {
    const { nested } = makeTree();

    expect(_discoverEnclosingRepo(nested).state).toBe("outside");
  });

  it("follows a symlinked path to the real repository", () => {
    const { root, nested } = makeTree();
    initRepo(root);
    const link = path.join(fs.realpathSync(os.tmpdir()), `link-${Date.now()}`);
    fs.symlinkSync(nested, link, "dir");

    try {
      expect(_discoverEnclosingRepo(link)).toEqual({ state: "inside", root });
    } finally {
      fs.unlinkSync(link);
    }
  });

  it("ignores an inherited GIT_DIR pointing at an unrelated repo", () => {
    const { nested } = makeTree();
    const unrelated = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), "unrelated-repo-")),
    );
    initRepo(unrelated);

    process.env.GIT_DIR = path.join(unrelated, ".git");
    try {
      expect(_discoverEnclosingRepo(nested).state).toBe("outside");
    } finally {
      delete process.env.GIT_DIR;
    }
  });

  it("reports unknown, not outside, when discovery fails", () => {
    const { root, nested } = makeTree();
    fs.writeFileSync(path.join(root, ".git"), "garbage");

    const discovery = _discoverEnclosingRepo(nested);

    expect(discovery.state).toBe("unknown");
    expect("reason" in discovery ? discovery.reason : "").toMatch(
      /invalid gitfile/i,
    );
  });

  it("stops where GIT_CEILING_DIRECTORIES says git should", () => {
    const { root, nested } = makeTree();
    initRepo(root);

    process.env.GIT_CEILING_DIRECTORIES = path.join(root, "a");
    try {
      expect(_discoverEnclosingRepo(nested).state).toBe("outside");
    } finally {
      delete process.env.GIT_CEILING_DIRECTORIES;
    }
  });
});

describe("mergeWorkspaceYamlSections", () => {
  it("writes an allowBuilds entry even when the name appears elsewhere", () => {
    const yaml = [
      "overrides:",
      '  "ffmpeg-static": "5.3.0"',
      "",
      "allowBuilds:",
      "  esbuild: true",
      "",
    ].join("\n");
    const out = _mergeWorkspaceYamlSections(yaml, {
      allowBuilds: { "ffmpeg-static": "true" },
    });
    const allowBuilds = out.slice(out.indexOf("allowBuilds:"));
    expect(allowBuilds).toContain("ffmpeg-static: true");
  });

  // The generator extends node-pty as "node-pty@*" under packageExtensions.
  it("is not fooled by a key that only appears as part of another", () => {
    const yaml = [
      "packageExtensions:",
      '  "node-pty@*":',
      "    dependencies:",
      '      node-gyp: "^12.4.0"',
      "",
    ].join("\n");
    const out = _mergeWorkspaceYamlSections(yaml, {
      allowBuilds: { "node-pty": "true" },
    });
    expect(out).toContain("allowBuilds:\n  node-pty: true");
  });

  it("does not add a key the section already has", () => {
    const yaml = "allowBuilds:\n  ffmpeg-static: true\n";
    const out = _mergeWorkspaceYamlSections(yaml, {
      allowBuilds: { "ffmpeg-static": "true" },
    });
    expect(out.match(/ffmpeg-static/g)).toHaveLength(1);
  });

  it("treats a quoted and an unquoted key as the same entry", () => {
    const yaml = 'overrides:\n  "@assistant-ui/store": ">=0.2.9 <0.2.14"\n';
    const out = _mergeWorkspaceYamlSections(yaml, {
      overrides: { '"@assistant-ui/store"': '">=0.2.9 <0.2.14"' },
    });
    expect(out.match(/@assistant-ui\/store/g)).toHaveLength(1);
  });

  it("stops at the section's end rather than reading the next one", () => {
    const yaml = [
      "allowBuilds:",
      "  esbuild: true",
      "overrides:",
      '  "ffmpeg-static": "5.3.0"',
      "",
    ].join("\n");
    const out = _mergeWorkspaceYamlSections(yaml, {
      allowBuilds: { "ffmpeg-static": "true" },
    });
    const allowBuilds = out.slice(
      out.indexOf("allowBuilds:"),
      out.indexOf("overrides:"),
    );
    expect(allowBuilds).toContain("ffmpeg-static: true");
  });

  it("reads past a column-zero comment inside the section", () => {
    const yaml = [
      "allowBuilds:",
      "  esbuild: true",
      "# lifecycle scripts",
      "  ffmpeg-static: true",
      "",
    ].join("\n");
    const out = _mergeWorkspaceYamlSections(yaml, {
      allowBuilds: { "ffmpeg-static": "true" },
    });
    expect(out.match(/ffmpeg-static/g)).toHaveLength(1);
  });

  it("creates the section when the document has none", () => {
    const out = _mergeWorkspaceYamlSections("", {
      allowBuilds: { "ffmpeg-static": "true" },
    });
    expect(out).toContain("allowBuilds:\n  ffmpeg-static: true");
  });
});

describe("local workspace template registry", () => {
  const coreRoot = path.resolve(__dirname, "../..");
  const registryDir = path.join(coreRoot, "src", ".agent-native");
  const registryFile = path.join(registryDir, "local-templates.json");
  const templateName = `registry-probe-${randomBytes(4).toString("hex")}`;
  const templateDir = path.join(coreRoot, "src", "templates", templateName);
  let tmpDir: string;
  let hadRegistryDir: boolean;
  let previousRegistry: string | undefined;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-local-registry-"));
    hadRegistryDir = fs.existsSync(registryDir);
    previousRegistry = fs.existsSync(registryFile)
      ? fs.readFileSync(registryFile, "utf8")
      : undefined;
    fs.mkdirSync(registryDir, { recursive: true });
    fs.mkdirSync(templateDir, { recursive: true });
    fs.writeFileSync(path.join(templateDir, "package.json"), "{}\n");
  });

  afterEach(() => {
    fs.rmSync(templateDir, { recursive: true, force: true });
    if (previousRegistry !== undefined) {
      fs.writeFileSync(registryFile, previousRegistry);
    } else {
      fs.rmSync(registryFile, { force: true });
    }
    if (!hadRegistryDir)
      fs.rmSync(registryDir, { recursive: true, force: true });
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it.each(["null", "42", '"templates"', "[]", "{}", '{"templates":"x"}'])(
    "reports an invalid registry (%s) instead of a TypeError",
    async (contents) => {
      fs.writeFileSync(registryFile, contents);
      await expect(
        _scaffoldAppTemplate(path.join(tmpDir, "app"), templateName),
      ).rejects.toThrow(/Invalid local template registry/);
    },
  );

  it("scaffolds a template listed in the registry", async () => {
    fs.writeFileSync(
      registryFile,
      JSON.stringify({ templates: [templateName] }),
    );
    await _scaffoldAppTemplate(path.join(tmpDir, "app"), templateName);
    expect(fs.existsSync(path.join(tmpDir, "app", "package.json"))).toBe(true);
  });
});

describe("monorepo-only template files", () => {
  function writeApp(files: Record<string, string>): string {
    const appDir = path.join(tmpDir, "app");
    fs.mkdirSync(appDir);
    fs.writeFileSync(path.join(appDir, "package.json"), "{}\n");
    for (const [rel, body] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(appDir, rel)), { recursive: true });
      fs.writeFileSync(path.join(appDir, rel), body);
    }
    return appDir;
  }

  it("drops tests that import outside the app, and test helpers built on them", () => {
    const appDir = writeApp({
      "server/plugins/broker.ts": `export const broker = 1;\n`,
      "server/plugins/broker.spec.ts": `import { broker } from "./broker.js";\nimport { ids } from "../../../mail/actions/ids.js";\n`,
      "e2e/helpers.ts": `import { qa } from "../../../packages/core/src/qa";\n`,
      "e2e/flow.spec.ts": `import { helper } from "./helpers";\n`,
      "actions/own.spec.ts": `import { broker } from "../server/plugins/broker.js";\n`,
    });

    _removeWorkspaceOnlyTemplateWiring(appDir);

    const left = (fs.readdirSync(appDir, { recursive: true }) as string[])
      .filter((rel) => rel.endsWith(".ts"))
      .sort();
    expect(left).toEqual([
      path.join("actions", "own.spec.ts"),
      path.join("server", "plugins", "broker.ts"),
    ]);
  });

  it("drops a Playwright config and package scripts that point at a removed file", () => {
    const appDir = writeApp({
      "e2e/global-setup.ts": `import { qa } from "../../../packages/core/src/qa";\n`,
      "e2e/flow.spec.ts": `export {};\n`,
      "playwright.config.ts": `export default { testDir: "./e2e", globalSetup: "./e2e/global-setup.ts" };\n`,
      "scripts/bench.ts": `import { run } from "../../../scripts/lib/run.ts";\n`,
      "scripts/sweep.ts": `spawnSync("tsx", ["scripts/bench.ts"]);\n`,
    });
    fs.writeFileSync(
      path.join(appDir, "package.json"),
      JSON.stringify({
        scripts: { bench: "tsx scripts/bench.ts", dev: "agent-native dev" },
      }),
    );

    _removeWorkspaceOnlyTemplateWiring(appDir);

    expect(fs.existsSync(path.join(appDir, "playwright.config.ts"))).toBe(
      false,
    );
    expect(fs.existsSync(path.join(appDir, "scripts/sweep.ts"))).toBe(false);
    expect(fs.existsSync(path.join(appDir, "e2e/flow.spec.ts"))).toBe(true);
    expect(
      JSON.parse(fs.readFileSync(path.join(appDir, "package.json"), "utf-8"))
        .scripts,
    ).toEqual({ dev: "agent-native dev" });
  });

  it("fails the scaffold when the app's build runs a script that imports outside the app", () => {
    const appDir = writeApp({
      "scripts/build.ts": `import { run } from "../../../scripts/lib/run.ts";\n`,
    });
    fs.writeFileSync(
      path.join(appDir, "package.json"),
      JSON.stringify({ scripts: { build: "tsx scripts/build.ts" } }),
    );

    expect(() => _removeWorkspaceOnlyTemplateWiring(appDir)).toThrow(
      /"build" script/,
    );
    expect(fs.existsSync(path.join(appDir, "scripts/build.ts"))).toBe(true);
  });

  it("fails the scaffold when app runtime code imports outside the app", () => {
    const appDir = writeApp({
      "server/plugins/broker.ts": `export { ids } from "../../../mail/actions/ids.js";\n`,
    });

    expect(() => _removeWorkspaceOnlyTemplateWiring(appDir)).toThrow(
      /plugins.broker\.ts/,
    );
    expect(fs.existsSync(path.join(appDir, "server/plugins/broker.ts"))).toBe(
      true,
    );
  });
});
