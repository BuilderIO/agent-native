import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  connectPreferencesPath,
  writeConnectClientPreferences,
} from "./connect.js";
import {
  addAgentNativeSkill,
  AGENT_NATIVE_SKILL_METADATA_FILE,
  CONNECTION_REFERENCE_MD,
  _copyScaffoldGuidanceSkills,
  _restoreInstallPaths,
  _snapshotInstallPaths,
  parseSkillsArgs,
  runSkills,
  VISUAL_RECAP_SKILL_MD,
} from "./skills.js";
import {
  CHAT_STARTER_SKILLS,
  BUILDER_CODE_STARTER_SKILLS,
} from "./workspace-skill-policy.js";
import { WORKSPACE_SKILLS } from "./workspace-skill-policy.js";

const tmpRoots: string[] = [];
const PLANS_SKILL_NAMES = ["visual-plan", "visual-recap", "visualize-repo"];

describe("copy scaffold guidance skills", () => {
  it("dereferences linked source skills when refreshing copied skills", () => {
    const root = tmpDir();
    const sourceRoot = path.join(root, "source", ".agents", "skills");
    const linkedSkill = path.join(
      root,
      "workspace",
      ".agents",
      "skills",
      "actions",
    );
    const targetRoot = path.join(root, "app", ".claude", "skills");
    fs.mkdirSync(path.join(linkedSkill, "references"), { recursive: true });
    fs.writeFileSync(path.join(linkedSkill, "SKILL.md"), "# Actions\n");
    fs.writeFileSync(
      path.join(linkedSkill, "references", "actions.md"),
      "Action reference\n",
    );
    fs.mkdirSync(sourceRoot, { recursive: true });
    fs.symlinkSync(
      linkedSkill,
      path.join(sourceRoot, "actions"),
      process.platform === "win32" ? "junction" : "dir",
    );

    _copyScaffoldGuidanceSkills([sourceRoot], targetRoot, ["actions"], false);

    const copiedSkill = path.join(targetRoot, "actions");
    expect(fs.lstatSync(copiedSkill).isSymbolicLink()).toBe(false);
    expect(fs.readFileSync(path.join(copiedSkill, "SKILL.md"), "utf8")).toBe(
      "# Actions\n",
    );
    expect(
      fs.readFileSync(
        path.join(copiedSkill, "references", "actions.md"),
        "utf8",
      ),
    ).toBe("Action reference\n");
  });

  it("copies a linked folder inside a source skill as files", () => {
    const root = tmpDir();
    const sourceRoot = path.join(root, "source", ".agents", "skills");
    const sharedReferences = path.join(root, "workspace", "references");
    const targetRoot = path.join(root, "app", ".claude", "skills");
    fs.mkdirSync(path.join(sourceRoot, "actions"), { recursive: true });
    fs.writeFileSync(
      path.join(sourceRoot, "actions", "SKILL.md"),
      "# Actions\n",
    );
    fs.mkdirSync(sharedReferences, { recursive: true });
    fs.writeFileSync(
      path.join(sharedReferences, "actions.md"),
      "Action reference\n",
    );
    linkDir(sharedReferences, path.join(sourceRoot, "actions", "references"));

    _copyScaffoldGuidanceSkills([sourceRoot], targetRoot, ["actions"], false);

    const references = path.join(targetRoot, "actions", "references");
    expect(fs.lstatSync(references).isSymbolicLink()).toBe(false);
    expect(fs.readFileSync(path.join(references, "actions.md"), "utf8")).toBe(
      "Action reference\n",
    );
  });

  it("turns an absolute link to the source skill back into a copy", () => {
    const root = tmpDir();
    const sourceRoot = path.join(root, "source", ".agents", "skills");
    const targetRoot = path.join(root, "app", ".claude", "skills");
    const sourceSkill = path.join(sourceRoot, "actions");
    fs.mkdirSync(sourceSkill, { recursive: true });
    fs.writeFileSync(path.join(sourceSkill, "SKILL.md"), "# Actions\n");
    fs.mkdirSync(targetRoot, { recursive: true });
    linkDir(sourceSkill, path.join(targetRoot, "actions"));

    _copyScaffoldGuidanceSkills([sourceRoot], targetRoot, ["actions"], false);

    const copiedSkill = path.join(targetRoot, "actions");
    expect(fs.lstatSync(copiedSkill).isSymbolicLink()).toBe(false);
    expect(fs.readFileSync(path.join(copiedSkill, "SKILL.md"), "utf8")).toBe(
      "# Actions\n",
    );
    expect(fs.readFileSync(path.join(sourceSkill, "SKILL.md"), "utf8")).toBe(
      "# Actions\n",
    );
  });

  it("copies over an absolute link that no longer resolves", () => {
    const root = tmpDir();
    const sourceRoot = path.join(root, "source", ".agents", "skills");
    const targetRoot = path.join(root, "app", ".claude", "skills");
    const goneSkill = path.join(root, "other-machine", "actions");
    fs.mkdirSync(path.join(sourceRoot, "actions"), { recursive: true });
    fs.writeFileSync(
      path.join(sourceRoot, "actions", "SKILL.md"),
      "# Actions\n",
    );
    fs.mkdirSync(goneSkill, { recursive: true });
    fs.mkdirSync(targetRoot, { recursive: true });
    linkDir(goneSkill, path.join(targetRoot, "actions"));
    fs.rmSync(goneSkill, { recursive: true });

    _copyScaffoldGuidanceSkills([sourceRoot], targetRoot, ["actions"], false);

    const copiedSkill = path.join(targetRoot, "actions");
    expect(fs.lstatSync(copiedSkill).isSymbolicLink()).toBe(false);
    expect(fs.readFileSync(path.join(copiedSkill, "SKILL.md"), "utf8")).toBe(
      "# Actions\n",
    );
  });

  it("keeps a link that points somewhere other than the source skill", () => {
    const root = tmpDir();
    const sourceRoot = path.join(root, "source", ".agents", "skills");
    const targetRoot = path.join(root, "app", ".claude", "skills");
    const customSkill = path.join(root, "custom", "actions");
    fs.mkdirSync(path.join(sourceRoot, "actions"), { recursive: true });
    fs.writeFileSync(
      path.join(sourceRoot, "actions", "SKILL.md"),
      "# Actions\n",
    );
    fs.mkdirSync(customSkill, { recursive: true });
    fs.writeFileSync(path.join(customSkill, "SKILL.md"), "# Custom\n");
    fs.mkdirSync(targetRoot, { recursive: true });
    linkDir(customSkill, path.join(targetRoot, "actions"));

    _copyScaffoldGuidanceSkills([sourceRoot], targetRoot, ["actions"], false);

    const linkedSkill = path.join(targetRoot, "actions");
    expect(fs.lstatSync(linkedSkill).isSymbolicLink()).toBe(true);
    expect(fs.readFileSync(path.join(linkedSkill, "SKILL.md"), "utf8")).toBe(
      "# Custom\n",
    );
  });

  // oracle-change: a new test, skipped on Windows, where making a relative link needs extra rights.
  it.skipIf(process.platform === "win32")(
    "keeps a relative link to the source skill",
    () => {
      const root = tmpDir();
      const sourceRoot = path.join(root, ".agents", "skills");
      const targetRoot = path.join(root, ".claude", "skills");
      const relativeTarget = path.join(
        "..",
        "..",
        ".agents",
        "skills",
        "actions",
      );
      fs.mkdirSync(path.join(sourceRoot, "actions"), { recursive: true });
      fs.writeFileSync(
        path.join(sourceRoot, "actions", "SKILL.md"),
        "# Actions\n",
      );
      fs.mkdirSync(targetRoot, { recursive: true });
      fs.symlinkSync(relativeTarget, path.join(targetRoot, "actions"), "dir");

      _copyScaffoldGuidanceSkills([sourceRoot], targetRoot, ["actions"], false);

      expect(fs.readlinkSync(path.join(targetRoot, "actions"))).toBe(
        relativeTarget,
      );
    },
  );

  // oracle-change: a new test, skipped on Windows and as root, where folder permissions can't lock the test out.
  it.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
    "keeps the copied skill when its refresh fails partway",
    () => {
      const root = tmpDir();
      const sourceRoot = path.join(root, ".agents", "skills");
      const targetRoot = path.join(root, ".claude", "skills");
      const locked = path.join(root, "locked");
      fs.mkdirSync(path.join(sourceRoot, "actions"), { recursive: true });
      fs.writeFileSync(
        path.join(sourceRoot, "actions", "SKILL.md"),
        "# Actions\n",
      );
      fs.mkdirSync(path.join(locked, "notes"), { recursive: true });
      linkDir(
        path.join(locked, "notes"),
        path.join(sourceRoot, "actions", "notes"),
      );
      fs.mkdirSync(path.join(targetRoot, "actions"), { recursive: true });
      fs.writeFileSync(
        path.join(targetRoot, "actions", "SKILL.md"),
        "# Earlier copy\n",
      );
      fs.chmodSync(locked, 0o000);
      try {
        expect(() =>
          _copyScaffoldGuidanceSkills(
            [sourceRoot],
            targetRoot,
            ["actions"],
            false,
          ),
        ).toThrow(/EACCES/);
      } finally {
        fs.chmodSync(locked, 0o755);
      }

      expect(
        fs.readFileSync(path.join(targetRoot, "actions", "SKILL.md"), "utf8"),
      ).toBe("# Earlier copy\n");
      expect(fs.readdirSync(targetRoot)).toEqual(["actions"]);
    },
  );
});

// An absolute directory link like the ones `skills update` wrote before 0.221.
// Windows junctions always store an absolute target.
function linkDir(target: string, linkPath: string): void {
  fs.symlinkSync(
    target,
    linkPath,
    process.platform === "win32" ? "junction" : "dir",
  );
}

afterEach(() => {
  for (const root of tmpRoots.splice(0)) {
    fs.rmSync(root, { recursive: true, force: true });
  }
  vi.restoreAllMocks();
});

function tmpDir(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "an-skills-"));
  tmpRoots.push(root);
  return root;
}

function writeContentAppSkillFixture(root: string): string {
  const skillRoot = path.join(root, ".agents", "skills", "content");
  fs.mkdirSync(skillRoot, { recursive: true });
  fs.writeFileSync(
    path.join(skillRoot, "SKILL.md"),
    [
      "---",
      "name: content",
      "description: Use Content for local docs.",
      "metadata:",
      "  visibility: exported",
      "---",
      "",
      "# Content",
      "",
      "Use Content for docs.",
      "",
    ].join("\n"),
    "utf-8",
  );
  fs.writeFileSync(
    path.join(root, "agent-native.app-skill.json"),
    `${JSON.stringify(
      {
        schemaVersion: 1,
        id: "content",
        displayName: "Content",
        description: "Edit docs, blogs, resources, and MDX content.",
        hosted: {
          url: "https://content.agent-native.com",
          mcpUrl: "https://content.agent-native.com/mcp",
        },
        mcp: {
          serverName: "agent-native-content",
        },
        local: {
          sourcePath: ".",
          defaultUrl: "http://127.0.0.1:8083",
          commands: {
            install: "pnpm install",
            dev: "pnpm dev",
          },
        },
        surfaces: [
          {
            id: "content-documents",
            action: "list-documents",
            path: "/",
          },
        ],
        skills: [
          {
            path: ".agents/skills/content",
            visibility: "both",
            exportAs: "content",
          },
        ],
        hostAdapters: ["plain-skill", "claude-skill", "generic-mcp"],
      },
      null,
      2,
    )}\n`,
    "utf-8",
  );
  return root;
}

function workspaceRoot(): string {
  let current = process.cwd();
  while (current !== path.dirname(current)) {
    if (fs.existsSync(path.join(current, "pnpm-workspace.yaml"))) {
      return current;
    }
    current = path.dirname(current);
  }
  throw new Error("Could not locate workspace root.");
}

describe("agent-native skills", () => {
  it("defaults to the one-command Assets install path", () => {
    expect(parseSkillsArgs(["add", "assets"])).toMatchObject({
      command: "add",
      target: "assets",
      client: "all",
      clientExplicit: false,
      instructions: true,
      mcp: true,
    });
  });

  it("installs Rewind instructions and repairs the local Screen Memory MCP together", async () => {
    const root = tmpDir();
    const home = path.join(root, "home");
    const codexHome = path.join(root, "codex-home");
    const store = path.join(root, "screen-memory");
    fs.mkdirSync(home, { recursive: true });
    fs.mkdirSync(codexHome, { recursive: true });
    fs.mkdirSync(store, { recursive: true });
    const previousHome = process.env.HOME;
    const previousCodexHome = process.env.CODEX_HOME;
    const previousStore = process.env.CLIPS_SCREEN_MEMORY_DIR;
    process.env.HOME = home;
    process.env.CODEX_HOME = codexHome;
    process.env.CLIPS_SCREEN_MEMORY_DIR = store;

    try {
      const result = await addAgentNativeSkill(
        parseSkillsArgs([
          "add",
          "rewind",
          "--client",
          "codex",
          "--scope",
          "user",
          "--yes",
        ]),
        { baseDir: root },
      );

      expect(result).toMatchObject({
        id: "rewind",
        skillNames: ["rewind"],
        mcpUrl: "",
        mcpClients: ["codex"],
      });
      expect(
        fs.readFileSync(
          path.join(codexHome, "skills", "rewind", "SKILL.md"),
          "utf-8",
        ),
      ).toContain("an existing standalone Clips Desktop");
      expect(
        fs.readFileSync(
          path.join(codexHome, "skills", "rewind", "SKILL.md"),
          "utf-8",
        ),
      ).toContain(
        "If the standalone app is absent, report that setup is unavailable",
      );
      const config = fs.readFileSync(
        path.join(codexHome, "config.toml"),
        "utf-8",
      );
      expect(config).toContain("clips-screen-memory");
      // A TOML basic string escapes Windows backslashes the way JSON does.
      expect(config).toContain(JSON.stringify(path.resolve(store)));
      expect(result.commands).toContain(
        "npx @agent-native/core@latest mcp install-screen-memory --client codex --scope user",
      );
    } finally {
      if (previousHome === undefined) delete process.env.HOME;
      else process.env.HOME = previousHome;
      if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = previousCodexHome;
      if (previousStore === undefined)
        delete process.env.CLIPS_SCREEN_MEMORY_DIR;
      else process.env.CLIPS_SCREEN_MEMORY_DIR = previousStore;
    }
  });

  it("rejects Rewind installs that disable the local Screen Memory MCP", async () => {
    const root = tmpDir();
    const codexHome = path.join(root, "codex-home");
    fs.mkdirSync(codexHome, { recursive: true });
    const previousCodexHome = process.env.CODEX_HOME;
    process.env.CODEX_HOME = codexHome;

    try {
      await expect(
        addAgentNativeSkill(
          parseSkillsArgs([
            "add",
            "rewind",
            "--client",
            "codex",
            "--scope",
            "user",
            "--no-mcp",
            "--yes",
          ]),
          { baseDir: root },
        ),
      ).rejects.toThrow("cannot be installed with --no-mcp");

      expect(
        fs.existsSync(path.join(codexHome, "skills", "rewind", "SKILL.md")),
      ).toBe(false);
      expect(fs.existsSync(path.join(codexHome, "config.toml"))).toBe(false);
    } finally {
      if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = previousCodexHome;
    }
  });

  it.each([["--no-mcp"], ["--mcp-url", "https://example.com/mcp"]])(
    "rejects incompatible multi-skill Rewind requests before any write (%s)",
    async (...flags) => {
      const root = tmpDir();
      const home = path.join(root, "home");
      const codexHome = path.join(root, "codex-home");
      const telemetry = { track: vi.fn(), flush: vi.fn(async () => {}) };
      fs.mkdirSync(home, { recursive: true });
      fs.mkdirSync(codexHome, { recursive: true });
      const previousHome = process.env.HOME;
      const previousCodexHome = process.env.CODEX_HOME;
      process.env.HOME = home;
      process.env.CODEX_HOME = codexHome;

      try {
        await expect(
          runSkills(
            [
              "add",
              "--skill",
              "assets",
              "--skill",
              "screen-memory",
              "--client",
              "codex",
              "--scope",
              "user",
              "--yes",
              ...flags,
            ],
            { baseDir: root, telemetry },
          ),
        ).rejects.toThrow(
          /Rewind (requires|uses) the local Clips Screen Memory MCP/,
        );

        expect(fs.existsSync(path.join(codexHome, "skills"))).toBe(false);
        expect(fs.existsSync(path.join(codexHome, "config.toml"))).toBe(false);
        expect(telemetry.track).not.toHaveBeenCalled();
      } finally {
        if (previousHome === undefined) delete process.env.HOME;
        else process.env.HOME = previousHome;
        if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
        else process.env.CODEX_HOME = previousCodexHome;
      }
    },
  );

  it.each([["--no-mcp"], ["--mcp-url", "https://example.com/mcp"]])(
    "rejects prompted multi-skill Rewind selections before telemetry or writes (%s)",
    async (...flags) => {
      const root = tmpDir();
      const home = path.join(root, "home");
      const codexHome = path.join(root, "codex-home");
      const telemetry = {
        track: vi.fn(),
        captureException: vi.fn(),
        flush: vi.fn(async () => {}),
      };
      fs.mkdirSync(home, { recursive: true });
      fs.mkdirSync(codexHome, { recursive: true });
      const previousHome = process.env.HOME;
      const previousCodexHome = process.env.CODEX_HOME;
      process.env.HOME = home;
      process.env.CODEX_HOME = codexHome;

      try {
        await expect(
          runSkills(["add", ...flags], {
            baseDir: root,
            isInteractive: () => true,
            promptSkills: async () => ["assets", "rewind"],
            telemetry,
          }),
        ).rejects.toThrow(
          /Rewind (requires|uses) the local Clips Screen Memory MCP/,
        );

        expect(fs.existsSync(path.join(codexHome, "skills"))).toBe(false);
        expect(fs.existsSync(path.join(codexHome, "config.toml"))).toBe(false);
        expect(telemetry.track).not.toHaveBeenCalled();
        expect(telemetry.captureException).not.toHaveBeenCalled();
        expect(telemetry.flush).not.toHaveBeenCalled();
      } finally {
        if (previousHome === undefined) delete process.env.HOME;
        else process.env.HOME = previousHome;
        if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
        else process.env.CODEX_HOME = previousCodexHome;
      }
    },
  );

  it("directs missing-store installs to Clips without claiming native setup", async () => {
    const root = tmpDir();
    const home = path.join(root, "home");
    const codexHome = path.join(root, "codex-home");
    fs.mkdirSync(home, { recursive: true });
    fs.mkdirSync(codexHome, { recursive: true });
    const previousHome = process.env.HOME;
    const previousCodexHome = process.env.CODEX_HOME;
    const previousStore = process.env.CLIPS_SCREEN_MEMORY_DIR;
    const previousLegacyStore = process.env.AGENT_NATIVE_SCREEN_MEMORY_DIR;
    process.env.HOME = home;
    process.env.CODEX_HOME = codexHome;
    delete process.env.CLIPS_SCREEN_MEMORY_DIR;
    delete process.env.AGENT_NATIVE_SCREEN_MEMORY_DIR;

    try {
      await expect(
        addAgentNativeSkill(
          parseSkillsArgs([
            "add",
            "rewind",
            "--client",
            "codex",
            "--scope",
            "user",
            "--yes",
          ]),
          { baseDir: root },
        ),
      ).rejects.toThrow(
        /Rewind setup requires an existing standalone Clips Desktop installation/,
      );

      expect(
        fs.existsSync(path.join(codexHome, "skills", "rewind", "SKILL.md")),
      ).toBe(false);
      expect(fs.existsSync(path.join(codexHome, "config.toml"))).toBe(false);
    } finally {
      if (previousHome === undefined) delete process.env.HOME;
      else process.env.HOME = previousHome;
      if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = previousCodexHome;
      if (previousStore === undefined)
        delete process.env.CLIPS_SCREEN_MEMORY_DIR;
      else process.env.CLIPS_SCREEN_MEMORY_DIR = previousStore;
      if (previousLegacyStore === undefined)
        delete process.env.AGENT_NATIVE_SCREEN_MEMORY_DIR;
      else process.env.AGENT_NATIVE_SCREEN_MEMORY_DIR = previousLegacyStore;
    }
  });

  it("rejects a missing Rewind store before telemetry or user config writes", async () => {
    const root = tmpDir();
    const home = path.join(root, "home");
    const codexHome = path.join(root, "codex-home");
    fs.mkdirSync(home, { recursive: true });
    fs.mkdirSync(codexHome, { recursive: true });
    const previousHome = process.env.HOME;
    const previousCodexHome = process.env.CODEX_HOME;
    const previousStore = process.env.CLIPS_SCREEN_MEMORY_DIR;
    const previousLegacyStore = process.env.AGENT_NATIVE_SCREEN_MEMORY_DIR;
    process.env.HOME = home;
    process.env.CODEX_HOME = codexHome;
    delete process.env.CLIPS_SCREEN_MEMORY_DIR;
    delete process.env.AGENT_NATIVE_SCREEN_MEMORY_DIR;
    const telemetry = {
      track: vi.fn(),
      captureException: vi.fn(),
      flush: vi.fn(async () => undefined),
    };

    try {
      await expect(
        runSkills(
          ["add", "rewind", "--client", "codex", "--scope", "user", "--yes"],
          { baseDir: root, telemetry },
        ),
      ).rejects.toThrow(
        /Rewind setup requires an existing standalone Clips Desktop installation/,
      );
      await expect(
        runSkills(
          [
            "add",
            "--skill",
            "rewind",
            "--client",
            "codex",
            "--scope",
            "user",
            "--yes",
          ],
          { baseDir: root, telemetry },
        ),
      ).rejects.toThrow(
        /Rewind setup requires an existing standalone Clips Desktop installation/,
      );

      expect(telemetry.track).not.toHaveBeenCalled();
      expect(telemetry.captureException).not.toHaveBeenCalled();
      expect(telemetry.flush).not.toHaveBeenCalled();
      expect(fs.readdirSync(home)).toEqual([]);
      expect(fs.readdirSync(codexHome)).toEqual([]);
    } finally {
      if (previousHome === undefined) delete process.env.HOME;
      else process.env.HOME = previousHome;
      if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = previousCodexHome;
      if (previousStore === undefined)
        delete process.env.CLIPS_SCREEN_MEMORY_DIR;
      else process.env.CLIPS_SCREEN_MEMORY_DIR = previousStore;
      if (previousLegacyStore === undefined)
        delete process.env.AGENT_NATIVE_SCREEN_MEMORY_DIR;
      else process.env.AGENT_NATIVE_SCREEN_MEMORY_DIR = previousLegacyStore;
    }
  });

  it("installs Rewind into the shared user skill directory for Cursor", async () => {
    const root = tmpDir();
    const home = path.join(root, "home");
    const store = path.join(root, "screen-memory");
    fs.mkdirSync(home, { recursive: true });
    fs.mkdirSync(store, { recursive: true });
    const previousHome = process.env.HOME;
    const previousStore = process.env.CLIPS_SCREEN_MEMORY_DIR;
    process.env.HOME = home;
    process.env.CLIPS_SCREEN_MEMORY_DIR = store;

    try {
      const result = await addAgentNativeSkill(
        parseSkillsArgs([
          "add",
          "rewind",
          "--client",
          "cursor",
          "--scope",
          "user",
          "--yes",
        ]),
        { baseDir: root },
      );

      expect(result.skillsAgents).toEqual(["cursor"]);
      expect(
        fs.existsSync(
          path.join(home, ".agents", "skills", "rewind", "SKILL.md"),
        ),
      ).toBe(true);
      expect(
        fs.readFileSync(path.join(home, ".cursor", "mcp.json"), "utf-8"),
      ).toContain("clips-screen-memory");
    } finally {
      if (previousHome === undefined) delete process.env.HOME;
      else process.env.HOME = previousHome;
      if (previousStore === undefined)
        delete process.env.CLIPS_SCREEN_MEMORY_DIR;
      else process.env.CLIPS_SCREEN_MEMORY_DIR = previousStore;
    }
  });

  it("configures Cowork without writing Rewind into Claude Code", async () => {
    const root = tmpDir();
    const home = path.join(root, "home");
    const store = path.join(root, "screen-memory");
    fs.mkdirSync(home, { recursive: true });
    fs.mkdirSync(store, { recursive: true });
    const previousHome = process.env.HOME;
    const previousStore = process.env.CLIPS_SCREEN_MEMORY_DIR;
    process.env.HOME = home;
    process.env.CLIPS_SCREEN_MEMORY_DIR = store;

    try {
      const result = await addAgentNativeSkill(
        parseSkillsArgs([
          "add",
          "rewind",
          "--client",
          "cowork",
          "--scope",
          "user",
          "--yes",
        ]),
        { baseDir: root },
      );

      expect(result.skillsAgents).toEqual([]);
      expect(fs.existsSync(path.join(home, ".claude"))).toBe(false);
      expect(
        fs.readFileSync(path.join(home, ".cowork", "mcp.json"), "utf-8"),
      ).toContain("clips-screen-memory");
    } finally {
      if (previousHome === undefined) delete process.env.HOME;
      else process.env.HOME = previousHome;
      if (previousStore === undefined)
        delete process.env.CLIPS_SCREEN_MEMORY_DIR;
      else process.env.CLIPS_SCREEN_MEMORY_DIR = previousStore;
    }
  });

  it("installs Rewind instructions and local MCP config for Claude Code", async () => {
    const root = tmpDir();
    const home = path.join(root, "home");
    const store = path.join(root, "screen-memory");
    fs.mkdirSync(home, { recursive: true });
    fs.mkdirSync(store, { recursive: true });
    const previousHome = process.env.HOME;
    const previousStore = process.env.CLIPS_SCREEN_MEMORY_DIR;
    process.env.HOME = home;
    process.env.CLIPS_SCREEN_MEMORY_DIR = store;

    try {
      const result = await addAgentNativeSkill(
        parseSkillsArgs([
          "add",
          "rewind",
          "--client",
          "claude-code",
          "--scope",
          "user",
          "--yes",
        ]),
        { baseDir: root },
      );

      expect(result.mcpClients).toEqual(["claude-code"]);
      expect(
        fs.existsSync(
          path.join(home, ".claude", "skills", "rewind", "SKILL.md"),
        ),
      ).toBe(true);
      expect(
        fs.readFileSync(path.join(home, ".claude.json"), "utf-8"),
      ).toContain("clips-screen-memory");
    } finally {
      if (previousHome === undefined) delete process.env.HOME;
      else process.env.HOME = previousHome;
      if (previousStore === undefined)
        delete process.env.CLIPS_SCREEN_MEMORY_DIR;
      else process.env.CLIPS_SCREEN_MEMORY_DIR = previousStore;
    }
  });

  it.each(["codex", "claude-code"] as const)(
    "restores existing %s instructions and config when MCP setup fails",
    async (client) => {
      const root = tmpDir();
      const home = path.join(root, "home");
      const codexHome = path.join(root, "codex-home");
      const store = path.join(root, "screen-memory");
      const skillDir =
        client === "codex"
          ? path.join(codexHome, "skills", "rewind")
          : path.join(home, ".claude", "skills", "rewind");
      const configPath =
        client === "codex"
          ? path.join(codexHome, "config.toml")
          : path.join(home, ".claude.json");
      fs.mkdirSync(skillDir, { recursive: true });
      fs.mkdirSync(path.dirname(configPath), { recursive: true });
      fs.mkdirSync(store, { recursive: true });
      fs.writeFileSync(path.join(skillDir, "SKILL.md"), "original skill\n");
      fs.writeFileSync(configPath, "original config\n");
      const previousHome = process.env.HOME;
      const previousCodexHome = process.env.CODEX_HOME;
      const previousStore = process.env.CLIPS_SCREEN_MEMORY_DIR;
      process.env.HOME = home;
      process.env.CODEX_HOME = codexHome;
      process.env.CLIPS_SCREEN_MEMORY_DIR = store;
      const telemetry = {
        track: vi.fn(),
        captureException: vi.fn(),
        flush: vi.fn(async () => undefined),
      };

      try {
        await expect(
          addAgentNativeSkill(
            parseSkillsArgs([
              "add",
              "rewind",
              "--client",
              client,
              "--scope",
              "user",
              "--yes",
            ]),
            {
              baseDir: root,
              telemetry,
              installScreenMemory: () => {
                fs.writeFileSync(configPath, "partial config\n");
                throw new Error("simulated MCP write failure");
              },
            },
          ),
        ).rejects.toThrow("simulated MCP write failure");

        expect(fs.readFileSync(configPath, "utf-8")).toBe("original config\n");
        expect(fs.readFileSync(path.join(skillDir, "SKILL.md"), "utf-8")).toBe(
          "original skill\n",
        );
        expect(telemetry.track).not.toHaveBeenCalledWith(
          "skills_cli install completed",
          expect.anything(),
        );
      } finally {
        if (previousHome === undefined) delete process.env.HOME;
        else process.env.HOME = previousHome;
        if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
        else process.env.CODEX_HOME = previousCodexHome;
        if (previousStore === undefined)
          delete process.env.CLIPS_SCREEN_MEMORY_DIR;
        else process.env.CLIPS_SCREEN_MEMORY_DIR = previousStore;
      }
    },
  );

  it("puts links back as written when MCP setup fails", async ({ skip }) => {
    const root = tmpDir();
    const home = path.join(root, "home");
    const store = path.join(root, "screen-memory");
    const skillDir = path.join(home, ".claude", "skills", "rewind");
    const configPath = path.join(home, ".claude.json");
    const configTarget = path.join("dotfiles", "claude.json");
    const referencesTarget = path.join("..", "..", "..", "references");
    fs.mkdirSync(path.join(home, "dotfiles"), { recursive: true });
    fs.mkdirSync(path.join(home, "references"), { recursive: true });
    fs.mkdirSync(skillDir, { recursive: true });
    fs.mkdirSync(store, { recursive: true });
    fs.writeFileSync(path.join(skillDir, "SKILL.md"), "original skill\n");
    fs.writeFileSync(path.join(home, configTarget), "original config\n");
    try {
      fs.symlinkSync(configTarget, configPath, "file");
      fs.symlinkSync(
        referencesTarget,
        path.join(skillDir, "references"),
        "dir",
      );
    } catch (error) {
      // Windows only lets developer mode or an admin make symlinks.
      if ((error as NodeJS.ErrnoException).code === "EPERM") return skip();
      throw error;
    }
    const previousHome = process.env.HOME;
    const previousStore = process.env.CLIPS_SCREEN_MEMORY_DIR;
    process.env.HOME = home;
    process.env.CLIPS_SCREEN_MEMORY_DIR = store;

    try {
      await expect(
        addAgentNativeSkill(
          parseSkillsArgs([
            "add",
            "rewind",
            "--client",
            "claude-code",
            "--scope",
            "user",
            "--yes",
          ]),
          {
            baseDir: root,
            installScreenMemory: () => {
              fs.writeFileSync(configPath, "partial config\n");
              throw new Error("simulated MCP write failure");
            },
          },
        ),
      ).rejects.toThrow("simulated MCP write failure");

      expect(fs.readlinkSync(configPath)).toBe(configTarget);
      expect(fs.readFileSync(configPath, "utf-8")).toBe("original config\n");
      expect(fs.readlinkSync(path.join(skillDir, "references"))).toBe(
        referencesTarget,
      );
      expect(fs.readFileSync(path.join(skillDir, "SKILL.md"), "utf-8")).toBe(
        "original skill\n",
      );
    } finally {
      if (previousHome === undefined) delete process.env.HOME;
      else process.env.HOME = previousHome;
      if (previousStore === undefined)
        delete process.env.CLIPS_SCREEN_MEMORY_DIR;
      else process.env.CLIPS_SCREEN_MEMORY_DIR = previousStore;
    }
  });

  it("puts a folder link that no longer resolves back as a folder link", () => {
    const root = tmpDir();
    const gone = path.join(root, "gone");
    const skillDir = path.join(root, "home", ".claude", "skills", "rewind");
    fs.mkdirSync(gone);
    fs.mkdirSync(path.dirname(skillDir), { recursive: true });
    linkDir(gone, skillDir);
    fs.rmSync(gone, { recursive: true });
    const written = fs.readlinkSync(skillDir);

    const snapshots = _snapshotInstallPaths(
      [skillDir],
      fs.mkdtempSync(path.join(root, "backup-")),
    );
    fs.rmSync(skillDir, { force: true });
    fs.mkdirSync(skillDir);
    _restoreInstallPaths(snapshots, root);

    expect(fs.readlinkSync(skillDir)).toBe(written);
    // On Windows a file link to a folder can't be listed once it resolves.
    fs.mkdirSync(path.join(gone, "references"), { recursive: true });
    expect(fs.readdirSync(skillDir)).toEqual(["references"]);
  });

  it("dry-runs Rewind setup without requiring an active local store", async () => {
    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "rewind",
        "--client",
        "claude-code",
        "--scope",
        "user",
        "--dry-run",
        "--yes",
      ]),
      { baseDir: tmpDir() },
    );

    expect(result).toMatchObject({
      id: "rewind",
      dryRun: true,
      mcpUrl: "",
      mcpClients: ["claude-code"],
    });
  });

  it("rejects hosted MCP overrides for local Rewind memory", async () => {
    await expect(
      addAgentNativeSkill(
        parseSkillsArgs([
          "add",
          "rewind",
          "--client",
          "codex",
          "--mcp-url",
          "https://example.com/mcp",
          "--yes",
        ]),
        { baseDir: tmpDir() },
      ),
    ).rejects.toThrow("uses the local Clips Screen Memory MCP");
  });

  it("tracks when --client is explicit", () => {
    expect(
      parseSkillsArgs(["add", "assets", "--client", "claude-code"]),
    ).toMatchObject({
      client: "claude-code",
      clientExplicit: true,
    });
  });

  it("authenticates by default and opts out with --no-connect", () => {
    expect(parseSkillsArgs(["add", "assets"]).connect).toBe(true);
    expect(parseSkillsArgs(["add", "assets", "--no-connect"]).connect).toBe(
      false,
    );
    expect(parseSkillsArgs(["add", "assets", "--skip-connect"]).connect).toBe(
      false,
    );
  });

  it("parses the PR Visual Recap GitHub Action flag and alias", () => {
    expect(
      parseSkillsArgs(["add", "visual-plan", "--with-github-action"]),
    ).toMatchObject({ withGithubAction: true });
    expect(
      parseSkillsArgs(["add", "visual-plan", "--with-github-actions"]),
    ).toMatchObject({ withGithubAction: true });
  });

  it("parses managed instruction update flags for plain skill repos", () => {
    expect(
      parseSkillsArgs([
        "add",
        "BuilderIO/skills",
        "--skill",
        "quick-recap",
        "--update-instructions",
      ]),
    ).toMatchObject({
      plainSkillNames: ["quick-recap"],
      updateInstructions: true,
    });
    expect(
      parseSkillsArgs(["add", "BuilderIO/skills", "--no-update-instructions"]),
    ).toMatchObject({ updateInstructions: false });
  });

  it("parses status/update without prompting for add defaults", () => {
    expect(parseSkillsArgs(["status", "visual-plan"])).toMatchObject({
      command: "status",
      target: "visual-plan",
      scopeExplicit: false,
    });
    expect(
      parseSkillsArgs(["update", "visual-plan", "--scope", "project"]),
    ).toMatchObject({
      command: "update",
      target: "visual-plan",
      scope: "project",
      scopeExplicit: true,
    });
  });

  it("skips the auth flow when --no-connect is passed", async () => {
    const root = tmpDir();
    const runConnect = vi.fn(async () => {});

    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "assets",
        "--client",
        "claude-code",
        "--scope",
        "project",
        "--no-connect",
      ]),
      {
        baseDir: root,
        isInteractive: () => true,
        runConnect,
        runCommand: async () => 0,
      },
    );

    expect(runConnect).not.toHaveBeenCalled();
    expect(result.connected).toBe(false);
  });

  it("reports pending connect when --no-connect skips Codex MCP config", async () => {
    const root = tmpDir();
    const codexHome = path.join(root, "codex-home");
    fs.mkdirSync(codexHome, { recursive: true });
    const previousCodexHome = process.env.CODEX_HOME;
    process.env.CODEX_HOME = codexHome;

    try {
      const result = await addAgentNativeSkill(
        parseSkillsArgs([
          "add",
          "visual-plan",
          "--client",
          "codex",
          "--scope",
          "user",
          "--no-connect",
        ]),
        {
          baseDir: root,
          isInteractive: () => true,
          promptPlanMode: async () => "hosted",
          runCommand: async () => 0,
        },
      );

      expect(result.mcpClients).toEqual([]);
      expect(result.connectCommand).toBe(
        "npx @agent-native/core@latest connect https://plan.agent-native.com --client codex --scope user",
      );
      expect(fs.existsSync(path.join(codexHome, "config.toml"))).toBe(false);
    } finally {
      if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = previousCodexHome;
    }
  });

  it("prints the connect command instead of auth in a non-interactive shell", async () => {
    const root = tmpDir();
    const runConnect = vi.fn(async () => {});

    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "assets",
        "--client",
        "claude-code",
        "--scope",
        "project",
      ]),
      {
        baseDir: root,
        isInteractive: () => false,
        runConnect,
        runCommand: async () => 0,
      },
    );

    expect(runConnect).not.toHaveBeenCalled();
    expect(result.connected).toBe(false);
    expect(result.connectCommand).toBe(
      "npx @agent-native/core@latest connect https://assets.agent-native.com --client claude-code --scope project",
    );
  });

  it("authenticates every supported client by default when no client is specified", async () => {
    const root = tmpDir();
    const runConnect = vi.fn(async () => {});

    const result = await addAgentNativeSkill(
      parseSkillsArgs(["add", "assets", "--scope", "project"]),
      {
        baseDir: root,
        isInteractive: () => true,
        runConnect,
        runCommand: async () => 0,
      },
    );

    expect(result.connected).toBe(true);
    expect(runConnect).toHaveBeenCalledWith([
      "https://assets.agent-native.com",
      "--client",
      "claude-code,codex,cowork,cursor,opencode,github-copilot",
      "--scope",
      "project",
    ]);
  });

  it("routes embedded connect output through a transcript log with spinner feedback", async () => {
    const root = tmpDir();
    const runConnect = vi.fn(async () => {});
    const connectLog: string[] = [];
    const spinner = {
      start: vi.fn(),
      clear: vi.fn(),
    };

    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "assets",
        "--client",
        "claude-code",
        "--scope",
        "project",
      ]),
      {
        baseDir: root,
        isInteractive: () => true,
        connectLog: (message) => connectLog.push(message),
        createConnectSpinner: () => spinner,
        runConnect,
        runCommand: async () => 0,
      },
    );

    expect(result.connected).toBe(true);
    expect(spinner.start).toHaveBeenCalledWith("Authenticating Assets…");
    expect(spinner.clear).toHaveBeenCalledTimes(1);
    expect(connectLog).toEqual(["Authenticating Assets…"]);
    expect(runConnect).toHaveBeenCalledWith([
      "https://assets.agent-native.com",
      "--client",
      "claude-code",
      "--scope",
      "project",
    ]);
  });

  it("says the browser sign-in is optional before it starts", async () => {
    const root = tmpDir();
    const connectLog: string[] = [];

    await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "assets",
        "--client",
        "claude-code,codex,cowork",
        "--scope",
        "project",
      ]),
      {
        baseDir: root,
        isInteractive: () => true,
        connectLog: (message) => connectLog.push(message),
        runConnect: async () => {},
        runCommand: async () => 0,
      },
    );

    expect(connectLog[0]).toBe(
      "Codex and Claude Cowork need a one-time sign-in in your browser. " +
        "It's optional: Assets is already installed, so you can press " +
        "Ctrl+C to skip it and finish later with: npx @agent-native/core@latest " +
        "connect https://assets.agent-native.com --client claude-code,codex,cowork " +
        "--scope project",
    );
  });

  it("skips one sign-in on Ctrl+C and still installs the other selected skills", async () => {
    const root = tmpDir();
    const connectLog: string[] = [];
    let skipSignIn: (() => void) | undefined;
    const stopListening = vi.fn();
    const exitCodeBefore = process.exitCode;
    const runConnect = vi.fn(async () => {
      if (runConnect.mock.calls.length === 1) {
        skipSignIn?.();
        // runConnect marks the aborted sign-in as failed.
        process.exitCode = 1;
      }
    });
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    try {
      await runSkills(["add", "--client", "codex", "--scope", "project"], {
        baseDir: root,
        isInteractive: () => true,
        promptSkills: async () => ["assets", "content"],
        promptGithubAction: async () => false,
        connectLog: (message) => connectLog.push(message),
        listenForSignInSkip: (skip) => {
          skipSignIn = skip;
          return stopListening;
        },
        runConnect,
        runCommand: async () => 0,
      });

      expect(connectLog).toContain(
        "Sign-in skipped. Assets is installed; to finish the sign-in later, " +
          "run: npx @agent-native/core@latest connect " +
          "https://assets.agent-native.com --client codex --scope project",
      );
      expect(runConnect).toHaveBeenCalledTimes(2);
      expect(runConnect.mock.calls[1]?.[0]?.[0]).toContain("content");
      expect(
        fs.existsSync(
          path.join(root, ".agents", "skills", "content", "SKILL.md"),
        ),
      ).toBe(true);
      expect(stopListening).toHaveBeenCalledTimes(2);
      expect(process.exitCode).toBe(exitCodeBefore);
    } finally {
      process.exitCode = exitCodeBefore;
    }
  });

  it("keeps a finished sign-in when Ctrl+C only cuts short an optional step", async () => {
    const root = tmpDir();
    const connectLog: string[] = [];
    let skipSignIn: (() => void) | undefined;

    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "assets",
        "--client",
        "codex",
        "--scope",
        "project",
      ]),
      {
        baseDir: root,
        isInteractive: () => true,
        connectLog: (message) => connectLog.push(message),
        listenForSignInSkip: (skip) => {
          skipSignIn = skip;
          return () => {};
        },
        // The sign-in finishes, then Ctrl+C lands during an optional step
        // that runConnect treats as best-effort.
        runConnect: async () => {
          skipSignIn?.();
        },
        runCommand: async () => 0,
      },
    );

    expect(result.connected).toBe(true);
    expect(connectLog.some((line) => line.startsWith("Sign-in skipped"))).toBe(
      false,
    );
  });

  it("clears the waiting line when Ctrl+C lands after the sign-in finished", async () => {
    const root = tmpDir();
    let skipSignIn: (() => void) | undefined;
    const isTTY = Object.getOwnPropertyDescriptor(process.stdout, "isTTY");
    Object.defineProperty(process.stdout, "isTTY", {
      value: true,
      configurable: true,
    });
    const write = vi
      .spyOn(process.stdout, "write")
      .mockImplementation(() => true);

    try {
      const result = await addAgentNativeSkill(
        parseSkillsArgs([
          "add",
          "assets",
          "--client",
          "codex",
          "--scope",
          "project",
        ]),
        {
          baseDir: root,
          isInteractive: () => true,
          connectLog: () => {},
          listenForSignInSkip: (skip) => {
            skipSignIn = skip;
            return () => {};
          },
          runConnect: async () => {
            skipSignIn?.();
          },
          runCommand: async () => 0,
        },
      );

      expect(result.connected).toBe(true);
      expect(write).toHaveBeenCalledWith("\r\x1b[K");
    } finally {
      if (isTTY) Object.defineProperty(process.stdout, "isTTY", isTTY);
      else delete (process.stdout as { isTTY?: boolean }).isTTY;
    }
  });

  it("reports a sign-in that fails without throwing as not connected", async () => {
    const root = tmpDir();
    const connectLog: string[] = [];
    const exitCodeBefore = process.exitCode;

    try {
      const result = await addAgentNativeSkill(
        parseSkillsArgs([
          "add",
          "assets",
          "--client",
          "codex",
          "--scope",
          "project",
        ]),
        {
          baseDir: root,
          isInteractive: () => true,
          connectLog: (message) => connectLog.push(message),
          listenForSignInSkip: () => () => {},
          // runConnect reports a failed sign-in through the exit code and
          // returns normally.
          runConnect: async () => {
            process.exitCode = 1;
          },
          runCommand: async () => 0,
        },
      );

      const connectCommand =
        "npx @agent-native/core@latest connect " +
        "https://assets.agent-native.com --client codex --scope project";
      expect(result.connected).toBe(false);
      expect(result.connectCommand).toBe(connectCommand);
      expect(connectLog).toContain(
        "Could not finish authentication automatically (sign-in failed). " +
          `Run it later with: ${connectCommand}`,
      );
      expect(process.exitCode).toBe(1);
    } finally {
      process.exitCode = exitCodeBefore;
    }
  });

  it("stops polling for the browser sign-in once Ctrl+C skips it", async () => {
    const root = tmpDir();
    const connectLog: string[] = [];
    let skipSignIn: (() => void) | undefined;
    const exitCodeBefore = process.exitCode;
    let polls = 0;
    const json = (body: unknown) =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    vi.stubEnv("AGENT_NATIVE_NO_OPEN", "1");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) => {
        const url = String(input instanceof Request ? input.url : input);
        if (url.endsWith("/connect/device/start")) {
          return json({
            device_code: "device-code",
            user_code: "ABCD-EFGH",
            verification_uri: "https://assets.agent-native.com/connect",
            verification_uri_complete:
              "https://assets.agent-native.com/connect?code=ABCD-EFGH",
            interval: 1,
            expires_in: 600,
          });
        }
        if (url.endsWith("/connect/device/poll")) {
          polls += 1;
          skipSignIn?.();
          return json({ status: "pending" });
        }
        return new Response("not found", { status: 404 });
      }),
    );
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    try {
      const result = await addAgentNativeSkill(
        parseSkillsArgs([
          "add",
          "assets",
          "--client",
          "codex",
          "--scope",
          "project",
        ]),
        {
          baseDir: root,
          isInteractive: () => true,
          connectLog: (message) => connectLog.push(message),
          listenForSignInSkip: (skip) => {
            skipSignIn = skip;
            return () => {};
          },
          runCommand: async () => 0,
        },
      );

      expect(polls).toBe(1);
      expect(result.connected).toBe(false);
      expect(connectLog.at(-1)).toMatch(
        /^Sign-in skipped\. Assets is installed/,
      );
      expect(process.exitCode).toBe(exitCodeBefore);
    } finally {
      process.exitCode = exitCodeBefore;
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });

  it("accepts image-generation aliases for the built-in Assets skill", async () => {
    const root = tmpDir();

    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "agent-native-images",
        "--client",
        "codex",
        "--scope",
        "project",
      ]),
      { baseDir: root, runCommand: async () => 0 },
    );

    expect(result.id).toBe("assets");
    expect(result.skillNames).toEqual(["assets"]);
    const skillDir = path.join(root, ".agents", "skills", "assets");
    expect(result.written).toContain(skillDir);
    expect(fs.existsSync(path.join(skillDir, "SKILL.md"))).toBe(true);
  });

  it("installs Content local-files instructions and repo manifest", async () => {
    const root = tmpDir();

    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "content",
        "--mode",
        "local-files",
        "--client",
        "codex",
        "--scope",
        "project",
      ]),
      { baseDir: root, runCommand: async () => 0 },
    );

    const skillDir = path.join(root, ".agents", "skills", "content");
    const manifestPath = path.join(root, "agent-native.json");
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));

    expect(result.id).toBe("content");
    expect(result.skillNames).toEqual(["content"]);
    expect(result.planMode).toBe("local-files");
    expect(result.mcpUrl).toBe("");
    expect(result.mcpClients).toEqual([]);
    expect(result.localManifestPath).toBe(manifestPath);
    expect(result.commands).toContain(`write ${manifestPath}`);
    expect(fs.readFileSync(path.join(skillDir, "SKILL.md"), "utf-8")).toContain(
      "Default storage for this installation is Content's SQL database.",
    );
    expect(manifest).toMatchObject({
      version: 1,
      apps: {
        content: {
          components: "components",
          extensions: "extensions",
        },
      },
    });
    expect(manifest.apps.content.roots.map((root: any) => root.path)).toEqual([
      "docs",
      "blog",
      "content",
      "resources",
    ]);
    for (const root of manifest.apps.content.roots) {
      expect(root.source).toMatchObject({
        type: "local-folder",
        truthPolicy: "source_primary",
      });
      expect(root.source.connectionId).toMatch(/^local-folder:/);
    }
    expect(manifest.apps.content.mode).toBeUndefined();
    expect(manifest.mode).toBeUndefined();
  });

  it("preserves existing Content local-files manifest customizations", async () => {
    const root = tmpDir();
    fs.writeFileSync(
      path.join(root, "agent-native.json"),
      `${JSON.stringify(
        {
          version: 1,
          mode: "workspace",
          apps: {
            plan: {
              mode: "hosted",
            },
            content: {
              roots: [
                {
                  name: "Knowledge",
                  path: "knowledge",
                  kind: "docs",
                  extensions: [".mdx"],
                },
              ],
              components: ["blocks"],
            },
          },
        },
        null,
        2,
      )}\n`,
      "utf-8",
    );

    await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "content",
        "--mode",
        "local-files",
        "--client",
        "codex",
        "--scope",
        "project",
      ]),
      { baseDir: root, runCommand: async () => 0 },
    );

    const manifest = JSON.parse(
      fs.readFileSync(path.join(root, "agent-native.json"), "utf-8"),
    );
    expect(manifest.apps.content.roots).toEqual([
      expect.objectContaining({
        name: "Knowledge",
        path: "knowledge",
        kind: "docs",
        extensions: [".mdx"],
        source: expect.objectContaining({
          type: "local-folder",
          truthPolicy: "source_primary",
        }),
      }),
    ]);
    expect(manifest.apps.content.roots[0].source.connectionId).toMatch(
      /^local-folder:/,
    );
    expect(manifest.apps.content.components).toEqual(["blocks"]);
    expect(manifest.apps.content.extensions).toBe("extensions");
    expect(manifest.mode).toBe("workspace");
    expect(manifest.apps.plan).toEqual({ mode: "hosted" });
  });

  it("accepts Content app-skill directories with local-files mode", async () => {
    const root = tmpDir();
    const appDir = writeContentAppSkillFixture(tmpDir());
    const commands: { cmd: string; args: string[] }[] = [];

    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        appDir,
        "--mode",
        "local-files",
        "--client",
        "codex",
        "--scope",
        "project",
      ]),
      {
        baseDir: root,
        runCommand: async (cmd, args) => {
          commands.push({ cmd, args });
          return 0;
        },
      },
    );

    const manifestPath = path.join(root, "agent-native.json");
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));

    expect(result.id).toBe("content");
    expect(result.planMode).toBe("local-files");
    expect(result.mcpUrl).toBe("");
    expect(result.mcpClients).toEqual([]);
    expect(result.localManifestPath).toBe(manifestPath);
    expect(commands).toHaveLength(1);
    expect(commands[0].args).toEqual(
      expect.arrayContaining(["--mode", "local-files"]),
    );
    expect(manifest.mode).toBeUndefined();
    expect(manifest.apps.content.mode).toBeUndefined();
    expect(manifest.apps.content.roots[0].source.type).toBe("local-folder");
  });

  it("accepts Content app-skill manifests with local-files mode", async () => {
    const root = tmpDir();
    const appDir = writeContentAppSkillFixture(tmpDir());
    const appManifest = path.join(appDir, "agent-native.app-skill.json");

    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        appManifest,
        "--mode",
        "local-files",
        "--client",
        "codex",
        "--scope",
        "project",
      ]),
      { baseDir: root, runCommand: async () => 0 },
    );

    const manifest = JSON.parse(
      fs.readFileSync(path.join(root, "agent-native.json"), "utf-8"),
    );

    expect(result.id).toBe("content");
    expect(result.planMode).toBe("local-files");
    expect(result.mcpUrl).toBe("");
    expect(result.mcpClients).toEqual([]);
    expect(manifest.mode).toBeUndefined();
    expect(manifest.apps.content.mode).toBeUndefined();
    expect(manifest.apps.content.roots[0].source.type).toBe("local-folder");
  });

  it("accepts design-exploration aliases for the built-in Design skill", async () => {
    const root = tmpDir();

    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "agent-native-design-exploration",
        "--client",
        "codex",
        "--scope",
        "project",
      ]),
      { baseDir: root, runCommand: async () => 0 },
    );

    expect(result.id).toBe("design");
    expect(result.skillNames).toEqual(["design-exploration"]);
    const skillDir = path.join(root, ".agents", "skills", "design-exploration");
    const guide = fs.readFileSync(path.join(skillDir, "SKILL.md"), "utf8");
    for (const name of [
      "start-design-task",
      "get-design-style",
      "take-design-screenshot",
      "targetNodeIds",
    ]) {
      expect(guide).toContain(name);
    }
    expect(result.written).toContain(skillDir);
    expect(fs.existsSync(path.join(skillDir, "SKILL.md"))).toBe(true);
    expect(result.mcpUrl).toBe("https://design.agent-native.com/mcp");
  });

  it("accepts visual-edit as a Design skill alias", async () => {
    const root = tmpDir();

    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "visual-edit",
        "--client",
        "codex",
        "--scope",
        "project",
      ]),
      { baseDir: root, runCommand: async () => 0 },
    );

    expect(result.id).toBe("design");
    expect(result.skillNames).toEqual(["visual-edit"]);
    const skillDir = path.join(root, ".agents", "skills", "visual-edit");
    expect(result.written).toContain(skillDir);
    expect(fs.existsSync(path.join(skillDir, "SKILL.md"))).toBe(true);
    expect(fs.readFileSync(path.join(skillDir, "SKILL.md"), "utf8")).toContain(
      "npx @agent-native/core@latest design connect",
    );
    expect(result.mcpUrl).toBe("https://design.agent-native.com/mcp");
  });

  it("installs only the remix skill from Design", async () => {
    const root = tmpDir();

    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "remix",
        "--client",
        "codex",
        "--scope",
        "project",
      ]),
      { baseDir: root, runCommand: async () => 0 },
    );

    expect(result.id).toBe("design");
    expect(result.skillNames).toEqual(["remix"]);
    const skillDir = path.join(root, ".agents", "skills", "remix");
    expect(result.written).toContain(skillDir);
    expect(fs.readFileSync(path.join(skillDir, "SKILL.md"), "utf8")).toContain(
      "name: remix",
    );
    expect(result.mcpUrl).toBe("https://design.agent-native.com/mcp");
  });

  it("does not replace a symlinked project skill folder", async () => {
    const root = tmpDir();
    const sourceDir = path.join(root, "skills", "visual-edit");
    const skillDir = path.join(root, ".agents", "skills", "visual-edit");
    fs.mkdirSync(sourceDir, { recursive: true });
    fs.writeFileSync(
      path.join(sourceDir, "SKILL.md"),
      "local visual-edit source\n",
      "utf8",
    );
    fs.mkdirSync(path.dirname(skillDir), { recursive: true });
    fs.symlinkSync(path.relative(path.dirname(skillDir), sourceDir), skillDir);

    await expect(
      addAgentNativeSkill(
        parseSkillsArgs([
          "add",
          "visual-edit",
          "--client",
          "codex",
          "--scope",
          "project",
        ]),
        { baseDir: root, runCommand: async () => 0 },
      ),
    ).rejects.toThrow(
      "Refusing to replace symlinked Agent-Native skill folder",
    );

    expect(fs.lstatSync(skillDir).isSymbolicLink()).toBe(true);
    expect(fs.readFileSync(path.join(skillDir, "SKILL.md"), "utf8")).toBe(
      "local visual-edit source\n",
    );
  });

  it("accepts shorthand aliases for the built-in Plans skill", async () => {
    const root = tmpDir();
    const codexHome = path.join(root, "codex-home");
    fs.mkdirSync(codexHome, { recursive: true });
    const previousCodexHome = process.env.CODEX_HOME;

    process.env.CODEX_HOME = codexHome;
    try {
      const result = await addAgentNativeSkill(
        parseSkillsArgs([
          "add",
          "plannotate",
          "--client",
          "codex",
          "--scope",
          "project",
        ]),
        { baseDir: root, runCommand: async () => 0 },
      );

      const planSkillDir = path.join(root, ".agents", "skills", "visual-plan");
      const materializedVisualPlan = fs.readFileSync(
        path.join(planSkillDir, "SKILL.md"),
        "utf-8",
      );
      const materializedMetadata = fs.readFileSync(
        path.join(planSkillDir, "agent-native-skill.json"),
        "utf-8",
      );

      expect(result.id).toBe("visual-plans");
      expect(result.skillNames).toEqual(PLANS_SKILL_NAMES);
      expect(result.written).toEqual(
        expect.arrayContaining([
          planSkillDir,
          path.join(root, ".agents", "skills", "visual-recap"),
        ]),
      );
      expect(result.mcpUrl).toBe("https://plan.agent-native.com/mcp");
      expect(fs.existsSync(path.join(codexHome, "config.toml"))).toBe(false);
      expect(result.commands).toContain(
        "npx @agent-native/core@latest connect https://plan.agent-native.com --client codex --scope project",
      );
      expect(materializedVisualPlan).toContain("pass it as `planText`");
      expect(materializedVisualPlan).toContain("contentPatches");
      expect(materializedVisualPlan).not.toContain("data-plan-tabs");
      expect(JSON.parse(materializedMetadata)).toMatchObject({
        source: "agent-native",
        appSkillId: "visual-plans",
        skillName: "visual-plan",
      });
    } finally {
      if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = previousCodexHome;
    }
  });

  it("reports and refreshes stale project skill folders", async () => {
    const root = tmpDir();
    const skillDir = path.join(root, ".agents", "skills", "visual-recap");
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, "SKILL.md"),
      "---\nname: visual-recap\n---\n\nstale body\n",
      "utf-8",
    );
    const stdout: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      stdout.push(String(chunk));
      return true;
    });

    await runSkills(
      ["status", "visual-recap", "--scope", "project", "--json"],
      { baseDir: root },
    );
    const status = JSON.parse(stdout.splice(0).join(""));
    expect(status.found).toBe(1);
    expect(status.stale).toBe(1);
    expect(status.skills[0]).toMatchObject({
      skillName: "visual-recap",
      status: "stale",
      managed: false,
    });

    await runSkills(
      ["update", "visual-recap", "--scope", "project", "--json"],
      { baseDir: root },
    );
    const updated = JSON.parse(stdout.splice(0).join(""));
    expect(updated.updated).toBe(1);
    expect(updated.skills[0]).toMatchObject({
      skillName: "visual-recap",
      status: "current",
      managed: true,
    });
    expect(fs.readFileSync(path.join(skillDir, "SKILL.md"), "utf-8")).toContain(
      "create-visual-recap",
    );
    expect(fs.readFileSync(path.join(skillDir, "SKILL.md"), "utf-8")).toBe(
      VISUAL_RECAP_SKILL_MD,
    );
    expect(
      fs.readFileSync(
        path.join(skillDir, "references", "connection.md"),
        "utf-8",
      ),
    ).toBe(CONNECTION_REFERENCE_MD);
    expect(
      fs.readFileSync(
        path.join(skillDir, "references", "wireframe.md"),
        "utf-8",
      ),
    ).toContain("HTML wireframe quality");
    expect(
      JSON.parse(
        fs.readFileSync(
          path.join(skillDir, "agent-native-skill.json"),
          "utf-8",
        ),
      ),
    ).toMatchObject({
      source: "agent-native",
      appSkillId: "visual-plans",
      skillName: "visual-recap",
    });

    fs.rmSync(path.join(skillDir, "agent-native-skill.json"));
    await runSkills(
      ["update", "visual-recap", "--scope", "project", "--json"],
      { baseDir: root },
    );
    const repaired = JSON.parse(stdout.splice(0).join(""));
    expect(repaired.updated).toBe(1);
    expect(repaired.skills[0]).toMatchObject({
      skillName: "visual-recap",
      status: "current",
      managed: true,
    });
  });

  it("keeps exported Plans skill copies aligned with template skills", () => {
    const root = workspaceRoot();
    const pairs = [
      ["visual-plan", "visual-plans"],
      ["visual-recap", "visual-recap"],
      ["visualize-repo", "visualize-repo"],
    ];

    for (const [templateName, exportedName] of pairs) {
      const templateSkill = fs.readFileSync(
        path.join(
          root,
          "templates",
          "plan",
          ".agents",
          "skills",
          templateName,
          "SKILL.md",
        ),
        "utf-8",
      );
      const exportedSkill = fs.readFileSync(
        path.join(root, "skills", exportedName, "SKILL.md"),
        "utf-8",
      );
      expect(exportedSkill).toBe(templateSkill);
    }
  });

  it("installs project-scoped local Context X-Ray artifacts without global agent instructions", async () => {
    const root = tmpDir();
    const home = path.join(root, "home");
    const codexHome = path.join(root, "codex-home");
    fs.mkdirSync(home, { recursive: true });
    fs.mkdirSync(codexHome, { recursive: true });
    const previousHome = process.env.HOME;
    const previousCodexHome = process.env.CODEX_HOME;
    process.env.HOME = home;
    process.env.CODEX_HOME = codexHome;

    try {
      const result = await addAgentNativeSkill(
        parseSkillsArgs([
          "add",
          "context-xray",
          "--client",
          "all",
          "--scope",
          "project",
          "--yes",
        ]),
        { baseDir: root },
      );

      expect(result).toMatchObject({
        id: "context-xray",
        local: true,
        mcpUrl: "",
        mcpClients: [],
        skillNames: ["context-xray"],
      });
      expect(
        fs.existsSync(
          path.join(home, ".agent-native", "context-xray", "context-xray"),
        ),
      ).toBe(true);
      expect(
        fs.readFileSync(
          path.join(root, ".agents", "skills", "context-xray", "SKILL.md"),
          "utf-8",
        ),
      ).toContain("name: context-xray");
      expect(
        fs.readFileSync(
          path.join(root, ".agents", "commands", "context-xray.md"),
          "utf-8",
        ),
      ).toContain("Context X-Ray");
      expect(
        fs.existsSync(
          path.join(codexHome, "skills", "context-xray", "SKILL.md"),
        ),
      ).toBe(false);
      expect(
        fs.existsSync(
          path.join(home, ".claude", "commands", "context-xray.md"),
        ),
      ).toBe(false);
      expect(fs.existsSync(path.join(root, ".mcp.json"))).toBe(false);
      expect(fs.existsSync(path.join(codexHome, "config.toml"))).toBe(false);
    } finally {
      if (previousHome === undefined) delete process.env.HOME;
      else process.env.HOME = previousHome;
      if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = previousCodexHome;
    }
  });

  it("keeps user-scoped local Context X-Ray instructions global", async () => {
    const root = tmpDir();
    const home = path.join(root, "home");
    const codexHome = path.join(root, "codex-home");
    fs.mkdirSync(home, { recursive: true });
    fs.mkdirSync(codexHome, { recursive: true });
    const previousHome = process.env.HOME;
    const previousCodexHome = process.env.CODEX_HOME;
    process.env.HOME = home;
    process.env.CODEX_HOME = codexHome;

    try {
      await addAgentNativeSkill(
        parseSkillsArgs([
          "add",
          "context-xray",
          "--client",
          "all",
          "--scope",
          "user",
          "--yes",
        ]),
        { baseDir: root },
      );

      expect(
        fs.readFileSync(
          path.join(codexHome, "skills", "context-xray", "SKILL.md"),
          "utf-8",
        ),
      ).toContain("name: context-xray");
      expect(
        fs.readFileSync(
          path.join(home, ".claude", "commands", "context-xray.md"),
          "utf-8",
        ),
      ).toContain("~/.agent-native/context-xray/context-xray --open");
      expect(
        fs.existsSync(
          path.join(root, ".agents", "skills", "context-xray", "SKILL.md"),
        ),
      ).toBe(false);
      expect(
        fs.existsSync(
          path.join(root, ".agents", "commands", "context-xray.md"),
        ),
      ).toBe(false);
    } finally {
      if (previousHome === undefined) delete process.env.HOME;
      else process.env.HOME = previousHome;
      if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = previousCodexHome;
    }
  });

  it("filters generated Context X-Ray Codex analysis to the requested project", async () => {
    const root = tmpDir();
    const home = path.join(root, "home");
    const codexHome = path.join(root, "codex-home");
    const project = path.join(root, "project");
    const otherProject = path.join(root, "other-project");
    fs.mkdirSync(project, { recursive: true });
    fs.mkdirSync(otherProject, { recursive: true });
    fs.mkdirSync(path.join(codexHome, "sessions", "2026", "06", "02"), {
      recursive: true,
    });
    const previousHome = process.env.HOME;
    const previousCodexHome = process.env.CODEX_HOME;
    process.env.HOME = home;
    process.env.CODEX_HOME = codexHome;

    try {
      const result = await addAgentNativeSkill(
        parseSkillsArgs([
          "add",
          "context-xray",
          "--client",
          "codex",
          "--scope",
          "user",
          "--yes",
        ]),
        { baseDir: root },
      );
      const sessionsDir = path.join(codexHome, "sessions", "2026", "06", "02");
      const projectSessionFile = path.join(sessionsDir, "project.jsonl");
      fs.writeFileSync(
        projectSessionFile,
        `${JSON.stringify({
          type: "session_meta",
          payload: {
            id: "11111111-1111-4111-8111-111111111111",
            cwd: project,
            timestamp: "2026-06-02T12:00:00.000Z",
          },
        })}\n${JSON.stringify({
          type: "response_item",
          payload: { role: "assistant", content: "project session" },
          timestamp: "2026-06-02T12:01:00.000Z",
        })}\n`,
      );
      const baseTime = Date.now() / 1000;
      fs.utimesSync(projectSessionFile, baseTime - 1000, baseTime - 1000);
      for (let i = 0; i < 90; i += 1) {
        const otherSessionFile = path.join(sessionsDir, `other-${i}.jsonl`);
        fs.writeFileSync(
          otherSessionFile,
          `${JSON.stringify({
            type: "session_meta",
            payload: {
              id: `22222222-2222-4222-8222-${String(i).padStart(12, "0")}`,
              cwd: otherProject,
              timestamp: "2026-06-02T13:00:00.000Z",
            },
          })}\n${JSON.stringify({
            type: "response_item",
            payload: { role: "assistant", content: `other session ${i}` },
            timestamp: "2026-06-02T13:01:00.000Z",
          })}\n`,
        );
        fs.utimesSync(otherSessionFile, baseTime + i, baseTime + i);
      }
      const outFile = path.join(root, "context-xray.json");
      const run = spawnSync(
        process.execPath,
        [
          result.scriptPath!,
          "--source",
          "codex",
          "--project",
          project,
          "--format",
          "json",
          "--out",
          outFile,
          "--since",
          "30d",
        ],
        {
          env: {
            ...process.env,
            HOME: home,
            CODEX_HOME: codexHome,
            CLAUDE_CODE_SESSION_ID: "",
          },
          encoding: "utf-8",
        },
      );

      expect(run.status).toBe(0);
      const report = JSON.parse(fs.readFileSync(outFile, "utf-8"));
      expect(report.sessions).toHaveLength(1);
      expect(report.sessions[0].cwd).toBe(project);
    } finally {
      if (previousHome === undefined) delete process.env.HOME;
      else process.env.HOME = previousHome;
      if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = previousCodexHome;
    }
  });

  it("dry-runs the Context X-Ray one-command install", async () => {
    const root = tmpDir();

    const result = await addAgentNativeSkill(
      parseSkillsArgs(["add", "xray", "--client", "codex", "--dry-run"]),
      { baseDir: root },
    );

    expect(result).toMatchObject({
      id: "context-xray",
      local: true,
      commands: [
        "npx @agent-native/core@latest skills add xray --client codex --scope user --yes",
      ],
    });
    expect(fs.existsSync(path.join(root, ".agents"))).toBe(false);
  });

  it("installs built-in Assets instructions and MCP config", async () => {
    const root = tmpDir();
    const commands: { cmd: string; args: string[] }[] = [];

    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "assets",
        "--client",
        "claude-code",
        "--scope",
        "project",
      ]),
      {
        baseDir: root,
        runCommand: async (cmd, args) => {
          commands.push({ cmd, args });
          return 0;
        },
      },
    );

    expect(result.skillNames).toEqual(["assets"]);
    expect(commands).toHaveLength(0);
    const skillDir = path.join(root, ".claude", "skills", "assets");
    expect(result.written).toContain(skillDir);
    expect(fs.existsSync(path.join(skillDir, "SKILL.md"))).toBe(true);
    expect(
      JSON.parse(fs.readFileSync(path.join(root, ".mcp.json"), "utf-8"))
        .mcpServers["agent-native-assets"].url,
    ).toBe("https://assets.agent-native.com/mcp");
  });

  it("installs /an with the Dispatch MCP connector and slash command", async () => {
    const root = tmpDir();

    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "an",
        "--client",
        "claude-code",
        "--scope",
        "project",
        "--no-connect",
      ]),
      { baseDir: root },
    );

    expect(result).toMatchObject({
      id: "agent-native",
      displayName: "Agent-Native",
      skillNames: ["an"],
      mcpUrl: "https://dispatch.agent-native.com/mcp",
      mcpClients: ["claude-code"],
    });
    expect(
      fs.readFileSync(
        path.join(root, ".claude", "skills", "an", "SKILL.md"),
        "utf8",
      ),
    ).toContain("`/an slides`");
    for (const command of ["an", "agent-native"]) {
      const file = path.join(root, ".claude", "commands", `${command}.md`);
      expect(result.written).toContain(file);
      expect(fs.readFileSync(file, "utf8")).toContain("Use the an skill");
    }
    expect(
      JSON.parse(fs.readFileSync(path.join(root, ".mcp.json"), "utf8"))
        .mcpServers["agent-native-dispatch"].url,
    ).toBe("https://dispatch.agent-native.com/mcp");
  });

  it("installs visual-plan into Claude Code user skills idempotently", async () => {
    const root = tmpDir();
    const home = path.join(root, "home");
    const skillDir = path.join(home, ".claude", "skills", "visual-plan");
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(path.join(skillDir, "old.txt"), "stale copy\n");
    fs.writeFileSync(path.join(skillDir, "SKILL.md"), "old visual plan\n");
    const previousHome = process.env.HOME;
    process.env.HOME = home;

    try {
      const result = await addAgentNativeSkill(
        parseSkillsArgs([
          "add",
          "visual-plan",
          "--client",
          "claude-code",
          "--scope",
          "user",
          "--no-connect",
        ]),
        { baseDir: root, runCommand: async () => 0 },
      );

      expect(result.skillNames).toEqual(["visual-plan"]);
      expect(result.planMode).toBe("hosted");
      expect(result.mcpUrl).toBe("https://plan.agent-native.com/mcp");
      expect(result.written).toContain(skillDir);
      expect(fs.existsSync(path.join(skillDir, "old.txt"))).toBe(false);
      expect(
        fs.readFileSync(path.join(skillDir, "SKILL.md"), "utf-8"),
      ).toContain("# Agent-Native Plans");
      const metadata = JSON.parse(
        fs.readFileSync(
          path.join(skillDir, AGENT_NATIVE_SKILL_METADATA_FILE),
          "utf-8",
        ),
      );
      expect(metadata).toMatchObject({
        source: "agent-native",
        appSkillId: "visual-plans",
        skillName: "visual-plan",
        mcpUrl: "https://plan.agent-native.com/mcp",
        planMode: "hosted",
        installCommand: "npx @agent-native/core@latest skills add visual-plan",
        updateCommand:
          "npx @agent-native/core@latest skills update visual-plan",
      });
      expect(
        fs.existsSync(path.join(home, ".claude", "commands", "visual-plan.md")),
      ).toBe(true);
    } finally {
      if (previousHome === undefined) delete process.env.HOME;
      else process.env.HOME = previousHome;
    }
  });

  it("fails loudly when the target skill folder cannot be written", async () => {
    const root = tmpDir();
    const home = path.join(root, "home");
    fs.mkdirSync(home, { recursive: true });
    fs.writeFileSync(path.join(home, ".claude"), "not a directory\n");
    const previousHome = process.env.HOME;
    process.env.HOME = home;

    try {
      await expect(
        addAgentNativeSkill(
          parseSkillsArgs([
            "add",
            "visual-plan",
            "--client",
            "claude-code",
            "--scope",
            "user",
            "--no-mcp",
          ]),
          { baseDir: root, runCommand: async () => 0 },
        ),
      ).rejects.toThrow(/Cannot write Agent-Native skill folder .*visual-plan/);
    } finally {
      if (previousHome === undefined) delete process.env.HOME;
      else process.env.HOME = previousHome;
    }
  });

  it("delegates plain GitHub skill repos to @agent-native/skills", async () => {
    const root = tmpDir();
    const commands: { cmd: string; args: string[]; stdio?: string }[] = [];

    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "BuilderIO/skills",
        "--skill",
        "quick-recap",
        "--client",
        "codex",
        "--scope",
        "project",
        "--cwd",
        root,
        "--update-instructions",
        "--with-github-action",
        "--no-connect",
        "--yes",
      ]),
      {
        baseDir: root,
        runCommand: async (cmd, args, options) => {
          commands.push({ cmd, args, stdio: options?.stdio });
          return 0;
        },
      },
    );

    expect(result.id).toBe("BuilderIO/skills");
    expect(result.mcpUrl).toBe("");
    expect(result.local).toBe(true);
    expect(commands).toHaveLength(1);
    expect(commands[0]).toMatchObject({ cmd: "npx", stdio: "silent" });
    expect(commands[0].args).toEqual(
      expect.arrayContaining([
        "@agent-native/skills@latest",
        "add",
        "--copy",
        "BuilderIO/skills",
        "--skill",
        "quick-recap",
        "--client",
        "codex",
        "--scope",
        "project",
        "--update-instructions",
        "--with-github-action",
        "--no-connect",
        "--yes",
      ]),
    );
  });

  it("prompts for target clients in interactive installs when --client is omitted", async () => {
    const root = tmpDir();
    const home = path.join(root, "home");
    const codexHome = path.join(root, "codex-home");
    fs.mkdirSync(home, { recursive: true });
    fs.mkdirSync(codexHome, { recursive: true });
    const previousHome = process.env.HOME;
    const previousCodexHome = process.env.CODEX_HOME;
    process.env.HOME = home;
    process.env.CODEX_HOME = codexHome;
    const stdout: string[] = [];
    const commands: { cmd: string; args: string[]; stdio?: string }[] = [];
    const promptClients = vi.fn(async () => [
      "codex" as const,
      "claude-code" as const,
    ]);
    const runConnect = vi.fn(async () => {});
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      stdout.push(String(chunk));
      return true;
    });

    try {
      await runSkills(["add", "assets"], {
        baseDir: root,
        isInteractive: () => true,
        promptClients,
        promptScope: async () => "user",
        detectInstalledClients: () => ["claude-code", "codex"],
        runConnect,
        runCommand: async (cmd, args, options) => {
          commands.push({ cmd, args, stdio: options?.stdio });
          return 0;
        },
      });

      expect(promptClients).toHaveBeenCalledTimes(1);
      expect(promptClients.mock.calls[0]?.[0].initialClients).toEqual([
        "claude-code",
        "codex",
      ]);
      expect(
        promptClients.mock.calls[0]?.[0].options.map((o) => o.value),
      ).toEqual([
        "claude-code",
        "codex",
        "cowork",
        "cursor",
        "opencode",
        "github-copilot",
      ]);
      expect(promptClients.mock.calls[0]?.[0].installsMcp).toBe(true);
      expect(
        fs.existsSync(path.join(codexHome, "skills", "assets", "SKILL.md")),
      ).toBe(true);
      expect(
        fs.existsSync(
          path.join(home, ".claude", "skills", "assets", "SKILL.md"),
        ),
      ).toBe(true);
      expect(fs.existsSync(path.join(codexHome, "config.toml"))).toBe(false);
      expect(
        JSON.parse(fs.readFileSync(path.join(home, ".claude.json"), "utf-8"))
          .mcpServers["agent-native-assets"].url,
      ).toBe("https://assets.agent-native.com/mcp");
      expect(runConnect).toHaveBeenCalledTimes(1);
      expect(runConnect.mock.calls[0][0]).toEqual(
        expect.arrayContaining([
          "https://assets.agent-native.com",
          "--client",
          "codex,claude-code",
        ]),
      );
      expect(stdout.join("")).toContain("MCP config");
      expect(stdout.join("")).toContain("Codex, Claude Code");
      expect(stdout.join("")).toContain("Authentication");
      expect(stdout.join("")).toContain("completed");
      expect(stdout.join("")).toContain("Add another client later");
      expect(stdout.join("")).toContain("All set!");
    } finally {
      if (previousHome === undefined) delete process.env.HOME;
      else process.env.HOME = previousHome;
      if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = previousCodexHome;
    }
  });

  it("skips the client prompt when --client is explicit", async () => {
    const root = tmpDir();
    const promptClients = vi.fn(async () => ["codex" as const]);
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await runSkills(
      ["add", "assets", "--client", "claude-code", "--scope", "project"],
      {
        baseDir: root,
        isInteractive: () => true,
        promptClients,
        runConnect: async () => {},
        runCommand: async () => 0,
      },
    );

    expect(promptClients).not.toHaveBeenCalled();
  });

  it("offers the PR Visual Recap workflow during interactive Plans installs", async () => {
    const root = tmpDir();
    const stdout: string[] = [];
    const promptGithubAction = vi.fn(async () => true);
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      stdout.push(String(chunk));
      return true;
    });

    await runSkills(
      [
        "add",
        "visual-recap",
        "--client",
        "codex",
        "--scope",
        "project",
        "--no-connect",
      ],
      {
        baseDir: root,
        isInteractive: () => true,
        promptPlanMode: async () => "hosted",
        promptGithubAction,
        runCommand: async () => 0,
      },
    );

    expect(promptGithubAction).toHaveBeenCalledTimes(1);
    expect(promptGithubAction.mock.calls[0]?.[0]).toMatchObject({
      docsUrl: "https://www.agent-native.com/docs/pr-visual-recap",
    });
    const workflow = path.join(
      root,
      ".github",
      "workflows",
      "pr-visual-recap.yml",
    );
    expect(fs.existsSync(workflow)).toBe(true);
    expect(fs.readFileSync(workflow, "utf-8")).toContain("PR Visual Recap");
    expect(stdout.join("")).toContain("PR Visual Recap workflow: wrote");
    expect(stdout.join("")).toContain(
      "npx @agent-native/core@latest recap setup",
    );
  });

  it("prints a later command when the optional recap workflow prompt is declined", async () => {
    const root = tmpDir();
    const stdout: string[] = [];
    const promptGithubAction = vi.fn(async () => false);
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      stdout.push(String(chunk));
      return true;
    });

    await runSkills(
      [
        "add",
        "visual-recap",
        "--client",
        "codex",
        "--scope",
        "project",
        "--no-connect",
      ],
      {
        baseDir: root,
        isInteractive: () => true,
        promptPlanMode: async () => "hosted",
        promptGithubAction,
        runCommand: async () => 0,
      },
    );

    expect(promptGithubAction).toHaveBeenCalledTimes(1);
    expect(fs.existsSync(path.join(root, ".github"))).toBe(false);
    expect(stdout.join("")).toContain(
      "npx @agent-native/core@latest skills add visual-recap --with-github-action",
    );
  });

  it("skips the optional recap workflow prompt when the flag is explicit", async () => {
    const root = tmpDir();
    const promptGithubAction = vi.fn(async () => false);
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await runSkills(
      [
        "add",
        "visual-recap",
        "--client",
        "codex",
        "--scope",
        "project",
        "--no-connect",
        "--with-github-action",
      ],
      {
        baseDir: root,
        isInteractive: () => true,
        promptPlanMode: async () => "hosted",
        promptGithubAction,
        runCommand: async () => 0,
      },
    );

    expect(promptGithubAction).not.toHaveBeenCalled();
    expect(
      fs.existsSync(
        path.join(root, ".github", "workflows", "pr-visual-recap.yml"),
      ),
    ).toBe(true);
  });

  it("prompts for skills when interactive add has no target", async () => {
    const root = tmpDir();
    const home = path.join(root, "home");
    const codexHome = path.join(root, "codex-home");
    fs.mkdirSync(home, { recursive: true });
    fs.mkdirSync(codexHome, { recursive: true });
    const previousHome = process.env.HOME;
    const previousCodexHome = process.env.CODEX_HOME;
    process.env.HOME = home;
    process.env.CODEX_HOME = codexHome;
    const promptSkills = vi.fn(async () => ["assets", "design-exploration"]);
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    try {
      await runSkills(["add"], {
        baseDir: root,
        isInteractive: () => true,
        promptClients: async () => ["codex"],
        promptSkills,
        promptScope: async () => "user",
        runConnect: async () => {},
        runCommand: async () => 0,
      });

      expect(promptSkills).toHaveBeenCalledTimes(1);
      expect(
        fs.existsSync(path.join(codexHome, "skills", "assets", "SKILL.md")),
      ).toBe(true);
      expect(
        fs.existsSync(
          path.join(codexHome, "skills", "design-exploration", "SKILL.md"),
        ),
      ).toBe(true);
    } finally {
      if (previousHome === undefined) delete process.env.HOME;
      else process.env.HOME = previousHome;
      if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = previousCodexHome;
    }
  });

  it("offers all Agent-Native skills while defaulting the Plan skills", async () => {
    const root = tmpDir();
    let context:
      | { initialTargets: string[]; options: { value: string }[] }
      | undefined;
    const promptSkills = vi.fn(async (ctx: typeof context) => {
      context = ctx;
      return ctx!.initialTargets;
    });
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await runSkills(["add", "--client", "codex", "--scope", "project"], {
      baseDir: root,
      isInteractive: () => true,
      promptSkills,
      promptPlanMode: async () => "hosted",
      promptGithubAction: async () => false,
      runConnect: async () => {},
      runCommand: async () => 0,
    });

    expect(promptSkills).toHaveBeenCalledTimes(1);
    expect(context?.options.map((o) => o.value)).toEqual([
      "an",
      "visual-plan",
      "visual-recap",
      "visualize-repo",
      "assets",
      "content",
      "rewind",
      "design-exploration",
      "visual-edit",
      "remix",
      "context-xray",
      "turn-into-app",
    ]);
    expect(context?.initialTargets).toEqual(PLANS_SKILL_NAMES);
    expect(
      fs.existsSync(
        path.join(root, ".agents", "skills", "visual-plan", "SKILL.md"),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(path.join(root, ".agents", "commands", "visual-plan.md")),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(root, ".agents", "skills", "visual-recap", "SKILL.md"),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(path.join(root, ".agents", "commands", "visual-recap.md")),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(root, ".agents", "skills", "visualize-repo", "SKILL.md"),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(root, ".agents", "commands", "visualize-repo.md"),
      ),
    ).toBe(true);
  });

  it("appends public skills only when the shared flow runs in all-catalog mode", async () => {
    const root = tmpDir();
    let coreContext:
      | { initialTargets: string[]; options: { value: string }[] }
      | undefined;
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await runSkills(["add", "--client", "codex", "--scope", "project"], {
      baseDir: root,
      isInteractive: () => true,
      promptSkills: async (ctx: typeof coreContext) => {
        coreContext = ctx;
        return ["visual-plan"];
      },
      promptPlanMode: async () => "local-files",
      promptGithubAction: async () => false,
      runConnect: async () => {},
      runCommand: async () => 0,
    });

    expect(coreContext?.options.map((option) => option.value)).not.toContain(
      "quick-recap",
    );

    let allContext:
      | { initialTargets: string[]; options: { value: string }[] }
      | undefined;
    await runSkills(["add", "--client", "codex", "--scope", "project"], {
      baseDir: root,
      catalogMode: "all",
      publicSkillSource: "BuilderIO/skills",
      publicSkillEntries: [
        {
          name: "quick-recap",
          description: "Use final response status blocks.",
        },
      ],
      isInteractive: () => true,
      promptSkills: async (ctx: typeof allContext) => {
        allContext = ctx;
        return ["quick-recap"];
      },
      promptUpdateInstructions: async () => false,
      runCommand: async () => 0,
    });

    expect(allContext?.options.map((option) => option.value)).toEqual([
      "an",
      "visual-plan",
      "visual-recap",
      "visualize-repo",
      "assets",
      "content",
      "rewind",
      "design-exploration",
      "visual-edit",
      "remix",
      "context-xray",
      "turn-into-app",
      "quick-recap",
    ]);
    expect(allContext?.initialTargets).toEqual(PLANS_SKILL_NAMES);
  });

  it("preselects installer groups and installs only the selected subset", async () => {
    const root = tmpDir();
    const calls: string[] = [];
    const commands: { cmd: string; args: string[] }[] = [];
    const contexts: Array<{
      message?: string;
      initialTargets: string[];
      required?: boolean;
      options: { value: string }[];
    }> = [];
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await runSkills(["add"], {
      baseDir: root,
      catalogMode: "all",
      publicSkillSource: "BuilderIO/skills",
      publicSkillEntries: [
        {
          name: "factory",
          description: "Factory root skill.",
          installerGroup: "factory",
        },
        {
          name: "factory-review-prs",
          description: "Review Factory PRs.",
          installerGroup: "factory",
        },
        {
          name: "factory-ship",
          description: "Ship Factory work.",
          installerGroup: "factory",
        },
        {
          name: "quick-recap",
          description: "Use final response status blocks.",
        },
      ],
      isInteractive: () => true,
      promptSkills: async (promptContext) => {
        contexts.push(promptContext);
        calls.push("skills");
        return contexts.length === 1
          ? ["factory", "factory-ship", "quick-recap"]
          : ["factory-review-prs"];
      },
      promptClients: async () => {
        calls.push("clients");
        return ["codex"];
      },
      promptScope: async () => {
        calls.push("scope");
        return "project";
      },
      promptUpdateInstructions: async () => {
        calls.push("instructions");
        return false;
      },
      runCommand: async (cmd, args) => {
        calls.push("install");
        commands.push({ cmd, args });
        return 0;
      },
    });

    expect(contexts).toHaveLength(2);
    expect(contexts[0]?.initialTargets).toEqual(PLANS_SKILL_NAMES);
    expect(contexts[1]).toMatchObject({
      message:
        "Which Factory skills do you want to install?\n" +
        "  (all selected; deselect any you want to skip)",
      initialTargets: ["factory-review-prs", "factory-ship"],
      required: false,
      options: [{ value: "factory-review-prs" }, { value: "factory-ship" }],
    });
    expect(calls).toEqual([
      "skills",
      "skills",
      "clients",
      "scope",
      "instructions",
      "install",
    ]);
    expect(commands).toHaveLength(1);
    expect(commands[0]?.args).toContain("@agent-native/skills@latest");
    const installedSkillNames = commands[0]!.args.flatMap((arg, index, args) =>
      arg === "--skill" ? [args[index + 1]] : [],
    );
    expect(installedSkillNames).toEqual([
      "factory",
      "quick-recap",
      "factory-review-prs",
    ]);
    expect(installedSkillNames).not.toContain("factory-ship");
  });

  it("asks for plan mode before clients and skips MCP for local-files", async () => {
    const root = tmpDir();
    const calls: string[] = [];
    const runConnect = vi.fn(async () => {});
    const promptClients = vi.fn(
      async (context: {
        installsMcp: boolean;
        options: Array<{ value: string }>;
      }) => {
        calls.push(`clients:${context.installsMcp}`);
        return ["codex" as const];
      },
    );
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await runSkills(["add"], {
      baseDir: root,
      isInteractive: () => true,
      promptSkills: async () => {
        calls.push("skills");
        return PLANS_SKILL_NAMES;
      },
      promptPlanMode: async () => {
        calls.push("plan-mode");
        return "local-files";
      },
      promptClients,
      promptScope: async () => {
        calls.push("scope");
        return "project";
      },
      promptGithubAction: async () => {
        calls.push("github-action");
        return false;
      },
      runConnect,
      runCommand: async () => 0,
    });

    expect(calls).toEqual([
      "skills",
      "plan-mode",
      "clients:false",
      "scope",
      "github-action",
    ]);
    expect(runConnect).not.toHaveBeenCalled();
    expect(
      promptClients.mock.calls[0]?.[0].options.map((o) => o.value),
    ).toEqual(["codex", "claude-code"]);
    expect(fs.existsSync(path.join(root, ".codex", "config.toml"))).toBe(false);
    expect(
      fs.existsSync(
        path.join(root, ".agents", "skills", "visual-plan", "SKILL.md"),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(root, ".agents", "skills", "visual-recap", "SKILL.md"),
      ),
    ).toBe(true);
  });

  it("runs public skills through the same prompt flow before delegating the copy", async () => {
    const root = tmpDir();
    const calls: string[] = [];
    const commands: {
      cmd: string;
      args: string[];
      options?: { stdio?: string };
    }[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await runSkills(["add"], {
      baseDir: root,
      catalogMode: "all",
      publicSkillSource: "BuilderIO/skills",
      publicSkillEntries: [
        {
          name: "quick-recap",
          description: "Use final response status blocks.",
        },
      ],
      isInteractive: () => true,
      promptSkills: async () => {
        calls.push("skills");
        return ["quick-recap"];
      },
      promptClients: async () => {
        calls.push("clients");
        return ["codex"];
      },
      promptScope: async () => {
        calls.push("scope");
        return "project";
      },
      promptUpdateInstructions: async () => {
        calls.push("instructions");
        return true;
      },
      runCommand: async (cmd, args, options) => {
        commands.push({ cmd, args, options });
        return 0;
      },
    });

    expect(calls).toEqual(["skills", "clients", "scope", "instructions"]);
    expect(commands).toHaveLength(1);
    expect(commands[0]).toMatchObject({ cmd: "npx" });
    expect(commands[0].args).toEqual(
      expect.arrayContaining([
        "@agent-native/skills@latest",
        "add",
        "--quiet",
        "--copy",
        "BuilderIO/skills",
        "--skill",
        "quick-recap",
        "--client",
        "codex",
        "--scope",
        "project",
        "--cwd",
        root,
        "--update-instructions",
      ]),
    );
    expect(commands[0].options).toMatchObject({ stdio: "silent" });
  });

  it("does not forward MCP-only Cowork to public skill copy installs", async () => {
    const root = tmpDir();
    const commands: { cmd: string; args: string[] }[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await runSkills(["add", "--no-connect"], {
      baseDir: root,
      catalogMode: "all",
      publicSkillSource: "BuilderIO/skills",
      publicSkillEntries: [
        {
          name: "quick-recap",
          description: "Use final response status blocks.",
        },
      ],
      isInteractive: () => true,
      promptSkills: async () => ["visual-plan", "visual-recap", "quick-recap"],
      promptPlanMode: async () => "hosted",
      promptClients: async () => ["codex", "cowork"],
      promptScope: async () => "project",
      promptGithubAction: async () => false,
      promptUpdateInstructions: async () => false,
      runCommand: async (cmd, args) => {
        commands.push({ cmd, args });
        return 0;
      },
    });

    const publicCopy = commands.find((command) =>
      command.args.includes("@agent-native/skills@latest"),
    );
    expect(publicCopy?.args).toEqual(
      expect.arrayContaining([
        "@agent-native/skills@latest",
        "add",
        "--copy",
        "BuilderIO/skills",
        "--skill",
        "quick-recap",
        "--client",
        "codex",
      ]),
    );
    expect(publicCopy?.args).not.toContain("codex,cowork");
  });

  it("does not forward local plan mode to non-plan public skill copies", async () => {
    const root = tmpDir();
    const commands: { cmd: string; args: string[] }[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await runSkills(["add"], {
      baseDir: root,
      catalogMode: "all",
      publicSkillSource: "BuilderIO/skills",
      publicSkillEntries: [
        {
          name: "efficient-frontier",
          description: "Use efficient frontier for coding-agent budgets.",
        },
      ],
      isInteractive: () => true,
      promptSkills: async () => [
        "visual-plan",
        "visual-recap",
        "efficient-frontier",
      ],
      promptPlanMode: async () => "local-files",
      promptClients: async () => ["codex"],
      promptScope: async () => "project",
      promptGithubAction: async () => false,
      promptUpdateInstructions: async () => false,
      runCommand: async (cmd, args) => {
        commands.push({ cmd, args });
        return 0;
      },
    });

    expect(commands).toHaveLength(1);
    expect(commands[0]).toMatchObject({ cmd: "npx" });
    expect(commands[0].args).toEqual(
      expect.arrayContaining([
        "@agent-native/skills@latest",
        "add",
        "--copy",
        "BuilderIO/skills",
        "--skill",
        "efficient-frontier",
        "--client",
        "codex",
        "--scope",
        "project",
        "--cwd",
        root,
        "--no-update-instructions",
      ]),
    );
    expect(commands[0].args).not.toContain("--mode");
    expect(commands[0].args).not.toContain("local-files");
  });

  it("installs only visual-recap when only it is selected", async () => {
    const root = tmpDir();
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await runSkills(["add", "--client", "codex", "--scope", "project"], {
      baseDir: root,
      isInteractive: () => true,
      promptSkills: async () => ["visual-recap"],
      promptPlanMode: async () => "hosted",
      promptGithubAction: async () => false,
      runConnect: async () => {},
      runCommand: async () => 0,
    });

    expect(
      fs.existsSync(
        path.join(root, ".agents", "skills", "visual-recap", "SKILL.md"),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(path.join(root, ".agents", "commands", "visual-recap.md")),
    ).toBe(true);
    expect(
      fs.existsSync(path.join(root, ".agents", "skills", "visual-plan")),
    ).toBe(false);
    expect(
      fs.existsSync(path.join(root, ".agents", "skills", "visualize-repo")),
    ).toBe(false);
    expect(
      fs.existsSync(path.join(root, ".agents", "commands", "visual-plan.md")),
    ).toBe(false);
  });

  it("writes user-scope Codex slash commands for visual plan skills", async () => {
    const root = tmpDir();
    const codexHome = path.join(root, "codex-home");
    fs.mkdirSync(codexHome, { recursive: true });
    const previousCodexHome = process.env.CODEX_HOME;
    process.env.CODEX_HOME = codexHome;
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    try {
      await runSkills(
        [
          "add",
          "visual-plan",
          "--client",
          "codex",
          "--scope",
          "user",
          "--mode",
          "local-files",
          "--yes",
        ],
        { baseDir: root },
      );

      expect(
        fs.existsSync(
          path.join(codexHome, "skills", "visual-plan", "SKILL.md"),
        ),
      ).toBe(true);
      expect(
        fs.existsSync(path.join(codexHome, "commands", "visual-plan.md")),
      ).toBe(true);
    } finally {
      if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = previousCodexHome;
    }
  });

  it("writes Pi skills to .agents and Pi prompt templates for local plan skills", async () => {
    const root = tmpDir();
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await runSkills(
      [
        "add",
        "visual-plan",
        "--client",
        "pi",
        "--scope",
        "project",
        "--mode",
        "local-files",
        "--yes",
      ],
      { baseDir: root },
    );

    expect(
      fs.existsSync(
        path.join(root, ".agents", "skills", "visual-plan", "SKILL.md"),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(path.join(root, ".pi", "prompts", "visual-plan.md")),
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(root, ".pi", "skills", "visual-plan", "SKILL.md"),
      ),
    ).toBe(false);
  });

  it("prompts for install scope when --scope is omitted", async () => {
    const root = tmpDir();
    const promptScope = vi.fn(async () => "project" as const);
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await runSkills(["add", "visual-recap", "--client", "codex"], {
      baseDir: root,
      isInteractive: () => true,
      promptPlanMode: async () => "hosted",
      promptScope,
      promptGithubAction: async () => false,
      runConnect: async () => {},
      runCommand: async () => 0,
    });

    expect(promptScope).toHaveBeenCalledTimes(1);
    expect(promptScope.mock.calls[0][0]).toMatchObject({
      initialScope: "project",
    });
    expect(
      fs.existsSync(
        path.join(root, ".agents", "skills", "visual-recap", "SKILL.md"),
      ),
    ).toBe(true);
  });

  it("preselects only Claude Code when no client is installed", async () => {
    const root = tmpDir();
    fs.rmSync(connectPreferencesPath(), { force: true });
    const promptClients = vi.fn(async () => ["claude-code" as const]);
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await runSkills(["add", "assets"], {
      baseDir: root,
      isInteractive: () => true,
      promptClients,
      promptScope: async () => "project",
      detectInstalledClients: () => [],
      runConnect: async () => {},
      runCommand: async () => 0,
    });

    expect(promptClients.mock.calls[0]?.[0].initialClients).toEqual([
      "claude-code",
    ]);
  });

  it("preselects the clients saved last time over the installed ones", async () => {
    const root = tmpDir();
    writeConnectClientPreferences(["cursor"]);
    const promptClients = vi.fn(async () => ["cursor" as const]);
    const detectInstalledClients = vi.fn(() => ["claude-code" as const]);
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await runSkills(["add", "assets"], {
      baseDir: root,
      isInteractive: () => true,
      promptClients,
      promptScope: async () => "project",
      detectInstalledClients,
      runConnect: async () => {},
      runCommand: async () => 0,
    });

    expect(promptClients.mock.calls[0]?.[0].initialClients).toEqual(["cursor"]);
    expect(detectInstalledClients).not.toHaveBeenCalled();
    fs.rmSync(connectPreferencesPath(), { force: true });
  });

  it("installs for the user account without asking when run from the home directory", async () => {
    const home = os.homedir();
    const promptScope = vi.fn(async () => "project" as const);
    const log: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await runSkills(["add", "assets", "--client", "claude-code"], {
      baseDir: home,
      isInteractive: () => true,
      log: (message) => log.push(message),
      promptScope,
      runConnect: async () => {},
      runCommand: async () => 0,
    });

    expect(promptScope).not.toHaveBeenCalled();
    expect(log).toContain(
      "Installing for your user account, so the skills work in every folder.",
    );
    expect(fs.existsSync(path.join(home, ".mcp.json"))).toBe(false);
    expect(
      JSON.parse(fs.readFileSync(path.join(home, ".claude.json"), "utf-8"))
        .mcpServers["agent-native-assets"].url,
    ).toBe("https://assets.agent-native.com/mcp");
  });

  it("does not prompt for scope when --scope is explicit", async () => {
    const root = tmpDir();
    const promptScope = vi.fn(async () => "user" as const);
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await runSkills(
      ["add", "visual-recap", "--client", "codex", "--scope", "project"],
      {
        baseDir: root,
        isInteractive: () => true,
        promptPlanMode: async () => "hosted",
        promptScope,
        promptGithubAction: async () => false,
        runConnect: async () => {},
        runCommand: async () => 0,
      },
    );

    expect(promptScope).not.toHaveBeenCalled();
  });

  it("supports dry-run without writing local agent config", async () => {
    const root = tmpDir();

    const result = await addAgentNativeSkill(
      parseSkillsArgs(["add", "assets", "--scope", "project", "--dry-run"]),
      { baseDir: root },
    );

    expect(result.commands).toEqual([
      "npx @agent-native/core@latest skills add assets --client claude-code,codex,cowork,cursor,opencode,github-copilot --scope project --yes",
    ]);
    expect(result.commands.join("\n")).not.toContain(os.tmpdir());
    expect(fs.existsSync(path.join(root, ".mcp.json"))).toBe(false);
  });

  it("dry-runs the visual recap workflow install honestly", async () => {
    const root = tmpDir();

    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "visual-recap",
        "--scope",
        "project",
        "--dry-run",
        "--with-github-action",
      ]),
      { baseDir: root },
    );

    expect(result.commands).toEqual([
      "npx @agent-native/core@latest skills add visual-recap --client claude-code,codex,cowork,cursor,opencode,github-copilot --scope project --with-github-action --yes",
    ]);
    expect(result.githubActionPath).toBe(
      path.join(".github", "workflows", "pr-visual-recap.yml"),
    );
    expect(fs.existsSync(path.join(root, ".github"))).toBe(false);
  });

  it("reports installed skill status without running the add flow", async () => {
    const root = tmpDir();
    const skillDir = path.join(root, ".agents", "skills", "visual-plan");
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(path.join(skillDir, "SKILL.md"), "old visual plan\n");
    fs.writeFileSync(
      path.join(skillDir, AGENT_NATIVE_SKILL_METADATA_FILE),
      `${JSON.stringify(
        {
          schemaVersion: 1,
          source: "agent-native",
          appSkillId: "visual-plans",
          displayName: "Agent-Native Plans",
          skillName: "visual-plan",
          contentHash: "old",
          mcpUrl: "https://plan.agent-native.com/mcp",
          installedAt: "2026-01-01T00:00:00.000Z",
          updateCommand:
            "npx @agent-native/core@latest skills update visual-plan",
        },
        null,
        2,
      )}\n`,
    );
    const stdout: string[] = [];
    const runCommand = vi.fn(async () => 0);
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      stdout.push(String(chunk));
      return true;
    });

    await runSkills(
      [
        "status",
        "visual-plan",
        "--client",
        "codex",
        "--scope",
        "project",
        "--json",
      ],
      { baseDir: root, runCommand },
    );

    expect(runCommand).not.toHaveBeenCalled();
    const json = JSON.parse(stdout.join(""));
    expect(json).toMatchObject({ command: "status", found: 1, stale: 1 });
    expect(json.skills[0]).toMatchObject({
      skillName: "visual-plan",
      status: "stale",
      managed: true,
    });
  });

  it("explains that update is not the first-time visual-plan installer", async () => {
    const root = tmpDir();
    const home = path.join(root, "home");
    fs.mkdirSync(home, { recursive: true });
    const previousHome = process.env.HOME;
    process.env.HOME = home;
    const stdout: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      stdout.push(String(chunk));
      return true;
    });

    try {
      await runSkills(
        ["update", "visual-plan", "--client", "claude-code", "--scope", "user"],
        { baseDir: root, runCommand: async () => 0 },
      );

      expect(stdout.join("")).toContain(
        "The update command only refreshes skill folders that already exist",
      );
      expect(stdout.join("")).toContain(
        "npx @agent-native/core@latest skills add visual-plan",
      );
      expect(stdout.join("")).toContain("MCP registration");
    } finally {
      if (previousHome === undefined) delete process.env.HOME;
      else process.env.HOME = previousHome;
    }
  });

  it("updates managed copied skill folders in place", async () => {
    const root = tmpDir();
    const skillDir = path.join(root, ".agents", "skills", "visual-plan");
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(path.join(skillDir, "SKILL.md"), "old visual plan\n");
    fs.writeFileSync(
      path.join(skillDir, AGENT_NATIVE_SKILL_METADATA_FILE),
      `${JSON.stringify(
        {
          schemaVersion: 1,
          source: "agent-native",
          appSkillId: "visual-plans",
          displayName: "Agent-Native Plans",
          skillName: "visual-plan",
          contentHash: "old",
          mcpUrl: "https://plan.agent-native.com/mcp",
          installedAt: "2026-01-01T00:00:00.000Z",
          updateCommand:
            "npx @agent-native/core@latest skills update visual-plan",
        },
        null,
        2,
      )}\n`,
    );
    const stdout: string[] = [];
    const runCommand = vi.fn(async () => 0);
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      stdout.push(String(chunk));
      return true;
    });

    await runSkills(
      ["update", "visual-plan", "--client", "codex", "--scope", "project"],
      { baseDir: root, runCommand },
    );

    expect(runCommand).not.toHaveBeenCalled();
    expect(stdout.join("")).toContain("Updated 1 skill folder");
    expect(fs.readFileSync(path.join(skillDir, "SKILL.md"), "utf-8")).toContain(
      "# Agent-Native Plans",
    );
    expect(
      fs.existsSync(path.join(skillDir, "references", "wireframe.md")),
    ).toBe(true);
    const metadata = JSON.parse(
      fs.readFileSync(
        path.join(skillDir, AGENT_NATIVE_SKILL_METADATA_FILE),
        "utf-8",
      ),
    );
    expect(metadata.contentHash).not.toBe("old");
  });

  it("updates generated workspace scaffold skills and repairs agent symlinks", async () => {
    const root = tmpDir();
    const shared = path.join(root, "packages", "shared");
    fs.mkdirSync(path.join(shared, ".agents", "skills", "actions"), {
      recursive: true,
    });
    fs.mkdirSync(path.join(root, "apps"), { recursive: true });
    fs.writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify(
        {
          name: "my-workspace",
          "agent-native": { workspaceCore: "@my/shared" },
        },
        null,
        2,
      ),
    );
    fs.writeFileSync(path.join(root, "AGENTS.md"), "# Workspace\n");
    fs.writeFileSync(
      path.join(shared, "package.json"),
      JSON.stringify({ name: "@my/shared" }, null, 2),
    );
    fs.writeFileSync(path.join(shared, "AGENTS.md"), "# Shared\n");
    fs.writeFileSync(
      path.join(shared, ".agents", "skills", "actions", "SKILL.md"),
      "old actions skill\n",
    );
    const stdout: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      stdout.push(String(chunk));
      return true;
    });

    await runSkills(["update", "scaffold", "--scope", "project", "--json"], {
      baseDir: root,
      runCommand: async () => 0,
    });

    const json = JSON.parse(stdout.join(""));
    expect(json).toMatchObject({ command: "update", found: 1, updated: 1 });
    expect(json.scaffold[0]).toMatchObject({
      kind: "workspace-core",
      status: "current",
    });
    expect(
      fs.readFileSync(
        path.join(shared, ".agents", "skills", "actions", "SKILL.md"),
        "utf-8",
      ),
    ).toContain("# Agent Actions");
    expect(
      fs.existsSync(
        path.join(root, ".agents", "skills", "actions", "SKILL.md"),
      ),
    ).toBe(true);
    const claudePath = path.join(root, "CLAUDE.md");
    expect(fs.existsSync(claudePath)).toBe(true);
    if (fs.lstatSync(claudePath).isSymbolicLink()) {
      expect(fs.readlinkSync(claudePath)).toBe("AGENTS.md");
    }
    expect(fs.existsSync(path.join(root, ".claude", "skills"))).toBe(true);
  });

  it("preserves app-owned framework-named skills in existing workspace apps", async () => {
    const root = tmpDir();
    const shared = path.join(root, "packages", "shared");
    const app = path.join(root, "apps", "mail");
    fs.mkdirSync(path.join(shared, ".agents", "skills", "actions"), {
      recursive: true,
    });
    fs.mkdirSync(path.join(app, ".agents", "skills", "actions"), {
      recursive: true,
    });
    fs.mkdirSync(path.join(app, ".agents", "skills", "call-coach"), {
      recursive: true,
    });
    fs.mkdirSync(path.join(app, ".agents", "skills", "feature-flags"), {
      recursive: true,
    });
    fs.mkdirSync(path.join(root, "apps"), { recursive: true });
    fs.writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify(
        {
          name: "my-workspace",
          "agent-native": { workspaceCore: "@my/shared" },
        },
        null,
        2,
      ),
    );
    fs.writeFileSync(
      path.join(shared, "package.json"),
      JSON.stringify({ name: "@my/shared" }, null, 2),
    );
    fs.writeFileSync(
      path.join(shared, ".agents", "skills", "actions", "SKILL.md"),
      "old actions skill\n",
    );
    fs.writeFileSync(
      path.join(app, "package.json"),
      JSON.stringify({ name: "mail" }, null, 2),
    );
    fs.writeFileSync(
      path.join(app, ".agents", "skills", "actions", "SKILL.md"),
      "old actions skill\n",
    );
    fs.writeFileSync(
      path.join(app, ".agents", "skills", "call-coach", "SKILL.md"),
      "app-owned skill\n",
    );
    fs.writeFileSync(
      path.join(app, ".agents", "skills", "feature-flags", "SKILL.md"),
      "copied optional framework skill\n",
    );

    const stdout: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      stdout.push(String(chunk));
      return true;
    });

    await runSkills(["update", "scaffold", "--scope", "project", "--json"], {
      baseDir: root,
      runCommand: async () => 0,
    });

    expect(
      fs.readFileSync(
        path.join(app, ".agents", "skills", "actions", "SKILL.md"),
        "utf8",
      ),
    ).toBe("old actions skill\n");
    expect(
      fs.readFileSync(
        path.join(app, ".agents", "skills", "call-coach", "SKILL.md"),
        "utf8",
      ),
    ).toBe("app-owned skill\n");
    expect(
      fs.existsSync(path.join(app, ".agents", "skills", "feature-flags")),
    ).toBe(true);
  });

  it("repairs copied skills even when workspace-core is already current", async () => {
    const root = tmpDir();
    const shared = path.join(root, "packages", "shared");
    const app = path.join(root, "apps", "mail");
    fs.mkdirSync(path.join(root, "apps"), { recursive: true });
    fs.cpSync(
      path.join(
        workspaceRoot(),
        "packages",
        "core",
        "src",
        "templates",
        "workspace-core",
        ".agents",
        "skills",
      ),
      path.join(shared, ".agents", "skills"),
      { recursive: true },
    );
    fs.mkdirSync(path.join(app, ".agents", "skills", "actions"), {
      recursive: true,
    });
    fs.writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify(
        {
          name: "my-workspace",
          "agent-native": { workspaceCore: "@my/shared" },
        },
        null,
        2,
      ),
    );
    fs.writeFileSync(
      path.join(shared, "package.json"),
      JSON.stringify({ name: "@my/shared" }, null, 2),
    );
    fs.writeFileSync(
      path.join(app, "package.json"),
      JSON.stringify({ name: "mail" }, null, 2),
    );
    fs.cpSync(
      path.join(shared, ".agents", "skills", "actions"),
      path.join(app, ".agents", "skills", "actions"),
      { recursive: true },
    );

    const stdout: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      stdout.push(String(chunk));
      return true;
    });

    await runSkills(["update", "scaffold", "--scope", "project", "--json"], {
      baseDir: root,
      runCommand: async () => 0,
    });

    expect(JSON.parse(stdout.join(""))).toMatchObject({
      scaffold: [{ status: "current" }],
      updated: 0,
    });
    expect(
      fs
        .lstatSync(path.join(app, ".agents", "skills", "actions"))
        .isSymbolicLink(),
    ).toBe(true);
  });

  it("turns Claude skill links left by older upgrades back into copies", async () => {
    const { root, app, sharedActions } = workspaceWithOldClaudeLink();
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await runSkills(["update", "scaffold", "--scope", "project", "--json"], {
      baseDir: root,
      runCommand: async () => 0,
    });

    const claudeActions = path.join(app, ".claude", "skills", "actions");
    expect(fs.lstatSync(claudeActions).isSymbolicLink()).toBe(false);
    expect(fs.readFileSync(path.join(claudeActions, "SKILL.md"), "utf8")).toBe(
      fs.readFileSync(path.join(sharedActions, "SKILL.md"), "utf8"),
    );
  });

  it("says so when it can't turn an old Claude skill link into a copy", async () => {
    const { root, app } = workspaceWithOldClaudeLink();
    const claudeActions = path.join(app, ".claude", "skills", "actions");
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const rename = fs.renameSync;
    // As on Windows while another program has a file in the skill open.
    vi.spyOn(fs, "renameSync").mockImplementation((from, to) => {
      if (
        path.resolve(String(to)) === claudeActions &&
        path.basename(String(from)) === "copy"
      ) {
        throw Object.assign(new Error("EBUSY: resource busy or locked"), {
          code: "EBUSY",
        });
      }
      rename(from, to);
    });

    await runSkills(["update", "scaffold", "--scope", "project", "--json"], {
      baseDir: root,
      runCommand: async () => 0,
    });

    expect(fs.lstatSync(claudeActions).isSymbolicLink()).toBe(true);
    expect(warn).toHaveBeenCalledWith(
      expect.stringMatching(/Couldn't refresh the copied skills in .*EBUSY/),
    );
  });

  it("refreshes Chat workspace skills without restoring omitted defaults", async () => {
    const root = tmpDir();
    const shared = path.join(root, "packages", "shared");
    const app = path.join(root, "apps", "chat");
    const sharedSkills = path.join(shared, ".agents", "skills");
    const appSkills = path.join(app, ".agents", "skills");
    fs.mkdirSync(path.join(root, "apps"), { recursive: true });
    fs.cpSync(
      path.join(
        workspaceRoot(),
        "packages",
        "core",
        "src",
        "templates",
        "workspace-core",
        ".agents",
        "skills",
      ),
      sharedSkills,
      { recursive: true },
    );
    fs.writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify(
        {
          name: "my-workspace",
          "agent-native": { workspaceCore: "@my/shared" },
        },
        null,
        2,
      ),
    );
    fs.writeFileSync(
      path.join(shared, "package.json"),
      JSON.stringify({ name: "@my/shared" }, null, 2),
    );
    fs.mkdirSync(app, { recursive: true });
    fs.writeFileSync(
      path.join(app, "package.json"),
      JSON.stringify(
        {
          name: "roomwise",
          "agent-native": {
            scaffold: { template: "chat", frameworkSkills: "default" },
          },
        },
        null,
        2,
      ),
    );
    fs.cpSync(
      path.join(workspaceRoot(), "templates", "chat", ".agents", "skills"),
      appSkills,
      { recursive: true },
    );
    for (const skill of ["portability", "workspace-conventions"]) {
      fs.cpSync(
        path.join(
          workspaceRoot(),
          "packages",
          "core",
          "src",
          "templates",
          "workspace-core",
          ".agents",
          "skills",
          skill,
        ),
        path.join(appSkills, skill),
        { recursive: true },
      );
    }
    fs.writeFileSync(
      path.join(sharedSkills, "actions", "SKILL.md"),
      "old actions skill\n",
    );
    fs.rmSync(path.join(appSkills, "actions"), {
      recursive: true,
      force: true,
    });
    fs.symlinkSync(
      path.relative(appSkills, path.join(sharedSkills, "actions")),
      path.join(appSkills, "actions"),
      "dir",
    );

    const stdout: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      stdout.push(String(chunk));
      return true;
    });

    await runSkills(["update", "scaffold", "--scope", "project", "--json"], {
      baseDir: root,
      runCommand: async () => 0,
    });

    expect(JSON.parse(stdout.join(""))).toMatchObject({
      scaffold: [{ status: "current" }],
      updated: 1,
    });
    expect(fs.lstatSync(path.join(appSkills, "actions")).isSymbolicLink()).toBe(
      true,
    );
    for (const skill of ["portability", "workspace-conventions"]) {
      expect(fs.lstatSync(path.join(appSkills, skill)).isSymbolicLink()).toBe(
        true,
      );
    }
    expect(
      fs.readFileSync(path.join(appSkills, "actions", "SKILL.md"), "utf-8"),
    ).toContain("# Agent Actions");
    expect(fs.existsSync(path.join(appSkills, "turn-into-app"))).toBe(false);
  });

  it("updates generated standalone headless scaffold skills", async () => {
    const root = tmpDir();
    fs.mkdirSync(path.join(root, "actions"), { recursive: true });
    fs.mkdirSync(path.join(root, ".agents", "skills", "agent-native-docs"), {
      recursive: true,
    });
    fs.mkdirSync(path.join(root, ".agents", "skills", "actions"), {
      recursive: true,
    });
    fs.writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify(
        {
          name: "headless-app",
          dependencies: { "@agent-native/core": "latest" },
        },
        null,
        2,
      ),
    );
    fs.writeFileSync(path.join(root, "AGENTS.md"), "# Headless\n");
    fs.writeFileSync(path.join(root, "actions", "hello.ts"), "export {}\n");
    fs.writeFileSync(
      path.join(root, ".agents", "skills", "agent-native-docs", "SKILL.md"),
      "old docs skill\n",
    );
    fs.writeFileSync(
      path.join(root, ".agents", "skills", "actions", "SKILL.md"),
      "old actions skill\n",
    );

    await runSkills(["update", "scaffold", "--scope", "project"], {
      baseDir: root,
      runCommand: async () => 0,
    });

    expect(
      fs.readFileSync(
        path.join(root, ".agents", "skills", "agent-native-docs", "SKILL.md"),
        "utf-8",
      ),
    ).toContain("# Agent-Native Docs");
    expect(
      fs.readFileSync(
        path.join(root, ".agents", "skills", "actions", "SKILL.md"),
        "utf-8",
      ),
    ).toContain("# Agent Actions");
    expect(
      fs.existsSync(path.join(root, ".agents", "skills", "performance")),
    ).toBe(false);
    expect(fs.existsSync(path.join(root, "CLAUDE.md"))).toBe(true);
    expect(fs.existsSync(path.join(root, ".claude", "skills"))).toBe(true);
  });

  it.each([
    {
      template: "chat",
      frameworkSkills: "default",
      sourceTemplates: ["chat"],
      refreshedSkill: "build-an-app",
      omittedSkill: "agent-engines",
    },
    {
      template: "default",
      frameworkSkills: "default",
      sourceTemplates: ["default"],
      refreshedSkill: "build-an-app",
      omittedSkill: "turn-into-skill",
    },
    {
      template: "headless",
      frameworkSkills: "headless",
      sourceTemplates: ["headless"],
      refreshedSkill: "self-modifying-code",
      omittedSkill: "build-an-app",
    },
    ...[
      "analytics",
      "assets",
      "brain",
      "calendar",
      "content",
      "crm",
      "design",
      "forms",
      "mail",
      "plan",
      "slides",
      "tasks",
    ].map((template) => ({
      template,
      frameworkSkills: "default",
      sourceTemplates: ["workspace-core"],
      refreshedSkill: "turn-into-skill",
      omittedSkill: "build-an-app",
    })),
    {
      template: "clips",
      frameworkSkills: "default",
      sourceTemplates: ["workspace-core"],
      refreshedSkill: "a2a-protocol",
      omittedSkill: "build-an-app",
    },
    {
      template: "dispatch",
      frameworkSkills: "default",
      sourceTemplates: ["workspace-core"],
      refreshedSkill: "adding-workspace-apps",
      omittedSkill: "review-prs",
    },
    {
      template: "factory",
      frameworkSkills: "default",
      sourceTemplates: ["workspace-core", "factory"],
      refreshedSkill: "review-prs",
      omittedSkill: "build-an-app",
    },
    {
      template: "builder-code-starter",
      frameworkSkills: "default",
      sourceTemplates: ["builder-code-starter", "chat"],
      refreshedSkill: "authentication",
      omittedSkill: "turn-into-app",
    },
  ])(
    "refreshes only installed skills in the $template scaffold",
    async ({
      template,
      frameworkSkills,
      sourceTemplates,
      refreshedSkill,
      omittedSkill,
    }) => {
      const root = tmpDir();
      const targetSkills = path.join(root, ".agents", "skills");
      const repoRoot = workspaceRoot();
      for (const skill of ["actions", refreshedSkill]) {
        fs.mkdirSync(path.join(targetSkills, skill), { recursive: true });
        fs.writeFileSync(
          path.join(targetSkills, skill, "SKILL.md"),
          `old ${skill}\n`,
        );
      }
      fs.mkdirSync(path.join(targetSkills, "app-local-guide"), {
        recursive: true,
      });
      fs.writeFileSync(
        path.join(targetSkills, "app-local-guide", "SKILL.md"),
        "app-owned guide\n",
      );
      fs.mkdirSync(path.join(root, "app", "routes"), { recursive: true });
      fs.mkdirSync(path.join(root, "actions"), { recursive: true });
      fs.writeFileSync(
        path.join(root, "package.json"),
        JSON.stringify(
          {
            name: `${template}-app`,
            dependencies: { "@agent-native/core": "latest" },
            "agent-native": {
              scaffold: { template, frameworkSkills },
            },
          },
          null,
          2,
        ),
      );
      for (const sourceTemplate of sourceTemplates) {
        if (sourceTemplate === "headless") {
          fs.writeFileSync(
            path.join(root, "actions", "hello.ts"),
            "export {};\n",
          );
        }
      }

      const stdout: string[] = [];
      vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
        stdout.push(String(chunk));
        return true;
      });
      await runSkills(["update", "scaffold", "--scope", "project", "--json"], {
        baseDir: root,
        runCommand: async () => 0,
      });

      expect(
        fs.readFileSync(path.join(targetSkills, "actions", "SKILL.md"), "utf8"),
      ).toContain("# Agent Actions");
      expect(
        fs.readFileSync(
          path.join(targetSkills, refreshedSkill, "SKILL.md"),
          "utf8",
        ),
      ).toBe(
        fs.readFileSync(
          path.join(
            repoRoot,
            "packages/core/src/templates",
            sourceTemplates.find((sourceTemplate) =>
              fs.existsSync(
                path.join(
                  repoRoot,
                  "packages/core/src/templates",
                  sourceTemplate,
                  ".agents/skills",
                  refreshedSkill,
                  "SKILL.md",
                ),
              ),
            )!,
            ".agents/skills",
            refreshedSkill,
            "SKILL.md",
          ),
          "utf8",
        ),
      );
      expect(fs.existsSync(path.join(targetSkills, omittedSkill))).toBe(false);
      expect(
        fs.readFileSync(
          path.join(targetSkills, "app-local-guide", "SKILL.md"),
          "utf8",
        ),
      ).toBe("app-owned guide\n");
      expect(JSON.parse(stdout.join(""))).toMatchObject({
        found: 1,
        updated: 1,
      });
    },
  );

  it("prefers builder-code-starter skill overrides and inherits the rest from Chat", async () => {
    const root = tmpDir();
    const targetSkills = path.join(root, ".agents", "skills");
    const bundled = path.join(workspaceRoot(), "packages/core/src/templates");
    fs.writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify(
        {
          name: "app",
          dependencies: { "@agent-native/core": "latest" },
          "agent-native": {
            scaffold: {
              template: "builder-code-starter",
              frameworkSkills: "default",
            },
          },
        },
        null,
        2,
      ),
    );
    for (const skill of [
      "storing-data",
      "security",
      "multi-app-workspace",
      "turn-into-app",
      "self-modifying-code",
    ]) {
      fs.mkdirSync(path.join(targetSkills, skill), { recursive: true });
      fs.writeFileSync(
        path.join(targetSkills, skill, "SKILL.md"),
        `old ${skill}\n`,
      );
    }
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);

    await runSkills(["update", "scaffold", "--scope", "project", "--json"], {
      baseDir: root,
      runCommand: async () => 0,
    });

    const read = (dir: string, skill: string) =>
      fs.readFileSync(path.join(dir, skill, "SKILL.md"), "utf8");
    const builderCodeSkills = path.join(
      bundled,
      "builder-code-starter/.agents/skills",
    );
    const chatSkills = path.join(bundled, "chat/.agents/skills");
    // The layer stores storing-data as a patch over Chat's copy.
    expect(read(targetSkills, "storing-data")).toContain(
      "managed Drizzle scaffold is the only app migration path",
    );
    expect(read(chatSkills, "storing-data")).not.toContain(
      "managed Drizzle scaffold is the only app migration path",
    );
    expect(read(targetSkills, "security")).toBe(read(chatSkills, "security"));
    expect(read(targetSkills, "multi-app-workspace")).toBe(
      read(builderCodeSkills, "multi-app-workspace"),
    );
    // Skills outside the policy stay app-owned and untouched.
    expect(read(targetSkills, "turn-into-app")).toBe("old turn-into-app\n");
    expect(read(targetSkills, "self-modifying-code")).toBe(
      "old self-modifying-code\n",
    );
    expect(fs.existsSync(path.join(targetSkills, "performance"))).toBe(false);
    for (const excluded of [
      "turn-into-app",
      "turn-into-skill",
      "workspace-conventions",
      "self-modifying-code",
    ]) {
      expect(BUILDER_CODE_STARTER_SKILLS).not.toContain(excluded);
    }
  });

  it("refreshes existing Chat scaffold skills without adding omitted skills", async () => {
    const root = tmpDir();
    fs.mkdirSync(path.join(root, "app", "routes"), { recursive: true });
    fs.mkdirSync(path.join(root, "actions"), { recursive: true });
    fs.writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify(
        {
          name: "roomwise-app",
          dependencies: { "@agent-native/core": "latest" },
          "agent-native": {
            scaffold: { template: "chat", frameworkSkills: "default" },
          },
        },
        null,
        2,
      ),
    );
    fs.writeFileSync(path.join(root, "app", "routes", "database.tsx"), "\n");
    fs.writeFileSync(path.join(root, "app", "routes", "_index.tsx"), "\n");
    fs.writeFileSync(
      path.join(root, "actions", "view-screen.ts"),
      "export {};\n",
    );
    fs.cpSync(
      path.join(workspaceRoot(), "templates", "chat", ".agents", "skills"),
      path.join(root, ".agents", "skills"),
      { recursive: true },
    );
    fs.rmSync(path.join(root, ".agents", "skills", "performance"), {
      recursive: true,
      force: true,
    });
    fs.writeFileSync(
      path.join(root, ".agents", "skills", "actions", "SKILL.md"),
      "old actions skill\n",
    );
    fs.writeFileSync(
      path.join(root, ".agents", "skills", "build-an-app", "SKILL.md"),
      "old build guide\n",
    );
    const stdout: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      stdout.push(String(chunk));
      return true;
    });

    await runSkills(["update", "scaffold", "--scope", "project", "--json"], {
      baseDir: root,
      runCommand: async () => 0,
    });

    expect(JSON.parse(stdout.join(""))).toMatchObject({
      scaffold: [
        { status: "current", skillCount: CHAT_STARTER_SKILLS.length - 1 },
      ],
      updated: 1,
    });
    expect(
      fs.readFileSync(
        path.join(root, ".agents", "skills", "actions", "SKILL.md"),
        "utf-8",
      ),
    ).toContain("# Agent Actions");
    expect(
      fs.readFileSync(
        path.join(root, ".agents", "skills", "build-an-app", "SKILL.md"),
        "utf-8",
      ),
    ).toBe(
      fs.readFileSync(
        path.join(
          workspaceRoot(),
          "packages",
          "core",
          "src",
          "templates",
          "chat",
          ".agents",
          "skills",
          "build-an-app",
          "SKILL.md",
        ),
        "utf-8",
      ),
    );
    expect(
      fs.existsSync(path.join(root, ".agents", "skills", "performance")),
    ).toBe(false);
    expect(
      fs.existsSync(path.join(root, ".agents", "skills", "notifications")),
    ).toBe(false);
    expect(
      fs.existsSync(path.join(root, ".agents", "skills", "turn-into-app")),
    ).toBe(false);
  });

  it("does not overwrite same-named skills in an unmarked UI template", async () => {
    const root = tmpDir();
    const skillPath = path.join(
      root,
      ".agents",
      "skills",
      "agent-native-toolkit",
      "SKILL.md",
    );
    fs.mkdirSync(path.dirname(skillPath), { recursive: true });
    fs.mkdirSync(path.join(root, "app", "routes"), { recursive: true });
    fs.writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify(
        {
          name: "custom-ui-app",
          dependencies: { "@agent-native/core": "latest" },
        },
        null,
        2,
      ),
    );
    fs.writeFileSync(skillPath, "app-owned Toolkit guidance\n");

    await runSkills(["update", "scaffold", "--scope", "project"], {
      baseDir: root,
      runCommand: async () => 0,
    });

    expect(fs.readFileSync(skillPath, "utf-8")).toBe(
      "app-owned Toolkit guidance\n",
    );
  });

  it("registers the skill against a --mcp-url override (bare origin gets the mcp path)", async () => {
    const root = tmpDir();

    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "assets",
        "--client",
        "claude-code",
        "--scope",
        "project",
        "--mcp-url",
        "https://archer.ngrok-free.dev",
      ]),
      { baseDir: root, runCommand: async () => 0 },
    );

    expect(result.mcpUrl).toBe("https://archer.ngrok-free.dev/mcp");
    expect(
      JSON.parse(fs.readFileSync(path.join(root, ".mcp.json"), "utf-8"))
        .mcpServers["agent-native-assets"].url,
    ).toBe("https://archer.ngrok-free.dev/mcp");
  });

  it("accepts a full --mcp-url and surfaces it in dry-run", async () => {
    const root = tmpDir();

    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "design-exploration",
        "--scope",
        "project",
        "--mcp-url",
        "http://localhost:8092/_agent-native/mcp",
        "--dry-run",
      ]),
      { baseDir: root },
    );

    expect(result.mcpUrl).toBe("http://localhost:8092/mcp");
    expect(result.commands[0]).toContain(
      "--mcp-url http://localhost:8092/_agent-native/mcp",
    );
  });

  it("rejects an invalid --mcp-url", async () => {
    await expect(
      addAgentNativeSkill(
        parseSkillsArgs(["add", "assets", "--mcp-url", "not-a-url"]),
        { baseDir: tmpDir(), runCommand: async () => 0 },
      ),
    ).rejects.toThrow(/must be a valid URL/);
  });

  it("does not write hosted Codex MCP config without connect auth", async () => {
    const root = tmpDir();
    const home = path.join(root, "home");
    const codexHome = path.join(root, "codex-home");
    fs.mkdirSync(home, { recursive: true });
    fs.mkdirSync(codexHome, { recursive: true });
    const previousHome = process.env.HOME;
    const previousCodexHome = process.env.CODEX_HOME;
    process.env.HOME = home;
    process.env.CODEX_HOME = codexHome;
    try {
      const result = await addAgentNativeSkill(
        parseSkillsArgs([
          "add",
          "assets",
          "--client",
          "codex",
          "--scope",
          "user",
          "--mcp-only",
          "--yes",
        ]),
        { baseDir: root },
      );

      const codexConfig = path.join(codexHome, "config.toml");
      expect(fs.existsSync(codexConfig)).toBe(false);
      expect(result.commands).toContain(
        "npx @agent-native/core@latest connect https://assets.agent-native.com --client codex --scope user",
      );
      expect(fs.existsSync(path.join(home, ".codex", "config.toml"))).toBe(
        false,
      );
    } finally {
      if (previousHome === undefined) delete process.env.HOME;
      else process.env.HOME = previousHome;
      if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = previousCodexHome;
    }
  });

  it("preserves app base paths in --mcp-url overrides", async () => {
    const root = tmpDir();

    const result = await addAgentNativeSkill(
      parseSkillsArgs([
        "add",
        "assets",
        "--client",
        "claude-code",
        "--scope",
        "project",
        "--mcp-url",
        "https://self-hosted.example.com/mail",
      ]),
      { baseDir: root, runCommand: async () => 0 },
    );

    expect(result.mcpUrl).toBe("https://self-hosted.example.com/mail/mcp");
    expect(
      JSON.parse(fs.readFileSync(path.join(root, ".mcp.json"), "utf-8"))
        .mcpServers["agent-native-assets"].url,
    ).toBe("https://self-hosted.example.com/mail/mcp");
  });

  it("keeps --json output machine-readable for MCP-only installs", async () => {
    const root = tmpDir();
    const home = path.join(root, "home");
    const codexHome = path.join(root, "codex-home");
    fs.mkdirSync(home, { recursive: true });
    fs.mkdirSync(codexHome, { recursive: true });
    const previousHome = process.env.HOME;
    const previousCodexHome = process.env.CODEX_HOME;
    process.env.HOME = home;
    process.env.CODEX_HOME = codexHome;
    const stdout: string[] = [];
    const stderr: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      stdout.push(String(chunk));
      return true;
    });
    vi.spyOn(process.stderr, "write").mockImplementation((chunk) => {
      stderr.push(String(chunk));
      return true;
    });

    try {
      await runSkills(
        [
          "add",
          "assets",
          "--client",
          "codex",
          "--scope",
          "user",
          "--mcp-only",
          "--yes",
          "--json",
        ],
        { baseDir: root },
      );

      const result = JSON.parse(stdout.join(""));
      expect(result.id).toBe("assets");
      expect(result.mcpUrl).toBe("https://assets.agent-native.com/mcp");
      expect(stderr.join("")).toBe("");
    } finally {
      if (previousHome === undefined) delete process.env.HOME;
      else process.env.HOME = previousHome;
      if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = previousCodexHome;
    }
  });

  it("keeps full --json installs clean and aligns user scope for skills", async () => {
    const root = tmpDir();
    const home = path.join(root, "home");
    const codexHome = path.join(root, "codex-home");
    fs.mkdirSync(home, { recursive: true });
    fs.mkdirSync(codexHome, { recursive: true });
    const previousHome = process.env.HOME;
    const previousCodexHome = process.env.CODEX_HOME;
    process.env.HOME = home;
    process.env.CODEX_HOME = codexHome;
    const stdout: string[] = [];
    const stderr: string[] = [];
    const commands: { cmd: string; args: string[]; stdio?: string }[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      stdout.push(String(chunk));
      return true;
    });
    vi.spyOn(process.stderr, "write").mockImplementation((chunk) => {
      stderr.push(String(chunk));
      return true;
    });

    try {
      await runSkills(
        [
          "add",
          "images",
          "--client",
          "codex",
          "--scope",
          "user",
          "--yes",
          "--json",
        ],
        {
          baseDir: root,
          runCommand: async (cmd, args, options) => {
            commands.push({ cmd, args, stdio: options?.stdio });
            return 0;
          },
        },
      );

      const result = JSON.parse(stdout.join(""));
      expect(result.id).toBe("assets");
      expect(
        fs.existsSync(path.join(codexHome, "skills", "assets", "SKILL.md")),
      ).toBe(true);
      expect(result.written).toContain(
        path.join(codexHome, "skills", "assets"),
      );
      expect(stderr.join("")).toBe("");
    } finally {
      if (previousHome === undefined) delete process.env.HOME;
      else process.env.HOME = previousHome;
      if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = previousCodexHome;
    }
  });
});

// A workspace whose app's `.claude/skills/actions` is an absolute link to the
// shared skill, as `skills update` wrote it before 0.221.
function workspaceWithOldClaudeLink(): {
  root: string;
  app: string;
  sharedActions: string;
} {
  const root = tmpDir();
  const shared = path.join(root, "packages", "shared");
  const app = path.join(root, "apps", "mail");
  const sharedActions = path.join(shared, ".agents", "skills", "actions");
  fs.mkdirSync(app, { recursive: true });
  fs.cpSync(
    path.join(
      workspaceRoot(),
      "packages",
      "core",
      "src",
      "templates",
      "workspace-core",
      ".agents",
      "skills",
    ),
    path.join(shared, ".agents", "skills"),
    { recursive: true },
  );
  fs.writeFileSync(
    path.join(root, "package.json"),
    JSON.stringify(
      {
        name: "my-workspace",
        "agent-native": { workspaceCore: "@my/shared" },
      },
      null,
      2,
    ),
  );
  fs.writeFileSync(
    path.join(shared, "package.json"),
    JSON.stringify({ name: "@my/shared" }, null, 2),
  );
  fs.writeFileSync(
    path.join(app, "package.json"),
    JSON.stringify({ name: "mail" }, null, 2),
  );
  fs.cpSync(sharedActions, path.join(app, ".agents", "skills", "actions"), {
    recursive: true,
  });
  fs.mkdirSync(path.join(app, ".claude", "skills"), { recursive: true });
  linkDir(sharedActions, path.join(app, ".claude", "skills", "actions"));
  return { root, app, sharedActions };
}
